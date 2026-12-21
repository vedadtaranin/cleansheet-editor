import React, { useRef, useCallback, useEffect } from 'react'

interface AiScrollAreaProps {
  children: React.ReactNode
  /** Styles on the outer positioning wrapper (border, background, flex props etc.) */
  style?: React.CSSProperties
  /** Styles on the inner scroll container (padding, typography etc.) */
  scrollerStyle?: React.CSSProperties
  /** Optional ref to the inner scrollable div – pass your existing ref here. */
  scrollerRef?: React.RefObject<HTMLDivElement | null>
  /** Extra HTML attributes forwarded to the scroller (data-*, aria-*, etc.) */
  scrollerProps?: React.HTMLAttributes<HTMLDivElement> & {'data-ai-inline-allow-interaction'?:boolean}
}

/**
 * Drop-in scroll area that hides the native scrollbar and renders a 3 px
 * overlay thumb following the SCROLLBAR-HOW2 pattern.
 *
 * Put flex / border / background on `style` (outer wrapper) and
 * typography / padding on `scrollerStyle` (inner scroller).
 */
export default function AiScrollArea({
  children,
  style,
  scrollerStyle,
  scrollerRef: externalRef,
  scrollerProps,
}: AiScrollAreaProps) {
  const internalRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)

  // Keep the external ref in a box so setRef can stay stable.
  const extRefBox = useRef(externalRef)
  extRefBox.current = externalRef

  const setRef = useCallback((el: HTMLDivElement | null) => {
    internalRef.current = el
    const ext = extRefBox.current
    if (ext && 'current' in ext) {
      ;(ext as { current: HTMLDivElement | null }).current = el
    }
  }, [])

  // ── imperatively update the overlay thumb ──────────────────────────
  const updateScrollbar = useCallback(() => {
    const scroller = internalRef.current
    const overlay = overlayRef.current
    const thumb = thumbRef.current
    if (!scroller || !overlay || !thumb) return

    // Respect overflow: hidden (e.g. during loading states)
    const computed = getComputedStyle(scroller)
    if (computed.overflowY === 'hidden') {
      overlay.style.display = 'none'
      return
    }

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

  // ── wire listeners ─────────────────────────────────────────────────
  useEffect(() => {
    const scroller = internalRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (rafRef.current !== null) return
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null
        updateScrollbar()
      })
    }

    scroller.addEventListener('scroll', scheduleUpdate)
    window.addEventListener('resize', scheduleUpdate)

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => scheduleUpdate())
      resizeObserver.observe(scroller)
    }

    // Detect content / overflow changes (e.g. loading → result transitions)
    const mutationObserver = new MutationObserver(() => scheduleUpdate())
    mutationObserver.observe(scroller, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      resizeObserver?.disconnect()
      mutationObserver.disconnect()
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [updateScrollbar])

  return (
    <div style={{ position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', ...style }}>
      <div
        ref={setRef}
        className="ai-scroll-hidden"
        style={{
          flex: '1 1 auto',
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          ...scrollerStyle,
        }}
        {...scrollerProps}
      >
        {children}
      </div>
      {/* Custom overlay scrollbar (3 px thumb) */}
      <div
        ref={overlayRef}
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
          ref={thumbRef}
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
  )
}
