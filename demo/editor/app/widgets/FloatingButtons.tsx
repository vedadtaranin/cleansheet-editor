import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { FORMELBOX_BG_PRESETS, FORMELBOX_COLOR_LABELS, FORMELBOX_PASTEL_COLORS } from './Formelbox/constants'

interface FloatingButtonsProps {
  isHovering: boolean
  isWidgetSelected?: boolean
  isButtonHovered: boolean
  setIsButtonHovered: (value: boolean) => void
  onEdit: () => void
  onCopyWidget: () => void
  onCutWidget?: () => void
  onCommentWidget?: () => void
  onDelete: () => void
  widgetRef: React.RefObject<HTMLDivElement | null>
  // Optional labels for accessibility
  editLabel?: string
  copyLabel?: string
  deleteLabel?: string
  dragLabel?: string
  menuTitle?: string
  menuIcon?: 'copyBox' | 'codeBox' | 'formulaBox' | 'fileManager' | 'countdown' | 'tableOfContents' | 'default'
  onFloatingHoverChange?: (isHovering: boolean) => void
  hoverBorderTargetSelector?: string
  hoverBorderInset?: string
  hoverBorderBoxShadow?: string
  hoverBorderRadius?: string | number
  // Optional drag handlers (for editor nodes)
  onDragStart?: (e: React.DragEvent) => void
  onDragMouseDown?: () => void
  // Optional: hide edit button (for widgets with internal edit mode)
  showEdit?: boolean
  showCopy?: boolean
  showDelete?: boolean
  onDesignColorSelect?: (color: string) => void
  onDesignPresetSelect?: (presetId: string) => void
  onDesignImageSelect?: (dataUrl: string) => void
  designImagePreview?: string | null
  designImagePosition?: { x: number; y: number }
  onDesignImagePositionChange?: (position: { x: number; y: number }) => void
  onDesignImageDelete?: () => void
  designImageZoom?: number
  onDesignImageZoomChange?: (zoom: number) => void
}

/**
 * Floating Action Buttons Component
 *
 * Standardized floating buttons for all widgets:
 * - Delete (right, red on hover)
 * - Copy Widget (right center)
 * - Edit (right center)
 * - Drag Handle (left)
 *
 * Usage:
 * ```tsx
 * <FloatingButtons
 *   isHovering={isHovering}
 *   isButtonHovered={isButtonHovered}
 *   setIsButtonHovered={setIsButtonHovered}
 *   onEdit={() => setIsEditing(true)}
 *   onCopyWidget={handleCopyWidget}
 *   onDelete={handleDelete}
 * />
 * ```
 */
