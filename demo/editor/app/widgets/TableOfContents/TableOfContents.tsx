import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from 'react-dom'
import { FORMELBOX_COLORS, FORMELBOX_PASTEL_COLORS, FORMELBOX_BG_PRESETS, FORMELBOX_COLOR_LABELS } from "../Formelbox/constants"

const LEFT_MARGIN_HOVER_RIGHT_SHIFT_PX = 36

// === TYPES ===
interface HeadingEntry {
  id: string
  text: string
  level: number
  pos: number
}

// Floating Orbs Background Component (Orbs)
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
  ]

  const getScrollOffset = (path: { x: number[]; y: number[] }) => {
    const x = path.x[1] * scrollProgress
    const y = path.y[1] * scrollProgress
    return { x, y }
  }

  return (
    <div ref={containerRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #f0f4f8 0%, #f7f9fc 50%, #f4f6fa 100%)', borderRadius: 6 }}>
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
  <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #ddd5e8 0%, #d5dded 50%, #e8d8e0 100%)', borderRadius: 6 }}>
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

interface TableOfContentsProps {
  editor: any
  onDeleteWidget: () => void
  onDragStart?: (e: React.DragEvent) => void
  onDragMouseDown?: () => void
  selected?: boolean
  commentId?: string | null
  onCommentWidget?: () => void
  onCopyWidget?: () => void
  onDuplicateWidget?: () => void
  onCutWidget?: () => void
  bgColor?: string
  bgPresetId?: string
  bgImage?: string
  bgZoom?: number
  bgPosition?: { x: number; y: number }
  onBgColorChange?: (color: string) => void
  onBgPresetChange?: (presetId: string, css: string) => void
  onBgImageChange?: (imageDataUrl: string) => void
  onBgZoomChange?: (zoom: number) => void
  onBgPositionChange?: (position: { x: number; y: number }) => void
}

// === CONSTANTS ===
const LEVEL_INDENT: Record<number, number> = {
  1: 0,
  2: 6,
  3: 12,
  4: 18,
  5: 24,
  6: 30,
  7: 34,
}

const LEVEL_FONT_SIZE: Record<number, number> = {
  1: 14,
  2: 13,
  3: 12,
  4: 12,
  5: 12,
  6: 12,
  7: 12,
}

const LEVEL_FONT_WEIGHT: Record<number, number> = {
  1: 600,
  2: 500,
  3: 400,
  4: 400,
  5: 400,
  6: 400,
  7: 400,
}

const LEVEL_COLOR: Record<number, string> = {
  1: '#2C2F2E',
  2: '#2C2F2E',
  3: '#444',
  4: '#555',
  5: '#666',
  6: '#666',
  7: '#888',
}

const SETTINGS_DROPDOWN_WIDTH = 145

// === COMPONENT ===
export function TableOfContents({
  editor,
  onDeleteWidget,
  onDragStart,
  onDragMouseDown,
  selected = false,
  commentId,
  onCommentWidget,
  onCopyWidget,
  onDuplicateWidget,
  onCutWidget,
  bgColor,
  bgPresetId,
  bgImage,
  bgZoom = 100,
  bgPosition = { x: 50, y: 50 },
  onBgColorChange,
  onBgPresetChange,
  onBgImageChange,
  onBgZoomChange,
  onBgPositionChange,
}: TableOfContentsProps) {
  const [headings, setHeadings] = useState<HeadingEntry[]>([])
  const [isHovering, setIsHovering] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showDesignSubmenu, setShowDesignSubmenu] = useState(false)
  const [isDragHandleHovered, setIsDragHandleHovered] = useState(false)
  const [isCommentHovering, setIsCommentHovering] = useState(false)
  const [isCommentActive, setIsCommentActive] = useState(false)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  const [activeWidgetMenuOwner, setActiveWidgetMenuOwner] = useState<string | null>(null)
  const [hoveredSymbolHint, setHoveredSymbolHint] = useState<string | null>(null)
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [dropdownAlign, setDropdownAlign] = useState<'right' | 'left'>('right')
  const widgetRef = useRef<HTMLDivElement>(null)
  const marginHoverRef = useRef<HTMLDivElement>(null)
  const settingsHoverTimeoutRef = useRef<number | null>(null)
  const hoverLeaveTimeoutRef = useRef<number | null>(null)
  const dragHoverUnlockTimerRef = useRef<number | null>(null)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const settingsDropdownRef = useRef<HTMLDivElement>(null)
  const designSubmenuTransitionUntilRef = useRef(0)
  const pendingDesignSubmenuOpenRef = useRef(false)
  const pendingDesignSubmenuTimerRef = useRef<number | null>(null)
  const hasPointerInteractedRef = useRef(false)
  const lastPointerDownAtRef = useRef(0)
  const bgFileInputRef = useRef<HTMLInputElement>(null)
  const dragRafRef = useRef<number | null>(null)
  const dragPendingRef = useRef<{ dx: number; dy: number } | null>(null)
  const widgetMenuOwnerRef = useRef(`toc-${Math.random().toString(36).slice(2)}`)
  const tocScrollRef = useRef<HTMLDivElement>(null)
  const tocScrollbarOverlayRef = useRef<HTMLDivElement>(null)
  const tocScrollbarThumbRef = useRef<HTMLDivElement>(null)
  const tocScrollbarRafRef = useRef<number | null>(null)

  // === HELPERS ===
  const extractHeadings = useCallback(() => {
    if (!editor) return

    const doc = editor.state.doc
    const entries: HeadingEntry[] = []

    doc.descendants((node: any, pos: number) => {
      if (node.type.name === 'heading') {
        const level = node.attrs.level ?? 1
        const text = node.textContent || ''
        if (text.trim().length === 0) return
        entries.push({
          id: `toc-h-${pos}`,
          text: text.trim(),
          level,
          pos,
        })
      }
    })

    setHeadings(entries)
  }, [editor])

  // === EFFECTS ===
  // Listen for document changes to re-extract headings
  useEffect(() => {
    if (!editor) return

    // Initial extraction
    extractHeadings()

    // Listen for updates
    const onUpdate = () => extractHeadings()
    editor.on('update', onUpdate)

    return () => {
      editor.off('update', onUpdate)
    }
  }, [editor, extractHeadings])

  const updateTocScrollbar = useCallback(() => {
    const scroller = tocScrollRef.current
    const overlay = tocScrollbarOverlayRef.current
    const thumb = tocScrollbarThumbRef.current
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

  useEffect(() => {
    const scroller = tocScrollRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (tocScrollbarRafRef.current !== null) return
      tocScrollbarRafRef.current = window.requestAnimationFrame(() => {
        tocScrollbarRafRef.current = null
        updateTocScrollbar()
      })
    }

    const onScroll = () => scheduleUpdate()
    const onResize = () => scheduleUpdate()

    scroller.addEventListener('scroll', onScroll)
    window.addEventListener('resize', onResize)

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => scheduleUpdate())
      : null
    resizeObserver?.observe(scroller)

    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      resizeObserver?.disconnect()
      if (tocScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(tocScrollbarRafRef.current)
        tocScrollbarRafRef.current = null
      }
    }
  }, [headings, updateTocScrollbar])

  // === HANDLERS ===
  const scrollToHeading = (pos: number) => {
    if (!editor) return

    try {
      const headingNode = editor.state.doc.nodeAt(pos)
      const headingEndPos = headingNode
        ? Math.max(pos + 1, pos + headingNode.nodeSize - 1)
        : pos + 1

      // Place cursor at end of heading text
      editor.chain().focus().setTextSelection(headingEndPos).run()

      // Match left-side TOC behavior: scroll real heading element into viewport
      const headingDom = editor.view.nodeDOM(pos) as HTMLElement | null
      if (headingDom && typeof headingDom.scrollIntoView === 'function') {
        headingDom.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' })
      }
    } catch {
      // fallback: just focus
      editor.chain().focus().run()
    }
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
    const btnRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
    if (btnRect) {
      const needsRight = btnRect.left - SETTINGS_DROPDOWN_WIDTH - 12 < 0
      setDropdownAlign(needsRight ? 'left' : 'right')
    }
    setIsHovering(true)
    setShowSettings(true)
  }

  const markDesignSubmenuTransition = (durationMs = 220) => {
    designSubmenuTransitionUntilRef.current = Date.now() + durationMs
  }

  const isDesignSubmenuTransitionActive = () => Date.now() < designSubmenuTransitionUntilRef.current

  const markDesignSubmenuPendingOpen = (durationMs = 320) => {
    pendingDesignSubmenuOpenRef.current = true
    if (pendingDesignSubmenuTimerRef.current !== null) {
      clearTimeout(pendingDesignSubmenuTimerRef.current)
    }
    pendingDesignSubmenuTimerRef.current = window.setTimeout(() => {
      pendingDesignSubmenuTimerRef.current = null
      pendingDesignSubmenuOpenRef.current = false
    }, durationMs)
  }

  const clearDesignSubmenuPendingOpen = () => {
    pendingDesignSubmenuOpenRef.current = false
    if (pendingDesignSubmenuTimerRef.current !== null) {
      clearTimeout(pendingDesignSubmenuTimerRef.current)
      pendingDesignSubmenuTimerRef.current = null
    }
  }

  const isPointInRect = (x: number, y: number, rect: DOMRect | null | undefined) => {
    if (!rect) return false
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
  }

  const isPointerOverAnyTocDropdownRect = (x: number, y: number) => {
    const root = widgetRef.current
    if (!root) return false
    const dropdownEls = root.querySelectorAll('[data-toc-dropdown]')
    for (const el of Array.from(dropdownEls)) {
      const rect = (el as HTMLElement).getBoundingClientRect()
      if (isPointInRect(x, y, rect)) return true
    }
    return false
  }

  const handleSettingsLeave = () => {
    if (settingsHoverTimeoutRef.current !== null) {
      clearTimeout(settingsHoverTimeoutRef.current)
    }
    settingsHoverTimeoutRef.current = window.setTimeout(() => {
      settingsHoverTimeoutRef.current = null
      if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return

      const x = (window as any).__tocMouseX ?? -1
      const y = (window as any).__tocMouseY ?? -1
      const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
      const menuRect = settingsDropdownRef.current?.getBoundingClientRect() ?? null
      const overSettingsButton = isPointInRect(x, y, settingsRect)
      const overMenu = isPointInRect(x, y, menuRect)
      const overAnyDropdownRect = isPointerOverAnyTocDropdownRect(x, y)

      if (overSettingsButton || overMenu || overAnyDropdownRect) {
        setIsHovering(true)
        setShowSettings(true)
        return
      }

      setShowSettings(false)
      // Re-check if mouse is still over widget
      const el = widgetRef.current
      const marginEl = marginHoverRef.current
      if (el) {
        const rect = el.getBoundingClientRect()
        const marginRect = marginEl?.getBoundingClientRect() ?? null
        const inMargin = marginRect ? (x >= marginRect.left && x <= marginRect.right && y >= marginRect.top && y <= marginRect.bottom) : false
        if (!inMargin && (x < rect.left - 60 || x > rect.right + 10 || y < rect.top - 10 || y > rect.bottom + 10)) {
          setIsHovering(false)
          setIsDragHandleHovered(false)
        }
      }

    }, 180)
  }

  const isPointerStillWithinHoverZone = (x: number, y: number) => {
    const widgetRect = widgetRef.current?.getBoundingClientRect() ?? null
    const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null
    const inRect = (rect: DOMRect | null) => !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    return inRect(widgetRect) || inRect(marginRect)
  }

  // Track mouse position for hover checks
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      ;(window as any).__tocMouseX = e.clientX
      ;(window as any).__tocMouseY = e.clientY
      ;(window as any).__tocMouseMoved = true
    }
    document.addEventListener('mousemove', handleMouseMove)
    return () => document.removeEventListener('mousemove', handleMouseMove)
  }, [])

  // Sync hover state on window focus/blur
  useEffect(() => {
    const handleBlur = () => {
      setIsHovering(false)
      setShowSettings(false)
      setIsDragHandleHovered(false)
      ;(window as any).__tocMouseX = -1
      ;(window as any).__tocMouseY = -1
      ;(window as any).__tocMouseMoved = false
    }

    const handleFocus = () => {
      requestAnimationFrame(() => {
        if (!(window as any).__tocMouseMoved) return
        if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
        const x = (window as any).__tocMouseX ?? -1
        const y = (window as any).__tocMouseY ?? -1
        if (x < 0 || y < 0) return
        const widgetRect = widgetRef.current?.getBoundingClientRect() ?? null
        const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null
        const dragRect = (widgetRef.current?.querySelector('[data-drag-handle]') as HTMLElement | null)?.getBoundingClientRect() ?? null
        const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null

        const inRect = (rect: DOMRect | null) => !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
        const hovering = inRect(widgetRect) || inRect(marginRect) || inRect(dragRect) || inRect(settingsRect)

        if (!hovering) {
          setIsHovering(false)
          setShowSettings(false)
          setIsDragHandleHovered(false)
          return
        }
        setIsHovering(true)
        if (!hovering) {
          setShowSettings(false)
          setIsDragHandleHovered(false)
        }
      })
    }

    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    return () => {
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
    }
  }, [])

  const isCommentDrivenHover = isCommentHovering || isCommentActive
  const isAnyWidgetMenuOpen =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csWidgetMenuOpen === 'true'
  const isWidgetMenuLockedByOther =
    !!activeWidgetMenuOwner &&
    activeWidgetMenuOwner !== widgetMenuOwnerRef.current &&
    isAnyWidgetMenuOpen
  const isWidgetHoverSuppressed = typeof window !== 'undefined' && (window as any).__csSuppressWidgetHoverUntil > Date.now()
  const suppressFloatingUiFromSelectionDrag =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csPrimaryPointerDown === 'true' &&
    !showSettings &&
    !showDesignSubmenu
  const hoverState =
    !suppressFloatingUiFromSelectionDrag &&
    !isGlobalDragHoverLocked &&
    !isWidgetMenuLockedByOther &&
    !isWidgetHoverSuppressed &&
    (isHovering || showSettings || showDesignSubmenu || isCommentDrivenHover)
  const floatingIconsHover = !isGlobalDragHoverLocked && (isDragHandleHovered || showSettings)
  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const pointerSelectionCooldownActive = Date.now() - lastPointerDownAtRef.current < 300
  const borderHighlightActive = floatingIconsHover || (selected && !suppressSelectionHighlight && !pointerSelectionCooldownActive)

  const closeDesignMenus = () => {
    setShowDesignSubmenu(false)
    setShowSettings(false)
    setHoveredSymbolHint(null)
  }

  const syncHoverFromPointer = useCallback(() => {
    if (isGlobalDragHoverLocked) return
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) {
      setIsHovering(false)
      setIsDragHandleHovered(false)
      return
    }
    const el = widgetRef.current
    if (!el) return
    const x = (window as any).__tocMouseX ?? -1
    const y = (window as any).__tocMouseY ?? -1
    const dragRect = (el.querySelector('[data-drag-handle]') as HTMLElement | null)?.getBoundingClientRect() ?? null
    const settingsRect = settingsButtonRef.current?.getBoundingClientRect() ?? null
    const settingsMenuRect = settingsDropdownRef.current?.getBoundingClientRect() ?? null
    const rect = el.getBoundingClientRect()
    const marginRect = marginHoverRef.current?.getBoundingClientRect() ?? null

    const inRect = (r: DOMRect | null) => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    const inMargin = inRect(marginRect)
    const inWidget = inRect(rect)
    const inDrag = inRect(dragRect)
    const inSettingsButton = inRect(settingsRect)
    const inSettingsMenu = inRect(settingsMenuRect)
    const inAnyTocDropdown = isPointerOverAnyTocDropdownRect(x, y)

    if (inMargin || inWidget || inDrag || inSettingsButton || inSettingsMenu || inAnyTocDropdown) {
      setIsHovering(true)
    } else {
      setIsHovering(false)
      setIsDragHandleHovered(false)
      if (!showDesignSubmenu && !showSettings) {
        setShowSettings(false)
      }
    }
  }, [isGlobalDragHoverLocked, showDesignSubmenu, showSettings])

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
  }, [syncHoverFromPointer])

  useEffect(() => {
    return () => {
      if (pendingDesignSubmenuTimerRef.current !== null) {
        clearTimeout(pendingDesignSubmenuTimerRef.current)
        pendingDesignSubmenuTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (showDesignSubmenu) {
      clearDesignSubmenuPendingOpen()
    }
  }, [showDesignSubmenu])

  useEffect(() => {
    if (!isGlobalDragHoverLocked) return
    setIsHovering(false)
    setIsDragHandleHovered(false)
    if (!showSettings && !showDesignSubmenu) {
      setShowSettings(false)
      setShowDesignSubmenu(false)
    }
  }, [isGlobalDragHoverLocked, showDesignSubmenu, showSettings])

  const activePreset = FORMELBOX_BG_PRESETS.find(p => p.id === bgPresetId)
  const presetCss = activePreset?.css
  const backgroundAnimation = !bgImage && activePreset?.animation && activePreset.id !== 'lava' && activePreset.id !== 'breathe'
    ? activePreset.animation
    : undefined
  const safeBgPosition = {
    x: Number.isFinite(Number(bgPosition?.x)) ? Number(bgPosition?.x) : 50,
    y: Number.isFinite(Number(bgPosition?.y)) ? Number(bgPosition?.y) : 50,
  }

  useEffect(() => {
    if (!showSettings && !showDesignSubmenu) {
      requestAnimationFrame(syncHoverFromPointer)
    }
  }, [showSettings, showDesignSubmenu, syncHoverFromPointer])

  useEffect(() => {
    if (isGlobalDragHoverLocked) return

    let rafId: number | null = null
    const scheduleSync = () => {
      if (rafId != null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        syncHoverFromPointer()
      })
    }

    const handleWindowLeave = () => {
      if (showSettings || showDesignSubmenu) return
      setIsHovering(false)
      setIsDragHandleHovered(false)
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
  }, [isGlobalDragHoverLocked, showDesignSubmenu, showSettings, syncHoverFromPointer])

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
  }, [commentId])

  useEffect(() => {
    if (!commentId) {
      setIsCommentHovering(false)
      setIsCommentActive(false)
      setIsDragHandleHovered(false)
      setShowSettings(false)
      setShowDesignSubmenu(false)
    }
  }, [commentId])

  useEffect(() => {
    const isWidgetMenuOpen = showSettings || showDesignSubmenu
    if (isWidgetMenuOpen) {
      document.documentElement.dataset.csWidgetMenuOpen = 'true'
      document.documentElement.dataset.csWidgetMenuOwner = widgetMenuOwnerRef.current
      window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
        detail: {
          locked: true,
          owner: widgetMenuOwnerRef.current,
        },
      }))
    } else if (document.documentElement.dataset.csWidgetMenuOwner === widgetMenuOwnerRef.current) {
      delete document.documentElement.dataset.csWidgetMenuOpen
      delete document.documentElement.dataset.csWidgetMenuOwner
      window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
        detail: {
          locked: false,
          owner: null,
        },
      }))
    }

    return () => {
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

  // === RENDER ===
  return (
    <div
      ref={widgetRef}
      data-toc-root
      onMouseDown={() => {
        hasPointerInteractedRef.current = true
        lastPointerDownAtRef.current = Date.now()
      }}
      onMouseEnter={() => {
        if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
        if (hoverLeaveTimeoutRef.current !== null) {
          clearTimeout(hoverLeaveTimeoutRef.current)
          hoverLeaveTimeoutRef.current = null
        }
        setIsHovering(true)
      }}
      onMouseLeave={(e) => {
        if (isPointerStillWithinHoverZone(e.clientX, e.clientY)) return
        if (isPointerOverAnyTocDropdownRect(e.clientX, e.clientY)) return
        const next = e.relatedTarget
        if (next instanceof Node && marginHoverRef.current?.contains(next)) return
        if (showSettings) return
        if (hoverLeaveTimeoutRef.current !== null) clearTimeout(hoverLeaveTimeoutRef.current)
        hoverLeaveTimeoutRef.current = window.setTimeout(() => {
          hoverLeaveTimeoutRef.current = null
          if (showSettings) return
          setIsHovering(false)
          setShowSettings(false)
          setIsDragHandleHovered(false)
        }, 40)
      }}
      style={{
        position: 'relative',
        width: '100%',
        minWidth: 60,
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
            setShowSettings(false)
            setShowDesignSubmenu(false)
            setHoveredSymbolHint(null)
          }
          reader.readAsDataURL(file)
          e.target.value = ''
        }}
        style={{ display: 'none' }}
      />
      {/* Invisible hover zone in margin - allows hovering from left side */}
      {
        <div
          ref={marginHoverRef}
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
          onMouseEnter={() => {
            if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
            if (hoverLeaveTimeoutRef.current !== null) {
              clearTimeout(hoverLeaveTimeoutRef.current)
              hoverLeaveTimeoutRef.current = null
            }
            setIsHovering(true)
          }}
          onMouseMove={() => {
            if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
            if (hoverLeaveTimeoutRef.current !== null) {
              clearTimeout(hoverLeaveTimeoutRef.current)
              hoverLeaveTimeoutRef.current = null
            }
            if (!isHovering) setIsHovering(true)
          }}
          onMouseLeave={(e) => {
            if (isPointerStillWithinHoverZone(e.clientX, e.clientY)) return
            const next = e.relatedTarget
            if (next instanceof Node && widgetRef.current?.contains(next)) return
            if (showSettings) return
            if (hoverLeaveTimeoutRef.current !== null) clearTimeout(hoverLeaveTimeoutRef.current)
            hoverLeaveTimeoutRef.current = window.setTimeout(() => {
              hoverLeaveTimeoutRef.current = null
              if (showSettings) return
              setIsHovering(false)
              setShowSettings(false)
              setIsDragHandleHovered(false)
            }, 40)
          }}
        />
      }

      {/* Drag handle + Settings menu - left side */}
      {hoverState && (
        <>
          {/* Drag handle at -27px */}
          <div
            data-drag-handle="true"
            draggable="true"
            aria-label="Move widget"
            onPointerDown={(e) => {
              const ts = Date.now()
              document.documentElement.dataset.csLastDragHandleAt = String(ts)
              document.documentElement.dataset.csLastDragHandleWidget = 'tableOfContents'
              window.dispatchEvent(new CustomEvent('cs-widget-drag-handle-intent', {
                detail: { at: ts, widget: 'tableOfContents' },
              }))
              e.stopPropagation()
              setHoveredSymbolHint(null)
              onDragMouseDown?.()
              hasPointerInteractedRef.current = true
            }}
            onMouseDown={(e) => {
              e.stopPropagation()
              setHoveredSymbolHint(null)
              onDragMouseDown?.()
              hasPointerInteractedRef.current = true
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
              if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
              if (hoverLeaveTimeoutRef.current !== null) {
                clearTimeout(hoverLeaveTimeoutRef.current)
                hoverLeaveTimeoutRef.current = null
              }
              setIsHovering(true)
              setIsDragHandleHovered(true)
              const rect = e.currentTarget.getBoundingClientRect()
              setHoveredSymbolHint('Drag to move')
              setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
            }}
            onMouseLeave={(e) => {
              const next = e.relatedTarget as Node | null
              if (next && marginHoverRef.current?.contains(next) && !((window as any).__csSuppressWidgetHoverUntil > Date.now())) {
                setIsHovering(true)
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

          {/* Settings button at -49px */}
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
              }}
            />
            <button
              ref={settingsButtonRef}
              data-toc-dropdown
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => {
                hasPointerInteractedRef.current = true
              }}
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
                const btnRect = e.currentTarget.getBoundingClientRect()
                setHoveredSymbolHint('Options')
                setTooltipPos({ x: btnRect.left + btnRect.width / 2, y: btnRect.top })
                handleSettingsEnter()
              }}
              onMouseLeave={(e) => {
                const next = e.relatedTarget as Node | null
                setHoveredSymbolHint(null)
                if (next && marginHoverRef.current?.contains(next) && !((window as any).__csSuppressWidgetHoverUntil > Date.now())) {
                  setIsHovering(true)
                  handleSettingsLeave()
                  return
                }
                handleSettingsLeave()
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
                  data-toc-dropdown
                  style={{
                    position: 'absolute',
                    top: 23,
                    ...(dropdownAlign === 'right' ? { right: -22 } : { left: 0 }),
                    width: SETTINGS_DROPDOWN_WIDTH,
                    height: 6,
                    zIndex: 10030,
                  }}
                  onMouseEnter={() => {
                    handleSettingsEnter()
                  }}
                  onMouseLeave={(e) => {
                    const next = e.relatedTarget as Node | null
                    if (next && (settingsDropdownRef.current?.contains(next) || settingsButtonRef.current?.contains(next))) return
                    handleSettingsLeave()
                  }}
                />
                <div
                  data-toc-dropdown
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
                    minWidth: SETTINGS_DROPDOWN_WIDTH,
                    opacity: 0,
                    transform: 'scale(0.96)',
                    animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onMouseEnter={() => {
                    handleSettingsEnter()
                  }}
                  onMouseLeave={(e) => {
                    const next = e.relatedTarget as HTMLElement | null
                    if (next?.closest?.('[data-toc-dropdown]')) return
                    if (next && settingsButtonRef.current?.contains(next)) return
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
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path d="M3 5h18M3 10h14M3 15h18M3 20h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </span>
                    Contents
                  </div>
                  <div style={{ height: 1, background: '#f0f0f0', margin: '2px 10px 2px' }} />
                  <div style={{ padding: '0 6px 2px' }}>
                    {/* Kommentieren */}
                    <button
                      onMouseDown={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      }}
                      onClick={() => { onCommentWidget?.(); setShowSettings(false); setShowDesignSubmenu(false) }}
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
                          markDesignSubmenuPendingOpen(360)
                          markDesignSubmenuTransition(280)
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
                            data-toc-dropdown
                            onMouseEnter={() => {
                              clearDesignSubmenuPendingOpen()
                              markDesignSubmenuTransition(280)
                              setShowDesignSubmenu(true)
                            }}
                            style={{
                              position: 'absolute',
                              top: -6,
                              left: '100%',
                              width: 9,
                              height: 'calc(100% + 86px)',
                              zIndex: 10042,
                            }}
                          />
                          <div
                            data-toc-dropdown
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
                              clearDesignSubmenuPendingOpen()
                              markDesignSubmenuTransition(280)
                              setShowDesignSubmenu(true)
                            }}
                            onMouseLeave={(e) => {
                              clearDesignSubmenuPendingOpen()
                              const related = e.relatedTarget as HTMLElement | null
                              const isMovingToDropdown = related?.closest?.('[data-toc-dropdown]')
                              const isMovingToWidget = related?.closest?.('[data-toc-root]')
                              if (!isMovingToDropdown && !isMovingToWidget) {
                                setHoveredSymbolHint(null)
                                setShowDesignSubmenu(false)
                                setShowSettings(false)
                              } else if (!isMovingToDropdown) {
                                setHoveredSymbolHint(null)
                                setShowDesignSubmenu(false)
                                setShowSettings(false)
                              } else {
                                setHoveredSymbolHint(null)
                                setShowDesignSubmenu(false)
                              }
                            }}
                          >
                            {/* Solid Colors */}
                            <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Colors</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4, marginBottom: 6 }}>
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
                                      if (!hasMoved) {
                                        bgFileInputRef.current?.click()
                                      }
                                    }

                                    window.addEventListener('mousemove', handleMouseMove)
                                    window.addEventListener('mouseup', handleMouseUp)
                                  }}
                                >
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
                                        onBgImageChange?.('')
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
                                  const input = bgFileInputRef.current
                                  if (!input) return
                                  input.value = ''
                                  input.click()
                                }}
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  setHoveredSymbolHint(null)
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
                      onClick={() => { onDuplicateWidget?.(); setShowSettings(false); setShowDesignSubmenu(false) }}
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
                        ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 500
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
                        await onDeleteWidget()
                        // Suppress hover for 500ms (same pattern as FloatingButtons.resyncHoverAfterDelete)
                        delete document.documentElement.dataset.csWidgetHoverLock
                        delete document.documentElement.dataset.csWidgetHoverOwner
                        delete document.documentElement.dataset.csWidgetMenuOpen
                        delete document.documentElement.dataset.csWidgetMenuOwner
                        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', { detail: { locked: false, owner: null } }))
                        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', { detail: { locked: false, owner: null } }))
                        ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 500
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
        </>
      )}

      {/* Widget container */}
      <div
        style={{
          border: `1px solid ${borderHighlightActive ? 'transparent' : '#e0e0e0'}`,
          borderRadius: 6,
          backgroundColor: 'transparent',
          padding: '10px 12px',
          position: 'relative',
          overflow: 'visible',
          boxShadow: borderHighlightActive ? 'inset 0 0 0 2px #5c5e60' : 'none',
        }}
      >
        {commentId && (
          <div
            className="toc-comment-line"
            style={{
              position: 'absolute',
              top: 0,
              right: -10,
              width: 3,
              height: '100%',
              background: '#FDE68A',
              borderRadius: 2,
              pointerEvents: 'none',
              zIndex: 3,
              transition: 'background 0.15s ease',
            }}
          />
        )}
        {!bgImage && bgPresetId === 'lava' && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 0, borderRadius: 6, overflow: 'hidden' }}>
            <LavaLampBg />
          </div>
        )}
        {!bgImage && bgPresetId === 'breathe' && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 0, borderRadius: 6, overflow: 'hidden' }}>
            <FloatingOrbsBg />
          </div>
        )}
        {(bgColor || bgImage || presetCss) && bgPresetId !== 'lava' && bgPresetId !== 'breathe' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: bgImage
                ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`
                : (bgColor?.startsWith('linear-gradient') || bgColor?.startsWith('radial-gradient')
                  ? bgColor
                  : (presetCss?.startsWith('linear-gradient') || presetCss?.startsWith('radial-gradient') ? presetCss : undefined)),
              backgroundColor: bgImage ? undefined : (bgColor && !bgColor.startsWith('linear-gradient') && !bgColor.startsWith('radial-gradient')
                ? bgColor
                : (presetCss && !presetCss.startsWith('linear-gradient') && !presetCss.startsWith('radial-gradient') ? presetCss : undefined)),
              backgroundSize: bgImage ? `${bgZoom}%` : bgPresetId === 'shimmer' ? '300% 100%' : bgPresetId === 'drift' ? '400% 400%' : 'cover',
              backgroundPosition: bgImage ? `${safeBgPosition.x}% ${safeBgPosition.y}%` : undefined,
              backgroundRepeat: bgImage ? 'no-repeat' : undefined,
              animation: backgroundAnimation || undefined,
              borderRadius: 6,
              zIndex: 0,
            }}
          />
        )}
        {hoverState && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.06)',
              pointerEvents: 'none',
              zIndex: 1,
              borderRadius: 6,
            }}
          />
        )}
        <div
          className="toc-selection-border"
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: 'inset 0 0 0 2px #5c5e60',
            borderRadius: 6,
            pointerEvents: 'none',
            zIndex: 4,
          }}
        />
        {borderHighlightActive && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              boxShadow: 'inset 0 0 0 2px #5c5e60',
              borderRadius: 6,
              pointerEvents: 'none',
              zIndex: 4,
            }}
          />
        )}
        {headings.length > 0 ? (
          <div
            style={{
              position: 'relative',
              maxHeight: 400,
              width: 'calc(100% + 12px)',
              marginRight: -12,
              zIndex: 2,
            }}
          >
            <div
              ref={tocScrollRef}
              className="toc-scroll-area"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 0,
                maxHeight: 400,
                overflowY: 'auto',
                overflowX: 'hidden',
                width: 'calc(100% + 4px)',
                marginRight: -4,
                paddingRight: 4,
                position: 'relative',
              }}
            >
              {headings.map((h) => (
                <button
                  key={h.id}
                  className="toc-heading-item"
                  onClick={() => scrollToHeading(h.pos)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    border: 'none',
                    background: 'transparent',
                    borderRadius: 6,
                    padding: '3px 8px',
                    paddingLeft: 8 + LEVEL_INDENT[h.level],
                                zIndex: 10043,
                    cursor: 'pointer',
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    fontSize: LEVEL_FONT_SIZE[h.level],
                    fontWeight: LEVEL_FONT_WEIGHT[h.level],
                    color: LEVEL_COLOR[h.level],
                    lineHeight: 1.3,
                    transition: 'none',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {h.text}
                </button>
              ))}
            </div>

            <div
              ref={tocScrollbarOverlayRef}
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
                ref={tocScrollbarThumbRef}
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
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 86,
              width: '100%',
              fontSize: 12,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              color: '#2C2F2E',
              padding: '0',
              fontStyle: 'italic',
              position: 'relative',
              zIndex: 1,
            }}
          >
            No headings yet
          </div>
        )}
      </div>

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
  )
}
