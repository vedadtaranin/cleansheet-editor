import { useState, useRef, useEffect } from 'react'
import { Editor } from '@tiptap/react'

interface SubpageHoverEditorProps {
  editor: Editor
  subpageElement: HTMLElement
  subpageId: string
  subpageTitle: string
  nodePos: number // Position of the subpage node in the document
  onClose: () => void
  onCancelHideTimeout?: () => void // Cancel pending hide timeout when entering popup
}

const SubpageHoverEditor = ({
  editor,
  subpageElement,
  subpageId,
  subpageTitle,
  nodePos,
  onClose,
  onCancelHideTimeout
}: SubpageHoverEditorProps) => {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)
  const [isEditMode, setIsEditMode] = useState(false)
  const [editTitle, setEditTitle] = useState(subpageTitle)
  const [hoveredButton, setHoveredButton] = useState<'edit' | 'unlink' | 'delete' | null>(null)
  const [tooltipLeft, setTooltipLeft] = useState(0)
  const editInputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const editBtnRef = useRef<HTMLButtonElement>(null)
  const unlinkBtnRef = useRef<HTMLButtonElement>(null)
  const deleteBtnRef = useRef<HTMLButtonElement>(null)

  // Calculate position relative to the editor container
  useEffect(() => {
    if (!subpageElement) return

    const editorWrapper = editor.view.dom.parentElement
    if (!editorWrapper) return

    const wrapperRect = editorWrapper.getBoundingClientRect()
    const subpageRect = subpageElement.getBoundingClientRect()

    const x = subpageRect.left + subpageRect.width / 2 - wrapperRect.left
    const y = subpageRect.top - wrapperRect.top - 5
    setPosition({ x, y })
  }, [subpageElement, editor])

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!containerRef.current?.contains(target) && !subpageElement.contains(target)) {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [subpageElement, onClose])

  const handleMouseEnter = () => {
    onCancelHideTimeout?.()
  }

  const handleMouseLeave = (e: React.MouseEvent) => {
    if (isEditMode) return

    // If the cursor is already back on the subpage element, keep the panel open.
    if (subpageElement.matches(':hover')) {
      onCancelHideTimeout?.()
      return
    }

    const relatedTarget = e.relatedTarget
    if (!relatedTarget || !(relatedTarget instanceof Node)) {
      // Fallback: determine element under cursor to avoid closing when moving back to subpage
      const elAtPoint = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
      const isOnSubpage = elAtPoint ? subpageElement.contains(elAtPoint) : false
      const isOnPanel = elAtPoint ? containerRef.current?.contains(elAtPoint) : false
      const isOnBridge = elAtPoint ? elAtPoint.closest?.('[data-subpage-hover-bridge]') !== null : false

      if (!isOnSubpage && !isOnPanel && !isOnBridge) {
        onClose()
      }
      return
    }

    const isOnSubpage = subpageElement.contains(relatedTarget)
    const isOnPanel = containerRef.current?.contains(relatedTarget)
    const isOnBridge = (relatedTarget as HTMLElement).closest?.('[data-subpage-hover-bridge]') !== null

    if (!isOnSubpage && !isOnPanel && !isOnBridge) {
      onClose()
    }
  }

  // Handle name edit
  const handleEnterEditMode = () => {
    setEditTitle(subpageTitle)
    setIsEditMode(true)
    setTimeout(() => editInputRef.current?.focus(), 50)
  }

  // Apply edited title - update the node's title attribute
  const handleApplyEdit = () => {
    if (!editTitle.trim()) return

    const view = editor.view
    const { state } = view

    // Check if node still exists at the position
    const node = state.doc.nodeAt(nodePos)
    if (!node || node.type.name !== 'subpage') {
      onClose()
      return
    }

    const newTitle = editTitle.trim()

    // Update the node's attributes
    const tr = state.tr.setNodeMarkup(nodePos, undefined, {
      ...node.attrs,
      title: newTitle
    })

    view.dispatch(tr)
    onClose()
  }

  // Remove link but keep text - replace node with plain text
  const handleRemoveLink = () => {
    const view = editor.view
    const { state } = view

    // Check if node still exists at the position
    const node = state.doc.nodeAt(nodePos)
    if (!node || node.type.name !== 'subpage') {
      onClose()
      return
    }

    // Replace the node with plain text
    const textNode = state.schema.text(node.attrs.title || 'Subpage')
    view.dispatch(state.tr.replaceWith(nodePos, nodePos + node.nodeSize, textNode))
    onClose()
  }

  // Delete subpage entirely
  const handleDeleteSubpage = () => {
    const view = editor.view
    const { state } = view

    // Check if node still exists at the position
    const node = state.doc.nodeAt(nodePos)
    if (!node || node.type.name !== 'subpage') {
      onClose()
      return
    }

    // Delete the node
    view.dispatch(state.tr.delete(nodePos, nodePos + node.nodeSize))
    onClose()
  }

  if (!position) return null

  return (
    <>
      {/* Hover bridge */}
      <div
        data-subpage-hover-bridge
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          position: 'absolute',
          left: position.x,
          top: position.y - 34,
          transform: 'translateX(-50%)',
          width: '180px',
          height: 34 + 10,
          pointerEvents: 'auto',
          zIndex: 9998,
        }}
      />
      {/* Main hover panel */}
      <div
        ref={containerRef}
        data-subpage-hover-editor
        className="toolbar-box subpage-hover-box"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          position: 'absolute',
          left: position.x,
          top: position.y,
          transform: 'translateX(-50%) translateY(-100%)',
          zIndex: 9999,
          background: 'rgba(255, 255, 255, 0.52)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1px solid rgba(0, 0, 0, 0.12)',
          borderRadius: 6,
          overflow: 'visible',
          padding: '0px 10px',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          height: 34,
          maxWidth: '360px',
          opacity: 0,
          animation: 'linkHoverFadeIn 140ms cubic-bezier(0.4,0.2,0.2,1) forwards'
        }}
      >
        {/* Tooltip rendered 3px above the entire box */}
        {hoveredButton && !isEditMode && tooltipLeft > 0 && (
          <div
            style={{
              position: 'absolute',
              top: '-3px',
              left: tooltipLeft,
              transform: 'translateX(-50%) translateY(-100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: '11px',
              fontWeight: 400,
              padding: '4px 8px',
              borderRadius: '4px',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 10000,
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)'
            }}
          >
            {hoveredButton === 'edit' ? 'Rename' : hoveredButton === 'unlink' ? 'Unlink' : 'Delete subpage'}
          </div>
        )}
        {isEditMode ? (
          // Edit mode UI
          <>
            {/* Pencil icon */}
            <div style={{ color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 14, height: 14 }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 2.5l3 3L4.5 12.5H1.5v-3l7-7z" />
                <path d="M7 4l3 3" />
              </svg>
            </div>

            {/* Title input */}
            <input
              ref={editInputRef}
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && editTitle.trim()) handleApplyEdit()
                if (e.key === 'Escape') setIsEditMode(false)
              }}
              placeholder="Enter name..."
              style={{
                flex: 1,
                padding: '0',
                border: 'none',
                fontSize: '12px',
                outline: 'none',
                minWidth: 0,
                maxWidth: '200px',
                color: '#2C2F2E',
                background: 'transparent'
              }}
            />

            {/* Divider */}
            <div style={{ width: '1px', height: '14px', background: '#e0e0e0', flexShrink: 0 }} />

            {/* OK button */}
            <button
              onClick={handleApplyEdit}
              disabled={!editTitle.trim()}
              style={{
                padding: '4px 8px',
                border: 'none',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 500,
                cursor: editTitle.trim() ? 'pointer' : 'not-allowed',
                background: editTitle.trim() ? '#2C2F2E' : '#e0e0e0',
                color: editTitle.trim() ? '#fff' : '#888',
                transition: '0.15s ease',
                height: '22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              OK
            </button>
          </>
        ) : (
          // View mode UI
          <>
            {/* Subpage icon */}
            <div style={{ color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 14, height: 14 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>

            {/* Title display */}
            <span
              style={{
                color: '#2C2F2E',
                fontSize: '12px',
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                minWidth: 0,
                maxWidth: '140px'
              }}
              title={subpageTitle}
            >
              {subpageTitle}
            </span>

            {/* Divider */}
            <div style={{ width: '1px', height: '14px', background: '#e0e0e0', flexShrink: 0 }} />

            {/* Action buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
              {/* Edit name button */}
              <button
                ref={editBtnRef}
                onClick={handleEnterEditMode}
                style={{
                  padding: '4px',
                  border: 'none',
                  background: hoveredButton === 'edit' ? '#f2f2f2' : 'transparent',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  color: hoveredButton === 'edit' ? '#2C2F2E' : '#666',
                  transition: '0.15s ease'
                }}
                onMouseEnter={() => {
                  setHoveredButton('edit')
                  if (editBtnRef.current && containerRef.current) {
                    const btnRect = editBtnRef.current.getBoundingClientRect()
                    const containerRect = containerRef.current.getBoundingClientRect()
                    setTooltipLeft(btnRect.left - containerRect.left + btnRect.width / 2)
                  }
                }}
                onMouseLeave={() => setHoveredButton(null)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8.5 2.5l3 3L4.5 12.5H1.5v-3l7-7z" />
                  <path d="M7 4l3 3" />
                </svg>
              </button>

              {/* Remove link button */}
              <button
                ref={unlinkBtnRef}
                onClick={handleRemoveLink}
                style={{
                  padding: '4px',
                  border: 'none',
                  background: hoveredButton === 'unlink' ? '#f2f2f2' : 'transparent',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  color: hoveredButton === 'unlink' ? '#2C2F2E' : '#666',
                  transition: '0.15s ease'
                }}
                onMouseEnter={() => {
                  setHoveredButton('unlink')
                  if (unlinkBtnRef.current && containerRef.current) {
                    const btnRect = unlinkBtnRef.current.getBoundingClientRect()
                    const containerRect = containerRef.current.getBoundingClientRect()
                    setTooltipLeft(btnRect.left - containerRect.left + btnRect.width / 2)
                  }
                }}
                onMouseLeave={() => setHoveredButton(null)}
              >
                {/* Unlink icon */}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 8a2.5 2.5 0 0 0 3.5.5l1.5-1.5a2.5 2.5 0 0 0-3.5-3.5L6.5 4.5" />
                  <path d="M8 6a2.5 2.5 0 0 0-3.5-.5L3 7a2.5 2.5 0 0 0 3.5 3.5L7.5 9.5" />
                  <line x1="2" y1="12" x2="12" y2="2" />
                </svg>
              </button>

              {/* Delete subpage button */}
              <button
                ref={deleteBtnRef}
                onClick={handleDeleteSubpage}
                style={{
                  padding: '4px',
                  border: 'none',
                  background: hoveredButton === 'delete' ? 'rgba(239, 68, 68, 0.12)' : 'transparent',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  color: hoveredButton === 'delete' ? '#ef4444' : '#666',
                  transition: '0.15s ease'
                }}
                onMouseEnter={() => {
                  setHoveredButton('delete')
                  if (deleteBtnRef.current && containerRef.current) {
                    const btnRect = deleteBtnRef.current.getBoundingClientRect()
                    const containerRect = containerRef.current.getBoundingClientRect()
                    setTooltipLeft(btnRect.left - containerRect.left + btnRect.width / 2)
                  }
                }}
                onMouseLeave={() => setHoveredButton(null)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4h9" />
                  <path d="M4.5 4V3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1" />
                  <path d="M10.5 4v7.5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4" />
                  <line x1="6" y1="6.5" x2="6" y2="10" />
                  <line x1="8" y1="6.5" x2="8" y2="10" />
                </svg>
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

export default SubpageHoverEditor
