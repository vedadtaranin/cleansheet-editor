import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps, NodeViewContent } from '@tiptap/react'
import { AllSelection, Selection, TextSelection } from '@tiptap/pm/state'
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { FORMELBOX_PASTEL_COLORS, FORMELBOX_BG_PRESETS, FORMELBOX_COLOR_LABELS } from '../../../widgets/Formelbox/constants'
import { NUMBER_COLORS } from '../../../../lib/palettes'
import * as LucideIcons from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { EMOJI_CATEGORIES, EMOJI_CATEGORY_TABS, DEFAULT_RECENT_EMOJIS, getEmojiDisplayName, EMOJI_SKIN_TONE_OPTIONS, applyEmojiSkinTone, emojiSupportsSkinTone, EMOJI_VERSION_MAP, type EmojiSkinTone } from './emoji-constants'


type HinweisIconOption = {
  id: string
  label: string
  Icon: LucideIcon
}

const HINWEIS_ICON_PREFIX = 'icon:'
const DEFAULT_HINWEIS_EMOJI = '💡'
const DEFAULT_HINWEIS_BORDER_COLOR = '#ff9500'
const HINWEIS_EXCLUDED_BORDER_COLORS = new Set(['#85f274'])
const HINWEIS_BORDER_TOOLTIP_LABELS: Record<string, string> = {
  [DEFAULT_HINWEIS_BORDER_COLOR.toLowerCase()]: 'Orange',
  '#f78585': 'Rose',
  '#2c2f2e': 'Black',
  '#0f62fe': 'Cobalt',
  '#6f84fc': 'Blue',
  '#cb91f7': 'Purple',
  '#f779dc': 'Pink',
  '#f94d4d': 'Red',
  '#00a86b': 'Emerald',
}
const HINWEIS_BORDER_COLORS = [
  DEFAULT_HINWEIS_BORDER_COLOR,
  '#0F62FE',
  ...NUMBER_COLORS.filter((color) => !HINWEIS_EXCLUDED_BORDER_COLORS.has(color.toLowerCase())),
].filter((color, index, colors) => colors.findIndex((entry) => entry.toLowerCase() === color.toLowerCase()) === index)

const HINWEIS_ICON_NAMES = [
  'Star', 'Heart', 'Bookmark', 'Circle', 'Square', 'Triangle', 'Diamond', 'Flag',
  'Bell', 'Calendar', 'Clock3', 'Folder', 'FileText', 'Book', 'GraduationCap', 'Lightbulb',
  'PenTool', 'Pencil', 'Palette', 'Camera', 'Image', 'Music', 'Headphones', 'Mic',
  'Sparkles', 'Sun', 'Moon', 'Cloud', 'Umbrella', 'Flame', 'Leaf', 'Flower2',
  'Coffee', 'Utensils', 'Plane', 'Car', 'Bike', 'Ship', 'Train', 'Bus',
  'Home', 'Building2', 'Store', 'Hospital', 'School', 'Globe', 'Map', 'MapPin',
  'Navigation', 'Compass', 'Shield', 'Lock', 'Key', 'Wrench', 'Settings', 'Briefcase',
  'Wallet', 'ShoppingBag', 'Gift', 'Trophy', 'Medal', 'Target', 'Rocket', 'Zap',
  'Battery', 'Cpu', 'HardDrive', 'Database', 'Wifi', 'Bluetooth', 'Smartphone', 'Laptop',
  'Monitor', 'Gamepad2', 'Film', 'Clapperboard', 'MessageCircle', 'Mail', 'Phone', 'Users',
  'User', 'Handshake', 'Search', 'CheckCircle2', 'XCircle', 'AlertTriangle', 'Info', 'HelpCircle',
] as const

const formatHinweisIconLabel = (name: string) =>
  name
    .replace(/\d+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()

const HINWEIS_ICON_OPTIONS: HinweisIconOption[] = HINWEIS_ICON_NAMES.reduce<HinweisIconOption[]>((acc, name) => {
  const value = (LucideIcons as Record<string, unknown>)[name]
  if (!value) return acc
  if (typeof value !== 'function' && !(typeof value === 'object' && value !== null && 'render' in value)) return acc
  acc.push({
    id: name,
    label: formatHinweisIconLabel(name),
    Icon: value as LucideIcon,
  })
  return acc
}, [])

const DEFAULT_HINWEIS_ICON_ID = 'Lightbulb'

const detectMaxEmojiVersion = (): number => {
  if (typeof document === 'undefined') return 999
  try {
    const testColorEmoji = (char: string): boolean => {
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 32
      const ctx = canvas.getContext('2d')
      if (!ctx) return true
      ctx.font = '24px sans-serif'
      ctx.fillText(char, 4, 4)
      const { data } = ctx.getImageData(0, 0, 32, 32)
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 20) continue
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        if (Math.abs(r - g) > 10 || Math.abs(g - b) > 10 || Math.abs(r - b) > 10) {
          return true
        }
      }
      return false
    }

    const supportsV14 = testColorEmoji('\u{1FAE0}')
    const supportsV15 = supportsV14 && testColorEmoji('\u{1FAE8}')
    if (supportsV15) return 999
    if (supportsV14) return 14
    return 13.1
  } catch {
    return 999
  }
}

let cachedMaxEmojiVersion: number | null = null
const getMaxEmojiVersion = () => {
  if (cachedMaxEmojiVersion === null) {
    cachedMaxEmojiVersion = detectMaxEmojiVersion()
  }
  return cachedMaxEmojiVersion
}
// Background color palette (same as FileManager)
const BG_COLORS = [
  '#ffffff',
  '#FFF0F0',
  '#FFF4E6',
  '#FFFAE6',
  '#F0F9EE',
  '#EEF9F9',
  '#F0F0FF',
  '#F9F0FF',
  '#FFF0F9',
]

// Preset background themes (same as Formelbox)
const BG_PRESETS: { id: string; css: string; animation?: string; label: string }[] = [
  { id: 'default', label: 'Default', css: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)' },
  { id: 'sunset', label: 'Sunset', css: 'linear-gradient(to top, rgba(255, 200, 150, 0.25) 0%, rgba(255, 180, 140, 0.15) 30%, rgba(255, 220, 200, 0.08) 60%, transparent 100%), linear-gradient(to top, #fef6f0 0%, #fdfbf9 100%)' },
  { id: 'ocean', label: 'Ocean', css: 'linear-gradient(to top, rgba(150, 200, 220, 0.25) 0%, rgba(170, 210, 230, 0.15) 30%, rgba(190, 220, 240, 0.08) 60%, transparent 100%), linear-gradient(to bottom, #f8fbfd 0%, #eef5f8 100%)' },
  { id: 'forest', label: 'Forest', css: 'linear-gradient(to top, rgba(140, 180, 140, 0.22) 0%, rgba(150, 190, 150, 0.12) 35%, rgba(170, 200, 170, 0.06) 65%, transparent 100%), linear-gradient(to top, #f4f8f4 0%, #fafcfa 100%)' },
  { id: 'midnight', label: 'Midnight', css: 'radial-gradient(circle at 20% 20%, rgba(100, 100, 140, 0.08) 0%, transparent 30%), radial-gradient(circle at 80% 30%, rgba(90, 90, 130, 0.06) 0%, transparent 25%), radial-gradient(circle at 50% 70%, rgba(110, 110, 150, 0.05) 0%, transparent 35%), linear-gradient(135deg, #f0f0f5 0%, #e8e8f0 100%)' },
  { id: 'lava', label: 'Lava', css: '#f5f6fa', animation: 'lava' },
  { id: 'shimmer', label: 'Shimmer', css: 'linear-gradient(105deg, #f7f8fa 0%, #f7f8fa 45%, rgba(255,255,255,0.7) 50%, #f7f8fa 55%, #f7f8fa 100%)', animation: 'shimmerMove 5s ease-in-out infinite' },
  { id: 'breathe', label: 'Orbs', css: '#f7f9fc', animation: 'breathe' },
  { id: 'drift', label: 'Drift', css: 'linear-gradient(45deg, rgba(220, 235, 250, 0.5) 0%, rgba(245, 230, 250, 0.5) 25%, rgba(230, 250, 240, 0.5) 50%, rgba(250, 240, 230, 0.5) 75%, rgba(220, 235, 250, 0.5) 100%)', animation: 'driftMove 6s ease-in-out infinite' },
]

const LEFT_MARGIN_HOVER_RIGHT_SHIFT_PX = 36

// Floating Orbs Background Component with scroll parallax effect
const FloatingOrbsBg = () => {
  const [scrollProgress, setScrollProgress] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      // Center the effect: 0 when widget is in middle of viewport
      const centerY = rect.top + rect.height / 2
      const progress = (viewportHeight / 2 - centerY) / viewportHeight
      setScrollProgress(progress)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const orbs = [
    { size: 25, color: 'rgba(160, 200, 240, 0.5)', animation: 'floatOrb1', top: '10%', left: '5%', scrollPath: { x: [0, 40, -40], y: [0, -35, 35] } },
    { size: 20, color: 'rgba(200, 170, 230, 0.45)', animation: 'floatOrb2', top: '30%', left: '80%', scrollPath: { x: [0, -35, 35], y: [0, 30, -30] } },
    { size: 30, color: 'rgba(170, 220, 200, 0.5)', animation: 'floatOrb3', top: '60%', left: '15%', scrollPath: { x: [0, -30, 30], y: [0, 40, -40] } },
    { size: 22, color: 'rgba(230, 190, 210, 0.5)', animation: 'floatOrb4', top: '20%', left: '50%', scrollPath: { x: [0, 35, -35], y: [0, -40, 40] } },
    { size: 28, color: 'rgba(180, 200, 250, 0.45)', animation: 'floatOrb5', top: '70%', left: '70%', scrollPath: { x: [0, -40, 40], y: [0, 35, -35] } },
    { size: 18, color: 'rgba(210, 180, 240, 0.5)', animation: 'floatOrb6', top: '45%', left: '35%', scrollPath: { x: [0, 30, -30], y: [0, -30, 30] } },
  ]

  // Calculate position based on scroll progress
  const getScrollOffset = (path: { x: number[], y: number[] }) => {
    const x = path.x[1] * scrollProgress
    const y = path.y[1] * scrollProgress
    return { x, y }
  }

  return (
    <div ref={containerRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #f0f4f8 0%, #f7f9fc 50%, #f4f6fa 100%)', borderRadius: 4, pointerEvents: 'none' }}>
      {orbs.map((orb, i) => {
        const offset = getScrollOffset(orb.scrollPath)
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: orb.top,
              left: orb.left,
              width: orb.size,
              height: orb.size,
              transform: `translate(${offset.x}px, ${offset.y}px)`,
              transition: 'transform 0.15s ease-out',
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                background: orb.color,
                borderRadius: '50%',
                filter: 'blur(8px)',
                animation: `${orb.animation} 20s ease-in-out infinite`,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}

// Lava Lamp Background Component (simplified for CopyBox)
const LavaLampBg = () => (
  <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #ddd5e8 0%, #d5dded 50%, #e8d8e0 100%)', borderRadius: 4, pointerEvents: 'none' }}>
    <div style={{
      position: 'absolute',
      width: '60%',
      height: '80%',
      top: '-20%',
      left: '-10%',
      background: 'rgba(160, 100, 220, 0.7)',
      borderRadius: '60% 40% 50% 50% / 50% 60% 40% 50%',
      filter: 'blur(20px)',
      animation: 'lavaBlob1 15s ease-in-out infinite',
    }} />
    <div style={{
      position: 'absolute',
      width: '55%',
      height: '75%',
      top: '20%',
      right: '-15%',
      background: 'rgba(60, 150, 240, 0.7)',
      borderRadius: '50% 60% 40% 50% / 40% 50% 60% 50%',
      filter: 'blur(20px)',
      animation: 'lavaBlob2 12s ease-in-out infinite',
    }} />
    <div style={{
      position: 'absolute',
      width: '50%',
      height: '70%',
      bottom: '-25%',
      left: '25%',
      background: 'rgba(240, 110, 150, 0.65)',
      borderRadius: '40% 50% 60% 50% / 60% 40% 50% 50%',
      filter: 'blur(20px)',
      animation: 'lavaBlob3 18s ease-in-out infinite',
    }} />
  </div>
)

// === PREVIEW DROPZONE (separate component to isolate useDropzone) ===
interface PreviewDropzoneProps {
  draftBgImage: string | null
  draftBgColor: string
  draftBgPresetId: string
  draftBgPosition: { x: number; y: number }
  draftBgZoom: number
  onImageDrop: (dataUrl: string) => void
  onPositionChange: (pos: { x: number; y: number }) => void
  onZoomChange: (zoom: number) => void
  onImageDelete: () => void
  onClickUpload: () => void
}

// Global dropzone tracking - bypasses React completely for maximum speed
let activeDropzoneEl: HTMLDivElement | null = null
let isOver = false
let lastMouseX = 0
let lastMouseY = 0
let isDragging = false
let rafId: number | null = null

// RAF polling loop - checks position every frame, bypasses event queue entirely
function pollDropzone() {
  if (!isDragging || !activeDropzoneEl) {
    rafId = null
    return
  }

  const rect = activeDropzoneEl.getBoundingClientRect()
  const inside = lastMouseX >= rect.left && lastMouseX <= rect.right &&
                 lastMouseY >= rect.top && lastMouseY <= rect.bottom

  if (inside !== isOver) {
    isOver = inside
    activeDropzoneEl.style.borderColor = inside ? '#2C2F2E' : '#d0d0d0'
  }

  rafId = requestAnimationFrame(pollDropzone)
}

if (typeof window !== 'undefined') {
  // Track mouse position continuously - this is very fast
  window.addEventListener('dragover', (e) => {
    lastMouseX = e.clientX
    lastMouseY = e.clientY
    e.preventDefault() // needed to allow drop
  }, true)

  // Start polling when drag enters window
  window.addEventListener('dragenter', () => {
    if (!isDragging) {
      isDragging = true
      if (!rafId) rafId = requestAnimationFrame(pollDropzone)
    }
  }, true)

  // Stop polling
  window.addEventListener('dragend', () => {
    isDragging = false
    if (activeDropzoneEl) activeDropzoneEl.style.borderColor = '#d0d0d0'
    isOver = false
  }, true)

  window.addEventListener('drop', () => {
    isDragging = false
    isOver = false
  }, true)

  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null) {
      isDragging = false
      isOver = false
      if (activeDropzoneEl) activeDropzoneEl.style.borderColor = '#d0d0d0'
    }
  }, true)
}

// === BLOCK DRAG DROP INDICATOR (RAF-based for instant response) ===
let blockDropIndicator: HTMLDivElement | null = null
let blockDragGhost: HTMLDivElement | null = null
let lowerWidgetDragCaptureLayer: HTMLDivElement | null = null
let lowerWidgetDragCaptureActive = false
let isBlockDragging = false
let blockDragRafId: number | null = null
let lastBlockY = 0
let lastBlockX = 0
let editorEl: HTMLElement | null = null
let blockRects: { top: number; bottom: number; el: Element }[] = []
let lastSnapY: number | null = null // Track position for magnetic snap animation
let lastSnapIndex: number | null = null

// Flag to prevent focus on textareas right after drop (currently unused but kept for potential future use)
let blockDropJustHappened = false

// Snap point with semantic meaning
type SnapPoint = {
  y: number
  type: 'before' | 'after' | 'between' | 'replace-empty-p' | 'original-position'
  blockIndex: number // Which block this snap relates to (for 'between', it's the block BEFORE the gap)
  anchorBlockPos?: number | null
  anchorBlockSize?: number | null
  nextBlockPos?: number | null
}
let blockSnapPoints: SnapPoint[] = []

let blockRectsDirty = false
let draggedBlockElForDnd: Element | null = null
let draggedBlockId: string | null = null
let draggedBlockIndexAtStart: number = -1 // Store the index of the dragged block when drag starts
let draggedNodePosAtStart: number = -1 // Store ProseMirror position when drag starts
let blockScrollContainer: HTMLElement | null = null
let lastBlockMeasureAt = 0
let ghostOffsetX = 0
let ghostOffsetY = 0
let ghostHeight = 0
let ghostVisualScale = 1
let ghostMoveRafId: number | null = null
let ghostTargetX: number | null = null
let ghostTargetY: number | null = null
let mouseDownFromDragHandle = false // Track if mousedown was on drag handle
let lastDragHandlePointerDownAt = 0
let dragProbeAttemptSeq = 0
let dragProbeActiveAttempt: number | null = null
let dragProbeDragStartSeen = false
let dragProbeLastMoveLogAt = 0
let lastScrollTime = 0  // For time-based scrolling
let cleanupScheduled = false // Prevent multiple cleanup timeouts
let draggedBlockIsToc = false
let draggedBlockIsCountdown = false
let draggedBlockUsesGhostCenter = false
let lastWidgetDropTraceAt = 0
let blockDragUiPrewarmed = false
let blockDragPrewarmScheduled = false
let blockDragSessionId = 0
let blockDragEventSeq = 0
let lastDragoverLogAt = 0
let lastNativeDragLogAt = 0
let lastRafHeartbeatLogAt = 0
let nativeDragoverSeenInSession = false
let lastNativeDragoverAt = 0
let lastPointerTrackAt = 0
let activeMoveStream: 'none' | 'mouse' | 'pointer' = 'none'
let manualPointerFallbackActive = false
let lastManualFallbackLogAt = 0
let lastNativeScreenX: number | null = null
let lastNativeScreenY: number | null = null
const POINTER_STALE_FALLBACK_MS = 90
const DRAG_AUTOSCROLL_EDGE_PX = 84
let lastGhostDiagAt = 0
let lastGhostDiagX = 0
let lastGhostDiagY = 0
let lastGhostDiagPointerX = 0
let lastGhostDiagPointerY = 0
let lastGhostDiagSnapIndex: number | null = null
let lastLowerBoundaryProbeAt = 0
let lastLowerBoundaryProbeSource = ''
const LOWER_BOUNDARY_PROBE_INTERVAL_MS = 90
let pendingPointerReleaseFinalizeTimer: number | null = null
let syntheticDragoverRafId: number | null = null
let syntheticDragoverX: number | null = null
let syntheticDragoverY: number | null = null
const DRAG_HOVER_LOCK_DELAY_MS = 520
let dragHoverUnlockTimer: number | null = null
let dragHoverUnlockAt = 0
let lastAutoScrollDiagAt = 0
let lastViewportJumpDiagAt = 0
let lastKnownWindowScrollY: number | null = null
let lastKnownWindowScrollX: number | null = null
let lastKnownRootScrollTop: number | null = null
let lastKnownContainerScrollTop: number | null = null

function emitDragHoverLockChange(locked: boolean, unlockAt: number) {
  window.dispatchEvent(new CustomEvent('cs-drag-hover-lock-change', {
    detail: { locked, unlockAt },
  }))
}

function syncLastKnownCursorFromDrag(preferGlobalCursor = false) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const fallbackX = (window as unknown as { _lastMouseX?: number })._lastMouseX
  const fallbackY = (window as unknown as { _lastMouseY?: number })._lastMouseY
  const hasGlobal = typeof fallbackX === 'number' && typeof fallbackY === 'number'
  const x = preferGlobalCursor && hasGlobal
    ? fallbackX
    : (Number.isFinite(lastBlockX) ? lastBlockX : (typeof fallbackX === 'number' ? fallbackX : null))
  const y = preferGlobalCursor && hasGlobal
    ? fallbackY
    : (Number.isFinite(lastBlockY) ? lastBlockY : (typeof fallbackY === 'number' ? fallbackY : null))
  if (typeof x !== 'number' || typeof y !== 'number') return null

  ;(window as unknown as { _lastMouseX?: number })._lastMouseX = x
  ;(window as unknown as { _lastMouseY?: number })._lastMouseY = y

  return { x, y }
}

function storeGlobalCursor(x: number, y: number) {
  if (typeof window === 'undefined') return
  if (!Number.isFinite(x) || !Number.isFinite(y)) return
  ;(window as unknown as { _lastMouseX?: number })._lastMouseX = x
  ;(window as unknown as { _lastMouseY?: number })._lastMouseY = y
}

function writeBlockCursor(source: string, x: number, y: number, extra: Record<string, unknown> = {}) {
  void source
  void extra
  lastBlockX = x
  lastBlockY = y
  storeGlobalCursor(lastBlockX, lastBlockY)
}

function isInVerticalAutoScrollBand(y: number) {
  if (typeof window === 'undefined') return false
  return y <= DRAG_AUTOSCROLL_EDGE_PX || y >= (window.innerHeight - DRAG_AUTOSCROLL_EDGE_PX)
}

function shouldFilterHorizontalOutlierSample(x: number, y: number) {
  if (!isBlockDragging) return false
  if (!isAnyWidgetDragSession()) return false

  const inBand = isInVerticalAutoScrollBand(y) || isInVerticalAutoScrollBand(lastBlockY)
  if (!inBand) return false

  const dx = Math.abs(x - lastBlockX)
  const dy = Math.abs(y - lastBlockY)

  // Phantom samples observed in logs: large horizontal jump with nearly unchanged Y.
  return dx >= 24 && dy <= 2.5
}

function writePointerCursorWithOutlierFilter(source: 'pointermove' | 'mousemove', x: number, y: number, extra: Record<string, unknown> = {}) {
  if (shouldFilterHorizontalOutlierSample(x, y)) {
    writeBlockCursor(`${source}-x-outlier-filtered`, lastBlockX, y, extra)
    return
  }

  writeBlockCursor(source, x, y, extra)
}

function emitPostDragHoverSync(preferGlobalCursor = false) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const coords = syncLastKnownCursorFromDrag(preferGlobalCursor)
  if (!coords) return

  window.dispatchEvent(new CustomEvent('cs-post-drag-hover-sync', {
    detail: { x: coords.x, y: coords.y },
  }))

  document.dispatchEvent(new MouseEvent('mousemove', {
    bubbles: true,
    cancelable: false,
    clientX: coords.x,
    clientY: coords.y,
  }))
}

function setDragHoverLockActive() {
  if (dragHoverUnlockTimer != null) {
    window.clearTimeout(dragHoverUnlockTimer)
    dragHoverUnlockTimer = null
  }
  dragHoverUnlockAt = 0
  document.documentElement.dataset.csDragHoverLock = 'true'
  delete document.documentElement.dataset.csDragHoverUnlockAt
  emitDragHoverLockChange(true, 0)
}

function scheduleDragHoverUnlock(delayMs: number = DRAG_HOVER_LOCK_DELAY_MS) {
  const nextUnlockAt = Date.now() + Math.max(0, delayMs)
  dragHoverUnlockAt = nextUnlockAt
  document.documentElement.dataset.csDragHoverLock = 'true'
  document.documentElement.dataset.csDragHoverUnlockAt = String(nextUnlockAt)
  emitDragHoverLockChange(true, nextUnlockAt)

  if (dragHoverUnlockTimer != null) {
    window.clearTimeout(dragHoverUnlockTimer)
  }

  dragHoverUnlockTimer = window.setTimeout(() => {
    dragHoverUnlockTimer = null
    if (Date.now() < dragHoverUnlockAt - 2) return
    dragHoverUnlockAt = 0
    syncLastKnownCursorFromDrag(true)
    delete document.documentElement.dataset.csDragHoverLock
    delete document.documentElement.dataset.csDragHoverUnlockAt
    emitDragHoverLockChange(false, 0)
    emitPostDragHoverSync(true)
    requestAnimationFrame(() => {
      emitPostDragHoverSync(true)
    })
    window.setTimeout(() => {
      emitPostDragHoverSync(true)
    }, 42)
  }, Math.max(0, nextUnlockAt - Date.now()) + 8)
}

function debugBlockDnd(..._args: unknown[]) {}

let countdownDropTraceSeq = 0
function logCountdownDropTrace(_event: string, _details: Record<string, unknown> = {}) {}

let widgetDropTraceSeq = 0
function logWidgetDropTrace(_event: string, _details: Record<string, unknown> = {}) {}

function summarizeSnapPointForTrace(snapPoint: SnapPoint | null | undefined) {
  if (!snapPoint) return null
  return `${snapPoint.type}@block:${snapPoint.blockIndex}:y:${Math.round(snapPoint.y)}`
}

function summarizeSnapWindowForTrace(points: SnapPoint[], centerIndex: number, radius = 2) {
  const start = Math.max(0, centerIndex - radius)
  const end = Math.min(points.length, centerIndex + radius + 1)
  return points.slice(start, end).map((sp, offset) => {
    const index = start + offset
    return `${index}:${summarizeSnapPointForTrace(sp)}`
  })
}

function isWidgetBlockTypeForTrace(type: string) {
  return type === 'copyBox' || type === 'hinweis' || type === 'trennstrich' || type === 'codeBox' || type === 'formulaBox' || type === 'tableOfContents' || type === 'countdown' || type === 'fileManager'
}

function summarizeBlockOrderForTrace(blocks: Array<{ pos: number; type: string; isEmpty?: boolean }>) {
  return blocks.map((block, index) => `${index}:${block.type}@${block.pos}${block.isEmpty ? ':empty' : ''}`).join(' | ')
}

function logWidgetDropTraceSummary(_label: string, _summary: string) {}

function logBlockDragTrace(_event: string, _details: Record<string, unknown> = {}) {}

function isDragDiagnosticsEnabled() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  const forced = (window as unknown as { __csDndDiagnosticsForce?: boolean }).__csDndDiagnosticsForce
  if (forced === true) return true
  if (forced === false) return false
  return document.documentElement.dataset.csDndDiagnostics === 'true'
}

function logDragDiagnostic(_event: string, _details: Record<string, unknown> = {}) {}

function getElementHitStackAtPoint(x: number, y: number) {
  if (typeof document === 'undefined') return []
  const top = document.elementFromPoint(x, y) as HTMLElement | null
  if (!top) return []

  const stack: Array<Record<string, unknown>> = []
  let current: HTMLElement | null = top
  let depth = 0
  while (current && depth < 6) {
    const style = window.getComputedStyle(current)
    const rect = current.getBoundingClientRect()
    stack.push({
      depth,
      tag: current.tagName,
      id: current.id || null,
      className: current.className || null,
      dataMarginHover: current.getAttribute('data-margin-hover'),
      dataDragHandle: current.getAttribute('data-drag-handle'),
      dataCopyboxDropdown: current.getAttribute('data-copybox-dropdown'),
      dataFormelboxDropdown: current.getAttribute('data-formelbox-dropdown'),
      pointerEvents: style.pointerEvents,
      position: style.position,
      zIndex: style.zIndex,
      rect: {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        right: Math.round(rect.right),
        bottom: Math.round(rect.bottom),
      },
    })
    current = current.parentElement
    depth += 1
  }
  return stack
}

function logLowerBoundaryProbe(source: string, force = false) {
  if (!isDragDiagnosticsEnabled()) return
  if (!isBlockDragging) return
  if (!isLowerWidgetDragSession()) return

  const now = performance.now()
  if (!force && source === lastLowerBoundaryProbeSource && now - lastLowerBoundaryProbeAt < LOWER_BOUNDARY_PROBE_INTERVAL_MS) {
    return
  }
  lastLowerBoundaryProbeAt = now
  lastLowerBoundaryProbeSource = source

  const editorRect = editorEl?.getBoundingClientRect() ?? null
  const pointerX = lastBlockX
  const pointerY = lastBlockY
  const ghostX = pointerX - ghostOffsetX
  const ghostY = pointerY - ghostOffsetY
  const dxToEditorLeft = editorRect ? Math.round(pointerX - editorRect.left) : null
  const dxToEditorRight = editorRect ? Math.round(editorRect.right - pointerX) : null
  const nearEditorLeftEdge = typeof dxToEditorLeft === 'number' ? Math.abs(dxToEditorLeft) <= 48 : false

  logDragDiagnostic('lower3-boundary-probe', {
    source,
    pointerX,
    pointerY,
    ghostX,
    ghostY,
    ghostOffsetX,
    ghostOffsetY,
    nearEditorLeftEdge,
    dxToEditorLeft,
    dxToEditorRight,
    nativeDragoverSeenInSession,
    lastNativeDragoverAt,
    manualPointerFallbackActive,
    dragHoverLock: document.documentElement.dataset.csDragHoverLock === 'true',
    widgetMenuOwner: document.documentElement.dataset.csWidgetMenuOwner ?? null,
    hitStack: getElementHitStackAtPoint(pointerX, pointerY),
  })
}

function dispatchSyntheticGlobalDragEvent(type: 'dragover' | 'drop' | 'dragend', x: number, y: number) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    screenX: x,
    screenY: y,
  })
  window.dispatchEvent(event)
}

function scheduleSyntheticDragover(x: number, y: number) {
  syntheticDragoverX = x
  syntheticDragoverY = y
  if (syntheticDragoverRafId != null) return
  syntheticDragoverRafId = requestAnimationFrame(() => {
    syntheticDragoverRafId = null
    if (syntheticDragoverX == null || syntheticDragoverY == null) return
    dispatchSyntheticGlobalDragEvent('dragover', syntheticDragoverX, syntheticDragoverY)
  })
}

function shouldAdoptNativeDragCoords(x: number, y: number, now: number) {
  if (x === 0 && y === 0) return false
  if (!isBlockDragging) return false

  const pointerStale = (now - lastPointerTrackAt) > POINTER_STALE_FALLBACK_MS
  if (!pointerStale) return false
  return true
}

function adoptNativeDragCoordsWithStableX(x: number, y: number) {
  const hasPointerDrivenSource = activeMoveStream !== 'none' && lastPointerTrackAt > 0
  if (hasPointerDrivenSource) {
    writeBlockCursor('native-adopt-y-only', lastBlockX, y, {
      incomingX: x,
      incomingY: y,
    })
  } else {
    writeBlockCursor('native-adopt-xy', x, y)
  }
}

function isLowerWidgetDragSession() {
  const dragClass = (draggedBlockElForDnd as HTMLElement | null)?.className || ''
  return /node-copyBox|node-hinweis|node-trennstrich|copybox-wrapper|node-formulaBox|formelbox-wrapper|node-tableOfContents|toc-wrapper/.test(dragClass)
}

function isAnyWidgetDragSession() {
  const dragClass = (draggedBlockElForDnd as HTMLElement | null)?.className || ''
  return /node-copyBox|node-hinweis|node-trennstrich|copybox-wrapper|node-formulaBox|formelbox-wrapper|node-tableOfContents|toc-wrapper|node-codeBox|codebox-wrapper|node-countdown|countdown-node-wrapper|countdown-wrapper|node-fileManager|filemanager-node-wrapper|filemanager-wrapper/.test(dragClass)
}

function isNativeDragDisabledForSession() {
  return isLowerWidgetDragSession()
}

function resolveNativeDragCoords(event: DragEvent, now: number) {
  let resolvedX = event.clientX
  let resolvedY = event.clientY

  const isLowerWidgetDrag = isLowerWidgetDragSession()

  if (isLowerWidgetDrag && event.screenX !== 0 && event.screenY !== 0) {
    if (lastNativeScreenX != null && lastNativeScreenY != null) {
      const deltaScreenX = event.screenX - lastNativeScreenX
      const deltaScreenY = event.screenY - lastNativeScreenY
      resolvedX = lastBlockX + deltaScreenX
      resolvedY = lastBlockY + deltaScreenY
    }
  }

  if (event.screenX !== 0) lastNativeScreenX = event.screenX
  if (event.screenY !== 0) lastNativeScreenY = event.screenY

  return { x: resolvedX, y: resolvedY }
}

function clearPendingPointerReleaseFinalize() {
  if (pendingPointerReleaseFinalizeTimer != null) {
    window.clearTimeout(pendingPointerReleaseFinalizeTimer)
    pendingPointerReleaseFinalizeTimer = null
  }
}

function schedulePointerReleaseFinalize(reason: string, x: number, y: number) {
  clearPendingPointerReleaseFinalize()
  pendingPointerReleaseFinalizeTimer = window.setTimeout(() => {
    pendingPointerReleaseFinalizeTimer = null
    if (!isBlockDragging) return

    const fallbackX = x || lastBlockX
    const fallbackY = y || lastBlockY
    logBlockDragTrace('pointer release forced finalize', {
      reason,
      clientX: fallbackX,
      clientY: fallbackY,
      hasSnap: lastSnapIndex !== null,
      nativeDragoverSeenInSession,
      lastNativeDragoverAt,
    })

    dispatchSyntheticGlobalDragEvent('drop', fallbackX, fallbackY)

    window.setTimeout(() => {
      if (!isBlockDragging) return
      dispatchSyntheticGlobalDragEvent('dragend', fallbackX, fallbackY)

      window.setTimeout(() => {
        if (!isBlockDragging) return
        stopBlockDrag()
      }, 20)
    }, 20)
  }, 90)
}

function applyBlockGhostPosition(x: number, y: number) {
  if (!blockDragGhost) return
  blockDragGhost.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${ghostVisualScale})`
}

function scheduleBlockGhostPosition(x: number, y: number) {
  ghostTargetX = x
  ghostTargetY = y
  if (ghostMoveRafId != null) return
  ghostMoveRafId = requestAnimationFrame(() => {
    ghostMoveRafId = null
    if (ghostTargetX == null || ghostTargetY == null) return
    applyBlockGhostPosition(ghostTargetX, ghostTargetY)
  })
}

function ensureBlockDragGhost() {
  if (blockDragGhost && !document.body.contains(blockDragGhost)) {
    blockDragGhost = null
  }
  if (!blockDragGhost) {
    // Clean up any stale/orphan ghosts first to guarantee a single live instance.
    document.querySelectorAll('[data-block-drag-ghost]').forEach((el) => el.remove())
    blockDragGhost = document.createElement('div')
    blockDragGhost.setAttribute('data-block-drag-ghost', 'true')
    blockDragGhost.style.cssText = `
      position: fixed;
      left: 0;
      top: 0;
      pointer-events: none;
      z-index: 100001;
      font-family: Satoshi, Inter Variable, system-ui;
      display: none;
      visibility: hidden;
      opacity: 0;
      transform-origin: top left;
      will-change: transform;
      backface-visibility: hidden;
    `
    document.body.appendChild(blockDragGhost)
  } else if (!document.body.contains(blockDragGhost)) {
    document.body.appendChild(blockDragGhost)
  }
}

function ensureLowerWidgetDragCaptureLayer() {
  if (lowerWidgetDragCaptureLayer && !document.body.contains(lowerWidgetDragCaptureLayer)) {
    lowerWidgetDragCaptureLayer = null
  }

  if (!lowerWidgetDragCaptureLayer) {
    lowerWidgetDragCaptureLayer = document.createElement('div')
    lowerWidgetDragCaptureLayer.setAttribute('data-lower-widget-drag-capture', 'true')
    lowerWidgetDragCaptureLayer.style.cssText = `
      position: fixed;
      inset: 0;
      background: transparent;
      z-index: 2147483000;
      pointer-events: auto;
      cursor: grabbing;
    `

    lowerWidgetDragCaptureLayer.addEventListener('dragover', (e) => {
      if (!isBlockDragging || !lowerWidgetDragCaptureActive) return
      nativeDragoverSeenInSession = true
      lastNativeDragoverAt = performance.now()
      writeBlockCursor('lower-capture-dragover', e.clientX, e.clientY, {
        screenX: e.screenX,
        screenY: e.screenY,
      })
      scheduleBlockGhostPosition(lastBlockX - ghostOffsetX, lastBlockY - ghostOffsetY)
      e.preventDefault()
    }, { passive: false })

    lowerWidgetDragCaptureLayer.addEventListener('drop', (e) => {
      if (!isBlockDragging || !lowerWidgetDragCaptureActive) return
      e.preventDefault()
    }, { passive: false })
  }

  if (!document.body.contains(lowerWidgetDragCaptureLayer)) {
    document.body.appendChild(lowerWidgetDragCaptureLayer)
  }
}

function removeLowerWidgetDragCaptureLayer() {
  if (!lowerWidgetDragCaptureLayer) return
  lowerWidgetDragCaptureLayer.remove()
  lowerWidgetDragCaptureLayer = null
}

function prewarmBlockDragUi(editorHint?: HTMLElement | null, skipLayoutWarm = false) {
  if (blockDragUiPrewarmed) return

  ensureBlockDragGhost()
  if (!blockDragGhost) return
  const indicator = getBlockDropIndicator()
  indicator.style.display = 'none'
  indicator.style.opacity = '0'

  const editor = editorHint || (document.querySelector('.tiptap-editor') as HTMLElement | null)
  if (!editor) return

  if (!skipLayoutWarm) {
    const warmNodes = editor.querySelectorAll('p, h1, h2, h3, h4, h5, h6, .formelbox-wrapper, .toc-wrapper, .countdown-node-wrapper, .filemanager-node-wrapper')
    const warmLimit = Math.min(12, warmNodes.length)
    for (let i = 0; i < warmLimit; i += 1) {
      ;(warmNodes[i] as HTMLElement).getBoundingClientRect()
    }
  }

  blockDragUiPrewarmed = true
}

function scheduleBlockDragPrewarm(maxAttempts = 20) {
  if (blockDragUiPrewarmed || blockDragPrewarmScheduled) return
  blockDragPrewarmScheduled = true

  let attempts = 0
  const tryPrewarm = () => {
    if (blockDragUiPrewarmed) {
      blockDragPrewarmScheduled = false
      return
    }
    attempts += 1
    const editor = document.querySelector('.tiptap-editor') as HTMLElement | null
    if (!editor) {
      if (attempts < maxAttempts) {
        requestAnimationFrame(tryPrewarm)
      } else {
        blockDragPrewarmScheduled = false
      }
      return
    }

    const run = () => {
      prewarmBlockDragUi(editor, false)
      blockDragPrewarmScheduled = false
    }

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      ;(window as Window & { requestIdleCallback: (cb: IdleRequestCallback) => number }).requestIdleCallback(() => run())
    } else {
      setTimeout(run, 0)
    }
  }

  requestAnimationFrame(tryPrewarm)
}

// Immediately hide all drag UI elements.
// During an active block drag the ghost must stay visible — pass force=true
// to override (used by stopBlockDrag and dragstart cleanup only).
function hideBlockDragUI(force = false, reason: string = 'unspecified') {
  if (!force && isBlockDragging) {
    logBlockDragTrace('hideBlockDragUI blocked', { force, reason })
    return
  }
  logBlockDragTrace('hideBlockDragUI apply', { force, reason })
  // Hide and reuse ghost to avoid first-use jank.
  if (blockDragGhost) {
    if (ghostMoveRafId != null) {
      cancelAnimationFrame(ghostMoveRafId)
      ghostMoveRafId = null
    }
    ghostTargetX = null
    ghostTargetY = null
    blockDragGhost.style.display = 'none'
    blockDragGhost.style.visibility = 'hidden'
    blockDragGhost.style.opacity = '0'
    blockDragGhost.style.transform = 'translate3d(0,0,0) scale(1)'
    blockDragGhost.innerHTML = ''
  }
  // Also remove any orphaned ghosts that might be stuck
  document.querySelectorAll('[data-block-drag-ghost]').forEach(el => {
    if (el !== blockDragGhost) el.remove()
  })

  // Hide and reuse drop indicator.
  if (blockDropIndicator) {
    blockDropIndicator.style.display = 'none'
    blockDropIndicator.style.opacity = '0'
  }
  // Also remove any orphaned indicators
  document.querySelectorAll('[data-block-drop-indicator]').forEach(el => {
    if (el !== blockDropIndicator) el.remove()
  })
  removeLowerWidgetDragCaptureLayer()
}

function renderParagraphDragGhost(ghostElement: HTMLElement, dragHandle: HTMLElement | null, startX: number, startY: number) {
  const elementRect = ghostElement.getBoundingClientRect()
  const elementWidth = ghostElement.offsetWidth
  ghostHeight = elementRect.height

  let capturedOffsetX: number
  let capturedOffsetY: number

  if (dragHandle) {
    const handleRect = dragHandle.getBoundingClientRect()
    const handleCenterX = handleRect.left + handleRect.width / 2
    const handleCenterY = handleRect.top + handleRect.height / 2
    capturedOffsetX = handleCenterX - elementRect.left
    capturedOffsetY = handleCenterY - elementRect.top
  } else {
    capturedOffsetX = startX - elementRect.left
    capturedOffsetY = startY - elementRect.top
  }

  ghostOffsetX = capturedOffsetX
  ghostOffsetY = capturedOffsetY
  lastBlockX = startX
  lastBlockY = startY

  ensureBlockDragGhost()
  if (!blockDragGhost) return

  const applyTextLikeStyles = (source: HTMLElement, target: HTMLElement) => {
    const computed = getComputedStyle(source)
    const props = [
      'font-family',
      'font-size',
      'font-weight',
      'line-height',
      'letter-spacing',
      'text-transform',
      'text-align',
      'color',
      'white-space',
      'word-break',
      'word-spacing',
    ]
    props.forEach((prop) => {
      target.style.setProperty(prop, computed.getPropertyValue(prop))
    })
  }

  blockDragGhost.innerHTML = ''
  const isHeadingGhost = /^H[1-7]$/i.test(ghostElement.tagName) || ghostElement.classList.contains('cs-heading')

  let clone: HTMLElement
  if (isHeadingGhost) {
    const headingTag = /^H[1-7]$/i.test(ghostElement.tagName) ? ghostElement.tagName.toLowerCase() : 'h1'
    clone = document.createElement(headingTag)
    const content = ghostElement.querySelector('.cs-heading-content') as HTMLElement | null
    if (content) {
      clone.appendChild(content.cloneNode(true))
    } else {
      clone.textContent = ghostElement.textContent ?? ''
    }
    clone.style.display = 'block'
    applyTextLikeStyles(ghostElement, clone)
  } else {
    clone = ghostElement.cloneNode(true) as HTMLElement
    applyTextLikeStyles(ghostElement, clone)
  }

  clone.querySelectorAll('.cs-heading-toggle, .cs-heading-collapsed-indicator').forEach((el) => el.remove())
  clone.style.margin = '0'
  clone.style.width = `${elementWidth}px`
  clone.style.background = 'transparent'

  blockDragGhost.style.transform = 'none'
  blockDragGhost.style.boxShadow = 'none'
  blockDragGhost.style.borderRadius = '4px'
  blockDragGhost.style.overflow = 'visible'
  blockDragGhost.style.background = '#f5f5f5'
  blockDragGhost.style.padding = '2px'
  blockDragGhost.style.border = 'none'
  blockDragGhost.style.boxSizing = 'content-box'
  blockDragGhost.appendChild(clone)

  ghostVisualScale = 1
  applyBlockGhostPosition(startX - ghostOffsetX, startY - ghostOffsetY)
  blockDragGhost.style.display = 'block'
  blockDragGhost.style.visibility = 'visible'
  blockDragGhost.style.opacity = '0.85'
}

function createParagraphDragOverlay(block: HTMLElement) {
  const isHeadingBlock = /^H[1-7]$/i.test(block.tagName) || block.classList.contains('cs-heading')
  if (isHeadingBlock) return

  const proseMirror = block.closest('.ProseMirror') as HTMLElement | null
  const editorWrapper = proseMirror?.parentElement as HTMLElement | null
  if (!editorWrapper) return

  const wrapperRect = editorWrapper.getBoundingClientRect()
  const rect = block.getBoundingClientRect()

  const overlay = document.createElement('div')
  overlay.setAttribute('data-drag-overlay', 'true')
  overlay.style.cssText = `
    position: absolute;
    left: ${rect.left - wrapperRect.left}px;
    top: ${rect.top - wrapperRect.top}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    background: rgba(255, 255, 255, 0.6);
    pointer-events: none;
    z-index: 10;
  `
  editorWrapper.appendChild(overlay)
}

function isScrollableY(el: HTMLElement): boolean {
  const style = getComputedStyle(el)
  const overflowY = style.overflowY
  const canScroll = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
  return canScroll && el.scrollHeight > el.clientHeight + 1
}

function findScrollContainer(startEl: HTMLElement | null): HTMLElement | null {
  if (!startEl) return null
  let el: HTMLElement | null = startEl
  while (el && el !== document.body) {
    if (isScrollableY(el)) return el
    el = el.parentElement
  }
  return null
}

function getDefaultScrollContainer(): HTMLElement | null {
  const scrolling = document.scrollingElement
  return scrolling instanceof HTMLElement ? scrolling : null
}

function maybeAutoScrollDuringDrag(): boolean {
  if (!isBlockDragging) return false
  if (typeof window === 'undefined') return false

  // Time-based scrolling: normalize to 60fps regardless of actual framerate
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const deltaTime = lastScrollTime > 0 ? now - lastScrollTime : 16.67
  lastScrollTime = now
  // Clamp frame-time spikes to avoid abrupt viewport jumps when RAF stalls briefly
  // (e.g. compositor hiccup while dragging near viewport edge).
  const clampedDeltaTime = Math.max(8.33, Math.min(deltaTime, 33.34))
  const timeScale = clampedDeltaTime / 16.67  // 1.0 at 60fps, ~2.0 at 30fps, ~0.5 at 120fps

  const edgePx = DRAG_AUTOSCROLL_EDGE_PX
  // 6 speed zones measured from INNER edge of scroll zone (where you enter):
  // Each zone is 20px, speeds go 2 → 4 → 6 → 8 → 10 → 12
  const zone1End = 20   // 0-20px from inner edge
  const zone2End = 40   // 20-40px
  const zone3End = 60   // 40-60px
  const zone4End = 80   // 60-80px
  const zone5End = 100  // 80-100px
  // zone6: 100-120px (at viewport edge)

  const speed1 = 1
  const speed2 = 2
  const speed3 = 4
  const speed4 = 6
  const speed5 = 8
  const speed6 = 10

  const y = lastBlockY
  const vh = window.innerHeight
  let baseSpeed = 0

  // Scroll up: mouse near top
  if (y <= edgePx) {
    const distFromInner = edgePx - y
    if (distFromInner <= zone1End) {
      baseSpeed = -speed1
    } else if (distFromInner <= zone2End) {
      baseSpeed = -speed2
    } else if (distFromInner <= zone3End) {
      baseSpeed = -speed3
    } else if (distFromInner <= zone4End) {
      baseSpeed = -speed4
    } else if (distFromInner <= zone5End) {
      baseSpeed = -speed5
    } else {
      baseSpeed = -speed6
    }
  }
  // Scroll down: mouse near bottom
  else if (y >= vh - edgePx) {
    const distFromInner = y - (vh - edgePx)
    if (distFromInner <= zone1End) {
      baseSpeed = speed1
    } else if (distFromInner <= zone2End) {
      baseSpeed = speed2
    } else if (distFromInner <= zone3End) {
      baseSpeed = speed3
    } else if (distFromInner <= zone4End) {
      baseSpeed = speed4
    } else if (distFromInner <= zone5End) {
      baseSpeed = speed5
    } else {
      baseSpeed = speed6
    }
  }

  if (baseSpeed === 0) {
    lastScrollTime = 0  // Reset when not scrolling
    return false
  }

  // Apply time scaling for consistent speed regardless of framerate
  const delta = Math.round(baseSpeed * timeScale)
  if (delta === 0) return false

  const scrollEl = blockScrollContainer || getDefaultScrollContainer()
  if (!scrollEl) {
    const shouldLog = isDragDiagnosticsEnabled() && (Math.abs(delta) >= 6 || now - lastAutoScrollDiagAt > 120)
    if (shouldLog) {
      lastAutoScrollDiagAt = now
      logDragDiagnostic('autoscroll-window', {
        y: Math.round(y),
        vh,
        edgePx,
        baseSpeed,
        delta,
        deltaTime: Math.round(deltaTime * 100) / 100,
        clampedDeltaTime: Math.round(clampedDeltaTime * 100) / 100,
        timeScale: Math.round(timeScale * 1000) / 1000,
      })
    }
    window.scrollBy(0, delta)
    return true
  }

  const prev = scrollEl.scrollTop
  scrollEl.scrollTop = prev + delta
  const changed = scrollEl.scrollTop !== prev
  const shouldLog = isDragDiagnosticsEnabled() && (changed && (Math.abs(delta) >= 6 || now - lastAutoScrollDiagAt > 120))
  if (shouldLog) {
    lastAutoScrollDiagAt = now
    logDragDiagnostic('autoscroll-container', {
      y: Math.round(y),
      vh,
      edgePx,
      baseSpeed,
      delta,
      deltaTime: Math.round(deltaTime * 100) / 100,
      clampedDeltaTime: Math.round(clampedDeltaTime * 100) / 100,
      timeScale: Math.round(timeScale * 1000) / 1000,
      scrollTopBefore: prev,
      scrollTopAfter: scrollEl.scrollTop,
      scrollHeight: scrollEl.scrollHeight,
      clientHeight: scrollEl.clientHeight,
      changed,
    })
  }
  return changed
}

function getEditorGapPx(editor: HTMLElement): number {
  const style = getComputedStyle(editor)
  const gap = parseFloat(style.rowGap || style.gap || '')
  return Number.isFinite(gap) && gap > 0 ? gap : 10
}

function resolveDocBlockMetaFromDom(el: Element | null): { pos: number; size: number; type: string } | null {
  if (!el || typeof window === 'undefined') return null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const view = (window as any).tiptapEditor?.view
  if (!view) return null

  const blockTypes = ['copyBox', 'hinweis', 'trennstrich', 'codeBox', 'formulaBox', 'tableOfContents', 'countdown', 'fileManager', 'paragraph', 'heading']

  const resolveFromPos = (rawPos: number) => {
    const pos = Math.max(0, Math.min(rawPos, view.state.doc.content.size))
    const direct = view.state.doc.nodeAt(pos)
    if (direct && blockTypes.includes(direct.type.name)) {
      return { pos, size: direct.nodeSize, type: direct.type.name }
    }

    for (const offset of [-1, 1, -2, 2]) {
      const checkPos = pos + offset
      if (checkPos < 0 || checkPos > view.state.doc.content.size) continue
      const candidate = view.state.doc.nodeAt(checkPos)
      if (candidate && blockTypes.includes(candidate.type.name)) {
        return { pos: checkPos, size: candidate.nodeSize, type: candidate.type.name }
      }
    }

    const $pos = view.state.doc.resolve(pos)
    for (let d = $pos.depth; d >= 0; d--) {
      const node = $pos.node(d)
      if (blockTypes.includes(node.type.name)) {
        const resolvedPos = d === 0 ? 0 : $pos.before(d)
        return { pos: resolvedPos, size: node.nodeSize, type: node.type.name }
      }
    }

    return null
  }

  try {
    return resolveFromPos(view.posAtDOM(el, 0))
  } catch {
    return null
  }
}

function buildSnapPointsFromRects(
  editor: HTMLElement,
  rects: { top: number; bottom: number; el: Element }[],
  draggedEl?: Element | null,
  draggedIndex?: number
): SnapPoint[] {
  if (rects.length === 0) return []
  const gap = getEditorGapPx(editor)
  const halfGap = gap / 2

  // Helper to check if element is an empty paragraph
  const isEmptyParagraph = (el: Element) =>
    el.tagName === 'P' && (el.textContent?.trim() === '' || el.innerHTML === '<br>')


  // Use the pre-computed draggedIndex if available (most reliable)
  // This is computed in startBlockDrag BEFORE the element might be removed from DOM
  let draggedBlockIndex = draggedIndex !== undefined && draggedIndex >= 0 && draggedIndex < rects.length
    ? draggedIndex
    : -1
  let matchStrategy = draggedBlockIndex >= 0 ? 'pre-computed' : 'none'

  // Fallback strategies if draggedIndex wasn't provided or is invalid
  if (draggedBlockIndex === -1) {
    // Strategy 1: Check for data-block-dragging attribute
    for (let i = 0; i < rects.length; i++) {
      if (rects[i].el.hasAttribute('data-block-dragging')) {
        draggedBlockIndex = i
        matchStrategy = 'attribute'
        break
      }
    }
  }

  if (draggedBlockIndex === -1 && draggedEl) {
    // Strategy 2: Check if any element contains the dragged element
    for (let i = 0; i < rects.length; i++) {
      const el = rects[i].el
      if (el === draggedEl || el.contains(draggedEl) || draggedEl.contains(el)) {
        draggedBlockIndex = i
        matchStrategy = 'reference'
        break
      }
    }
  }

  // Helper to check if this is the dragged block
  const isDraggedBlock = (index: number) => index === draggedBlockIndex

  const rectBlockMeta = rects.map((rect) => resolveDocBlockMetaFromDom(rect.el))

  const snapPoints: SnapPoint[] = []

  const firstEl = rects[0].el
  const lastEl = rects[rects.length - 1].el
  const firstMarginTop = parseFloat(getComputedStyle(firstEl).marginTop) || 0

  // Before first block - only if first block is NOT an empty paragraph and NOT the dragged block
  if (!isEmptyParagraph(firstEl) && !isDraggedBlock(0)) {
    snapPoints.push({
      y: rects[0].top - firstMarginTop / 2 - halfGap,
      type: 'before',
      blockIndex: 0,
      anchorBlockPos: rectBlockMeta[0]?.pos ?? null,
      anchorBlockSize: rectBlockMeta[0]?.size ?? null,
    })
  }

  // Process each block
  for (let i = 0; i < rects.length; i++) {
    const currentEl = rects[i].el
    const nextEl = i < rects.length - 1 ? rects[i + 1].el : null

    const currentIsEmptyP = isEmptyParagraph(currentEl)
    const currentIsDragged = isDraggedBlock(i)
    const nextIsEmptyP = nextEl && isEmptyParagraph(nextEl)
    const nextIsDragged = nextEl && isDraggedBlock(i + 1)

    if (currentIsEmptyP) {
      // Empty paragraph: snap in its center (widget will REPLACE this paragraph)
      const centerY = (rects[i].top + rects[i].bottom) / 2
      snapPoints.push({
        y: centerY,
        type: 'replace-empty-p',
        blockIndex: i,
        anchorBlockPos: rectBlockMeta[i]?.pos ?? null,
        anchorBlockSize: rectBlockMeta[i]?.size ?? null,
      })
    } else if (currentIsDragged) {
      // Dragged block: snap in its center (original position)
      const centerY = (rects[i].top + rects[i].bottom) / 2
      snapPoints.push({
        y: centerY,
        type: 'original-position',
        blockIndex: i,
        anchorBlockPos: rectBlockMeta[i]?.pos ?? null,
        anchorBlockSize: rectBlockMeta[i]?.size ?? null,
      })
    } else if (nextEl && !nextIsEmptyP && !nextIsDragged) {
      // Normal block followed by another normal block: snap between them
      // Use exact midpoint between bottom of current and top of next
      const y = (rects[i].bottom + rects[i + 1].top) / 2
      snapPoints.push({
        y,
        type: 'between',
        blockIndex: i,
        anchorBlockPos: rectBlockMeta[i]?.pos ?? null,
        anchorBlockSize: rectBlockMeta[i]?.size ?? null,
        nextBlockPos: rectBlockMeta[i + 1]?.pos ?? null,
      })
    }
    // If next is empty paragraph or dragged block, we don't add a "between" snap
  }

  // After last block - only if last block is NOT an empty paragraph and NOT the dragged block
  if (!isEmptyParagraph(lastEl) && !isDraggedBlock(rects.length - 1)) {
    snapPoints.push({
      y: rects[rects.length - 1].bottom + halfGap,
      type: 'after',
      blockIndex: rects.length - 1,
      anchorBlockPos: rectBlockMeta[rects.length - 1]?.pos ?? null,
      anchorBlockSize: rectBlockMeta[rects.length - 1]?.size ?? null,
    })
  }

  // Sort by Y and de-dupe near-identical points
  snapPoints.sort((a, b) => a.y - b.y)
  const unique: SnapPoint[] = []
  for (const sp of snapPoints) {
    const prev = unique[unique.length - 1]
    if (!prev || Math.abs(sp.y - prev.y) > 8) {
      unique.push(sp)
    }
  }
  return unique
}

function getBlockDropIndicator(): HTMLDivElement {
  // Ensure only ONE indicator exists - remove any stale ones
  if (blockDropIndicator && !document.body.contains(blockDropIndicator)) {
    blockDropIndicator = null
  }
  if (!blockDropIndicator) {
    // Clean up any orphaned indicators from HMR/fast refresh
    document.querySelectorAll('[data-block-drop-indicator]').forEach(el => el.remove())

    blockDropIndicator = document.createElement('div')
    blockDropIndicator.setAttribute('data-block-drop-indicator', 'true')
    blockDropIndicator.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      height: 3px;
      background: #2C2F2E;
      border-radius: 1.5px;
      pointer-events: none;
      z-index: 100000;
      opacity: 0;
      transform: translate3d(0, -50%, 0) scaleX(0.92);
      transform-origin: center;
      will-change: transform, opacity;
      backface-visibility: hidden;
    `
    document.body.appendChild(blockDropIndicator)
  }
  // Always reset display to block (may have been set to none during cleanup)
  blockDropIndicator.style.display = 'block'
  return blockDropIndicator
}

function updateBlockDropIndicator() {
  if (!isBlockDragging || !editorEl) {
    // Hide all UI immediately
    hideBlockDragUI(false, 'updateBlockDropIndicator-not-dragging')
    lastSnapY = null
    lastSnapIndex = null
    blockDragRafId = null
    return
  }

  const nowHeartbeat = performance.now()
  if (nowHeartbeat - lastRafHeartbeatLogAt > 180) {
    lastRafHeartbeatLogAt = nowHeartbeat
    logBlockDragTrace('raf heartbeat', {
      ghostOffsetX,
      ghostOffsetY,
      blockRectsDirty,
      hasEditorEl: !!editorEl,
    })
  }

  const indicator = getBlockDropIndicator()

  // Update ghost position to follow cursor on a dedicated light RAF path
  if (blockDragGhost) {
    scheduleBlockGhostPosition(lastBlockX - ghostOffsetX, lastBlockY - ghostOffsetY)
  }

  // Best-practice auto-scroll when near viewport edges
  const scrolled = maybeAutoScrollDuringDrag()
  if (scrolled) blockRectsDirty = true

  // Detect abrupt viewport/container scroll jumps during drag, independent from our
  // explicit auto-scroll path. This helps diagnose "camera jump" reports.
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const nowJump = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const rootEl = document.scrollingElement as HTMLElement | null
    const currentWindowY = window.scrollY
    const currentWindowX = window.scrollX
    const currentRootTop = rootEl?.scrollTop ?? null
    const currentContainerTop = blockScrollContainer?.scrollTop ?? null

    if (lastKnownWindowScrollY === null) {
      lastKnownWindowScrollY = currentWindowY
      lastKnownWindowScrollX = currentWindowX
      lastKnownRootScrollTop = currentRootTop
      lastKnownContainerScrollTop = currentContainerTop
    } else {
      const deltaWindowY = currentWindowY - lastKnownWindowScrollY
      const deltaWindowX = currentWindowX - (lastKnownWindowScrollX ?? currentWindowX)
      const deltaRootTop = currentRootTop != null && lastKnownRootScrollTop != null
        ? currentRootTop - lastKnownRootScrollTop
        : 0
      const deltaContainerTop = currentContainerTop != null && lastKnownContainerScrollTop != null
        ? currentContainerTop - lastKnownContainerScrollTop
        : 0

      const hasMeaningfulJump =
        Math.abs(deltaWindowY) >= 10 ||
        Math.abs(deltaWindowX) >= 10 ||
        Math.abs(deltaRootTop) >= 10 ||
        Math.abs(deltaContainerTop) >= 10

      if (hasMeaningfulJump && isDragDiagnosticsEnabled() && nowJump - lastViewportJumpDiagAt > 40) {
        lastViewportJumpDiagAt = nowJump
        logDragDiagnostic('viewport-jump-delta', {
          deltaWindowY,
          deltaWindowX,
          deltaRootTop,
          deltaContainerTop,
          windowScrollY: currentWindowY,
          windowScrollX: currentWindowX,
          rootScrollTop: currentRootTop,
          containerScrollTop: currentContainerTop,
          pointerY: Math.round(lastBlockY),
          pointerX: Math.round(lastBlockX),
          inAutoScrollBand: isInVerticalAutoScrollBand(lastBlockY),
          nativeDragoverSeenInSession,
          activeMoveStream,
        })
      }

      lastKnownWindowScrollY = currentWindowY
      lastKnownWindowScrollX = currentWindowX
      lastKnownRootScrollTop = currentRootTop
      lastKnownContainerScrollTop = currentContainerTop
    }
  }

  if (blockRectsDirty) {
    blockRects = []
    const blocks = Array.from(editorEl.children)
    blocks.forEach(block => {
      // Include ALL blocks including the dragged one - we need snap points for original position too
      const rect = block.getBoundingClientRect()
      blockRects.push({ top: rect.top, bottom: rect.bottom, el: block })
    })
    blockRects.sort((a, b) => a.top - b.top)
    blockSnapPoints = buildSnapPointsFromRects(editorEl, blockRects, draggedBlockElForDnd, draggedBlockIndexAtStart)
    blockRectsDirty = false
    lastBlockMeasureAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
  }

  const editorRect = editorEl.getBoundingClientRect()
  const dragClass = (draggedBlockElForDnd as HTMLElement | null)?.className || ''
  const isLowerWidgetDrag = /node-copyBox|node-hinweis|node-trennstrich|copybox-wrapper|node-formulaBox|formelbox-wrapper|node-tableOfContents|toc-wrapper/.test(dragClass)
  const isWidgetDrag = draggedBlockUsesGhostCenter || /node-copyBox|node-hinweis|node-trennstrich|copybox-wrapper|node-formulaBox|formelbox-wrapper|node-tableOfContents|toc-wrapper|node-countdown|countdown-node-wrapper|countdown-wrapper|node-fileManager|filemanager-node-wrapper|filemanager-wrapper|node-codeBox|codebox-wrapper/.test(dragClass)
  const originalPositionPenaltyPx = 0

  // Find closest snap point (mid-gap between blocks)
  let closestY = editorRect.top
  let closestIndex = 0
  let minDist = Infinity
  const rawEffectiveY = draggedBlockUsesGhostCenter && ghostHeight > 0
    ? lastBlockY + (ghostHeight / 2 - ghostOffsetY)
    : lastBlockY
  let effectiveY = rawEffectiveY
  if (!draggedBlockIsCountdown && draggedBlockUsesGhostCenter && ghostHeight > 0 && draggedBlockIndexAtStart >= 0 && draggedBlockIndexAtStart < blockRects.length) {
    const currentRect = blockRects[draggedBlockIndexAtStart]
    const prevRect = draggedBlockIndexAtStart > 0 ? blockRects[draggedBlockIndexAtStart - 1] : null
    const nextRect = draggedBlockIndexAtStart < blockRects.length - 1 ? blockRects[draggedBlockIndexAtStart + 1] : null
    const ghostTop = lastBlockY - ghostOffsetY
    const ghostBottom = ghostTop + ghostHeight
    const threshold = Math.min(ghostHeight / 3, 30)

    if (nextRect && ghostBottom > currentRect.bottom) {
      const overlap = ghostBottom - nextRect.top
      if (overlap < threshold) {
        effectiveY = (currentRect.top + currentRect.bottom) / 2
      }
    } else if (prevRect && ghostTop < currentRect.top) {
      const overlap = prevRect.bottom - ghostTop
      if (overlap < threshold) {
        effectiveY = (currentRect.top + currentRect.bottom) / 2
      }
    }
  }

  for (let i = 0; i < blockSnapPoints.length; i++) {
    const snapPoint = blockSnapPoints[i]
    const y = snapPoint.y
    let dist = Math.abs(effectiveY - y)
    if (originalPositionPenaltyPx > 0 && snapPoint.type === 'original-position') {
      dist += originalPositionPenaltyPx
    }
    if (dist < minDist) {
      minDist = dist
      closestY = y
      closestIndex = i
    }
  }

  // Magnetic hysteresis (only for center-snap widgets): avoid flickering between equally close snap lines.
  if (!draggedBlockIsCountdown && draggedBlockUsesGhostCenter && lastSnapIndex !== null && lastSnapIndex !== closestIndex && blockSnapPoints[lastSnapIndex]) {
    const currentY = blockSnapPoints[lastSnapIndex].y
    const currentDist = Math.abs(effectiveY - currentY)
    const nextDist = Math.abs(effectiveY - closestY)
    const hysteresisPx = 6
    if (nextDist > currentDist - hysteresisPx) {
      closestIndex = lastSnapIndex
      closestY = currentY
      minDist = currentDist
    }
  }

  // Get padding from editor
  const style = getComputedStyle(editorEl)
  const paddingLeft = parseFloat(style.paddingLeft) || 0
  const paddingRight = parseFloat(style.paddingRight) || 0

  // Check if snap index changed
  const isFirstShow = lastSnapIndex === null
  const snapIndexChanged = lastSnapIndex !== closestIndex
  const prevSnapIndex = lastSnapIndex
  const prevSnapType = prevSnapIndex != null ? blockSnapPoints[prevSnapIndex]?.type ?? null : null
  const nextSnapType = blockSnapPoints[closestIndex]?.type ?? null

  if (isFirstShow || snapIndexChanged) {
    // noop
  }

  // Determine which Y position to use:
  // - If snap index changed, use the NEW snap point
  // - If scrolling (index same), use the CURRENT snap point's updated position
  let targetY: number
  if (isFirstShow || snapIndexChanged) {
    targetY = closestY
    lastSnapIndex = closestIndex
  } else {
    // Stay at current snap index but update Y for scroll
    targetY = blockSnapPoints[lastSnapIndex ?? 0]?.y ?? closestY
  }

  const nowDiag = performance.now()
  if (isLowerWidgetDrag && (nowDiag - lastGhostDiagAt > 180)) {
    const ghostX = lastBlockX - ghostOffsetX
    const ghostY = lastBlockY - ghostOffsetY
    const moveDX = ghostX - lastGhostDiagX
    const moveDY = ghostY - lastGhostDiagY
    const pointerDX = lastBlockX - lastGhostDiagPointerX
    const pointerDY = lastBlockY - lastGhostDiagPointerY
    const snapChanged = lastGhostDiagSnapIndex !== lastSnapIndex
    const hoveredEl = document.elementFromPoint(lastBlockX, lastBlockY) as HTMLElement | null
    const hoveredTag = hoveredEl?.tagName ?? null
    const hoveredClass = hoveredEl?.className ?? null
    const hitStack = getElementHitStackAtPoint(lastBlockX, lastBlockY)
    const dxToEditorLeft = Math.round(lastBlockX - editorRect.left)
    const dxToEditorRight = Math.round(editorRect.right - lastBlockX)
    const onMarginHoverLayer = !!hoveredEl?.closest?.('[data-margin-hover]')
    const onDragHandleLayer = !!hoveredEl?.closest?.('[data-drag-handle]')
    const onCopyboxDropdown = !!hoveredEl?.closest?.('[data-copybox-dropdown]')
    const onFormelboxDropdown = !!hoveredEl?.closest?.('[data-formelbox-dropdown]')
    const isXStall = Math.abs(pointerDX) > 8 && Math.abs(moveDX) < 2
    const isGhostXJumpWithoutPointer = Math.abs(moveDX) > 8 && Math.abs(pointerDX) <= 2
    const enteringOriginalPosition = nextSnapType === 'original-position' && prevSnapType !== 'original-position'
    const leavingOriginalPosition = prevSnapType === 'original-position' && nextSnapType !== 'original-position'
    const originalSnapCount = blockSnapPoints.filter((sp) => sp.type === 'original-position').length

    logDragDiagnostic('ghost-motion', {
      dragClass,
      pointerX: lastBlockX,
      pointerY: lastBlockY,
      pointerDX,
      pointerDY,
      ghostX,
      ghostY,
      moveDX,
      moveDY,
      ghostOffsetY,
      targetY,
      lastSnapIndex,
      snapChanged,
      nativeDragoverSeenInSession,
      hoveredTag,
      hoveredClass,
      onMarginHoverLayer,
      onDragHandleLayer,
      onCopyboxDropdown,
      onFormelboxDropdown,
      isXStall,
      isGhostXJumpWithoutPointer,
      prevSnapType,
      nextSnapType,
      enteringOriginalPosition,
      leavingOriginalPosition,
      originalSnapCount,
      dxToEditorLeft,
      dxToEditorRight,
      hitStack,
    })

    if (enteringOriginalPosition || leavingOriginalPosition) {
      logDragDiagnostic('original-position-transition', {
        dragClass,
        pointerX: lastBlockX,
        pointerY: lastBlockY,
        ghostX,
        ghostY,
        moveDX,
        pointerDX,
        prevSnapType,
        nextSnapType,
        enteringOriginalPosition,
        leavingOriginalPosition,
        targetY,
        effectiveY,
        dxToEditorLeft,
        dxToEditorRight,
        originalSnapCount,
        hitStack,
      })
    }

    if (isXStall) {
      logDragDiagnostic('ghost-x-stall', {
        dragClass,
        pointerX: lastBlockX,
        ghostX,
        pointerDX,
        moveDX,
        ghostOffsetX,
        hoveredTag,
        hoveredClass,
        onMarginHoverLayer,
        onDragHandleLayer,
        onCopyboxDropdown,
        onFormelboxDropdown,
        dragHoverLock: document.documentElement.dataset.csDragHoverLock === 'true',
        widgetMenuOwner: document.documentElement.dataset.csWidgetMenuOwner ?? null,
        dxToEditorLeft,
        dxToEditorRight,
        hitStack,
      })
    }

    if (isGhostXJumpWithoutPointer) {
      logDragDiagnostic('ghost-x-jump-no-pointer', {
        dragClass,
        pointerX: lastBlockX,
        pointerY: lastBlockY,
        ghostX,
        ghostY,
        moveDX,
        pointerDX,
        prevSnapType,
        nextSnapType,
        dxToEditorLeft,
        dxToEditorRight,
        hitStack,
      })
    }

    lastGhostDiagAt = nowDiag
    lastGhostDiagX = ghostX
    lastGhostDiagY = ghostY
    lastGhostDiagPointerX = lastBlockX
    lastGhostDiagPointerY = lastBlockY
    lastGhostDiagSnapIndex = lastSnapIndex
  }

  if (isWidgetDrag && (isFirstShow || snapIndexChanged || nowDiag - lastWidgetDropTraceAt > 160)) {
    lastWidgetDropTraceAt = nowDiag
    const chosenSnapPoint = blockSnapPoints[lastSnapIndex ?? closestIndex] ?? null
    const ghostTop = lastBlockY - ghostOffsetY
    const ghostCenterY = ghostTop + ghostHeight / 2
    const ghostBottom = ghostTop + ghostHeight
    logWidgetDropTrace('indicator-snap-state', {
      dragClass,
      pointerX: Math.round(lastBlockX),
      pointerY: Math.round(lastBlockY),
      rawEffectiveY: Math.round(rawEffectiveY),
      effectiveY: Math.round(effectiveY),
      targetY: Math.round(targetY),
      ghostTop: Math.round(ghostTop),
      ghostCenterY: Math.round(ghostCenterY),
      ghostBottom: Math.round(ghostBottom),
      ghostHeight: Math.round(ghostHeight),
      ghostOffsetY: Math.round(ghostOffsetY),
      draggedBlockUsesGhostCenter,
      draggedBlockIsCountdown,
      snapIndex: lastSnapIndex,
      snapPoint: summarizeSnapPointForTrace(chosenSnapPoint),
      snapWindow: summarizeSnapWindowForTrace(blockSnapPoints, lastSnapIndex ?? closestIndex),
      blockRectWindow: blockRects.slice(Math.max(0, (chosenSnapPoint?.blockIndex ?? 0) - 2), Math.min(blockRects.length, (chosenSnapPoint?.blockIndex ?? 0) + 3)).map((rect, offset) => {
        const index = Math.max(0, (chosenSnapPoint?.blockIndex ?? 0) - 2) + offset
        return {
          index,
          top: Math.round(rect.top),
          bottom: Math.round(rect.bottom),
          height: Math.round(rect.bottom - rect.top),
          tag: rect.el instanceof HTMLElement ? rect.el.tagName : null,
          className: rect.el instanceof HTMLElement ? rect.el.className : null,
        }
      }),
      editorTop: Math.round(editorRect.top),
      editorBottom: Math.round(editorRect.bottom),
      snapChanged: snapIndexChanged,
      isFirstShow,
    })
    logWidgetDropTraceSummary(
      'indicator',
      `pointerY=${Math.round(lastBlockY)} rawEffectiveY=${Math.round(rawEffectiveY)} effectiveY=${Math.round(effectiveY)} targetY=${Math.round(targetY)} ghostTop=${Math.round(ghostTop)} ghostCenter=${Math.round(ghostCenterY)} ghostBottom=${Math.round(ghostBottom)} snapIndex=${lastSnapIndex ?? closestIndex} snap=${summarizeSnapPointForTrace(chosenSnapPoint)} window=${summarizeSnapWindowForTrace(blockSnapPoints, lastSnapIndex ?? closestIndex).join(' || ')}`
    )
  }

  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1
  const alignedY = Math.round(targetY * dpr) / dpr
  const leftPos = Math.round((editorRect.left + paddingLeft) * dpr) / dpr

  indicator.style.left = `${leftPos}px`
  indicator.style.width = `${editorRect.width - paddingLeft - paddingRight}px`

  // Check if this is the original position snap (no change if dropped here)
  const currentSnapPoint = blockSnapPoints[lastSnapIndex ?? 0]
  const isOriginalPosition = currentSnapPoint?.type === 'original-position'

  // Style differently for original position (gray dashed) vs normal (solid black)
  if (isOriginalPosition) {
    indicator.style.background = 'repeating-linear-gradient(90deg, #999 0px, #999 4px, transparent 4px, transparent 8px)'
    indicator.style.height = '3px'
  } else {
    indicator.style.background = '#2C2F2E'
    indicator.style.height = '3px'
  }

  if (isFirstShow) {
    // First appearance: fade + scale in
    indicator.style.transition = 'none'
    indicator.style.opacity = '0'
    indicator.style.transform = `translate3d(0, ${alignedY - 1.5}px, 0) scaleX(0.92)`
    requestAnimationFrame(() => {
      if (!isBlockDragging) return
      indicator.style.transition = 'opacity 140ms cubic-bezier(0.4,0.2,0.2,1), transform 140ms cubic-bezier(0.4,0.2,0.2,1)'
      indicator.style.opacity = '1'
      indicator.style.transform = `translate3d(0, ${alignedY - 1.5}px, 0) scaleX(1)`
    })
  } else {
    // Update position instantly (prevents sticky feel while crossing snap zones)
    indicator.style.transition = 'none'
    indicator.style.opacity = '1'
    indicator.style.transform = `translate3d(0, ${alignedY - 1.5}px, 0) scaleX(1)`
  }

  lastSnapY = targetY

  blockDragRafId = requestAnimationFrame(updateBlockDropIndicator)
}

function startBlockDrag(editor: HTMLElement, draggedBlockEl?: Element | null) {
  prewarmBlockDragUi(editor, true)

  // If already dragging the SAME element with a valid index, don't reset everything
  // This handles the case where dragstart handler calls this, then React handler calls it again
  if (isBlockDragging && draggedBlockIndexAtStart >= 0 && draggedBlockEl === draggedBlockElForDnd) {
    return
  }

  editorEl = editor
  isBlockDragging = true
  lastLowerBoundaryProbeAt = 0
  lastLowerBoundaryProbeSource = ''
  lowerWidgetDragCaptureActive = false
  removeLowerWidgetDragCaptureLayer()
  setDragHoverLockActive()
  lastSnapY = null // Reset snap position
  lastSnapIndex = null
  lastScrollTime = 0 // Reset for time-based scrolling
  draggedBlockElForDnd = draggedBlockEl ?? null
  draggedNodePosAtStart = -1 // Reset
  draggedBlockIndexAtStart = -1 // Reset

  // IMPORTANT: Calculate the index of the dragged block NOW while it's still in the DOM
  // During drag, the element may be removed from DOM, so we need to store this early
  if (draggedBlockElForDnd && editor) {
    const children = Array.from(editor.children)
    draggedBlockIndexAtStart = children.indexOf(draggedBlockElForDnd as Element)
  }

  // Find the ProseMirror position of the dragged node NOW while DOM is stable
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tiptapEditor = (window as any).tiptapEditor
  const view = tiptapEditor?.view

  if (view && draggedBlockElForDnd) {
    // Try multiple selectors to find an inner element
    const innerEl = (draggedBlockElForDnd as HTMLElement)?.querySelector('.copybox-wrapper')
      || (draggedBlockElForDnd as HTMLElement)?.querySelector('.codebox-wrapper')
      || (draggedBlockElForDnd as HTMLElement)?.querySelector('.formelbox-wrapper')
      || (draggedBlockElForDnd as HTMLElement)?.querySelector('.countdown-node-wrapper')
      || (draggedBlockElForDnd as HTMLElement)?.querySelector('.filemanager-node-wrapper')
      || (draggedBlockElForDnd as HTMLElement)?.querySelector('[data-node-view-content]')
      || draggedBlockElForDnd

    if (innerEl) {
      try {
        const pos = view.posAtDOM(innerEl, 0)
        const state = view.state

        // Container-widget types that wrap inner blocks (e.g. hinweis has content: 'block*').
        // For these we MUST resolve to the container position, not an inner block.
        const containerWidgetTypes = ['hinweis', 'trennstrich']
        const blockTypes = ['copyBox', 'hinweis', 'trennstrich', 'codeBox', 'formulaBox', 'tableOfContents', 'countdown', 'fileManager', 'paragraph', 'heading']

        // First: walk UP the tree — if we land inside a container widget
        // (hinweis), prefer its position so the whole widget moves.
        const $pos = state.doc.resolve(pos)
        let foundContainer = false
        for (let d = $pos.depth; d >= 1; d--) {
          const node = $pos.node(d)
          if (containerWidgetTypes.includes(node.type.name)) {
            draggedNodePosAtStart = $pos.before(d)
            foundContainer = true
            break
          }
        }

        if (!foundContainer) {
          // posAtDOM returns position BEFORE the node or at the start
          // Check if there's a block node at this position or nearby
          const nodeAtPos = state.doc.nodeAt(pos)

          if (nodeAtPos && blockTypes.includes(nodeAtPos.type.name)) {
            draggedNodePosAtStart = pos
          } else {
            // If we're at depth 0 (doc level), the node might be at pos or pos-1
            if ($pos.depth === 0) {
              // Check nodes around this position
              for (let offset = 0; offset >= -1; offset--) {
                const checkPos = pos + offset
                if (checkPos >= 0) {
                  const n = state.doc.nodeAt(checkPos)
                  if (n && blockTypes.includes(n.type.name)) {
                    draggedNodePosAtStart = checkPos
                    break
                  }
                }
              }
            } else {
              // Walk up the tree looking for block nodes
              for (let d = $pos.depth; d >= 0; d--) {
                const node = $pos.node(d)
                if (blockTypes.includes(node.type.name)) {
                  draggedNodePosAtStart = $pos.before(d)
                  break
                }
              }
            }
          }
        }
      } catch {
        // Position lookup failed, draggedNodePosAtStart stays -1
      }
    }
  }

  if (draggedNodePosAtStart < 0) {
    const forcedPos = (window as unknown as { __csForcedDraggedNodePos?: number | null }).__csForcedDraggedNodePos
    if (typeof forcedPos === 'number' && Number.isFinite(forcedPos) && forcedPos >= 0) {
      draggedNodePosAtStart = forcedPos
      debugBlockDnd('startBlockDrag: using forced node pos', { forcedPos })
    }
  }

  if (draggedBlockElForDnd instanceof HTMLElement) {
    draggedBlockId = draggedBlockElForDnd.dataset.blockId || null
  }

  if (draggedBlockElForDnd instanceof HTMLElement) {
    draggedBlockElForDnd.setAttribute('data-block-dragging', 'true')
  }
  blockRectsDirty = true
  blockScrollContainer = findScrollContainer(editor) || getDefaultScrollContainer()
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const rootEl = document.scrollingElement as HTMLElement | null
    lastKnownWindowScrollY = window.scrollY
    lastKnownWindowScrollX = window.scrollX
    lastKnownRootScrollTop = rootEl?.scrollTop ?? null
    lastKnownContainerScrollTop = blockScrollContainer?.scrollTop ?? null
    lastViewportJumpDiagAt = 0
  }
  lastBlockMeasureAt = 0

  // Cache all block positions (first build happens in RAF; mark dirty here)

  if (!blockDragRafId) {
    blockDragRafId = requestAnimationFrame(updateBlockDropIndicator)
  }

  if (isLowerWidgetDragSession()) {
    logDragDiagnostic('lower3-drag-session-start', {
      session: blockDragSessionId,
      dragClass: (draggedBlockElForDnd as HTMLElement | null)?.className || null,
      startX: lastBlockX,
      startY: lastBlockY,
    })
    logLowerBoundaryProbe('startBlockDrag', true)
  }
}

// Make startBlockDrag available globally for ParagraphDragHandle extension
if (typeof window !== 'undefined') {
  (window as unknown as { startBlockDrag: typeof startBlockDrag }).startBlockDrag = startBlockDrag
  ;(window as unknown as {
    renderParagraphDragGhost: (ghostElement: HTMLElement, dragHandle: HTMLElement | null, startX: number, startY: number) => void
  }).renderParagraphDragGhost = renderParagraphDragGhost
  ;(window as unknown as {
    createParagraphDragOverlay: (block: HTMLElement) => void
  }).createParagraphDragOverlay = createParagraphDragOverlay
}

function stopBlockDrag() {
  const wasBlockDragging = isBlockDragging
  logBlockDragTrace('stopBlockDrag begin', { wasBlockDragging })
  clearPendingPointerReleaseFinalize()
  if (syntheticDragoverRafId != null) {
    cancelAnimationFrame(syntheticDragoverRafId)
    syntheticDragoverRafId = null
  }
  syntheticDragoverX = null
  syntheticDragoverY = null
  activeMoveStream = 'none'
  // Cancel RAF immediately to prevent it from showing elements again
  if (blockDragRafId) {
    cancelAnimationFrame(blockDragRafId)
    blockDragRafId = null
  }

  // Set isBlockDragging = false BEFORE hideBlockDragUI so the guard allows it
  isBlockDragging = false
  lowerWidgetDragCaptureActive = false
  removeLowerWidgetDragCaptureLayer()

  // IMMEDIATELY hide all UI elements
  hideBlockDragUI(false, 'stopBlockDrag')

  // Remove any drag overlays
  document.querySelectorAll('[data-drag-overlay]').forEach(el => el.remove())

  editorEl = null
  blockRects = []
  blockSnapPoints = []
  lastSnapY = null
  lastSnapIndex = null
  blockRectsDirty = false
  if (draggedBlockElForDnd instanceof HTMLElement) {
    draggedBlockElForDnd.removeAttribute('data-block-dragging')
    // Remove dragging class from paragraphs
    draggedBlockElForDnd.classList.remove('is-dragging-block')
  }
  // Defensive global cleanup in case drag source was re-mounted/re-parented.
  document.querySelectorAll('[data-block-dragging]').forEach((el) => {
    el.removeAttribute('data-block-dragging')
  })
  document.querySelectorAll('.is-dragging-block').forEach((el) => {
    el.classList.remove('is-dragging-block')
  })
  draggedBlockElForDnd = null
  draggedBlockId = null
  lastNativeScreenX = null
  lastNativeScreenY = null
  if (typeof window !== 'undefined') {
    ;(window as unknown as { __csDraggedBlockId?: string | null }).__csDraggedBlockId = null
    ;(window as unknown as { __csForcedDraggedNodePos?: number | null }).__csForcedDraggedNodePos = null
  }
  draggedBlockIndexAtStart = -1
  draggedNodePosAtStart = -1
  blockScrollContainer = null
  lastBlockMeasureAt = 0
  ghostHeight = 0
  mouseDownFromDragHandle = false
  draggedBlockIsToc = false
  draggedBlockIsCountdown = false
  draggedBlockUsesGhostCenter = false

  if (wasBlockDragging) {
    if (isLowerWidgetDragSession()) {
      logLowerBoundaryProbe('stopBlockDrag', true)
      logDragDiagnostic('lower3-drag-session-end', {
        session: blockDragSessionId,
        lastX: lastBlockX,
        lastY: lastBlockY,
      })
    }
    window.dispatchEvent(new CustomEvent('cs-block-drag-finished', {
      detail: { at: Date.now() },
    }))
    scheduleDragHoverUnlock(DRAG_HOVER_LOCK_DELAY_MS)

    // Guard against stale global widget-hover ownership after drag/drop reparenting.
    if (document.documentElement?.dataset?.csWidgetHoverLock === 'true' || document.documentElement?.dataset?.csWidgetHoverOwner) {
      delete document.documentElement.dataset.csWidgetHoverLock
      delete document.documentElement.dataset.csWidgetHoverOwner
      window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
        detail: { locked: false, owner: null },
      }))
    }

    logDragDiagnostic('drag-end-cleanup', {
      dragHoverLock: document.documentElement.dataset.csDragHoverLock ?? null,
      dragHoverUnlockAt: document.documentElement.dataset.csDragHoverUnlockAt ?? null,
      draggingMarkers: document.querySelectorAll('[data-block-dragging], .is-dragging-block').length,
      widgetHoverOwner: document.documentElement.dataset.csWidgetHoverOwner ?? null,
    })
  }

  // Schedule additional cleanup as fallback (in case something re-shows elements)
  if (!cleanupScheduled) {
    cleanupScheduled = true
    setTimeout(() => {
      hideBlockDragUI(false, 'stopBlockDrag-timeout-50ms')
      // Also cleanup any remaining overlays
      document.querySelectorAll('[data-drag-overlay]').forEach(el => el.remove())
      cleanupScheduled = false
    }, 50)
    // Another fallback at 150ms
    setTimeout(() => {
      hideBlockDragUI(false, 'stopBlockDrag-timeout-150ms')
      document.querySelectorAll('[data-drag-overlay]').forEach(el => el.remove())
    }, 150)
  }

  logBlockDragTrace('stopBlockDrag end', { wasBlockDragging })
}

// Global listener for block drag Y position
if (typeof window !== 'undefined') {
  const dndWindow = window as unknown as { __csBlockDndListenersAbort?: AbortController }
  const hadPreviousListeners = !!dndWindow.__csBlockDndListenersAbort
  dndWindow.__csBlockDndListenersAbort?.abort()
  const blockDndListenersAbort = new AbortController()
  const blockDndListenersSignal = blockDndListenersAbort.signal
  dndWindow.__csBlockDndListenersAbort = blockDndListenersAbort

  if (hadPreviousListeners) {
    debugBlockDnd('reinstalled global DnD listeners (previous listeners aborted)')
  }

  requestAnimationFrame(() => {
    if (blockDndListenersSignal.aborted) return
    scheduleBlockDragPrewarm()
  })

  window.addEventListener('mousemove', (e) => {
    storeGlobalCursor(e.clientX, e.clientY)
  }, { capture: true, passive: true, signal: blockDndListenersSignal })

  window.addEventListener('pointermove', (e) => {
    storeGlobalCursor(e.clientX, e.clientY)
  }, { capture: true, passive: true, signal: blockDndListenersSignal })

  document.addEventListener('pointermove', (e) => {
    const target = e.target
    if (!(target instanceof Element)) return
    if (target.closest('.tiptap-editor')) {
      scheduleBlockDragPrewarm()
    }
  }, { capture: true, passive: true, once: true, signal: blockDndListenersSignal })

  // Track pointer intent on drag handle to allow drag from there
  const markHandlePointerIntent = (target: EventTarget | null) => {
    const el = target as HTMLElement | null
    const isDragHandle = !!(el && (el.hasAttribute?.('data-drag-handle') || el.closest?.('[data-drag-handle]')))
    mouseDownFromDragHandle = isDragHandle
    if (isDragHandle) {
      lastDragHandlePointerDownAt = Date.now()
      document.documentElement.dataset.csLastDragHandleAt = String(lastDragHandlePointerDownAt)
    }
    debugBlockDnd('pointer-intent', {
      isDragHandle,
      targetTag: el?.tagName ?? null,
      targetClass: el?.className ?? null,
      lastDragHandlePointerDownAt,
    })
  }

  window.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null
    markHandlePointerIntent(e.target)
  }, { capture: true, signal: blockDndListenersSignal })

  window.addEventListener('mousedown', (e) => {
    markHandlePointerIntent(e.target)
  }, { capture: true, signal: blockDndListenersSignal })

  window.addEventListener('mousemove', (e) => {
    if (!dragProbeActiveAttempt) return
    if ((e.buttons & 1) === 0) return
    const now = Date.now()
    if (now - dragProbeLastMoveLogAt < 120) return
    dragProbeLastMoveLogAt = now
  }, { capture: true, passive: true, signal: blockDndListenersSignal })

  document.addEventListener('dragstart', (e) => {
    dragProbeDragStartSeen = true
  }, { capture: true, signal: blockDndListenersSignal })

  window.addEventListener('mouseup', (e) => {
    if (!dragProbeActiveAttempt) return
    dragProbeActiveAttempt = null
    dragProbeDragStartSeen = false
  }, { capture: true, signal: blockDndListenersSignal })

  window.addEventListener('cs-widget-drag-handle-intent', (e) => {
    const detail = (e as CustomEvent<{ at?: number; widget?: string }>).detail || {}
    const at = typeof detail.at === 'number' ? detail.at : Date.now()
    mouseDownFromDragHandle = true
    lastDragHandlePointerDownAt = at
    document.documentElement.dataset.csLastDragHandleAt = String(at)
    if (detail.widget) {
      document.documentElement.dataset.csLastDragHandleWidget = detail.widget
    }
  }, { signal: blockDndListenersSignal })

  window.addEventListener('dragenter', (e) => {
    if (!isBlockDragging) return
    const target = e.target as HTMLElement | null
    logBlockDragTrace('native dragenter', {
      clientX: e.clientX,
      clientY: e.clientY,
      targetTag: target?.tagName ?? null,
    })
  }, { capture: true, signal: blockDndListenersSignal })

  window.addEventListener('drag', (e) => {
    if (!isBlockDragging) return
    if (isNativeDragDisabledForSession()) {
      logLowerBoundaryProbe('native-drag-skipped', false)
      return
    }
    if (lowerWidgetDragCaptureActive) return

    const now = performance.now()
    const { x, y } = resolveNativeDragCoords(e, now)

    const adoptNativeCoords = shouldAdoptNativeDragCoords(x, y, now)
    if (adoptNativeCoords) {
      adoptNativeDragCoordsWithStableX(x, y)
      manualPointerFallbackActive = true
      scheduleBlockGhostPosition(lastBlockX - ghostOffsetX, lastBlockY - ghostOffsetY)
    }

    if ((x !== 0 || y !== 0) && now - lastNativeDragoverAt > 140) {
      scheduleSyntheticDragover(lastBlockX, lastBlockY)
    }

    if (now - lastNativeDragLogAt < 120) return
    lastNativeDragLogAt = now
    logBlockDragTrace('native drag heartbeat', {
      clientX: x,
      clientY: y,
    })
  }, { capture: true, signal: blockDndListenersSignal })

  // Always mirror pointer movement for smooth ghost motion.
  // If native dragover stalls, also drive synthetic dragover for drop indicator updates.
  window.addEventListener('mousemove', (e) => {
    if (!isBlockDragging) return
    if (activeMoveStream === 'pointer') return
    if (activeMoveStream === 'none') activeMoveStream = 'mouse'

    if (isNativeDragDisabledForSession()) {
      logLowerBoundaryProbe('mousemove-skipped-lower3', false)
      return
    }

    // Visual smoothness first: always update ghost target from pointer movement.
    lastPointerTrackAt = performance.now()
    writePointerCursorWithOutlierFilter('mousemove', e.clientX, e.clientY, {
      movementX: e.movementX,
      movementY: e.movementY,
      buttons: e.buttons,
      screenX: e.screenX,
      screenY: e.screenY,
    })
    scheduleBlockGhostPosition(lastBlockX - ghostOffsetX, lastBlockY - ghostOffsetY)
    logLowerBoundaryProbe('mousemove', false)

    const now = performance.now()
    const nativeDragoverStale = !nativeDragoverSeenInSession || (now - lastNativeDragoverAt > 140)
    if (!nativeDragoverStale) {
      manualPointerFallbackActive = false
      return
    }

    manualPointerFallbackActive = true

    if (now - lastManualFallbackLogAt > 140) {
      lastManualFallbackLogAt = now
      logBlockDragTrace('pointer fallback heartbeat', {
        clientX: e.clientX,
        clientY: e.clientY,
        nativeDragoverSeenInSession,
        lastNativeDragoverAt,
      })
    }

    // Drive the same drop-indicator logic as dragover.
    scheduleSyntheticDragover(e.clientX, e.clientY)
  }, { capture: true, signal: blockDndListenersSignal })

  // Some drag sessions stop delivering mousemove but still emit pointermove.
  window.addEventListener('pointermove', (e) => {
    if (!isBlockDragging) return
    if (activeMoveStream !== 'pointer') activeMoveStream = 'pointer'

    lastPointerTrackAt = performance.now()
    writePointerCursorWithOutlierFilter('pointermove', e.clientX, e.clientY, {
      movementX: e.movementX,
      movementY: e.movementY,
      buttons: e.buttons,
      pointerType: e.pointerType,
      screenX: e.screenX,
      screenY: e.screenY,
    })
    scheduleBlockGhostPosition(lastBlockX - ghostOffsetX, lastBlockY - ghostOffsetY)
    logLowerBoundaryProbe('pointermove', false)

    const now = performance.now()
    const nativeDragoverStale = !nativeDragoverSeenInSession || (now - lastNativeDragoverAt > 140)
    if (!nativeDragoverStale) return

    manualPointerFallbackActive = true
    scheduleSyntheticDragover(e.clientX, e.clientY)
  }, { capture: true, passive: true, signal: blockDndListenersSignal })

  // Reset on mouseup
  window.addEventListener('mouseup', (e) => {
    const fallbackX = e.clientX || lastBlockX
    const fallbackY = e.clientY || lastBlockY

    if (isBlockDragging && manualPointerFallbackActive) {
      logBlockDragTrace('pointer fallback finalize on mouseup', {
        clientX: fallbackX,
        clientY: fallbackY,
        manualPointerFallbackActive,
        nativeDragoverSeenInSession,
        lastNativeDragoverAt,
      })
      dispatchSyntheticGlobalDragEvent('drop', fallbackX, fallbackY)
      dispatchSyntheticGlobalDragEvent('dragend', fallbackX, fallbackY)
    }

    if (isBlockDragging) {
      schedulePointerReleaseFinalize('mouseup', fallbackX, fallbackY)
    }

    manualPointerFallbackActive = false

    // Small delay to allow dragstart to check the flag first
    setTimeout(() => {
      if (blockDndListenersSignal.aborted) return
      mouseDownFromDragHandle = false
    }, 100)

    // Note: Don't cleanup drag state here during a drag!
    // mouseup fires BEFORE dragend during a drag operation.
    // The dragend handler or drop handler will clean up properly.
    // This safety fallback is only for non-drag clicks.
  }, { capture: true, signal: blockDndListenersSignal })

  window.addEventListener('pointerup', (e) => {
    if (!isBlockDragging) return
    const fallbackX = e.clientX || lastBlockX
    const fallbackY = e.clientY || lastBlockY
    schedulePointerReleaseFinalize('pointerup', fallbackX, fallbackY)
  }, { capture: true, signal: blockDndListenersSignal })

  // Click anywhere should also cleanup any stuck ghost/indicator
  window.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null
    logBlockDragTrace('window click', {
      targetTag: target?.tagName ?? null,
      targetDataDragHandle: target?.getAttribute?.('data-drag-handle') ?? null,
    })
    if (!isBlockDragging) {
      hideBlockDragUI(false, 'window-click')
    }
  }, { capture: true, signal: blockDndListenersSignal })

  // Escape key cancels drag
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isBlockDragging) {
      logBlockDragTrace('keydown escape', {})
      hideBlockDragUI(false, 'keydown-escape')
      stopBlockDrag()
    }
  }, { capture: true, signal: blockDndListenersSignal })

  // dragleave with null relatedTarget means cursor left the window
  // DON'T stop the drag - keep scrolling based on last known position
  // The scroll will continue in the direction the cursor was heading
  window.addEventListener('dragleave', (e) => {
    if (isBlockDragging && e.relatedTarget === null) {
      // Mark that cursor is outside - this helps auto-scroll continue at max speed
      // Set lastBlockY to extreme values to trigger max scroll speed
      const vh = window.innerHeight
      // If cursor was in top half, assume scrolling up; if bottom half, assume scrolling down
      if (lastBlockY < vh / 2) {
        lastBlockY = -50 // Force scroll up at max speed
      } else {
        lastBlockY = vh + 50 // Force scroll down at max speed
      }
    }
  }, { capture: true, signal: blockDndListenersSignal })

  // visibilitychange (tab hidden) - clean up drag state when tab is hidden
  // Don't use blur - that fires when dragging outside the window too
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && isBlockDragging) {
      logBlockDragTrace('visibilitychange hidden', {})
      hideBlockDragUI(false, 'visibilitychange-hidden')
      stopBlockDrag()
    }
  }, { signal: blockDndListenersSignal })

  window.addEventListener('beforeunload', () => {
    if (dragHoverUnlockTimer != null) {
      window.clearTimeout(dragHoverUnlockTimer)
      dragHoverUnlockTimer = null
    }
    dragHoverUnlockAt = 0
    delete document.documentElement.dataset.csDragHoverLock
    delete document.documentElement.dataset.csDragHoverUnlockAt
  }, { signal: blockDndListenersSignal })

  // Document-level drop interception - runs BEFORE ProseMirror can handle it
  // This is critical because ProseMirror consumes drop events on its element
  document.addEventListener('drop', (e) => {
    if (isBlockDragging && lastSnapIndex !== null) {
      // Stop ALL other handlers including ProseMirror
      e.preventDefault()
      e.stopImmediatePropagation()
      // The window drop handler will do the actual move
    }
  }, { capture: true, signal: blockDndListenersSignal })

  // Start block drag when any copybox, codebox, or paragraph starts dragging
  window.addEventListener('dragstart', (e) => {
    const target = e.target as HTMLElement
    debugBlockDnd('dragstart event', {
      targetTag: target?.tagName ?? null,
      targetDataDragHandle: target?.getAttribute?.('data-drag-handle') ?? null,
    })

    // Check if this is a widget drag
    const copyboxWrapper = target.closest?.('.node-copyBox') || target.closest?.('.node-hinweis') || target.closest?.('.node-trennstrich') || target.closest?.('.copybox-wrapper')
    const codeboxWrapper = target.closest?.('.node-codeBox') || target.closest?.('.codebox-wrapper')
    const formulaboxWrapper = target.closest?.('.node-formulaBox') || target.closest?.('.formelbox-wrapper')
    const tocNodeWrapper = target.closest?.('.node-tableOfContents') as HTMLElement | null
    const tocWrapper = tocNodeWrapper || (target.closest?.('.toc-wrapper') as HTMLElement | null)
    const countdownWrapper = target.closest?.('.node-countdown') || target.closest?.('.countdown-node-wrapper') || target.closest?.('.countdown-wrapper')
    const fileManagerWrapper = target.closest?.('.node-fileManager') || target.closest?.('.filemanager-node-wrapper') || target.closest?.('.filemanager-wrapper')
    const widgetWrapper = copyboxWrapper || codeboxWrapper || formulaboxWrapper || tocWrapper || countdownWrapper || fileManagerWrapper
    const isFormelboxDrag = Boolean(formulaboxWrapper)
    const isTocDrag = Boolean(tocWrapper)
    const isLowerThreeWidgetDrag = Boolean(copyboxWrapper || formulaboxWrapper || tocWrapper)
    const isCountdownDrag = Boolean(countdownWrapper)
    const isFileManagerDrag = Boolean(fileManagerWrapper)
    const isCodeboxDrag = Boolean(codeboxWrapper)
    draggedBlockIsToc = isTocDrag
    draggedBlockIsCountdown = isCountdownDrag


    // Check if this is a paragraph/heading drag (from ParagraphDragHandle)
    // The ParagraphDragHandle sets data-drag-handle on the drag handle
    // BUT: widget drag handles also have data-drag-handle, so only treat as paragraph drag
    // if there's NO widget wrapper
    const paragraphDragHandle = target.closest?.('[data-drag-handle="true"]') as HTMLElement | null
    const isParagraphDrag = !widgetWrapper && !!paragraphDragHandle
    const usesCenterSnapForWidget = Boolean(formulaboxWrapper || tocWrapper || countdownWrapper || fileManagerWrapper || codeboxWrapper)
    draggedBlockUsesGhostCenter = !isParagraphDrag && usesCenterSnapForWidget
    debugBlockDnd('classification', {
      isParagraphDrag,
      hasWidgetWrapper: !!widgetWrapper,
      mouseDownFromDragHandle,
      isHandleDragStart: target.hasAttribute?.('data-drag-handle') || !!target.closest?.('[data-drag-handle]'),
      hasParagraphHandle: !!paragraphDragHandle,
      targetTag: target?.tagName ?? null,
    })

    if (!widgetWrapper && !isParagraphDrag) {
      // Not a widget or paragraph drag, let it through
      debugBlockDnd('ignored: not widget and not paragraph drag')
      return
    }

    const isHandleDragStart = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
    const isHandleInEventPath = typeof e.composedPath === 'function'
      ? e.composedPath().some((node) => node instanceof HTMLElement && (node.hasAttribute('data-drag-handle') || !!node.closest?.('[data-drag-handle]')))
      : false
    const lastHandleAtFromDataset = Number(document.documentElement.dataset.csLastDragHandleAt ?? '0')
    const hadRecentHandleIntentInMemory = Date.now() - lastDragHandlePointerDownAt <= 1600
    const hadRecentHandleIntentFromDataset = Number.isFinite(lastHandleAtFromDataset) && Date.now() - lastHandleAtFromDataset <= 5000
    const hadRecentHandleIntent = hadRecentHandleIntentInMemory || hadRecentHandleIntentFromDataset
    debugBlockDnd('dragstart gate inputs', {
      mouseDownFromDragHandle,
      isHandleDragStart,
      isHandleInEventPath,
      hadRecentHandleIntentInMemory,
      hadRecentHandleIntentFromDataset,
      hadRecentHandleIntent,
      msSinceLastHandleIntent: Date.now() - lastDragHandlePointerDownAt,
      hasWidgetWrapper: !!widgetWrapper,
      targetTag: target?.tagName ?? null,
      targetClass: target?.className ?? null,
    })

    // Only allow widget drags if mousedown was on drag handle
    if (widgetWrapper && !mouseDownFromDragHandle && !isHandleDragStart && !isHandleInEventPath && !hadRecentHandleIntent) {
      debugBlockDnd('blocked widget drag: no drag-handle intent', {
        mouseDownFromDragHandle,
        isHandleDragStart,
        isHandleInEventPath,
        hadRecentHandleIntent,
      })
      e.preventDefault()
      e.stopPropagation()
      return
    }

    if (widgetWrapper && !mouseDownFromDragHandle && hadRecentHandleIntent) {
      mouseDownFromDragHandle = true
    }

    debugBlockDnd('allowed widget drag', {
      reason: {
        mouseDownFromDragHandle,
        isHandleDragStart,
        isHandleInEventPath,
        hadRecentHandleIntent,
      },
    })

    blockDragSessionId += 1
    blockDragEventSeq = 0
    nativeDragoverSeenInSession = false
    lastNativeDragoverAt = 0
    lastPointerTrackAt = 0
    activeMoveStream = 'none'
    manualPointerFallbackActive = false
    lastNativeScreenX = null
    lastNativeScreenY = null
    clearPendingPointerReleaseFinalize()
    if (isLowerThreeWidgetDrag) {
      e.preventDefault()
      manualPointerFallbackActive = true
    }
    logBlockDragTrace('dragstart session begin', {
      isParagraphDrag,
      hasWidgetWrapper: !!widgetWrapper,
      isFormelboxDrag,
      isTocDrag,
      isLowerThreeWidgetDrag,
      draggedClassName: (tocNodeWrapper || widgetWrapper)?.className || null,
    })

    // Cleanup any stale drag UI before starting a new drag
    hideBlockDragUI(true, 'dragstart-precleanup')

    // Initialize lastBlockY to current mouse position to prevent immediate scrolling
    writeBlockCursor('dragstart-init', e.clientX, e.clientY)

    // Determine the dragged element - for widgets use wrapper, for paragraphs use the block
    let draggedElement: HTMLElement | null = null
    let elementForGhost: HTMLElement | null = null

    if (widgetWrapper) {
      // Widget drag
      draggedElement = (tocNodeWrapper || widgetWrapper) as HTMLElement
      elementForGhost = (
        widgetWrapper.querySelector('[data-countdown-main]') ||
        widgetWrapper.querySelector('[data-filemanager-main]') ||
        widgetWrapper.querySelector('.countdown-wrapper > div') ||
        widgetWrapper.querySelector('.filemanager-wrapper > div') ||
        widgetWrapper.querySelector('[data-codebox-main]') ||
        widgetWrapper.querySelector('.copybox-wrapper > div') ||
        widgetWrapper.querySelector('.codebox-wrapper > div') ||
        widgetWrapper.querySelector('.formelbox-wrapper > div') ||
        widgetWrapper.querySelector('.toc-wrapper > div') ||
        widgetWrapper.querySelector('.countdown-node-wrapper > div') ||
        widgetWrapper.querySelector('.filemanager-node-wrapper > div') ||
        widgetWrapper.querySelector('.copybox-wrapper') ||
        widgetWrapper.querySelector('.codebox-wrapper') ||
        widgetWrapper.querySelector('.formelbox-wrapper') ||
        widgetWrapper.querySelector('.toc-wrapper') ||
        widgetWrapper.querySelector('.countdown-node-wrapper') ||
        widgetWrapper.querySelector('.filemanager-node-wrapper') ||
        widgetWrapper
      ) as HTMLElement
    } else if (isParagraphDrag) {
      // Paragraph/heading drag - the native dragstart fires BEFORE ParagraphDragHandle's
      // React handler calls startBlockDrag, so draggedBlockElForDnd won't be set yet.
      // We need to find the paragraph element by traversing from the drag handle.
      const dragHandle = paragraphDragHandle || (target.closest?.('[data-drag-handle]') as HTMLElement)
      if (dragHandle) {
        // The drag handle is positioned relative to the editor wrapper
        // We need to find which paragraph/heading it belongs to by checking Y position
        const handleRect = dragHandle.getBoundingClientRect()
        const handleCenterY = handleRect.top + handleRect.height / 2

        const editor = document.querySelector('.tiptap-editor') as HTMLElement
        if (editor) {
          const blocks = editor.querySelectorAll('p, h1, h2, h3, h4, h5, h6')
          debugBlockDnd('paragraph drag: scanning blocks', {
            handleCenterY,
            blockCount: blocks.length,
          })
          let nearestBlock: HTMLElement | null = null
          let nearestDistance = Number.POSITIVE_INFINITY
          for (const block of blocks) {
            const blockRect = block.getBoundingClientRect()
            if (handleCenterY >= blockRect.top && handleCenterY <= blockRect.bottom) {
              debugBlockDnd('paragraph drag: direct block match', {
                tag: (block as HTMLElement).tagName,
                top: blockRect.top,
                bottom: blockRect.bottom,
              })
              draggedElement = block as HTMLElement
              elementForGhost = block as HTMLElement
              // Mark the paragraph as being dragged via class
              ;(block as HTMLElement).classList.add('is-dragging-block')

              // Dim source block for paragraph drags (headings intentionally skip overlay)
              createParagraphDragOverlay(block as HTMLElement)

              // Call startBlockDrag - the blockId might be null here but ParagraphDragHandle
              // will set it on the DOM element, and we'll read it fresh in the drop handler
              startBlockDrag(editor, block as HTMLElement)
              break
            }

            const distance = handleCenterY < blockRect.top
              ? blockRect.top - handleCenterY
              : handleCenterY - blockRect.bottom

            if (distance < nearestDistance) {
              nearestDistance = distance
              nearestBlock = block as HTMLElement
            }
          }

          if (!draggedElement && nearestBlock) {
            debugBlockDnd('paragraph drag: nearest fallback block', {
              tag: nearestBlock.tagName,
              distance: nearestDistance,
            })
            draggedElement = nearestBlock
            elementForGhost = nearestBlock
            nearestBlock.classList.add('is-dragging-block')
            createParagraphDragOverlay(nearestBlock)
            startBlockDrag(editor, nearestBlock)
          }

          if (!draggedElement) {
            debugBlockDnd('paragraph drag: no block resolved after scan', {
              handleCenterY,
              blockCount: blocks.length,
            })
          }
        }
        else {
          debugBlockDnd('paragraph drag: missing .tiptap-editor')
        }
      }
      else {
        debugBlockDnd('paragraph drag: missing dragHandle element')
      }
    }

    const editor = document.querySelector('.tiptap-editor') as HTMLElement

    if (editor && draggedElement && !isParagraphDrag) {
      // Only call startBlockDrag for widgets - paragraph already called it above
      startBlockDrag(editor, draggedElement)
    }

    if (e.dataTransfer) {
      // Ensure native HTML5 drag session stays alive across browsers.
      // Without payload some environments never emit dragover/drop after dragstart.
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.dropEffect = 'move'
      const fallbackDragData =
        (draggedElement as HTMLElement | null)?.dataset?.blockId ||
        (elementForGhost as HTMLElement | null)?.dataset?.blockId ||
        'cs-block-drag'
      try {
        e.dataTransfer.setData('text/plain', fallbackDragData)
      } catch {
        // ignore - setData can throw in restricted contexts
      }
    } else if (codeboxWrapper) {
      logDragDiagnostic('missing-dataTransfer', {
        widget: 'codeBox',
      })
      manualPointerFallbackActive = true
    }

    if (elementForGhost) {
      // Capture values needed for ghost creation
      const ghostElement = elementForGhost
      const isParaDrag = isParagraphDrag
      const isFormelboxGhost = isFormelboxDrag
      const isTocGhost = isTocDrag
      const isCountdownGhost = isCountdownDrag
      const isFileManagerGhost = isFileManagerDrag
      const isCodeboxGhost = isCodeboxDrag
      const isCopyboxGhost = !isFormelboxGhost && !isTocGhost && !isCountdownGhost && !isFileManagerGhost && !isCodeboxGhost
      const isLowerWidgetGhost = isCopyboxGhost || isFormelboxGhost || isTocGhost
      const isUpperFlatGhost = isCountdownGhost || isFileManagerGhost || isCodeboxGhost
      const startX = e.clientX
      const startY = e.clientY
      const dragTarget = e.target as HTMLElement

      if (isParaDrag) {
        const dragHandle = dragTarget.closest('[data-drag-handle]') as HTMLElement
        debugBlockDnd('ghost: paragraph render invoked', {
          hasGhostElement: !!ghostElement,
          ghostTag: ghostElement.tagName,
          hasDragHandle: !!dragHandle,
        })
        renderParagraphDragGhost(ghostElement, dragHandle, startX, startY)
      } else {
        try {
        // Calculate offset NOW while element is still in correct position
        const elementRect = ghostElement.getBoundingClientRect()
        const elementWidth = ghostElement.offsetWidth
        ghostHeight = elementRect.height
        const dragHandle = dragTarget.closest('[data-drag-handle]') as HTMLElement
        let capturedOffsetX: number
        let capturedOffsetY: number

        if (dragHandle) {
          const handleRect = dragHandle.getBoundingClientRect()
          const handleCenterX = handleRect.left + handleRect.width / 2
          const handleCenterY = handleRect.top + handleRect.height / 2
          capturedOffsetX = handleCenterX - elementRect.left
          capturedOffsetY = handleCenterY - elementRect.top
        } else {
          capturedOffsetX = startX - elementRect.left
          capturedOffsetY = startY - elementRect.top
        }

        ghostOffsetX = capturedOffsetX
        ghostOffsetY = capturedOffsetY
        lastBlockX = startX
        lastBlockY = startY

        if (e.dataTransfer) {
          const transparentImg = document.createElement('img')
          transparentImg.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
          transparentImg.style.position = 'fixed'
          transparentImg.style.top = '-9999px'
          document.body.appendChild(transparentImg)

          try {
            e.dataTransfer.setDragImage(transparentImg, 0, 0)
          } catch {
          }
          setTimeout(() => transparentImg.remove(), 100)
        }

        ensureBlockDragGhost()
        if (!blockDragGhost) return

        blockDragGhost.innerHTML = ''
        blockDragGhost.style.height = ''
        blockDragGhost.style.maxHeight = ''
        const clone = ghostElement.cloneNode(true) as HTMLElement
        clone.style.margin = '0'
        clone.style.width = `${elementWidth}px`

        if (isFormelboxGhost) {
        // For Formelbox: match drag-icon hover border (no elevation)
        clone.style.background = 'transparent'
        ghostVisualScale = 1
        blockDragGhost.style.transform = 'none'
        blockDragGhost.style.boxShadow = 'none'
        blockDragGhost.style.borderRadius = '0'
        blockDragGhost.style.overflow = 'visible'
        blockDragGhost.style.background = 'transparent'
        blockDragGhost.style.padding = '0'
        blockDragGhost.style.border = 'none'
        blockDragGhost.style.boxSizing = 'border-box'

        // Remove any existing hover/selection overlay inside the clone to avoid double borders
        clone.querySelectorAll('div').forEach(el => {
          const style = (el as HTMLElement).style
          if (
            style.position === 'absolute' &&
            style.border &&
            style.border.includes('2px') &&
            style.border.includes('#b7b7b7') &&
            style.borderRadius === '0px'
          ) {
            el.remove()
          }
        })
        } else if (isUpperFlatGhost) {
        // Upper widgets: clone visual surface 1:1 and add border overlay (no card shadow wrapper).
        if (!isCountdownGhost && !isFileManagerGhost) {
          clone.style.background = 'transparent'
        }
        ghostVisualScale = 1
        blockDragGhost.style.transform = 'none'
        blockDragGhost.style.boxShadow = 'none'
        blockDragGhost.style.borderRadius = isCountdownGhost ? '0' : '8px'
        blockDragGhost.style.overflow = 'visible'
        blockDragGhost.style.background = 'transparent'
        blockDragGhost.style.padding = '0'
        blockDragGhost.style.border = 'none'
        blockDragGhost.style.boxSizing = 'border-box'
        } else {
        // For widgets: keep the elevated card style
        ghostVisualScale = 0.98
        blockDragGhost.style.transform = 'none'
        blockDragGhost.style.boxShadow = '0 8px 24px rgba(0,0,0,0.15)'
        blockDragGhost.style.borderRadius = '8px'
        blockDragGhost.style.overflow = isLowerWidgetGhost ? 'visible' : 'hidden'
        blockDragGhost.style.background = 'transparent'
        blockDragGhost.style.padding = '0'
        blockDragGhost.style.border = 'none'
        blockDragGhost.style.boxSizing = 'border-box'
        if (isLowerWidgetGhost) {
          clone.style.overflow = 'visible'
        }
        if (isTocGhost) {
          clone.style.color = '#2C2F2E'
          clone.style.opacity = '1'
        }
        }

        blockDragGhost.appendChild(clone)

        if (isFormelboxGhost || isUpperFlatGhost) {
        const overlay = document.createElement('div')
        const overlayRadius = isFormelboxGhost || isCountdownGhost ? '0' : '8px'
        overlay.style.cssText = `
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          border: 2px solid #b7b7b7;
          border-radius: ${overlayRadius};
          pointer-events: none;
          box-sizing: border-box;
        `
          blockDragGhost.appendChild(overlay)
        }

        applyBlockGhostPosition(startX - ghostOffsetX, startY - ghostOffsetY)
        blockDragGhost.style.display = 'block'
        blockDragGhost.style.visibility = 'visible'
        blockDragGhost.style.opacity = '0.85'
        logBlockDragTrace('widget ghost initial render', {
          startX,
          startY,
          ghostOffsetX,
          ghostOffsetY,
        })
        debugBlockDnd('ghost: widget render visible', {
          left: `${startX - ghostOffsetX}px`,
          top: `${startY - ghostOffsetY}px`,
          isFormelboxGhost,
          isCodeboxGhost,
          isFileManagerGhost,
          isTocGhost,
        })
        } catch {

          try {
            const fallbackRect = ghostElement.getBoundingClientRect()
            ensureBlockDragGhost()
            if (!blockDragGhost) return
            blockDragGhost.innerHTML = ''
            const fallbackGhost = document.createElement('div')
            fallbackGhost.style.width = `${Math.max(80, fallbackRect.width)}px`
            fallbackGhost.style.height = `${Math.max(48, fallbackRect.height)}px`
            fallbackGhost.style.background = 'rgba(255,255,255,0.92)'
            fallbackGhost.style.border = '2px solid #b7b7b7'
            fallbackGhost.style.borderRadius = '8px'
            fallbackGhost.style.boxSizing = 'border-box'
            blockDragGhost.appendChild(fallbackGhost)
            applyBlockGhostPosition(startX - ghostOffsetX, startY - ghostOffsetY)
            blockDragGhost.style.display = 'block'
            blockDragGhost.style.visibility = 'visible'
            blockDragGhost.style.opacity = '0.85'
          } catch {
          }
        }
      }
    }
    else {
      debugBlockDnd('ghost: skipped render (missing elementForGhost)', {
        hasElementForGhost: !!elementForGhost,
        hasDataTransfer: !!e.dataTransfer,
      })
    }
  }, { capture: true, signal: blockDndListenersSignal })

  // dragover fires during drag - update drop indicator and allow drop
  window.addEventListener('dragover', (e) => {
    if (!isBlockDragging) {
      return
    }

    if (isNativeDragDisabledForSession()) {
      logLowerBoundaryProbe('native-dragover-skipped', false)
      e.preventDefault()
      return
    }

    if (lowerWidgetDragCaptureActive) {
      e.preventDefault()
      return
    }

    const now = performance.now()
    const { x, y } = resolveNativeDragCoords(e, now)
    nativeDragoverSeenInSession = true
    lastNativeDragoverAt = now
    if (now - lastNativeDragLogAt > 120) {
      lastNativeDragLogAt = now
      logBlockDragTrace('native dragover event', {
        clientX: x,
        clientY: y,
      })
    }

    const adoptNativeCoords = shouldAdoptNativeDragCoords(x, y, now)
    if (adoptNativeCoords) {
      adoptNativeDragCoordsWithStableX(x, y)
      manualPointerFallbackActive = true
      scheduleBlockGhostPosition(lastBlockX - ghostOffsetX, lastBlockY - ghostOffsetY)
    }

    if (isBlockDragging) {
      if (now - lastDragoverLogAt > 120) {
        lastDragoverLogAt = now
        logBlockDragTrace('dragover heartbeat', {
          clientX: e.clientX,
          clientY: e.clientY,
          ghostOffsetX,
          ghostOffsetY,
        })
      }
      logLowerBoundaryProbe('dragover', false)
      // Prevent default to allow drop
      e.preventDefault()
    }
  }, { capture: true, passive: false, signal: blockDndListenersSignal })

  // Drop handler MUST run BEFORE dragend cleanup
  // Using capture: true ensures this runs first
  window.addEventListener('drop', (e) => {
    clearPendingPointerReleaseFinalize()
    logBlockDragTrace('window drop event', {
      hasSnap: lastSnapIndex !== null,
      hasDraggedEl: !!draggedBlockElForDnd,
      hasEditor: !!editorEl,
      clientX: e.clientX,
      clientY: e.clientY,
    })
    // If we have a valid snap position and a dragged block, handle the drop ourselves
    if (isBlockDragging && lastSnapIndex !== null && draggedBlockElForDnd && editorEl) {
      // Save state BEFORE cleanup (cleanup resets these values)
      const snapIndex = lastSnapIndex
      const snapPoints = [...blockSnapPoints]
      const draggedPos = draggedNodePosAtStart
      const draggedEl = draggedBlockElForDnd
      const dropClientX = e.clientX
      const dropClientY = e.clientY
      const dropLastSnapY = lastSnapY
      const dropGhostHeight = ghostHeight
      const dropGhostOffsetY = ghostOffsetY
      const dropUsesGhostCenter = draggedBlockUsesGhostCenter
      const dropIsCountdown = draggedBlockIsCountdown
      const capturedBlockIdBeforeStop =
        (draggedEl as HTMLElement | null)?.dataset?.blockId ||
        draggedBlockId ||
        (window as unknown as { __csDraggedBlockId?: string | null }).__csDraggedBlockId ||
        null
      const persistedBlockIdBeforeStop = (window as unknown as { __csDraggedBlockId?: string | null }).__csDraggedBlockId ?? null

      // IMMEDIATELY stop dragging state and hide UI BEFORE any processing
      // This prevents RAF from re-showing the indicator
      stopBlockDrag()
      hideBlockDragUI(false, 'drop-after-stopBlockDrag')

      e.preventDefault()
      e.stopImmediatePropagation() // Stop ALL other handlers including TipTap's

      // Get the snap point info (blockSnapPoints is now reset, need to save it)
      let resolvedSnapIndex = snapIndex
      if (snapPoints.length > 0) {
        const safeInitialIndex = typeof resolvedSnapIndex === 'number' && resolvedSnapIndex >= 0 && resolvedSnapIndex < snapPoints.length
          ? resolvedSnapIndex
          : 0
        const dropEffectiveY = dropUsesGhostCenter && dropGhostHeight > 0
          ? dropClientY + (dropGhostHeight / 2 - dropGhostOffsetY)
          : dropClientY
        let bestIndex = safeInitialIndex
        let bestDist = Infinity
        for (let i = 0; i < snapPoints.length; i++) {
          const dist = Math.abs(dropEffectiveY - snapPoints[i].y)
          if (dist < bestDist) {
            bestDist = dist
            bestIndex = i
          }
        }
        resolvedSnapIndex = bestIndex

        logWidgetDropTrace('drop-snap-recomputed', {
          dragClass: draggedEl instanceof HTMLElement ? draggedEl.className : null,
          snapIndexBeforeDrop: snapIndex,
          resolvedSnapIndex,
          dropClientX,
          dropClientY,
          dropLastSnapY: dropLastSnapY != null ? Math.round(dropLastSnapY) : null,
          dropEffectiveY: Math.round(dropEffectiveY),
        })
      }
      const snapPoint = snapPoints[resolvedSnapIndex] ?? null
      if (!snapPoint) {
        return
      }

      // If dropping at original position, do nothing
      if (snapPoint.type === 'original-position') {
        return
      }

      // Get the TipTap editor from window
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tiptapEditor = (window as any).tiptapEditor
      const view = tiptapEditor?.view

      if (view) {
        const state = view.state
        let draggedNodePos = draggedPos
        const preferredBlockId =
          capturedBlockIdBeforeStop ||
          persistedBlockIdBeforeStop ||
          draggedBlockId ||
          (window as unknown as { __csDraggedBlockId?: string | null }).__csDraggedBlockId ||
          null

        const resolveNodePosByBlockId = (blockId: string | null) => {
          if (!blockId) return -1
          let resolvedPos = -1
          state.doc.descendants((node: any, pos: number) => {
            if ((
              node.type.name === 'paragraph' ||
              node.type.name === 'heading' ||
              node.type.name === 'copyBox' ||
              node.type.name === 'hinweis' ||
              node.type.name === 'trennstrich' ||
              node.type.name === 'codeBox' ||
              node.type.name === 'formulaBox' ||
              node.type.name === 'tableOfContents' ||
              node.type.name === 'countdown' ||
              node.type.name === 'fileManager'
            ) && node.attrs?.blockId === blockId) {
              resolvedPos = pos
              return false
            }
            return true
          })
          return resolvedPos
        }

        if (draggedNodePos >= 0 && preferredBlockId) {
          const candidateNode = state.doc.nodeAt(draggedNodePos)
          const candidateBlockId = String((candidateNode as any)?.attrs?.blockId ?? '')
          if (!candidateNode || candidateBlockId !== preferredBlockId) {
            const resolvedById = resolveNodePosByBlockId(preferredBlockId)
            if (resolvedById >= 0) {
              draggedNodePos = resolvedById
            }
          }
        }

        if (draggedNodePos < 0) {
          const forcedPos = (window as unknown as { __csForcedDraggedNodePos?: number | null }).__csForcedDraggedNodePos
          if (typeof forcedPos === 'number' && Number.isFinite(forcedPos) && forcedPos >= 0) {
            draggedNodePos = forcedPos
            debugBlockDnd('drop: recovered dragged pos from forcedPos', { forcedPos })
          }
        }

        if (draggedNodePos < 0) {
          const fallbackBlockId = preferredBlockId

          if (fallbackBlockId) {
            draggedNodePos = resolveNodePosByBlockId(fallbackBlockId)

            if (draggedNodePos >= 0) {
              debugBlockDnd('drop: recovered dragged pos from blockId', { fallbackBlockId, draggedNodePos })
            }
          }
        }

        if (draggedNodePos < 0 && draggedEl instanceof HTMLElement) {
          try {
            const domPos = view.posAtDOM(draggedEl, 0)
            const resolved = state.doc.resolve(domPos)
            for (let d = resolved.depth; d > 0; d--) {
              const node = resolved.node(d)
              if (
                node.type.name === 'paragraph' ||
                node.type.name === 'heading' ||
                node.type.name === 'copyBox' ||
                node.type.name === 'hinweis' ||
                node.type.name === 'trennstrich' ||
                node.type.name === 'codeBox' ||
                node.type.name === 'formulaBox' ||
                node.type.name === 'tableOfContents' ||
                node.type.name === 'countdown' ||
                node.type.name === 'fileManager'
              ) {
                draggedNodePos = resolved.before(d)
                break
              }
            }

            if (draggedNodePos >= 0) {
              debugBlockDnd('drop: recovered dragged pos from DOM', { domPos, draggedNodePos })
            }
          } catch {
            // ignore
          }
        }

        if (draggedNodePos < 0) {
          debugBlockDnd('drop aborted: no draggedNodePos resolved')
          return
        }

        if (draggedNodePos >= 0) {
          // Collect ALL block positions
          const allBlocks: { pos: number; size: number; type: string; isEmpty: boolean }[] = []

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          state.doc.descendants((node: any, pos: number) => {
            if (node.type.name === 'paragraph' || node.type.name === 'copyBox' || node.type.name === 'hinweis' || node.type.name === 'trennstrich' || node.type.name === 'codeBox' || node.type.name === 'formulaBox' || node.type.name === 'heading' || node.type.name === 'tableOfContents' || node.type.name === 'countdown' || node.type.name === 'fileManager') {
              const isEmpty = node.type.name === 'paragraph' && node.textContent.trim() === ''
              allBlocks.push({ pos, size: node.nodeSize, type: node.type.name, isEmpty })
            }
            return true
          })

          const tr = state.tr
          const nodeToMove = state.doc.nodeAt(draggedNodePos)
          if (!nodeToMove) {
            return
          }

          const resolvedBlockId =
            (draggedBlockElForDnd as HTMLElement | null)?.dataset?.blockId ||
            draggedBlockId ||
            capturedBlockIdBeforeStop ||
            persistedBlockIdBeforeStop ||
            null
          draggedBlockId = resolvedBlockId

          const nodeToMoveWithId = (() => {
            if (!resolvedBlockId) return nodeToMove
            if ((nodeToMove as any)?.attrs?.blockId === resolvedBlockId) return nodeToMove
            return nodeToMove.type.create({ ...(nodeToMove as any).attrs, blockId: resolvedBlockId }, nodeToMove.content, nodeToMove.marks)
          })()

          const draggedBlockIndex = allBlocks.findIndex(b => b.pos === draggedNodePos)
          const resolvedSnapBlockIndex = typeof snapPoint.anchorBlockPos === 'number'
            ? allBlocks.findIndex((b) => b.pos === snapPoint.anchorBlockPos)
            : -1
          const snapBlockIndex = resolvedSnapBlockIndex >= 0 ? resolvedSnapBlockIndex : snapPoint.blockIndex

          let targetPos = 0
          let deleteEmptyP = false
          let emptyPPos = -1
          let emptyPSize = 0

          if (snapPoint.type === 'replace-empty-p') {
            // Dropping INTO an empty paragraph - replace it
            const emptyPBlock = allBlocks[snapBlockIndex]
            if (emptyPBlock && emptyPBlock.isEmpty) {
              // Target position is where the empty P is
              targetPos = emptyPBlock.pos
              deleteEmptyP = true
              emptyPPos = emptyPBlock.pos
              emptyPSize = emptyPBlock.size
            } else {
              // Fallback: insert after the block
              const block = allBlocks[snapBlockIndex]
              targetPos = block ? block.pos + block.size : 0
            }
          } else if (snapPoint.type === 'before') {
            // Before the block at blockIndex
            const block = allBlocks[snapBlockIndex]
            targetPos = block ? block.pos : 0
          } else if (snapPoint.type === 'after') {
            // After the block at blockIndex
            const block = allBlocks[snapBlockIndex]
            targetPos = block ? block.pos + block.size : state.doc.content.size
          } else if (snapPoint.type === 'between') {
            // Between blockIndex and blockIndex+1 (after blockIndex)
            const block = allBlocks[snapBlockIndex]
            targetPos = block ? block.pos + block.size : 0
          }

          const computeExpectedFinalBlockIndex = () => {
            const targetIndex = snapPoint.blockIndex
            if (targetIndex == null || targetIndex < 0) return null

            if (snapPoint.type === 'replace-empty-p') {
              if (draggedBlockIndex >= 0) {
                if (draggedBlockIndex < targetIndex) return Math.max(0, targetIndex - 1)
                if (draggedBlockIndex > targetIndex) return targetIndex
              }
              return targetIndex
            }

            if (snapPoint.type === 'before') {
              if (draggedBlockIndex >= 0 && draggedBlockIndex < targetIndex) {
                return Math.max(0, targetIndex - 1)
              }
              return targetIndex
            }

            if (snapPoint.type === 'after' || snapPoint.type === 'between') {
              const insertIndex = targetIndex + 1
              if (draggedBlockIndex >= 0 && draggedBlockIndex < insertIndex) {
                return Math.max(0, insertIndex - 1)
              }
              return insertIndex
            }

            return null
          }

          const expectedFinalBlockIndex = computeExpectedFinalBlockIndex()

          if (isWidgetBlockTypeForTrace(nodeToMove.type.name)) {
            logWidgetDropTrace('transaction-target-computed', {
              movedNodeType: nodeToMove.type.name,
              dropClientX,
              dropClientY,
              snapIndex: resolvedSnapIndex,
              snapPoint: summarizeSnapPointForTrace(snapPoint),
              draggedPosInitial: draggedPos,
              draggedNodePosResolved: draggedNodePos,
              draggedBlockIndex,
              preferredBlockId,
              resolvedBlockId,
              targetPos,
              deleteEmptyP,
              emptyPPos,
              emptyPSize,
              nodeSize: nodeToMove.nodeSize,
              expectedFinalBlockIndex,
              snapPointRawBlockIndex: snapPoint.blockIndex,
              snapPointResolvedBlockIndex: snapBlockIndex,
              snapPointAnchorBlockPos: snapPoint.anchorBlockPos ?? null,
              blockOrderSummary: allBlocks.map((block, index) => `${index}:${block.type}@${block.pos}${block.isEmpty ? ':empty' : ''}`),
            })
            logWidgetDropTraceSummary(
              'target',
              `type=${nodeToMove.type.name} draggedIndex=${draggedBlockIndex} snap=${summarizeSnapPointForTrace(snapPoint)} rawBlockIndex=${snapPoint.blockIndex} resolvedBlockIndex=${snapBlockIndex} anchorPos=${snapPoint.anchorBlockPos ?? 'null'} targetPos=${targetPos} deleteEmptyP=${deleteEmptyP} expectedFinalIndex=${expectedFinalBlockIndex} order=${summarizeBlockOrderForTrace(allBlocks)}`
            )
          }

          if (nodeToMove.type.name === 'countdown') {
            logCountdownDropTrace('transaction-target-computed', {
              dropClientX,
              dropClientY,
              snapIndex: resolvedSnapIndex,
              snapPoint,
              snapSummary: `${snapPoint.type}@block:${snapPoint.blockIndex}:y:${Math.round(snapPoint.y)}`,
              draggedPosInitial: draggedPos,
              draggedNodePosResolved: draggedNodePos,
              draggedBlockIndex,
              preferredBlockId,
              resolvedBlockId,
              targetPos,
              deleteEmptyP,
              emptyPPos,
              emptyPSize,
              nodeSize: nodeToMove.nodeSize,
              blockOrderSummary: allBlocks.map((block, index) => `${index}:${block.type}@${block.pos}${block.isEmpty ? ':empty' : ''}`),
              allBlocks: allBlocks.map((block, index) => ({
                index,
                pos: block.pos,
                size: block.size,
                type: block.type,
                isEmpty: block.isEmpty,
              })),
            })
          }

          // Handle the transaction carefully - order matters!
          // Track the actual position where we insert the node
          let actualInsertPos = targetPos

          if (deleteEmptyP) {
            // We need to: 1) delete widget, 2) delete empty P, 3) insert widget at empty P position
            // But we must adjust positions as we go

            if (draggedNodePos < emptyPPos) {
              // Widget is BEFORE empty P
              // 1. Delete widget first
              tr.delete(draggedNodePos, draggedNodePos + nodeToMove.nodeSize)
              // 2. Empty P position shifted left by widget size
              const adjustedEmptyPPos = emptyPPos - nodeToMove.nodeSize
              // 3. Delete empty P
              tr.delete(adjustedEmptyPPos, adjustedEmptyPPos + emptyPSize)
              // 4. Insert widget where empty P was
              tr.insert(adjustedEmptyPPos, nodeToMoveWithId)
              actualInsertPos = adjustedEmptyPPos
            } else {
              // Widget is AFTER empty P
              // 1. Delete widget first
              tr.delete(draggedNodePos, draggedNodePos + nodeToMove.nodeSize)
              // 2. Delete empty P (position unchanged since widget was after)
              tr.delete(emptyPPos, emptyPPos + emptyPSize)
              // 3. Insert widget where empty P was
              tr.insert(emptyPPos, nodeToMoveWithId)
              actualInsertPos = emptyPPos
            }
          } else {
            // Normal move - delete and insert
            tr.delete(draggedNodePos, draggedNodePos + nodeToMove.nodeSize)

            // Adjust target position if it was after the deleted node
            if (targetPos > draggedNodePos) {
              targetPos -= nodeToMove.nodeSize
            }

            tr.insert(targetPos, nodeToMoveWithId)
            actualInsertPos = targetPos
          }

          // Remember the node type we're moving
          const movedNodeType = nodeToMove.type.name
          // Map the insert position through the transaction to get final position in new doc
          const mappedInsertPos = tr.mapping.map(actualInsertPos)
          const mappedInsertPosLeft = tr.mapping.map(actualInsertPos, -1)

          if (isWidgetBlockTypeForTrace(movedNodeType)) {
            logWidgetDropTrace('transaction-before-dispatch', {
              movedNodeType,
              actualInsertPos,
              mappedInsertPos,
              mappedInsertPosLeft,
              targetPos,
              draggedNodePosResolved: draggedNodePos,
              nodeSize: nodeToMove.nodeSize,
            })
            logWidgetDropTraceSummary(
              'before-dispatch',
              `type=${movedNodeType} draggedNodePos=${draggedNodePos} targetPos=${targetPos} actualInsertPos=${actualInsertPos} mapped=${mappedInsertPos} mappedLeft=${mappedInsertPosLeft} nodeSize=${nodeToMove.nodeSize}`
            )
          }

          if (movedNodeType === 'countdown') {
            logCountdownDropTrace('transaction-before-dispatch', {
              actualInsertPos,
              mappedInsertPos,
              mappedInsertPosLeft,
              targetPos,
              draggedNodePosResolved: draggedNodePos,
              nodeSize: nodeToMove.nodeSize,
            })
          }

          view.dispatch(tr)

          const clearBlinkingCaretAfterDrop = () => {
            const activeEl = document.activeElement as HTMLElement | null
            if (activeEl && (activeEl === view.dom || view.dom.contains(activeEl))) {
              activeEl.blur()
            }
            const selection = window.getSelection()
            if (selection && selection.rangeCount > 0) {
              selection.removeAllRanges()
            }
          }

          clearBlinkingCaretAfterDrop()
          window.requestAnimationFrame(() => {
            clearBlinkingCaretAfterDrop()
          })
          window.setTimeout(() => {
            clearBlinkingCaretAfterDrop()
          }, 120)

          const computeFinalBlockIndex = () => {
            const draggedIndex = draggedBlockIndex
            const targetIndex = snapPoint.blockIndex
            if (targetIndex == null || targetIndex < 0) return null

            if (snapPoint.type === 'replace-empty-p') {
              if (draggedIndex >= 0) {
                if (draggedIndex < targetIndex) return Math.max(0, targetIndex - 1)
                if (draggedIndex > targetIndex) return targetIndex
              }
              return targetIndex
            }

            if (snapPoint.type === 'before') {
              if (draggedIndex >= 0 && draggedIndex < targetIndex) {
                return Math.max(0, targetIndex - 1)
              }
              return targetIndex
            }

            if (snapPoint.type === 'after' || snapPoint.type === 'between') {
              const insertIndex = targetIndex + 1
              if (draggedIndex >= 0 && draggedIndex < insertIndex) {
                return Math.max(0, insertIndex - 1)
              }
              return insertIndex
            }

            return null
          }

          const finalBlockIndex = computeFinalBlockIndex()
          const finalBlockEl = editorEl && finalBlockIndex != null
            ? (editorEl.children.item(finalBlockIndex) as HTMLElement | null)
            : null

          const postDispatchBlocks: { pos: number; type: string; isEmpty: boolean }[] = []
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          view.state.doc.descendants((node: any, pos: number) => {
            if (node.type.name === 'paragraph' || node.type.name === 'copyBox' || node.type.name === 'hinweis' || node.type.name === 'trennstrich' || node.type.name === 'codeBox' || node.type.name === 'formulaBox' || node.type.name === 'heading' || node.type.name === 'tableOfContents' || node.type.name === 'countdown' || node.type.name === 'fileManager') {
              const isEmpty = node.type.name === 'paragraph' && node.textContent.trim() === ''
              postDispatchBlocks.push({ pos, type: node.type.name, isEmpty })
            }
            return true
          })

          const postDispatchMovedIndex = (() => {
            if (resolvedBlockId) {
              const byIdIndex = postDispatchBlocks.findIndex((block) => {
                const nodeAtPos = view.state.doc.nodeAt(block.pos) as any
                return nodeAtPos?.attrs?.blockId === resolvedBlockId
              })
              if (byIdIndex >= 0) return byIdIndex
            }
            const leftIndex = postDispatchBlocks.findIndex((block) => block.pos === mappedInsertPosLeft)
            if (leftIndex >= 0) return leftIndex
            const exactIndex = postDispatchBlocks.findIndex((block) => block.pos === mappedInsertPos)
            if (exactIndex >= 0) return exactIndex
            return null
          })()

          if (isWidgetBlockTypeForTrace(movedNodeType)) {
            logWidgetDropTrace('transaction-after-dispatch', {
              movedNodeType,
              mappedInsertPos,
              mappedInsertPosLeft,
              finalBlockIndex,
              postDispatchMovedIndex,
              finalBlockTag: finalBlockEl?.tagName ?? null,
              finalBlockClass: finalBlockEl instanceof HTMLElement ? finalBlockEl.className : null,
              resolvedBlockId,
              dropClientX,
              dropClientY,
              postDispatchBlockOrderSummary: postDispatchBlocks.map((block, index) => `${index}:${block.type}@${block.pos}${block.isEmpty ? ':empty' : ''}`),
            })
            logWidgetDropTraceSummary(
              'after-dispatch',
              `type=${movedNodeType} finalBlockIndex=${finalBlockIndex} postDispatchMovedIndex=${postDispatchMovedIndex} mapped=${mappedInsertPos} mappedLeft=${mappedInsertPosLeft} order=${summarizeBlockOrderForTrace(postDispatchBlocks)}`
            )
          }

          if (movedNodeType === 'countdown') {
            logCountdownDropTrace('transaction-after-dispatch', {
              mappedInsertPos,
              mappedInsertPosLeft,
              finalBlockIndex,
              finalBlockTag: finalBlockEl?.tagName ?? null,
              finalBlockClass: finalBlockEl instanceof HTMLElement ? finalBlockEl.className : null,
              resolvedBlockId,
              dropClientX,
              dropClientY,
            })
          }
          // noop

          // Read blockId FRESH from the DOM element - ParagraphDragHandle sets it after startBlockDrag runs
          // so the global draggedBlockId variable might be stale/null
          const persistedBlockId = (window as unknown as { __csDraggedBlockId?: string | null }).__csDraggedBlockId ?? null
          const freshBlockId = (draggedBlockElForDnd as HTMLElement)?.dataset?.blockId || draggedBlockId || capturedBlockIdBeforeStop || persistedBlockIdBeforeStop || persistedBlockId
          const capturedBlockId = freshBlockId
          const capturedEditorEl = editorEl

          // noop

          const findBlockById = () => {
            if (!capturedBlockId || !capturedEditorEl) return null
            return capturedEditorEl.querySelector(`[data-block-id="${capturedBlockId}"]`) as HTMLElement | null
          }
          const finalBlockById = findBlockById()

          const findNodePosByBlockId = (doc: typeof view.state.doc, blockId: string | null) => {
            if (!blockId) return null
            let found: number | null = null
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            doc.descendants((node: any, pos: number) => {
              if ((
                node.type.name === 'paragraph' ||
                node.type.name === 'heading' ||
                node.type.name === 'copyBox' ||
                node.type.name === 'hinweis' ||
                node.type.name === 'trennstrich' ||
                node.type.name === 'codeBox' ||
                node.type.name === 'formulaBox' ||
                node.type.name === 'tableOfContents' ||
                node.type.name === 'countdown' ||
                node.type.name === 'fileManager'
              ) && node.attrs?.blockId === blockId) {
                found = pos
                return false
              }
              return true
            })
            return found
          }

          const findMovedNodePos = (doc: typeof view.state.doc, pos: number, nodeType: string) => {
            const safePos = Math.max(0, Math.min(pos, doc.content.size))
            const $pos = doc.resolve(safePos)
            for (let d = $pos.depth; d >= 0; d--) {
              const node = $pos.node(d)
              if (node.type.name === nodeType) {
                return d === 0 ? 0 : $pos.before(d)
              }
            }
            // Fallback: scan nearby positions for the node type
            for (let offset = -2; offset <= 2; offset++) {
              const checkPos = safePos + offset
              if (checkPos < 0 || checkPos > doc.content.size) continue
              const n = doc.nodeAt(checkPos)
              if (n?.type.name === nodeType) return checkPos
            }
            return safePos
          }

          const blockIdResolvedTargetPos = findNodePosByBlockId(view.state.doc, capturedBlockId)
          const resolvedTargetPos = typeof blockIdResolvedTargetPos === 'number'
            ? blockIdResolvedTargetPos
            : findMovedNodePos(view.state.doc, mappedInsertPos, movedNodeType)

          const resolvedDomEl = (() => {
            try {
              const el = view.nodeDOM(resolvedTargetPos) as HTMLElement | null
              if (el && draggedBlockId) {
                el.dataset.blockId = draggedBlockId
              }
              return el
            } catch {
              return null
            }
          })()
          const resolveBlockElFromPos = () => {
            try {
              const dom = view.nodeDOM(resolvedTargetPos) as HTMLElement | null
              if (!dom) return null
              if (dom.nodeType === 3) {
                return (dom.parentElement?.closest?.('p, h1, h2, h3, h4, h5, h6, h7') as HTMLElement | null) ?? null
              }
              const el = dom as HTMLElement
              if (/^H[1-7]$/.test(el.tagName) || el.tagName === 'P') return el
              return (el.closest?.('p, h1, h2, h3, h4, h5, h6, h7') as HTMLElement | null) ?? null
            } catch {
              return null
            }
          }

          // After drop, focus the dropped element or its textarea (for widgets)
          setTimeout(() => {
            // For widgets, focus the textarea
            if (movedNodeType === 'copyBox' || movedNodeType === 'hinweis' || movedNodeType === 'trennstrich' || movedNodeType === 'codeBox' || movedNodeType === 'formulaBox' || movedNodeType === 'tableOfContents' || movedNodeType === 'countdown' || movedNodeType === 'fileManager') {
              if (movedNodeType === 'copyBox' || movedNodeType === 'hinweis' || movedNodeType === 'trennstrich') {
                // Suppress CSS selection border during drop fade
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 500
                document.documentElement.dataset.suppressWidgetSelection = 'true'
                window.setTimeout(() => {
                  delete document.documentElement.dataset.suppressWidgetSelection
                }, 500)

                requestAnimationFrame(() => {
                  // Move ProseMirror selection explicitly AFTER the dropped widget
                  // so the thick border disappears for Hinweis too.
                  try {
                    const tiptap = (window as any).tiptapEditor
                    if (tiptap) {
                      const afterMovedNodePos = Math.min(
                        tiptap.state.doc.content.size,
                        resolvedTargetPos + nodeToMoveWithId.nodeSize
                      )
                      const tr = tiptap.state.tr.setSelection(
                        Selection.near(tiptap.state.doc.resolve(afterMovedNodePos), 1)
                      )
                      tiptap.view.dispatch(tr)
                    }
                  } catch { /* ignore */ }
                })
              }

              if (movedNodeType === 'codeBox') {
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 500
                document.documentElement.dataset.suppressWidgetSelection = 'true'
                window.setTimeout(() => {
                  delete document.documentElement.dataset.suppressWidgetSelection
                }, 500)

                requestAnimationFrame(() => {
                  try {
                    const tiptap = (window as any).tiptapEditor
                    if (tiptap) {
                      const sel = tiptap.state.selection
                      if (sel && (sel as any).node) {
                        tiptap.chain().setTextSelection(sel.to).run()
                      }
                    }
                  } catch { /* ignore */ }
                })
              }

              if (movedNodeType === 'countdown') {
                // Suppress selected-node outline immediately after drop.
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 500
                document.documentElement.dataset.suppressWidgetSelection = 'true'
                window.setTimeout(() => {
                  delete document.documentElement.dataset.suppressWidgetSelection
                }, 500)

                requestAnimationFrame(() => {
                  // Move ProseMirror selection off the widget so outer selected-node outline doesn't show
                  try {
                    const tiptap = (window as any).tiptapEditor
                    if (tiptap) {
                      const sel = tiptap.state.selection
                      if (sel && (sel as any).node) {
                        tiptap.chain().setTextSelection(sel.to).run()
                      }
                    }
                  } catch { /* ignore */ }
                })
              }

              if (movedNodeType === 'fileManager') {
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 500
                document.documentElement.dataset.suppressWidgetSelection = 'true'
                window.setTimeout(() => {
                  delete document.documentElement.dataset.suppressWidgetSelection
                }, 500)

                requestAnimationFrame(() => {
                  try {
                    const tiptap = (window as any).tiptapEditor
                    if (tiptap) {
                      const sel = tiptap.state.selection
                      if (sel && (sel as any).node) {
                        tiptap.chain().setTextSelection(sel.to).run()
                      }
                    }
                  } catch { /* ignore */ }
                })
              }
            } else {
              // For paragraphs/headings we intentionally do not set cursor/focus after drop.
            }
          }, 0) // No delay needed - dispatch is synchronous
        }
      }
    }
  }, { capture: true, signal: blockDndListenersSignal })

  // dragend ALWAYS fires after a drag operation ends (drop, cancel, escape)
  // This is our cleanup handler - MUST be registered AFTER drop handler
  window.addEventListener('dragend', () => {
    clearPendingPointerReleaseFinalize()
    logBlockDragTrace('window dragend', {})
    hideBlockDragUI(false, 'window-dragend')
    stopBlockDrag()
  }, { capture: true, signal: blockDndListenersSignal })
}

function PreviewDropzone({
  draftBgImage,
  draftBgColor,
  draftBgPresetId,
  draftBgPosition,
  draftBgZoom,
  onImageDrop,
  onPositionChange,
  onZoomChange,
  onImageDelete,
  onClickUpload,
}: PreviewDropzoneProps) {
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, posX: 50, posY: 50 })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const onImageDropRef = useRef(onImageDrop)
  const dropzoneElRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const currentPosRef = useRef({ x: draftBgPosition.x, y: draftBgPosition.y })
  const lastMouseRef = useRef({ x: 0, y: 0 })
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0, posX: 50, posY: 50 })

  useEffect(() => {
    onImageDropRef.current = onImageDrop
  }, [onImageDrop])

  // Sync position ref with props
  useEffect(() => {
    if (!isDraggingRef.current) {
      currentPosRef.current = { x: draftBgPosition.x, y: draftBgPosition.y }
    }
  }, [draftBgPosition.x, draftBgPosition.y])

  // RAF loop for smooth dragging
  useEffect(() => {
    const updatePosition = () => {
      if (!isDraggingRef.current) {
        rafRef.current = null
        return
      }

      const deltaX = (lastMouseRef.current.x - dragStartRef.current.x) * -0.2
      const deltaY = (lastMouseRef.current.y - dragStartRef.current.y) * -0.2
      const newX = Math.max(0, Math.min(100, dragStartRef.current.posX + deltaX))
      const newY = Math.max(0, Math.min(100, dragStartRef.current.posY + deltaY))

      // Only update if position actually changed
      if (newX !== currentPosRef.current.x || newY !== currentPosRef.current.y) {
        currentPosRef.current = { x: newX, y: newY }
        // Update DOM directly for instant feedback
        if (dropzoneElRef.current) {
          dropzoneElRef.current.style.backgroundPosition = `${newX}% ${newY}%`
        }
      }

      rafRef.current = requestAnimationFrame(updatePosition)
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingRef.current) {
        lastMouseRef.current = { x: e.clientX, y: e.clientY }
      }
    }

    const handleMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false
        setIsDraggingImage(false)
        // Commit final position to React state
        onPositionChange(currentPosRef.current)
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current)
          rafRef.current = null
        }
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [onPositionChange])

  // Register/unregister as active dropzone
  useEffect(() => {
    const el = dropzoneElRef.current
    if (!el) return

    activeDropzoneEl = el

    return () => {
      if (activeDropzoneEl === el) {
        activeDropzoneEl = null
        isOver = false
      }
    }
  }, [])

  // Ref callback for drop handling only
  const dropzoneRefCallback = useCallback((el: HTMLDivElement | null) => {
    dropzoneElRef.current = el
    if (!el) return

    const handleDragOver = (e: DragEvent) => { e.preventDefault() }
    const handleDrop = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      el.style.borderColor = '#d0d0d0'
      const file = e.dataTransfer?.files?.[0]
      if (file?.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onload = (ev) => onImageDropRef.current(ev.target?.result as string)
        reader.readAsDataURL(file)
      }
    }

    el.addEventListener('dragover', handleDragOver)
    el.addEventListener('drop', handleDrop)
    return () => {
      el.removeEventListener('dragover', handleDragOver)
      el.removeEventListener('drop', handleDrop)
    }
  }, [])

  // Memoize background style
  const bgStyle = useMemo(() => ({
    backgroundImage: draftBgImage
      ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${draftBgImage})`
      : (!draftBgImage && draftBgPresetId ? draftBgColor : 'none'),
    backgroundColor: !draftBgImage && !draftBgPresetId ? draftBgColor : undefined,
    backgroundSize: draftBgImage
      ? `${draftBgZoom}%`
      : draftBgPresetId === 'shimmer'
        ? '300% 100%'
        : draftBgPresetId === 'drift'
          ? '400% 400%'
          : 'cover',
    backgroundPosition: draftBgImage ? `${draftBgPosition.x}% ${draftBgPosition.y}%` : 'center',
    backgroundRepeat: 'no-repeat' as const,
    animation: !draftBgImage && draftBgPresetId ? BG_PRESETS.find(p => p.id === draftBgPresetId)?.animation : undefined,
  }), [draftBgImage, draftBgColor, draftBgPresetId, draftBgPosition.x, draftBgPosition.y, draftBgZoom])

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            const reader = new FileReader()
            reader.onload = (event) => {
              onImageDrop(event.target?.result as string)
            }
            reader.readAsDataURL(file)
          }
          e.target.value = ''
        }}
      />
      <div
        ref={dropzoneRefCallback}
        onClick={() => !draftBgImage && fileInputRef.current?.click()}
        onMouseDown={draftBgImage ? (e) => {
          e.preventDefault()
          isDraggingRef.current = true
          dragStartRef.current = { x: e.clientX, y: e.clientY, posX: currentPosRef.current.x, posY: currentPosRef.current.y }
          lastMouseRef.current = { x: e.clientX, y: e.clientY }
          setIsDraggingImage(true)
          setDragStart({ x: e.clientX, y: e.clientY, posX: currentPosRef.current.x, posY: currentPosRef.current.y })
          // Start RAF loop
          if (!rafRef.current) {
            rafRef.current = requestAnimationFrame(function updatePosition() {
              if (!isDraggingRef.current) {
                rafRef.current = null
                return
              }

              const deltaX = (lastMouseRef.current.x - dragStartRef.current.x) * -0.2
              const deltaY = (lastMouseRef.current.y - dragStartRef.current.y) * -0.2
              const newX = Math.max(0, Math.min(100, dragStartRef.current.posX + deltaX))
              const newY = Math.max(0, Math.min(100, dragStartRef.current.posY + deltaY))

              if (newX !== currentPosRef.current.x || newY !== currentPosRef.current.y) {
                currentPosRef.current = { x: newX, y: newY }
                if (dropzoneElRef.current) {
                  dropzoneElRef.current.style.backgroundPosition = `${newX}% ${newY}%`
                }
              }

              rafRef.current = requestAnimationFrame(updatePosition)
            })
          }
        } : undefined}
        onMouseUp={() => setIsDraggingImage(false)}
        onMouseLeave={() => setIsDraggingImage(false)}
        style={{
          position: 'relative',
          width: '100%',
          height: draftBgImage ? 80 : 50,
          ...bgStyle,
          border: '1px dashed #d0d0d0',
          borderRadius: 8,
          cursor: draftBgImage ? (isDraggingImage ? 'grabbing' : 'grab') : 'pointer',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'height 0.15s ease',
        }}
      >
      {/* Animated Backgrounds for Preview */}
      {draftBgPresetId === 'lava' && !draftBgImage && <LavaLampBg />}
      {draftBgPresetId === 'breathe' && !draftBgImage && <FloatingOrbsBg />}

      {!draftBgImage && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: '#888',
          pointerEvents: 'none',
          fontSize: 11,
          fontFamily: 'Satoshi, Inter Variable, system-ui',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>Upload or drop an image</span>
        </div>
      )}
      {draftBgImage && (
        <>
          {/* Zoom Controls */}
          <div style={{ position: 'absolute', top: 6, right: 6, display: 'flex', gap: 4 }}>
            <button
              onClick={(e) => { e.stopPropagation(); onZoomChange(Math.max(50, draftBgZoom - 10)) }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: 20,
                height: 20,
                border: '1px solid #2C2F2E',
                background: '#fff',
                borderRadius: 5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff' }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/><path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/><path d="M8 11h6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onZoomChange(Math.min(200, draftBgZoom + 10)) }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: 20,
                height: 20,
                border: '1px solid #2C2F2E',
                background: '#fff',
                borderRadius: 5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff' }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/><path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/><path d="M8 11h6M11 8v6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onImageDelete()
              }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: 20,
                height: 20,
                border: '1px solid #2C2F2E',
                background: '#fff',
                borderRadius: 5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#ffebeb'
                const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null
                if (svg) svg.setAttribute('stroke', '#ef4444')
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fff'
                const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null
                if (svg) svg.setAttribute('stroke', '#2C2F2E')
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
        </>
      )}
      </div>
    </>
  )
}

// === COPYBOX COMPONENT (embedded in TipTap) ===
interface CopyBoxAttrs {
  text: string
  commentId?: string | null
  bgColor: string
  bgPresetId: string
  bgImage: string | null
  bgPositionX: number
  bgPositionY: number
  bgZoom: number
  borderColor?: string
  lineWeight?: 'thin' | 'thick'
  lineStyle?: 'solid' | 'dashed'
  hinweisIcon?: string
  hinweisIconPinnedTop?: boolean
}

function CopyBoxComponent({
  deleteNode,
  attrs,
  updateAttributes,
  editor,
  getPos,
  node,
  selected,
}: {
  deleteNode: () => void
  attrs: CopyBoxAttrs
  updateAttributes: (attrs: Record<string, unknown>) => void
  editor: NodeViewProps['editor']
  getPos: NodeViewProps['getPos']
  node: NodeViewProps['node']
  selected: boolean
}) {
  const isTrennstrichNode = node.type.name === 'trennstrich'
  const isHinweisNode = node.type.name === 'hinweis' || isTrennstrichNode
  const hasHinweisIconUi = isHinweisNode && !isTrennstrichNode

  // Use attrs from TipTap node, with local state for UI responsiveness
  const [text, setTextLocal] = useState(attrs.text)
  const [isHovering, setIsHovering] = useState(false)
  const [isCommentHovering, setIsCommentHovering] = useState(false)
  const [isCommentActive, setIsCommentActive] = useState(false)
  const [isDragging, setIsDragging] = useState(false) // Track if this widget is being dragged
  const [isFocused, setIsFocused] = useState(false)
  const [copyToast, setCopyToast] = useState<{ x: number; y: number } | null>(null)
  const [isCopyInProgress, setIsCopyInProgress] = useState(false)
  const [isWidgetCopyInProgress, setIsWidgetCopyInProgress] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const [disabledTooltip, setDisabledTooltip] = useState<{ x: number; y: number } | null>(null)
  const [copyButtonTooltip, setCopyButtonTooltip] = useState<{ x: number; y: number } | null>(null)

  // Formelbox-style menu states
  const [isDragHandleHovered, setIsDragHandleHovered] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showDesignSubmenu, setShowDesignSubmenu] = useState(false)
  const [dropdownAlign, setDropdownAlign] = useState<'right' | 'left'>('right')
  const [isOtherBlockDragging, setIsOtherBlockDragging] = useState(false)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  const [activeWidgetMenuOwner, setActiveWidgetMenuOwner] = useState<string | null>(null)
  const [isSettingsLeavePending, setIsSettingsLeavePending] = useState(false)
  const [hoveredSymbolHint, setHoveredSymbolHint] = useState<string | null>(null)
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [suppressSelectionFromMenu, setSuppressSelectionFromMenu] = useState(false)
  const [isDragHighlightSuppressed, setIsDragHighlightSuppressed] = useState(false)
  const [selectionPreviewActive, setSelectionPreviewActive] = useState(false)
  const [isExternalMouseDragActive, setIsExternalMouseDragActive] = useState(false)
  const [showHinweisIconPicker, setShowHinweisIconPicker] = useState(false)
  const [hinweisPickerMode, setHinweisPickerMode] = useState<'emojis' | 'icons'>('emojis')
  const [hinweisEmojiCategory, setHinweisEmojiCategory] = useState<string>('smileys')
  const [hinweisEmojiSkinTone, setHinweisEmojiSkinTone] = useState<EmojiSkinTone>(0)
  const [recentHinweisEmojis, setRecentHinweisEmojis] = useState<string[]>(DEFAULT_RECENT_EMOJIS)
  const [isHinweisEmojiGridAtBottom, setIsHinweisEmojiGridAtBottom] = useState(false)
  const [hinweisIconTooltip, setHinweisIconTooltip] = useState<{ x: number; y: number; text: string } | null>(null)

  // Edit mode states
  const [isEditing, setIsEditing] = useState(false)
  const [isModalHovering, setIsModalHovering] = useState(false)
  // Actual applied background states - initialized from attrs
  const [bgColor, setBgColor] = useState(attrs.bgColor)
  const [bgPresetId, setBgPresetId] = useState<string>(attrs.bgPresetId)
  const [bgImage, setBgImage] = useState<string | null>(attrs.bgImage)
  const [bgPosition, setBgPosition] = useState({ x: attrs.bgPositionX, y: attrs.bgPositionY })
  const [bgZoom, setBgZoom] = useState(attrs.bgZoom)
  // Draft states for background (only shown in edit modal until confirmed)
  const [draftBgColor, setDraftBgColor] = useState(attrs.bgColor)
  const [draftBgPresetId, setDraftBgPresetId] = useState<string>(attrs.bgPresetId)
  const [draftBgImage, setDraftBgImage] = useState<string | null>(attrs.bgImage)
  const [draftBgPosition, setDraftBgPosition] = useState({ x: attrs.bgPositionX, y: attrs.bgPositionY })
  const [draftBgZoom, setDraftBgZoom] = useState(attrs.bgZoom)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const copyButtonRef = useRef<HTMLButtonElement>(null)
  const widgetRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const innerBoxRef = useRef<HTMLDivElement>(null)
  const isFocusedRef = useRef(false) // Ref for stable access in event handlers
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null) // For cancellable blur timeout
  const dragHandleRef = useRef<HTMLDivElement>(null)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const settingsDropdownRef = useRef<HTMLDivElement>(null)
  const marginHoverRef = useRef<HTMLDivElement>(null)
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null)
  const hoverLeaveTimeoutRef = useRef<number | null>(null)
  const settingsHoverTimeoutRef = useRef<number | null>(null)
  const tooltipClearTimeoutRef = useRef<number | null>(null)
  const dragHoverUnlockTimerRef = useRef<number | null>(null)
  const prevHoverLockedRef = useRef(false)
  const bgFileInputRef = useRef<HTMLInputElement>(null)
  const dragRafRef = useRef<number | null>(null)
  const dragPendingRef = useRef<{ dx: number; dy: number } | null>(null)
  const widgetMenuOwnerRef = useRef(`copybox-${Math.random().toString(36).slice(2)}`)
  const hinweisPickerHoverOwnerRef = useRef(`hinweis-picker-${Math.random().toString(36).slice(2)}`)
  const suppressSelectionTimerRef = useRef<number | null>(null)
  const suppressDragHighlightTimerRef = useRef<number | null>(null)
  const initialSelectionSuppressUntilRef = useRef<number>(Date.now() + 450)
  const pendingSelectionGestureRef = useRef<{ rect: DOMRect; startY: number; selected: boolean } | null>(null)
  const pendingNodeSelectionPosRef = useRef<number | null>(null)
  const suppressNextClickRef = useRef(false)
  const lastGesturePointerYRef = useRef<number | null>(null)
  const isPointerDownRef = useRef(false)
  const allSelectionVisualLatchRef = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const hinweisIconPickerRef = useRef<HTMLDivElement>(null)
  const hinweisIconTriggerRef = useRef<HTMLButtonElement>(null)
  const hinweisEmojiGridRef = useRef<HTMLDivElement>(null)
  const hinweisEmojiScrollbarOverlayRef = useRef<HTMLDivElement>(null)
  const hinweisEmojiScrollbarThumbRef = useRef<HTMLDivElement>(null)
  const hinweisEmojiScrollbarRafRef = useRef<number | null>(null)
  const suppressDragTooltipRef = useRef(false)
  const lastTextSelectionRef = useRef<import('@tiptap/pm/state').Selection | null>(null)
  const debugInstanceIdRef = useRef(`copybox-${Math.random().toString(36).slice(2, 8)}`)
  const debugSeqRef = useRef(0)
  const hinweisContentHydratedRef = useRef(false)
  const skipNextMouseUpNodeSelectionRef = useRef(false)
  const isHinweisContentFocusedRef = useRef(false)

  const selectedHinweisRawValue = useMemo(() => {
    if (typeof attrs.hinweisIcon !== 'string') return DEFAULT_HINWEIS_EMOJI
    return attrs.hinweisIcon.trim()
  }, [attrs.hinweisIcon])

  const selectedHinweisIconId = useMemo(() => {
    if (selectedHinweisRawValue.startsWith(HINWEIS_ICON_PREFIX)) {
      const prefixedId = selectedHinweisRawValue.slice(HINWEIS_ICON_PREFIX.length)
      const found = HINWEIS_ICON_OPTIONS.find((option) => option.id === prefixedId)
      return found?.id ?? DEFAULT_HINWEIS_ICON_ID
    }
    const legacyFound = HINWEIS_ICON_OPTIONS.find((option) => option.id === selectedHinweisRawValue)
    return legacyFound?.id ?? null
  }, [selectedHinweisRawValue])

  const selectedHinweisEmoji = useMemo(() => {
    if (selectedHinweisIconId) return ''
    return selectedHinweisRawValue
  }, [selectedHinweisIconId, selectedHinweisRawValue])

  const hasSelectedHinweisValue = selectedHinweisRawValue.length > 0
  const hinweisTextValue = isHinweisNode ? node.textContent : attrs.text
  const isHinweisIconPinnedTop = Boolean(attrs.hinweisIconPinnedTop) || (isHinweisNode && hinweisTextValue.trim().length > 0)
  const hinweisBorderColor = isHinweisNode ? (attrs.borderColor || DEFAULT_HINWEIS_BORDER_COLOR) : 'rgba(0,0,0,0.08)'
  const widgetCornerRadius = isHinweisNode ? 7 : 8
  const trennstrichLineColor = attrs.borderColor || '#2C2F2E'
  const trennstrichLineWeight = attrs.lineWeight === 'thick' ? 'thick' : 'thin'
  const trennstrichLineStyle = attrs.lineStyle === 'dashed' ? 'dashed' : 'solid'
  const trennstrichLineThickness = trennstrichLineWeight === 'thick' ? 3 : 1

  const selectedHinweisIcon = useMemo(() => {
    if (!selectedHinweisIconId) return null
    const option = HINWEIS_ICON_OPTIONS.find((entry) => entry.id === selectedHinweisIconId)
    if (option) return option
    return HINWEIS_ICON_OPTIONS[0] ?? {
      id: DEFAULT_HINWEIS_ICON_ID,
      label: 'Light bulb',
      Icon: LucideIcons.Lightbulb as LucideIcon,
    }
  }, [selectedHinweisIconId])

  const hinweisCategoryEmojis = useMemo(() => {
    return EMOJI_CATEGORIES[hinweisEmojiCategory as keyof typeof EMOJI_CATEGORIES] ?? []
  }, [hinweisEmojiCategory])

  const showHinweisSkinToneControls = hinweisEmojiCategory === (EMOJI_CATEGORY_TABS[0]?.id ?? '')
  const recentHinweisEmojiSet = useMemo(() => new Set(recentHinweisEmojis), [recentHinweisEmojis])
  const maxEmojiVersion = useMemo(() => getMaxEmojiVersion(), [])
  const emojiSupported = useCallback((emoji: string): boolean => {
    return (EMOJI_VERSION_MAP[emoji] ?? 0) <= maxEmojiVersion
  }, [maxEmojiVersion])
  const filteredRecentHinweisEmojis = useMemo(() => recentHinweisEmojis.filter(emojiSupported), [recentHinweisEmojis, emojiSupported])
  const showRecentInHinweisSmileys = hinweisEmojiCategory === 'smileys' && filteredRecentHinweisEmojis.length > 0
  const hinweisCategoryEmojisWithoutRecent = (showRecentInHinweisSmileys
    ? hinweisCategoryEmojis.filter((emoji: string) => !recentHinweisEmojiSet.has(emoji))
    : hinweisCategoryEmojis).filter(emojiSupported)

  const updateHinweisEmojiGridFade = useCallback(() => {
    if (!hinweisEmojiGridRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = hinweisEmojiGridRef.current
    setIsHinweisEmojiGridAtBottom(scrollTop + clientHeight >= scrollHeight - 5)
  }, [])

  const updateHinweisEmojiScrollbar = useCallback(() => {
    const scroller = hinweisEmojiGridRef.current
    const overlay = hinweisEmojiScrollbarOverlayRef.current
    const thumb = hinweisEmojiScrollbarThumbRef.current
    if (!scroller || !overlay || !thumb) return

    const { scrollTop, scrollHeight, clientHeight } = scroller
    const hasOverflow = scrollHeight > clientHeight + 1

    if (!hasOverflow) {
      overlay.style.display = 'none'
      return
    }

    overlay.style.display = 'block'
    overlay.style.height = `${clientHeight}px`

    const thumbHeight = Math.max(18, (clientHeight * clientHeight) / scrollHeight)
    const maxThumbTop = Math.max(0, clientHeight - thumbHeight)
    const maxScrollTop = Math.max(1, scrollHeight - clientHeight)
    const thumbTop = (scrollTop / maxScrollTop) * maxThumbTop

    thumb.style.height = `${thumbHeight}px`
    thumb.style.transform = `translateY(${thumbTop}px)`
  }, [])

  const handleSelectHinweisEmoji = useCallback((emoji: string) => {
    const selectedEmoji = emojiSupportsSkinTone(emoji)
      ? applyEmojiSkinTone(emoji, hinweisEmojiSkinTone)
      : emoji
    updateAttributes({ hinweisIcon: selectedEmoji })
    setRecentHinweisEmojis((prev) => [selectedEmoji, ...prev.filter((entry) => entry !== selectedEmoji)].slice(0, 16))
    setHinweisIconTooltip(null)
    setShowHinweisIconPicker(false)
  }, [hinweisEmojiSkinTone, updateAttributes])

  const handleSelectHinweisIcon = useCallback((iconId: string) => {
    updateAttributes({ hinweisIcon: `${HINWEIS_ICON_PREFIX}${iconId}` })
    setHinweisIconTooltip(null)
    setShowHinweisIconPicker(false)
  }, [updateAttributes])

  const handleRemoveHinweisIcon = useCallback(() => {
    updateAttributes({ hinweisIcon: '' })
    setHinweisIconTooltip(null)
    setShowHinweisIconPicker(false)
  }, [updateAttributes])

  const debugSelection = useCallback((sel: import('@tiptap/pm/state').Selection | null | undefined) => {
    if (!sel) return null
    return {
      type: sel.constructor?.name ?? 'UnknownSelection',
      from: sel.from,
      to: sel.to,
      empty: sel.empty,
      anchor: sel.anchor,
      head: sel.head,
    }
  }, [])

  const summarizeDomNode = useCallback((node: Node | null) => {
    if (!node) return null
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = (node as Text).parentElement
      return {
        nodeType: 'text',
        parentTag: parent?.tagName ?? null,
        parentClass: parent?.className ?? null,
      }
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element
      return {
        nodeType: 'element',
        tag: el.tagName,
        className: el.className,
        id: el.id,
      }
    }
    return { nodeType: `node-${node.nodeType}` }
  }, [])

  const getDomSelectionSnapshot = useCallback(() => {
    const sel = window.getSelection?.()
    if (!sel) return null
    return {
      rangeCount: sel.rangeCount,
      isCollapsed: sel.isCollapsed,
      anchorOffset: sel.anchorOffset,
      focusOffset: sel.focusOffset,
      anchorNode: summarizeDomNode(sel.anchorNode),
      focusNode: summarizeDomNode(sel.focusNode),
      textPreview: (sel.toString() ?? '').slice(0, 120),
    }
  }, [summarizeDomNode])

  const getWidgetPosSafe = useCallback(() => {
    if (typeof getPos !== 'function') return null
    const pos = getPos()
    return typeof pos === 'number' ? pos : null
  }, [getPos])

  const summarizePmNode = useCallback((pmNode: any) => {
    if (!pmNode) return null
    return {
      type: pmNode.type?.name ?? null,
      nodeSize: pmNode.nodeSize ?? null,
      childCount: pmNode.childCount ?? 0,
      textPreview: typeof pmNode.textContent === 'string' ? pmNode.textContent.slice(0, 80) : null,
    }
  }, [])

  const getPmPositionContext = useCallback((rawPos: number | null | undefined) => {
    if (!editor || typeof rawPos !== 'number') return null
    const maxPos = editor.state.doc.content.size
    const clampedPos = Math.max(0, Math.min(rawPos, maxPos))
    try {
      const $pos = editor.state.doc.resolve(clampedPos)
      return {
        requestedPos: rawPos,
        clampedPos,
        depth: $pos.depth,
        parentOffset: $pos.parentOffset,
        parent: summarizePmNode($pos.parent),
        nodeBefore: summarizePmNode($pos.nodeBefore),
        nodeAfter: summarizePmNode($pos.nodeAfter),
        path: Array.from({ length: $pos.depth + 1 }, (_, depth) => {
          const nodeAtDepth = $pos.node(depth)
          return {
            depth,
            type: nodeAtDepth.type?.name ?? null,
            index: $pos.index(depth),
            start: depth === 0 ? 0 : $pos.start(depth),
            end: depth === 0 ? maxPos : $pos.end(depth),
          }
        }),
      }
    } catch (error) {
      return {
        requestedPos: rawPos,
        clampedPos,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }, [editor, summarizePmNode])

  const getHinweisWidgetContext = useCallback(() => {
    const widgetPos = getWidgetPosSafe()
    return {
      widgetPos,
      nodeType: node.type.name,
      nodeSize: node.nodeSize,
      contentSize: node.content.size,
      childCount: node.childCount,
      textPreview: node.textContent.slice(0, 120),
      attrs: {
        hinweisIcon: attrs.hinweisIcon ?? null,
        hinweisIconPinnedTop: attrs.hinweisIconPinnedTop ?? null,
        borderColor: attrs.borderColor ?? null,
      },
      positions: widgetPos == null
        ? null
        : {
            pos: getPmPositionContext(widgetPos),
            pos1: getPmPositionContext(widgetPos + 1),
            pos2: getPmPositionContext(widgetPos + 2),
            pos3: getPmPositionContext(widgetPos + 3),
            endMinus1: getPmPositionContext(widgetPos + node.nodeSize - 1),
          },
    }
  }, [attrs.borderColor, attrs.hinweisIcon, attrs.hinweisIconPinnedTop, getPmPositionContext, getWidgetPosSafe, node.childCount, node.content.size, node.nodeSize, node.textContent, node.type.name])

  const logCursorDebug = useCallback((event: string, extra?: Record<string, unknown>) => {
    void event
    void extra
    void debugSeqRef.current
    void debugInstanceIdRef.current
    void editor
    void getWidgetPosSafe
    void wrapperRef.current
    void debugSelection
    void lastTextSelectionRef.current
    void getDomSelectionSnapshot
  }, [debugSelection, editor, getDomSelectionSnapshot, getWidgetPosSafe])

  const logHinweisInteraction = useCallback((event: string, extra: Record<string, unknown> = {}) => {
    void event
    void extra
  }, [])

  const logHinweisSelectAllTrace = useCallback((event: string, extra: Record<string, unknown> = {}) => {
    void event
    void extra
  }, [getPos, isHinweisNode])

  const getHinweisTextSelectionRange = useCallback((widgetPos: number) => {
    if (!isHinweisNode) return null

    let firstTextPos: number | null = null
    let lastTextPos: number | null = null

    node.descendants((child, relativePos) => {
      if (!child.isTextblock) return true

      const blockPos = widgetPos + 1 + relativePos
      const textFrom = blockPos + 1
      const textTo = blockPos + child.nodeSize - 1

      if (firstTextPos === null) {
        firstTextPos = textFrom
      }
      lastTextPos = textTo
      return true
    })

    if (firstTextPos === null || lastTextPos === null) {
      const fallback = widgetPos + 2
      return { from: fallback, to: fallback }
    }

    return { from: firstTextPos, to: lastTextPos }
  }, [isHinweisNode, node])

  useEffect(() => {
    if (!showHinweisIconPicker) return
    const handlePointerDownOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('[data-hinweis-icon-picker]')) return
      if (target.closest('[data-hinweis-icon-trigger]')) return
      setShowHinweisIconPicker(false)
      setHinweisIconTooltip(null)
    }

    document.addEventListener('mousedown', handlePointerDownOutside, true)
    return () => document.removeEventListener('mousedown', handlePointerDownOutside, true)
  }, [showHinweisIconPicker])

  useEffect(() => {
    if (!isHinweisNode) return
    if (hinweisContentHydratedRef.current) return
    if (node.content.size > 0) return
    if (typeof getPos !== 'function') return

    const paragraphType = editor.state.schema.nodes.paragraph
    if (!paragraphType) return

    let cancelled = false
    hinweisContentHydratedRef.current = true

    const timer = window.setTimeout(() => {
      if (cancelled) return
      const pos = getPos()
      if (typeof pos !== 'number') return
      const tr = editor.state.tr.insert(pos + 1, paragraphType.create())
      editor.view.dispatch(tr)
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [editor, getPos, isHinweisNode, node.content.size])

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return
    if (!showHinweisIconPicker) return

    const owner = hinweisPickerHoverOwnerRef.current
    const currentOwner = document.documentElement.dataset.csWidgetHoverOwner || null
    if (!currentOwner || currentOwner === owner) {
      document.documentElement.dataset.csWidgetHoverLock = 'true'
      document.documentElement.dataset.csWidgetHoverOwner = owner
      window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
        detail: { locked: true, owner },
      }))
    }

    const applyHoverSuppress = () => {
      ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 180
    }
    applyHoverSuppress()
    const intervalId = window.setInterval(applyHoverSuppress, 90)

    return () => {
      window.clearInterval(intervalId)
      ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 220
      if (document.documentElement.dataset.csWidgetHoverOwner === owner) {
        delete document.documentElement.dataset.csWidgetHoverLock
        delete document.documentElement.dataset.csWidgetHoverOwner
        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
          detail: { locked: false, owner: null },
        }))
      }
    }
  }, [showHinweisIconPicker])

  useEffect(() => {
    if (showHinweisIconPicker) return
    setHinweisIconTooltip(null)
  }, [showHinweisIconPicker])

  useEffect(() => {
    if (!showHinweisIconPicker) return
    requestAnimationFrame(() => {
      updateHinweisEmojiGridFade()
    })
  }, [showHinweisIconPicker, hinweisPickerMode, hinweisEmojiCategory, updateHinweisEmojiGridFade])

  useEffect(() => {
    if (!showHinweisIconPicker) return

    const scroller = hinweisEmojiGridRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (hinweisEmojiScrollbarRafRef.current !== null) return
      hinweisEmojiScrollbarRafRef.current = window.requestAnimationFrame(() => {
        hinweisEmojiScrollbarRafRef.current = null
        updateHinweisEmojiScrollbar()
      })
    }

    const onScroll = () => scheduleUpdate()
    const onResize = () => scheduleUpdate()

    scroller.addEventListener('scroll', onScroll)
    window.addEventListener('resize', onResize)

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleUpdate()
      })
      resizeObserver.observe(scroller)
    }

    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      resizeObserver?.disconnect()
      if (hinweisEmojiScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(hinweisEmojiScrollbarRafRef.current)
        hinweisEmojiScrollbarRafRef.current = null
      }
    }
  }, [showHinweisIconPicker, hinweisPickerMode, hinweisEmojiCategory, updateHinweisEmojiScrollbar])

  // Track last text selection so we can restore it after menu actions
  // (clicking the menu changes selection to NodeSelection on the widget)
  useEffect(() => {
    if (!editor) return
    const handler = () => {
      const sel = editor.state.selection
      logCursorDebug('selectionUpdate', {
        selectionType: sel.constructor?.name ?? 'UnknownSelection',
      })
      if (sel instanceof TextSelection) {
        lastTextSelectionRef.current = sel
        logCursorDebug('remember-text-selection', {
          rememberedFrom: sel.from,
          rememberedTo: sel.to,
        })
      }
    }
    handler()
    editor.on('selectionUpdate', handler)
    return () => { editor.off('selectionUpdate', handler) }
  }, [editor, logCursorDebug])

  useEffect(() => {
    const onPointerDownCapture = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null
      if (!target) return
      if (!target.closest('[data-copybox-dropdown]')) return
      logCursorDebug('pointerdown-in-copybox-dropdown', {
        targetTag: target.tagName,
        targetText: (target.textContent ?? '').trim().slice(0, 80),
        targetTitle: target.getAttribute('title') ?? null,
      })
    }

    const onClickCapture = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null
      if (!target) return
      if (!target.closest('[data-copybox-dropdown]')) return
      logCursorDebug('click-in-copybox-dropdown', {
        targetTag: target.tagName,
        targetText: (target.textContent ?? '').trim().slice(0, 80),
        targetTitle: target.getAttribute('title') ?? null,
      })
    }

    document.addEventListener('pointerdown', onPointerDownCapture, true)
    document.addEventListener('click', onClickCapture, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDownCapture, true)
      document.removeEventListener('click', onClickCapture, true)
    }
  }, [logCursorDebug])

  useEffect(() => {
    const onSelectionChange = () => {
      logCursorDebug('document-selectionchange')
    }
    const onFocusIn = (ev: FocusEvent) => {
      const target = ev.target as HTMLElement | null
      logCursorDebug('document-focusin', {
        targetTag: target?.tagName ?? null,
        targetClass: target?.className ?? null,
        targetId: target?.id ?? null,
      })
    }
    const onFocusOut = (ev: FocusEvent) => {
      const target = ev.target as HTMLElement | null
      logCursorDebug('document-focusout', {
        targetTag: target?.tagName ?? null,
        targetClass: target?.className ?? null,
        targetId: target?.id ?? null,
      })
    }

    document.addEventListener('selectionchange', onSelectionChange)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('focusout', onFocusOut, true)
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('focusout', onFocusOut, true)
    }
  }, [logCursorDebug])

  useEffect(() => {
    const commentId = attrs.commentId
    if (!commentId) {
      setIsCommentHovering(false)
      setIsCommentActive(false)
      return
    }

    const normalizedId = String(commentId)
    const handleCommentHover = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isHovering: boolean }>).detail
      if (detail?.id === normalizedId) {
        setIsCommentHovering(Boolean(detail.isHovering))
      }
    }
    const handleCommentActive = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isActive: boolean }>).detail
      if (detail?.id === normalizedId) {
        const isActive = Boolean(detail.isActive)
        setIsCommentActive(isActive)
        if (isActive) {
          setIsDragHandleHovered(false)
          setShowSettings(false)
          setShowDesignSubmenu(false)
        }
      }
    }

    window.addEventListener('cs:comment-hover', handleCommentHover)
    window.addEventListener('cs:comment-active', handleCommentActive)
    return () => {
      window.removeEventListener('cs:comment-hover', handleCommentHover)
      window.removeEventListener('cs:comment-active', handleCommentActive)
    }
  }, [attrs.commentId])

  // Hover state calculations (Formelbox-style)
  const isAnyWidgetMenuOpen =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csWidgetMenuOpen === 'true'
  const isWidgetMenuLockedByOther =
    !!activeWidgetMenuOwner &&
    activeWidgetMenuOwner !== widgetMenuOwnerRef.current &&
    isAnyWidgetMenuOpen
  const isHoverTemporarilyLocked = isOtherBlockDragging || isGlobalDragHoverLocked || isWidgetMenuLockedByOther
  const isCommentDrivenHover = isCommentHovering || isCommentActive
  const isWidgetHoverSuppressed = typeof window !== 'undefined' && (window as any).__csSuppressWidgetHoverUntil > Date.now()
  const suppressBackgroundHoverEffects = showHinweisIconPicker
  const suppressFloatingUiFromSelectionDrag =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csPrimaryPointerDown === 'true' &&
    !showSettings &&
    !showDesignSubmenu &&
    !isEditing &&
    !showHinweisIconPicker
  const hoverState = !suppressFloatingUiFromSelectionDrag && !isWidgetHoverSuppressed && !suppressBackgroundHoverEffects && (isEditing || showSettings || showDesignSubmenu || isCommentDrivenHover || (!isHoverTemporarilyLocked && isHovering))
  const showFloatingControls = !suppressFloatingUiFromSelectionDrag && !isEditing && !isWidgetHoverSuppressed && (!isHoverTemporarilyLocked || showSettings || showDesignSubmenu)

  const lockDiagRef = useRef<string>('')
  const isMenuHoveredLive =
    typeof document !== 'undefined' &&
    !!document.querySelector('[data-copybox-dropdown]:hover')
  const isSettingsButtonHoveredLive = !!settingsButtonRef.current?.matches(':hover')
  const isDragHandleHoveredLive = !!dragHandleRef.current?.matches(':hover')
  const isFloatingControlHoverActive =
    showFloatingControls &&
    (showSettings || showDesignSubmenu || isDragHandleHovered || isMenuHoveredLive || isSettingsButtonHoveredLive || isDragHandleHoveredLive || isSettingsLeavePending)
  const dragHighlightActive =
    !isDragHighlightSuppressed &&
    !suppressBackgroundHoverEffects &&
    showFloatingControls &&
    hoverState &&
    isFloatingControlHoverActive
  const menuHeaderLabel = isTrennstrichNode ? 'Divider' : isHinweisNode ? 'Callout' : 'Copy box'

  // Clean up stale drag-handle hover when widget hover disappears
  // (handles race where drag handle unmounts before onMouseLeave fires)
  useEffect(() => {
    if (!hoverState && isDragHandleHovered) {
      setIsDragHandleHovered(false)
    }
  }, [hoverState, isDragHandleHovered])

  useEffect(() => {
    if (!isDragDiagnosticsEnabled()) return

    const key = [
      isOtherBlockDragging ? 'other:1' : 'other:0',
      isGlobalDragHoverLocked ? 'global:1' : 'global:0',
      isWidgetMenuLockedByOther ? 'menu:1' : 'menu:0',
      isHoverTemporarilyLocked ? 'locked:1' : 'locked:0',
      showFloatingControls ? 'floating:1' : 'floating:0',
    ].join('|')
    if (lockDiagRef.current === key) return
    lockDiagRef.current = key

    const draggingCount = document.querySelectorAll('[data-block-dragging], .is-dragging-block').length
    const lockFlag = document.documentElement.dataset.csDragHoverLock === 'true'
    const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
    logDragDiagnostic('copybox-lock-state', {
      key,
      draggingCount,
      lockFlag,
      unlockAt,
      now: Date.now(),
    })
  }, [
    isOtherBlockDragging,
    isGlobalDragHoverLocked,
    isWidgetMenuLockedByOther,
    isHoverTemporarilyLocked,
    showFloatingControls,
  ])

  const presetCss = useMemo(
    () => FORMELBOX_BG_PRESETS.find((preset) => preset.id === bgPresetId)?.css,
    [bgPresetId]
  )

  const presetAnimation = useMemo(
    () => FORMELBOX_BG_PRESETS.find((preset) => preset.id === bgPresetId)?.animation,
    [bgPresetId]
  )

  const effectiveBgColor = isHinweisNode && (!bgColor || bgColor.toUpperCase() === '#FFFAE6') ? '#FFFAE6' : bgColor
  const effectiveBgPresetId = isHinweisNode && effectiveBgColor === '#FFFAE6' ? '' : bgPresetId
  const effectivePresetCss = useMemo(
    () => FORMELBOX_BG_PRESETS.find((preset) => preset.id === effectiveBgPresetId)?.css,
    [effectiveBgPresetId]
  )
  const effectivePresetAnimation = useMemo(
    () => FORMELBOX_BG_PRESETS.find((preset) => preset.id === effectiveBgPresetId)?.animation,
    [effectiveBgPresetId]
  )

  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const isAllDocSelection = editor?.state.selection instanceof AllSelection
  if (!isAllDocSelection) {
    allSelectionVisualLatchRef.current = false
  } else if (selected) {
    allSelectionVisualLatchRef.current = true
  }
  const allSelectionVisualActive = isAllDocSelection && (selected || allSelectionVisualLatchRef.current)
  const effectiveSelectedForVisuals = selected || allSelectionVisualActive
  const isVisuallySelected = ((effectiveSelectedForVisuals && !isExternalMouseDragActive && !suppressSelectionHighlight) || selectionPreviewActive)
  const suppressInitialSelection = Date.now() < initialSelectionSuppressUntilRef.current
  const standardSelectionOutlineActive = isVisuallySelected && !isOtherBlockDragging && !isEditing && !suppressSelectionHighlight && !suppressSelectionFromMenu && !suppressInitialSelection
  const hinweisSelectionHighlightActive = isHinweisNode && isVisuallySelected && !isOtherBlockDragging && !isEditing && !suppressSelectionHighlight && !suppressSelectionFromMenu && !suppressInitialSelection
  const hinweisPersistentHighlightActive = isHinweisNode && (hinweisSelectionHighlightActive || dragHighlightActive)
  const copyboxOutlineActive = dragHighlightActive || standardSelectionOutlineActive

  const safeBgPosition = {
    x: Number.isFinite(Number(bgPosition?.x)) ? Number(bgPosition.x) : 50,
    y: Number.isFinite(Number(bgPosition?.y)) ? Number(bgPosition.y) : 50,
  }

  // setText updates both local state (for UI) and TipTap attrs (for persistence)
  const setText = (newText: string) => {
    setTextLocal(newText)
    if (isHinweisNode && !attrs.hinweisIconPinnedTop && newText.trim().length > 0) {
      updateAttributes({ text: newText, hinweisIconPinnedTop: true })
      return
    }
    updateAttributes({ text: newText })
  }

  // === FORMELBOX-STYLE MENU HANDLERS ===
  const isPointInRect = (x: number, y: number, rect?: DOMRect | null) => {
    if (!rect) return false
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
  }

  const syncHoverFromPointer = useCallback(() => {
    if (isHoverTemporarilyLocked) return
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
    const pos = lastMousePosRef.current
    if (!pos) return
    const widgetRect = widgetRef.current?.getBoundingClientRect() ?? null
    const wrapperRect = (widgetRef.current?.closest('.copybox-wrapper') as HTMLElement)?.getBoundingClientRect() ?? widgetRect
    const dragRect = dragHandleRef.current?.getBoundingClientRect() ?? null
    const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
    const hoveringWidget = isPointInRect(pos.x, pos.y, widgetRect)
    const hoveringIcons =
      isPointInRect(pos.x, pos.y, dragRect) || isPointInRect(pos.x, pos.y, settingsRect)
    const hoveredEl = document.elementFromPoint(pos.x, pos.y) as HTMLElement | null
    const hoveringDropdown = !!hoveredEl?.closest?.('[data-copybox-dropdown]')
    // Also check the wide left margin zone (same logic as mousemove handler)
    const hoveringMargin = wrapperRect
      ? pos.x >= 0 && pos.x < wrapperRect.left && pos.y >= wrapperRect.top && pos.y <= wrapperRect.bottom
      : false

    if (!hoveringIcons && !hoveringDropdown) {
      setIsDragHandleHovered(false)
    }

    if (!hoveringWidget && !hoveringIcons && !hoveringDropdown && !hoveringMargin) {
      setIsHovering(false)
      setIsDragHandleHovered(false)
    } else {
      setIsHovering(true)
    }
  }, [isHoverTemporarilyLocked])

  const cancelTooltipClear = useCallback(() => {
    if (tooltipClearTimeoutRef.current !== null) {
      clearTimeout(tooltipClearTimeoutRef.current)
      tooltipClearTimeoutRef.current = null
    }
  }, [])

  const scheduleTooltipClear = useCallback((delayMs = 70) => {
    cancelTooltipClear()
    tooltipClearTimeoutRef.current = window.setTimeout(() => {
      tooltipClearTimeoutRef.current = null
      setHoveredSymbolHint(null)
    }, delayMs)
  }, [cancelTooltipClear])

  useEffect(() => {
    const clearSuppress = () => {
      suppressDragTooltipRef.current = false
    }

    window.addEventListener('mouseup', clearSuppress, true)
    window.addEventListener('dragend', clearSuppress, true)
    window.addEventListener('drop', clearSuppress, true)

    return () => {
      window.removeEventListener('mouseup', clearSuppress, true)
      window.removeEventListener('dragend', clearSuppress, true)
      window.removeEventListener('drop', clearSuppress, true)
    }
  }, [])

  useEffect(() => {
    if (!hoverState || !showFloatingControls) {
      if (hoveredSymbolHint === 'Drag to move') {
        setHoveredSymbolHint(null)
      }
      return
    }
    const rafId = requestAnimationFrame(() => {
      const dragEl = dragHandleRef.current
      const dragIsHovered = !!dragEl?.matches(':hover')
      const settingsIsHovered = !!settingsButtonRef.current?.matches(':hover')
      if (suppressDragTooltipRef.current) {
        if (hoveredSymbolHint === 'Drag to move') {
          setHoveredSymbolHint(null)
        }
        return
      }
      if (dragIsHovered) {
        setIsDragHandleHovered(true)
        if (dragEl) {
          const rect = dragEl.getBoundingClientRect()
          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
        }
        setHoveredSymbolHint('Drag to move')
      } else if (!settingsIsHovered && hoveredSymbolHint === 'Drag to move') {
        setHoveredSymbolHint(null)
      }
    })
    return () => cancelAnimationFrame(rafId)
  }, [hoverState, showFloatingControls, hoveredSymbolHint])

  useEffect(() => {
    const readOwner = () => document.documentElement.dataset.csWidgetMenuOwner || null
    const syncOwner = () => {
      setActiveWidgetMenuOwner(readOwner())
    }

    const handleLockChange = () => {
      syncOwner()
      requestAnimationFrame(syncHoverFromPointer)
    }

    syncOwner()
    window.addEventListener('cs-widget-menu-lock-change', handleLockChange)
    window.addEventListener('dragend', handleLockChange, true)
    window.addEventListener('drop', handleLockChange, true)

    return () => {
      window.removeEventListener('cs-widget-menu-lock-change', handleLockChange)
      window.removeEventListener('dragend', handleLockChange, true)
      window.removeEventListener('drop', handleLockChange, true)
    }
  }, [syncHoverFromPointer])

  useEffect(() => {
    return () => {
      if (tooltipClearTimeoutRef.current !== null) {
        clearTimeout(tooltipClearTimeoutRef.current)
        tooltipClearTimeoutRef.current = null
      }
    }
  }, [])

  const isPointerStillWithinHoverZone = (x: number, y: number) => {
    const widgetRect = widgetRef.current?.getBoundingClientRect() ?? null
    const wrapperRect = (widgetRef.current?.closest('.copybox-wrapper') as HTMLElement)?.getBoundingClientRect() ?? widgetRect
    const dragRect = dragHandleRef.current?.getBoundingClientRect() ?? null
    const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
    const hoveredEl = document.elementFromPoint(x, y) as HTMLElement | null
    const hoveringDropdown = !!hoveredEl?.closest?.('[data-copybox-dropdown]')
    // Include the wide left margin zone
    const hoveringMargin = wrapperRect
      ? x >= 0 && x < wrapperRect.left && y >= wrapperRect.top && y <= wrapperRect.bottom
      : false
    return (
      isPointInRect(x, y, widgetRect) ||
      isPointInRect(x, y, dragRect) ||
      isPointInRect(x, y, settingsRect) ||
      hoveringDropdown ||
      hoveringMargin
    )
  }

  const handleSettingsEnter = () => {
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
    if (hoverLeaveTimeoutRef.current !== null) {
      clearTimeout(hoverLeaveTimeoutRef.current)
      hoverLeaveTimeoutRef.current = null
    }
    if (settingsHoverTimeoutRef.current !== null) {
      clearTimeout(settingsHoverTimeoutRef.current)
      settingsHoverTimeoutRef.current = null
    }
    setIsSettingsLeavePending(false)
    setIsHovering(true)
    setShowSettings(true)
  }

  const handleSettingsLeave = () => {
    if (settingsHoverTimeoutRef.current !== null) {
      clearTimeout(settingsHoverTimeoutRef.current)
    }
    setIsSettingsLeavePending(true)
    settingsHoverTimeoutRef.current = window.setTimeout(() => {
      settingsHoverTimeoutRef.current = null
      if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return

      const hasLiveDropdownHover = !!document.querySelector('[data-copybox-dropdown]:hover')
      const hasLiveSettingsHover = !!settingsButtonRef.current?.matches(':hover')
      if (hasLiveDropdownHover || hasLiveSettingsHover) {
        setIsSettingsLeavePending(false)
        setIsHovering(true)
        setShowSettings(true)
        return
      }

      const pos = lastMousePosRef.current
      if (pos) {
        const hoveredEl = document.elementFromPoint(pos.x, pos.y) as HTMLElement | null
        const isStillOnDropdown = !!hoveredEl?.closest?.('[data-copybox-dropdown]')
        const isStillOnSettingsButton = !!(settingsButtonRef.current && hoveredEl && settingsButtonRef.current.contains(hoveredEl))
        if (isStillOnDropdown || isStillOnSettingsButton) {
          setIsSettingsLeavePending(false)
          setIsHovering(true)
          setShowSettings(true)
          return
        }
      }

      setIsSettingsLeavePending(false)
      setShowSettings(false)
      setShowDesignSubmenu(false)
      setHoveredSymbolHint(null)
      requestAnimationFrame(syncHoverFromPointer)
    }, 100)
  }

  const suppressSelectionHighlightTemporarily = useCallback((durationMs = 260) => {
    if (typeof window === 'undefined') return
    ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + durationMs
    document.documentElement.dataset.suppressWidgetSelection = 'true'
    if (suppressSelectionTimerRef.current !== null) {
      window.clearTimeout(suppressSelectionTimerRef.current)
    }
    suppressSelectionTimerRef.current = window.setTimeout(() => {
      suppressSelectionTimerRef.current = null
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
      if (!Number.isFinite(suppressUntil) || Date.now() >= suppressUntil) {
        delete document.documentElement.dataset.suppressWidgetSelection
      }
    }, durationMs + 16)
  }, [])

  const clearNodeSelectionAfterMenuAction = useCallback(() => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    requestAnimationFrame(() => {
      try {
        editor.chain().focus().setTextSelection(pos + node.nodeSize).run()
      } catch {
        // ignore
      }
    })
  }, [editor, getPos, node.nodeSize])

  const closeDesignMenus = useCallback((options?: { clearSelection?: boolean }) => {
    suppressSelectionHighlightTemporarily(320)
    setIsDragHighlightSuppressed(true)
    setSuppressSelectionFromMenu(true)
    setIsSettingsLeavePending(false)
    setShowSettings(false)
    setShowDesignSubmenu(false)
    setHoveredSymbolHint(null)
    setIsDragHandleHovered(false)
    setIsHovering(false)
    lastMousePosRef.current = null
    if (suppressDragHighlightTimerRef.current !== null) {
      clearTimeout(suppressDragHighlightTimerRef.current)
    }
    suppressDragHighlightTimerRef.current = window.setTimeout(() => {
      suppressDragHighlightTimerRef.current = null
      setIsDragHighlightSuppressed(false)
    }, 240)
    if (options?.clearSelection) {
      clearNodeSelectionAfterMenuAction()
    }
  }, [clearNodeSelectionAfterMenuAction, suppressSelectionHighlightTemporarily])

  useEffect(() => {
    if (!isVisuallySelected) {
      setSuppressSelectionFromMenu(false)
      setIsDragHighlightSuppressed(false)
    }
  }, [isVisuallySelected])

  // === WIDGET ACTIONS (like FormelboxNode) ===
  const handleDeleteWidget = () => {
    logCursorDebug('handleDeleteWidget:start')
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const { state, view } = editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection

    const commentId = attrs.commentId
    if (commentId) {
      window.dispatchEvent(new CustomEvent('cs:comment-widget-delete', { detail: { id: String(commentId) } }))
    }

    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.deleteRange(pos, pos + node.nodeSize)
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
      if (previousSelection instanceof TextSelection) {
        mappedTextSelection = {
          anchor: tr.mapping.map(previousSelection.anchor),
          head: tr.mapping.map(previousSelection.head),
        }
      }
      logCursorDebug('handleDeleteWidget:mapped-selection-ok', {
        mappedTo: debugSelection((tr as any).selection),
      })
    } catch {
      const targetPos = Math.max(0, Math.min(pos, tr.doc.content.size))
      tr = tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1))
      mappedTextSelection = {
        anchor: tr.selection.anchor,
        head: tr.selection.head,
      }
      logCursorDebug('handleDeleteWidget:fallback-selection-near', {
        targetPos,
      })
    }
    view.dispatch(tr)
    logCursorDebug('handleDeleteWidget:dispatched')
    requestAnimationFrame(() => {
      if (!editor?.view) return
      editor.view.focus()
      if (mappedTextSelection) {
        const docSize = editor.view.state.doc.content.size
        const anchor = Math.max(0, Math.min(mappedTextSelection.anchor, docSize))
        const head = Math.max(0, Math.min(mappedTextSelection.head, docSize))
        const currentSel = editor.view.state.selection
        const sameSelection =
          currentSel instanceof TextSelection &&
          currentSel.anchor === anchor &&
          currentSel.head === head
        if (!sameSelection) {
          const fixTr = editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, anchor, head))
          editor.view.dispatch(fixTr)
          logCursorDebug('handleDeleteWidget:reapplied-text-selection', { anchor, head })
        }
      }
      logCursorDebug('handleDeleteWidget:after-raf')
    })
    setTimeout(() => logCursorDebug('handleDeleteWidget:after-80ms'), 80)
    setTimeout(() => logCursorDebug('handleDeleteWidget:after-300ms'), 300)
    setTimeout(() => logCursorDebug('handleDeleteWidget:after-900ms'), 900)
  }

  const handleDuplicateWidget = () => {
    logCursorDebug('handleDuplicateWidget:start')
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const { state, view } = editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection
    const insertPos = pos + node.nodeSize
    const nodeType = state.schema.nodes[node.type.name]
    if (!nodeType) return
    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.insert(
      insertPos,
      nodeType.create({ text: attrs.text ?? '', commentId: attrs.commentId ?? null, bgColor: attrs.bgColor, bgPresetId: attrs.bgPresetId, bgImage: attrs.bgImage, bgPositionX: attrs.bgPositionX, bgPositionY: attrs.bgPositionY, bgZoom: attrs.bgZoom, borderColor: attrs.borderColor, lineWeight: attrs.lineWeight, lineStyle: attrs.lineStyle, hinweisIcon: attrs.hinweisIcon, hinweisIconPinnedTop: attrs.hinweisIconPinnedTop }, node.content, node.marks)
    )
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
      if (previousSelection instanceof TextSelection) {
        mappedTextSelection = {
          anchor: tr.mapping.map(previousSelection.anchor),
          head: tr.mapping.map(previousSelection.head),
        }
      }
      logCursorDebug('handleDuplicateWidget:mapped-selection-ok', {
        mappedTo: debugSelection((tr as any).selection),
      })
    } catch {
      const targetPos = Math.max(0, Math.min(pos, tr.doc.content.size))
      tr = tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1))
      mappedTextSelection = {
        anchor: tr.selection.anchor,
        head: tr.selection.head,
      }
      logCursorDebug('handleDuplicateWidget:fallback-selection-near', {
        targetPos,
      })
    }
    view.dispatch(tr)
    logCursorDebug('handleDuplicateWidget:dispatched')
    requestAnimationFrame(() => {
      if (!editor?.view) return
      editor.view.focus()
      if (mappedTextSelection) {
        const docSize = editor.view.state.doc.content.size
        const anchor = Math.max(0, Math.min(mappedTextSelection.anchor, docSize))
        const head = Math.max(0, Math.min(mappedTextSelection.head, docSize))
        const currentSel = editor.view.state.selection
        const sameSelection =
          currentSel instanceof TextSelection &&
          currentSel.anchor === anchor &&
          currentSel.head === head
        if (!sameSelection) {
          const fixTr = editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, anchor, head))
          editor.view.dispatch(fixTr)
          logCursorDebug('handleDuplicateWidget:reapplied-text-selection', { anchor, head })
        }
      }
      logCursorDebug('handleDuplicateWidget:after-raf')
    })
    setTimeout(() => logCursorDebug('handleDuplicateWidget:after-80ms'), 80)
    setTimeout(() => logCursorDebug('handleDuplicateWidget:after-300ms'), 300)
    setTimeout(() => logCursorDebug('handleDuplicateWidget:after-900ms'), 900)
  }

  const handleCutWidget = async () => {
    logCursorDebug('handleCutWidget:start')
    await handleCopyWidget()
    logCursorDebug('handleCutWidget:after-copy')
    handleDeleteWidget()
  }

  const handleCommentWidget = () => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const commentId = attrs.commentId ?? `c-${Date.now()}-${Math.random().toString(16).slice(2)}`
    if (!attrs.commentId) {
      updateAttributes({ commentId })
    }
    window.dispatchEvent(
      new CustomEvent('cs:comment-widget', {
        detail: {
          id: commentId,
          from: pos,
          to: pos + node.nodeSize,
          label: isTrennstrichNode ? 'Divider' : isHinweisNode ? 'Callout' : 'Copy box',
        },
      })
    )
  }

  const showCopyToast = () => {
    if (widgetRef.current) {
      setIsCopyInProgress(true)
      const rect = widgetRef.current.getBoundingClientRect()
      setCopyToast({ x: rect.left + rect.width / 2, y: rect.top - 3 })
      setTimeout(() => {
        setCopyToast(null)
        setIsCopyInProgress(false)
      }, 2500)
    }
  }

  const handleCopyWidget = async () => {
    // Prevent spam clicking - only allow copy if no toast is currently showing
    if (isWidgetCopyInProgress) return
    const serializedContent = isHinweisNode ? node.content.toJSON() : undefined

    const widgetData = {
      type: node.type.name,
      attrs: {
        text: attrs.text,
        commentId: attrs.commentId ?? null,
        bgColor: attrs.bgColor,
        bgPresetId: attrs.bgPresetId,
        bgImage: attrs.bgImage,
        bgPositionX: attrs.bgPositionX,
        bgPositionY: attrs.bgPositionY,
        bgZoom: attrs.bgZoom,
        borderColor: attrs.borderColor ?? undefined,
        lineWeight: attrs.lineWeight ?? undefined,
        lineStyle: attrs.lineStyle ?? undefined,
        hinweisIcon: attrs.hinweisIcon ?? undefined,
        hinweisIconPinnedTop: attrs.hinweisIconPinnedTop ?? undefined,
      },
      content: serializedContent,
    }

    try {
      await navigator.clipboard.writeText(JSON.stringify(widgetData))
      setIsWidgetCopyInProgress(true)
      setTimeout(() => setIsWidgetCopyInProgress(false), 2500)
    } catch (err) {
    }
  }

  const handleCopy = async () => {
    if (!text.trim() || isCopyInProgress) return

    try {
      await navigator.clipboard.writeText(text)
      showCopyToast()
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      showCopyToast()
    }
  }

  // Cleanup blur timeout on unmount
  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
      }
      if (suppressSelectionTimerRef.current !== null) {
        clearTimeout(suppressSelectionTimerRef.current)
        suppressSelectionTimerRef.current = null
      }
      delete document.documentElement.dataset.suppressWidgetSelection
      // Reset toolbar state when CopyBox is deleted
      window.dispatchEvent(new CustomEvent('copybox-focus', { detail: { focused: false } }))
    }
  }, [])

  // Listen for auto-focus event from toolbar (no longer needed for initial focus, but kept for re-focus scenarios)
  useEffect(() => {
    const handleAutoFocus = (event: Event) => {
      if (isHinweisNode) return
      const detail = (event as CustomEvent<{ pos?: number }>).detail
      if (typeof detail?.pos === 'number') {
        if (typeof getPos !== 'function') return
        const currentPos = getPos()
        if (typeof currentPos !== 'number' || currentPos !== detail.pos) return
      }
      if (textareaRef.current) {
        textareaRef.current.focus()
        const textLength = textareaRef.current.value.length
        textareaRef.current.setSelectionRange(textLength, textLength)
      }
    }

    window.addEventListener('copybox-auto-focus', handleAutoFocus)
    return () => window.removeEventListener('copybox-auto-focus', handleAutoFocus)
  }, [getPos, isHinweisNode])

  useEffect(() => {
    const handleHinweisAutoFocus = (event: Event) => {
      if (!isHinweisNode || typeof getPos !== 'function') return
      const detail = (event as CustomEvent<{ pos?: number }>).detail
      const pos = getPos()
      if (typeof pos !== 'number') return
      if (typeof detail?.pos === 'number' && detail.pos !== pos) return
      const range = getHinweisTextSelectionRange(pos)
      if (!range) return

      requestAnimationFrame(() => {
        if (!editor?.view) return
        const focusPos = Math.min(editor.view.state.doc.content.size, range.to)
        editor.chain().focus().setTextSelection(focusPos).run()
        isHinweisContentFocusedRef.current = true
        if ((window as any).__csPendingHinweisAutoFocusPos === pos) {
          delete (window as any).__csPendingHinweisAutoFocusPos
        }
      })
    }

    window.addEventListener('hinweis-auto-focus', handleHinweisAutoFocus)
    return () => window.removeEventListener('hinweis-auto-focus', handleHinweisAutoFocus)
  }, [editor, getHinweisTextSelectionRange, getPos, isHinweisNode])

  useEffect(() => {
    if (!isHinweisNode || typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number' || (window as any).__csPendingHinweisAutoFocusPos !== pos) return
    const range = getHinweisTextSelectionRange(pos)
    if (!range) return

    const tryFocus = () => {
      if (!editor?.view) return false
      const focusPos = Math.min(editor.view.state.doc.content.size, range.to)
      editor.chain().focus().setTextSelection(focusPos).run()
      isHinweisContentFocusedRef.current = true
      delete (window as any).__csPendingHinweisAutoFocusPos
      return true
    }

    if (tryFocus()) return
    // Retry with increasing delays to handle React mount timing
    const t1 = window.setTimeout(() => { if (!tryFocus()) { /* noop – t2 will retry */ } }, 50)
    const t2 = window.setTimeout(() => { tryFocus() }, 120)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Listen for toolbar interactions to keep focus state
  useEffect(() => {
    const handleKeepFocus = () => {
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
        blurTimeoutRef.current = null
      }
    }

    window.addEventListener('copybox-keep-focus', handleKeepFocus)
    return () => window.removeEventListener('copybox-keep-focus', handleKeepFocus)
  }, [])

  // Track dragging state to keep hover visible during drag
  useEffect(() => {
    const wrapper = widgetRef.current?.closest('.copybox-wrapper')
    if (!wrapper) return

    const handleDragStart = () => {
      setIsDragging(true)
      setIsDragHighlightSuppressed(false)
      if (suppressDragHighlightTimerRef.current !== null) {
        clearTimeout(suppressDragHighlightTimerRef.current)
        suppressDragHighlightTimerRef.current = null
      }
      setIsHovering(true) // Ensure hover stays on
    }
    const handleDragEnd = () => {
      setIsDragging(false)
      setIsDragHandleHovered(false)
      setIsSettingsLeavePending(false)
      setShowSettings(false)
      setShowDesignSubmenu(false)
      setIsHovering(false)
      requestAnimationFrame(syncHoverFromPointer)
      // Suppress drag highlight briefly so hover re-detection doesn't flash it
      setIsDragHighlightSuppressed(true)
      if (suppressDragHighlightTimerRef.current !== null) {
        clearTimeout(suppressDragHighlightTimerRef.current)
      }
      suppressDragHighlightTimerRef.current = window.setTimeout(() => {
        suppressDragHighlightTimerRef.current = null
        setIsDragHighlightSuppressed(false)
      }, 400)
    }

    wrapper.addEventListener('dragstart', handleDragStart)
    window.addEventListener('dragend', handleDragEnd)

    return () => {
      wrapper.removeEventListener('dragstart', handleDragStart)
      window.removeEventListener('dragend', handleDragEnd)
      if (suppressDragHighlightTimerRef.current !== null) {
        clearTimeout(suppressDragHighlightTimerRef.current)
        suppressDragHighlightTimerRef.current = null
      }
      setIsDragHighlightSuppressed(false)
    }
  }, [syncHoverFromPointer])

  // Extend hover zone to left margin (so user can reach drag handle)
  // Also track mouse position for syncHoverFromPointer
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      lastMousePosRef.current = { x: e.clientX, y: e.clientY }
      const suppressed = (window as any).__csSuppressWidgetHoverUntil > Date.now()
      if (suppressed) {
        setIsHovering(false)
        return
      }
      if (isDragging || isHoverTemporarilyLocked) return // Don't change hover during drag/hover-lock

      const wrapper = widgetRef.current?.closest('.copybox-wrapper') as HTMLElement
      if (!wrapper) return

      const rect = wrapper.getBoundingClientRect()
      const mouseX = e.clientX
      const mouseY = e.clientY

      // Check a wide left margin zone (so hovering anywhere left of widget activates icons)
      const isInMarginZone = mouseX >= 0 && mouseX < rect.left &&
                             mouseY >= rect.top && mouseY <= rect.bottom

      // Check if mouse is inside the widget itself
      const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right &&
                             mouseY >= rect.top && mouseY <= rect.bottom

      const shouldHover = isInMarginZone || isInsideWidget
      setIsHovering(shouldHover)
    }

    document.addEventListener('mousemove', handleMouseMove)
    return () => document.removeEventListener('mousemove', handleMouseMove)
  }, [isDragging, isHoverTemporarilyLocked])

  // Detect other blocks being dragged (Formelbox pattern)
  const updateBlockDraggingState = useCallback(() => {
    const draggingEl = document.querySelector('[data-block-dragging], .is-dragging-block') as HTMLElement | null
    if (!draggingEl) {
      setIsOtherBlockDragging(false)
      return
    }
    const widgetEl = widgetRef.current?.closest('.copybox-wrapper')
    const isSelfDragging = Boolean(widgetEl && (draggingEl === widgetEl || draggingEl.contains(widgetEl as Node) || (widgetEl as Element).contains(draggingEl)))
    setIsOtherBlockDragging(!isSelfDragging)
  }, [])

  useEffect(() => {
    const handleDragStartGlobal = () => requestAnimationFrame(updateBlockDraggingState)
    const handleDragEndGlobal = () => requestAnimationFrame(updateBlockDraggingState)
    const handleBlockDragFinished = () => {
      setIsOtherBlockDragging(false)
      requestAnimationFrame(updateBlockDraggingState)
    }
    window.addEventListener('dragstart', handleDragStartGlobal, true)
    window.addEventListener('dragend', handleDragEndGlobal, true)
    window.addEventListener('drop', handleDragEndGlobal, true)
    window.addEventListener('cs-block-drag-finished', handleBlockDragFinished)
    return () => {
      window.removeEventListener('dragstart', handleDragStartGlobal, true)
      window.removeEventListener('dragend', handleDragEndGlobal, true)
      window.removeEventListener('drop', handleDragEndGlobal, true)
      window.removeEventListener('cs-block-drag-finished', handleBlockDragFinished)
    }
  }, [updateBlockDraggingState])

  useEffect(() => {
    if (!isOtherBlockDragging) return
    const hasDraggingMarkers = !!document.querySelector('[data-block-dragging], .is-dragging-block')
    if (!hasDraggingMarkers) {
      setIsOtherBlockDragging(false)
    }
  }, [isOtherBlockDragging, isGlobalDragHoverLocked])

  // Read global drag hover lock (event-based, matching Formelbox)
  useEffect(() => {
    const readDragHoverLock = () => {
      const lockFlag = document.documentElement.dataset.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
      return lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())
    }
    const syncLockState = () => setIsGlobalDragHoverLocked(readDragHoverLock())

    const scheduleUnlockSync = () => {
      if (dragHoverUnlockTimerRef.current != null) {
        window.clearTimeout(dragHoverUnlockTimerRef.current)
        dragHoverUnlockTimerRef.current = null
      }
      const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
      if (!Number.isFinite(unlockAt) || unlockAt <= Date.now()) return
      dragHoverUnlockTimerRef.current = window.setTimeout(() => {
        dragHoverUnlockTimerRef.current = null
        syncLockState()
      }, Math.max(0, unlockAt - Date.now()) + 12)
    }

    const handleLockChange = () => {
      syncLockState()
      scheduleUnlockSync()
    }

    handleLockChange()
    window.addEventListener('dragstart', handleLockChange, true)
    window.addEventListener('dragend', handleLockChange, true)
    window.addEventListener('drop', handleLockChange, true)
    window.addEventListener('cs-drag-hover-lock-change', handleLockChange)

    return () => {
      window.removeEventListener('dragstart', handleLockChange, true)
      window.removeEventListener('dragend', handleLockChange, true)
      window.removeEventListener('drop', handleLockChange, true)
      window.removeEventListener('cs-drag-hover-lock-change', handleLockChange)
      if (dragHoverUnlockTimerRef.current != null) {
        window.clearTimeout(dragHoverUnlockTimerRef.current)
        dragHoverUnlockTimerRef.current = null
      }
    }
  }, [])

  // Lock hover off while another block is dragging; re-evaluate on lock release
  useEffect(() => {
    if (isHoverTemporarilyLocked) {
      prevHoverLockedRef.current = true
      setIsHovering(false)
      setIsDragHandleHovered(false)
    } else if (prevHoverLockedRef.current) {
      prevHoverLockedRef.current = false
      // Lock just released — re-evaluate hover from last known mouse position
      requestAnimationFrame(() => {
        if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
        const pos = lastMousePosRef.current
        if (!pos) return
        const wrapper = widgetRef.current?.closest('.copybox-wrapper') as HTMLElement
        if (!wrapper) return
        const rect = wrapper.getBoundingClientRect()
        if (pos.x >= 0 && pos.x <= rect.right && pos.y >= rect.top && pos.y <= rect.bottom) {
          setIsHovering(true)
        }
      })
    }
  }, [isHoverTemporarilyLocked])

  // Close settings dropdown on outside click
  useEffect(() => {
    if (!showSettings && !showDesignSubmenu) return
    const handleOutsidePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('[data-copybox-dropdown]')) return
      if (settingsButtonRef.current?.contains(target)) return
      if (settingsDropdownRef.current?.contains(target)) return
      setShowSettings(false)
      setShowDesignSubmenu(false)
      setHoveredSymbolHint(null)
      setIsSettingsLeavePending(false)
      requestAnimationFrame(syncHoverFromPointer)
    }
    document.addEventListener('pointerdown', handleOutsidePointerDown, true)
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown, true)
  }, [showSettings, showDesignSubmenu, syncHoverFromPointer])

  // Set global widget-menu lock while settings/design dropdowns are open (Formelbox parity)
  useEffect(() => {
    const isWidgetMenuOpen = showSettings || showDesignSubmenu
    if (isWidgetMenuOpen) {
      document.documentElement.dataset.copyboxMenuOpen = 'true'
      document.documentElement.dataset.csWidgetMenuOpen = 'true'
      document.documentElement.dataset.csWidgetMenuOwner = widgetMenuOwnerRef.current
      window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
        detail: {
          locked: true,
          owner: widgetMenuOwnerRef.current,
        },
      }))
    } else {
      delete document.documentElement.dataset.copyboxMenuOpen
      if (document.documentElement.dataset.csWidgetMenuOwner === widgetMenuOwnerRef.current) {
        delete document.documentElement.dataset.csWidgetMenuOpen
        delete document.documentElement.dataset.csWidgetMenuOwner
        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
          detail: {
            locked: false,
            owner: null,
          },
        }))
      }
    }
    return () => {
      delete document.documentElement.dataset.copyboxMenuOpen
      if (document.documentElement.dataset.csWidgetMenuOwner === widgetMenuOwnerRef.current) {
        delete document.documentElement.dataset.csWidgetMenuOpen
        delete document.documentElement.dataset.csWidgetMenuOwner
        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
          detail: {
            locked: false,
            owner: null,
          },
        }))
      }
    }
  }, [showSettings, showDesignSubmenu])

  // Handle image upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const result = event.target?.result as string
      setDraftBgImage(result)
      setDraftBgPosition({ x: 50, y: 50 })
      setDraftBgZoom(120)
    }
    reader.readAsDataURL(file)
    e.target.value = '' // Reset input
  }

  // Stable callbacks for PreviewDropzone (prevent re-registration of dropzone listeners)
  const handleDropzoneImageDrop = useCallback((dataUrl: string) => {
    setDraftBgImage(dataUrl)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(120)
  }, [])

  const handleDropzoneImageDelete = useCallback(() => {
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
  }, [])

  const handleDropzoneClickUpload = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  // Close edit mode on escape key and click outside
  useEffect(() => {
    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditing) {
          setIsEditing(false)
          setIsHovering(false)
        }
      }
    }

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      // Close edit modal if clicked outside
      if (isEditing && innerBoxRef.current && !innerBoxRef.current.contains(target)) {
        setIsEditing(false)
        setIsHovering(false)
      }
    }

    document.addEventListener('keydown', handleEscapeKey)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleEscapeKey)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isEditing])

  // Apply draft to actual when closing edit mode (confirming)
  const handleCloseEdit = () => {
    // Apply all draft states to actual states
    setBgColor(draftBgColor)
    setBgPresetId(draftBgPresetId)
    setBgImage(draftBgImage)
    setBgPosition(draftBgPosition)
    setBgZoom(draftBgZoom)
    setIsEditing(false)
    setIsHovering(false)

    // Persist to TipTap node attributes
    updateAttributes({
      bgColor: draftBgColor,
      bgPresetId: draftBgPresetId,
      bgImage: draftBgImage,
      bgPositionX: draftBgPosition.x,
      bgPositionY: draftBgPosition.y,
      bgZoom: draftBgZoom,
    })
  }

  // Listen for emoji insertions from toolbar
  useEffect(() => {
    const handleEmojiInsert = (e: Event) => {
      const emoji = (e as CustomEvent).detail?.emoji
      // Use ref for stable focus check (state might be stale in closure)
      if (!emoji || !isFocusedRef.current || !textareaRef.current) return

      const textarea = textareaRef.current
      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      const newText = text.substring(0, start) + emoji + text.substring(end)
      setText(newText)

      // Restore cursor position after emoji
      requestAnimationFrame(() => {
        textarea.focus()
        textarea.selectionStart = textarea.selectionEnd = start + emoji.length
      })
    }

    window.addEventListener('copybox-insert-emoji', handleEmojiInsert)
    return () => window.removeEventListener('copybox-insert-emoji', handleEmojiInsert)
  }, [text])

  // Auto-resize textarea - only grow when content needs more space
  useEffect(() => {
    if (textareaRef.current) {
      // Reset to minimum to get accurate scrollHeight
      textareaRef.current.style.height = '18px'
      const scrollHeight = textareaRef.current.scrollHeight
      // Only expand if content actually needs more than one line
      if (scrollHeight > 18) {
        textareaRef.current.style.height = `${scrollHeight}px`
      }
    }
  }, [text])

  // Initial resize on mount - needed when component is recreated after DnD with existing text
  useEffect(() => {
    // Small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      if (textareaRef.current && text) {
        textareaRef.current.style.height = '18px'
        const scrollHeight = textareaRef.current.scrollHeight
        if (scrollHeight > 18) {
          textareaRef.current.style.height = `${scrollHeight}px`
        }
      }
    }, 0)
    return () => clearTimeout(timer)
  }, []) // Empty deps - only on mount

  // Robust Ctrl/Cmd+A handling while CopyBox textarea is focused.
  // Captures before editor-level handlers so select-all stays local to the widget.
  useEffect(() => {
    const handleWindowKeyDownCapture = (event: KeyboardEvent) => {
      const isSelectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a'
      if (!isSelectAll) return
      if (!isFocusedRef.current) return
      const textarea = textareaRef.current
      if (!textarea) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation?.()

      requestAnimationFrame(() => {
        textarea.focus()
        textarea.select()
      })
    }

    window.addEventListener('keydown', handleWindowKeyDownCapture, true)
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDownCapture, true)
    }
  }, [])

  useEffect(() => {
    const DRAG_SELECT_THRESHOLD_PX = 4
    const EDGE_TRIGGER_PX = 6
    const OPPOSITE_SIDE_RATIO = 0.35
    let externalDragStartY: number | null = null
    let externalDragStartedInsideThisWidget = false
    let externalDragStartedOnInteractive = false
    let isPointerOverWidgetDuringExternalDrag = false
    let shieldReleaseTimer: number | null = null
    let hideSelectionFlashTimer: number | null = null
    let keepHideSelectionUntilSelectionLeaves = false

    const releaseShield = () => {
      applyExternalDragTextShield(false)
      setIsExternalMouseDragActive(false)
    }

    const getSelectionIntersectionState = () => {
      const wrapper = wrapperRef.current
      if (!wrapper) return { intersectsWrapper: false, anchorInside: false, focusInside: false, textPreview: '' }
      const selection = window.getSelection?.()
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        return { intersectsWrapper: false, anchorInside: false, focusInside: false, textPreview: '' }
      }
      let intersectsWrapper = false
      try {
        intersectsWrapper = selection.getRangeAt(0).intersectsNode(wrapper)
      } catch {
        intersectsWrapper = false
      }
      const anchorInside = !!(selection.anchorNode && wrapper.contains(selection.anchorNode))
      const focusInside = !!(selection.focusNode && wrapper.contains(selection.focusNode))
      return {
        intersectsWrapper,
        anchorInside,
        focusInside,
        textPreview: (selection.toString() ?? '').slice(0, 120),
      }
    }

    const hideSelectionFlashAfterExternalDrag = () => {
      const wrapper = wrapperRef.current
      if (!wrapper) return
      const { intersectsWrapper, anchorInside, focusInside, textPreview } = getSelectionIntersectionState()
      if (!intersectsWrapper && !anchorInside && !focusInside) return

      wrapper.dataset.externalDragHideSelection = 'true'
      keepHideSelectionUntilSelectionLeaves = true
      if (hideSelectionFlashTimer !== null) {
        window.clearTimeout(hideSelectionFlashTimer)
      }
      hideSelectionFlashTimer = window.setTimeout(() => {
        hideSelectionFlashTimer = null
        const currentWrapper = wrapperRef.current
        if (!currentWrapper) return
        const next = getSelectionIntersectionState()
        if (!keepHideSelectionUntilSelectionLeaves || (!next.intersectsWrapper && !next.anchorInside && !next.focusInside)) {
          delete currentWrapper.dataset.externalDragHideSelection
          keepHideSelectionUntilSelectionLeaves = false
        }
      }, 180)
    }

    const clearHiddenSelectionMask = () => {
      keepHideSelectionUntilSelectionLeaves = false
      if (hideSelectionFlashTimer !== null) {
        window.clearTimeout(hideSelectionFlashTimer)
        hideSelectionFlashTimer = null
      }
      if (wrapperRef.current) {
        delete wrapperRef.current.dataset.externalDragHideSelection
      }
    }

    const applyExternalDragTextShield = (active: boolean) => {
      const wrapper = wrapperRef.current
      const main = wrapper?.querySelector('[data-copybox-main="true"]') as HTMLElement | null
      const textarea = textareaRef.current
      const widget = widgetRef.current
      // For Hinweis: the rich-content div is contentEditable and needs shielding too
      const hinweisRich = wrapper?.querySelector('.hinweis-rich-content') as HTMLElement | null

      // Primary shield: CSS attribute drives the rules in globals.css
      // (user-select:none on all descendants, ::selection transparent, pointer-events:none on textarea)
      if (wrapper) {
        if (active) {
          wrapper.dataset.externalDragShield = 'true'
        } else {
          delete wrapper.dataset.externalDragShield
        }
      }

      // Secondary: inline styles as extra safety layer
      const targets: Array<HTMLElement | null> = [wrapper, widget, main, textarea, hinweisRich]
      for (const element of targets) {
        if (!element) continue
        if (active) {
          element.style.setProperty('user-select', 'none', 'important')
          element.style.setProperty('-webkit-user-select', 'none', 'important')
        } else {
          element.style.removeProperty('user-select')
          element.style.removeProperty('-webkit-user-select')
        }
      }

      // Block pointer events on the whole widget surface during the external-drag
      // session so browser selection never enters the widget while mouse is down.
      const pointerTargets: Array<HTMLElement | null> = [wrapper, main, widget, textarea, hinweisRich]
      for (const element of pointerTargets) {
        if (!element) continue
        if (active) {
          element.style.setProperty('pointer-events', 'none', 'important')
        } else {
          element.style.removeProperty('pointer-events')
        }
      }
    }

    const isInteractiveTarget = (target: HTMLElement | null) => {
      if (!target) return false
      // NOTE: Do NOT include [contenteditable="true"] here — it matches the
      // ProseMirror editor div and would cause ALL editor clicks to be treated
      // as interactive, preventing external drag tracking from ever activating.
      return Boolean(
        target.closest(
          'textarea, input, select, button, [data-copybox-dropdown], [data-hinweis-icon-picker], .codebox-wrapper, [data-codebox], [data-codebox-main], .codebox-textarea, .formelbox-wrapper, .toc-wrapper, .countdown-wrapper, .filemanager-wrapper, .table-wrapper'
        )
      )
    }

    const getWidgetRect = () => {
      const wrapper = wrapperRef.current
      if (!wrapper) return null
      const copyBoxMain = wrapper.querySelector('[data-copybox-main="true"]') as HTMLElement | null
      const host = (copyBoxMain ?? wrapper) as HTMLElement
      return host.getBoundingClientRect()
    }

    const isBlockDragSessionActive = () => {
      if (typeof document === 'undefined') return false
      const lockFlag = document.documentElement?.dataset?.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement?.dataset?.csDragHoverUnlockAt ?? '0')
      if (lockFlag) return true
      if (Number.isFinite(unlockAt) && unlockAt > Date.now()) return true
      if (document.querySelector('[data-block-dragging], .is-dragging-block, [data-manual-drag-ghost="true"]')) return true
      return false
    }

    const clearGesture = (options?: { deferShieldRelease?: boolean }) => {
      pendingSelectionGestureRef.current = null
      pendingNodeSelectionPosRef.current = null
      lastGesturePointerYRef.current = null
      externalDragStartY = null
      externalDragStartedInsideThisWidget = false
      externalDragStartedOnInteractive = false
      isPointerDownRef.current = false
      isPointerOverWidgetDuringExternalDrag = false

      if (shieldReleaseTimer !== null) {
        window.clearTimeout(shieldReleaseTimer)
        shieldReleaseTimer = null
      }
      if (options?.deferShieldRelease) {
        if (shieldReleaseTimer !== null) window.clearTimeout(shieldReleaseTimer)
        shieldReleaseTimer = window.setTimeout(() => {
          shieldReleaseTimer = null
          releaseShield()
        }, 0)
      } else {
        releaseShield()
      }
      setSelectionPreviewActive(false)
    }

    const hasActiveTextSelection = () => {
      const selection = window.getSelection?.()
      if (!selection) return false
      if (selection.isCollapsed) return false
      return selection.toString().trim().length > 0
    }

    const getGestureState = (gesture: { rect: DOMRect; startY: number; selected: boolean }, clientY: number) => {
      const movedDistance = Math.abs(clientY - gesture.startY)
      const draggingUp = clientY < gesture.startY
      const draggingDown = clientY > gesture.startY
      const reachedViewportTop = clientY <= EDGE_TRIGGER_PX
      const reachedViewportBottom = clientY >= window.innerHeight - EDGE_TRIGGER_PX
      const reachedTopEdge = clientY <= gesture.rect.top + EDGE_TRIGGER_PX || (draggingUp && reachedViewportTop)
      const reachedBottomEdge = clientY >= gesture.rect.bottom - EDGE_TRIGGER_PX || (draggingDown && reachedViewportBottom)
      const oppositeTopZoneY = gesture.rect.top + gesture.rect.height * OPPOSITE_SIDE_RATIO
      const oppositeBottomZoneY = gesture.rect.bottom - gesture.rect.height * OPPOSITE_SIDE_RATIO
      const reachedOppositeTopZone = clientY <= oppositeTopZoneY
      const reachedOppositeBottomZone = clientY >= oppositeBottomZoneY
      const reachedDirectionalTarget = draggingUp
        ? (reachedTopEdge || reachedOppositeTopZone)
        : draggingDown
          ? (reachedBottomEdge || reachedOppositeBottomZone)
          : false

      return {
        movedDistance,
        reachedDirectionalTarget,
      }
    }

    const deactivatePreview = () => {
      pendingNodeSelectionPosRef.current = null
      if (pendingSelectionGestureRef.current) pendingSelectionGestureRef.current.selected = false
      setSelectionPreviewActive(false)
    }

    const maybeSelectFromGesture = (clientY: number) => {
      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      const gesture = pendingSelectionGestureRef.current
      if (!gesture) return
      const { movedDistance, reachedDirectionalTarget } = getGestureState(gesture, clientY)
      const shouldSelect = movedDistance >= DRAG_SELECT_THRESHOLD_PX && reachedDirectionalTarget
      if (!shouldSelect) {
        deactivatePreview()
        return
      }

      if (!editor || typeof getPos !== 'function') return
      const pos = getPos()
      if (typeof pos !== 'number') return

      gesture.selected = true
      pendingNodeSelectionPosRef.current = pos
      setSelectionPreviewActive(true)
    }

    const maybeSelectFromExternalDrag = (event: MouseEvent | PointerEvent) => {
      if (externalDragStartedOnInteractive) {
        deactivatePreview()
        return
      }
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? '0')
      if (suppressUntil > Date.now()) {
        deactivatePreview()
        return
      }

      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      if (externalDragStartY == null) return
      if (externalDragStartedInsideThisWidget) return
      if (!editor || typeof getPos !== 'function') return

      const rect = getWidgetRect()
      if (!rect) return

      const clientX = event.clientX
      const clientY = event.clientY
      const movedDistance = Math.abs(clientY - externalDragStartY)
      if (movedDistance < DRAG_SELECT_THRESHOLD_PX) {
        deactivatePreview()
        return
      }

      const withinHorizontalRange = clientX >= 0 && clientX <= rect.right
      if (!withinHorizontalRange) {
        deactivatePreview()
        return
      }

      const draggingUp = clientY < externalDragStartY
      const draggingDown = clientY > externalDragStartY
      const startedAboveWidget = externalDragStartY < rect.top
      const startedBelowWidget = externalDragStartY > rect.bottom
      if (startedAboveWidget && clientY < rect.top) {
        deactivatePreview()
        return
      }
      if (startedBelowWidget && clientY > rect.bottom) {
        deactivatePreview()
        return
      }

      const reachedViewportTop = clientY <= EDGE_TRIGGER_PX
      const reachedViewportBottom = clientY >= window.innerHeight - EDGE_TRIGGER_PX
      const reachedTopEdge = clientY <= rect.top + EDGE_TRIGGER_PX || (draggingUp && reachedViewportTop)
      const reachedBottomEdge = clientY >= rect.bottom - EDGE_TRIGGER_PX || (draggingDown && reachedViewportBottom)
      const oppositeTopZoneY = rect.top + rect.height * OPPOSITE_SIDE_RATIO
      const oppositeBottomZoneY = rect.bottom - rect.height * OPPOSITE_SIDE_RATIO
      const reachedOppositeTopZone = clientY <= oppositeTopZoneY
      const reachedOppositeBottomZone = clientY >= oppositeBottomZoneY
      const reachedDirectionalTarget = draggingUp
        ? (reachedTopEdge || reachedOppositeTopZone)
        : draggingDown
          ? (reachedBottomEdge || reachedOppositeBottomZone)
          : false

      if (!reachedDirectionalTarget) {
        deactivatePreview()
        return
      }

      const pos = getPos()
      if (typeof pos !== 'number') return

      pendingSelectionGestureRef.current = {
        rect,
        startY: externalDragStartY,
        selected: true,
      }
      pendingNodeSelectionPosRef.current = pos
      setSelectionPreviewActive(true)
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      lastGesturePointerYRef.current = e.clientY
      if ((e.buttons & 1) === 0) {
        clearGesture()
        return
      }
      if (!externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive) {
        const rect = getWidgetRect()
        const isOverWidget = !!rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom
        if (isOverWidget !== isPointerOverWidgetDuringExternalDrag) {
          isPointerOverWidgetDuringExternalDrag = isOverWidget
          // Shield stays ON for the entire external drag session (mousedown→mouseup).
          // Do NOT toggle it based on hover — see CODEBOX-EXTERNAL-DRAG-SELECTION-FIX.md:
          // "Shield nur bei Hover-Area aktivieren und sofort beim Leave deaktivieren"
          // causes race/timing leaks, especially on Hinweis with nested DOM.
        }
      }
      if (externalDragStartedInsideThisWidget) {
        maybeSelectFromGesture(e.clientY)
      } else {
        maybeSelectFromExternalDrag(e)
      }
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      lastGesturePointerYRef.current = e.clientY
      const isPrimaryPressed = (e.buttons & 1) !== 0
      if (!isPrimaryPressed) {
        clearGesture()
        return
      }
      if (!externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive) {
        const rect = getWidgetRect()
        const isOverWidget = !!rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom
        if (isOverWidget !== isPointerOverWidgetDuringExternalDrag) {
          isPointerOverWidgetDuringExternalDrag = isOverWidget
          // Shield stays ON for entire session — see handleMouseMove comment above.
        }
      }
      if (externalDragStartedInsideThisWidget) {
        maybeSelectFromGesture(e.clientY)
      } else {
        maybeSelectFromExternalDrag(e)
      }
    }

    const handleMouseUp = (event?: MouseEvent | PointerEvent) => {
      logHinweisInteraction('window:mouse-or-pointer-up:handler:start', {
        eventType: event?.type ?? null,
        skipNextMouseUpNodeSelection: skipNextMouseUpNodeSelectionRef.current,
        hasPendingGesture: !!pendingSelectionGestureRef.current,
        pendingNodeSelectionPos: pendingNodeSelectionPosRef.current,
        editorHasFocus: editor?.view?.hasFocus?.() ?? null,
        editorSelectionFrom: editor?.state?.selection?.from ?? null,
        editorSelectionTo: editor?.state?.selection?.to ?? null,
      })
      isPointerDownRef.current = false
      const gesture = pendingSelectionGestureRef.current
      const fallbackY = lastGesturePointerYRef.current
      const eventY = typeof event?.clientY === 'number' ? event.clientY : null
      const finalY = eventY ?? fallbackY
      const wasExternalDragSession = !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive

      if (skipNextMouseUpNodeSelectionRef.current) {
        logHinweisInteraction('window:mouse-or-pointer-up:handler:skip-node-selection', {})
        skipNextMouseUpNodeSelectionRef.current = false
        clearGesture()
        window.setTimeout(() => {
          suppressNextClickRef.current = false
        }, 0)
        return
      }

      if (gesture && typeof finalY === 'number') {
        maybeSelectFromGesture(finalY)
      }
      const pendingPos = pendingNodeSelectionPosRef.current
      if (typeof pendingPos === 'number') {
        const keepTextSelection = hasActiveTextSelection()
        logHinweisInteraction('window:mouse-or-pointer-up:handler:pending-pos', {
          pendingPos,
          keepTextSelection,
          editorHasFocus: editor?.view?.hasFocus?.() ?? null,
        })
        if (keepTextSelection) {
          setSelectionPreviewActive(true)
        } else if (editor) {
          logHinweisInteraction('window:mouse-or-pointer-up:handler:setNodeSelection', {
            pendingPos,
          })
          suppressNextClickRef.current = true
          setSelectionPreviewActive(false)
          editor.chain().focus().setNodeSelection(pendingPos).run()
        }
      }
      if (wasExternalDragSession) {
        hideSelectionFlashAfterExternalDrag()
      }
      clearGesture()
      logHinweisInteraction('window:mouse-or-pointer-up:handler:end', {
        editorHasFocus: editor?.view?.hasFocus?.() ?? null,
        editorSelectionFrom: editor?.state?.selection?.from ?? null,
        editorSelectionTo: editor?.state?.selection?.to ?? null,
      })
      window.setTimeout(() => {
        suppressNextClickRef.current = false
      }, 0)
    }

    const handleDragEnd = () => {
      handleMouseUp()
    }

    const handleMouseDownCapture = (e: MouseEvent) => {
      logHinweisInteraction('window:mousedown:capture:start', {
        button: e.button,
        detail: e.detail,
        targetTag: (e.target as HTMLElement | null)?.tagName ?? null,
        targetClass: (e.target as HTMLElement | null)?.className ?? null,
      })
      if (e.button !== 0) return
      if (isBlockDragSessionActive()) return

      const target = e.target as HTMLElement | null
      const onHinweisRichContent = Boolean(
        isHinweisNode &&
          target?.closest?.('.hinweis-rich-content') &&
          !target?.closest?.('[data-drag-handle]')
      )
      if (onHinweisRichContent) {
        logHinweisInteraction('window:mousedown:capture:hinweis-rich-bypass', {
          targetTag: target?.tagName ?? null,
          targetClass: target?.className ?? null,
        })
        clearGesture()
        return
      }
      const currentWrapper = wrapperRef.current
      const startedInsideThisWidget = !!(target && currentWrapper && currentWrapper.contains(target))

      externalDragStartedOnInteractive = isInteractiveTarget(target)
      if (externalDragStartedOnInteractive) {
        logHinweisInteraction('window:mousedown:capture:interactive-return', {
          targetTag: target?.tagName ?? null,
          targetClass: target?.className ?? null,
        })
        clearGesture()
        return
      }

      const startedInAnyCopyBox = !!target?.closest?.('.node-copyBox, .node-hinweis, .node-trennstrich, .copybox-wrapper')
      if (startedInAnyCopyBox && !startedInsideThisWidget) {
        logHinweisInteraction('window:mousedown:capture:other-widget-return', {
          startedInAnyCopyBox,
          startedInsideThisWidget,
        })
        clearGesture()
        return
      }

      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? '0')
      if (!startedInsideThisWidget && suppressUntil > Date.now()) {
        logHinweisInteraction('window:mousedown:capture:suppressed-return', {
          suppressUntil,
          startedInsideThisWidget,
        })
        clearGesture()
        return
      }

      isPointerDownRef.current = true
      clearHiddenSelectionMask()
      setSelectionPreviewActive(false)
      externalDragStartY = e.clientY
      externalDragStartedInsideThisWidget = startedInsideThisWidget
      logHinweisInteraction('window:mousedown:capture:set-state', {
        startedInsideThisWidget,
        externalDragStartedOnInteractive,
      })
      // Apply text shield immediately for external drags to prevent browser
      // text selection before React re-render (matching CodeBox pattern)
      if (!externalDragStartedInsideThisWidget) {
        applyExternalDragTextShield(true)
        setIsExternalMouseDragActive(true)
      }
    }

    // Prevent text selection from starting inside this widget during external drags
    // (matching CodeBox/FileManager pattern: selectstart is the browser's gate for selection)
    const handleSelectStartCapture = (event: Event) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      const currentWrapper = wrapperRef.current
      const isInsideThisWidget = !!(currentWrapper && currentWrapper.contains(target))
      if (!isInsideThisWidget) return

      // If an external drag is active (started outside, pointer is down)
      const isExternalDragActive = isPointerDownRef.current && !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive

      // Also check global suppression timestamp
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? '0')
      const isGlobalSuppressed = suppressUntil > Date.now()

      // Allow selectstart inside hinweis rich-content ONLY when NOT during
      // an external drag (user is editing inside the widget, not dragging from outside)
      const onHinweisRichContent = Boolean(
        isHinweisNode &&
          target?.closest?.('.hinweis-rich-content') &&
          !target?.closest?.('[data-drag-handle]')
      )
      if (onHinweisRichContent && !isExternalDragActive && !isGlobalSuppressed) {
        return
      }

      if (!isExternalDragActive && !isGlobalSuppressed) return

      // Allow selectstart inside the widget's own textarea/input (but NOT
      // during an external drag — external drags must block all selection)
      const isFormInput = !!target.closest?.('textarea, input')
      if (isFormInput && !isExternalDragActive) return

      // Block the selection start
      event.preventDefault()
      event.stopPropagation()
      ;(event as Event & { stopImmediatePropagation?: () => void }).stopImmediatePropagation?.()
    }

    window.addEventListener('mousemove', handleMouseMove, true)
    window.addEventListener('pointermove', handlePointerMove, true)
    window.addEventListener('mousedown', handleMouseDownCapture, true)
    window.addEventListener('mouseup', handleMouseUp, true)
    window.addEventListener('pointerup', handleMouseUp, true)
    window.addEventListener('dragend', handleDragEnd, true)
    window.addEventListener('dragstart', handleDragEnd, true)
    window.addEventListener('drop', handleDragEnd, true)
    document.addEventListener('selectstart', handleSelectStartCapture, true)
    const handleSelectionChangeAfterExternalDrag = () => {
      if (!keepHideSelectionUntilSelectionLeaves) return
      const wrapper = wrapperRef.current
      if (!wrapper) return
      const next = getSelectionIntersectionState()
      if (next.intersectsWrapper || next.anchorInside || next.focusInside) {
        wrapper.dataset.externalDragHideSelection = 'true'
        return
      }
      delete wrapper.dataset.externalDragHideSelection
      keepHideSelectionUntilSelectionLeaves = false
    }
    document.addEventListener('selectionchange', handleSelectionChangeAfterExternalDrag, true)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove, true)
      window.removeEventListener('pointermove', handlePointerMove, true)
      window.removeEventListener('mousedown', handleMouseDownCapture, true)
      window.removeEventListener('mouseup', handleMouseUp, true)
      window.removeEventListener('pointerup', handleMouseUp, true)
      window.removeEventListener('dragend', handleDragEnd, true)
      window.removeEventListener('dragstart', handleDragEnd, true)
      window.removeEventListener('drop', handleDragEnd, true)
      document.removeEventListener('selectstart', handleSelectStartCapture, true)
      document.removeEventListener('selectionchange', handleSelectionChangeAfterExternalDrag, true)
      if (shieldReleaseTimer !== null) {
        window.clearTimeout(shieldReleaseTimer)
        shieldReleaseTimer = null
      }
      clearHiddenSelectionMask()
      isPointerDownRef.current = false
    }
  }, [editor, getPos])

  useEffect(() => {
    if (!isHinweisNode) return

    const handleWindowKeyDownCapture = (event: KeyboardEvent) => {
      const isSelectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a'
      if (!isSelectAll) return
      if (typeof getPos !== 'function') return

      const target = event.target as HTMLElement | null
      const wrapper = wrapperRef.current
      const domSelection = window.getSelection?.() ?? null
      logHinweisSelectAllTrace('keydown-capture:start', {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        eventTarget: target,
      })

      const pos = getPos()
      if (typeof pos !== 'number') {
        logHinweisSelectAllTrace('keydown-capture:return:no-pos', {
          eventTarget: target,
        })
        return
      }

      const range = getHinweisTextSelectionRange(pos)
      if (!range) {
        logHinweisSelectAllTrace('keydown-capture:return:no-range', {
          pos,
          eventTarget: target,
        })
        return
      }
      const { from, to } = range
      if (to < from) {
        logHinweisSelectAllTrace('keydown-capture:return:invalid-range', {
          pos,
          from,
          to,
          eventTarget: target,
        })
        return
      }

      const selection = editor.state.selection
      const selectionInsideHinweis = selection.from >= from && selection.to <= to
      const domSelectionInsideHinweis = Boolean(
        wrapper &&
        domSelection &&
        ((domSelection.anchorNode && wrapper.contains(domSelection.anchorNode)) ||
          (domSelection.focusNode && wrapper.contains(domSelection.focusNode)))
      )
      logHinweisSelectAllTrace('keydown-capture:range-evaluated', {
        pos,
        from,
        to,
        editorSelection: {
          from: selection.from,
          to: selection.to,
          empty: selection.empty,
          type: selection.constructor?.name ?? null,
        },
        selectionInsideHinweis,
        domSelectionInsideHinweis,
        eventTarget: target,
      })
      if (!selectionInsideHinweis && !domSelectionInsideHinweis) {
        logHinweisSelectAllTrace('keydown-capture:return:outside-hinweis', {
          pos,
          from,
          to,
          selectionInsideHinweis,
          domSelectionInsideHinweis,
          eventTarget: target,
        })
        return
      }

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation?.()

      logHinweisSelectAllTrace('keydown-capture:intercept', {
        pos,
        from,
        to,
        selectionInsideHinweis,
        domSelectionInsideHinweis,
        eventTarget: target,
      })

      const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to))
      editor.view.dispatch(tr)
      editor.view.focus()

      logHinweisSelectAllTrace('keydown-capture:dispatched', {
        pos,
        from,
        to,
        nextSelection: {
          from: editor.view.state.selection.from,
          to: editor.view.state.selection.to,
          empty: editor.view.state.selection.empty,
          type: editor.view.state.selection.constructor?.name ?? null,
        },
        eventTarget: target,
      })
    }

    window.addEventListener('keydown', handleWindowKeyDownCapture, true)
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDownCapture, true)
    }
  }, [editor, getHinweisTextSelectionRange, getPos, isHinweisNode])

  useEffect(() => {
    if (!selected || !selectionPreviewActive) return
    if (isExternalMouseDragActive || isPointerDownRef.current) return
    setSelectionPreviewActive(false)
  }, [selected, selectionPreviewActive, isExternalMouseDragActive])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const clearPreviewWhenSelectionEnds = () => {
      if (selected) return
      if (isPointerDownRef.current) return
      const selection = window.getSelection?.()
      if (!selection || selection.isCollapsed || selection.toString().trim().length === 0) {
        setSelectionPreviewActive(false)
      }
    }

    document.addEventListener('selectionchange', clearPreviewWhenSelectionEnds)
    return () => {
      document.removeEventListener('selectionchange', clearPreviewWhenSelectionEnds)
    }
  }, [selected])

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      className={`copybox-wrapper${isVisuallySelected ? ' copybox-selected' : ''}`}
      contentEditable={isHinweisNode ? undefined : false}
      data-comment-anchor-id={attrs.commentId ?? undefined}
      data-selected={isVisuallySelected ? 'true' : undefined}
      style={{
        width: '100%',
        position: 'relative',
        overflow: 'visible',
        zIndex: showSettings || showDesignSubmenu || showHinweisIconPicker ? 10040 : 'auto',
      }}
      onClickCapture={(e: React.MouseEvent) => {
        if (!suppressNextClickRef.current) return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div
        ref={widgetRef}
        onMouseDown={(e) => {
          const target = e.target as HTMLElement
          if (isHinweisNode && (target.closest('.hinweis-rich-content') || target.closest('[data-hinweis-edit-surface="true"]'))) {
                skipNextMouseUpNodeSelectionRef.current = true
                pendingSelectionGestureRef.current = null
                pendingNodeSelectionPosRef.current = null
                logHinweisInteraction('widget:onMouseDown:hinweis-content-pass', {
                  targetTag: target.tagName,
                  targetClass: target.className,
                })
            return
          }
              logHinweisInteraction('widget:onMouseDown:block-pass', {
                targetTag: target.tagName,
                targetClass: target.className,
              })
          const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
          if (!isDragHandle) {
            if (e.button !== 0) return
            const host = e.currentTarget as HTMLElement
            const copyboxMain = host.querySelector('[data-copybox-main="true"]') as HTMLElement | null
            const rect = (copyboxMain ?? host).getBoundingClientRect()
            pendingSelectionGestureRef.current = { rect, startY: e.clientY, selected: false }
            lastGesturePointerYRef.current = e.clientY
          }
        }}
        onMouseEnter={(e) => {
          lastMousePosRef.current = { x: e.clientX, y: e.clientY }
          if (hoverLeaveTimeoutRef.current !== null) {
            clearTimeout(hoverLeaveTimeoutRef.current)
            hoverLeaveTimeoutRef.current = null
          }
          if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
          setSuppressSelectionFromMenu(false)
          setIsHovering(true)
        }}
        onMouseLeave={(e) => {
          if (isPointerStillWithinHoverZone(e.clientX, e.clientY)) return
          const next = e.relatedTarget
          if (next instanceof Node && marginHoverRef.current?.contains(next)) return
          if (showSettings || showDesignSubmenu) return
          if (hoverLeaveTimeoutRef.current !== null) clearTimeout(hoverLeaveTimeoutRef.current)
          hoverLeaveTimeoutRef.current = window.setTimeout(() => {
            hoverLeaveTimeoutRef.current = null
            if (showSettings || showDesignSubmenu) return
            setIsHovering(false)
            setShowSettings(false)
            setIsDragHandleHovered(false)
          }, 40)
        }}
        onDragStart={(e) => {
          // Only allow drag from the drag handle
          const target = e.target as HTMLElement
          const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
          if (!isDragHandle) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
        style={{
          width: '100%',
          position: 'relative',
          overflow: 'visible',
          ...(isExternalMouseDragActive ? {
            pointerEvents: 'none' as const,
            userSelect: 'none' as const,
            WebkitUserSelect: 'none' as const,
          } : {}),
        }}
      >
        {/* Hidden file input for Design submenu image upload */}
        <input
          ref={bgFileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const reader = new FileReader()
            reader.onload = (ev) => {
              const dataUrl = ev.target?.result as string
              updateAttributes({ bgImage: dataUrl, bgColor: '', bgPresetId: '', bgZoom: 100, bgPositionX: 50, bgPositionY: 50 })
              setBgImage(dataUrl)
              setBgColor('')
              setBgPresetId('')
              setBgZoom(100)
              setBgPosition({ x: 50, y: 50 })
              closeDesignMenus({ clearSelection: true })
              setIsHovering(false)
              lastMousePosRef.current = null
            }
            reader.readAsDataURL(file)
            e.target.value = ''
          }}
          style={{ display: 'none' }}
        />

        {/* Invisible hover zone in left margin (Formelbox pattern) */}
        {showFloatingControls && (
          <div
            ref={marginHoverRef}
            data-margin-hover="copybox"
            style={{
              position: 'absolute',
              top: 0,
              left: -1000,
              width: 1000 + LEFT_MARGIN_HOVER_RIGHT_SHIFT_PX,
              height: '100%',
              zIndex: 10,
              pointerEvents: 'none',
            }}
            onMouseDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            onMouseEnter={() => {
              if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
              if (hoverLeaveTimeoutRef.current !== null) {
                clearTimeout(hoverLeaveTimeoutRef.current)
                hoverLeaveTimeoutRef.current = null
              }
              const pos = lastMousePosRef.current
              if (!pos) {
                const rect = widgetRef.current?.getBoundingClientRect()
                if (rect) {
                  lastMousePosRef.current = { x: rect.left + 1, y: rect.top + 1 }
                }
              }
              setIsHovering(true)
            }}
            onMouseLeave={(e) => {
              if (isPointerStillWithinHoverZone(e.clientX, e.clientY)) return
              const next = e.relatedTarget
              const widgetEl = widgetRef.current
              const dragEl = dragHandleRef.current
              const settingsEl = settingsButtonRef.current
              if (
                (next instanceof Node && widgetEl?.contains(next)) ||
                (next instanceof Node && dragEl?.contains(next)) ||
                (next instanceof Node && settingsEl?.contains(next))
              ) return
              if (showSettings || showDesignSubmenu) return
              if (hoverLeaveTimeoutRef.current !== null) clearTimeout(hoverLeaveTimeoutRef.current)
              hoverLeaveTimeoutRef.current = window.setTimeout(() => {
                hoverLeaveTimeoutRef.current = null
                if (showSettings || showDesignSubmenu) return
                setIsHovering(false)
                setShowSettings(false)
                setIsDragHandleHovered(false)
              }, 40)
            }}
          />
        )}

        {/* Drag handle and settings menu - Formelbox style */}
        {showFloatingControls && (
          <>
            {/* Drag handle - left side */}
            {hoverState && (
              <div
                ref={dragHandleRef}
                data-drag-handle="true"
                draggable="true"
                contentEditable={false}
                aria-label="Move copy box"
                onPointerDown={(e) => {
                  const ts = Date.now()
                  dragProbeAttemptSeq += 1
                  dragProbeActiveAttempt = dragProbeAttemptSeq
                  dragProbeDragStartSeen = false
                  window.setTimeout(() => {
                    if (dragProbeActiveAttempt !== dragProbeAttemptSeq) return
                    if (dragProbeDragStartSeen) return
                  }, 350)
                  document.documentElement.dataset.csLastDragHandleAt = String(ts)
                  document.documentElement.dataset.csLastDragHandleWidget = 'copybox'
                  ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 700
                  e.stopPropagation()
                  ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                  window.dispatchEvent(new CustomEvent('cs-widget-drag-handle-intent', {
                    detail: { at: ts, widget: 'copybox' },
                  }))
                  suppressDragTooltipRef.current = true
                  cancelTooltipClear()
                  setHoveredSymbolHint(null)
                  setIsHovering(true)
                }}
                onMouseDown={(e) => {
                  ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 700
                  e.stopPropagation()
                  ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                  suppressDragTooltipRef.current = true
                  cancelTooltipClear()
                  setHoveredSymbolHint(null)
                  setIsHovering(true)
                }}
                onClick={(e) => {
                  ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 320
                  e.preventDefault()
                  e.stopPropagation()
                  ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                }}
                onDragStart={(e) => {
                  dragProbeDragStartSeen = true
                  const editorEl = document.querySelector('.tiptap-editor') as HTMLElement
                  const draggedBlock = (e.currentTarget as HTMLElement).closest(
                    '.node-hinweis, .node-trennstrich, .node-copyBox, .node-codeBox, .node-formulaBox, .node-countdown, .node-fileManager'
                  ) || (e.currentTarget as HTMLElement).closest('.copybox-wrapper')
                  if (editorEl) startBlockDrag(editorEl, draggedBlock)
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: -27,
                  width: 22,
                  height: 26,
                  background: (isDragHandleHovered || isDragHandleHoveredLive) ? '#f5f5f5' : 'transparent',
                  borderRadius: 8,
                  cursor: 'grab',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'none',
                  padding: 0,
                  zIndex: 15,
                } as React.CSSProperties}
                onMouseEnter={() => {
                  cancelTooltipClear()
                  if (hoverLeaveTimeoutRef.current !== null) {
                    clearTimeout(hoverLeaveTimeoutRef.current)
                    hoverLeaveTimeoutRef.current = null
                  }
                  setIsHovering(true)
                  setIsDragHandleHovered(true)
                  const rect = dragHandleRef.current?.getBoundingClientRect()
                  if (rect) {
                    setHoveredSymbolHint('Drag to move')
                    setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                  }
                }}
                onMouseLeave={(e) => {
                  const next = e.relatedTarget as Node | null
                  setIsDragHandleHovered(false)
                  if (next && settingsButtonRef.current?.contains(next)) return
                  scheduleTooltipClear()
                  if (!showSettings) {
                    requestAnimationFrame(syncHoverFromPointer)
                  }
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ pointerEvents: 'none' }}>
                  <circle cx="8" cy="4" r="2" fill="#999"/>
                  <circle cx="8" cy="12" r="2" fill="#999"/>
                  <circle cx="8" cy="20" r="2" fill="#999"/>
                  <circle cx="16" cy="4" r="2" fill="#999"/>
                  <circle cx="16" cy="12" r="2" fill="#999"/>
                  <circle cx="16" cy="20" r="2" fill="#999"/>
                </svg>
              </div>
            )}

            {/* Settings button - left of drag handle */}
            {hoverState && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: -49,
                  zIndex: showSettings || showDesignSubmenu ? 10034 : 15,
                }}
              >
                {/* Hover bridge to drag handle */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 22,
                    width: 4,
                    height: 26,
                    zIndex: 14,
                    pointerEvents: 'none',
                    background: 'transparent',
                  }}
                />
                <button
                  ref={settingsButtonRef}
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{
                    width: 22,
                    height: 26,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: showSettings ? '#f5f5f5' : 'transparent',
                    border: 'none',
                    borderRadius: 8,
                    cursor: 'pointer',
                    transition: 'none',
                    padding: 0,
                  }}
                  onMouseEnter={(e) => {
                    cancelTooltipClear()
                    const btnRect = e.currentTarget.getBoundingClientRect()
                    const dropdownWidth = 145
                    const fitsRight = btnRect.right - dropdownWidth > 0
                    setDropdownAlign(fitsRight ? 'right' : 'left')
                    setHoveredSymbolHint('Options')
                    setTooltipPos({ x: btnRect.left + btnRect.width / 2, y: btnRect.top })
                    handleSettingsEnter()
                  }}
                  onMouseLeave={(e) => {
                    const next = e.relatedTarget as Node | null
                    if (next && dragHandleRef.current?.contains(next)) {
                      cancelTooltipClear()
                      if (settingsHoverTimeoutRef.current !== null) {
                        clearTimeout(settingsHoverTimeoutRef.current)
                        settingsHoverTimeoutRef.current = null
                      }
                      setIsSettingsLeavePending(false)
                      setShowDesignSubmenu(false)
                      setShowSettings(false)
                      setIsHovering(true)
                      const dragRect = dragHandleRef.current?.getBoundingClientRect()
                      if (dragRect) {
                        setHoveredSymbolHint('Drag to move')
                        setTooltipPos({ x: dragRect.left + dragRect.width / 2, y: dragRect.top })
                      }
                      return
                    } else {
                      scheduleTooltipClear()
                    }
                    if (next && settingsDropdownRef.current?.contains(next)) return
                    handleSettingsLeave()
                    if (!showSettings && !showDesignSubmenu) {
                      requestAnimationFrame(syncHoverFromPointer)
                    }
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <line x1="5" y1="5" x2="19" y2="5" stroke="#999" strokeWidth="2" strokeLinecap="round" />
                    <line x1="5" y1="12" x2="19" y2="12" stroke="#999" strokeWidth="2" strokeLinecap="round" />
                    <line x1="5" y1="19" x2="19" y2="19" stroke="#999" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>

                {/* Settings dropdown */}
                {showSettings && (
                  <>
                    {/* Hover bridge between button and dropdown */}
                    <div
                      data-copybox-dropdown
                      style={{
                        position: 'absolute',
                        top: 22,
                        ...(dropdownAlign === 'right' ? { right: -22 } : { left: 0 }),
                        width: dropdownAlign === 'right' ? 126 : 86,
                        height: 6,
                        zIndex: 10030,
                      }}
                      onMouseEnter={() => handleSettingsEnter()}
                      onMouseLeave={(e) => {
                        const next = e.relatedTarget as Node | null
                        if (next && (settingsDropdownRef.current?.contains(next) || settingsButtonRef.current?.contains(next))) return
                        handleSettingsLeave()
                      }}
                    />
                    <div
                      data-copybox-dropdown
                      ref={settingsDropdownRef}
                      style={{
                        position: 'absolute',
                        top: 28,
                        ...(dropdownAlign === 'right' ? { right: -22 } : { left: 0 }),
                        background: '#fff',
                        border: '1px solid #e0e0e0',
                        borderRadius: 8,
                        padding: '6px 0',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        zIndex: 10031,
                        minWidth: 145,
                        opacity: 0,
                        transform: 'scale(0.96)',
                        animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onMouseEnter={() => handleSettingsEnter()}
                      onMouseLeave={(e) => {
                        const next = e.relatedTarget
                        if (next instanceof Element && next.closest('[data-copybox-dropdown]')) return
                        if (next instanceof Node && settingsButtonRef.current?.contains(next)) return
                        handleSettingsLeave()
                      }}
                    >
                      {/* Header */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#666',
                        padding: '2px 12px 3px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}>
                        <span style={{ display: 'flex' }}>
                          {isTrennstrichNode ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                              <line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                          ) : isHinweisNode ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                              <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.8" />
                              <path d="M8.5 8h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                              <path d="M12 8v8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="2" />
                              <path d="M7 9h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              <path d="M7 12h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                              <path d="M7 15h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            </svg>
                          )}
                        </span>
                        {menuHeaderLabel}
                      </div>
                      <div style={{ height: 1, background: '#f0f0f0', margin: '2px 10px 2px' }} />
                      <div style={{ padding: '0 6px 2px' }}>
                        {/* Kommentieren */}
                        <button
                          onMouseDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                          }}
                          onClick={() => {
                            handleCommentWidget()
                            closeDesignMenus({ clearSelection: true })
                            requestAnimationFrame(syncHoverFromPointer)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            width: '100%',
                            padding: '0px 6px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 12,
                            fontFamily: 'Satoshi, Inter Variable, system-ui',
                            color: '#000',
                            transition: 'background 0.1s ease',
                            borderRadius: 4,
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'; setShowDesignSubmenu(false) }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                        >
                          <span style={{ opacity: 0.7 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                          </span>
                          Comment
                        </button>

                        {/* Design - Submenu trigger */}
                        <div style={{ position: 'relative' }}>
                          <button
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                              setShowDesignSubmenu(true)
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = showDesignSubmenu ? 'rgba(0, 0, 0, 0.06)' : 'transparent'
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 9,
                              width: '100%',
                              padding: '0px 6px',
                              background: showDesignSubmenu ? 'rgba(0, 0, 0, 0.06)' : 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: 12,
                              fontFamily: 'Satoshi, Inter Variable, system-ui',
                              color: '#000',
                              transition: 'background 0.1s ease',
                              borderRadius: 4,
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                              <span style={{ opacity: 0.7 }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <circle cx="12" cy="12" r="9"/>
                                  <circle cx="12" cy="12" r="4" fill="currentColor" opacity="0.3"/>
                                </svg>
                              </span>
                              Design
                            </span>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="9 18 15 12 9 6"/>
                            </svg>
                          </button>

                          {/* Design Submenu */}
                          {showDesignSubmenu && (
                            <>
                              {/* Hover bridge to submenu */}
                              <div
                                data-copybox-dropdown
                                onMouseEnter={() => setShowDesignSubmenu(true)}
                                style={{
                                  position: 'absolute',
                                  top: -6,
                                  left: '100%',
                                  width: 9,
                                  height: 'calc(100% + 86px)',
                                  zIndex: 10032,
                                }}
                              />
                              <div
                                data-copybox-dropdown
                                style={{
                                  position: 'absolute',
                                  top: -6,
                                  left: 'calc(100% + 9px)',
                                  background: '#fff',
                                  border: '1px solid #e0e0e0',
                                  borderRadius: 8,
                                  padding: '5px 8px',
                                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                  zIndex: 10033,
                                  width: 250,
                                  opacity: 0,
                                  transform: 'scale(0.96)',
                                  animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                                }}
                                onMouseEnter={() => setShowDesignSubmenu(true)}
                                onMouseLeave={(e) => {
                                  const related = e.relatedTarget as HTMLElement | null
                                  const isMovingToDropdown = related?.closest?.('[data-copybox-dropdown]')
                                  const isMovingToWidget = related?.closest?.('[data-copybox-main]')
                                  if (!isMovingToDropdown && !isMovingToWidget) {
                                    setShowDesignSubmenu(false)
                                    setShowSettings(false)
                                    setHoveredSymbolHint(null)
                                    setIsHovering(false)
                                    requestAnimationFrame(syncHoverFromPointer)
                                  } else if (!isMovingToDropdown) {
                                    setShowDesignSubmenu(false)
                                    setShowSettings(false)
                                    setHoveredSymbolHint(null)
                                    requestAnimationFrame(syncHoverFromPointer)
                                  } else {
                                    setShowDesignSubmenu(false)
                                    setHoveredSymbolHint(null)
                                    requestAnimationFrame(syncHoverFromPointer)
                                  }
                                }}
                              >
                                {!isTrennstrichNode && (
                                  <>
                                    {/* Solid Colors */}
                                    <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Colors</div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4, marginBottom: 4 }}>
                                      {FORMELBOX_PASTEL_COLORS.map((color) => {
                                        const isSelected = bgColor === color && !bgPresetId
                                        return (
                                          <button
                                            key={color}
                                            onClick={() => {
                                              updateAttributes({ bgColor: color, bgPresetId: '', bgImage: '' })
                                              setBgColor(color)
                                              setBgPresetId('')
                                              setBgImage(null)
                                              closeDesignMenus()
                                            }}
                                            style={{
                                              width: 20,
                                              height: 20,
                                              background: color,
                                              border: isSelected ? '2px solid #2C2F2E' : '1px solid #e0e0e0',
                                              borderRadius: isSelected ? '2px' : '50%',
                                              cursor: 'pointer',
                                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                                            }}
                                            onMouseEnter={(e) => {
                                              e.currentTarget.style.borderRadius = '2px'
                                              const label = FORMELBOX_COLOR_LABELS[color]
                                              if (label) {
                                                setHoveredSymbolHint(label)
                                                const rect = e.currentTarget.getBoundingClientRect()
                                                setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (!isSelected) e.currentTarget.style.borderRadius = '50%'
                                              setHoveredSymbolHint(null)
                                            }}
                                          />
                                        )
                                      })}
                                    </div>

                                    {/* Presets */}
                                    <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Presets</div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4, marginBottom: 4 }}>
                                      {FORMELBOX_BG_PRESETS.map((preset) => {
                                        const isSelected = bgPresetId === preset.id && !bgImage
                                        const isAnimated = !!preset.animation
                                        return (
                                          <button
                                            key={preset.id}
                                            onClick={() => {
                                              updateAttributes({ bgPresetId: preset.id, bgColor: preset.css, bgImage: '' })
                                              setBgPresetId(preset.id)
                                              setBgColor(preset.css)
                                              setBgImage(null)
                                              closeDesignMenus()
                                            }}
                                            style={{
                                              width: 20,
                                              height: 20,
                                              background: preset.id === 'lava'
                                                ? 'radial-gradient(circle at 30% 30%, rgba(180, 140, 220, 0.7) 0%, transparent 50%), radial-gradient(circle at 70% 70%, rgba(140, 190, 240, 0.7) 0%, transparent 50%), #f5f6fa'
                                                : preset.id === 'breathe'
                                                  ? 'radial-gradient(circle at 50% 50%, rgba(160, 200, 240, 0.6) 0%, transparent 50%), radial-gradient(circle at 30% 70%, rgba(200, 170, 230, 0.5) 0%, transparent 40%), #f0f4f8'
                                                  : preset.css,
                                              backgroundSize: preset.id === 'shimmer' ? '200% 100%' : preset.id === 'drift' ? '400% 400%' : undefined,
                                              animation: preset.id === 'breathe' ? 'breathePulsePreview 3s ease-in-out infinite' : preset.id === 'drift' ? 'driftMovePreview 2s ease-in-out infinite' : preset.id === 'lava' ? undefined : preset.animation,
                                              border: isSelected ? '2px solid #2C2F2E' : '1px solid #e0e0e0',
                                              borderRadius: isSelected ? '2px' : '50%',
                                              cursor: 'pointer',
                                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                                              overflow: 'hidden',
                                              position: 'relative',
                                            }}
                                            onMouseEnter={(e) => {
                                              e.currentTarget.style.borderRadius = '2px'
                                              setHoveredSymbolHint(preset.label)
                                              const rect = e.currentTarget.getBoundingClientRect()
                                              setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                            }}
                                            onMouseLeave={(e) => {
                                              if (!isSelected) e.currentTarget.style.borderRadius = '50%'
                                              setHoveredSymbolHint(null)
                                            }}
                                          >
                                            {isAnimated && (
                                              <div style={{
                                                position: 'absolute',
                                                bottom: 1,
                                                right: 1,
                                                width: 8,
                                                height: 8,
                                                background: 'rgba(0,0,0,0.5)',
                                                borderRadius: '50%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                              }}>
                                                <svg width="4" height="4" viewBox="0 0 10 10" fill="white">
                                                  <polygon points="2,1 2,9 9,5" />
                                                </svg>
                                              </div>
                                            )}
                                          </button>
                                        )
                                      })}
                                    </div>

                                    {isHinweisNode && (
                                      <>
                                        <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Border</div>
                                        <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                                          {HINWEIS_BORDER_COLORS.map((color) => {
                                            const isSelected = (attrs.borderColor || DEFAULT_HINWEIS_BORDER_COLOR).toLowerCase() === color.toLowerCase()
                                            const label = HINWEIS_BORDER_TOOLTIP_LABELS[color.toLowerCase()] || color.toUpperCase()
                                            return (
                                              <button
                                                key={`hinweis-border-${color}`}
                                                onClick={() => {
                                                  updateAttributes({ borderColor: color })
                                                  closeDesignMenus()
                                                }}
                                                aria-label={`Hinweis Umrandung ${label}`}
                                                style={{
                                                  width: 20,
                                                  height: 20,
                                                  border: '1px solid #e0e0e0',
                                                  outline: isSelected ? '2px solid #2C2F2E' : 'none',
                                                  outlineOffset: -1,
                                                  background: color,
                                                  borderRadius: isSelected ? '2px' : '50%',
                                                  cursor: 'pointer',
                                                  transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                                                }}
                                                onMouseEnter={(e) => {
                                                  e.currentTarget.style.borderRadius = '2px'
                                                  setHoveredSymbolHint(label)
                                                  const rect = e.currentTarget.getBoundingClientRect()
                                                  setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                                }}
                                                onMouseLeave={(e) => {
                                                  if (!isSelected) e.currentTarget.style.borderRadius = '50%'
                                                  setHoveredSymbolHint(null)
                                                }}
                                              />
                                            )
                                          })}
                                        </div>
                                      </>
                                    )}
                                  </>
                                )}

                                {isTrennstrichNode && (
                                  <>
                                    <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Line color</div>
                                    <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                                      {HINWEIS_BORDER_COLORS.map((color) => {
                                        const isSelected = (attrs.borderColor || DEFAULT_HINWEIS_BORDER_COLOR).toLowerCase() === color.toLowerCase()
                                        const label = HINWEIS_BORDER_TOOLTIP_LABELS[color.toLowerCase()] || color.toUpperCase()
                                        return (
                                          <button
                                            key={`trennstrich-line-color-${color}`}
                                            onClick={() => {
                                              updateAttributes({ borderColor: color })
                                              closeDesignMenus()
                                            }}
                                            aria-label={`Trennstrich Farbe ${label}`}
                                            style={{
                                              width: 20,
                                              height: 20,
                                              border: '1px solid #e0e0e0',
                                              outline: isSelected ? '2px solid #2C2F2E' : 'none',
                                              outlineOffset: -1,
                                              background: color,
                                              borderRadius: isSelected ? '2px' : '50%',
                                              cursor: 'pointer',
                                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                                            }}
                                            onMouseEnter={(e) => {
                                              e.currentTarget.style.borderRadius = '2px'
                                              setHoveredSymbolHint(label)
                                              const rect = e.currentTarget.getBoundingClientRect()
                                              setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                            }}
                                            onMouseLeave={(e) => {
                                              if (!isSelected) e.currentTarget.style.borderRadius = '50%'
                                              setHoveredSymbolHint(null)
                                            }}
                                          />
                                        )
                                      })}
                                    </div>

                                    <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Line style</div>

                                    {/* Dicke – segmented control with line previews */}
                                    <div style={{ display: 'flex', gap: 0, marginBottom: 6, borderRadius: 8, background: '#f2f2f2', padding: 3 }}>
                                      {[
                                        { value: 'thin', label: 'Thin', thickness: 1 },
                                        { value: 'thick', label: 'Thick', thickness: 3 },
                                      ].map((option, i) => {
                                        const isSelected = trennstrichLineWeight === option.value
                                        return (
                                          <button
                                            key={`trennstrich-weight-${option.value}`}
                                            onClick={() => updateAttributes({ lineWeight: option.value })}
                                            style={{
                                              flex: 1,
                                              display: 'flex',
                                              flexDirection: 'column',
                                              alignItems: 'center',
                                              gap: 4,
                                              padding: '6px 8px 5px',
                                              borderRadius: 6,
                                              border: 'none',
                                              background: isSelected ? '#fff' : 'transparent',
                                              boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                              color: isSelected ? '#2C2F2E' : '#888',
                                              fontSize: 10,
                                              fontWeight: isSelected ? 500 : 400,
                                              cursor: 'pointer',
                                              transition: 'all 0.15s ease',
                                            }}
                                            onMouseEnter={(e) => {
                                              if (!isSelected) {
                                                e.currentTarget.style.color = '#2C2F2E'
                                                e.currentTarget.style.background = 'rgba(255,255,255,0.5)'
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (!isSelected) {
                                                e.currentTarget.style.color = '#888'
                                                e.currentTarget.style.background = 'transparent'
                                              }
                                            }}
                                          >
                                            <div style={{
                                              width: '100%',
                                              height: option.thickness,
                                              background: isSelected ? '#2C2F2E' : '#b7b7b7',
                                              borderRadius: option.thickness > 1 ? 1 : 0,
                                              transition: 'background 0.15s ease',
                                            }} />
                                            {option.label}
                                          </button>
                                        )
                                      })}
                                    </div>

                                    {/* Muster – segmented control with line previews */}
                                    <div style={{ display: 'flex', gap: 0, marginBottom: 2, borderRadius: 8, background: '#f2f2f2', padding: 3 }}>
                                      {[
                                        { value: 'solid', label: 'Normal', dashStyle: 'solid' as const },
                                        { value: 'dashed', label: 'Dashed', dashStyle: 'dashed' as const },
                                      ].map((option) => {
                                        const isSelected = trennstrichLineStyle === option.value
                                        return (
                                          <button
                                            key={`trennstrich-style-${option.value}`}
                                            onClick={() => updateAttributes({ lineStyle: option.value })}
                                            style={{
                                              flex: 1,
                                              display: 'flex',
                                              flexDirection: 'column',
                                              alignItems: 'center',
                                              gap: 4,
                                              padding: '6px 8px 5px',
                                              borderRadius: 6,
                                              border: 'none',
                                              background: isSelected ? '#fff' : 'transparent',
                                              boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                              color: isSelected ? '#2C2F2E' : '#888',
                                              fontSize: 10,
                                              fontWeight: isSelected ? 500 : 400,
                                              cursor: 'pointer',
                                              transition: 'all 0.15s ease',
                                            }}
                                            onMouseEnter={(e) => {
                                              if (!isSelected) {
                                                e.currentTarget.style.color = '#2C2F2E'
                                                e.currentTarget.style.background = 'rgba(255,255,255,0.5)'
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (!isSelected) {
                                                e.currentTarget.style.color = '#888'
                                                e.currentTarget.style.background = 'transparent'
                                              }
                                            }}
                                          >
                                            <div style={{
                                              width: '100%',
                                              height: 0,
                                              borderTop: `1.5px ${option.dashStyle} ${isSelected ? '#2C2F2E' : '#b7b7b7'}`,
                                              transition: 'border-color 0.15s ease',
                                            }} />
                                            {option.label}
                                          </button>
                                        )
                                      })}
                                    </div>
                                  </>
                                )}

                                {!isTrennstrichNode && (
                                <>
                                {/* Image Upload */}
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: 0, marginBottom: 3 }}>
                                  <span style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Image</span>
                                  {bgImage && <span style={{ fontSize: 8, fontWeight: 400, color: '#888', letterSpacing: '0.3px' }}>&nbsp;(Ziehen zum Positionieren)</span>}
                                </div>
                                {bgImage ? (
                                  <div style={{ position: 'relative' }}>
                                    <div
                                      data-image-preview
                                      style={{
                                        width: '100%',
                                        height: 36,
                                        borderRadius: 4,
                                        border: '1px solid #e0e0e0',
                                        backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`,
                                        backgroundSize: `${bgZoom}%`,
                                        backgroundPosition: `${safeBgPosition.x}% ${safeBgPosition.y}%`,
                                        backgroundRepeat: 'no-repeat',
                                        cursor: 'grab',
                                        position: 'relative',
                                        overflow: 'hidden',
                                      }}
                                      onMouseDown={(e) => {
                                        if ((e.target as HTMLElement).closest('button')) return
                                        setHoveredSymbolHint(null)
                                        e.preventDefault()
                                        e.stopPropagation()
                                        const previewEl = e.currentTarget as HTMLDivElement
                                        const startX = e.clientX
                                        const startY = e.clientY
                                        const startPosX = safeBgPosition.x
                                        const startPosY = safeBgPosition.y
                                        let hasMoved = false
                                        previewEl.style.cursor = 'grabbing'

                                        const handleMouseMove = (moveE: MouseEvent) => {
                                          const dx = moveE.clientX - startX
                                          const dy = moveE.clientY - startY
                                          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasMoved = true
                                          dragPendingRef.current = { dx, dy }
                                          if (dragRafRef.current === null) {
                                            dragRafRef.current = window.requestAnimationFrame(() => {
                                              dragRafRef.current = null
                                              const pending = dragPendingRef.current
                                              if (!pending) return
                                              const deltaX = pending.dx * -0.4
                                              const deltaY = pending.dy * -0.4
                                              const newX = Math.max(0, Math.min(100, startPosX + deltaX))
                                              const newY = Math.max(0, Math.min(100, startPosY + deltaY))
                                              previewEl.style.backgroundPosition = `${newX}% ${newY}%`
                                              updateAttributes({ bgPositionX: newX, bgPositionY: newY })
                                              setBgPosition({ x: newX, y: newY })
                                            })
                                          }
                                        }

                                        const handleMouseUp = () => {
                                          window.removeEventListener('mousemove', handleMouseMove)
                                          window.removeEventListener('mouseup', handleMouseUp)
                                          if (dragRafRef.current !== null) {
                                            cancelAnimationFrame(dragRafRef.current)
                                            dragRafRef.current = null
                                          }
                                          dragPendingRef.current = null
                                          previewEl.style.cursor = 'grab'
                                          if (!hasMoved) {
                                            bgFileInputRef.current?.click()
                                          }
                                        }

                                        window.addEventListener('mousemove', handleMouseMove)
                                        window.addEventListener('mouseup', handleMouseUp)
                                      }}
                                    >
                                      {/* Controls on image - top right */}
                                      <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 2, zIndex: 10 }}>
                                        <button
                                          onMouseDown={(e) => {
                                            e.stopPropagation()
                                            const newZoom = Math.max(50, bgZoom - 10)
                                            updateAttributes({ bgZoom: newZoom })
                                            setBgZoom(newZoom)
                                          }}
                                          style={{
                                            width: 18, height: 18,
                                            border: '1px solid rgba(0,0,0,0.3)',
                                            background: 'rgba(255,255,255,0.9)',
                                            borderRadius: 3, cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
                                          }}
                                          onMouseEnter={(e) => { e.currentTarget.style.background = '#fff' }}
                                          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.9)' }}
                                        >
                                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                            <circle cx="11" cy="11" r="8" stroke="#333" strokeWidth="2"/>
                                            <path d="M21 21l-4.35-4.35" stroke="#333" strokeWidth="2" strokeLinecap="round"/>
                                            <path d="M8 11h6" stroke="#333" strokeWidth="2" strokeLinecap="round"/>
                                          </svg>
                                        </button>
                                        <button
                                          onMouseDown={(e) => {
                                            e.stopPropagation()
                                            const newZoom = Math.min(200, bgZoom + 10)
                                            updateAttributes({ bgZoom: newZoom })
                                            setBgZoom(newZoom)
                                          }}
                                          style={{
                                            width: 18, height: 18,
                                            border: '1px solid rgba(0,0,0,0.3)',
                                            background: 'rgba(255,255,255,0.9)',
                                            borderRadius: 3, cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
                                          }}
                                          onMouseEnter={(e) => { e.currentTarget.style.background = '#fff' }}
                                          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.9)' }}
                                        >
                                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                            <circle cx="11" cy="11" r="8" stroke="#333" strokeWidth="2"/>
                                            <path d="M21 21l-4.35-4.35" stroke="#333" strokeWidth="2" strokeLinecap="round"/>
                                            <path d="M8 11h6M11 8v6" stroke="#333" strokeWidth="2" strokeLinecap="round"/>
                                          </svg>
                                        </button>
                                        <button
                                          onMouseDown={(e) => {
                                            e.stopPropagation()
                                            updateAttributes({ bgImage: null, bgColor: '', bgPresetId: 'default' })
                                            setBgImage(null)
                                            setBgColor(BG_PRESETS[0].css)
                                            setBgPresetId('default')
                                            setShowDesignSubmenu(false)
                                            setShowSettings(false)
                                            setHoveredSymbolHint(null)
                                            requestAnimationFrame(syncHoverFromPointer)
                                          }}
                                          style={{
                                            width: 18, height: 18,
                                            border: '1px solid rgba(0,0,0,0.3)',
                                            background: 'rgba(255,255,255,0.9)',
                                            borderRadius: 3, cursor: 'pointer',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
                                            transition: 'background 0.15s ease',
                                          }}
                                          onMouseEnter={(e) => { e.currentTarget.style.background = '#fca5a5' }}
                                          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.9)' }}
                                        >
                                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                            <path d="M18 6L6 18M6 6l12 12" stroke="#333" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                                          </svg>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    onClick={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      setHoveredSymbolHint(null)
                                      setShowDesignSubmenu(false)
                                      setShowSettings(false)
                                      requestAnimationFrame(syncHoverFromPointer)
                                      const input = bgFileInputRef.current
                                      if (!input) return
                                      input.value = ''
                                      input.click()
                                    }}
                                    title="Upload image"
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: 4,
                                      width: '100%',
                                      padding: '8px 6px',
                                      fontSize: 10,
                                      color: '#888',
                                      background: '#fafafa',
                                      border: '1px dashed #d0d0d0',
                                      borderRadius: 4,
                                      cursor: 'pointer',
                                      transition: 'border-color 0.15s ease, background 0.15s ease, color 0.15s ease',
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.borderColor = '#999'
                                      e.currentTarget.style.background = '#f5f5f5'
                                      e.currentTarget.style.color = '#666'
                                      setHoveredSymbolHint('Upload image')
                                      const rect = e.currentTarget.getBoundingClientRect()
                                      setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.borderColor = '#d0d0d0'
                                      e.currentTarget.style.background = '#fafafa'
                                      e.currentTarget.style.color = '#888'
                                      setHoveredSymbolHint(null)
                                    }}
                                  >
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <line x1="12" y1="5" x2="12" y2="19"/>
                                      <line x1="5" y1="12" x2="19" y2="12"/>
                                    </svg>
                                    Image
                                  </button>
                                )}
                                </>
                                )}
                              </div>
                            </>
                          )}
                        </div>

                        <div style={{ height: 1, background: '#f0f0f0', margin: '2px 0' }} />

                        {/* Duplizieren */}
                        <button
                          onClick={() => {
                            handleDuplicateWidget()
                            setShowSettings(false)
                            setShowDesignSubmenu(false)
                            setHoveredSymbolHint(null)
                            requestAnimationFrame(syncHoverFromPointer)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            width: '100%',
                            padding: '0px 6px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 12,
                            fontFamily: 'Satoshi, Inter Variable, system-ui',
                            color: '#000',
                            transition: 'background 0.1s ease',
                            borderRadius: 4,
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'; setShowDesignSubmenu(false) }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                        >
                          <span style={{ opacity: 0.7 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16V4a2 2 0 0 1 2-2h12"/></svg>
                          </span>
                          Duplicate
                        </button>

                        {/* Ausschneiden */}
                        <button
                          onClick={async () => {
                            setShowSettings(false)
                            setShowDesignSubmenu(false)
                            setIsHovering(false)
                            ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 2000
                            await handleCutWidget()
                            // Widget is now deleted — run resync
                            delete document.documentElement.dataset.csWidgetHoverLock
                            delete document.documentElement.dataset.csWidgetHoverOwner
                            delete document.documentElement.dataset.csWidgetMenuOpen
                            delete document.documentElement.dataset.csWidgetMenuOwner
                            window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', { detail: { locked: false, owner: null } }))
                            window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', { detail: { locked: false, owner: null } }))
                            ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 500
                            window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
                            const mx = (window as any)._lastMouseX
                            const my = (window as any)._lastMouseY
                            if (typeof mx === 'number' && typeof my === 'number') {
                              document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: mx, clientY: my }))
                            }
                            const dispatchResync = () => {
                              const rx = (window as any)._lastMouseX; const ry = (window as any)._lastMouseY
                              if (typeof rx === 'number' && typeof ry === 'number') {
                                window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
                                document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: rx, clientY: ry }))
                              }
                            }
                            setTimeout(dispatchResync, 520)
                            setTimeout(dispatchResync, 620)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            width: '100%',
                            padding: '0px 6px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 12,
                            fontFamily: 'Satoshi, Inter Variable, system-ui',
                            color: '#000',
                            transition: 'background 0.1s ease',
                            borderRadius: 4,
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'; setShowDesignSubmenu(false) }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                        >
                          <span style={{ opacity: 0.7 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
                          </span>
                          Cut
                        </button>

                        {/* Löschen */}
                        <button
                          onClick={async () => {
                            setShowSettings(false)
                            setShowDesignSubmenu(false)
                            setIsHovering(false)
                            ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 2000
                            handleDeleteWidget()
                            // Widget is now deleted — run resync
                            delete document.documentElement.dataset.csWidgetHoverLock
                            delete document.documentElement.dataset.csWidgetHoverOwner
                            delete document.documentElement.dataset.csWidgetMenuOpen
                            delete document.documentElement.dataset.csWidgetMenuOwner
                            window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', { detail: { locked: false, owner: null } }))
                            window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', { detail: { locked: false, owner: null } }))
                            ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 500
                            window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
                            const mx = (window as any)._lastMouseX
                            const my = (window as any)._lastMouseY
                            if (typeof mx === 'number' && typeof my === 'number') {
                              document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: mx, clientY: my }))
                            }
                            const dispatchResync = () => {
                              const rx = (window as any)._lastMouseX; const ry = (window as any)._lastMouseY
                              if (typeof rx === 'number' && typeof ry === 'number') {
                                window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
                                document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: rx, clientY: ry }))
                              }
                            }
                            setTimeout(dispatchResync, 520)
                            setTimeout(dispatchResync, 620)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            width: '100%',
                            padding: '0px 6px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 12,
                            fontFamily: 'Satoshi, Inter Variable, system-ui',
                            color: '#000',
                            transition: 'background 0.1s ease, color 0.1s ease',
                            borderRadius: 4,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = '#ef4444'
                            e.currentTarget.style.background = 'rgba(239,68,68,0.08)'
                            setShowDesignSubmenu(false)
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent'
                            e.currentTarget.style.color = '#000'
                          }}
                        >
                          <span style={{ opacity: 0.7 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                          </span>
                          Delete
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* Copy Toast - positioned above widget (for big copy button) */}
        {copyToast && typeof document !== 'undefined' &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                left: copyToast.x,
                top: copyToast.y,
                transform: 'translate(-50%, -100%) scale(0.92)',
                background: '#2C2F2E',
                color: '#fff',
                fontSize: 11,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: 400,
                padding: '8px 12px',
                borderRadius: 6,
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                zIndex: 100001,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                opacity: 0,
                animation: 'fadeScaleIcons 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              }}
            >
              Copied
            </div>,
            document.body
          )}

        <div
          style={{
            position: 'relative',
            width: '100%',
            minWidth: 60,
          }}
        >
          {hinweisPersistentHighlightActive && (
            <div
              style={{
                position: 'absolute',
                top: -1.5,
                left: -1.5,
                right: -1.5,
                bottom: -1.5,
                border: '2px solid #5c5e60',
                borderRadius: widgetCornerRadius + 1,
                pointerEvents: 'none',
                zIndex: 102,
                boxSizing: 'border-box',
              }}
            />
          )}

          {!isHinweisNode && (
            <div
              data-copybox-shared-outline="true"
              style={{
                position: 'absolute',
                top: -1.5,
                left: -1.5,
                right: -1.5,
                bottom: -1.5,
                border: '2px solid #5c5e60',
                boxSizing: 'border-box',
                borderRadius: widgetCornerRadius + 1,
                pointerEvents: 'none',
                zIndex: 2,
                opacity: copyboxOutlineActive ? 1 : 0,
                transition: 'none',
              }}
            />
          )}

          {/* Main Widget Container */}
          <div
            data-copybox-main
            draggable={false}
            onDragStart={(e) => {
              // Only allow drag from the drag handle, not from text selection
              const target = e.target as HTMLElement
              if (!target.closest('[data-drag-handle]')) {
                e.preventDefault()
                e.stopPropagation()
              }
            }}
            style={{
              position: 'relative',
              width: '100%',
              minWidth: 60,
              display: 'flex',
              backgroundImage: isTrennstrichNode
                ? undefined
                : bgImage
                ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`
                : (effectiveBgColor?.startsWith('linear-gradient') || effectiveBgColor?.startsWith('radial-gradient')
                  ? effectiveBgColor
                  : (effectivePresetCss?.startsWith('linear-gradient') || effectivePresetCss?.startsWith('radial-gradient') ? effectivePresetCss : undefined)),
              backgroundColor: isTrennstrichNode
                ? 'transparent'
                : effectiveBgColor && !effectiveBgColor.startsWith('linear-gradient') && !effectiveBgColor.startsWith('radial-gradient')
                ? effectiveBgColor
                : (effectivePresetCss && !effectivePresetCss.startsWith('linear-gradient') && !effectivePresetCss.startsWith('radial-gradient') ? effectivePresetCss : undefined),
              backgroundSize: bgImage
                ? `${bgZoom}%`
                : effectiveBgPresetId === 'shimmer'
                  ? '300% 100%'
                  : effectiveBgPresetId === 'drift'
                    ? '400% 400%'
                    : 'cover',
              backgroundPosition: bgImage ? `${bgPosition.x}% ${bgPosition.y}%` : 'center',
              backgroundRepeat: 'no-repeat',
              animation: !isTrennstrichNode && !bgImage && effectiveBgPresetId ? effectivePresetAnimation : undefined,
              border: isTrennstrichNode
                ? 'none'
                : isHinweisNode
                  ? `1.5px solid ${hinweisPersistentHighlightActive ? 'transparent' : hinweisBorderColor}`
                  : '1px solid rgba(0,0,0,0.08)',
              borderRadius: isTrennstrichNode ? 0 : widgetCornerRadius,
              overflow: hasHinweisIconUi && showHinweisIconPicker ? 'visible' : 'hidden',
              clipPath: isTrennstrichNode ? 'none' : hasHinweisIconUi && showHinweisIconPicker ? 'none' : `inset(0 round ${widgetCornerRadius}px)`,
              backgroundClip: 'padding-box',
              isolation: 'isolate',
              transition: 'none',
              boxSizing: 'border-box',
            }}
          >
          {hasHinweisIconUi && (
            <div
              style={{
                position: 'absolute',
                top: isHinweisIconPinnedTop ? 4 : '50%',
                left: 8,
                transform: isHinweisIconPinnedTop ? 'none' : 'translateY(-50%)',
                zIndex: 4,
                pointerEvents: 'auto',
              }}
            >
              <button
                ref={hinweisIconTriggerRef}
                type="button"
                data-hinweis-icon-trigger="true"
                onMouseDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  const shouldOpen = !showHinweisIconPicker
                  setShowHinweisIconPicker(shouldOpen)
                  if (shouldOpen) setHinweisPickerMode('emojis')
                }}
                style={{
                  width: 30,
                  height: 30,
                  border: 'none',
                  borderRadius: 6,
                  background: 'transparent',
                  color: '#2C2F2E',
                  fontSize: 24,
                  lineHeight: '24px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                  marginTop: 0,
                  marginLeft: 0,
                  cursor: 'pointer',
                  transition: 'filter 140ms cubic-bezier(0.4,0.2,0.2,1), opacity 140ms cubic-bezier(0.4,0.2,0.2,1)',
                  filter: 'none',
                  opacity: 0.98,
                  willChange: 'filter',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = hasSelectedHinweisValue ? '#2C2F2E' : '#2C2F2E'
                  e.currentTarget.style.filter = 'drop-shadow(0 6px 14px rgba(0,0,0,0.26))'
                  e.currentTarget.style.opacity = '1'
                  const rect = e.currentTarget.getBoundingClientRect()
                  setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: 'Change icon' })
                }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: 'Change icon' })
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.filter = 'none'
                  e.currentTarget.style.opacity = '0.98'
                  setHinweisIconTooltip(null)
                }}
              >
                {selectedHinweisIcon ? (
                  <selectedHinweisIcon.Icon size={20} strokeWidth={2} />
                ) : selectedHinweisEmoji ? (
                  <span style={{ fontSize: 24, lineHeight: '24px' }}>{selectedHinweisEmoji || DEFAULT_HINWEIS_EMOJI}</span>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M9 10h.01" />
                    <path d="M15 10h.01" />
                    <path d="M8 14c1.2 1.3 2.6 2 4 2s2.8-.7 4-2" />
                  </svg>
                )}
              </button>

              {showHinweisIconPicker && (
                <>
                  <div
                    style={{
                      position: 'fixed',
                      inset: 0,
                      zIndex: 100040,
                      background: 'transparent',
                    }}
                  />
                  <div
                    ref={hinweisIconPickerRef}
                    data-hinweis-icon-picker="true"
                    data-copybox-dropdown="true"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                    }}
                    style={{
                      position: 'absolute',
                      top: 34,
                      left: 0,
                      width: 360,
                      height: 334,
                      border: '1px solid #e0e0e0',
                      borderRadius: 8,
                      background: '#fff',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                      padding: 8,
                      boxSizing: 'border-box',
                      display: 'flex',
                      flexDirection: 'column',
                      opacity: 0,
                      transform: 'scale(0.96)',
                      animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                      zIndex: 100050,
                    }}
                  >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 34, marginBottom: 6, position: 'relative' }}>
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: -1.5,
                        height: 1,
                        background: '#e0e0e0',
                        transform: 'translateY(-0.5px)',
                      }}
                    />
                    <div style={{ position: 'relative', width: 194, zIndex: 1 }}>
                      <div
                        style={{
                          position: 'absolute',
                          bottom: -2.5,
                          left: 0,
                          width: 97,
                          height: 2.5,
                          borderRadius: 999,
                          background: '#2C2F2E',
                          transform: hinweisPickerMode === 'emojis' ? 'translateX(0)' : 'translateX(97px)',
                          transition: 'transform 180ms cubic-bezier(0.4,0.2,0.2,1)',
                        }}
                      />
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setHinweisPickerMode('emojis')}
                          style={{
                            width: 97,
                            height: 30,
                            border: 'none',
                            borderRadius: 6,
                            background: 'transparent',
                            color: hinweisPickerMode === 'emojis' ? '#2C2F2E' : '#666',
                            padding: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: 'Satoshi, Inter Variable, system-ui',
                            fontSize: 13,
                            fontWeight: 500,
                            cursor: 'pointer',
                            transition: 'color 0.15s ease',
                          }}
                        >
                          Emojis
                        </button>
                        <button
                          type="button"
                          onClick={() => setHinweisPickerMode('icons')}
                          style={{
                            width: 97,
                            height: 30,
                            border: 'none',
                            borderRadius: 6,
                            background: 'transparent',
                            color: hinweisPickerMode === 'icons' ? '#2C2F2E' : '#666',
                            padding: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: 'Satoshi, Inter Variable, system-ui',
                            fontSize: 13,
                            fontWeight: 500,
                            cursor: 'pointer',
                            transition: 'color 0.15s ease',
                          }}
                        >
                          Icons
                        </button>
                      </div>
                    </div>

                    {hasSelectedHinweisValue && (
                      <button
                        type="button"
                        onClick={handleRemoveHinweisIcon}
                        style={{
                          height: 26,
                          border: 'none',
                          borderRadius: 6,
                          background: 'transparent',
                          color: '#666',
                          padding: '0 10px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          fontFamily: 'Satoshi, Inter Variable, system-ui',
                          fontSize: 13,
                          fontWeight: 500,
                          lineHeight: 1,
                          cursor: 'pointer',
                          transform: 'translateY(-1px)',
                          transition: 'background 0.15s ease, color 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)'
                          e.currentTarget.style.color = '#ef4444'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'transparent'
                          e.currentTarget.style.color = '#666'
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: 'block', transform: 'translateY(-1px)', flexShrink: 0 }}>
                          <polyline points="3 6 5 6 21 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        Remove
                      </button>
                    )}
                  </div>

                  <div style={{ marginBottom: 8 }} />

                  <div style={{ position: 'relative', flex: 1, minHeight: 0, width: 'calc(100% + 8px)', marginRight: -8 }}>
                    {hinweisPickerMode === 'emojis' ? (
                      <div
                        className="title-picker-scroll-area title-icon-dropdown-scroll-area"
                        ref={hinweisEmojiGridRef}
                        onScroll={updateHinweisEmojiGridFade}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(8, 1fr)',
                          gap: 4,
                          height: '100%',
                          minHeight: 0,
                          overflowY: 'auto',
                          overflowX: 'hidden',
                          position: 'relative',
                          width: 'calc(100% + 4px)',
                          marginRight: -4,
                          paddingRight: 4,
                          paddingTop: 2,
                          paddingBottom: 6,
                          scrollbarWidth: 'none',
                          msOverflowStyle: 'none',
                        }}
                      >
                        {showHinweisSkinToneControls && (
                          <>
                            <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600, color: '#444', padding: '0 4px', marginBottom: 3 }}>
                              Skin tone
                            </div>
                            {EMOJI_SKIN_TONE_OPTIONS.map((tone) => (
                              <button
                                key={`hinweis-tone-grid-${tone.value}`}
                                type="button"
                                onClick={() => setHinweisEmojiSkinTone(tone.value)}
                                aria-label={tone.label}
                                style={{
                                  width: 36,
                                  height: 36,
                                  border: 'none',
                                  borderRadius: 6,
                                  background: hinweisEmojiSkinTone === tone.value ? '#f2f2f2' : 'transparent',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  fontSize: 22,
                                  transition: 'background 0.15s ease',
                                }}
                                onMouseEnter={(e) => {
                                  const rect = e.currentTarget.getBoundingClientRect()
                                  setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: tone.label })
                                  if (hinweisEmojiSkinTone !== tone.value) e.currentTarget.style.background = '#f2f2f2'
                                }}
                                onMouseLeave={(e) => {
                                  setHinweisIconTooltip(null)
                                  e.currentTarget.style.background = hinweisEmojiSkinTone === tone.value ? '#f2f2f2' : 'transparent'
                                }}
                              >
                                {tone.preview}
                              </button>
                            ))}
                          </>
                        )}

                        {showRecentInHinweisSmileys && (
                          <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600, color: '#444', padding: '0 4px', marginBottom: 3 }}>
                            Recent
                          </div>
                        )}

                        {showRecentInHinweisSmileys && filteredRecentHinweisEmojis.map((emoji: string, i: number) => (
                          <button
                            key={`hinweis-recent-${emoji}-${i}`}
                            type="button"
                            onClick={() => handleSelectHinweisEmoji(emoji)}
                            aria-label={getEmojiDisplayName(emoji)}
                            style={{
                              width: 36,
                              height: 36,
                              border: 'none',
                              borderRadius: 6,
                              background: 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              fontSize: 22,
                              transition: 'background 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect()
                              setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: getEmojiDisplayName(emoji) })
                              e.currentTarget.style.background = '#f2f2f2'
                            }}
                            onMouseLeave={(e) => {
                              setHinweisIconTooltip(null)
                              e.currentTarget.style.background = 'transparent'
                            }}
                          >
                            {emoji}
                          </button>
                        ))}

                        {showRecentInHinweisSmileys && (
                          <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600, color: '#444', padding: '2px 4px 0', marginTop: 2, marginBottom: 3 }}>
                            People
                          </div>
                        )}

                        {hinweisCategoryEmojisWithoutRecent.map((emoji: string, i: number) => {
                          const displayEmoji = emojiSupportsSkinTone(emoji)
                            ? applyEmojiSkinTone(emoji, hinweisEmojiSkinTone)
                            : emoji
                          return (
                            <button
                              key={`${hinweisEmojiCategory}-${emoji}-${i}`}
                              type="button"
                              onClick={() => handleSelectHinweisEmoji(emoji)}
                              aria-label={getEmojiDisplayName(displayEmoji)}
                              style={{
                                width: 36,
                                height: 36,
                                border: 'none',
                                borderRadius: 6,
                                background: 'transparent',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                fontSize: 22,
                                transition: 'background 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect()
                                setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: getEmojiDisplayName(displayEmoji) })
                                e.currentTarget.style.background = '#f2f2f2'
                              }}
                              onMouseLeave={(e) => {
                                setHinweisIconTooltip(null)
                                e.currentTarget.style.background = 'transparent'
                              }}
                            >
                              {displayEmoji}
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <div
                        className="title-picker-scroll-area title-icon-dropdown-scroll-area"
                        ref={hinweisEmojiGridRef}
                        onScroll={updateHinweisEmojiGridFade}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(8, 1fr)',
                          gap: 4,
                          height: '100%',
                          minHeight: 0,
                          overflowY: 'auto',
                          overflowX: 'hidden',
                          position: 'relative',
                          width: 'calc(100% + 4px)',
                          marginRight: -4,
                          paddingRight: 4,
                          paddingTop: 2,
                          paddingBottom: 6,
                          scrollbarWidth: 'none',
                          msOverflowStyle: 'none',
                        }}
                      >
                        {HINWEIS_ICON_OPTIONS.map((option) => (
                          <button
                            key={`hinweis-icon-${option.id}`}
                            type="button"
                            onClick={() => handleSelectHinweisIcon(option.id)}
                            aria-label={option.label}
                            style={{
                              width: 36,
                              height: 36,
                              border: 'none',
                              borderRadius: 6,
                              background: selectedHinweisIconId === option.id ? '#f2f2f2' : 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              transition: 'background 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect()
                              setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: option.label })
                              e.currentTarget.style.background = '#f2f2f2'
                            }}
                            onMouseLeave={(e) => {
                              setHinweisIconTooltip(null)
                              e.currentTarget.style.background = selectedHinweisIconId === option.id ? '#f2f2f2' : 'transparent'
                            }}
                          >
                            <option.Icon size={22} strokeWidth={2} color="#2C2F2E" />
                          </button>
                        ))}
                      </div>
                    )}

                    <div
                      style={{
                        position: 'sticky',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        height: 24,
                        marginTop: -24,
                        background: 'linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,1) 100%)',
                        pointerEvents: 'none',
                        borderRadius: '0 0 6px 6px',
                        opacity: isHinweisEmojiGridAtBottom ? 0 : 1,
                        transition: 'opacity 0.15s ease',
                      }}
                    />
                    <div
                      ref={hinweisEmojiScrollbarOverlayRef}
                      style={{
                        position: 'absolute',
                        top: 0,
                        right: 1,
                        width: 3,
                        height: 0,
                        overflow: 'hidden',
                        pointerEvents: 'none',
                        zIndex: 13,
                        display: 'none',
                      }}
                    >
                      <div
                        ref={hinweisEmojiScrollbarThumbRef}
                        style={{
                          position: 'absolute',
                          top: 0,
                          right: 0,
                          width: 3,
                          height: 0,
                          borderRadius: 2,
                          background: 'rgba(0, 0, 0, 0.15)',
                          transform: 'translateY(0px)',
                          willChange: 'transform,height',
                        }}
                      />
                    </div>
                  </div>

                  {hinweisPickerMode === 'emojis' && (
                    <div style={{ height: 42, borderTop: '1px solid #e0e0e0', paddingTop: 8, marginTop: 4, boxSizing: 'border-box' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4 }}>
                        {EMOJI_CATEGORY_TABS.map((cat: { id: string; icon: string; title: string }) => (
                          <button
                            key={`hinweis-cat-${cat.id}`}
                            type="button"
                            onClick={() => setHinweisEmojiCategory(cat.id)}
                            aria-label={cat.title}
                            style={{
                              width: '100%',
                              height: 30,
                              padding: 0,
                              border: 'none',
                              borderRadius: 6,
                              background: hinweisEmojiCategory === cat.id ? '#f2f2f2' : 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 0,
                              cursor: 'pointer',
                              fontSize: 16,
                              transition: 'background 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect()
                              setHinweisIconTooltip({ x: rect.left + rect.width / 2, y: rect.top, text: cat.title })
                              if (hinweisEmojiCategory !== cat.id) e.currentTarget.style.background = '#f2f2f2'
                            }}
                            onMouseLeave={(e) => {
                              setHinweisIconTooltip(null)
                              e.currentTarget.style.background = hinweisEmojiCategory === cat.id ? '#f2f2f2' : 'transparent'
                            }}
                          >
                            {cat.icon}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Hover darkening overlay */}
          {!suppressBackgroundHoverEffects && hoverState && !copyboxOutlineActive && (
            <div
              data-copybox-hover-darkening="true"
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.06)',
                borderRadius: widgetCornerRadius,
                pointerEvents: 'none',
                transition: 'opacity 0.15s ease',
                zIndex: 1,
              }}
            />
          )}

          {/* Animated Backgrounds */}
          {bgPresetId === 'lava' && !bgImage && <LavaLampBg />}
          {bgPresetId === 'breathe' && !bgImage && <FloatingOrbsBg />}

          {/* Textarea Area */}
          <div
            data-hinweis-edit-surface={isHinweisNode ? 'true' : undefined}
            style={{ flex: 1, padding: isTrennstrichNode ? '14px 0' : hasHinweisIconUi ? '10px 10px 10px 44px' : '10px', display: 'flex', alignItems: 'center', position: 'relative', zIndex: 2, cursor: isHinweisNode ? 'text' : 'auto' }}
            onMouseDown={(e) => {
              if (isHinweisNode) {
                const target = e.target as HTMLElement
                logHinweisInteraction('hinweis-edit-surface:onMouseDown:start', {
                  targetTag: target.tagName,
                  targetClass: target.className,
                  targetText: (target.textContent ?? '').slice(0, 80),
                })
                if (target.closest('.hinweis-rich-content')) return
                if (hasHinweisIconUi && (target.closest('[data-hinweis-icon-trigger]') || target.closest('[data-hinweis-icon-picker]'))) return
                if (typeof getPos !== 'function') return
                const pos = getPos()
                if (typeof pos !== 'number') return

                e.preventDefault()
                e.stopPropagation()

                skipNextMouseUpNodeSelectionRef.current = true
                pendingSelectionGestureRef.current = null
                pendingNodeSelectionPosRef.current = null

                logHinweisInteraction('hinweis-edit-surface:onMouseDown:queue-focus', {
                  pos,
                })

                requestAnimationFrame(() => {
                  if (!editor?.view) return
                  try {
                    const paragraphType = editor.view.state.schema.nodes.paragraph
                    if (!paragraphType) return

                    let tr = editor.view.state.tr
                    let anchor = Math.min(editor.view.state.doc.content.size, pos + 2)

                    if (node.content.size === 0) {
                      tr = tr.insert(pos + 1, paragraphType.create())
                      anchor = Math.min(tr.doc.content.size, pos + 2)
                    }

                    const selection = TextSelection.near(tr.doc.resolve(anchor), 1)
                    logHinweisInteraction('hinweis-edit-surface:raf:before-dispatch', {
                      anchor,
                      insertedParagraph: node.content.size === 0,
                      anchorCandidates: {
                        pos: getPmPositionContext(pos),
                        pos1: getPmPositionContext(pos + 1),
                        pos2: getPmPositionContext(pos + 2),
                        pos3: getPmPositionContext(pos + 3),
                      },
                    })
                    editor.view.dispatch(tr.setSelection(selection))
                    editor.view.focus()
                    isHinweisContentFocusedRef.current = true
                    logHinweisInteraction('hinweis-edit-surface:raf:after-focus', {
                      anchor,
                      insertedParagraph: node.content.size === 0,
                    })
                  } catch {
                    logHinweisInteraction('hinweis-edit-surface:raf:error', {
                      pos,
                    })
                    // ignore focus placement failures
                  }
                })
                return
              }
              // Stop propagation to prevent TipTap from initiating drag
              e.stopPropagation()
            }}
            onDragStart={(e) => {
              if (isHinweisNode) return
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            {isHinweisNode ? (
              <>
                {isTrennstrichNode && (
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      height: 0,
                      borderTop: `${trennstrichLineThickness}px ${trennstrichLineStyle === 'dashed' ? 'dashed' : 'solid'} ${trennstrichLineColor}`,
                      opacity: 0.8,
                      pointerEvents: 'none',
                      zIndex: 2,
                    }}
                  />
                )}
                <NodeViewContent
                  className="hinweis-rich-content"
                  onMouseDownCapture={(e: React.MouseEvent) => {
                  const t = e.target as HTMLElement
                  skipNextMouseUpNodeSelectionRef.current = true
                  pendingSelectionGestureRef.current = null
                  pendingNodeSelectionPosRef.current = null
                  logHinweisInteraction('hinweis-rich-content:onMouseDownCapture', {
                    targetTag: t.tagName,
                    targetClass: t.className,
                  })

                  if ((node.textContent ?? '').trim().length > 0) return
                  if (typeof getPos !== 'function') return
                  const pos = getPos()
                  if (typeof pos !== 'number') return

                  requestAnimationFrame(() => {
                    if (!editor?.view) return
                    try {
                      const paragraphType = editor.view.state.schema.nodes.paragraph
                      if (!paragraphType) return

                      let tr = editor.view.state.tr
                      let anchor = Math.min(editor.view.state.doc.content.size, pos + 2)

                      if (node.content.size === 0) {
                        tr = tr.insert(pos + 1, paragraphType.create())
                        anchor = Math.min(tr.doc.content.size, pos + 2)
                      }

                      logHinweisInteraction('hinweis-rich-content:empty-raf:before-focus', {
                        anchor,
                        insertedParagraph: node.content.size === 0,
                        anchorCandidates: {
                          pos: getPmPositionContext(pos),
                          pos1: getPmPositionContext(pos + 1),
                          pos2: getPmPositionContext(pos + 2),
                          pos3: getPmPositionContext(pos + 3),
                        },
                      })
                      editor.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(anchor), 1)))
                      editor.view.focus()
                      isHinweisContentFocusedRef.current = true
                      logHinweisInteraction('hinweis-rich-content:empty-raf:after-focus', {
                        anchor,
                        insertedParagraph: node.content.size === 0,
                      })
                    } catch {
                      logHinweisInteraction('hinweis-rich-content:empty-raf:error', {
                        pos,
                      })
                    }
                  })
                }}
                onFocusCapture={(e) => {
                  const t = e.target as HTMLElement
                  isHinweisContentFocusedRef.current = true
                  logHinweisInteraction('hinweis-rich-content:onFocusCapture', {
                    targetTag: t.tagName,
                    targetClass: t.className,
                  })
                }}
                onBlurCapture={() => {
                  isHinweisContentFocusedRef.current = false
                  logHinweisInteraction('hinweis-rich-content:onBlurCapture', {})
                }}
                onKeyDownCapture={(e) => {
                  const isSelectAll = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a'
                  if (typeof getPos !== 'function') return
                  const pos = getPos()
                  if (typeof pos !== 'number') return

                  const range = getHinweisTextSelectionRange(pos)
                  if (!range) return
                  const { from, to } = range
                  if (to < from) return

                  if (isSelectAll) {
                    e.preventDefault()
                    e.stopPropagation()
                    ;(e.nativeEvent as KeyboardEvent).stopImmediatePropagation?.()

                    const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to))
                    editor.view.dispatch(tr)
                    editor.view.focus()
                    return
                  }

                  const isDeleteAll = e.key === 'Backspace' || e.key === 'Delete'
                  if (!isDeleteAll) return
                  const selection = editor.state.selection
                  if (!(selection instanceof TextSelection)) return
                  if (selection.from > from || selection.to < to) return

                  const paragraphType = editor.state.schema.nodes.paragraph
                  if (!paragraphType) return

                  e.preventDefault()
                  e.stopPropagation()
                  ;(e.nativeEvent as KeyboardEvent).stopImmediatePropagation?.()

                  let tr = editor.state.tr.delete(from, to)
                  const insertPos = tr.mapping.map(from)
                  tr = tr.insert(insertPos, paragraphType.create())
                  const targetSelectionPos = Math.min(tr.doc.content.size, insertPos + 1)
                  tr = tr.setSelection(TextSelection.create(tr.doc, targetSelectionPos))

                  editor.view.dispatch(tr)

                  updateAttributes({ text: '', hinweisIconPinnedTop: false })
                  requestAnimationFrame(() => {
                    if (!editor?.view) return
                    const focusPos = Math.min(editor.view.state.doc.content.size, insertPos + 1)
                    editor.chain().focus().setTextSelection(focusPos).run()
                    isHinweisContentFocusedRef.current = true
                  })
                }}
                  style={{
                    width: '100%',
                    minHeight: isTrennstrichNode ? 1 : 18,
                    height: isTrennstrichNode ? 1 : undefined,
                    maxHeight: isTrennstrichNode ? 1 : undefined,
                    border: 'none',
                    background: 'transparent',
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    fontSize: 13,
                    fontWeight: 400,
                    lineHeight: isTrennstrichNode ? '1px' : '18px',
                    color: isTrennstrichNode ? 'transparent' : '#2C2F2E',
                    outline: 'none',
                    padding: 0,
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    cursor: 'text',
                    opacity: isTrennstrichNode ? 0 : 1,
                    overflow: isTrennstrichNode ? 'hidden' : 'visible',
                    userSelect: isTrennstrichNode ? 'none' : 'text',
                    position: 'relative',
                    zIndex: isTrennstrichNode ? 0 : 2,
                  }}
                />
              </>
            ) : (
              <textarea
                ref={textareaRef}
                draggable={false}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDownCapture={(e) => {
                  const isSelectAll = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a'
                  if (!isSelectAll) return
                  e.preventDefault()
                  e.stopPropagation()
                  ;(e.nativeEvent as KeyboardEvent).stopImmediatePropagation?.()
                  const textarea = e.currentTarget
                  requestAnimationFrame(() => textarea.select())
                }}
                onMouseDown={(e) => {
                  // Stop propagation to prevent TipTap from initiating drag
                  e.stopPropagation()
                }}
                onMouseUp={(e) => {
                  e.stopPropagation()
                }}
                onDragStart={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onFocus={() => {
                  // Cancel any pending blur timeout
                  if (blurTimeoutRef.current) {
                    clearTimeout(blurTimeoutRef.current)
                    blurTimeoutRef.current = null
                  }
                  setIsFocused(true)
                  isFocusedRef.current = true
                  // Dispatch event to notify toolbar that CopyBox is focused
                  window.dispatchEvent(new CustomEvent('copybox-focus', { detail: { focused: true } }))
                }}
                onBlur={() => {
                  // Delay the blur handling to allow emoji picker interaction
                  blurTimeoutRef.current = setTimeout(() => {
                    setIsFocused(false)
                    isFocusedRef.current = false
                    // Dispatch event to notify toolbar that CopyBox lost focus
                    window.dispatchEvent(new CustomEvent('copybox-focus', { detail: { focused: false } }))
                  }, 50) // Reduced for faster toolbar re-activation
                }}
                onKeyDown={(e) => {
                  // Ctrl/Cmd+A: select all text within this textarea, not the whole editor
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
                    e.preventDefault()
                    e.stopPropagation()
                    ;(e.nativeEvent as KeyboardEvent).stopImmediatePropagation?.()
                    const textarea = e.currentTarget
                    requestAnimationFrame(() => textarea.select())
                    return
                  }
                  // Handle Tab key - insert tab character instead of moving focus
                  if (e.key === 'Tab') {
                    e.preventDefault()
                    const textarea = e.currentTarget
                    const start = textarea.selectionStart
                    const end = textarea.selectionEnd
                    const newText = text.substring(0, start) + '\t' + text.substring(end)
                    setText(newText)
                    // Restore cursor position after state update
                    requestAnimationFrame(() => {
                      textarea.selectionStart = textarea.selectionEnd = start + 1
                    })
                  }
                }}
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                className="copybox-textarea"
                style={{
                  width: '100%',
                  height: 18,
                  resize: 'none',
                  border: 'none',
                  background: 'transparent',
                  fontFamily: 'Satoshi, Inter Variable, system-ui',
                  fontSize: 13,
                  fontWeight: 400,
                  lineHeight: '18px',
                  color: '#2C2F2E',
                  outline: 'none',
                  padding: 0,
                  margin: 0,
                  overflow: 'hidden',
                  transition: 'opacity 0.15s ease, transform 0.1s ease, border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />
            )}

            {!isHinweisNode && (
              <div
                style={{ marginLeft: 8, display: 'flex', alignSelf: 'stretch' }}
                onMouseEnter={(e) => {
                  if (text.trim()) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  setDisabledTooltip({ x: rect.left + rect.width / 2, y: rect.top - 3 })
                  setCopyButtonTooltip(null)
                }}
                onMouseLeave={() => {
                  setDisabledTooltip(null)
                  setCopyButtonTooltip(null)
                  setIsPressed(false)
                }}
              >
                <button
                  ref={copyButtonRef}
                  onClick={(e) => {
                    e.stopPropagation()
                    setCopyButtonTooltip(null)
                    void handleCopy()
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation()
                    if (text.trim()) setIsPressed(true)
                  }}
                  onMouseUp={() => setIsPressed(false)}
                  onDragStart={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                  }}
                  onMouseEnter={(e) => {
                    if (!text.trim()) return
                    const rect = e.currentTarget.getBoundingClientRect()
                    setCopyButtonTooltip({ x: rect.left + rect.width / 2, y: rect.top })
                    e.currentTarget.style.background = '#1a1c1b'
                  }}
                  onMouseLeave={(e) => {
                    if (text.trim() && !isCopyInProgress) {
                      e.currentTarget.style.background = '#2C2F2E'
                    }
                    setIsPressed(false)
                    setCopyButtonTooltip(null)
                  }}
                  disabled={!text.trim() || isCopyInProgress}
                  aria-label="Copy"
                  style={{
                    width: 28,
                    height: 'auto',
                    minWidth: 28,
                    minHeight: 28,
                    border: 'none',
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    alignSelf: 'stretch',
                    background: !text.trim() ? '#cfcfcf' : isPressed ? '#0f1110' : '#2C2F2E',
                    color: '#fff',
                    cursor: !text.trim() ? 'not-allowed' : 'pointer',
                    transition: 'background 0.15s ease, transform 0.1s ease',
                    flexShrink: 0,
                    opacity: !text.trim() ? 0.75 : 1,
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
                    <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>
        </div>

        {attrs.commentId && (
          <div
            className="copybox-comment-line"
            style={{
              position: 'absolute',
              top: 0,
              right: -10,
              width: 3,
              height: '100%',
              background: '#FDE68A',
              borderRadius: 2,
              pointerEvents: 'none',
              transition: 'background 0.15s ease',
              zIndex: 3,
            }}
          />
        )}

        {/* Disabled tooltip - positioned 3px above button (portal) */}
        {!isHinweisNode && disabledTooltip && typeof document !== 'undefined' &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                left: disabledTooltip.x,
                top: disabledTooltip.y,
                transform: 'translate(-50%, -100%)',
                background: '#2C2F2E',
                color: '#fff',
                fontSize: 11,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: 400,
                padding: '6px 10px',
                borderRadius: 6,
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                zIndex: 100000,
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
              }}
            >
              Enter text to copy
            </div>,
            document.body
          )
        }

        {/* Copy CTA tooltip - positioned 3px above button (portal) */}
        {!isHinweisNode && copyButtonTooltip && typeof document !== 'undefined' &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                left: copyButtonTooltip.x,
                top: copyButtonTooltip.y - 3,
                transform: 'translate(-50%, -100%)',
                background: '#2C2F2E',
                color: '#fff',
                fontSize: 10,
                fontWeight: 500,
                padding: '4px 8px',
                borderRadius: 4,
                whiteSpace: 'nowrap',
                zIndex: 1000036,
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                pointerEvents: 'none',
              }}
            >
              Copy
            </div>,
            document.body
          )
        }

        {/* Edit Mode Modal */}
        {isEditing && typeof document !== 'undefined' && createPortal(
          <div
            tabIndex={-1}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                handleCloseEdit()
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                const target = e.target as HTMLElement
                if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
                handleCloseEdit()
              }
            }}
          >
            <div
              style={{ position: 'relative', width: '100%', maxWidth: 500 }}
              onMouseEnter={() => setIsModalHovering(true)}
              onMouseLeave={() => setIsModalHovering(false)}
            >
              {/* Invisible bridge for hover continuity between modal and close button */}
              <div
                style={{
                  position: 'absolute',
                  top: -40,
                  right: -6,
                  width: 40,
                  height: 46,
                  zIndex: 1000,
                }}
              />
              {/* Close button - outside the modal box, only visible on hover */}
              <button
                aria-label="Close editor"
                onClick={handleCloseEdit}
                style={{
                  position: 'absolute',
                  top: -32,
                  right: 0,
                  width: 26,
                  height: 26,
                  border: '1px solid #e0e0e0',
                  background: 'rgba(255, 255, 255, 0.8)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  borderRadius: 6,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'border-color 0.15s ease, border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.15s ease',
                  padding: 0,
                  zIndex: 1001,
                  opacity: isModalHovering ? 1 : 0,
                  pointerEvents: isModalHovering ? 'auto' : 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#b7b7b7'
                  e.currentTarget.style.borderRadius = '2px'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#e0e0e0'
                  e.currentTarget.style.borderRadius = '6px'
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18 6L6 18M6 6l12 12" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>

              <div
                ref={innerBoxRef}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  width: '100%',
                  maxWidth: 500,
                  maxHeight: '90vh',
                  overflow: 'auto',
                  boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
                  opacity: 0,
                  transform: 'scale(0.96)',
                  animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '16px' }}>
                  {/* Preview - with drag-and-drop image upload using react-dropzone */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 500, color: '#666', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>
                      Preview
                    </label>
                    <PreviewDropzone
                      draftBgImage={draftBgImage}
                      draftBgColor={draftBgColor}
                      draftBgPresetId={draftBgPresetId}
                      draftBgPosition={draftBgPosition}
                      draftBgZoom={draftBgZoom}
                      onImageDrop={handleDropzoneImageDrop}
                      onPositionChange={setDraftBgPosition}
                      onZoomChange={setDraftBgZoom}
                      onImageDelete={handleDropzoneImageDelete}
                      onClickUpload={handleDropzoneClickUpload}
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                    />
                  </div>

                  {/* Colors - horizontal layout like FileManager */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui', minWidth: 45 }}>Color</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {BG_COLORS.map((color) => {
                        const isSelected = draftBgColor === color && !draftBgPresetId && !draftBgImage
                        return (
                          <button
                            key={color}
                            title={color}
                            onClick={() => {
                              setDraftBgColor(color)
                              setDraftBgPresetId('')
                              setDraftBgImage(null)
                            }}
                            style={{
                              width: 24,
                              height: 24,
                              background: color,
                              border: isSelected ? '2px solid #2C2F2E' : '1px solid #e0e0e0',
                              borderRadius: isSelected ? '2px' : '50%',
                              cursor: 'pointer',
                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderRadius = '2px' }}
                            onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.borderRadius = '50%' }}
                          />
                        )
                      })}
                    </div>
                  </div>

                  {/* Presets - horizontal layout like FileManager */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui', minWidth: 45 }}>Presets</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {BG_PRESETS.map((preset) => {
                        const isSelected = draftBgPresetId === preset.id && !draftBgImage
                        const isAnimated = !!preset.animation
                        return (
                          <button
                            key={preset.id}
                            title={preset.label}
                            onClick={() => {
                              setDraftBgColor(preset.css)
                              setDraftBgPresetId(preset.id)
                              setDraftBgImage(null)
                            }}
                            style={{
                              width: 24,
                              height: 24,
                              background: preset.id === 'lava' ? 'radial-gradient(circle at 30% 30%, rgba(180, 140, 220, 0.7) 0%, transparent 50%), radial-gradient(circle at 70% 70%, rgba(140, 190, 240, 0.7) 0%, transparent 50%), #f5f6fa' : preset.id === 'breathe' ? 'radial-gradient(circle at 50% 50%, rgba(160, 200, 240, 0.6) 0%, transparent 50%), radial-gradient(circle at 30% 70%, rgba(200, 170, 230, 0.5) 0%, transparent 40%), #f0f4f8' : preset.css,
                              backgroundSize: preset.id === 'shimmer' ? '200% 100%' : preset.id === 'drift' ? '400% 400%' : preset.id === 'breathe' ? '100% 100%' : undefined,
                              animation: preset.id === 'breathe' ? 'breathePulsePreview 3s ease-in-out infinite' : preset.id === 'drift' ? 'driftMovePreview 2s ease-in-out infinite' : preset.id === 'shimmer' ? 'shimmerMove 5s ease-in-out infinite' : preset.id === 'lava' ? undefined : preset.animation,
                              border: isSelected ? '2px solid #2C2F2E' : '1px solid #e0e0e0',
                              borderRadius: isSelected ? '2px' : '50%',
                              cursor: 'pointer',
                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                              overflow: 'hidden',
                              position: 'relative',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderRadius = '2px' }}
                            onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.borderRadius = '50%' }}
                          >
                            {/* Play indicator for animated presets */}
                            {isAnimated && (
                              <div style={{
                                position: 'absolute',
                                bottom: 1,
                                right: 1,
                                width: 10,
                                height: 10,
                                background: 'rgba(0,0,0,0.5)',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}>
                                <svg width="5" height="5" viewBox="0 0 10 10" fill="white">
                                  <polygon points="2,1 2,9 9,5" />
                                </svg>
                              </div>
                            )}

                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Apply Button */}
                  <button
                    onClick={handleCloseEdit}
                    style={{
                      padding: '10px 16px',
                      fontSize: 13,
                      fontWeight: 500,
                      fontFamily: 'Satoshi, Inter Variable, system-ui',
                      color: '#fff',
                      background: '#2C2F2E',
                      border: 'none',
                      borderRadius: 8,
                      cursor: 'pointer',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#1a1c1b')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '#2C2F2E')}
                  >
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {hasHinweisIconUi && hinweisIconTooltip && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: hinweisIconTooltip.x,
              top: hinweisIconTooltip.y - 3,
              transform: 'translate(-50%, -100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: 10,
              fontWeight: 500,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              padding: '4px 8px',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              zIndex: 100051,
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
              pointerEvents: 'none',
            }}
          >
            {hinweisIconTooltip.text}
          </div>,
          document.body
        )}

      {/* Tooltip portal for Design submenu color/preset labels */}
      {hoveredSymbolHint && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: tooltipPos.y - 3,
            left: tooltipPos.x,
            transform: 'translate(-50%, -100%)',
            background: '#2C2F2E',
            color: '#fff',
            fontSize: 10,
            fontWeight: 500,
            padding: '4px 8px',
            borderRadius: 4,
            whiteSpace: 'nowrap',
            zIndex: 100001,
            boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
            pointerEvents: 'none',
          }}
        >
          {hoveredSymbolHint}
        </div>,
        document.body
      )}
      </div>
    </NodeViewWrapper>
  )
}

// === TIPTAP NODE EXTENSION ===
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    copyBox: {
      insertCopyBox: (attrs?: { text?: string }) => ReturnType
    }
  }
}

// Wrapper component to pass props from NodeViewProps
export function CopyBoxNodeView(props: {
  deleteNode: () => void
  node: NodeViewProps['node']
  updateAttributes: (attrs: Record<string, unknown>) => void
  editor: NodeViewProps['editor']
  getPos: NodeViewProps['getPos']
  selected: boolean
}) {
  return (
    <CopyBoxComponent
      deleteNode={props.deleteNode}
      attrs={props.node.attrs as CopyBoxAttrs}
      updateAttributes={props.updateAttributes}
      editor={props.editor}
      getPos={props.getPos}
      node={props.node}
      selected={props.selected}
    />
  )
}

export const CopyBoxNode = TiptapNode.create({
  name: 'copyBox',
  group: 'block',
  atom: true, // Non-editable block (widget handles its own editing)
  draggable: true,

  addAttributes() {
    return {
      text: {
        default: '',
      },
      commentId: {
        default: null,
        renderHTML: (attributes) => (attributes.commentId ? { 'data-comment-anchor-id': attributes.commentId } : {}),
      },
      bgColor: {
        default: BG_PRESETS[0].css,
      },
      bgPresetId: {
        default: 'default',
      },
      bgImage: {
        default: null,
      },
      bgPositionX: {
        default: 50,
      },
      bgPositionY: {
        default: 50,
      },
      bgZoom: {
        default: 100,
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-copybox]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-copybox': 'true' })]
  },

  addCommands() {
    return {
      insertCopyBox:
        (attrs?: { text?: string }) =>
        ({ chain }) => {
          return chain()
            .insertContent({ type: this.name, attrs: { text: attrs?.text ?? '' } })
            .run()
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(CopyBoxNodeView)
  },
})
