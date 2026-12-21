import React, { useEffect, useRef, useState } from 'react'
import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, NodeViewProps } from '@tiptap/react'
import { AllSelection, TextSelection } from '@tiptap/pm/state'
import { Formelbox } from '../../../widgets/Formelbox'

// === TYPES ===
interface FormulaBoxAttrs {
  formula: string
  initialEditing?: boolean
  commentId?: string | null
  bgColor?: string
  bgPresetId?: string
  bgImage?: string | null
  bgZoom?: number
  bgPosition?: { x: number; y: number }
}

interface FormulaBoxComponentProps {
  attrs: FormulaBoxAttrs
  updateAttributes: (attrs: Record<string, unknown>) => void
  deleteNode: () => void
  editor: NodeViewProps['editor']
  getPos: NodeViewProps['getPos']
  node: NodeViewProps['node']
  selected: boolean
}

function FormulaBoxComponent({ attrs, updateAttributes, deleteNode, editor, getPos, node, selected }: FormulaBoxComponentProps) {
  const [isHovering, setIsHovering] = useState(false)
  const [isButtonHovered, setIsButtonHovered] = useState(false)
  const [hasInitialized, setHasInitialized] = useState(false)
  const [selectionPreviewActive, setSelectionPreviewActive] = useState(false)
  const [isExternalMouseDragActive, setIsExternalMouseDragActive] = useState(false)
  const widgetRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const pendingSelectionGestureRef = useRef<{ rect: DOMRect; startY: number; selected: boolean } | null>(null)
  const pendingNodeSelectionPosRef = useRef<number | null>(null)
  const suppressNextClickRef = useRef(false)
  const lastGesturePointerYRef = useRef<number | null>(null)
  const isPointerDownRef = useRef(false)
  const allSelectionVisualLatchRef = useRef(false)
  const lastTextSelectionRef = useRef<import('@tiptap/pm/state').Selection | null>(null)

  // Track last text selection so we can restore it after menu actions
  useEffect(() => {
    if (!editor) return
    const handler = () => {
      const sel = editor.state.selection
      if (sel instanceof TextSelection) {
        lastTextSelectionRef.current = sel
      }
    }
    handler()
    editor.on('selectionUpdate', handler)
    return () => { editor.off('selectionUpdate', handler) }
  }, [editor])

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

  // Clear initialEditing after first use so it doesn't re-trigger
  const effectiveInitialEditing = attrs.initialEditing && !hasInitialized

  const setFormula = (nextValue: string) => {
    updateAttributes({ formula: nextValue, initialEditing: false })
    if (!hasInitialized) setHasInitialized(true)
  }

  const getCurrentWidgetAttrs = () => ({
    formula: attrs.formula ?? '',
    initialEditing: false,
    bgColor: attrs.bgColor ?? '',
    bgPresetId: attrs.bgPresetId ?? 'default',
    bgImage: attrs.bgImage ?? null,
    bgZoom: attrs.bgZoom ?? 100,
    bgPosition: attrs.bgPosition ?? { x: 50, y: 50 },
    commentId: null,
  })

  const handleCopyWidget = async () => {
    const widgetData = {
      type: 'formulaBox',
      attrs: getCurrentWidgetAttrs(),
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(widgetData))
    } catch {
      // ignore
    }
  }

  const handleDuplicateWidget = () => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const { state, view } = editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection
    const insertPos = pos + node.nodeSize
    const nodeType = state.schema.nodes.formulaBox
    if (!nodeType) return
    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.insert(insertPos, nodeType.create(getCurrentWidgetAttrs()))
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
      if (previousSelection instanceof TextSelection) {
        mappedTextSelection = {
          anchor: tr.mapping.map(previousSelection.anchor),
          head: tr.mapping.map(previousSelection.head),
        }
      }
    } catch {
      const targetPos = Math.max(0, Math.min(pos, tr.doc.content.size))
      tr = tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1))
      mappedTextSelection = {
        anchor: tr.selection.anchor,
        head: tr.selection.head,
      }
    }
    view.dispatch(tr)

    requestAnimationFrame(() => {
      if (!editor?.view) return
      editor.view.focus()
      if (!mappedTextSelection) return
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
      }
    })
  }

  const handleCutWidget = async () => {
    await handleCopyWidget()
    handleDeleteWidget()
  }

  const handleDeleteWidget = () => {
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
    } catch {
      const targetPos = Math.max(0, Math.min(pos, tr.doc.content.size))
      tr = tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1))
      mappedTextSelection = {
        anchor: tr.selection.anchor,
        head: tr.selection.head,
      }
    }
    view.dispatch(tr)

    requestAnimationFrame(() => {
      if (!editor?.view) return
      editor.view.focus()
      if (!mappedTextSelection) return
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
      }
    })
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
          label: 'Formula',
        },
      })
    )
  }

  // When editing closes, move ProseMirror selection off the widget so it's no longer "selected"
  const handleEditingClose = (closePoint?: { x: number; y: number } | null) => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    // Defer to avoid interfering with click-outside handling or drag operations in flight.
    requestAnimationFrame(() => {
      try {
        if (closePoint && Number.isFinite(closePoint.x) && Number.isFinite(closePoint.y)) {
          const resolved = editor.view.posAtCoords({ left: closePoint.x, top: closePoint.y })
          if (resolved && typeof resolved.pos === 'number') {
            editor.chain().focus().setTextSelection(resolved.pos).run()
            return
          }
        }

        const nodeEnd = pos + node.nodeSize
        editor.commands.setTextSelection(nodeEnd)
      } catch {
        // ignore
      }
    })
  }

  // Get editorWrapper for sticky scroll portal (see STICKY-SCROLL.md)
  const portalTarget = editor?.view?.dom?.parentElement ?? null

  // Extend hover zone to left margin (so user can reach drag handle)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const suppressed = (window as any).__csSuppressWidgetHoverUntil > Date.now()
      if (suppressed) {
        setIsHovering(false)
        return
      }
      const wrapper = widgetRef.current?.closest('.formelbox-wrapper') as HTMLElement | null
      if (!wrapper) return

      const rect = wrapper.getBoundingClientRect()
      const mouseX = e.clientX
      const mouseY = e.clientY

      const isInMarginZone = mouseX >= 0 && mouseX < rect.left &&
                             mouseY >= rect.top && mouseY <= rect.bottom
      const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right &&
                             mouseY >= rect.top && mouseY <= rect.bottom

      setIsHovering(isInMarginZone || isInsideWidget)
    }

    document.addEventListener('mousemove', handleMouseMove)
    return () => document.removeEventListener('mousemove', handleMouseMove)
  }, [])

  useEffect(() => {
    const DRAG_SELECT_THRESHOLD_PX = 4
    const EDGE_TRIGGER_PX = 6
    const OPPOSITE_SIDE_RATIO = 0.35
    let externalDragStartY: number | null = null
    let externalDragStartedInsideThisWidget = false

    const getWidgetRect = () => {
      const wrapper = wrapperRef.current
      if (!wrapper) return null
      const formulaMain = wrapper.querySelector('[data-formelbox-root]') as HTMLElement | null
      const host = (formulaMain ?? wrapper) as HTMLElement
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

    const clearGesture = () => {
      pendingSelectionGestureRef.current = null
      pendingNodeSelectionPosRef.current = null
      lastGesturePointerYRef.current = null
      setIsExternalMouseDragActive(false)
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
      if (externalDragStartedInsideThisWidget) {
        maybeSelectFromGesture(e.clientY)
      } else {
        maybeSelectFromExternalDrag(e)
      }
    }

    const handleMouseUp = (event?: MouseEvent | PointerEvent) => {
      isPointerDownRef.current = false
      const gesture = pendingSelectionGestureRef.current
      const fallbackY = lastGesturePointerYRef.current
      const eventY = typeof event?.clientY === 'number' ? event.clientY : null
      const finalY = eventY ?? fallbackY

      if (gesture && typeof finalY === 'number') {
        maybeSelectFromGesture(finalY)
      }
      const pendingPos = pendingNodeSelectionPosRef.current
      if (typeof pendingPos === 'number') {
        const keepTextSelection = hasActiveTextSelection()
        if (keepTextSelection) {
          setSelectionPreviewActive(true)
        } else if (editor) {
          suppressNextClickRef.current = true
          setSelectionPreviewActive(false)
          editor.chain().focus().setNodeSelection(pendingPos).run()
        }
      }
      clearGesture()
      window.setTimeout(() => {
        suppressNextClickRef.current = false
      }, 0)
    }

    const handleDragEnd = () => {
      handleMouseUp()
    }

    const handleMouseDownCapture = (e: MouseEvent) => {
      if (e.button !== 0) return
      if (isBlockDragSessionActive()) return

      const target = e.target as HTMLElement | null
      const currentWrapper = wrapperRef.current
      const startedInsideThisWidget = !!(target && currentWrapper && currentWrapper.contains(target))
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? '0')
      if (!startedInsideThisWidget && suppressUntil > Date.now()) {
        clearGesture()
        return
      }

      isPointerDownRef.current = true
      setSelectionPreviewActive(false)
      externalDragStartY = e.clientY
      externalDragStartedInsideThisWidget = !!(target && currentWrapper && currentWrapper.contains(target))
      if (!externalDragStartedInsideThisWidget) {
        setIsExternalMouseDragActive(true)
      }
    }

    window.addEventListener('mousemove', handleMouseMove, true)
    window.addEventListener('pointermove', handlePointerMove, true)
    window.addEventListener('mousedown', handleMouseDownCapture, true)
    window.addEventListener('mouseup', handleMouseUp, true)
    window.addEventListener('pointerup', handleMouseUp, true)
    window.addEventListener('dragend', handleDragEnd, true)
    window.addEventListener('dragstart', handleDragEnd, true)
    window.addEventListener('drop', handleDragEnd, true)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove, true)
      window.removeEventListener('pointermove', handlePointerMove, true)
      window.removeEventListener('mousedown', handleMouseDownCapture, true)
      window.removeEventListener('mouseup', handleMouseUp, true)
      window.removeEventListener('pointerup', handleMouseUp, true)
      window.removeEventListener('dragend', handleDragEnd, true)
      window.removeEventListener('dragstart', handleDragEnd, true)
      window.removeEventListener('drop', handleDragEnd, true)
      isPointerDownRef.current = false
    }
  }, [editor, getPos])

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
      className={`formelbox-wrapper${isVisuallySelected ? ' formelbox-selected' : ''}`}
      contentEditable={false}
      data-comment-anchor-id={attrs.commentId ?? undefined}
      data-selected={isVisuallySelected ? 'true' : undefined}
      style={{ width: '100%', position: 'relative' }}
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
          const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
          if (!isDragHandle) {
            if (e.button !== 0) return
            const host = e.currentTarget as HTMLElement
            const formulaMain = host.querySelector('[data-formelbox-root]') as HTMLElement | null
            const rect = (formulaMain ?? host).getBoundingClientRect()
            pendingSelectionGestureRef.current = { rect, startY: e.clientY, selected: false }
            lastGesturePointerYRef.current = e.clientY
          }
        }}
        onClick={(e) => e.stopPropagation()}
        onDragStart={(e) => {
          // Only allow drag from the drag handle (same pattern as CodeBox)
          const target = e.target as HTMLElement
          const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
          if (!isDragHandle) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
        style={{ width: '100%', position: 'relative' }}
      >
        <Formelbox
          value={attrs.formula}
          onChange={setFormula}
          showControls
          initialEditing={effectiveInitialEditing}
          widgetRef={widgetRef}
          commentId={attrs.commentId ?? null}
          isHovering={isHovering}
          setIsHovering={setIsHovering}
          isButtonHovered={isButtonHovered}
          setIsButtonHovered={setIsButtonHovered}
          onDelete={handleDeleteWidget}
          onCopyWidget={handleCopyWidget}
          onDuplicateWidget={handleDuplicateWidget}
          onCutWidget={handleCutWidget}
          onCommentWidget={handleCommentWidget}
          onEditingClose={handleEditingClose}
          selected={isVisuallySelected}
          portalTarget={portalTarget}
          bgColor={attrs.bgColor}
          bgPresetId={attrs.bgPresetId}
          bgImage={attrs.bgImage}
          bgZoom={attrs.bgZoom}
          bgPosition={attrs.bgPosition}
          onBgColorChange={(color) => updateAttributes({ bgColor: color, bgPresetId: '', bgImage: '' })}
          onBgPresetChange={(presetId, css) => updateAttributes({ bgPresetId: presetId, bgColor: css, bgImage: '' })}
          onBgImageChange={(imageDataUrl) => {
            if (!imageDataUrl) {
              updateAttributes({ bgImage: null, bgColor: '', bgPresetId: 'default' })
              return
            }
            updateAttributes({ bgImage: imageDataUrl, bgColor: '', bgPresetId: '' })
          }}
          onBgZoomChange={(zoom) => updateAttributes({ bgZoom: zoom })}
          onBgPositionChange={(position) => updateAttributes({ bgPosition: position })}
          onDragStart={(e) => {
            // Same as CodeBox - just stopPropagation, global handler does the rest
            e.stopPropagation()
          }}
          onDragMouseDown={() => {
            setIsHovering(true)
          }}
        />
      </div>
    </NodeViewWrapper>
  )
}

