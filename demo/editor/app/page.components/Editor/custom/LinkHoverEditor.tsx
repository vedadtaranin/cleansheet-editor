import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Editor } from '@tiptap/react'

interface LinkHoverEditorProps {
  editor: Editor
  linkElement: HTMLElement
  linkUrl: string
  linkText: string
  onEdit: () => void
  onDelete: () => void
  onClose: () => void
}

// URL validation helper
const isValidUrl = (url: string): boolean => {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed) return false
  // Allow URLs starting with http://, https://, or domain-like patterns
  const urlPattern = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/
  return urlPattern.test(trimmed)
}

const LinkHoverEditor = ({
  editor,
  linkElement,
  linkUrl,
  linkText,
  onEdit,
  onDelete,
  onClose
}: LinkHoverEditorProps) => {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)
  const [copyFeedback, setCopyFeedback] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)
  const [editUrl, setEditUrl] = useState(linkUrl)
  const [currentUrl, setCurrentUrl] = useState(linkUrl) // Track the actual current URL
  const [controlTooltip, setControlTooltip] = useState<{ show: boolean; x: number; y: number; message: string }>({ show: false, x: 0, y: 0, message: '' })
  const editInputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const glassRafRef = useRef<number | null>(null)
  const copyBtnRef = useRef<HTMLButtonElement>(null)
  const deleteBtnRef = useRef<HTMLButtonElement>(null)
  const editBtnRef = useRef<HTMLButtonElement>(null)
  const okBtnRef = useRef<HTMLButtonElement>(null)

  const showControlTooltip = (kind: 'copy' | 'delete' | 'edit' | 'ok', el: HTMLElement) => {
    const btnRect = el.getBoundingClientRect()
    const message = kind === 'copy'
      ? (copyFeedback ? 'Copied' : 'Copy link')
      : kind === 'delete'
        ? 'Remove link'
        : kind === 'edit'
          ? 'Edit link'
          : 'OK'
    setControlTooltip({
      show: true,
      x: btnRect.left + btnRect.width / 2,
      y: btnRect.top - 3,
      message,
    })
  }

  const moveControlTooltip = (el: HTMLElement) => {
    if (!controlTooltip.show) return
    const btnRect = el.getBoundingClientRect()
    setControlTooltip((prev) => ({
      ...prev,
      x: btnRect.left + btnRect.width / 2,
      y: btnRect.top - 3,
    }))
  }

  const hideControlTooltip = () => {
    setControlTooltip({ show: false, x: 0, y: 0, message: '' })
  }

  const updatePanelGlassVars = (clientX: number, clientY: number) => {
    const el = containerRef.current
    if (!el) return

    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const nx = (clientX - rect.left) / rect.width
    const ny = (clientY - rect.top) / rect.height

    const clampedX = Math.max(0, Math.min(1, nx))
    const clampedY = Math.max(0, Math.min(1, ny))

    // Match Toolbar.tsx parallax numbers
    const tx = (clampedX - 0.5) * 8
    const ty = (clampedY - 0.5) * 6

    el.style.setProperty('--glass-x', `${(clampedX * 100).toFixed(1)}%`)
    el.style.setProperty('--glass-y', `${(clampedY * 100).toFixed(1)}%`)
    el.style.setProperty('--glass-tx', `${tx.toFixed(2)}px`)
    el.style.setProperty('--glass-ty', `${ty.toFixed(2)}px`)
  }

  const resetPanelGlassVars = () => {
    const el = containerRef.current
    if (!el) return
    el.style.setProperty('--glass-x', '50%')
    el.style.setProperty('--glass-y', '50%')
    el.style.setProperty('--glass-tx', '0px')
    el.style.setProperty('--glass-ty', '0px')
  }

  // Calculate position ONCE relative to the editor container (position: absolute)
  // Since the popup is inside the same scrolling container, it scrolls automatically - no RAF needed!
  useEffect(() => {
    if (!linkElement) return

    // Find the editor wrapper (parent with position: relative)
    const editorWrapper = editor.view.dom.parentElement
    if (!editorWrapper) return

    const wrapperRect = editorWrapper.getBoundingClientRect()
    const linkRect = linkElement.getBoundingClientRect()

    // Match Toolbar positioning behavior:
    // Toolbar anchors from ProseMirror coords (selection/caret), not the DOM element box.
    const centerClientX = linkRect.left + linkRect.width / 2
    const centerClientY = linkRect.top + linkRect.height / 2

    const hit = editor.view.posAtCoords({ left: centerClientX, top: centerClientY })
    if (!hit) return

    // If we can resolve the actual link mark range, anchor exactly like Toolbar does:
    // x = center between start/end coords, y = min(top) - 5
    try {
      const { state } = editor.view
      const $pos = state.doc.resolve(hit.pos)
      const linkMark = $pos.marks().find(m => m.type.name === 'link')

      if (linkMark) {
        let start = hit.pos
        let end = hit.pos

        while (start > 0 && state.doc.rangeHasMark(start - 1, start, linkMark.type)) start -= 1
        while (end < state.doc.content.size && state.doc.rangeHasMark(end, end + 1, linkMark.type)) end += 1

        const a = editor.view.coordsAtPos(start)
        const b = editor.view.coordsAtPos(end)

        const x = ((a.left + b.right) / 2) - wrapperRect.left
        // Match Toolbar: y = Math.min(top) - wrapperRect.top - 5, then translateY(-100%)
        const y = Math.min(a.top, b.top) - wrapperRect.top - 5
        setPosition({ x, y })
        return
      }
    } catch {
      // fall through to caret-based fallback
    }

    // Fallback: caret coords at the hit position
    const caret = editor.view.coordsAtPos(hit.pos)
    const x = centerClientX - wrapperRect.left
    const y = caret.top - wrapperRect.top - 5
    setPosition({ x, y })
  }, [linkElement, editor])

  // Copy URL to clipboard
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl)

      // Capture position before closing - same as where menu was
      const linkRect = linkElement.getBoundingClientRect()
      const toastX = linkRect.left + linkRect.width / 2
      const toastY = linkRect.top - 38 // Higher above the text (menu height ~26px + 8px gap + extra)

      onClose()

      // Show toast at link position
      const toast = document.createElement('div')
      toast.textContent = 'Copied'
      Object.assign(toast.style, {
        position: 'fixed',
        left: `${toastX}px`,
        top: `${toastY}px`,
        transform: 'translate(-50%, -50%)',
        background: '#2C2F2E',
        color: '#fff',
        fontSize: '11px',
        fontFamily: 'Satoshi, Inter Variable, system-ui',
        fontWeight: '400',
        padding: '8px 12px',
        borderRadius: '6px',
        boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
        zIndex: '100000',
        pointerEvents: 'none',
        animation: 'toastFadeIn 2.5s ease forwards',
      })
      document.body.appendChild(toast)
      setTimeout(() => toast.remove(), 2500)
    } catch {
    }
  }

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!containerRef.current?.contains(target) && !linkElement.contains(target)) {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [linkElement, onClose])

  // Prevent hover component from closing when mouse enters it
  const handleMouseEnter = () => {
    // This will prevent the hover from closing
  }

  const handleMouseLeave = (e: React.MouseEvent) => {
    // Don't close when in edit mode - only close via click outside or OK button
    if (isEditMode) return

    // Only close if leaving to an element that's not the link, panel, or bridge
    const relatedTarget = e.relatedTarget
    if (!relatedTarget || !(relatedTarget instanceof Node)) {
      onClose()
      return
    }

    // Check if moving to link, panel, or bridge
    const isOnLink = linkElement.contains(relatedTarget)
    const isOnPanel = containerRef.current?.contains(relatedTarget)
    const isOnBridge = (relatedTarget as HTMLElement).closest?.('[data-link-hover-bridge]') !== null

    if (!isOnLink && !isOnPanel && !isOnBridge) {
      onClose()
    }
  }

  // Handle delete - remove link mark but keep text
  const handleDelete = () => {
    const view = editor.view
    const { state } = view

    // Find link position from the DOM element
    const linkRect = linkElement.getBoundingClientRect()
    const coords = view.posAtCoords({
      left: linkRect.left + linkRect.width / 2,
      top: linkRect.top + linkRect.height / 2
    })

    if (!coords) {
      onDelete()
      return
    }

    // Find and remove link
    const $pos = state.doc.resolve(coords.pos)
    const link = $pos.marks().find(mark => mark.type.name === 'link')
    if (!link) {
      onDelete()
      return
    }

    let start = coords.pos
    let end = coords.pos

    // Find link boundaries
    while (start > 0 && state.doc.rangeHasMark(start - 1, start, link.type)) {
      start--
    }
    while (end < state.doc.content.size && state.doc.rangeHasMark(end, end + 1, link.type)) {
      end++
    }

    // Remove link mark
    view.dispatch(state.tr.removeMark(start, end, link.type))
    onClose()
  }

  // Handle edit mode
  const handleEnterEditMode = () => {
    setEditUrl(currentUrl)
    setIsEditMode(true)
    hideControlTooltip()
    setTimeout(() => editInputRef.current?.focus(), 50)
  }

  // Apply edited URL
  const handleApplyEdit = () => {
    if (!isValidUrl(editUrl)) return

    const view = editor.view
    const { state } = view

    // Find link position from the DOM element
    const linkRect = linkElement.getBoundingClientRect()
    const coords = view.posAtCoords({
      left: linkRect.left + linkRect.width / 2,
      top: linkRect.top + linkRect.height / 2
    })

    if (!coords) return

    // Find link mark
    const $pos = state.doc.resolve(coords.pos)
    const link = $pos.marks().find(mark => mark.type.name === 'link')
    if (!link) return

    let start = coords.pos
    let end = coords.pos

    // Find link boundaries
    while (start > 0 && state.doc.rangeHasMark(start - 1, start, link.type)) {
      start--
    }
    while (end < state.doc.content.size && state.doc.rangeHasMark(end, end + 1, link.type)) {
      end++
    }

    // Ensure URL has protocol
    let fullUrl = editUrl.trim()
    if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
      fullUrl = 'https://' + fullUrl
    }

    // Update link
    const tr = state.tr
    tr.removeMark(start, end, link.type)
    tr.addMark(start, end, state.schema.marks.link.create({ href: fullUrl }))
    view.dispatch(tr)

    // Update local state with new URL
    setCurrentUrl(fullUrl)

    // Close menu after applying edit
    onClose()
  }

  if (!position) return null

  const displayUrl = currentUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')

  return (
    <>
      {controlTooltip.show && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: controlTooltip.x,
              top: controlTooltip.y,
              transform: 'translateX(-50%) translateY(-100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: 11,
              fontWeight: 400,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              padding: '4px 8px',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 100001,
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
            }}
          >
            {controlTooltip.message}
          </div>,
          document.body
        )}

      {/* Hover bridge - connects panel bottom to link text */}
      <div
        data-link-hover-bridge
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          position: 'absolute',
          left: position.x,
          top: position.y - 34, // Start at panel bottom (panel height is 34px)
          transform: 'translateX(-50%)',
          width: '140px',
          height: 34 + 10, // Bridge height covers gap to link text
          pointerEvents: 'auto',
          zIndex: 9998,
        }}
      />
      {/* Main hover panel - single div, no nested transform */}
      <div
        ref={containerRef}
        data-link-hover-editor
        className="toolbar-box"
        data-glass-kind="hover-link"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          position: 'absolute',
          left: position.x,
          top: position.y, // position.y already includes the -5 gap
          transform: 'translateX(-50%) translateY(-100%)',
          zIndex: 9999,
          // Glass styles directly on this element (no nested div with transform parent)
          background: 'rgba(255, 255, 255, 0.52)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1px solid rgba(0, 0, 0, 0.12)',
          borderRadius: 6,
          overflow: 'hidden',
          padding: '0px 10px',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          height: 34,
          maxWidth: '320px',
          // Animation
          opacity: 0,
          animation: 'linkHoverFadeIn 140ms cubic-bezier(0.4,0.2,0.2,1) forwards'
        }}
      >
        {isEditMode ? (
          // Edit mode UI - same structure as view mode
          <>
            {/* Pencil icon */}
            <div style={{ color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 14, height: 14 }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 2.5l3 3L4.5 12.5H1.5v-3l7-7z" />
                <path d="M7 4l3 3" />
              </svg>
            </div>

            {/* URL input */}
            <input
              ref={editInputRef}
              type="text"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && isValidUrl(editUrl)) handleApplyEdit()
                if (e.key === 'Escape') setIsEditMode(false)
              }}
              placeholder="URL eingeben..."
              style={{
                flex: 1,
                padding: '0',
                border: 'none',
                fontSize: '12px',
                outline: 'none',
                minWidth: 0,
                maxWidth: '180px',
                color: '#666',
                background: 'transparent'
              }}
            />

            {/* Divider */}
            <div style={{ width: '1px', height: '14px', background: '#e0e0e0', flexShrink: 0 }} />

            {/* OK button */}
            <button
              ref={okBtnRef}
              onClick={handleApplyEdit}
              disabled={!isValidUrl(editUrl)}
              style={{
                padding: '4px 8px',
                border: 'none',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 500,
                cursor: isValidUrl(editUrl) ? 'pointer' : 'not-allowed',
                background: isValidUrl(editUrl) ? '#2C2F2E' : '#e0e0e0',
                color: isValidUrl(editUrl) ? '#fff' : '#888',
                transition: '0.15s ease',
                height: '22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              onMouseEnter={(e) => showControlTooltip('ok', e.currentTarget)}
              onMouseMove={(e) => moveControlTooltip(e.currentTarget)}
              onMouseLeave={hideControlTooltip}
            >
              OK
            </button>
          </>
        ) : (
          // View mode UI
          <>
            {/* Globe/World icon */}
            <div style={{ color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 14, height: 14 }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3">
                <circle cx="7" cy="7" r="5.5" />
                <ellipse cx="7" cy="7" rx="2.5" ry="5.5" />
                <line x1="1.5" y1="7" x2="12.5" y2="7" />
              </svg>
            </div>

            {/* URL display */}
            <span
              style={{
                color: '#666',
                fontSize: '11px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                flex: 1,
                minWidth: 0,
                maxWidth: '180px'
              }}
            >
              {displayUrl.length > 30 ? displayUrl.slice(0, 30) + '...' : displayUrl}
            </span>

            {/* Divider */}
            <div style={{ width: '1px', height: '14px', background: '#e0e0e0', flexShrink: 0 }} />

            {/* Action buttons container - ensures vertical alignment */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
              {/* Copy button */}
              <button
                ref={copyBtnRef}
                onClick={handleCopy}
                style={{
                  padding: '4px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  color: copyFeedback ? '#28A745' : '#666',
                  transition: '0.15s ease'
                }}
                onMouseEnter={(e) => {
                  showControlTooltip('copy', e.currentTarget)
                  if (!copyFeedback) {
                    e.currentTarget.style.background = '#f2f2f2'
                    e.currentTarget.style.color = '#2C2F2E'
                  }
                }}
                onMouseMove={(e) => moveControlTooltip(e.currentTarget)}
                onMouseLeave={(e) => {
                  hideControlTooltip()
                  if (!copyFeedback) {
                    e.currentTarget.style.background = 'transparent'
                    e.currentTarget.style.color = '#666'
                  }
                }}
              >
                {copyFeedback ? (
                  // Checkmark icon - stroke
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4L5.5 9.5L3 7"/>
                  </svg>
                ) : (
                  // Copy icon - stroke
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4.5" y="4.5" width="7" height="8" rx="1" />
                    <path d="M9.5 4.5V3.5C9.5 2.95 9.05 2.5 8.5 2.5H3.5C2.95 2.5 2.5 2.95 2.5 3.5V9.5C2.5 10.05 2.95 10.5 3.5 10.5H4.5" />
                  </svg>
                )}
              </button>

              {/* Delete button */}
              <button
                ref={deleteBtnRef}
                onClick={handleDelete}
                style={{
                  padding: '4px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  color: '#666',
                  transition: '0.15s ease'
                }}
                onMouseEnter={(e) => {
                  showControlTooltip('delete', e.currentTarget)
                  e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)'
                  e.currentTarget.style.color = '#ef4444'
                }}
                onMouseMove={(e) => moveControlTooltip(e.currentTarget)}
                onMouseLeave={(e) => {
                  hideControlTooltip()
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = '#666'
                }}
              >
                {/* Trash icon - stroke */}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4h9" />
                  <path d="M4.5 4V3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1" />
                  <path d="M10.5 4v7.5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4" />
                  <line x1="6" y1="6.5" x2="6" y2="10" />
                  <line x1="8" y1="6.5" x2="8" y2="10" />
                </svg>
              </button>

              {/* Edit button */}
              <button
                ref={editBtnRef}
                onClick={handleEnterEditMode}
                style={{
                  padding: '4px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  color: '#666',
                  transition: '0.15s ease'
                }}
                onMouseEnter={(e) => {
                  showControlTooltip('edit', e.currentTarget)
                  e.currentTarget.style.background = '#f2f2f2'
                  e.currentTarget.style.color = '#2C2F2E'
                }}
                onMouseMove={(e) => moveControlTooltip(e.currentTarget)}
                onMouseLeave={(e) => {
                  hideControlTooltip()
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = '#666'
                }}
              >
                {/* Pencil icon - stroke */}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8.5 2.5l3 3L4.5 12.5H1.5v-3l7-7z" />
                  <path d="M7 4l3 3" />
                </svg>
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

export default LinkHoverEditor