export default function FloatingButtons({
  isHovering,
  isWidgetSelected = false,
  isButtonHovered,
  setIsButtonHovered,
  onEdit,
  onCopyWidget,
  onCutWidget,
  onCommentWidget,
  onDelete,
  widgetRef,
  editLabel = "Edit widget",
  copyLabel = "Copy widget",
  deleteLabel = "Delete widget",
  dragLabel = "Move widget",
  menuTitle = 'Widget',
  menuIcon = 'default',
  onFloatingHoverChange,
  hoverBorderTargetSelector,
  hoverBorderInset,
  hoverBorderBoxShadow,
  hoverBorderRadius,
  onDragStart,
  onDragMouseDown,
  showEdit = true,
  showCopy = true,
  showDelete = true,
  onDesignColorSelect,
  onDesignPresetSelect,
  onDesignImageSelect,
  designImagePreview,
  designImagePosition,
  onDesignImagePositionChange,
  onDesignImageDelete,
  designImageZoom,
  onDesignImageZoomChange,
}: FloatingButtonsProps) {
  // Unique instance ID for debugging (distinguishes StrictMode doubles)
  const instanceIdRef = React.useRef<string | null>(null)
  if (!instanceIdRef.current) {
    instanceIdRef.current = `${menuIcon}#${Math.random().toString(36).slice(2, 5)}`
  }
  const iid = instanceIdRef.current

  const [copyToast, setCopyToast] = useState<{ x: number; y: number } | null>(null)
  const [isToastInProgress, setIsToastInProgress] = useState(false)
  const [suppressHoverUI, setSuppressHoverUI] = useState(false)
  const [isToolbarOpen, setIsToolbarOpen] = useState(false)
  const [isHandleDragActive, setIsHandleDragActive] = useState(false)
  const [isNativeDragInProgress, setIsNativeDragInProgress] = useState(false)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  const [isPostDragHoverResyncPending, setIsPostDragHoverResyncPending] = useState(false)
  const [forceHideHoverFromScroll, setForceHideHoverFromScroll] = useState(false)
  const [showMenuDropdown, setShowMenuDropdown] = useState(false)
  const [showDesignSubmenu, setShowDesignSubmenu] = useState(false)
  const [hoveredDesignHint, setHoveredDesignHint] = useState<string | null>(null)
  const [designTooltipPos, setDesignTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [menuDropdownAlign, setMenuDropdownAlign] = useState<'left' | 'right'>('left')
  const [menuTooltipPos, setMenuTooltipPos] = useState<{ x: number; y: number } | null>(null)
  const [isMenuButtonHovered, setIsMenuButtonHovered] = useState(false)
  const [dragTooltipPos, setDragTooltipPos] = useState<{ x: number; y: number } | null>(null)
  const isMouseDownRef = React.useRef(false)
  const prevGlobalDragHoverLockedRef = React.useRef(false)
  const hoverOwnerRef = React.useRef(`widget-hover-${Math.random().toString(36).slice(2)}`)
  const menuOwnerRef = React.useRef(`widget-menu-${Math.random().toString(36).slice(2)}`)
  const menuButtonRef = React.useRef<HTMLButtonElement | null>(null)
  const dragHandleRef = React.useRef<HTMLDivElement | null>(null)
  const leftButtonBridgeRef = React.useRef<HTMLDivElement | null>(null)
  const menuDropdownBridgeRef = React.useRef<HTMLDivElement | null>(null)
  const menuDropdownRef = React.useRef<HTMLDivElement | null>(null)
  const menuDesignSubmenuRef = React.useRef<HTMLDivElement | null>(null)
  const hoverBorderTargetRef = React.useRef<HTMLElement | null>(null)
  const hoverBorderPrevRef = React.useRef<{ position: string; hasInlinePosition: boolean } | null>(null)
  const hoverBorderOverlayRef = React.useRef<HTMLDivElement | null>(null)
  const menuElevationTargetRef = React.useRef<HTMLElement | null>(null)
  const menuElevationPrevStylesRef = React.useRef<{ zIndex: string; position: string; hasInlinePosition: boolean } | null>(null)
  const designImageInputRef = React.useRef<HTMLInputElement | null>(null)
  const previewDragActiveRef = React.useRef(false)
  const previewDragPointerIdRef = React.useRef<number | null>(null)
  const previewDragStartRef = React.useRef({ x: 0, y: 0, posX: 50, posY: 50 })
  const widgetDragIsolationReleaseTimerRef = React.useRef<number | null>(null)
  const lastPointerPosRef = React.useRef<{ x: number; y: number } | null>(null)
  const [activeHoverOwner, setActiveHoverOwner] = useState<string | null>(null)
  const [isPreviewDragging, setIsPreviewDragging] = useState(false)
  const isDesignMenuEnabled = Boolean(onDesignColorSelect || onDesignPresetSelect || onDesignImageSelect)

  const debugHover = React.useCallback((_event: string, _detail?: Record<string, unknown>) => {}, [])

  const isInsideFloatingControls = React.useCallback((node: Node | null) => {
    if (!node) return false
    return Boolean(
      menuDropdownRef.current?.contains(node) ||
      menuButtonRef.current?.contains(node) ||
      dragHandleRef.current?.contains(node) ||
      leftButtonBridgeRef.current?.contains(node) ||
      menuDropdownBridgeRef.current?.contains(node) ||
      menuDesignSubmenuRef.current?.contains(node)
    )
  }, [])

  const isInsideMenuControls = React.useCallback((node: Node | null) => {
    if (!node) return false
    return Boolean(
      menuDropdownRef.current?.contains(node) ||
      menuButtonRef.current?.contains(node) ||
      menuDropdownBridgeRef.current?.contains(node) ||
      menuDesignSubmenuRef.current?.contains(node)
    )
  }, [])

  const isInsideDragHoverControls = React.useCallback((node: Node | null) => {
    if (!node) return false
    return Boolean(
      dragHandleRef.current?.contains(node) ||
      leftButtonBridgeRef.current?.contains(node)
    )
  }, [])

  const isPointerInsideFloatingControls = React.useCallback(() => {
    return Boolean(
      dragHandleRef.current?.matches(':hover') ||
      menuButtonRef.current?.matches(':hover') ||
      leftButtonBridgeRef.current?.matches(':hover') ||
      menuDropdownBridgeRef.current?.matches(':hover') ||
      menuDropdownRef.current?.matches(':hover') ||
      menuDesignSubmenuRef.current?.matches(':hover')
    )
  }, [])

  const suppressToolbarSelectionFromDesign = React.useCallback((durationMs = 1400) => {
    if (typeof window === 'undefined') return
    const now = Date.now()
    const until = now + Math.max(320, durationMs)
    ;(window as any).__csSuppressWidgetSelectionUntil = until
    if (menuIcon === 'fileManager') {
      ;(window as any).__csSuppressToolbarAfterFileManagerDragUntil = until
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.suppressWidgetSelection = 'true'
      window.setTimeout(() => {
        if ((window as any).__csSuppressWidgetSelectionUntil <= Date.now()) {
          delete document.documentElement.dataset.suppressWidgetSelection
        }
      }, Math.max(220, durationMs))
    }
  }, [menuIcon])

  const handleDesignImageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !onDesignImageSelect || !file.type.startsWith('image/')) {
      if (designImageInputRef.current) designImageInputRef.current.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      suppressSelectionFlash(1200)
      suppressToolbarSelectionFromDesign(1600)

      const dataUrl = event.target?.result
      if (typeof dataUrl === 'string') {
        onDesignImageSelect(dataUrl)
      }
      if (designImageInputRef.current) designImageInputRef.current.value = ''
      setShowDesignSubmenu(false)
      setShowMenuDropdown(false)
      setIsButtonHovered(false)
      clearWidgetHoverBorder()

      const mouseX = (window as unknown as { _lastMouseX?: number })._lastMouseX
      const mouseY = (window as unknown as { _lastMouseY?: number })._lastMouseY
      window.dispatchEvent(new CustomEvent('cs-widget-design-applied', {
        detail: {
          widget: menuIcon,
          x: typeof mouseX === 'number' ? mouseX : undefined,
          y: typeof mouseY === 'number' ? mouseY : undefined,
        },
      }))
    }
    reader.readAsDataURL(file)
  }

  const renderMenuIcon = () => {
    switch (menuIcon) {
      case 'copyBox':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="2" />
            <path d="M7 9h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M7 12h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M7 15h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )
      case 'codeBox':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="1.6" fill="none"/>
            <polyline points="14,16 18,12 14,8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            <polyline points="10,8 6,12 10,16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )
      case 'formulaBox':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="1.6" fill="none"/>
            <path d="M8 7h8M8 7l4 5-4 5h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          </svg>
        )
      case 'fileManager':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M3 7h7l2-2h9v14H3V7z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          </svg>
        )
      case 'countdown':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="13" r="8" stroke="currentColor" strokeWidth="1.8" fill="none"/>
            <path d="M12 9v4l2.5 1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M9 3h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            <path d="M12 3v2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        )
      case 'tableOfContents':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M3 5h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M3 10h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M3 15h18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M3 20h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )
      default:
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="2" y="2" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="2" fill="none"/>
            <path d="M8 7h8M8 7l4 5-4 5h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          </svg>
        )
    }
  }

  // Hide hover affordances while user is drag-selecting text with the mouse.
  React.useEffect(() => {
    const handleMouseDown = () => {
      isMouseDownRef.current = true
      setSuppressHoverUI(false)
    }

    const handleMouseUp = () => {
      isMouseDownRef.current = false
      setSuppressHoverUI(false)
    }

    // Safety net: if mouseup is missed (e.g. released outside), stop suppressing once no buttons are pressed.
    const handleMouseMove = (e: MouseEvent) => {
      if (e.buttons === 0) {
        if (isMouseDownRef.current) isMouseDownRef.current = false
        setSuppressHoverUI(false)
      }
    }

    const handleSelectionChange = () => {
      if (!isMouseDownRef.current) {
        setSuppressHoverUI(false)
        return
      }
      const sel = window.getSelection?.()
      if (sel && !sel.isCollapsed) {
        setSuppressHoverUI(true)
      }
    }

    document.addEventListener('mousedown', handleMouseDown, true)
    document.addEventListener('mouseup', handleMouseUp, true)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('selectionchange', handleSelectionChange)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown, true)
      document.removeEventListener('mouseup', handleMouseUp, true)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('selectionchange', handleSelectionChange)
    }
  }, [])

  React.useEffect(() => {
    const clearHandleDrag = () => setIsHandleDragActive(false)
    window.addEventListener('dragend', clearHandleDrag, true)
    window.addEventListener('drop', clearHandleDrag, true)
    window.addEventListener('mouseup', clearHandleDrag, true)
    return () => {
      window.removeEventListener('dragend', clearHandleDrag, true)
      window.removeEventListener('drop', clearHandleDrag, true)
      window.removeEventListener('mouseup', clearHandleDrag, true)
    }
  }, [])

  React.useEffect(() => {
    return () => {
      if (widgetDragIsolationReleaseTimerRef.current != null) {
        window.clearTimeout(widgetDragIsolationReleaseTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    const handleDragStart = () => setIsNativeDragInProgress(true)
    const handleDragEnd = () => setIsNativeDragInProgress(false)
    const handleBlockDragFinished = () => setIsNativeDragInProgress(false)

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
  }, [])

  React.useEffect(() => {
    if (!isNativeDragInProgress) return

    const timer = window.setTimeout(() => {
      const lockFlag = document.documentElement?.dataset?.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement?.dataset?.csDragHoverUnlockAt ?? '0')
      const stillGloballyLocked = lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())

      if (!stillGloballyLocked) {
        setIsNativeDragInProgress(false)
      }
    }, 1200)

    return () => {
      window.clearTimeout(timer)
    }
  }, [isNativeDragInProgress])

  React.useEffect(() => {
    const readDragHoverLock = () => {
      const lockFlag = document.documentElement?.dataset?.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement?.dataset?.csDragHoverUnlockAt ?? '0')
      return lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())
    }

    const syncLockState = () => {
      const nextLocked = readDragHoverLock()
      const wasLocked = prevGlobalDragHoverLockedRef.current
      prevGlobalDragHoverLockedRef.current = nextLocked
      setIsGlobalDragHoverLocked(nextLocked)

      if (nextLocked) {
        setIsPostDragHoverResyncPending(false)
        return
      }

      if (wasLocked) {
        setIsPostDragHoverResyncPending(true)
      }
    }

    syncLockState()
    window.addEventListener('dragstart', syncLockState, true)
    window.addEventListener('dragend', syncLockState, true)
    window.addEventListener('drop', syncLockState, true)
    window.addEventListener('cs-drag-hover-lock-change', syncLockState)

    return () => {
      window.removeEventListener('dragstart', syncLockState, true)
      window.removeEventListener('dragend', syncLockState, true)
      window.removeEventListener('drop', syncLockState, true)
      window.removeEventListener('cs-drag-hover-lock-change', syncLockState)
    }
  }, [])

  React.useEffect(() => {
    if (!isPostDragHoverResyncPending) return

    let releaseRaf: number | null = null

    const clearAfterSync = () => {
      const lockFlag = document.documentElement?.dataset?.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement?.dataset?.csDragHoverUnlockAt ?? '0')
      const stillLocked = lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())
      if (stillLocked) return

      if (releaseRaf != null) return
      releaseRaf = window.requestAnimationFrame(() => {
        releaseRaf = null
        setIsPostDragHoverResyncPending(false)
      })
    }

    document.addEventListener('mousemove', clearAfterSync)
    document.addEventListener('pointermove', clearAfterSync)

    return () => {
      if (releaseRaf != null) {
        window.cancelAnimationFrame(releaseRaf)
      }
      document.removeEventListener('mousemove', clearAfterSync)
      document.removeEventListener('pointermove', clearAfterSync)
    }
  }, [isPostDragHoverResyncPending])

  // Hide widget floating buttons while the editor toolbar is open.
  React.useEffect(() => {
    const readOpen = () => document.documentElement?.dataset?.csToolbarOpen === 'true'
    setIsToolbarOpen(readOpen())

    const handleToolbarOpenChange = (e: Event) => {
      const ce = e as CustomEvent<{ open?: boolean }>
      const open = typeof ce.detail?.open === 'boolean' ? ce.detail.open : readOpen()
      setIsToolbarOpen(open)
    }

    window.addEventListener('cs-toolbar-open-change', handleToolbarOpenChange)
    return () => window.removeEventListener('cs-toolbar-open-change', handleToolbarOpenChange)
  }, [])

  React.useEffect(() => {
    const readHoverOwner = () => {
      const lockOpen = document.documentElement?.dataset?.csWidgetHoverLock === 'true'
      const owner = document.documentElement?.dataset?.csWidgetHoverOwner || null
      return lockOpen ? owner : null
    }

    const syncHoverOwner = () => {
      setActiveHoverOwner(readHoverOwner())
    }

    syncHoverOwner()
    window.addEventListener('cs-widget-hover-lock-change', syncHoverOwner)
    return () => window.removeEventListener('cs-widget-hover-lock-change', syncHoverOwner)
  }, [])

  React.useEffect(() => {
    const updatePointerPos = (clientX: number, clientY: number) => {
      lastPointerPosRef.current = { x: clientX, y: clientY }
      if (!forceHideHoverFromScroll) return

      const hovered = document.elementFromPoint(clientX, clientY) as Node | null
      const insideFloating = isInsideFloatingControls(hovered)
      const insideWidget = Boolean(hovered && widgetRef.current?.contains(hovered))
      if (insideFloating || insideWidget) {
        setForceHideHoverFromScroll(false)
      }
    }

    const handlePointerMove = (e: PointerEvent) => updatePointerPos(e.clientX, e.clientY)
    const handleMouseMove = (e: MouseEvent) => updatePointerPos(e.clientX, e.clientY)

    window.addEventListener('pointermove', handlePointerMove, true)
    window.addEventListener('mousemove', handleMouseMove, true)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove, true)
      window.removeEventListener('mousemove', handleMouseMove, true)
    }
  }, [forceHideHoverFromScroll, isInsideFloatingControls, widgetRef])

  const isDragInteractionLocked = isNativeDragInProgress || isGlobalDragHoverLocked
  const isWidgetHoverSuppressed = typeof window !== 'undefined' && (window as any).__csSuppressWidgetHoverUntil > Date.now()
  const wantsHoverUI = (isHovering || isButtonHovered) && !suppressHoverUI && !forceHideHoverFromScroll && !isToolbarOpen && !isDragInteractionLocked && !isPostDragHoverResyncPending && !isWidgetHoverSuppressed
  const canOwnHoverLock = !activeHoverOwner || activeHoverOwner === hoverOwnerRef.current
  const canShowHoverUI = wantsHoverUI && canOwnHoverLock
  const showFloatingLayer = isHandleDragActive || showMenuDropdown || (!isDragInteractionLocked && canShowHoverUI)

  const prevShowFloatingLayerRef = React.useRef(showFloatingLayer)
  const prevIsHoveringRef = React.useRef(isHovering)
  if (prevShowFloatingLayerRef.current !== showFloatingLayer) {
    prevShowFloatingLayerRef.current = showFloatingLayer
  }
  prevIsHoveringRef.current = isHovering

  // useLayoutEffect so lock acquisition + losing-widget re-render happen BEFORE paint.
  // With useEffect this ran AFTER paint → multiple widgets could briefly show floating icons.
  React.useLayoutEffect(() => {
    if (!canShowHoverUI) {
      if (document.documentElement?.dataset?.csWidgetHoverOwner === hoverOwnerRef.current) {
        delete document.documentElement.dataset.csWidgetHoverLock
        delete document.documentElement.dataset.csWidgetHoverOwner
        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
          detail: { locked: false, owner: null },
        }))
      }
      return
    }

    const currentOwner = document.documentElement?.dataset?.csWidgetHoverOwner || null
    if (!currentOwner || currentOwner === hoverOwnerRef.current) {
      document.documentElement.dataset.csWidgetHoverLock = 'true'
      document.documentElement.dataset.csWidgetHoverOwner = hoverOwnerRef.current
      window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
        detail: { locked: true, owner: hoverOwnerRef.current },
      }))
    } else {
      setActiveHoverOwner(currentOwner)
    }

    return () => {
      if (document.documentElement?.dataset?.csWidgetHoverOwner === hoverOwnerRef.current) {
        delete document.documentElement.dataset.csWidgetHoverLock
        delete document.documentElement.dataset.csWidgetHoverOwner
        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
          detail: { locked: false, owner: null },
        }))
      }
    }
  }, [canShowHoverUI])

  // Clear drag tooltip when floating layer hides (handles unmount race where onMouseLeave never fires)
  React.useEffect(() => {
    if (!showFloatingLayer) {
      setDragTooltipPos(null)
    }
  }, [showFloatingLayer])

  React.useEffect(() => {
    if (!showMenuDropdown) {
      setShowDesignSubmenu(false)
      if (document.documentElement?.dataset?.csWidgetMenuOwner === menuOwnerRef.current) {
        delete document.documentElement.dataset.csWidgetMenuOpen
        delete document.documentElement.dataset.csWidgetMenuOwner
        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
          detail: { locked: false, owner: null },
        }))
      }
      return
    }

    document.documentElement.dataset.csWidgetMenuOpen = 'true'
    document.documentElement.dataset.csWidgetMenuOwner = menuOwnerRef.current
    window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
      detail: { locked: true, owner: menuOwnerRef.current },
    }))

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (menuButtonRef.current?.contains(target)) return
      if (menuDropdownRef.current?.contains(target)) return
      setShowMenuDropdown(false)
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMenuDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleOutside, true)
    document.addEventListener('keydown', handleEscape, true)

    return () => {
      document.removeEventListener('mousedown', handleOutside, true)
      document.removeEventListener('keydown', handleEscape, true)
      if (document.documentElement?.dataset?.csWidgetMenuOwner === menuOwnerRef.current) {
        delete document.documentElement.dataset.csWidgetMenuOpen
        delete document.documentElement.dataset.csWidgetMenuOwner
        window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
          detail: { locked: false, owner: null },
        }))
      }
    }
  }, [showMenuDropdown])

  React.useEffect(() => {
    const widget = widgetRef.current
    if (!widget) return

    const wrapper = (widget.closest('.countdown-wrapper, .filemanager-wrapper, .codebox-wrapper, .copybox-wrapper') as HTMLElement | null) || widget

    if (showMenuDropdown) {
      if (menuElevationTargetRef.current !== wrapper) {
        menuElevationTargetRef.current = wrapper
        menuElevationPrevStylesRef.current = {
          zIndex: wrapper.style.zIndex || '',
          position: wrapper.style.position || '',
          hasInlinePosition: wrapper.style.position !== '',
        }
      }

      const computedPosition = typeof window !== 'undefined' ? window.getComputedStyle(wrapper).position : wrapper.style.position
      if (computedPosition === 'static') {
        wrapper.style.position = 'relative'
      }
      wrapper.style.zIndex = '1000000'
      return
    }

    const target = menuElevationTargetRef.current
    const prev = menuElevationPrevStylesRef.current
    if (target && prev) {
      target.style.zIndex = prev.zIndex
      if (prev.hasInlinePosition) {
        target.style.position = prev.position
      } else {
        target.style.removeProperty('position')
      }
    }
    menuElevationTargetRef.current = null
    menuElevationPrevStylesRef.current = null
  }, [showMenuDropdown, widgetRef])

  const handleCopyClick = () => {
    // Prevent spam clicking - only allow if no toast is currently showing
    if (isToastInProgress) return

    onCopyWidget()
    // Get widget position and show toast above it
    if (widgetRef.current) {
      setIsToastInProgress(true)
      const rect = widgetRef.current.getBoundingClientRect()
      setCopyToast({ x: rect.left + rect.width / 2, y: rect.top - 44.5 })
      setTimeout(() => {
        setCopyToast(null)
        setIsToastInProgress(false)
      }, 2500)
    }
  }

  /**
   * After delete/cut: suppress all widget hover for 500ms,
   * then fire a synthetic mousemove so the widget now under the cursor picks up hover.
   */
  const resyncHoverAfterDelete = React.useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    const x = (window as unknown as { _lastMouseX?: number })._lastMouseX
    const y = (window as unknown as { _lastMouseY?: number })._lastMouseY

    // Clear stale global locks held by the deleted widget
    delete document.documentElement.dataset.csWidgetHoverLock
    delete document.documentElement.dataset.csWidgetHoverOwner
    delete document.documentElement.dataset.csWidgetMenuOpen
    delete document.documentElement.dataset.csWidgetMenuOwner
    window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
      detail: { locked: false, owner: null },
    }))
    window.dispatchEvent(new CustomEvent('cs-widget-menu-lock-change', {
      detail: { locked: false, owner: null },
    }))

    // Suppress all widget hover for 500ms while DOM settles
    const suppressUntil = Date.now() + 500
    ;(window as any).__csSuppressWidgetHoverUntil = suppressUntil

    // Clear scroll-hide on all FloatingButtons (DOM reflow after delete may trigger
    // spurious scroll events that set forceHideHoverFromScroll=true).
    window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))

    // Immediately dispatch synthetic mousemove so every widget's handler
    // hits the suppression check and sets isHovering=false right NOW.
    if (typeof x === 'number' && typeof y === 'number') {
      document.dispatchEvent(new MouseEvent('mousemove', {
        bubbles: true, cancelable: true, clientX: x, clientY: y,
      }))
    }

    // After suppression ends, fire synthetic mousemove to re-evaluate hover.
    const dispatchSyntheticMove = (label: string) => {
      const mx = (window as unknown as { _lastMouseX?: number })._lastMouseX
      const my = (window as unknown as { _lastMouseY?: number })._lastMouseY
      if (typeof mx !== 'number' || typeof my !== 'number') return
      // Also clear scroll-hide again right before phase1, in case a late rAF re-set it
      window.dispatchEvent(new CustomEvent('cs-resync-clear-scroll-hide'))
      document.dispatchEvent(new MouseEvent('mousemove', {
        bubbles: true, cancelable: true, clientX: mx, clientY: my,
      }))
    }
    setTimeout(() => dispatchSyntheticMove('phase1@520ms'), 520)
    setTimeout(() => dispatchSyntheticMove('phase2@620ms'), 620)
  }, [iid])

  const markDragHandleIntent = () => {
    if (typeof document === 'undefined') return
    const ts = Date.now()
    document.documentElement.dataset.csLastDragHandleAt = String(ts)
    document.documentElement.dataset.csLastDragHandleWidget = menuIcon
    window.dispatchEvent(new CustomEvent('cs-widget-drag-handle-intent', {
      detail: { at: ts, widget: menuIcon },
    }))
  }

  const suppressSelectionFlash = React.useCallback((durationMs = 350) => {
    if (typeof window === 'undefined') return
    ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + Math.max(180, durationMs)
  }, [])

  const startWidgetDragIsolation = React.useCallback((durationMs = 1200) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    const unlockAt = Date.now() + Math.max(300, durationMs)
    document.documentElement.dataset.csDragHoverLock = 'true'
    document.documentElement.dataset.csDragHoverUnlockAt = String(unlockAt)
    ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + Math.max(320, durationMs)
    window.dispatchEvent(new CustomEvent('cs-drag-hover-lock-change', {
      detail: { locked: true, unlockAt },
    }))
  }, [])

  const releaseWidgetDragIsolation = React.useCallback((delayMs = 180) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    if (widgetDragIsolationReleaseTimerRef.current != null) {
      window.clearTimeout(widgetDragIsolationReleaseTimerRef.current)
      widgetDragIsolationReleaseTimerRef.current = null
    }

    widgetDragIsolationReleaseTimerRef.current = window.setTimeout(() => {
      widgetDragIsolationReleaseTimerRef.current = null

      const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
      if (Number.isFinite(unlockAt) && unlockAt > Date.now() + 2) return

      delete document.documentElement.dataset.csDragHoverLock
      delete document.documentElement.dataset.csDragHoverUnlockAt
      window.dispatchEvent(new CustomEvent('cs-drag-hover-lock-change', {
        detail: { locked: false, unlockAt: 0 },
      }))
    }, Math.max(0, delayMs))
  }, [])

  const resolveWidgetBorderTarget = React.useCallback(() => {
    const current = widgetRef.current
    if (!current) return null
    if (hoverBorderTargetSelector) {
      const selectedTarget = current.querySelector(hoverBorderTargetSelector)
      if (selectedTarget instanceof HTMLElement) {
        return selectedTarget
      }
    }
    return current
  }, [widgetRef, hoverBorderTargetSelector])

  const clearWidgetHoverBorder = React.useCallback(() => {
    const target = hoverBorderTargetRef.current
    const prev = hoverBorderPrevRef.current
    const overlay = hoverBorderOverlayRef.current

    if (overlay && overlay.parentElement) {
      overlay.parentElement.removeChild(overlay)
    }

    if (target && prev) {
      if (prev.hasInlinePosition) {
        target.style.position = prev.position
      } else {
        target.style.removeProperty('position')
      }
    }

    hoverBorderOverlayRef.current = null
    hoverBorderTargetRef.current = null
    hoverBorderPrevRef.current = null
    onFloatingHoverChange?.(false)
  }, [onFloatingHoverChange])

  const applyWidgetHoverBorder = React.useCallback(() => {
    if (isWidgetSelected) {
      clearWidgetHoverBorder()
      return
    }

    const target = resolveWidgetBorderTarget()
    if (!target) return

    const ensureOverlay = () => {
      if (hoverBorderTargetRef.current === target && hoverBorderOverlayRef.current) return

      const hasInlinePosition = target.style.position !== ''
      const currentPosition = target.style.position
      const computedPosition = typeof window !== 'undefined' ? window.getComputedStyle(target).position : currentPosition
      if (computedPosition === 'static') {
        target.style.position = 'relative'
      }

      hoverBorderTargetRef.current = target
      hoverBorderPrevRef.current = {
        position: currentPosition,
        hasInlinePosition,
      }

      const overlay = document.createElement('div')
      const computedStyle = typeof window !== 'undefined' ? window.getComputedStyle(target) : null
      const isOverflowClipping = computedStyle
        ? [computedStyle.overflow, computedStyle.overflowX, computedStyle.overflowY].some(value => value === 'hidden' || value === 'clip' || value === 'auto' || value === 'scroll')
        : false
      const overlayInset = hoverBorderInset ?? (isOverflowClipping ? '0' : '-1.5px')
      overlay.setAttribute('data-cs-widget-hover-outline', 'true')
      Object.assign(overlay.style, {
        position: 'absolute',
        top: overlayInset,
        right: overlayInset,
        bottom: overlayInset,
        left: overlayInset,
        boxShadow: hoverBorderBoxShadow ?? 'inset 0 0 0 2px #5c5e60',
        borderRadius: hoverBorderRadius != null ? String(hoverBorderRadius) : 'inherit',
        pointerEvents: 'none',
        boxSizing: 'border-box',
        zIndex: '1000001',
      })
      target.appendChild(overlay)
      hoverBorderOverlayRef.current = overlay
    }

    ensureOverlay()
    onFloatingHoverChange?.(true)
  }, [resolveWidgetBorderTarget, onFloatingHoverChange, isWidgetSelected, clearWidgetHoverBorder, hoverBorderInset, hoverBorderBoxShadow, hoverBorderRadius])

  React.useEffect(() => {
    let scrollRaf: number | null = null

    const resyncHoverAfterScroll = () => {
      if (scrollRaf != null) return
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = null

        if (isPointerInsideFloatingControls()) {
          setIsButtonHovered(true)
          applyWidgetHoverBorder()
          setForceHideHoverFromScroll(false)
          return
        }

        const point = lastPointerPosRef.current
        if (!point) return

        const hovered = document.elementFromPoint(point.x, point.y) as Node | null
        const insideFloating = isInsideFloatingControls(hovered)
        const insideWidget = Boolean(hovered && widgetRef.current?.contains(hovered))
        const wrapper = widgetRef.current
          ? ((widgetRef.current.closest('.countdown-wrapper, .filemanager-wrapper, .codebox-wrapper, .copybox-wrapper') as HTMLElement | null) || widgetRef.current)
          : null
        const wrapperRect = wrapper?.getBoundingClientRect()
        const insideWrapperBounds = !!wrapperRect && point.x >= wrapperRect.left && point.x <= wrapperRect.right && point.y >= wrapperRect.top && point.y <= wrapperRect.bottom
        const insideMarginZone = !!wrapperRect && point.x >= 0 && point.x < wrapperRect.left && point.y >= wrapperRect.top && point.y <= wrapperRect.bottom

        if (insideFloating || insideWidget || insideWrapperBounds || insideMarginZone) {
          if (insideFloating) {
            setIsButtonHovered(true)
            applyWidgetHoverBorder()
          }
          setForceHideHoverFromScroll(false)
          return
        }

        setForceHideHoverFromScroll(true)
        setIsButtonHovered(false)
        clearWidgetHoverBorder()
        setShowDesignSubmenu(false)
        setShowMenuDropdown(false)
      })
    }

    const wheelOptions: AddEventListenerOptions = { capture: true, passive: true }
    window.addEventListener('scroll', resyncHoverAfterScroll, true)
    document.addEventListener('scroll', resyncHoverAfterScroll, true)
    window.addEventListener('wheel', resyncHoverAfterScroll, wheelOptions)

    return () => {
      if (scrollRaf != null) {
        window.cancelAnimationFrame(scrollRaf)
      }
      window.removeEventListener('scroll', resyncHoverAfterScroll, true)
      document.removeEventListener('scroll', resyncHoverAfterScroll, true)
      window.removeEventListener('wheel', resyncHoverAfterScroll, wheelOptions)
    }
  }, [
    applyWidgetHoverBorder,
    clearWidgetHoverBorder,
    isInsideFloatingControls,
    isPointerInsideFloatingControls,
    setIsButtonHovered,
    widgetRef,
  ])

  // After delete/cut, DOM reflow may trigger spurious scroll events that lock
  // forceHideHoverFromScroll=true.  This listener resets it explicitly.
  React.useEffect(() => {
    const handleClearScrollHide = () => {
      setForceHideHoverFromScroll(false)
    }
    window.addEventListener('cs-resync-clear-scroll-hide', handleClearScrollHide)
    return () => window.removeEventListener('cs-resync-clear-scroll-hide', handleClearScrollHide)
  }, [])

  React.useEffect(() => {
    const finishIsolation = (event?: Event) => {
      const eventType = event?.type ?? null
      const isPointerOrMouseRelease = eventType === 'mouseup' || eventType === 'pointerup'
      if (
        isPointerOrMouseRelease
        && !isHandleDragActive
        && !isNativeDragInProgress
        && !isGlobalDragHoverLocked
        && !isPostDragHoverResyncPending
      ) {
        debugHover('finishIsolation-skip-release', { eventType })
        return
      }

      setIsHandleDragActive(false)
      releaseWidgetDragIsolation(180)

      const stillInsideFloating = isPointerInsideFloatingControls()
      debugHover('finishIsolation', { stillInsideFloating })

      if (stillInsideFloating || showMenuDropdown || showDesignSubmenu) {
        setIsButtonHovered(true)
        applyWidgetHoverBorder()
        debugHover('finishIsolation-keep-hover')
        return
      }

      setIsButtonHovered(false)
      setDragTooltipPos(null)
      setMenuTooltipPos(null)
      clearWidgetHoverBorder()
      debugHover('finishIsolation-clear-hover')
    }

    window.addEventListener('dragend', finishIsolation, true)
    window.addEventListener('drop', finishIsolation, true)
    window.addEventListener('mouseup', finishIsolation, true)
    window.addEventListener('pointerup', finishIsolation, true)

    return () => {
      window.removeEventListener('dragend', finishIsolation, true)
      window.removeEventListener('drop', finishIsolation, true)
      window.removeEventListener('mouseup', finishIsolation, true)
      window.removeEventListener('pointerup', finishIsolation, true)
    }
  }, [
    releaseWidgetDragIsolation,
    isPointerInsideFloatingControls,
    applyWidgetHoverBorder,
    clearWidgetHoverBorder,
    setIsButtonHovered,
    isHandleDragActive,
    isNativeDragInProgress,
    isGlobalDragHoverLocked,
    isPostDragHoverResyncPending,
    showMenuDropdown,
    showDesignSubmenu,
    debugHover,
  ])

  React.useEffect(() => {
    if (!isButtonHovered) return
    if (isHandleDragActive || showMenuDropdown || showDesignSubmenu) return

    const resyncHoverState = () => {
      if (isPointerInsideFloatingControls()) return
      setIsButtonHovered(false)
      setDragTooltipPos(null)
      setMenuTooltipPos(null)
      clearWidgetHoverBorder()
      debugHover('pointer-resync-clear-hover')
    }

    window.addEventListener('pointermove', resyncHoverState, true)
    window.addEventListener('mousemove', resyncHoverState, true)
    return () => {
      window.removeEventListener('pointermove', resyncHoverState, true)
      window.removeEventListener('mousemove', resyncHoverState, true)
    }
  }, [
    isButtonHovered,
    isHandleDragActive,
    showMenuDropdown,
    showDesignSubmenu,
    isPointerInsideFloatingControls,
    clearWidgetHoverBorder,
    setIsButtonHovered,
    debugHover,
  ])

  React.useEffect(() => {
    let releaseRaf1: number | null = null
    let releaseRaf2: number | null = null

    const preserveHoverOnRelease = (event: MouseEvent | PointerEvent) => {
      if (showMenuDropdown || showDesignSubmenu) return

      const releaseTarget = event.target as Node | null
      const stillInsideFloating = isInsideFloatingControls(releaseTarget) || isPointerInsideFloatingControls()
      if (!stillInsideFloating) return

      setIsButtonHovered(true)
      applyWidgetHoverBorder()
      debugHover('release-preserve-hover', { eventType: event.type })

      if (releaseRaf1 != null) {
        window.cancelAnimationFrame(releaseRaf1)
      }
      if (releaseRaf2 != null) {
        window.cancelAnimationFrame(releaseRaf2)
      }

      releaseRaf1 = window.requestAnimationFrame(() => {
        releaseRaf1 = null
        if (!isPointerInsideFloatingControls()) return
        setIsButtonHovered(true)
        applyWidgetHoverBorder()

        releaseRaf2 = window.requestAnimationFrame(() => {
          releaseRaf2 = null
          if (!isPointerInsideFloatingControls()) return
          setIsButtonHovered(true)
          applyWidgetHoverBorder()
        })
      })
    }

    window.addEventListener('mouseup', preserveHoverOnRelease, true)
    window.addEventListener('pointerup', preserveHoverOnRelease, true)

    return () => {
      window.removeEventListener('mouseup', preserveHoverOnRelease, true)
      window.removeEventListener('pointerup', preserveHoverOnRelease, true)
      if (releaseRaf1 != null) {
        window.cancelAnimationFrame(releaseRaf1)
      }
      if (releaseRaf2 != null) {
        window.cancelAnimationFrame(releaseRaf2)
      }
    }
  }, [
    showMenuDropdown,
    showDesignSubmenu,
    isInsideFloatingControls,
    isPointerInsideFloatingControls,
    applyWidgetHoverBorder,
    setIsButtonHovered,
    debugHover,
  ])

  React.useEffect(() => {
    const updateDragPosition = (clientX: number, clientY: number) => {
      const deltaX = (clientX - previewDragStartRef.current.x) * -0.2
      const deltaY = (clientY - previewDragStartRef.current.y) * -0.2
      const newX = Math.max(0, Math.min(100, previewDragStartRef.current.posX + deltaX))
      const newY = Math.max(0, Math.min(100, previewDragStartRef.current.posY + deltaY))
      onDesignImagePositionChange?.({ x: newX, y: newY })
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (!previewDragActiveRef.current || !onDesignImagePositionChange) return
      updateDragPosition(e.clientX, e.clientY)
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (!previewDragActiveRef.current || !onDesignImagePositionChange) return
      if (previewDragPointerIdRef.current !== null && e.pointerId !== previewDragPointerIdRef.current) return
      updateDragPosition(e.clientX, e.clientY)
    }

    const handleMouseUp = (e: MouseEvent) => {
      const wasPreviewDragging = previewDragActiveRef.current
      previewDragActiveRef.current = false
      previewDragPointerIdRef.current = null
      setIsPreviewDragging(false)
      if (wasPreviewDragging) {
        suppressToolbarSelectionFromDesign(1200)
        const hovered = document.elementFromPoint(e.clientX, e.clientY) as Node | null
        const stillInsideFloating = isInsideFloatingControls(hovered)
        if (!stillInsideFloating) {
          setIsButtonHovered(false)
          clearWidgetHoverBorder()
          setShowDesignSubmenu(false)
          setShowMenuDropdown(false)
        }
      }
    }

    const handlePointerUp = (e: PointerEvent) => {
      if (previewDragPointerIdRef.current !== null && e.pointerId !== previewDragPointerIdRef.current) return
      const wasPreviewDragging = previewDragActiveRef.current
      previewDragActiveRef.current = false
      previewDragPointerIdRef.current = null
      setIsPreviewDragging(false)
      if (wasPreviewDragging) {
        suppressToolbarSelectionFromDesign(1200)
        const hovered = document.elementFromPoint(e.clientX, e.clientY) as Node | null
        const stillInsideFloating = isInsideFloatingControls(hovered)
        if (!stillInsideFloating) {
          setIsButtonHovered(false)
          clearWidgetHoverBorder()
          setShowDesignSubmenu(false)
          setShowMenuDropdown(false)
        }
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [onDesignImagePositionChange, clearWidgetHoverBorder, isInsideFloatingControls, setIsButtonHovered, suppressToolbarSelectionFromDesign])

  React.useEffect(() => {
    if (!showMenuDropdown) return

    const handlePointerMove = (e: PointerEvent) => {
      if (previewDragActiveRef.current) return
      if (isPointerInsideFloatingControls()) return
      const hovered = document.elementFromPoint(e.clientX, e.clientY) as Node | null
      if (isInsideMenuControls(hovered)) return
      setShowDesignSubmenu(false)
      setShowMenuDropdown(false)

      if (isInsideDragHoverControls(hovered)) {
        setIsButtonHovered(true)
        applyWidgetHoverBorder()
        return
      }

      setIsButtonHovered(false)
      clearWidgetHoverBorder()
    }

    window.addEventListener('pointermove', handlePointerMove, true)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove, true)
    }
  }, [showMenuDropdown, applyWidgetHoverBorder, clearWidgetHoverBorder, isInsideDragHoverControls, isInsideMenuControls, isPointerInsideFloatingControls, setIsButtonHovered])

  React.useEffect(() => {
    if (isWidgetSelected) {
      clearWidgetHoverBorder()
      return
    }
    if (!showFloatingLayer && !showMenuDropdown) {
      clearWidgetHoverBorder()
    }
  }, [showFloatingLayer, showMenuDropdown, clearWidgetHoverBorder, isWidgetSelected])

  React.useEffect(() => {
    if (isButtonHovered || showMenuDropdown || isHandleDragActive) return
    clearWidgetHoverBorder()
  }, [isButtonHovered, showMenuDropdown, isHandleDragActive, clearWidgetHoverBorder])

  React.useEffect(() => {
    if (!isDragInteractionLocked) return
    setShowMenuDropdown(false)
    setShowDesignSubmenu(false)
    setIsButtonHovered(false)
    clearWidgetHoverBorder()
  }, [isDragInteractionLocked, setIsButtonHovered, clearWidgetHoverBorder])

  React.useEffect(() => {
    if (showDesignSubmenu) return
    setHoveredDesignHint(null)
  }, [showDesignSubmenu])

  return (
    <>
      <input
        ref={designImageInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleDesignImageInput}
      />
      {showFloatingLayer && (
        <>
          {/* Invisible bridge for hover continuity - delete button (right) */}
          {showDelete && (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: -40,
                  right: -6,
                  width: 46,
                  height: 48,
                  zIndex: 14,
                }}
                onMouseEnter={() => setIsButtonHovered(true)}
                onMouseLeave={() => setIsButtonHovered(false)}
              />
              {/* Delete button - right side */}
              <button
                aria-label={deleteLabel}
                onMouseDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onClick={async (e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setShowDesignSubmenu(false)
                  setShowMenuDropdown(false)
                  setIsButtonHovered(false)
                  clearWidgetHoverBorder()
                  // Suppress hover immediately so nothing flashes during async delete
                  ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 2000
                  await onDelete()
                  // Now widget is actually deleted — run full resync
                  resyncHoverAfterDelete()
                }}
                style={{
                  position: 'absolute',
                  top: -24,
                  right: 0,
                  width: 20,
                  height: 20,
                  background: '#fff',
                  border: '1px solid #2C2F2E',
                  borderRadius: 2,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'none',
                  padding: 0,
                  zIndex: 15,
                  opacity: canShowHoverUI ? 1 : 0,
                  pointerEvents: canShowHoverUI ? 'auto' : 'none',
                }}
                onMouseEnter={(e) => {
                  setIsButtonHovered(true)
                  e.currentTarget.style.background = '#ffebeb'
                  const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null
                  if (svg) svg.setAttribute('stroke', '#ef4444')
                }}
                onMouseLeave={(e) => {
                  setIsButtonHovered(false)
                  e.currentTarget.style.background = '#fff'
                  const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null
                  if (svg) svg.setAttribute('stroke', '#2C2F2E')
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: 'translate(0.5px, -0.2px)' }}>
                  <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </>
          )}

          {/* Invisible bridge for hover continuity - copy widget button */}
          {showCopy && (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: -40,
                  right: 26,
                  width: 70,
                  height: 48,
                  zIndex: 14,
                }}
                onMouseEnter={() => setIsButtonHovered(true)}
                onMouseLeave={() => setIsButtonHovered(false)}
              />
              {/* Copy Widget button - left of delete */}
              <button
                aria-label={copyLabel}
                onMouseDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onClick={handleCopyClick}
                style={{
                  position: 'absolute',
                  top: -24,
                  right: 24,
                  width: 20,
                  height: 20,
                  background: '#fff',
                  border: '1px solid #2C2F2E',
                  borderRadius: 2,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'none',
                  padding: 0,
                  zIndex: 15,
                  opacity: canShowHoverUI ? 1 : 0,
                  pointerEvents: canShowHoverUI ? 'auto' : 'none',
                }}
                onMouseEnter={(e) => {
                  setIsButtonHovered(true)
                  e.currentTarget.style.background = '#f5f5f5'
                  const svg = e.currentTarget.querySelector('svg') as SVGElement | null
                  if (svg) {
                    const rects = svg.querySelectorAll('rect')
                    rects.forEach(rect => rect.setAttribute('stroke', '#2C2F2E'))
                  }
                }}
                onMouseLeave={(e) => {
                  setIsButtonHovered(false)
                  e.currentTarget.style.background = '#fff'
                  const svg = e.currentTarget.querySelector('svg') as SVGElement | null
                  if (svg) {
                    const rects = svg.querySelectorAll('rect')
                    rects.forEach(rect => rect.setAttribute('stroke', '#2C2F2E'))
                  }
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: 'translateX(0.7px)' }}>
                  <rect x="9" y="9" width="13" height="13" rx="2" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </>
          )}

          {/* Invisible bridge for hover continuity - edit button */}
          {showEdit && (
            <div
              style={{
                position: 'absolute',
                top: -40,
                right: 58,
                width: 70,
                height: 48,
                zIndex: 14,
              }}
              onMouseEnter={() => setIsButtonHovered(true)}
              onMouseLeave={() => setIsButtonHovered(false)}
            />
          )}
          {/* Edit button - left of copy widget */}
          {showEdit && (
            <button
              aria-label={editLabel}
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              onClick={onEdit}
              style={{
                position: 'absolute',
                top: -24,
                right: 48,
                width: 20,
                height: 20,
                background: '#fff',
                border: '1px solid #2C2F2E',
                borderRadius: 2,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'none',
                padding: 0,
                zIndex: 15,
                opacity: canShowHoverUI ? 1 : 0,
                pointerEvents: canShowHoverUI ? 'auto' : 'none',
              }}
              onMouseEnter={(e) => {
                setIsButtonHovered(true)
                e.currentTarget.style.background = '#f5f5f5'
                const svg = e.currentTarget.querySelector('svg') as SVGElement | null
                if (svg) {
                  const paths = svg.querySelectorAll('path, line')
                  paths.forEach(path => path.setAttribute('stroke', '#2C2F2E'))
                }
              }}
              onMouseLeave={(e) => {
                setIsButtonHovered(false)
                e.currentTarget.style.background = '#fff'
                const svg = e.currentTarget.querySelector('svg') as SVGElement | null
                if (svg) {
                  const paths = svg.querySelectorAll('path, line')
                  paths.forEach(path => path.setAttribute('stroke', '#2C2F2E'))
                }
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: 'translate(0.7px, -0.5px)' }}>
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          )}

          {/* Invisible bridge for hover continuity - left side (drag) */}
          <div
            ref={leftButtonBridgeRef}
            style={{
              position: 'absolute',
              top: 0,
              left: -31,
              width: 8,
              height: 26,
              zIndex: 14,
            }}
            onMouseEnter={() => {
              setIsButtonHovered(true)
            }}
            onMouseLeave={(e) => {
              const next = e.relatedTarget
              if (
                next instanceof Node && (
                  menuButtonRef.current?.contains(next) ||
                  dragHandleRef.current?.contains(next) ||
                  menuDropdownRef.current?.contains(next) ||
                  menuDesignSubmenuRef.current?.contains(next)
                )
              ) {
                return
              }
              setIsButtonHovered(false)
              clearWidgetHoverBorder()
            }}
          />

          <div
            style={{
              position: 'absolute',
              top: 0,
              left: -51,
              zIndex: showMenuDropdown || showDesignSubmenu ? 1000034 : 15,
              opacity: showFloatingLayer ? 1 : 0,
              pointerEvents: showFloatingLayer ? 'auto' : 'none',
            }}
          >
            {/* Menu button - left of drag handle */}
            <button
              ref={menuButtonRef}
              aria-label="Open widget menu"
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              style={{
                width: 22,
                height: 26,
                background: showMenuDropdown ? '#f5f5f5' : 'transparent',
                border: 'none',
                borderRadius: 8,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'none',
                padding: 0,
              }}
              onMouseEnter={() => {
                setIsMenuButtonHovered(true)
                setIsButtonHovered(true)
                applyWidgetHoverBorder()
                const btnRect = menuButtonRef.current?.getBoundingClientRect()
                if (btnRect) {
                  const dropdownWidth = 145
                  const fitsLeft = btnRect.right - dropdownWidth > 0
                  setMenuDropdownAlign(fitsLeft ? 'left' : 'right')
                  setMenuTooltipPos({ x: btnRect.left + btnRect.width / 2, y: btnRect.top })
                }
                setShowMenuDropdown(true)
              }}
              onMouseLeave={(e) => {
                setIsMenuButtonHovered(false)
                const next = e.relatedTarget
                if (next instanceof Node && isInsideMenuControls(next)) return
                if (next instanceof Node && isInsideDragHoverControls(next)) {
                  setShowDesignSubmenu(false)
                  setShowMenuDropdown(false)
                  setMenuTooltipPos(null)
                  setIsButtonHovered(true)
                  applyWidgetHoverBorder()
                  return
                }
                setIsButtonHovered(false)
                clearWidgetHoverBorder()
                setShowDesignSubmenu(false)
                setShowMenuDropdown(false)
                setMenuTooltipPos(null)
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <line x1="5" y1="5" x2="19" y2="5" stroke="#999" strokeWidth="2" strokeLinecap="round" />
                <line x1="5" y1="12" x2="19" y2="12" stroke="#999" strokeWidth="2" strokeLinecap="round" />
                <line x1="5" y1="19" x2="19" y2="19" stroke="#999" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>

            {showMenuDropdown && (
              <>
                <div
                  ref={menuDropdownBridgeRef}
                  style={{
                    position: 'absolute',
                    top: 23,
                    ...(menuDropdownAlign === 'left' ? { right: -22 } : { left: 0 }),
                    width: menuDropdownAlign === 'left' ? 126 : 86,
                    height: 6,
                    zIndex: 1000030,
                  }}
                onMouseEnter={() => {
                  setIsMenuButtonHovered(false)
                  setIsButtonHovered(true)
                  applyWidgetHoverBorder()
                  setShowMenuDropdown(true)
                }}
                onMouseLeave={(e) => {
                  const next = e.relatedTarget
                  if (next instanceof Node && (menuDropdownRef.current?.contains(next) || menuButtonRef.current?.contains(next))) return
                  setIsButtonHovered(false)
                  clearWidgetHoverBorder()
                  setShowDesignSubmenu(false)
                  setShowMenuDropdown(false)
                }}
                />
                <div
                  ref={menuDropdownRef}
                  style={{
                    position: 'absolute',
                    top: 29,
                    ...(menuDropdownAlign === 'left' ? { right: -22 } : { left: 0 }),
                    minWidth: 145,
                    background: '#fff',
                    border: '1px solid #e0e0e0',
                    borderRadius: 8,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    padding: '6px 0',
                    zIndex: 1000031,
                    opacity: 0,
                    transform: 'scale(0.96)',
                    transformOrigin: menuDropdownAlign === 'left' ? 'top right' : 'top left',
                    animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                  }}
                onMouseDown={(e) => e.stopPropagation()}
                onMouseDownCapture={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onMouseEnter={() => {
                  setIsMenuButtonHovered(false)
                  setIsButtonHovered(true)
                  applyWidgetHoverBorder()
                  setShowMenuDropdown(true)
                }}
                onMouseLeave={(e) => {
                  const next = e.relatedTarget
                  if (next instanceof Node && (menuButtonRef.current?.contains(next) || menuDesignSubmenuRef.current?.contains(next))) return
                  setIsButtonHovered(false)
                  clearWidgetHoverBorder()
                  setShowDesignSubmenu(false)
                  setShowMenuDropdown(false)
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
                    {renderMenuIcon()}
                  </span>
                  {menuTitle}
                </div>
                <div style={{ height: 1, background: '#f0f0f0', margin: '2px 10px 2px' }} />
                <div style={{ padding: '0 6px 2px' }}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      onCommentWidget?.()
                      clearWidgetHoverBorder()
                      setShowDesignSubmenu(false)
                      setShowMenuDropdown(false)
                      setIsButtonHovered(false)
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
                  {isDesignMenuEnabled && (
                  <div style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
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
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                        setShowDesignSubmenu(true)
                      }}
                      onMouseLeave={(e) => {
                        const next = e.relatedTarget
                        if (next instanceof Node && menuDesignSubmenuRef.current?.contains(next)) {
                          return
                        }
                        e.currentTarget.style.background = 'transparent'
                        setShowDesignSubmenu(false)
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

                    {showDesignSubmenu && (
                      <>
                        <div
                          style={{
                            position: 'absolute',
                            top: -6,
                            left: '100%',
                            width: 9,
                            height: 'calc(100% + 86px)',
                            zIndex: 1000032,
                          }}
                          onMouseEnter={() => {
                            setIsButtonHovered(true)
                            applyWidgetHoverBorder()
                            setShowDesignSubmenu(true)
                          }}
                        />
                        <div
                          ref={menuDesignSubmenuRef}
                          style={{
                            position: 'absolute',
                            top: -6,
                            left: 'calc(100% + 9px)',
                            background: '#fff',
                            border: '1px solid #e0e0e0',
                            borderRadius: 8,
                            padding: '5px 8px',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                            zIndex: 1000033,
                            width: 250,
                            opacity: 0,
                            transform: 'scale(0.96)',
                            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                          }}
                          onPointerDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                          }}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                          }}
                          onMouseEnter={() => {
                            setIsButtonHovered(true)
                            applyWidgetHoverBorder()
                            setShowDesignSubmenu(true)
                          }}
                          onMouseLeave={(e) => {
                            const next = e.relatedTarget
                            if (next instanceof Node && menuDropdownRef.current?.contains(next)) {
                              setShowDesignSubmenu(false)
                              return
                            }
                            setIsButtonHovered(false)
                            clearWidgetHoverBorder()
                            setShowDesignSubmenu(false)
                            setShowMenuDropdown(false)
                          }}
                        >
                          {onDesignColorSelect && (
                          <>
                          <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Colors</div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4, marginBottom: 4 }}>
                            {FORMELBOX_PASTEL_COLORS.map((color) => (
                              <button
                                key={color}
                                type="button"
                                onPointerDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                }}
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                }}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  suppressSelectionFlash()
                                  onDesignColorSelect?.(color)
                                  setHoveredDesignHint(null)
                                  setShowDesignSubmenu(false)
                                  setShowMenuDropdown(false)
                                  setIsButtonHovered(false)
                                  clearWidgetHoverBorder()
                                }}
                                style={{
                                  width: 20,
                                  height: 20,
                                  background: color,
                                  border: '1px solid #e0e0e0',
                                  borderRadius: '50%',
                                  cursor: 'pointer',
                                  transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.borderRadius = '2px'
                                  const label = FORMELBOX_COLOR_LABELS[color]
                                  if (label) {
                                    setHoveredDesignHint(label)
                                    const rect = e.currentTarget.getBoundingClientRect()
                                    setDesignTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.borderRadius = '50%'
                                  setHoveredDesignHint(null)
                                }}
                              />
                            ))}
                          </div>
                          </>
                          )}
                          {onDesignPresetSelect && (
                          <>
                          <div style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Presets</div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4, marginBottom: 4 }}>
                            {FORMELBOX_BG_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onPointerDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                }}
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                }}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  suppressSelectionFlash()
                                  onDesignPresetSelect?.(preset.id)
                                  setHoveredDesignHint(null)
                                  setShowDesignSubmenu(false)
                                  setShowMenuDropdown(false)
                                  setIsButtonHovered(false)
                                  clearWidgetHoverBorder()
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
                                  border: '1px solid #e0e0e0',
                                  borderRadius: '50%',
                                  cursor: 'pointer',
                                  transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                                  overflow: 'hidden',
                                  position: 'relative',
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.borderRadius = '2px'
                                  setHoveredDesignHint(preset.label)
                                  const rect = e.currentTarget.getBoundingClientRect()
                                  setDesignTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.borderRadius = '50%'
                                  setHoveredDesignHint(null)
                                }}
                              >
                                {!!preset.animation && (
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
                            ))}
                          </div>

                          </>
                          )}

                          {(onDesignImageSelect || designImagePreview) && (
                          <>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: 0, marginBottom: 3 }}>
                            <span style={{ fontSize: 9, fontWeight: 500, color: '#2C2F2E', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Image</span>
                          </div>
                          <div
                            role="button"
                            tabIndex={0}
                            onPointerDown={(e) => {
                              if (!designImagePreview || !onDesignImagePositionChange) return
                              if (e.button !== 0) return
                              e.preventDefault()
                              e.stopPropagation()
                              suppressToolbarSelectionFromDesign(1200)
                              e.currentTarget.setPointerCapture?.(e.pointerId)
                              previewDragPointerIdRef.current = e.pointerId
                              const currentX = designImagePosition?.x ?? 50
                              const currentY = designImagePosition?.y ?? 50
                              previewDragActiveRef.current = true
                              setIsPreviewDragging(true)
                              previewDragStartRef.current = { x: e.clientX, y: e.clientY, posX: currentX, posY: currentY }
                            }}
                            onMouseDown={(e) => {
                              if (!designImagePreview || !onDesignImagePositionChange) return
                              if (e.button !== 0) return
                              e.preventDefault()
                              e.stopPropagation()
                              suppressToolbarSelectionFromDesign(1200)
                              if (previewDragPointerIdRef.current !== null) return
                              previewDragPointerIdRef.current = -1
                              const currentX = designImagePosition?.x ?? 50
                              const currentY = designImagePosition?.y ?? 50
                              previewDragActiveRef.current = true
                              setIsPreviewDragging(true)
                              previewDragStartRef.current = { x: e.clientX, y: e.clientY, posX: currentX, posY: currentY }
                            }}
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setHoveredDesignHint(null)
                              if (designImagePreview) return
                              suppressSelectionFlash(1200)
                              suppressToolbarSelectionFromDesign(1600)
                              designImageInputRef.current?.click()
                            }}
                            onKeyDown={(e) => {
                              setHoveredDesignHint(null)
                              if (designImagePreview) return
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                suppressSelectionFlash(1200)
                                suppressToolbarSelectionFromDesign(1600)
                                designImageInputRef.current?.click()
                              }
                            }}
                            title="Upload image"
                            style={{
                              position: 'relative',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                              width: '100%',
                              height: designImagePreview ? 36 : undefined,
                              padding: designImagePreview ? '0' : '8px 6px',
                              fontSize: 10,
                              color: designImagePreview ? 'transparent' : '#888',
                              background: designImagePreview
                                ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${designImagePreview})`
                                : '#fafafa',
                              backgroundSize: designImagePreview ? `${designImageZoom ?? 140}%` : undefined,
                              backgroundPosition: designImagePreview ? `${designImagePosition?.x ?? 50}% ${designImagePosition?.y ?? 0}%` : undefined,
                              backgroundRepeat: designImagePreview ? 'no-repeat' : undefined,
                              border: '1px dashed #d0d0d0',
                              borderRadius: 4,
                              cursor: designImagePreview
                                ? (onDesignImagePositionChange ? (isPreviewDragging ? 'grabbing' : 'grab') : 'default')
                                : 'pointer',
                              transition: 'border-color 0.15s ease, background 0.15s ease, color 0.15s ease',
                              overflow: 'hidden',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = '#999'
                              if (!designImagePreview) {
                                e.currentTarget.style.background = '#f5f5f5'
                                e.currentTarget.style.color = '#666'
                                setHoveredDesignHint('Upload image')
                                const rect = e.currentTarget.getBoundingClientRect()
                                setDesignTooltipPos({ x: rect.left + rect.width / 2, y: rect.top })
                              }
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = '#d0d0d0'
                              setHoveredDesignHint(null)
                              if (!designImagePreview) {
                                e.currentTarget.style.background = '#fafafa'
                                e.currentTarget.style.color = '#888'
                              }
                            }}
                          >
                            {!designImagePreview && (
                              <>
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                  <line x1="12" y1="5" x2="12" y2="19"/>
                                  <line x1="5" y1="12" x2="19" y2="12"/>
                                </svg>
                                Image
                              </>
                            )}
                            {designImagePreview && (
                              <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 2, zIndex: 10 }}>
                                <button
                                  type="button"
                                  onPointerDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    suppressSelectionFlash()
                                    onDesignImageZoomChange?.(Math.max(50, (designImageZoom ?? 140) - 10))
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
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
                                  type="button"
                                  onPointerDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    suppressSelectionFlash()
                                    onDesignImageZoomChange?.(Math.min(200, (designImageZoom ?? 140) + 10))
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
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
                                  type="button"
                                  onPointerDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    suppressSelectionFlash()
                                    onDesignImageDelete?.()
                                    setShowDesignSubmenu(false)
                                    setShowMenuDropdown(false)
                                    setIsButtonHovered(false)
                                    clearWidgetHoverBorder()
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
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
                            )}
                          </div>
                          </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  )}

                  <div style={{ height: 1, background: '#f0f0f0', margin: '2px 0' }} />

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      suppressSelectionFlash(1200)
                      onCopyWidget()
                      setShowDesignSubmenu(false)
                      setShowMenuDropdown(false)
                      setIsButtonHovered(false)
                      clearWidgetHoverBorder()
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
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16V4a2 2 0 0 1 2-2h12"/></svg>
                    </span>
                    Duplicate
                  </button>

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    onClick={async (e) => {
                      e.stopPropagation()
                      suppressSelectionFlash(1200)
                      setShowDesignSubmenu(false)
                      setShowMenuDropdown(false)
                      setIsButtonHovered(false)
                      clearWidgetHoverBorder()
                      // Suppress hover immediately so nothing flashes during async cut
                      ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 2000
                      await onCutWidget?.()
                      // Now widget is actually deleted — run full resync
                      resyncHoverAfterDelete()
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

                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    onClick={async (e) => {
                      e.stopPropagation()
                      suppressSelectionFlash(1200)
                      setShowDesignSubmenu(false)
                      setShowMenuDropdown(false)
                      setIsButtonHovered(false)
                      clearWidgetHoverBorder()
                      // Suppress hover immediately so nothing flashes during async delete
                      ;(window as any).__csSuppressWidgetHoverUntil = Date.now() + 2000
                      await onDelete()
                      // Now widget is actually deleted — run full resync
                      resyncHoverAfterDelete()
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

          {/* Drag handle - left side (aligned with paragraph drag handle at -27px) */}
          <div
            ref={dragHandleRef}
            data-drag-handle
            draggable
            aria-label={dragLabel}
            onPointerDown={(e) => {
              e.stopPropagation()
              ;(e.nativeEvent as Event).stopImmediatePropagation?.()
              markDragHandleIntent()
              suppressSelectionFlash(700)
              setDragTooltipPos(null)
              debugHover('drag-pointerdown')
            }}
            onMouseDown={(e) => {
              e.stopPropagation()
              ;(e.nativeEvent as Event).stopImmediatePropagation?.()
              markDragHandleIntent()
              suppressSelectionFlash(700)
              setDragTooltipPos(null)
              onDragMouseDown?.()
              debugHover('drag-mousedown')
            }}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              ;(e.nativeEvent as Event).stopImmediatePropagation?.()
            }}
            onDragStart={(e) => {
              startWidgetDragIsolation(2200)
              setIsHandleDragActive(true)
              setDragTooltipPos(null)
              onDragStart?.(e)
              debugHover('drag-start')
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: -27,
              width: 22,
              height: 26,
              background: 'transparent',
              borderRadius: 8,
              cursor: 'grab',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'none',
              padding: 0,
              zIndex: 15,
              opacity: showFloatingLayer ? 1 : 0,
              pointerEvents: showFloatingLayer ? 'auto' : 'none',
            }}
            onMouseEnter={(e) => {
              setIsButtonHovered(true)
              applyWidgetHoverBorder()
              const dragRect = dragHandleRef.current?.getBoundingClientRect()
              if (dragRect) {
                setDragTooltipPos({ x: dragRect.left + dragRect.width / 2, y: dragRect.top })
              }
              e.currentTarget.style.background = '#f5f5f5'
              debugHover('drag-mouseenter')
            }}
            onMouseLeave={(e) => {
              const next = e.relatedTarget
              if (
                next instanceof Node && (
                  menuButtonRef.current?.contains(next) ||
                  leftButtonBridgeRef.current?.contains(next) ||
                  menuDropdownRef.current?.contains(next) ||
                  menuDesignSubmenuRef.current?.contains(next)
                )
              ) {
                setDragTooltipPos(null)
                e.currentTarget.style.background = 'transparent'
                return
              }
              setIsButtonHovered(false)
              clearWidgetHoverBorder()
              setDragTooltipPos(null)
              e.currentTarget.style.background = 'transparent'
              // Restore visibility when mouse leaves
              e.currentTarget.style.visibility = ''
              debugHover('drag-mouseleave')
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
        </>
      )}

      {/* Menu button tooltip */}
      {menuTooltipPos && showMenuDropdown && isMenuButtonHovered && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: menuTooltipPos.y - 3,
              left: menuTooltipPos.x,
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
            Options
          </div>,
          document.body
        )
      }

      {/* Drag button tooltip */}
      {dragTooltipPos && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: dragTooltipPos.y - 3,
              left: dragTooltipPos.x,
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
            Drag to move
          </div>,
          document.body
        )
      }

      {/* Copy Toast */}
      {hoveredDesignHint && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: designTooltipPos.y - 3,
              left: designTooltipPos.x,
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
            {hoveredDesignHint}
          </div>,
          document.body
        )
      }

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
              zIndex: 100000,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              animation: 'toastFadeIn 2.5s ease forwards',
            }}
          >
            Copied
          </div>,
          document.body
        )
      }
    </>
  )
}