// === TIPTAP NODE EXTENSION ===

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    formulaBox: {
      insertFormulaBox: (attrs?: { formula?: string }) => ReturnType
    }
  }
}

function FormulaBoxNodeView(props: NodeViewProps) {
  const attrs = props.node.attrs as FormulaBoxAttrs
  return (
    <FormulaBoxComponent
      deleteNode={props.deleteNode}
      attrs={attrs}
      updateAttributes={props.updateAttributes}
      editor={props.editor}
      getPos={props.getPos}
      node={props.node}
      selected={props.selected}
    />
  )
}

export const FormulaBoxNode = TiptapNode.create({
  name: 'formulaBox',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true, // Allow selection as part of text selection

  addAttributes() {
    return {
      formula: { default: '' },
      initialEditing: { default: false },
      commentId: {
        default: null,
        renderHTML: (attributes) => (attributes.commentId ? { 'data-comment-anchor-id': attributes.commentId } : {}),
      },
      bgColor: { default: '' },
      bgPresetId: { default: 'default' },
      bgImage: { default: null },
      bgZoom: { default: 100 },
      bgPosition: { default: { x: 50, y: 50 } },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-formula-box]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-formula-box': 'true' })]
  },

  addCommands() {
    return {
      insertFormulaBox:
        (attrs?: { formula?: string }) =>
        ({ chain }) => {
          return chain()
            .insertContent({ type: this.name, attrs: { formula: attrs?.formula ?? '', initialEditing: true } })
            .run()
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(FormulaBoxNodeView)
  },
})
