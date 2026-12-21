import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FORMELBOX_COLORS, FORMELBOX_DIMENSIONS, FORMELBOX_PASTEL_COLORS, FORMELBOX_BG_PRESETS, FORMELBOX_COLOR_LABELS } from './constants'
import { FormulaPreview } from './components'
import type { FormelboxProps } from './types'

const LEFT_MARGIN_HOVER_RIGHT_SHIFT_PX = 36

// Floating Orbs Background Component (Orbs) with scroll parallax
const FloatingOrbsBg = () => {
  const [scrollProgress, setScrollProgress] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      const centerY = rect.top + rect.height / 2
      const progress = (viewportHeight / 2 - centerY) / viewportHeight
      setScrollProgress(progress)
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const orbs = [
    { size: 35, color: 'rgba(160, 200, 240, 0.45)', duration: 25, delay: 0, animation: 'floatOrb1', top: '8%', left: '12%', scrollPath: { x: [0, 55, -55], y: [0, -50, 50] } },
    { size: 28, color: 'rgba(200, 170, 230, 0.4)', duration: 30, delay: -5, animation: 'floatOrb2', top: '22%', left: '78%', scrollPath: { x: [0, -50, 50], y: [0, 35, -35] } },
    { size: 42, color: 'rgba(170, 220, 200, 0.42)', duration: 28, delay: -10, animation: 'floatOrb3', top: '5%', left: '45%', scrollPath: { x: [0, -35, 35], y: [0, 50, -50] } },
    { size: 25, color: 'rgba(230, 190, 210, 0.45)', duration: 32, delay: -3, animation: 'floatOrb4', top: '72%', left: '8%', scrollPath: { x: [0, 45, -45], y: [0, -55, 55] } },
    { size: 38, color: 'rgba(180, 200, 250, 0.4)', duration: 27, delay: -8, animation: 'floatOrb5', top: '15%', left: '62%', scrollPath: { x: [0, -45, 45], y: [0, 45, -45] } },
    { size: 30, color: 'rgba(210, 180, 240, 0.42)', duration: 35, delay: -12, animation: 'floatOrb6', top: '48%', left: '3%', scrollPath: { x: [0, 50, -50], y: [0, -35, 35] } },
    { size: 22, color: 'rgba(190, 230, 210, 0.45)', duration: 29, delay: -2, animation: 'floatOrb7', top: '38%', left: '32%', scrollPath: { x: [0, -30, 30], y: [0, 50, -50] } },
    { size: 45, color: 'rgba(240, 200, 180, 0.38)', duration: 33, delay: -7, animation: 'floatOrb8', top: '65%', left: '88%', scrollPath: { x: [0, -55, 55], y: [0, -45, 45] } },
    { size: 32, color: 'rgba(170, 210, 240, 0.4)', duration: 26, delay: -15, animation: 'floatOrb9', top: '88%', left: '25%', scrollPath: { x: [0, 35, -35], y: [0, -50, 50] } },
    { size: 26, color: 'rgba(220, 190, 220, 0.42)', duration: 31, delay: -4, animation: 'floatOrb10', top: '55%', left: '52%', scrollPath: { x: [0, -45, 45], y: [0, 35, -35] } },
    { size: 40, color: 'rgba(180, 220, 190, 0.38)', duration: 34, delay: -9, animation: 'floatOrb11', top: '32%', left: '92%', scrollPath: { x: [0, 30, -30], y: [0, -45, 45] } },
    { size: 33, color: 'rgba(200, 180, 230, 0.4)', duration: 28, delay: -6, animation: 'floatOrb12', top: '82%', left: '68%', scrollPath: { x: [0, -35, 35], y: [0, 45, -45] } },
    { size: 29, color: 'rgba(185, 210, 230, 0.42)', duration: 31, delay: -11, animation: 'floatOrb1', top: '26%', left: '18%', scrollPath: { x: [0, 40, -40], y: [0, -45, 45] } },
    { size: 36, color: 'rgba(215, 185, 200, 0.4)', duration: 29, delay: -14, animation: 'floatOrb3', top: '62%', left: '35%', scrollPath: { x: [0, -48, 48], y: [0, 38, -38] } },
    { size: 24, color: 'rgba(175, 215, 225, 0.44)', duration: 33, delay: -1, animation: 'floatOrb5', top: '45%', left: '72%', scrollPath: { x: [0, 42, -42], y: [0, -52, 52] } },
    { size: 31, color: 'rgba(225, 195, 185, 0.4)', duration: 27, delay: -8, animation: 'floatOrb7', top: '92%', left: '58%', scrollPath: { x: [0, -38, 38], y: [0, 48, -48] } },
    { size: 27, color: 'rgba(195, 220, 210, 0.42)', duration: 30, delay: -13, animation: 'floatOrb2', top: '3%', left: '85%', scrollPath: { x: [0, -42, 42], y: [0, 38, -38] } },
    { size: 34, color: 'rgba(210, 195, 225, 0.4)', duration: 28, delay: -6, animation: 'floatOrb4', top: '78%', left: '48%', scrollPath: { x: [0, 45, -45], y: [0, -40, 40] } },
    { size: 23, color: 'rgba(180, 205, 235, 0.44)', duration: 32, delay: -10, animation: 'floatOrb6', top: '35%', left: '58%', scrollPath: { x: [0, -35, 35], y: [0, 48, -48] } },
    { size: 30, color: 'rgba(220, 190, 200, 0.4)', duration: 26, delay: -3, animation: 'floatOrb8', top: '52%', left: '18%', scrollPath: { x: [0, 40, -40], y: [0, -42, 42] } },
  ]

  const getScrollOffset = (path: { x: number[], y: number[] }) => {
    const x = path.x[1] * scrollProgress
    const y = path.y[1] * scrollProgress
    return { x, y }
  }

  return (
    <div ref={containerRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #f0f4f8 0%, #f7f9fc 50%, #f4f6fa 100%)', borderRadius: 4 }}>
      {orbs.map((orb, i) => {
        const offset = getScrollOffset(orb.scrollPath)
        return (
          // Outer div handles scroll-based movement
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
            {/* Inner div handles the floating animation */}
            <div
              style={{
                width: '100%',
                height: '100%',
                background: orb.color,
                borderRadius: '50%',
                filter: 'blur(12px)',
                animation: `${orb.animation} ${orb.duration}s ease-in-out ${orb.delay}s infinite`,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}

// Lava Lamp Background Component
const LavaLampBg = () => (
  <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #ddd5e8 0%, #d5dded 50%, #e8d8e0 100%)', borderRadius: 4 }}>
    <div style={{
      position: 'absolute',
      width: 40,
      height: 40,
      borderRadius: '50%',
      background: 'rgba(160, 100, 220, 0.7)',
      filter: 'blur(8px)',
      animation: 'lavaBlob1 8s ease-in-out infinite',
      top: '20%',
      left: '20%',
    }} />
    <div style={{
      position: 'absolute',
      width: 30,
      height: 30,
      borderRadius: '50%',
      background: 'rgba(60, 150, 240, 0.7)',
      filter: 'blur(8px)',
      animation: 'lavaBlob2 10s ease-in-out infinite',
      top: '50%',
      left: '60%',
    }} />
    <div style={{
      position: 'absolute',
      width: 35,
      height: 35,
      borderRadius: '50%',
      background: 'rgba(240, 110, 150, 0.65)',
      filter: 'blur(8px)',
      animation: 'lavaBlob3 9s ease-in-out infinite',
      top: '70%',
      left: '30%',
    }} />
  </div>
)

export default function Formelbox({
  value,
  onChange,
  showControls = false,
  initialEditing = false,
  widgetRef: externalWidgetRef,
  isHovering: externalHovering,
  setIsHovering: externalSetIsHovering,
  isButtonHovered: externalButtonHovered,
  setIsButtonHovered: externalSetButtonHovered,
  onDelete,
  onCopyWidget,
  onDuplicateWidget,
  onCutWidget,
  onCommentWidget,
  onEditingClose,
  commentId,
  onDragStart,
  onDragMouseDown,
  editLabel = 'Edit formula',
  deleteLabel = 'Delete formula',
  copyLabel = 'Copy formula',
  dragLabel = 'Move formula',
  selected = false,
  portalTarget,
  bgColor,
  bgPresetId = 'default',
  bgImage,
  bgZoom = 100,
  bgPosition = { x: 50, y: 50 },
  onBgColorChange,
  onBgPresetChange,
  onBgImageChange,
  onBgZoomChange,
  onBgPositionChange,
}: FormelboxProps) {
  const [localValue, setLocalValue] = useState('')
  const [isHovering, setIsHovering] = useState(false)
  const [isButtonHovered, setIsButtonHovered] = useState(false)
  const [isDragHandleHovered, setIsDragHandleHovered] = useState(false)
  const [isEditing, setIsEditing] = useState(initialEditing)
  const [editValue, setEditValue] = useState(initialEditing ? (value ?? '') : '')
  const [showSymbols, setShowSymbols] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showDesignSubmenu, setShowDesignSubmenu] = useState(false)
  const [dropdownAlign, setDropdownAlign] = useState<'right' | 'left'>('right')
  const [hoveredSymbolHint, setHoveredSymbolHint] = useState<string | null>(null)
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isCommentHovering, setIsCommentHovering] = useState(false)
  const [isCommentActive, setIsCommentActive] = useState(false)
  const [isOtherBlockDragging, setIsOtherBlockDragging] = useState(false)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  const [activeWidgetMenuOwner, setActiveWidgetMenuOwner] = useState<string | null>(null)
  const [isSettingsLeavePending, setIsSettingsLeavePending] = useState(false)
  const [isCopyToastVisible, setIsCopyToastVisible] = useState(false)
  const [isCopyButtonPressed, setIsCopyButtonPressed] = useState(false)
  const [isCopyButtonHovered, setIsCopyButtonHovered] = useState(false)
  const [copyToastPos, setCopyToastPos] = useState<{ x: number; y: number } | null>(null)
  const [copyDisabledTooltipPos, setCopyDisabledTooltipPos] = useState<{ x: number; y: number } | null>(null)
  const suppressOpenUntilRef = useRef(0)
  const [mainBoxRect, setMainBoxRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null)

  const textareaRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const settingsDropdownRef = useRef<HTMLDivElement>(null)
  const dragHandleRef = useRef<HTMLDivElement>(null)
  const internalWidgetRef = useRef<HTMLDivElement>(null)
  const containerRef = (externalWidgetRef ?? internalWidgetRef) as React.RefObject<HTMLDivElement | null>
  const marginHoverRef = useRef<HTMLDivElement>(null)
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null)
  const hoverLeaveTimeoutRef = useRef<number | null>(null)
  const settingsHoverTimeoutRef = useRef<number | null>(null)
  const tooltipClearTimeoutRef = useRef<number | null>(null)
  const dragHoverUnlockTimerRef = useRef<number | null>(null)
  const bgFileInputRef = useRef<HTMLInputElement>(null)
  const dragRafRef = useRef<number | null>(null)
  const dragPendingRef = useRef<{ dx: number; dy: number } | null>(null)
  const justClosedEditingRef = useRef(false)
  const justOpenedEditingUntilRef = useRef(0)
  const hasPointerInteractedRef = useRef(false)
  const widgetMenuOwnerRef = useRef(`formelbox-${Math.random().toString(36).slice(2)}`)
  const suppressDragTooltipRef = useRef(false)
  const copyToastTimeoutRef = useRef<number | null>(null)

  const logMenuDebug = useCallback((_event: string, _detail?: Record<string, unknown>) => {
    // debug logging disabled
  }, [])

  const formula = value ?? localValue
  const hasFormulaText = formula.trim().length > 0
  const safeBgPosition = {
    x: Number.isFinite(Number(bgPosition?.x)) ? Number(bgPosition?.x) : 50,
    y: Number.isFinite(Number(bgPosition?.y)) ? Number(bgPosition?.y) : 50,
  }
  const presetCss = useMemo(
    () => FORMELBOX_BG_PRESETS.find((preset) => preset.id === bgPresetId)?.css,
    [bgPresetId]
  )
  const isControlled = typeof value === 'string' && typeof onChange === 'function'

  const handleChange = (nextValue: string) => {
    if (isControlled) {
      onChange?.(nextValue)
      return
    }
    setLocalValue(nextValue)
  }

  const handleCopyFormula = useCallback(async () => {
    if (!hasFormulaText || isCopyToastVisible) return
    const copyText = formula

    let copied = false
    try {
      await navigator.clipboard.writeText(copyText)
      copied = true
    } catch {
      try {
        const textarea = document.createElement('textarea')
        textarea.value = copyText
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        textarea.style.pointerEvents = 'none'
        document.body.appendChild(textarea)
        textarea.focus()
        textarea.select()
        copied = document.execCommand('copy')
        document.body.removeChild(textarea)
      } catch {
        copied = false
      }
    }

    if (!copied) return

    if (mainBoxRef.current) {
      const rect = mainBoxRef.current.getBoundingClientRect()
      setCopyToastPos({ x: rect.left + rect.width / 2, y: rect.top - 3 })
    }

    setIsCopyButtonPressed(false)
    setIsCopyToastVisible(true)
    if (copyToastTimeoutRef.current !== null) {
      window.clearTimeout(copyToastTimeoutRef.current)
    }
    copyToastTimeoutRef.current = window.setTimeout(() => {
      setIsCopyToastVisible(false)
      setCopyToastPos(null)
      copyToastTimeoutRef.current = null
    }, 2500)
  }, [formula, hasFormulaText, isCopyToastVisible])

  // hoverState for showing hover effects
  // isCommentActive = comment box is expanded/focused → show hover
  // isCommentHovering = mouse hovering on comment box → show hover
  const isCommentDrivenHover = isCommentHovering || isCommentActive
  const isAnyWidgetMenuOpen =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csWidgetMenuOpen === 'true'
  const isWidgetMenuLockedByOther =
    !!activeWidgetMenuOwner &&
    activeWidgetMenuOwner !== widgetMenuOwnerRef.current &&
    isAnyWidgetMenuOpen
  const isHoverTemporarilyLocked = isOtherBlockDragging || isGlobalDragHoverLocked || isWidgetMenuLockedByOther
  const isWidgetHoverSuppressed = typeof window !== 'undefined' && (window as any).__csSuppressWidgetHoverUntil > Date.now()
  const suppressFloatingUiFromSelectionDrag =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csPrimaryPointerDown === 'true' &&
    !showSettings &&
    !showDesignSubmenu &&
    !isEditing
  const pointerHoverState = (externalHovering ?? isHovering) || isCommentDrivenHover
  const hoverState =
    !suppressFloatingUiFromSelectionDrag &&
    !isGlobalDragHoverLocked &&
    !isWidgetMenuLockedByOther &&
    !isWidgetHoverSuppressed &&
    (pointerHoverState || showSettings || showDesignSubmenu || isEditing)
  const buttonHoverState = externalButtonHovered ?? isButtonHovered
  const setButtonHover = externalSetButtonHovered ?? setIsButtonHovered
  const setHover = externalSetIsHovering ?? setIsHovering
  const showFloatingButtons =
    showControls &&
    !suppressFloatingUiFromSelectionDrag &&
    !isEditing &&
    !isCommentDrivenHover &&
    !isWidgetHoverSuppressed &&
    (!isHoverTemporarilyLocked || showSettings || showDesignSubmenu)
  const isDndDiagnosticsEnabled =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csDndDiagnostics === 'true'
  const lockDiagRef = useRef<string>('')
  const floatingIconsHover = !isGlobalDragHoverLocked && (isDragHandleHovered || showSettings)
  const dragHighlightActive = showFloatingButtons && hoverState && floatingIconsHover

  useEffect(() => {
    if (!isDndDiagnosticsEnabled) return

    const key = [
      isOtherBlockDragging ? 'other:1' : 'other:0',
      isGlobalDragHoverLocked ? 'global:1' : 'global:0',
      isWidgetMenuLockedByOther ? 'menu:1' : 'menu:0',
      isHoverTemporarilyLocked ? 'locked:1' : 'locked:0',
      showFloatingButtons ? 'floating:1' : 'floating:0',
    ].join('|')
    if (lockDiagRef.current === key) return
    lockDiagRef.current = key

    const draggingCount = document.querySelectorAll('[data-block-dragging], .is-dragging-block').length
    const lockFlag = document.documentElement.dataset.csDragHoverLock === 'true'
    const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
    void draggingCount
    void lockFlag
    void unlockAt
  }, [
    isDndDiagnosticsEnabled,
    isOtherBlockDragging,
    isGlobalDragHoverLocked,
    isWidgetMenuLockedByOther,
    isHoverTemporarilyLocked,
    showFloatingButtons,
  ])
  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const selectionHighlightActive = selected && !isOtherBlockDragging && !isEditing && !justClosedEditingRef.current && !hoverState && !suppressSelectionHighlight

  useEffect(() => {
    return () => {
      // Cleanup pending timeouts on unmount
      if (hoverLeaveTimeoutRef.current !== null) {
        clearTimeout(hoverLeaveTimeoutRef.current)
        hoverLeaveTimeoutRef.current = null
      }
      if (settingsHoverTimeoutRef.current !== null) {
        clearTimeout(settingsHoverTimeoutRef.current)
        settingsHoverTimeoutRef.current = null
      }
      if (tooltipClearTimeoutRef.current !== null) {
        clearTimeout(tooltipClearTimeoutRef.current)
        tooltipClearTimeoutRef.current = null
      }
      if (copyToastTimeoutRef.current !== null) {
        clearTimeout(copyToastTimeoutRef.current)
        copyToastTimeoutRef.current = null
      }
      setCopyToastPos(null)
      setCopyDisabledTooltipPos(null)
    }
  }, [])

  // Listen for comment hover/active events from CommentMarginBox
  useEffect(() => {
    if (!commentId) return

    const handleCommentHover = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isHovering: boolean }>).detail
      if (detail.id === commentId) {
        setIsCommentHovering(detail.isHovering)
      }
    }

    const handleCommentActive = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isActive: boolean }>).detail
      if (detail.id === commentId) {
        setIsCommentActive(detail.isActive)
        if (detail.isActive) {
          setIsDragHandleHovered(false)
          setButtonHover(false)
          setShowSettings(false)
        }
      }
    }

    window.addEventListener('cs:comment-hover', handleCommentHover)
    window.addEventListener('cs:comment-active', handleCommentActive)

    return () => {
      window.removeEventListener('cs:comment-hover', handleCommentHover)
      window.removeEventListener('cs:comment-active', handleCommentActive)
    }
  }, [commentId])

  useEffect(() => {
    if (!commentId) {
      setIsCommentHovering(false)
      setIsCommentActive(false)
      setIsDragHandleHovered(false)
      setButtonHover(false)
      setShowSettings(false)
    }
  }, [commentId, setButtonHover])

  const updateBlockDraggingState = useCallback(() => {
    const draggingEl = document.querySelector('[data-block-dragging], .is-dragging-block') as HTMLElement | null
    if (!draggingEl) {
      setIsOtherBlockDragging(false)
      return
    }

    const widgetEl = containerRef.current
    const isSelfDragging = Boolean(widgetEl && (draggingEl === widgetEl || draggingEl.contains(widgetEl) || widgetEl.contains(draggingEl)))
    setIsOtherBlockDragging(!isSelfDragging)
  }, [containerRef])

  useEffect(() => {
    const handleDragStart = () => {
      requestAnimationFrame(updateBlockDraggingState)
    }
    const handleDragEnd = () => {
      requestAnimationFrame(updateBlockDraggingState)
    }
    const handleBlockDragFinished = () => {
      setIsOtherBlockDragging(false)
      requestAnimationFrame(updateBlockDraggingState)
    }

    window.addEventListener('dragstart', handleDragStart, true)
    window.addEventListener('dragend', handleDragEnd, true)
    window.addEventListener('drop', handleDragEnd, true)
    window.addEventListener('cs-block-drag-finished', handleBlockDragFinished)

    return () => {
      window.removeEventListener('dragstart', handleDragStart, true)
      window.removeEventListener('dragend', handleDragEnd, true)
      window.removeEventListener('drop', handleDragEnd, true)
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

  useEffect(() => {
    const readDragHoverLock = () => {
      const lockFlag = document.documentElement.dataset.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
      return lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())
    }

    const syncLockState = () => {
      setIsGlobalDragHoverLocked(readDragHoverLock())
    }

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
        requestAnimationFrame(syncHoverFromPointer)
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

  const prevHoverLockedRef = useRef(false)
  useEffect(() => {
    if (isHoverTemporarilyLocked) {
      prevHoverLockedRef.current = true
      setHover(false)
      setIsDragHandleHovered(false)
      setButtonHover(false)
      if (!showSettings && !showDesignSubmenu) {
        setHoveredSymbolHint(null)
      }
      logMenuDebug('hover-lock-active-keep-menu-state', {
        keepShowSettings: showSettings,
        keepShowDesignSubmenu: showDesignSubmenu,
        isHoverTemporarilyLocked,
      })
    } else if (prevHoverLockedRef.current) {
      prevHoverLockedRef.current = false
      // Lock just released — re-evaluate hover from last known mouse position
      requestAnimationFrame(() => {
        if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
        const pos = lastMousePosRef.current
        if (!pos) return
        const widgetRect = containerRef.current?.getBoundingClientRect() ?? null
        const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null
        const inRect = (r: DOMRect | null) => !!r && pos.x >= r.left && pos.x <= r.right && pos.y >= r.top && pos.y <= r.bottom
        if (inRect(widgetRect) || inRect(marginRect)) {
          setHover(true)
        }
      })
    }
  }, [isHoverTemporarilyLocked, logMenuDebug, setButtonHover, setHover, showDesignSubmenu, showSettings, containerRef])

  const isPointInRect = (x: number, y: number, rect?: DOMRect | null) => {
    if (!rect) return false
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
  }

  const syncHoverFromPointer = useCallback(() => {
    if (isGlobalDragHoverLocked || isWidgetMenuLockedByOther) return
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
    const pos = lastMousePosRef.current
    if (!pos) return
    const widgetRect = containerRef.current?.getBoundingClientRect() ?? null
    const dragRect = dragHandleRef.current?.getBoundingClientRect() ?? null
    const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
    const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null
    const hoveringWidget = isPointInRect(pos.x, pos.y, widgetRect)
    const hoveringDrag = isPointInRect(pos.x, pos.y, dragRect)
    const hoveringSettings = isPointInRect(pos.x, pos.y, settingsRect)
    const hoveringIcons = hoveringDrag || hoveringSettings
    const hoveringMargin = isPointInRect(pos.x, pos.y, marginRect)
    const hoveredEl = document.elementFromPoint(pos.x, pos.y) as HTMLElement | null
    const hoveringDropdown =
      !!hoveredEl?.closest?.('[data-formelbox-dropdown]') ||
      !!hoveredEl?.closest?.('[data-fb-dropdown]')

    if (hoveringWidget || hoveringIcons || hoveringMargin || hoveringDropdown) {
      setHover(true)
    } else {
      setHover(false)
      setIsDragHandleHovered(false)
      setButtonHover(false)
      if (!showDesignSubmenu && !showSettings) {
        setShowSettings(false)
      }
    }
  }, [containerRef, isGlobalDragHoverLocked, isWidgetMenuLockedByOther, setButtonHover, setHover, showDesignSubmenu, showSettings])

  useEffect(() => {
    let rafId: number | null = null
    const scheduleSync = (e: MouseEvent | Event) => {
      if ('clientX' in e) {
        lastMousePosRef.current = { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY }
      }
      if (rafId != null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        syncHoverFromPointer()
      })
    }
    const handleWindowLeave = () => {
      if (showSettings || showDesignSubmenu) return
      setHover(false)
      setIsDragHandleHovered(false)
      setButtonHover(false)
      setShowSettings(false)
      setShowDesignSubmenu(false)
    }
    document.addEventListener('mousemove', scheduleSync, true)
    window.addEventListener('scroll', scheduleSync, true)
    window.addEventListener('dragend', scheduleSync, true)
    window.addEventListener('drop', scheduleSync, true)
    window.addEventListener('mouseleave', handleWindowLeave)
    return () => {
      document.removeEventListener('mousemove', scheduleSync, true)
      window.removeEventListener('scroll', scheduleSync, true)
      window.removeEventListener('dragend', scheduleSync, true)
      window.removeEventListener('drop', scheduleSync, true)
      window.removeEventListener('mouseleave', handleWindowLeave)
      if (rafId != null) cancelAnimationFrame(rafId)
    }
  }, [setButtonHover, setHover, showDesignSubmenu, showSettings, syncHoverFromPointer])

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



  const isPointerStillWithinHoverZone = (x: number, y: number) => {
    const widgetRect = containerRef.current?.getBoundingClientRect() ?? null
    const dragRect = dragHandleRef.current?.getBoundingClientRect() ?? null
    const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
    const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null
    return (
      isPointInRect(x, y, widgetRect) ||
      isPointInRect(x, y, dragRect) ||
      isPointInRect(x, y, settingsRect) ||
      isPointInRect(x, y, marginRect)
    )
  }

  useEffect(() => {
    if (!isCommentActive && !isCommentHovering) {
      requestAnimationFrame(syncHoverFromPointer)
    }
  }, [isCommentActive, isCommentHovering, syncHoverFromPointer])

  useEffect(() => {
    if (!showFloatingButtons || !hoverState) return
    const rafId = requestAnimationFrame(syncHoverFromPointer)
    return () => cancelAnimationFrame(rafId)
  }, [hoverState, showFloatingButtons, syncHoverFromPointer])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (!isCommentActive && !isCommentHovering) {
        requestAnimationFrame(syncHoverFromPointer)
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [containerRef, isCommentActive, isCommentHovering, syncHoverFromPointer])

  useEffect(() => {
    const handleBlur = () => {
      if (showSettings || showDesignSubmenu) {
        logMenuDebug('window-blur-keep-menu-open')
        return
      }
      setHover(false)
      setIsDragHandleHovered(false)
      setButtonHover(false)
      setShowSettings(false)
      lastMousePosRef.current = null
    }

    const handleFocus = () => {
      if (showSettings || showDesignSubmenu) {
        logMenuDebug('window-focus-keep-menu-open')
        return
      }
      requestAnimationFrame(() => {
        if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
        const pos = lastMousePosRef.current
        if (!pos) {
          setHover(false)
          setIsDragHandleHovered(false)
          setButtonHover(false)
          setShowSettings(false)
          return
        }

        const widgetRect = containerRef.current?.getBoundingClientRect() ?? null
        const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null
        const dragRect = dragHandleRef.current?.getBoundingClientRect() ?? null
        const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null

        const inRect = (rect?: DOMRect | null) => !!rect && pos.x >= rect.left && pos.x <= rect.right && pos.y >= rect.top && pos.y <= rect.bottom
        const hovering = inRect(widgetRect) || inRect(marginRect) || inRect(dragRect) || inRect(settingsRect)

        if (!hovering) {
          setHover(false)
          setIsDragHandleHovered(false)
          setButtonHover(false)
          setShowSettings(false)
          return
        }

        setHover(true)
      })
    }

    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    return () => {
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
    }
  }, [logMenuDebug, setButtonHover, setHover, showDesignSubmenu, showSettings, syncHoverFromPointer])

  // Settings dropdown hover handlers with debounce
  const handleSettingsEnter = () => {
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
    // Clear both timeouts to prevent hover from disappearing
    if (hoverLeaveTimeoutRef.current !== null) {
      clearTimeout(hoverLeaveTimeoutRef.current)
      hoverLeaveTimeoutRef.current = null
    }
    if (settingsHoverTimeoutRef.current !== null) {
      clearTimeout(settingsHoverTimeoutRef.current)
      settingsHoverTimeoutRef.current = null
    }
    setIsSettingsLeavePending(false)
    setHover(true)
    setButtonHover(true)
    setShowSettings(true)
    logMenuDebug('settings-enter')
  }

  const handleSettingsLeave = () => {
    logMenuDebug('settings-leave-scheduled')
    if (settingsHoverTimeoutRef.current !== null) {
      clearTimeout(settingsHoverTimeoutRef.current)
    }
    setIsSettingsLeavePending(true)
    settingsHoverTimeoutRef.current = window.setTimeout(() => {
      settingsHoverTimeoutRef.current = null
      if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return

      const hasLiveDropdownHover = !!document.querySelector('[data-formelbox-dropdown]:hover')
      const hasLiveSettingsHover = !!settingsButtonRef.current?.matches(':hover')
      if (hasLiveDropdownHover || hasLiveSettingsHover) {
        setIsSettingsLeavePending(false)
        logMenuDebug('settings-leave-cancel-live-hover', {
          hasLiveDropdownHover,
          hasLiveSettingsHover,
        })
        setHover(true)
        setButtonHover(true)
        setShowSettings(true)
        return
      }

      const pos = lastMousePosRef.current
      if (pos) {
        const hoveredEl = document.elementFromPoint(pos.x, pos.y) as HTMLElement | null
        const isStillOnDropdown = !!hoveredEl?.closest?.('[data-formelbox-dropdown]')
        const isStillOnSettingsButton = !!(settingsButtonRef.current && hoveredEl && settingsButtonRef.current.contains(hoveredEl))
        if (isStillOnDropdown || isStillOnSettingsButton) {
          setIsSettingsLeavePending(false)
          logMenuDebug('settings-leave-cancel-element-from-point', {
            isStillOnDropdown,
            isStillOnSettingsButton,
          })
          setHover(true)
          setButtonHover(true)
          setShowSettings(true)
          return
        }
      }

      setButtonHover(false)
      setIsSettingsLeavePending(false)
      logMenuDebug('settings-leave-close', {
        reason: 'outside-all-menu-zones',
      })
      setShowSettings(false)
      setShowDesignSubmenu(false)
      setHoveredSymbolHint(null)
      requestAnimationFrame(syncHoverFromPointer)
    }, 100)
  }

  const closeDesignMenus = useCallback(() => {
    logMenuDebug('close-design-menus')
    setIsSettingsLeavePending(false)
    setShowSettings(false)
    setShowDesignSubmenu(false)
    setHoveredSymbolHint(null)
    requestAnimationFrame(syncHoverFromPointer)
  }, [logMenuDebug, syncHoverFromPointer])

  useEffect(() => {
    if (isEditing || (!showSettings && !showDesignSubmenu)) return

    const handleOutsidePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return

      if (target.closest('[data-formelbox-dropdown]')) return
      if (target.closest('[data-formelbox-root]')) return

      logMenuDebug('outside-pointerdown-close', {
        targetTag: target.tagName,
        targetClass: target.className,
      })
      closeDesignMenus()
      setHover(false)
      setButtonHover(false)
      setIsDragHandleHovered(false)
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      logMenuDebug('escape-close')
      closeDesignMenus()
      setHover(false)
      setButtonHover(false)
      setIsDragHandleHovered(false)
    }

    document.addEventListener('mousedown', handleOutsidePointerDown, true)
    window.addEventListener('keydown', handleEscape, true)

    return () => {
      document.removeEventListener('mousedown', handleOutsidePointerDown, true)
      window.removeEventListener('keydown', handleEscape, true)
    }
  }, [closeDesignMenus, isEditing, logMenuDebug, setButtonHover, setHover, showDesignSubmenu, showSettings])

  useEffect(() => {
    logMenuDebug('menu-state-change')
  }, [logMenuDebug, showDesignSubmenu, showSettings])

  useEffect(() => {
    if (isEditing || isHoverTemporarilyLocked) return

    let rafId: number | null = null
    const syncSoon = () => {
      if (rafId != null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        syncHoverFromPointer()
      })
    }

    const handleWindowLeave = () => {
      if (showSettings || showDesignSubmenu) return
      setHover(false)
      setIsDragHandleHovered(false)
      setButtonHover(false)
      setShowSettings(false)
    }

    document.addEventListener('mousemove', syncSoon, true)
    window.addEventListener('scroll', syncSoon, true)
    window.addEventListener('dragend', syncSoon, true)
    window.addEventListener('drop', syncSoon, true)
    window.addEventListener('mouseleave', handleWindowLeave)

    return () => {
      document.removeEventListener('mousemove', syncSoon, true)
      window.removeEventListener('scroll', syncSoon, true)
      window.removeEventListener('dragend', syncSoon, true)
      window.removeEventListener('drop', syncSoon, true)
      window.removeEventListener('mouseleave', handleWindowLeave)
      if (rafId != null) {
        cancelAnimationFrame(rafId)
      }
    }
  }, [isEditing, isHoverTemporarilyLocked, setButtonHover, setHover, showDesignSubmenu, showSettings, syncHoverFromPointer])

  const openEditor = () => {
    justOpenedEditingUntilRef.current = Date.now() + 260
    setEditValue(formula)
    setIsEditing(true)
    setIsDragHandleHovered(false)
    setButtonHover(false)
    setShowSettings(false)
    setShowDesignSubmenu(false)
    setTimeout(() => {
      const input = textareaRef.current
      if (!input) return
      input.focus()
      const textLength = input.value.length
      input.setSelectionRange(textLength, textLength)
    }, 0)
  }

  const saveChanges = (closePoint?: { x: number; y: number } | null) => {
    handleChange(editValue)
    setIsEditing(false)
    setShowSymbols(false)
    justClosedEditingRef.current = true
    onEditingClose?.(closePoint ?? null)
    requestAnimationFrame(() => {
      syncHoverFromPointer()
      // Allow selection highlight again after ProseMirror updates
      setTimeout(() => { justClosedEditingRef.current = false }, 150)
    })
  }

  const cancelEditing = (closePoint?: { x: number; y: number } | null) => {
    setEditValue(formula)
    setIsEditing(false)
    setShowSymbols(false)
    justClosedEditingRef.current = true
    onEditingClose?.(closePoint ?? null)
    requestAnimationFrame(() => {
      syncHoverFromPointer()
      setTimeout(() => { justClosedEditingRef.current = false }, 150)
    })
  }

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
  }, [editValue])

  // Close on click outside
  useEffect(() => {
    if (!isEditing) return
    const handleClickOutside = (e: MouseEvent) => {
      if (Date.now() < justOpenedEditingUntilRef.current) return
      // Skip if event is from our dropdown (marked by protectMouseDown handler)
      if ((e as any).__formelboxDropdown) return

      const target = e.target as HTMLElement
      const insideMain = mainBoxRef.current && mainBoxRef.current.contains(target)
      if (insideMain) return
      const insideDropdown = dropdownRef.current && dropdownRef.current.contains(target)
      if (insideDropdown) return // Allow text selection inside dropdown

      const closePoint = { x: e.clientX, y: e.clientY }
      // Prevent toolbar from opening when closing formelbox edit
      suppressOpenUntilRef.current = Date.now() + 250
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.formelboxCloseUntil = String(Date.now() + 500)
      }
      window.getSelection()?.removeAllRanges()
      // Let the original click land at the target location first,
      // then close/save on the next frame.
      requestAnimationFrame(() => {
        saveChanges(closePoint)
        // Keep hover in sync with pointer after closing
        requestAnimationFrame(() => {
          syncHoverFromPointer()
          setIsDragHandleHovered(false)
          setButtonHover(false)
        })
      })
    }
    // Use capture phase to intercept before toolbar handlers
    document.addEventListener('mousedown', handleClickOutside, true)
    return () => document.removeEventListener('mousedown', handleClickOutside, true)
  }, [isEditing, editValue])

  // Prevent editor selection when clicking the main box while editing
  // BUT allow normal interaction inside the dropdown (portal)
  useEffect(() => {
    if (!isEditing) return
    const handleCaptureMouseDown = (e: MouseEvent) => {
      // Skip if event is from our dropdown (marked by protectMouseDown handler)
      if ((e as any).__formelboxDropdown) return

      const target = e.target as HTMLElement
      const mainBoxEl = mainBoxRef.current
      const boxEl = containerRef.current
      const dropdown = dropdownRef.current

      // If click is inside the dropdown portal, STOP all other handlers
      if (dropdown && dropdown.contains(target)) {
        e.stopImmediatePropagation() // Stop ALL other handlers
        return // Don't prevent default - allow text selection in input
      }

      const insideMain = Boolean(mainBoxEl && target && mainBoxEl.contains(target))
      const insideBox = Boolean(boxEl && target && boxEl.contains(target))
      const rect = mainBoxEl?.getBoundingClientRect()
      const hitRect = Boolean(
        rect &&
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
      )
      if (insideMain || insideBox || hitRect) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener('mousedown', handleCaptureMouseDown, true)
    return () => document.removeEventListener('mousedown', handleCaptureMouseDown, true)
  }, [isEditing])

  // Corner mark size - use integers for crisp rendering
  const cornerSize = 12
  const cornerThickness = 2

  const mainBoxRef = useRef<HTMLDivElement>(null)
  const previewScrollRef = useRef<HTMLDivElement>(null)
  const editScrollRef = useRef<HTMLDivElement>(null)
  const previewScrollbarOverlayRef = useRef<HTMLDivElement>(null)
  const previewScrollbarThumbRef = useRef<HTMLDivElement>(null)
  const editScrollbarOverlayRef = useRef<HTMLDivElement>(null)
  const editScrollbarThumbRef = useRef<HTMLDivElement>(null)
  const previewScrollbarRafRef = useRef<number | null>(null)
  const editScrollbarRafRef = useRef<number | null>(null)
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null)

  // Protect dropdown interactions from being blocked by other handlers
  // This runs after portal is mounted and attaches directly to the dropdown element
  useEffect(() => {
    const dropdown = dropdownRef.current
    if (!dropdown || !isEditing) return

    // Native capture handler on the dropdown itself - runs before any document-level handlers
    const protectMouseDown = (e: MouseEvent) => {
      // Don't stop propagation - just prevent other handlers from calling preventDefault
      // by marking the event as belonging to us
      ;(e as any).__formelboxDropdown = true
    }

    dropdown.addEventListener('mousedown', protectMouseDown, true)
    return () => dropdown.removeEventListener('mousedown', protectMouseDown, true)
  }, [isEditing, dropdownPos]) // dropdownPos ensures portal has rendered

  // Set data attribute when editing to hide paragraph drag handles
  useEffect(() => {
    if (isEditing) {
      document.documentElement.dataset.formelboxEditing = 'true'
    } else {
      delete document.documentElement.dataset.formelboxEditing
    }
    return () => {
      delete document.documentElement.dataset.formelboxEditing
    }
  }, [isEditing])

  // Set global widget-menu lock while settings/design dropdowns are open
  useEffect(() => {
    const isWidgetMenuOpen = showSettings || showDesignSubmenu
    if (isWidgetMenuOpen) {
      document.documentElement.dataset.formelboxMenuOpen = 'true'
      document.documentElement.dataset.csWidgetMenuOpen = 'true'
      document.documentElement.dataset.csWidgetMenuOwner = widgetMenuOwnerRef.current
      window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
        detail: {
          locked: true,
          owner: widgetMenuOwnerRef.current,
        },
      }))
    } else {
      delete document.documentElement.dataset.formelboxMenuOpen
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
      delete document.documentElement.dataset.formelboxMenuOpen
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

  // Update dropdown position when editing starts - only once, stays fixed
  // Uses wrapper-relative coordinates for sticky scroll (see STICKY-SCROLL.md)
  useEffect(() => {
    if (isEditing && mainBoxRef.current) {
      // Use requestAnimationFrame to ensure DOM layout is complete
      // This fixes positioning when inserting via "+" menu
      const updatePos = () => {
        if (mainBoxRef.current) {
          const rect = mainBoxRef.current.getBoundingClientRect()
          // Calculate wrapper-relative coordinates for sticky positioning
          const wrapperRect = portalTarget?.getBoundingClientRect() ?? { top: 0, left: 0 }
          setDropdownPos({
            top: rect.bottom + 3 - wrapperRect.top,
            left: rect.left - wrapperRect.left,
            width: rect.width,
          })
          setMainBoxRect({
            top: rect.top - wrapperRect.top,
            left: rect.left - wrapperRect.left,
            width: rect.width,
            height: rect.height,
          })
        }
        // Focus the input after position is set (also handles initialEditing case)
        setTimeout(() => {
          const input = textareaRef.current
          if (!input) return
          input.focus()
          const textLength = input.value.length
          input.setSelectionRange(textLength, textLength)
        }, 50)
      }
      // Double RAF to ensure layout is fully settled
      requestAnimationFrame(() => requestAnimationFrame(updatePos))
    } else {
      setDropdownPos(null)
      setMainBoxRect(null)
    }
    // Position is set once when editing starts - dropdown stays fixed (no scroll/resize updates)
  }, [isEditing, portalTarget])

  // Auto-scroll preview to the right when editing
  useEffect(() => {
    if (isEditing && previewScrollRef.current) {
      previewScrollRef.current.scrollLeft = previewScrollRef.current.scrollWidth
    }
  }, [editValue, isEditing])

  const updateHorizontalScrollbar = useCallback((
    scroller: HTMLDivElement | null,
    overlay: HTMLDivElement | null,
    thumb: HTMLDivElement | null,
  ) => {
    if (!scroller || !overlay || !thumb) return

    const { scrollLeft, scrollWidth, clientWidth } = scroller
    const hasOverflow = scrollWidth > clientWidth + 1

    if (!hasOverflow) {
      overlay.style.display = 'none'
      return
    }

    overlay.style.display = 'block'
    overlay.style.width = `${clientWidth}px`

    const thumbWidth = Math.max(18, (clientWidth * clientWidth) / scrollWidth)
    const maxThumbLeft = Math.max(0, clientWidth - thumbWidth)
    const maxScrollLeft = Math.max(1, scrollWidth - clientWidth)
    const thumbLeft = (scrollLeft / maxScrollLeft) * maxThumbLeft

    thumb.style.width = `${thumbWidth}px`
    thumb.style.transform = `translateX(${thumbLeft}px)`
  }, [])

  // Preview horizontal overlay scrollbar
  useEffect(() => {
    const scroller = previewScrollRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (previewScrollbarRafRef.current !== null) return
      previewScrollbarRafRef.current = window.requestAnimationFrame(() => {
        previewScrollbarRafRef.current = null
        updateHorizontalScrollbar(
          previewScrollRef.current,
          previewScrollbarOverlayRef.current,
          previewScrollbarThumbRef.current,
        )
      })
    }

    const onScroll = () => scheduleUpdate()
    const onResize = () => scheduleUpdate()

    scroller.addEventListener('scroll', onScroll)
    window.addEventListener('resize', onResize)

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleUpdate()) : null
    if (ro) ro.observe(scroller)
    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
      if (previewScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(previewScrollbarRafRef.current)
        previewScrollbarRafRef.current = null
      }
    }
  }, [formula, editValue, isEditing, updateHorizontalScrollbar])

  // Edit-field horizontal overlay scrollbar
  useEffect(() => {
    const scroller = editScrollRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (editScrollbarRafRef.current !== null) return
      editScrollbarRafRef.current = window.requestAnimationFrame(() => {
        editScrollbarRafRef.current = null
        updateHorizontalScrollbar(
          editScrollRef.current,
          editScrollbarOverlayRef.current,
          editScrollbarThumbRef.current,
        )
      })
    }

    const onScroll = () => scheduleUpdate()
    const onResize = () => scheduleUpdate()

    scroller.addEventListener('scroll', onScroll)
    window.addEventListener('resize', onResize)

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleUpdate()) : null
    if (ro) ro.observe(scroller)
    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
      if (editScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(editScrollbarRafRef.current)
        editScrollbarRafRef.current = null
      }
    }
  }, [dropdownPos, editValue, isEditing, updateHorizontalScrollbar])



  return (
    <div
      ref={internalWidgetRef}
      data-formelbox-root
      onMouseDown={() => {
        hasPointerInteractedRef.current = true
      }}
      onMouseEnter={(e) => {
        if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
        lastMousePosRef.current = { x: e.clientX, y: e.clientY }
        if (hoverLeaveTimeoutRef.current !== null) {
          clearTimeout(hoverLeaveTimeoutRef.current)
          hoverLeaveTimeoutRef.current = null
        }
        setHover(true)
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
          setHover(false)
          setShowSettings(false)
          setIsDragHandleHovered(false)
        }, 40)
      }}
      style={{
        width: '100%',
        position: 'relative',
        overflow: 'visible',
        zIndex: showSettings || showDesignSubmenu ? 10040 : 'auto',
      }}
    >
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
            onBgImageChange?.(dataUrl)
            onBgZoomChange?.(100)
            onBgPositionChange?.({ x: 50, y: 50 })
            // Close dropdown and reset hover after upload
            setShowSettings(false)
            setShowDesignSubmenu(false)
            setHoveredSymbolHint(null)
            setHover(false)
            setButtonHover(false)
            // Clear stale mouse position so syncHoverFromPointer doesn't re-activate hover
            lastMousePosRef.current = null
          }
          reader.readAsDataURL(file)
          e.target.value = ''
        }}
        style={{ display: 'none' }}
      />
      {/* Invisible hover zone in margin - keep wide hover area without triggering selection on click */}
      {showFloatingButtons && (
        <div
          ref={marginHoverRef}
          data-margin-hover="formelbox"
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
            setHover(true)
          }}
          onMouseLeave={(e) => {
            if (isPointerStillWithinHoverZone(e.clientX, e.clientY)) return
            const next = e.relatedTarget
            const widgetEl = containerRef.current
            const dragEl = dragHandleRef.current
            const settingsEl = settingsButtonRef.current
            if (
              (next instanceof Node && widgetEl?.contains(next)) ||
              (next instanceof Node && dragEl?.contains(next)) ||
              (next instanceof Node && settingsEl?.contains(next))
            ) {
              return
            }
            if (showSettings || showDesignSubmenu) return
            // Don't hide hover if comment box is hovered or active (focused/expanded)
            if (isCommentHovering || isCommentActive) return
            // Debounce hover leave
            if (hoverLeaveTimeoutRef.current !== null) clearTimeout(hoverLeaveTimeoutRef.current)
            hoverLeaveTimeoutRef.current = window.setTimeout(() => {
              hoverLeaveTimeoutRef.current = null
              if (showSettings || showDesignSubmenu) return
              setHover(false)
              setShowSettings(false)
              setIsDragHandleHovered(false)
            }, 40)
          }}
        />
      )}

      {/* Drag handle and settings - hide when editing */}
      {showFloatingButtons && (
        <>
          {/* Drag handle - left side (aligned with paragraph drag handle at -27px) */}
          {hoverState && (
            <div
              ref={dragHandleRef}
              data-drag-handle="true"
              draggable="true"
              aria-label={dragLabel}
              onPointerDown={(e) => {
                const ts = Date.now()
                document.documentElement.dataset.csLastDragHandleAt = String(ts)
                document.documentElement.dataset.csLastDragHandleWidget = 'formelbox'
                window.dispatchEvent(new CustomEvent('cs-widget-drag-handle-intent', {
                  detail: { at: ts, widget: 'formelbox' },
                }))
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 700
                e.stopPropagation()
                ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                suppressDragTooltipRef.current = true
                cancelTooltipClear()
                setHoveredSymbolHint(null)
                setHover(true)
                onDragMouseDown?.()
              }}
              onMouseDown={(e) => {
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 700
                e.stopPropagation()
                ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                suppressDragTooltipRef.current = true
                cancelTooltipClear()
                setHoveredSymbolHint(null)
                setHover(true)
                onDragMouseDown?.()
              }}
              onClick={(e) => {
                ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 320
                e.preventDefault()
                e.stopPropagation()
                ;(e.nativeEvent as Event).stopImmediatePropagation?.()
              }}
              onDragStart={(e) => {
                onDragStart?.(e)
              }}
              style={{
                position: 'absolute',
                top: 0,
                left: -27,
                width: 22,
                height: 26,
                background: isDragHandleHovered ? '#f5f5f5' : 'transparent',
                borderRadius: 8,
                cursor: 'grab',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'none',
                padding: 0,
                zIndex: 15,
              } as React.CSSProperties}
              onMouseEnter={(e) => {
                cancelTooltipClear()
                if (hoverLeaveTimeoutRef.current !== null) {
                  clearTimeout(hoverLeaveTimeoutRef.current)
                  hoverLeaveTimeoutRef.current = null
                }
                setButtonHover(false)
                setHover(true)
                setIsDragHandleHovered(true)
                const rect = e.currentTarget.getBoundingClientRect()
                setHoveredSymbolHint('Drag to move')
                setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
              }}
              onMouseLeave={(e) => {
                const next = e.relatedTarget as Node | null
                if (next instanceof Node && marginHoverRef.current?.contains(next)) {
                  setHover(true)
                }
                setIsDragHandleHovered(false)
                setHoveredSymbolHint(null)
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="8" cy="4" r="2" fill="#999"/>
                <circle cx="8" cy="12" r="2" fill="#999"/>
                <circle cx="8" cy="20" r="2" fill="#999"/>
                <circle cx="16" cy="4" r="2" fill="#999"/>
                <circle cx="16" cy="12" r="2" fill="#999"/>
                <circle cx="16" cy="20" r="2" fill="#999"/>
              </svg>
            </div>
          )}

          {/* Settings button - left of drag handle (drag at -27, this at -49) */}
          {hoverState && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: -49,
                zIndex: showSettings || showDesignSubmenu ? 10034 : 15,
              }}
            >
              {/* Hover bridge to drag handle (non-blocking) */}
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
                  // Check if dropdown fits when right-aligned (default)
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
                  if (next instanceof Node && dragHandleRef.current?.contains(next)) {
                    cancelTooltipClear()
                    if (settingsHoverTimeoutRef.current !== null) {
                      clearTimeout(settingsHoverTimeoutRef.current)
                      settingsHoverTimeoutRef.current = null
                    }
                    setIsSettingsLeavePending(false)
                    setShowDesignSubmenu(false)
                    setShowSettings(false)
                    setHover(true)
                    const dragRect = dragHandleRef.current?.getBoundingClientRect()
                    if (dragRect) {
                      setHoveredSymbolHint('Drag to move')
                      setTooltipPos({ x: dragRect.left + dragRect.width / 2, y: dragRect.top })
                    }
                    return
                  }
                  scheduleTooltipClear()
                  if (next instanceof Node && settingsDropdownRef.current?.contains(next)) return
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
                    data-formelbox-dropdown
                    style={{
                      position: 'absolute',
                      top: 23,
                      ...(dropdownAlign === 'right' ? { right: -22 } : { left: 0 }),
                      width: dropdownAlign === 'right' ? 126 : 86,
                      height: 6,
                      zIndex: 10030,
                    }}
                      onMouseEnter={() => {
                        handleSettingsEnter()
                      }}
                    onMouseLeave={(e) => {
                      const next = e.relatedTarget as Node | null
                      if (next instanceof Node && (settingsDropdownRef.current?.contains(next) || settingsButtonRef.current?.contains(next))) return
                      handleSettingsLeave()
                    }}
                  />
                  <div
                    data-formelbox-dropdown
                    ref={settingsDropdownRef}
                    style={{
                      position: 'absolute',
                      top: 29,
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
                    onMouseEnter={() => {
                      handleSettingsEnter()
                    }}
                    onMouseLeave={(e) => {
                      const next = e.relatedTarget
                      if (next instanceof Element && next.closest('[data-formelbox-dropdown]')) return
                      if (next instanceof Node && settingsButtonRef.current?.contains(next)) return
                      handleSettingsLeave()
                    }}
                  >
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
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="2" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="2" fill="none"/>
                        <path d="M8 7h8M8 7l4 5-4 5h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                      </svg>
                    </span>
                    Formula
                  </div>
                  <div style={{ height: 1, background: '#f0f0f0', margin: '2px 10px 2px' }} />
                  <div style={{ padding: '0 6px 2px' }}>
                    {/* Kommentieren */}
                    <button
                      onMouseDown={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      }}
                      onClick={() => { onCommentWidget?.(); setShowSettings(false); setShowDesignSubmenu(false); requestAnimationFrame(syncHoverFromPointer) }}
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
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                        setShowDesignSubmenu(false)
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent'
                      }}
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
                          {/* Hover bridge to submenu - spans gap between parent dropdown and submenu */}
                          <div
                            data-formelbox-dropdown
                            onMouseEnter={() => {
                              setShowDesignSubmenu(true)
                            }}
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
                            data-formelbox-dropdown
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
                              onMouseEnter={() => {
                                setShowDesignSubmenu(true)
                              }}
                            onMouseLeave={(e) => {
                              // Check if mouse moved to the parent dropdown or widget area
                              const related = e.relatedTarget as HTMLElement | null
                              const isMovingToDropdown = related?.closest?.('[data-formelbox-dropdown]')
                              const isMovingToWidget = related?.closest?.('[data-formelbox-root]')
                              if (!isMovingToDropdown && !isMovingToWidget) {
                                // Mouse left to outside - close everything
                                logMenuDebug('submenu-leave-close-all', {
                                  branch: 'outside',
                                  relatedTag: related?.tagName ?? null,
                                })
                                setShowDesignSubmenu(false)
                                setShowSettings(false)
                                setHoveredSymbolHint(null)
                                setHover(false)
                                requestAnimationFrame(syncHoverFromPointer)
                              } else if (!isMovingToDropdown) {
                                // Mouse moved to widget but not dropdown - close menus
                                logMenuDebug('submenu-leave-close-all', {
                                  branch: 'to-widget',
                                  relatedTag: related?.tagName ?? null,
                                })
                                setShowDesignSubmenu(false)
                                setShowSettings(false)
                                setHoveredSymbolHint(null)
                                requestAnimationFrame(syncHoverFromPointer)
                              } else {
                                // Mouse moved to parent dropdown - just close submenu
                                logMenuDebug('submenu-leave-close-submenu-only', {
                                  relatedTag: related?.tagName ?? null,
                                })
                                setShowDesignSubmenu(false)
                                setHoveredSymbolHint(null)
                                requestAnimationFrame(syncHoverFromPointer)
                              }
                            }}
                          >
                            {/* Solid Colors */}
                            <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Colors</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4, marginBottom: 4 }}>
                              {FORMELBOX_PASTEL_COLORS.map((color) => {
                                const isSelected = bgColor === color && !bgPresetId
                                return (
                                  <button
                                    key={color}
                                    onClick={() => {
                                      onBgColorChange?.(color)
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
                                      onBgPresetChange?.(preset.id, preset.css)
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
                                    {/* Play indicator for animated presets */}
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

                            {/* Image Upload */}
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 0, marginBottom: 3 }}>
                              <span style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Image</span>
                              {bgImage && <span style={{ fontSize: 8, fontWeight: 400, color: '#888', letterSpacing: '0.3px' }}>&nbsp;(Ziehen zum Positionieren)</span>}
                            </div>
                            {bgImage ? (
                              <div style={{ position: 'relative' }}>
                                {/* Image preview with drag to position */}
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
                                    // Ignore if clicking on buttons
                                    if ((e.target as HTMLElement).closest('button')) {
                                      return
                                    }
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
                                          onBgPositionChange?.({ x: newX, y: newY })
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
                                      // If no movement, treat as click to change image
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
                                      onMouseDown={(e) => { e.stopPropagation(); onBgZoomChange?.(Math.max(50, bgZoom - 10)) }}
                                      style={{
                                        width: 18,
                                        height: 18,
                                        border: '1px solid rgba(0,0,0,0.3)',
                                        background: 'rgba(255,255,255,0.9)',
                                        borderRadius: 3,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: 0,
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
                                      onMouseDown={(e) => { e.stopPropagation(); onBgZoomChange?.(Math.min(200, bgZoom + 10)) }}
                                      style={{
                                        width: 18,
                                        height: 18,
                                        border: '1px solid rgba(0,0,0,0.3)',
                                        background: 'rgba(255,255,255,0.9)',
                                        borderRadius: 3,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: 0,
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
                                        onBgImageChange?.(null)
                                        setShowDesignSubmenu(false)
                                        setShowSettings(false)
                                        setHoveredSymbolHint(null)
                                        requestAnimationFrame(syncHoverFromPointer)
                                      }}
                                      style={{
                                        width: 18,
                                        height: 18,
                                        border: '1px solid rgba(0,0,0,0.3)',
                                        background: 'rgba(255,255,255,0.9)',
                                        borderRadius: 3,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: 0,
                                        transition: 'background 0.15s ease',
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.background = '#fca5a5'
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'rgba(255,255,255,0.9)'
                                      }}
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
                                onClick={() => {
                                  bgFileInputRef.current?.click()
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
                          </div>
                        </>
                      )}
                    </div>

                    <div style={{ height: 1, background: '#f0f0f0', margin: '2px 0' }} />

                    {/* Duplizieren */}
                    <button
                      onClick={() => { onDuplicateWidget?.(); setShowSettings(false); setShowDesignSubmenu(false); requestAnimationFrame(syncHoverFromPointer) }}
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
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                        setShowDesignSubmenu(false)
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <span style={{ opacity: 0.7 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16V4a2 2 0 0 1 2-2h12"/></svg>
                      </span>
                      Duplicate
                    </button>

                    {/* Ausschneiden */}
                    <button
                      onClick={async () => {
                        setShowSettings(false); setShowDesignSubmenu(false)
                        await onCutWidget?.()
                        // Suppress hover for 500ms (same pattern as FloatingButtons.resyncHoverAfterDelete)
                        delete document.documentElement.dataset.csWidgetHoverLock
                        delete document.documentElement.dataset.csWidgetHoverOwner
                        delete document.documentElement.dataset.csWidgetMenuOpen
                        delete document.documentElement.dataset.csWidgetMenuOwner
                        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', { detail: { locked: false, owner: null } }))
                        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', { detail: { locked: false, owner: null } }))
                        const suppressUntil = Date.now() + 500
                        ;(window as any).__csSuppressWidgetHoverUntil = suppressUntil
                        window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
                        const mx = (window as any)._lastMouseX; const my = (window as any)._lastMouseY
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
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                        setShowDesignSubmenu(false)
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <span style={{ opacity: 0.7 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
                      </span>
                      Cut
                    </button>

                    {/* Löschen */}
                    <button
                      onClick={async () => {
                        setShowSettings(false); setShowDesignSubmenu(false)
                        await onDelete?.()
                        // Suppress hover for 500ms (same pattern as FloatingButtons.resyncHoverAfterDelete)
                        delete document.documentElement.dataset.csWidgetHoverLock
                        delete document.documentElement.dataset.csWidgetHoverOwner
                        delete document.documentElement.dataset.csWidgetMenuOpen
                        delete document.documentElement.dataset.csWidgetMenuOwner
                        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', { detail: { locked: false, owner: null } }))
                        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', { detail: { locked: false, owner: null } }))
                        const suppressUntil = Date.now() + 500
                        ;(window as any).__csSuppressWidgetHoverUntil = suppressUntil
                        window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
                        const mx = (window as any)._lastMouseX; const my = (window as any)._lastMouseY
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

      {/* Main box - click to edit */}
      <div
        ref={mainBoxRef}
        onMouseDownCapture={(e) => {
          // Only prevent default when not editing - allow text selection in edit mode
          if (!isEditing) {
            e.preventDefault()
          }
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (!isEditing) {
            e.preventDefault()
            if (Date.now() < suppressOpenUntilRef.current) {
              return
            }
            openEditor()
          }
        }}
        onMouseDown={(e) => {
          e.stopPropagation()
          // Only prevent default when not editing - allow text selection in edit mode
          if (!isEditing) {
            e.preventDefault()
          }
        }}
        style={{
          position: 'relative',
          width: '100%',
          minHeight: 32,
          borderRadius: FORMELBOX_DIMENSIONS.borderRadius,
          padding: '8px 12px',
          cursor: isEditing ? 'default' : 'pointer',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            zIndex: 12,
          }}
          onMouseEnter={(e) => {
            if (!hasFormulaText) {
              const rect = e.currentTarget.getBoundingClientRect()
              setCopyDisabledTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
              return
            }
            setIsCopyButtonHovered(true)
            setCopyDisabledTooltipPos(null)
          }}
          onMouseLeave={() => {
            setIsCopyButtonPressed(false)
            setIsCopyButtonHovered(false)
            setCopyDisabledTooltipPos(null)
          }}
        >
          <button
            aria-label={copyLabel}
            disabled={!hasFormulaText}
            onMouseDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              if (!hasFormulaText) return
              setIsCopyButtonPressed(true)
            }}
            onMouseUp={(e) => {
              e.stopPropagation()
              setIsCopyButtonPressed(false)
            }}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              void handleCopyFormula()
            }}
            style={{
              height: 21,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              padding: '0 8px',
              borderRadius: 4,
              border: !hasFormulaText ? '1px solid #e4e4e4' : 'none',
              background: !hasFormulaText
                ? '#fafafa'
                : isCopyButtonHovered
                  ? '#1a1c1b'
                  : hoverState
                    ? '#2C2F2E'
                    : 'rgba(44,47,46,0.6)',
              color: !hasFormulaText
                ? '#b7b7b7'
                : hoverState
                  ? '#fff'
                  : 'rgba(255,255,255,0.88)',
              fontSize: 10,
              lineHeight: '10px',
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              fontWeight: 400,
              cursor: !hasFormulaText ? 'not-allowed' : 'pointer',
              transform: isCopyButtonPressed ? 'scale(0.98)' : 'scale(1)',
              opacity: !hasFormulaText ? 1 : hoverState ? 1 : 0.8,
              transition: 'transform 0.1s ease',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
              <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Copy
          </button>
        </div>

        {commentId && (
          <div
            className="formelbox-comment-line"
            style={{
              position: 'absolute',
              top: 0,
              right: -10,
              width: 3,
              height: '100%',
              background: '#FDE68A', // medium yellow - static
              borderRadius: 2,
              pointerEvents: 'none',
              transition: 'background 0.15s ease',
            }}
          />
        )}
        {/* Drag/selection highlight - overlay on top of everything */}
        {(dragHighlightActive || selectionHighlightActive) && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              boxShadow: 'inset 0 0 0 2px #5c5e60',
              borderRadius: 0,
              pointerEvents: 'none',
              zIndex: 10,
            }}
          />
        )}
        <div
          className="formelbox-selection-border"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            boxShadow: 'inset 0 0 0 2px #5c5e60',
            borderRadius: 0,
            pointerEvents: 'none',
            zIndex: 10,
          }}
        />

        {/* Animated backgrounds for lava and breathe presets */}
        {!bgImage && bgPresetId === 'lava' && (
          <div style={{ position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, zIndex: 0 }}>
            <LavaLampBg />
          </div>
        )}
        {!bgImage && bgPresetId === 'breathe' && (
          <div style={{ position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, zIndex: 0 }}>
            <FloatingOrbsBg />
          </div>
        )}

        {/* Design background - permanent, inside corners with inset */}
        {(bgColor || bgImage || presetCss) && bgPresetId !== 'lava' && bgPresetId !== 'breathe' && (
          <div
            style={{
              position: 'absolute',
              top: 4,
              left: 4,
              right: 4,
              bottom: 4,
              backgroundImage: bgImage
                ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`
                : (bgColor?.startsWith('linear-gradient') || bgColor?.startsWith('radial-gradient')
                  ? bgColor
                  : (presetCss?.startsWith('linear-gradient') || presetCss?.startsWith('radial-gradient') ? presetCss : undefined)),
              backgroundColor: bgColor && !bgColor.startsWith('linear-gradient') && !bgColor.startsWith('radial-gradient')
                ? bgColor
                : (presetCss && !presetCss.startsWith('linear-gradient') && !presetCss.startsWith('radial-gradient') ? presetCss : undefined),
              backgroundSize: bgImage ? `${bgZoom}%` : bgPresetId === 'shimmer' ? '300% 100%' : bgPresetId === 'drift' ? '400% 400%' : 'cover',
              backgroundPosition: bgImage ? `${bgPosition.x}% ${bgPosition.y}%` : undefined,
              backgroundRepeat: bgImage ? 'no-repeat' : undefined,
              animation: !bgImage ? FORMELBOX_BG_PRESETS.find(p => p.id === bgPresetId)?.animation : undefined,
              borderRadius: 4,
              zIndex: 0,
            }}
          />
        )}

        {/* Hover darkening overlay - on top of design background */}
        {(bgColor || bgImage || presetCss || bgPresetId === 'lava' || bgPresetId === 'breathe') && (hoverState || dragHighlightActive) && (
          <div
            style={{
              position: 'absolute',
              top: 4,
              left: 4,
              right: 4,
              bottom: 4,
              background: 'rgba(0, 0, 0, 0.06)',
              borderRadius: 4,
              pointerEvents: 'none',
              transition: 'opacity 0.15s ease',
              zIndex: 1,
            }}
          />
        )}

        {/* Hover background (gray) - only when no design is set */}
        {!bgColor && !bgImage && bgPresetId !== 'lava' && bgPresetId !== 'breathe' && (hoverState || dragHighlightActive) && (
          <div
            style={{
              position: 'absolute',
              top: 4,
              left: 4,
              right: 4,
              bottom: 4,
              background: FORMELBOX_COLORS.background,
              borderRadius: 4,
              transition: 'opacity 0.15s ease',
              zIndex: 0,
            }}
          />
        )}

        {/* Corner marks - always visible */}
        <>
          {/* Top-left corner */}
          <div style={{ position: 'absolute', top: 0, left: 0, width: cornerSize, height: cornerThickness, background: FORMELBOX_COLORS.border }} />
          <div style={{ position: 'absolute', top: 0, left: 0, width: cornerThickness, height: cornerSize, background: FORMELBOX_COLORS.border }} />
          {/* Top-right corner */}
          <div style={{ position: 'absolute', top: 0, right: 0, width: cornerSize, height: cornerThickness, background: FORMELBOX_COLORS.border }} />
          <div style={{ position: 'absolute', top: 0, right: 0, width: cornerThickness, height: cornerSize, background: FORMELBOX_COLORS.border }} />
          {/* Bottom-left corner */}
          <div style={{ position: 'absolute', bottom: 0, left: 0, width: cornerSize, height: cornerThickness, background: FORMELBOX_COLORS.border }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, width: cornerThickness, height: cornerSize, background: FORMELBOX_COLORS.border }} />
          {/* Bottom-right corner */}
          <div style={{ position: 'absolute', bottom: 0, right: 0, width: cornerSize, height: cornerThickness, background: FORMELBOX_COLORS.border }} />
          <div style={{ position: 'absolute', bottom: 0, right: 0, width: cornerThickness, height: cornerSize, background: FORMELBOX_COLORS.border }} />
        </>

        {/* Formula preview - minimal, shows live editValue when editing */}
        <div style={{ height: 65, position: 'relative', zIndex: 2 }}>
          <div
            ref={previewScrollRef}
            className="formelbox-scroll-area"
            style={{
              height: '100%',
              display: 'block',
              position: 'relative',
              paddingTop: 17.5,
              paddingBottom: 8,
              overflowX: 'auto',
              overflowY: 'hidden',
              whiteSpace: 'nowrap',
            }}
          >
            <div style={{ display: 'inline-block', minWidth: '100%', width: 'fit-content' }}>
              <FormulaPreview formula={isEditing ? editValue : formula} minimal />
            </div>
          </div>

          <div
            ref={previewScrollbarOverlayRef}
            style={{
              position: 'absolute',
              left: 0,
              bottom: -1,
              height: 3,
              width: 0,
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 13,
              display: 'none',
            }}
          >
            <div
              ref={previewScrollbarThumbRef}
              style={{
                position: 'absolute',
                left: 0,
                bottom: 0,
                width: 0,
                height: 3,
                borderRadius: 2,
                background: 'rgba(0, 0, 0, 0.15)',
                transform: 'translateX(0px)',
                willChange: 'transform,width',
              }}
            />
          </div>
        </div>
      </div>

      {/* Editor dropdown - rendered via portal into editorWrapper for sticky scroll (see STICKY-SCROLL.md) */}
      {isEditing && dropdownPos && portalTarget && createPortal(
        <div
          ref={dropdownRef}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: dropdownPos.top,
            left: dropdownPos.left,
            width: dropdownPos.width,
            background: '#fff',
            border: '1px solid #e0e0e0',
            borderRadius: 10,
            padding: 10,
            boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
            zIndex: 10001, // Above floating toolbar (9999)
            opacity: 0,
            transform: 'scale(0.96)',
            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
          }}
        >
          {/* Single row: input + buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Input with horizontal scroll */}
            <div style={{ flex: 1, minWidth: 0, height: 65, position: 'relative' }}>
              <div
                ref={editScrollRef}
                className="formelbox-scroll-area"
                style={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  paddingTop: 0,
                  boxSizing: 'border-box',
                  overflowX: 'auto',
                  overflowY: 'hidden',
                }}
              >
                <div style={{ display: 'inline-block', minWidth: '100%', width: 'fit-content' }}>
                  <input
                    ref={textareaRef}
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    placeholder="Enter a formula..."
                    size={Math.max(editValue.length + 1, 20)}
                    style={{
                      minWidth: '100%',
                      border: 'none',
                      padding: '0',
                      fontFamily: 'monospace',
                      fontSize: 13,
                      lineHeight: '20px',
                      color: FORMELBOX_COLORS.text,
                      background: 'transparent',
                      outline: 'none',
                      userSelect: 'text',
                      WebkitUserSelect: 'text',
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation()
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        saveChanges()
                      }
                      if (e.key === 'Escape') {
                        cancelEditing()
                      }
                    }}
                  />
                </div>
              </div>

              <div
                ref={editScrollbarOverlayRef}
                style={{
                  position: 'absolute',
                  left: 0,
                  bottom: -8,
                  height: 3,
                  width: 0,
                  overflow: 'hidden',
                  pointerEvents: 'none',
                  zIndex: 13,
                  display: 'none',
                }}
              >
                <div
                  ref={editScrollbarThumbRef}
                  style={{
                    position: 'absolute',
                    left: 0,
                    bottom: 0,
                    width: 0,
                    height: 3,
                    borderRadius: 2,
                    background: 'rgba(0, 0, 0, 0.15)',
                    transform: 'translateX(0px)',
                    willChange: 'transform,width',
                  }}
                />
              </div>
            </div>

            {/* Symbols button + Fertig wrapper for dropdown alignment */}
            <div
              style={{ position: 'relative', flexShrink: 0, display: 'flex', gap: 6 }}
            >
              {/* Symbols button with hover zone */}
              <div
                style={{ position: 'relative' }}
                onMouseEnter={() => setShowSymbols(true)}
                onMouseLeave={() => setShowSymbols(false)}
              >
                <button
                  style={{
                    padding: '5px 8px',
                    fontSize: 11,
                    fontWeight: 500,
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    background: showSymbols ? '#f0f0f0' : 'transparent',
                    border: '1px solid #e0e0e0',
                    borderRadius: 5,
                    color: '#666',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <span style={{ fontSize: 12 }}>∑</span>
                  <svg width="8" height="8" viewBox="0 0 10 10" style={{ transform: showSymbols ? 'rotate(0)' : 'rotate(180deg)', transition: 'transform 0.15s ease' }}>
                    <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>

                {/* Hover bridge to dropdown */}
                {showSymbols && (
                  <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: -60,
                    right: -60,
                    height: 8,
                    background: 'transparent',
                  }} />
                )}
              </div>

              {/* Save button */}
              <button
                onClick={(e) => { e.stopPropagation(); saveChanges() }}
                onMouseDown={(e) => e.stopPropagation()}
                style={{
                  padding: '5px 10px',
                  fontSize: 11,
                  fontWeight: 500,
                  fontFamily: 'Satoshi, Inter Variable, system-ui',
                  background: '#2C2F2E',
                  border: 'none',
                  borderRadius: 5,
                  color: '#fff',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                  letterSpacing: '0.02em',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#1a1c1b' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#2C2F2E' }}
              >
                Done
              </button>

              {/* Symbols dropdown - right-aligned with Fertig */}
              {showSymbols && (
                <div
                  onMouseEnter={() => setShowSymbols(true)}
                  onMouseLeave={() => setShowSymbols(false)}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    right: 0,
                    background: '#fff',
                    border: '1px solid #e0e0e0',
                    borderRadius: 8,
                    padding: 8,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    zIndex: 101,
                    width: 220,
                    opacity: 0,
                    transform: 'scale(0.96)',
                    animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                  }}
                >
                  <div
                    className="formelbox-symbols-scroll"
                    style={{
                      maxHeight: 200,
                      overflowY: 'auto',
                      overflowX: 'hidden',
                      position: 'relative',
                      width: 'calc(100% + 6px)',
                      marginRight: -6,
                      paddingRight: 6,
                    }}
                  >
                    {/* Grundrechenarten */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Arithmetic</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: '+', latex: '+', hint: 'Plus' },
                      { label: '−', latex: '-', hint: 'Minus' },
                      { label: '×', latex: '\\times', hint: 'Multiply' },
                      { label: '÷', latex: '\\div', hint: 'Divide' },
                      { label: '·', latex: '\\cdot', hint: 'Dot product' },
                      { label: '±', latex: '\\pm', hint: 'Plus or minus' },
                      { label: '=', latex: '=', hint: 'Equals' },
                      { label: '≠', latex: '\\neq', hint: 'Not equal' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Vergleiche */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Comparisons</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: '<', latex: '<', hint: 'Less than' },
                      { label: '>', latex: '>', hint: 'Greater than' },
                      { label: '≤', latex: '\\leq', hint: 'Less than or equal' },
                      { label: '≥', latex: '\\geq', hint: 'Greater than or equal' },
                      { label: '≈', latex: '\\approx', hint: 'Approximately' },
                      { label: '≪', latex: '\\ll', hint: 'Much less' },
                      { label: '≫', latex: '\\gg', hint: 'Much greater' },
                      { label: '∝', latex: '\\propto', hint: 'Proportional' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Potenzen & Wurzeln */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Powers & roots</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: 'x²', latex: '^{2}', hint: 'Squared' },
                      { label: 'x³', latex: '^{3}', hint: 'Cubed' },
                      { label: 'xⁿ', latex: '^{}', hint: 'Power' },
                      { label: 'x₂', latex: '_{}', hint: 'Index' },
                      { label: '√', latex: '\\sqrt{}', hint: 'Root' },
                      { label: '∛', latex: '\\sqrt[3]{}', hint: 'Cube root' },
                      { label: 'ⁿ√', latex: '\\sqrt[]{}', hint: 'n-te Wurzel' },
                      { label: '⅟', latex: '\\frac{}{}', hint: 'Fraction' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Griechische Buchstaben */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Greek</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: 'α', latex: '\\alpha', hint: 'Alpha' },
                      { label: 'β', latex: '\\beta', hint: 'Beta' },
                      { label: 'γ', latex: '\\gamma', hint: 'Gamma' },
                      { label: 'δ', latex: '\\delta', hint: 'Delta' },
                      { label: 'ε', latex: '\\epsilon', hint: 'Epsilon' },
                      { label: 'ζ', latex: '\\zeta', hint: 'Zeta' },
                      { label: 'η', latex: '\\eta', hint: 'Eta' },
                      { label: 'θ', latex: '\\theta', hint: 'Theta' },
                      { label: 'κ', latex: '\\kappa', hint: 'Kappa' },
                      { label: 'λ', latex: '\\lambda', hint: 'Lambda' },
                      { label: 'μ', latex: '\\mu', hint: 'My' },
                      { label: 'ν', latex: '\\nu', hint: 'Ny' },
                      { label: 'ξ', latex: '\\xi', hint: 'Xi' },
                      { label: 'π', latex: '\\pi', hint: 'Pi' },
                      { label: 'ρ', latex: '\\rho', hint: 'Rho' },
                      { label: 'σ', latex: '\\sigma', hint: 'Sigma' },
                      { label: 'τ', latex: '\\tau', hint: 'Tau' },
                      { label: 'φ', latex: '\\phi', hint: 'Phi' },
                      { label: 'χ', latex: '\\chi', hint: 'Chi' },
                      { label: 'ψ', latex: '\\psi', hint: 'Psi' },
                      { label: 'ω', latex: '\\omega', hint: 'Omega' },
                      { label: 'Γ', latex: '\\Gamma', hint: 'Gamma groß' },
                      { label: 'Δ', latex: '\\Delta', hint: 'Delta groß' },
                      { label: 'Θ', latex: '\\Theta', hint: 'Theta groß' },
                      { label: 'Λ', latex: '\\Lambda', hint: 'Lambda groß' },
                      { label: 'Π', latex: '\\Pi', hint: 'Pi groß' },
                      { label: 'Σ', latex: '\\Sigma', hint: 'Sigma groß' },
                      { label: 'Φ', latex: '\\Phi', hint: 'Phi groß' },
                      { label: 'Ψ', latex: '\\Psi', hint: 'Psi groß' },
                      { label: 'Ω', latex: '\\Omega', hint: 'Omega groß' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Analysis */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Analysis</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: '∑', latex: '\\sum_{}^{}', hint: 'Sum' },
                      { label: '∏', latex: '\\prod_{}^{}', hint: 'Product' },
                      { label: '∫', latex: '\\int_{}^{}', hint: 'Integral' },
                      { label: '∮', latex: '\\oint', hint: 'Contour integral' },
                      { label: 'lim', latex: '\\lim_{}', hint: 'Limit' },
                      { label: '∂', latex: '\\partial', hint: 'Partial derivative' },
                      { label: '∇', latex: '\\nabla', hint: 'Nabla' },
                      { label: '∞', latex: '\\infty', hint: 'Infinity' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Funktionen */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Functions</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: 'sin', latex: '\\sin', hint: 'Sine' },
                      { label: 'cos', latex: '\\cos', hint: 'Cosine' },
                      { label: 'tan', latex: '\\tan', hint: 'Tangent' },
                      { label: 'cot', latex: '\\cot', hint: 'Cotangent' },
                      { label: 'sec', latex: '\\sec', hint: 'Secant' },
                      { label: 'csc', latex: '\\csc', hint: 'Cosecant' },
                      { label: 'arcsin', latex: '\\arcsin', hint: 'Arcsine' },
                      { label: 'arccos', latex: '\\arccos', hint: 'Arccosine' },
                      { label: 'arctan', latex: '\\arctan', hint: 'Arctangent' },
                      { label: 'sinh', latex: '\\sinh', hint: 'Hyperbolic sine' },
                      { label: 'cosh', latex: '\\cosh', hint: 'Hyperbolic cosine' },
                      { label: 'tanh', latex: '\\tanh', hint: 'Hyperbolic tangent' },
                      { label: 'log', latex: '\\log', hint: 'Logarithm' },
                      { label: 'ln', latex: '\\ln', hint: 'Natural log' },
                      { label: 'exp', latex: '\\exp', hint: 'Exponential' },
                      { label: 'max', latex: '\\max', hint: 'Maximum' },
                      { label: 'min', latex: '\\min', hint: 'Minimum' },
                      { label: 'det', latex: '\\det', hint: 'Determinant' },
                      { label: 'e', latex: 'e', hint: 'Euler' },
                      { label: 'i', latex: 'i', hint: 'Imaginary' },
                      { label: '%', latex: '\\%', hint: 'Percent' },
                      { label: '…', latex: '\\ldots', hint: 'Dots' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Zahlenmengen */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Number sets</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: 'ℕ', latex: '\\mathbb{N}', hint: 'Natural numbers' },
                      { label: 'ℤ', latex: '\\mathbb{Z}', hint: 'Integers' },
                      { label: 'ℚ', latex: '\\mathbb{Q}', hint: 'Rationals' },
                      { label: 'ℝ', latex: '\\mathbb{R}', hint: 'Reals' },
                      { label: 'ℂ', latex: '\\mathbb{C}', hint: 'Complex numbers' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Mengen & Logik */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sets & logic</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: '∈', latex: '\\in', hint: 'Element of' },
                      { label: '∉', latex: '\\notin', hint: 'Not an element' },
                      { label: '⊂', latex: '\\subset', hint: 'Subset' },
                      { label: '⊆', latex: '\\subseteq', hint: 'Subset or equal' },
                      { label: '⊃', latex: '\\supset', hint: 'Superset' },
                      { label: '⊇', latex: '\\supseteq', hint: 'Superset or equal' },
                      { label: '∪', latex: '\\cup', hint: 'Union' },
                      { label: '∩', latex: '\\cap', hint: 'Intersection' },
                      { label: '∖', latex: '\\setminus', hint: 'Difference' },
                      { label: '∅', latex: '\\emptyset', hint: 'Empty set' },
                      { label: '∀', latex: '\\forall', hint: 'For all' },
                      { label: '∃', latex: '\\exists', hint: 'Exists' },
                      { label: '¬', latex: '\\neg', hint: 'Negation' },
                      { label: '∧', latex: '\\land', hint: 'And' },
                      { label: '∨', latex: '\\lor', hint: 'Or' },
                      { label: '≡', latex: '\\equiv', hint: 'Identical' },
                      { label: '∴', latex: '\\therefore', hint: 'Therefore' },
                      { label: '⊕', latex: '\\oplus', hint: 'Direct sum' },
                      { label: '⊗', latex: '\\otimes', hint: 'Tensor product' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Geometrie */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Geometry</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2, marginBottom: 8 }}>
                    {[
                      { label: '⊥', latex: '\\perp', hint: 'Perpendicular' },
                      { label: '∥', latex: '\\parallel', hint: 'Parallel' },
                      { label: '∠', latex: '\\angle', hint: 'Angle' },
                      { label: '△', latex: '\\triangle', hint: 'Triangle' },
                      { label: '□', latex: '\\square', hint: 'Square' },
                      { label: '○', latex: '\\circ', hint: 'Circle' },
                      { label: '≅', latex: '\\cong', hint: 'Congruent' },
                      { label: '∼', latex: '\\sim', hint: 'Similar' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>

                    {/* Pfeile & Klammern */}
                    <div style={{ fontSize: 9, fontWeight: 500, color: '#888', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Arrows & brackets</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 2 }}>
                    {[
                      { label: '→', latex: '\\rightarrow', hint: 'Right arrow' },
                      { label: '←', latex: '\\leftarrow', hint: 'Left arrow' },
                      { label: '↔', latex: '\\leftrightarrow', hint: 'Double arrow' },
                      { label: '⇒', latex: '\\Rightarrow', hint: 'Implies' },
                      { label: '⇔', latex: '\\Leftrightarrow', hint: 'Equivalent' },
                      { label: '↦', latex: '\\mapsto', hint: 'Mapping' },
                      { label: '()', latex: '\\left(  \\right)', hint: 'Parentheses' },
                      { label: '[]', latex: '\\left[  \\right]', hint: 'Brackets' },
                      { label: '{}', latex: '\\left\\{  \\right\\}', hint: 'Braces' },
                      { label: '||', latex: '\\left|  \\right|', hint: 'Absolute value' },
                      { label: '⟨⟩', latex: '\\langle  \\rangle', hint: 'Bra-ket' },
                      { label: '°', latex: '^{\\circ}', hint: 'Degrees' },
                      { label: '†', latex: '^{\\dagger}', hint: 'Adjoint' },
                      { label: 'ℏ', latex: '\\hbar', hint: 'h-quer' },
                    ].map((sym) => (
                      <button
                        key={sym.latex + sym.label}
                        onClick={() => {
                          setEditValue(prev => prev + sym.latex)
                          textareaRef.current?.focus()
                        }}
                        onMouseEnter={(e) => {
                          setHoveredSymbolHint(sym.hint)
                          const rect = e.currentTarget.getBoundingClientRect()
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                          e.currentTarget.style.background = '#f0f0f0'
                          e.currentTarget.style.borderColor = '#e0e0e0'
                        }}
                        onMouseLeave={(e) => {
                          setHoveredSymbolHint(null)
                          e.currentTarget.style.background = '#fafafa'
                          e.currentTarget.style.borderColor = '#f0f0f0'
                        }}
                        style={{
                          padding: '4px 0',
                          fontSize: 11,
                          fontFamily: 'system-ui',
                          background: '#fafafa',
                          border: '1px solid #f0f0f0',
                          borderRadius: 3,
                          width: '100%',
                          color: '#2C2F2E',
                          cursor: 'pointer',
                          transition: 'all 0.1s ease',
                        }}
                      >
                        {sym.label}
                      </button>
                    ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>,
        portalTarget
      )}

      {/* Click shield over main box to prevent ProseMirror selection on close click */}
      {isEditing && mainBoxRect && portalTarget && createPortal(
        <div
          style={{
            position: 'absolute',
            top: mainBoxRect.top,
            left: mainBoxRect.left,
            width: mainBoxRect.width,
            height: mainBoxRect.height,
            zIndex: 90,
            background: 'transparent',
            pointerEvents: 'auto',
          }}
          onMouseDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            saveChanges()
          }}
        />,
        portalTarget
      )}

      {/* Tooltip as separate portal - uses fixed positioning since it follows mouse */}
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

      {copyDisabledTooltipPos && !hasFormulaText && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: copyDisabledTooltipPos.y - 3,
            left: copyDisabledTooltipPos.x,
            transform: 'translate(-50%, -100%)',
            background: '#2C2F2E',
            color: '#fff',
            fontSize: 11,
            fontWeight: 400,
            fontFamily: 'Satoshi, Inter Variable, system-ui',
            padding: '6px 10px',
            borderRadius: 6,
            whiteSpace: 'nowrap',
            zIndex: 100001,
            boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
            pointerEvents: 'none',
          }}
        >
          Enter a formula to copy
        </div>,
        document.body
      )}

      {isCopyToastVisible && copyToastPos && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            left: copyToastPos.x,
            top: copyToastPos.y,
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
    </div>
  )
}
