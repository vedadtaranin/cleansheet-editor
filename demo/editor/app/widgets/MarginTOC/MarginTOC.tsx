import React, { useEffect, useState, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import type { Editor } from '@tiptap/react'

interface HeadingData {
  id: string
  text: string
  level: number
  domIndex: number
}

interface MarginTOCProps {
  editorElement: HTMLElement | null
  editor?: Editor | null
  containerElement?: HTMLElement | null
  onHeadingClick?: (headingId: string) => void
  /** Optional title shown above the TOC (e.g. page name) */
  pageTitle?: string
  topOffset?: number
}

export function MarginTOC({ editorElement, editor = null, onHeadingClick, pageTitle, topOffset = 25 }: MarginTOCProps) {
  const [headings, setHeadings] = useState<HeadingData[]>([])
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isForceCollapsed, setIsForceCollapsed] = useState(false)
  const [tocOpenWidth, setTocOpenWidth] = useState(180)
  const [tocMaxHeight, setTocMaxHeight] = useState(360)
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number; placement: 'top' | 'right' } | null>(null)
  const [hoveredHeadingId, setHoveredHeadingId] = useState<string | null>(null)
  const [isHoveringToc, setIsHoveringToc] = useState(false)
  const [isDragHoverLocked, setIsDragHoverLocked] = useState(false)
  const [toggleAnimationName, setToggleAnimationName] = useState<'tocButtonNudgeCollapse' | 'tocButtonNudgeExpand' | null>(null)
  const tocRef = useRef<HTMLDivElement>(null)
  const toggleButtonRef = useRef<HTMLButtonElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const expandedScrollRef = useRef<HTMLDivElement | null>(null)
  const expandedScrollbarOverlayRef = useRef<HTMLDivElement | null>(null)
  const expandedScrollbarThumbRef = useRef<HTMLDivElement | null>(null)
  const expandedScrollbarRafRef = useRef<number | null>(null)
  const collapsedPreviewScrollRef = useRef<HTMLDivElement | null>(null)
  const collapsedPreviewScrollbarOverlayRef = useRef<HTMLDivElement | null>(null)
  const collapsedPreviewScrollbarThumbRef = useRef<HTMLDivElement | null>(null)
  const collapsedPreviewScrollbarRafRef = useRef<number | null>(null)
  const prevHeadingsRef = useRef<string>('')
  const activeHeadingLockRef = useRef<{ id: string | null; until: number }>({ id: null, until: 0 })
  const isCollapsedRef = useRef(isCollapsed)
  const isForceCollapsedRef = useRef(isForceCollapsed)
  const tocOpenWidthRef = useRef(tocOpenWidth)

  // Keep the TOC compact so it never intrudes into the main content column.
  const TOC_MIN_GAP_TO_CONTENT = 20
  const TOC_OPEN_DEFAULT = 180
  const TOC_COLLAPSE_EARLY_BUFFER = 20
  const TOC_HEADING_TEXT_MAX_WIDTH = '100%'
  const STICKY_TOP_OFFSET = 8
  const TOP_ALIGNMENT_NUDGE = -4

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')

  const isWindowTarget = (target: Window | HTMLElement): target is Window =>
    typeof (target as Window).scrollY === 'number'

  const getScrollTop = (target: Window | HTMLElement) =>
    isWindowTarget(target)
      ? (window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0)
      : target.scrollTop

  useEffect(() => {
    isCollapsedRef.current = isCollapsed
  }, [isCollapsed])

  useEffect(() => {
    isForceCollapsedRef.current = isForceCollapsed
  }, [isForceCollapsed])

  useEffect(() => {
    tocOpenWidthRef.current = tocOpenWidth
  }, [tocOpenWidth])

  const updateOverlayScrollbar = useCallback((
    scroller: HTMLDivElement | null,
    overlay: HTMLDivElement | null,
    thumb: HTMLDivElement | null,
  ) => {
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
    const scroller = expandedScrollRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (expandedScrollbarRafRef.current !== null) return
      expandedScrollbarRafRef.current = window.requestAnimationFrame(() => {
        expandedScrollbarRafRef.current = null
        updateOverlayScrollbar(
          expandedScrollRef.current,
          expandedScrollbarOverlayRef.current,
          expandedScrollbarThumbRef.current,
        )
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
      if (expandedScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(expandedScrollbarRafRef.current)
        expandedScrollbarRafRef.current = null
      }
    }
  }, [headings, tocMaxHeight, updateOverlayScrollbar])

  useEffect(() => {
    const scroller = collapsedPreviewScrollRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (collapsedPreviewScrollbarRafRef.current !== null) return
      collapsedPreviewScrollbarRafRef.current = window.requestAnimationFrame(() => {
        collapsedPreviewScrollbarRafRef.current = null
        updateOverlayScrollbar(
          collapsedPreviewScrollRef.current,
          collapsedPreviewScrollbarOverlayRef.current,
          collapsedPreviewScrollbarThumbRef.current,
        )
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
      if (collapsedPreviewScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(collapsedPreviewScrollbarRafRef.current)
        collapsedPreviewScrollbarRafRef.current = null
      }
    }
  }, [headings, isForceCollapsed, isHoveringToc, tocMaxHeight, updateOverlayScrollbar])

  const getScrollParents = useCallback((): Array<Window | HTMLElement> => {
    if (typeof window === 'undefined') return []
    if (!editorElement) return [window]

    const parents: Array<Window | HTMLElement> = []
    let current: HTMLElement | null = editorElement.parentElement

    while (current) {
      const style = window.getComputedStyle(current)
      const isScrollableY = /(auto|scroll|overlay)/.test(style.overflowY)
      if (isScrollableY && current.scrollHeight > current.clientHeight + 1) {
        parents.push(current)
      }
      current = current.parentElement
    }

    parents.push(window)
    return parents
  }, [editorElement])

  const extractHeadings = useCallback(() => {
    if (!editorElement) {
      if (prevHeadingsRef.current) {
        setHeadings([])
        prevHeadingsRef.current = ''
      }
      return
    }

    const headingElements = editorElement.querySelectorAll('h1, h2, h3, h4, h5, h6, h7')
    const extractedHeadings: HeadingData[] = []
    const seenBaseIds = new Map<string, number>()

    headingElements.forEach((el, domIndex) => {
      const htmlEl = el as HTMLElement
      const tagName = htmlEl.tagName.toLowerCase()
      const level = parseInt(tagName.charAt(1), 10)
      const contentEl = htmlEl.querySelector('.cs-heading-content') as HTMLElement | null
      const contentText = (contentEl?.textContent || '')
        .replace(/Überschrift\s+hinzufügen/gi, '')
        .trim()
      const fallbackRawText = htmlEl.textContent?.trim() || ''
      const fallbackText = fallbackRawText
        .replace(/Überschrift\s+hinzufügen/gi, '')
        .replace(/\.\.\.\s*Aufklappen/gi, '')
        .replace(/\bAufklappen\b/gi, '')
        .trim()
      const text = (contentEl ? contentText : fallbackText) || 'Untitled'

      const blockId = (htmlEl.dataset.blockId || '').trim()
      const baseId = blockId
        ? `mtoc-${blockId}`
        : `mtoc-h${level}-${slugify(text) || 'heading'}`
      const seenCount = (seenBaseIds.get(baseId) ?? 0) + 1
      seenBaseIds.set(baseId, seenCount)
      const id = seenCount === 1 ? baseId : `${baseId}-${seenCount}`
      if (htmlEl.id !== id) htmlEl.id = id
      htmlEl.style.scrollMarginTop = '88px'

      extractedHeadings.push({ id, text, level, domIndex })
    })

    const serialized = extractedHeadings.map(h => `${h.id}:${h.level}:${h.text}`).join('|')
    if (serialized !== prevHeadingsRef.current) {
      prevHeadingsRef.current = serialized
      setHeadings(extractedHeadings)
    }
  }, [editorElement])

  const getHeadingElement = useCallback((heading: HeadingData): HTMLElement | null => {
    const byId = document.getElementById(heading.id) as HTMLElement | null
    if (byId) return byId
    if (!editorElement) return null
    const all = editorElement.querySelectorAll('h1, h2, h3, h4, h5, h6, h7')
    return (all[heading.domIndex] as HTMLElement | undefined) ?? null
  }, [editorElement])

  const getSelectionHeadingId = useCallback((): string | null => {
    if (!editor) return null

    try {
      const { selection } = editor.state
      const { $from } = selection

      for (let depth = $from.depth; depth > 0; depth -= 1) {
        const node = $from.node(depth)
        if (node.type.name !== 'heading') continue

        const headingPos = $from.before(depth)
        const headingDom = editor.view.nodeDOM(headingPos) as HTMLElement | null
        if (headingDom?.id) return headingDom.id

        const blockId = String((node.attrs as any)?.blockId ?? '').trim()
        if (blockId) {
          const byBlockId = headings.find((h) => h.id === `mtoc-${blockId}`)
          if (byBlockId) return byBlockId.id
        }

        break
      }
    } catch {
      // ignore
    }

    return null
  }, [editor, headings])

  const updateActiveHeading = useCallback(() => {
    if (headings.length === 0 || !editorElement) return

    const now = Date.now()
    const lockedId = activeHeadingLockRef.current.id
    const lockActive = lockedId && now < activeHeadingLockRef.current.until

    // User clicked a TOC item: keep that row active briefly, regardless of
    // transient editor/scroll races (especially when headings are very close).
    if (lockActive) {
      setActiveHeadingId((prev) => (prev === lockedId ? prev : lockedId))
      return
    }

    const selectionHeadingId = getSelectionHeadingId()
    if (selectionHeadingId) {
      setActiveHeadingId((prev) => (prev === selectionHeadingId ? prev : selectionHeadingId))
      return
    }

    const ACTIVATION_TOP = STICKY_TOP_OFFSET + 2
    let activeId: string | null = null

    for (let i = 0; i < headings.length; i++) {
      const el = getHeadingElement(headings[i])
      if (el) {
        const rect = el.getBoundingClientRect()
        if (rect.top <= ACTIVATION_TOP) {
          activeId = headings[i].id
        }
      }
    }

    if (!activeId && headings.length > 0) {
      activeId = headings[0].id
    }

    setActiveHeadingId((prev) => (prev === activeId ? prev : activeId))
  }, [headings, editorElement, getHeadingElement, getSelectionHeadingId])

  useEffect(() => {
    if (!editorElement) return

    extractHeadings()

    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    const debouncedExtract = () => {
      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(extractHeadings, 300)
    }

    const observer = new MutationObserver((mutations) => {
      const hasStructuralChange = mutations.some(m =>
        m.type === 'childList' || m.type === 'characterData'
      )
      if (hasStructuralChange) {
        debouncedExtract()
      }
    })

    observer.observe(editorElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: false,
    })

    return () => {
      observer.disconnect()
      if (debounceTimer) clearTimeout(debounceTimer)
    }
  }, [editorElement, extractHeadings])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const scrollParents = getScrollParents()

    let rafId: number | null = null
    const handleScroll = () => {
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        updateActiveHeading()
        rafId = null
      })
    }

    scrollParents.forEach((target) => target.addEventListener('scroll', handleScroll, { passive: true }))
    document.addEventListener('scroll', handleScroll, { passive: true, capture: true })
    window.addEventListener('resize', handleScroll)
    handleScroll()

    return () => {
      scrollParents.forEach((target) => target.removeEventListener('scroll', handleScroll))
      document.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleScroll)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [updateActiveHeading, headings.length, getScrollParents])

  // Position handled by CSS sticky — no JS scroll tracking needed.

  useEffect(() => {
    if (typeof window === 'undefined') return
    const tocEl = tocRef.current
    if (!tocEl) return

    let rafId: number | null = null

    const updateMaxHeight = () => {
      const rect = tocEl.getBoundingClientRect()
      const TOC_BOTTOM_SAFE = 16
      const TOC_CHROME_HEIGHT = 48
      const available = Math.floor(window.innerHeight - rect.top - TOC_BOTTOM_SAFE - TOC_CHROME_HEIGHT)
      const next = Math.max(140, available)
      setTocMaxHeight((prev) => (prev === next ? prev : next))
      rafId = null
    }

    const onMeasure = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(updateMaxHeight)
    }

    onMeasure()
    window.addEventListener('resize', onMeasure)

    return () => {
      window.removeEventListener('resize', onMeasure)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [headings.length])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const updateTocSizing = (source: string, verbose = true) => {
      if (!editorElement) {
        if (tocOpenWidthRef.current !== TOC_OPEN_DEFAULT) {
          tocOpenWidthRef.current = TOC_OPEN_DEFAULT
          setTocOpenWidth(TOC_OPEN_DEFAULT)
        }
        return
      }

      const editorLeft = editorElement.getBoundingClientRect().left
      const currentTocWidth = (isCollapsedRef.current || isForceCollapsedRef.current)
        ? 56
        : TOC_OPEN_DEFAULT
      const availableForOpen = Math.max(0, Math.floor(editorLeft - TOC_MIN_GAP_TO_CONTENT))
      const shouldForceCollapse = availableForOpen < (TOC_OPEN_DEFAULT + TOC_COLLAPSE_EARLY_BUFFER)

      if (shouldForceCollapse) {
        if (!isForceCollapsedRef.current) {
          isForceCollapsedRef.current = true
          isCollapsedRef.current = true
          setIsForceCollapsed(true)
          setIsCollapsed(true)
        }
      } else if (isForceCollapsedRef.current) {
        isForceCollapsedRef.current = false
        setIsForceCollapsed(false)
        isCollapsedRef.current = false
        setIsCollapsed(false)
      }
    }

    let rafId: number | null = null
    let trailingTimer: number | null = null
    let settleTimers: number[] = []
    let resizeLoopUntil = 0
    const RESIZE_LOOP_MS = 520
    const RESIZE_TRAIL_MS = 260
    const RESIZE_SETTLE_STEPS_MS = [80, 180, 360, 720, 1200]

    const runResizeLoop = () => {
      updateTocSizing('raf-loop', false)
      if (Date.now() < resizeLoopUntil) {
        rafId = window.requestAnimationFrame(runResizeLoop)
      } else {
        rafId = null
      }
    }

    const scheduleSettleChecks = (source: string) => {
      if (settleTimers.length > 0) {
        settleTimers.forEach((timerId) => window.clearTimeout(timerId))
      }
      settleTimers = RESIZE_SETTLE_STEPS_MS.map((delayMs) =>
        window.setTimeout(() => {
          updateTocSizing(`${source}:settle-${delayMs}ms`)
        }, delayMs)
      )
    }

    const scheduleSizingCheck = (source: string) => {
      resizeLoopUntil = Date.now() + RESIZE_LOOP_MS
      if (rafId == null) {
        rafId = window.requestAnimationFrame(runResizeLoop)
      }
      if (trailingTimer != null) {
        window.clearTimeout(trailingTimer)
      }
      trailingTimer = window.setTimeout(() => {
        trailingTimer = null
        updateTocSizing(`${source}:trailing`)
      }, RESIZE_TRAIL_MS)
      scheduleSettleChecks(source)
    }

    const onWindowResize = () => scheduleSizingCheck('window.resize')
    const onOrientationChange = () => scheduleSizingCheck('window.orientationchange')
    const onVisualViewportResize = () => scheduleSizingCheck('visualViewport.resize')
    const onVisualViewportScroll = () => scheduleSizingCheck('visualViewport.scroll')

    let resizeObserver: ResizeObserver | null = null

    scheduleSizingCheck('init')
    window.addEventListener('resize', onWindowResize)
    window.addEventListener('orientationchange', onOrientationChange)
    const visualViewport = window.visualViewport
    visualViewport?.addEventListener('resize', onVisualViewportResize)
    visualViewport?.addEventListener('scroll', onVisualViewportScroll)
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleSizingCheck('resizeObserver')
      })
      if (editorElement) {
        resizeObserver.observe(editorElement)
      }
      resizeObserver.observe(document.documentElement)
    }
    return () => {
      window.removeEventListener('resize', onWindowResize)
      window.removeEventListener('orientationchange', onOrientationChange)
      visualViewport?.removeEventListener('resize', onVisualViewportResize)
      visualViewport?.removeEventListener('scroll', onVisualViewportScroll)
      if (resizeObserver) resizeObserver.disconnect()
      if (rafId != null) window.cancelAnimationFrame(rafId)
      if (trailingTimer != null) window.clearTimeout(trailingTimer)
      if (settleTimers.length > 0) {
        settleTimers.forEach((timerId) => window.clearTimeout(timerId))
        settleTimers = []
      }
    }
  }, [editorElement, headings.length])

  const handleHeadingClick = useCallback((heading: HeadingData) => {
    // Set lock immediately so scroll events fired by scrollIntoView can't
    // momentarily overwrite the clicked heading in tight heading stacks.
    activeHeadingLockRef.current = { id: heading.id, until: Date.now() + 2000 }
    setActiveHeadingId(heading.id)

    const el = getHeadingElement(heading)
    if (editor && el) {
      try {
        const view = editor.view
        const pos = view.posAtDOM(el, 0)
        const resolved = view.state.doc.resolve(pos)
        let headingPos: number | null = null

        for (let depth = resolved.depth; depth > 0; depth -= 1) {
          const node = resolved.node(depth)
          if (node.type.name === 'heading') {
            headingPos = resolved.before(depth)
            break
          }
        }

        if (headingPos != null) {
          const headingNode = editor.state.doc.nodeAt(headingPos)
          const headingEndPos = headingNode
            ? Math.max(headingPos + 1, headingPos + headingNode.nodeSize - 1)
            : headingPos + 1
          editor.chain().focus().setTextSelection(headingEndPos).run()
        }
      } catch {
        // ignore and keep scroll behavior below
      }
    }

    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' })
    }
    onHeadingClick?.(heading.id)
  }, [editor, getHeadingElement, onHeadingClick])

  const handleHeadingMouseDown = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    // Keep editor selection stable while clicking TOC buttons.
    // This avoids a transient blur/selection race that can require a second click.
    event.preventDefault()
  }, [])

  useEffect(() => {
    if (!editor) return

    const handleSelectionUpdate = () => {
      const now = Date.now()
      const lock = activeHeadingLockRef.current
      if (lock.id && now < lock.until) {
        setActiveHeadingId((prev) => (prev === lock.id ? prev : lock.id))
        return
      }

      const id = getSelectionHeadingId()
      if (!id) return
      setActiveHeadingId((prev) => (prev === id ? prev : id))
    }

    editor.on('selectionUpdate', handleSelectionUpdate)
    editor.on('update', handleSelectionUpdate)
    return () => {
      editor.off('selectionUpdate', handleSelectionUpdate)
      editor.off('update', handleSelectionUpdate)
    }
  }, [editor, getSelectionHeadingId])

  const showToggleTooltip = useCallback((buttonEl: HTMLButtonElement, collapsedState: boolean) => {
    const buttonRect = buttonEl.getBoundingClientRect()
    const iconEl = buttonEl.querySelector('svg') as SVGSVGElement | null
    const iconRect = iconEl?.getBoundingClientRect()
    const anchorRect = iconRect ?? buttonRect

    setTooltip({
      text: collapsedState ? 'Show' : 'Hide',
      x: anchorRect.right + 3,
      y: anchorRect.top + anchorRect.height / 2,
      placement: 'right',
    })
  }, [])

  const handleToggleClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const editorLeft = editorElement?.getBoundingClientRect().left
    const availableForOpen = typeof editorLeft === 'number'
      ? Math.max(0, Math.floor(editorLeft - TOC_MIN_GAP_TO_CONTENT))
      : Number.POSITIVE_INFINITY
    const isForceCollapsedByGeometry = availableForOpen < (TOC_OPEN_DEFAULT + TOC_COLLAPSE_EARLY_BUFFER)

    if (isForceCollapsed || isForceCollapsedByGeometry) {
      setTooltip(null)
      return
    }

    const pointerX = e.clientX
    const pointerY = e.clientY
    const nextCollapsed = !isCollapsed

    setToggleAnimationName(nextCollapsed ? 'tocButtonNudgeCollapse' : 'tocButtonNudgeExpand')
    window.setTimeout(() => setToggleAnimationName(null), 320)

    isCollapsedRef.current = nextCollapsed
    setIsCollapsed(nextCollapsed)

    requestAnimationFrame(() => {
      const buttonEl = toggleButtonRef.current
      if (!buttonEl) return
      const rect = buttonEl.getBoundingClientRect()
      const isPointerInside = pointerX >= rect.left && pointerX <= rect.right && pointerY >= rect.top && pointerY <= rect.bottom
      if (!isPointerInside) {
        setTooltip(null)
        return
      }
      showToggleTooltip(buttonEl, nextCollapsed)
    })
  }, [editorElement, isCollapsed, isForceCollapsed, showToggleTooltip])

  useEffect(() => {
    if (!tooltip || typeof window === 'undefined') return
    const el = tooltipRef.current
    if (!el) return

    const rect = el.getBoundingClientRect()
    const VIEWPORT_PADDING = 8
    const maxWidth = window.innerWidth - VIEWPORT_PADDING * 2
    if (maxWidth <= 0) return

    const tooltipWidth = Math.min(rect.width, maxWidth)
    let nextX = tooltip.x

    if (tooltip.placement === 'right') {
      const minX = VIEWPORT_PADDING
      const maxX = window.innerWidth - VIEWPORT_PADDING - tooltipWidth
      nextX = Math.max(minX, Math.min(nextX, maxX))
    } else {
      const halfWidth = tooltipWidth / 2
      const minCenterX = VIEWPORT_PADDING + halfWidth
      const maxCenterX = window.innerWidth - VIEWPORT_PADDING - halfWidth
      nextX = Math.max(minCenterX, Math.min(nextX, maxCenterX))
    }

    if (Math.abs(nextX - tooltip.x) > 0.5) {
      setTooltip((prev) => {
        if (!prev) return prev
        if (Math.abs(nextX - prev.x) <= 0.5) return prev
        return { ...prev, x: nextX }
      })
    }
  }, [tooltip])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (isHoveringToc) {
      document.documentElement.dataset.marginTocHover = 'true'
    } else {
      delete document.documentElement.dataset.marginTocHover
    }

    return () => {
      delete document.documentElement.dataset.marginTocHover
    }
  }, [isHoveringToc])

  useEffect(() => {
    if (typeof document === 'undefined') return

    const readLock = () => {
      const lockFlag = document.documentElement.dataset.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
      return lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())
    }

    const sync = () => {
      const locked = readLock()
      setIsDragHoverLocked(locked)
      if (locked) {
        setIsHoveringToc(false)
        setTooltip(null)
      }
    }

    sync()
    window.addEventListener('dragstart', sync, true)
    window.addEventListener('dragend', sync, true)
    window.addEventListener('drop', sync, true)
    window.addEventListener('cs-drag-hover-lock-change', sync)

    return () => {
      window.removeEventListener('dragstart', sync, true)
      window.removeEventListener('dragend', sync, true)
      window.removeEventListener('drop', sync, true)
      window.removeEventListener('cs-drag-hover-lock-change', sync)
    }
  }, [])

  if (headings.length === 0) return null

  const editorLeft = editorElement?.getBoundingClientRect().left
  const collapsedWidth = 56
  const currentTocWidth = (isCollapsed || isForceCollapsed) ? collapsedWidth : TOC_OPEN_DEFAULT
  const availableForOpen = typeof editorLeft === 'number'
    ? Math.max(0, Math.floor(editorLeft - TOC_MIN_GAP_TO_CONTENT))
    : Number.POSITIVE_INFINITY
  const isForceCollapsedByGeometry = availableForOpen < (TOC_OPEN_DEFAULT + TOC_COLLAPSE_EARLY_BUFFER)
  const effectiveForceCollapsed = isForceCollapsed || isForceCollapsedByGeometry
  const effectiveCollapsed = isCollapsed || effectiveForceCollapsed

  // Calculate left margin center position (approx 75px from left edge to center of ~150px margin)
  return (
    <div
      ref={tocRef}
      style={{
        position: 'sticky',
        top: STICKY_TOP_OFFSET,
        alignSelf: 'flex-start',
        marginTop: topOffset,
        marginRight: TOC_MIN_GAP_TO_CONTENT,
        display: 'flex',
        flexDirection: 'column',
        gap: effectiveCollapsed ? 0 : 1,
        padding: '10px 10px 10px 12px',
        width: effectiveCollapsed ? 56 : tocOpenWidth,
        maxWidth: effectiveCollapsed ? 56 : tocOpenWidth,
        boxSizing: 'border-box',
        background: 'transparent',
        border: 'none',
        borderRadius: 0,
        boxShadow: 'none',
        opacity: 0.92,
        transition: 'opacity 0.2s ease, margin-top 300ms cubic-bezier(0.4,0,0.2,1), width 260ms cubic-bezier(0.22,0.61,0.36,1), max-width 260ms cubic-bezier(0.22,0.61,0.36,1)',
        zIndex: 10,
        pointerEvents: isDragHoverLocked ? 'none' : 'auto',
      }}
      onMouseEnter={(e) => {
        if (isDragHoverLocked) return
        setIsHoveringToc(true)
        e.currentTarget.style.opacity = '1'
      }}
      onMouseLeave={(e) => {
        if (isDragHoverLocked) return
        setIsHoveringToc(false)
        e.currentTarget.style.opacity = '0.95'
        setTooltip(null)
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', width: '100%', marginBottom: effectiveCollapsed ? 0 : -2 }}>
        <button
          ref={toggleButtonRef}
          type="button"
          onClick={handleToggleClick}
          aria-label={effectiveCollapsed ? 'Open contents' : 'Minimize contents'}
          style={{
            width: 34,
            height: 34,
            border: 'none',
            borderRadius: 6,
            background: 'transparent',
            color: '#666',
            padding: 0,
            marginLeft: -1.5,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            cursor: 'pointer',
            flexShrink: 0,
            animation: toggleAnimationName ? `${toggleAnimationName} 320ms cubic-bezier(0.22,0.61,0.36,1)` : undefined,
            transition: 'color 0.15s ease',
          }}
          onMouseEnter={(e) => {
            if (!effectiveForceCollapsed) {
              showToggleTooltip(e.currentTarget, effectiveCollapsed)
            } else {
              setTooltip(null)
            }
            e.currentTarget.style.color = '#000'
          }}
          onMouseLeave={(e) => {
            setTooltip(null)
            e.currentTarget.style.color = '#666'
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: 'block' }}>
            {effectiveCollapsed ? (
              <>
                <path d="M3 5h18M3 10h14M3 15h18M3 20h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <polyline points="17 6 11 12 17 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <polyline points="10 6 4 12 10 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </>
            )}
          </svg>
        </button>
      </div>

      <div
        style={{
          maxHeight: effectiveCollapsed ? 0 : tocMaxHeight,
          overflow: 'hidden',
          opacity: effectiveCollapsed ? 0 : 1,
          transform: effectiveCollapsed ? 'translateX(-96px)' : 'translateX(0)',
          transformOrigin: 'top left',
          pointerEvents: effectiveCollapsed ? 'none' : 'auto',
          transition: effectiveCollapsed
            ? 'max-height 360ms cubic-bezier(0.22,0.61,0.36,1), opacity 360ms cubic-bezier(0.22,0.61,0.36,1), transform 360ms cubic-bezier(0.22,0.61,0.36,1)'
            : 'max-height 260ms cubic-bezier(0.22,0.61,0.36,1), opacity 260ms cubic-bezier(0.22,0.61,0.36,1), transform 260ms cubic-bezier(0.22,0.61,0.36,1)',
        }}
      >
      <div
        style={{
          position: 'relative',
          width: 'calc(100% + 2px)',
          marginRight: -2,
        }}
      >
      <div
        ref={expandedScrollRef}
        className="margin-toc-scroll-area"
        style={{
          maxHeight: tocMaxHeight,
          overflowY: 'auto',
          overflowX: 'hidden',
          paddingRight: 4,
          marginRight: -4,
        }}
      >
      {headings.map((heading) => {
        const isActive = heading.id === activeHeadingId
        // Use em-based indentation so deeper (smaller) headings don't look "over-indented".
        // This keeps the perceived delta between levels consistent.
        const indentEm = (heading.level - 1) * 0.45

        const size = heading.level === 1 ? 15 : heading.level === 2 ? 14 : 13
        const lineHeight = heading.level === 1 ? '19px' : heading.level === 2 ? '18px' : '17px'

        return (
          <button
            key={heading.id}
            onClick={() => handleHeadingClick(heading)}
            onMouseDown={handleHeadingMouseDown}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 0,
              padding: '5px 0',
              borderRadius: 6,
              paddingLeft: `${indentEm}em`,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
              maxWidth: '100%',
              overflow: 'hidden',
              transition: 'opacity 0.15s ease',
            }}
            onMouseEnter={(e) => {
              setHoveredHeadingId(heading.id)
              e.currentTarget.style.opacity = '1'
            }}
            onMouseLeave={(e) => {
              setHoveredHeadingId((prev) => (prev === heading.id ? null : prev))
              e.currentTarget.style.opacity = isActive ? '1' : '0.88'
              setTooltip(null)
            }}
          >
            <span
              style={{
                fontSize: size,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: isActive ? 600 : 400,
                color: hoveredHeadingId === heading.id ? '#000' : '#2C2F2E',
                display: 'block',
                width: '100%',
                minWidth: 0,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: TOC_HEADING_TEXT_MAX_WIDTH,
                lineHeight,
                transition: 'opacity 0.15s ease',
                opacity: isActive ? 1 : 0.86,
              }}
              onMouseEnter={(e) => {
                const target = e.currentTarget
                if (target.scrollWidth <= target.clientWidth + 1) return
                const rect = target.getBoundingClientRect()
                setTooltip({
                  text: heading.text,
                  x: rect.left + rect.width / 2,
                  y: rect.top - 3,
                  placement: 'top',
                })
              }}
              onMouseLeave={() => {
                setTooltip(null)
              }}
            >
              {heading.text}
            </span>
          </button>
        )
      })}
      </div>
      <div
        ref={expandedScrollbarOverlayRef}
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
          ref={expandedScrollbarThumbRef}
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
      </div>

      {effectiveForceCollapsed && isHoveringToc && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 46,
            width: Math.max(170, tocOpenWidth),
            maxWidth: Math.max(170, tocOpenWidth),
            maxHeight: tocMaxHeight,
            overflow: 'hidden',
            marginLeft: -18,
            animation: 'tocPeekIn 220ms cubic-bezier(0.22,0.61,0.36,1) forwards',
            zIndex: 100,
            borderRadius: 6,
            border: '1px solid rgba(0, 0, 0, 0.12)',
            background: '#fff',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
            padding: '10px 10px 10px 12px',
            pointerEvents: isDragHoverLocked ? 'none' : 'auto',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: 'calc(100% + 8px)',
              marginRight: -8,
            }}
          >
          <div
            ref={collapsedPreviewScrollRef}
            className="margin-toc-scroll-area"
            style={{
              maxHeight: Math.max(80, tocMaxHeight - 20),
              overflowY: 'auto',
              overflowX: 'hidden',
              paddingRight: 4,
              marginRight: -4,
            }}
          >
            {headings.map((heading) => {
              const isActive = heading.id === activeHeadingId
              const indentEm = (heading.level - 1) * 0.45
              const size = heading.level === 1 ? 15 : heading.level === 2 ? 14 : 13
              const lineHeight = heading.level === 1 ? '19px' : heading.level === 2 ? '18px' : '17px'

              return (
                <button
                  key={`forced-${heading.id}`}
                  onClick={() => handleHeadingClick(heading)}
                  onMouseDown={handleHeadingMouseDown}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0,
                    padding: '5px 0',
                    borderRadius: 6,
                    paddingLeft: `${indentEm}em`,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    transition: 'opacity 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    setHoveredHeadingId(heading.id)
                    e.currentTarget.style.opacity = '1'
                  }}
                  onMouseLeave={(e) => {
                    setHoveredHeadingId((prev) => (prev === heading.id ? null : prev))
                    e.currentTarget.style.opacity = isActive ? '1' : '0.88'
                    setTooltip(null)
                  }}
                >
                  <span
                    style={{
                      fontSize: size,
                      fontFamily: 'Satoshi, Inter Variable, system-ui',
                      fontWeight: isActive ? 600 : 400,
                      color: hoveredHeadingId === heading.id ? '#000' : '#2C2F2E',
                      display: 'block',
                      width: '100%',
                      minWidth: 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: TOC_HEADING_TEXT_MAX_WIDTH,
                      lineHeight,
                      transition: 'opacity 0.15s ease',
                      opacity: isActive ? 1 : 0.86,
                    }}
                    onMouseEnter={(e) => {
                      const target = e.currentTarget
                      if (target.scrollWidth <= target.clientWidth + 1) return
                      const rect = target.getBoundingClientRect()
                      setTooltip({
                        text: heading.text,
                        x: rect.left + rect.width / 2,
                        y: rect.top - 3,
                        placement: 'top',
                      })
                    }}
                    onMouseLeave={() => {
                      setTooltip(null)
                    }}
                  >
                    {heading.text}
                  </span>
                </button>
              )
            })}
          </div>
          <div
            ref={collapsedPreviewScrollbarOverlayRef}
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
              ref={collapsedPreviewScrollbarThumbRef}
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
        </div>
      )}

      {tooltip && typeof document !== 'undefined' && createPortal(
        <div
          ref={tooltipRef}
          style={{
            position: 'fixed',
            left: tooltip.x,
            top: tooltip.y,
            transform: tooltip.placement === 'right' ? 'translate(0, -50%)' : 'translate(-50%, -100%)',
            background: '#2C2F2E',
            color: '#fff',
            fontSize: 11,
            fontWeight: 400,
            fontFamily: 'Satoshi, Inter Variable, system-ui',
            padding: '6px 10px',
            borderRadius: 6,
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
            maxWidth: 'min(280px, calc(100vw - 16px))',
            lineHeight: '1.35',
            zIndex: 100001,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            pointerEvents: 'none',
            opacity: 0,
            animation: 'tooltipFadeIn 100ms ease forwards',
          }}
        >
          {tooltip.text}
        </div>,
        document.body
      )}
    </div>
  )
}

export default MarginTOC
