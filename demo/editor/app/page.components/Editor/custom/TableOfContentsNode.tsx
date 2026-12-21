import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react'
import { AllSelection, TextSelection } from '@tiptap/pm/state'
import React, { useEffect, useRef, useState } from 'react'
import { TableOfContents } from '../../../../app/widgets/TableOfContents'

interface TableOfContentsAttrs {
  commentId?: string | null
  bgColor?: string
  bgPresetId?: string
  bgImage?: string
  bgZoom?: number
  bgPosition?: { x: number; y: number }
}

// === COMPONENT ===
function TableOfContentsNodeView(props: NodeViewProps) {
  const attrs = props.node.attrs as TableOfContentsAttrs
  const [selectionPreviewActive, setSelectionPreviewActive] = useState(false)
  const [isExternalMouseDragActive, setIsExternalMouseDragActive] = useState(false)
  const pendingSelectionGestureRef = useRef<{ rect: DOMRect; startY: number; selected: boolean } | null>(null)
  const pendingNodeSelectionPosRef = useRef<number | null>(null)
  const suppressNextClickRef = useRef(false)
  const lastGesturePointerYRef = useRef<number | null>(null)
  const isPointerDownRef = useRef(false)
  const allSelectionVisualLatchRef = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const lastTextSelectionRef = useRef<import('@tiptap/pm/state').Selection | null>(null)

  // Track last text selection so we can restore it after menu actions
  useEffect(() => {
    if (!props.editor) return
    const handler = () => {
      const sel = props.editor.state.selection
      if (sel instanceof TextSelection) {
        lastTextSelectionRef.current = sel
      }
    }
    handler()
    props.editor.on('selectionUpdate', handler)
    return () => { props.editor.off('selectionUpdate', handler) }
  }, [props.editor])

  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const isAllDocSelection = props.editor?.state.selection instanceof AllSelection
  if (!isAllDocSelection) {
    allSelectionVisualLatchRef.current = false
  } else if (props.selected) {
    allSelectionVisualLatchRef.current = true
  }
  const allSelectionVisualActive = isAllDocSelection && (props.selected || allSelectionVisualLatchRef.current)
  const effectiveSelectedForVisuals = props.selected || allSelectionVisualActive
  const isVisuallySelected = ((effectiveSelectedForVisuals && !isExternalMouseDragActive && !suppressSelectionHighlight) || selectionPreviewActive)

  const handleCopyWidget = async () => {
    const widgetData = {
      type: 'tableOfContents',
      attrs: {
        bgColor: attrs.bgColor ?? '',
        bgPresetId: attrs.bgPresetId ?? 'default',
        bgImage: attrs.bgImage ?? '',
        bgZoom: attrs.bgZoom ?? 100,
        bgPosition: attrs.bgPosition ?? { x: 50, y: 50 },
      },
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(widgetData))
    } catch {
      // ignore
    }
  }

  const handleDuplicateWidget = () => {
    if (!props.editor) return
    if (typeof props.getPos !== 'function') return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const { state, view } = props.editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection
    const insertPos = pos + props.node.nodeSize
    const nodeType = state.schema.nodes.tableOfContents
    if (!nodeType) return
    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.insert(insertPos, nodeType.create({ ...attrs, commentId: null }))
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
      if (!props.editor?.view) return
      props.editor.view.focus()
      if (!mappedTextSelection) return
      const docSize = props.editor.view.state.doc.content.size
      const anchor = Math.max(0, Math.min(mappedTextSelection.anchor, docSize))
      const head = Math.max(0, Math.min(mappedTextSelection.head, docSize))
      const currentSel = props.editor.view.state.selection
      const sameSelection =
        currentSel instanceof TextSelection &&
        currentSel.anchor === anchor &&
        currentSel.head === head
      if (!sameSelection) {
        const fixTr = props.editor.view.state.tr.setSelection(TextSelection.create(props.editor.view.state.doc, anchor, head))
        props.editor.view.dispatch(fixTr)
      }
    })
  }

  const handleCutWidget = async () => {
    await handleCopyWidget()
    handleDeleteWidget()
  }

  const handleDeleteWidget = () => {
    if (!props.editor) return
    if (typeof props.getPos !== 'function') return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const { state, view } = props.editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection

    const commentId = attrs.commentId
    if (commentId) {
      window.dispatchEvent(new CustomEvent('cs:comment-widget-delete', { detail: { id: String(commentId) } }))
    }

    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.deleteRange(pos, pos + props.node.nodeSize)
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
      if (!props.editor?.view) return
      props.editor.view.focus()
      if (!mappedTextSelection) return
      const docSize = props.editor.view.state.doc.content.size
      const anchor = Math.max(0, Math.min(mappedTextSelection.anchor, docSize))
      const head = Math.max(0, Math.min(mappedTextSelection.head, docSize))
      const currentSel = props.editor.view.state.selection
      const sameSelection =
        currentSel instanceof TextSelection &&
        currentSel.anchor === anchor &&
        currentSel.head === head
      if (!sameSelection) {
        const fixTr = props.editor.view.state.tr.setSelection(TextSelection.create(props.editor.view.state.doc, anchor, head))
        props.editor.view.dispatch(fixTr)
      }
    })
  }

  const handleWrapperDragStart: React.DragEventHandler<HTMLDivElement> = (e) => {
    const target = e.target as HTMLElement
    const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
    if (!isDragHandle) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const handleWidgetDragStart: React.DragEventHandler = (e) => {
    e.stopPropagation()
  }

  const handleBgColorChange = (color: string) => {
    props.updateAttributes({ bgColor: color, bgPresetId: '', bgImage: '' })
  }

  const handleBgPresetChange = (presetId: string, css: string) => {
    props.updateAttributes({ bgPresetId: presetId, bgColor: css, bgImage: '' })
  }

  const handleBgImageChange = (imageDataUrl: string) => {
    if (!imageDataUrl) {
      props.updateAttributes({ bgImage: null, bgColor: '', bgPresetId: 'default' })
      return
    }
    props.updateAttributes({ bgImage: imageDataUrl, bgColor: '', bgPresetId: '' })
  }

  const handleBgZoomChange = (zoom: number) => {
    props.updateAttributes({ bgZoom: zoom })
  }

  const handleBgPositionChange = (position: { x: number; y: number }) => {
    props.updateAttributes({ bgPosition: position })
  }

  const handleCommentWidget = () => {
    if (!props.editor) return
    if (typeof props.getPos !== 'function') return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const commentId = attrs.commentId ?? `c-${Date.now()}-${Math.random().toString(16).slice(2)}`
    const emit = () => {
      const detail = {
        id: commentId,
        from: pos,
        to: pos + props.node.nodeSize,
        label: 'Contents',
      }
      window.dispatchEvent(new CustomEvent('cs:comment-widget', { detail }))
    }
    if (!attrs.commentId) {
      props.updateAttributes({ commentId })
    }
    emit()
  }

  useEffect(() => {
    const DRAG_SELECT_THRESHOLD_PX = 4
    const EDGE_TRIGGER_PX = 6
    const OPPOSITE_SIDE_RATIO = 0.35
    let externalDragStartY: number | null = null
    let externalDragStartedInsideThisWidget = false

    const getWidgetRect = () => {
      const wrapper = wrapperRef.current
      if (!wrapper) return null
      const tocMain = wrapper.querySelector('[data-toc-root]') as HTMLElement | null
      const host = (tocMain ?? wrapper) as HTMLElement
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

      if (!props.editor || typeof props.getPos !== 'function') return
      const pos = props.getPos()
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
      if (!props.editor || typeof props.getPos !== 'function') return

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

      const pos = props.getPos()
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
        } else if (props.editor) {
          suppressNextClickRef.current = true
          setSelectionPreviewActive(false)
          props.editor.chain().focus().setNodeSelection(pendingPos).run()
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
  }, [props.editor, props.getPos])

  useEffect(() => {
    if (!props.selected || !selectionPreviewActive) return
    if (isExternalMouseDragActive || isPointerDownRef.current) return
    setSelectionPreviewActive(false)
  }, [props.selected, selectionPreviewActive, isExternalMouseDragActive])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const clearPreviewWhenSelectionEnds = () => {
      if (props.selected) return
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
  }, [props.selected])

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      className="toc-wrapper"
      style={{ width: '100%', position: 'relative' }}
      contentEditable={false}
      data-comment-anchor-id={attrs.commentId ?? undefined}
      data-selected={isVisuallySelected ? 'true' : undefined}
      onClickCapture={(e: React.MouseEvent) => {
        if (!suppressNextClickRef.current) return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          const target = e.target as HTMLElement
          const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
          if (!isDragHandle) {
            if (e.button !== 0) return
            const host = e.currentTarget as HTMLElement
            const tocMain = host.querySelector('[data-toc-root]') as HTMLElement | null
            const rect = (tocMain ?? host).getBoundingClientRect()
            pendingSelectionGestureRef.current = { rect, startY: e.clientY, selected: false }
            lastGesturePointerYRef.current = e.clientY
            e.preventDefault()
          }
        }}
        onDragStart={handleWrapperDragStart}
        style={{ width: '100%', position: 'relative' }}
      >
        <TableOfContents
          editor={props.editor}
          onDeleteWidget={handleDeleteWidget}
          onDragStart={handleWidgetDragStart}
          onDragMouseDown={() => {}}
          selected={isVisuallySelected}
          commentId={attrs.commentId}
          onCommentWidget={handleCommentWidget}
          onCopyWidget={handleCopyWidget}
          onDuplicateWidget={handleDuplicateWidget}
          onCutWidget={handleCutWidget}
          bgColor={attrs.bgColor}
          bgPresetId={attrs.bgPresetId}
          bgImage={attrs.bgImage}
          bgZoom={attrs.bgZoom}
          bgPosition={attrs.bgPosition}
          onBgColorChange={handleBgColorChange}
          onBgPresetChange={handleBgPresetChange}
          onBgImageChange={handleBgImageChange}
          onBgZoomChange={handleBgZoomChange}
          onBgPositionChange={handleBgPositionChange}
        />
      </div>
    </NodeViewWrapper>
  )
}

// === TIPTAP NODE EXTENSION ===
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    tableOfContents: {
      insertTableOfContents: () => ReturnType
    }
  }
}

export const TableOfContentsNode = TiptapNode.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      commentId: {
        default: null,
        renderHTML: (attributes) => (attributes.commentId ? { 'data-comment-anchor-id': attributes.commentId } : {}),
      },
      bgColor: { default: '' },
      bgPresetId: { default: 'default' },
      bgImage: { default: '' },
      bgZoom: { default: 100 },
      bgPosition: { default: { x: 50, y: 50 } },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-table-of-contents]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-table-of-contents': 'true' })]
  },

  addCommands() {
    return {
      insertTableOfContents:
        () =>
        ({ chain }) => {
          return chain()
            .insertContent({ type: this.name })
            .run()
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(TableOfContentsNodeView)
  },
})
