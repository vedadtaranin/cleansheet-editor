import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react'
import React, { useEffect, useRef, useState } from 'react'
import Countdown, { type CountdownPersistedState } from '../../../../app/widgets/Countdown/Countdown'
import { AllSelection, NodeSelection, TextSelection } from '@tiptap/pm/state'

function CountdownNodeView(props: NodeViewProps) {
  const attrs = props.node.attrs as { commentId?: string | null; state?: CountdownPersistedState | null }
  const [isCommentHovering, setIsCommentHovering] = useState(false)
  const [isCommentActive, setIsCommentActive] = useState(false)
  const [selectionPreviewActive, setSelectionPreviewActive] = useState(false)
  const [isExternalMouseDragActive, setIsExternalMouseDragActive] = useState(false)
  const pendingSelectionGestureRef = useRef<{ rect: DOMRect; startY: number; selected: boolean } | null>(null)
  const pendingNodeSelectionPosRef = useRef<number | null>(null)
  const suppressNextClickRef = useRef(false)
  const lastGesturePointerYRef = useRef<number | null>(null)
  const isPointerDownRef = useRef(false)
  const dragHandleMouseDownIntentRef = useRef(false)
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
  const allSelectionVisualLatchRef = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const pendingStateUpdateRef = useRef<CountdownPersistedState | null>(null)
  const stateUpdateTimerRef = useRef<number | null>(null)
  const lastPersistedStateKeyRef = useRef<string | null>(attrs.state ? JSON.stringify(attrs.state) : null)
  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  // AllSelection visual latch: hold visual selection stable while editor selection
  // is still AllSelection, even if props.selected transiently bounces to false.
  const isAllDocSelection = props.editor?.state.selection instanceof AllSelection
  if (!isAllDocSelection) {
    allSelectionVisualLatchRef.current = false
  } else if (props.selected) {
    allSelectionVisualLatchRef.current = true
  }
  const allSelectionVisualActive = isAllDocSelection && (props.selected || allSelectionVisualLatchRef.current)
  const effectiveSelectedForVisuals = props.selected || allSelectionVisualActive
  // Suppress props.selected when a text-selection drag started outside this widget is in progress
  // and while global suppression is active (prevents transient selection flicker).
  const isVisuallySelected = ((effectiveSelectedForVisuals && !isExternalMouseDragActive && !suppressSelectionHighlight) || selectionPreviewActive)

  useEffect(() => {
    lastPersistedStateKeyRef.current = attrs.state ? JSON.stringify(attrs.state) : null
  }, [attrs.state])

  useEffect(() => {
    return () => {
      if (stateUpdateTimerRef.current !== null) {
        window.clearTimeout(stateUpdateTimerRef.current)
        stateUpdateTimerRef.current = null
      }
    }
  }, [])

  const scheduleStateAttributeUpdate = (nextState: CountdownPersistedState) => {
    const nextKey = JSON.stringify(nextState)
    if (nextKey === lastPersistedStateKeyRef.current) return

    pendingStateUpdateRef.current = nextState

    if (stateUpdateTimerRef.current !== null) {
      window.clearTimeout(stateUpdateTimerRef.current)
    }

    stateUpdateTimerRef.current = window.setTimeout(() => {
      stateUpdateTimerRef.current = null
      const pendingState = pendingStateUpdateRef.current
      if (!pendingState) return

      const pendingKey = JSON.stringify(pendingState)
      if (pendingKey === lastPersistedStateKeyRef.current) return

      props.updateAttributes({ state: pendingState })
      lastPersistedStateKeyRef.current = pendingKey
      pendingStateUpdateRef.current = null
    }, 0)
  }

  useEffect(() => {
    if (!attrs.commentId) {
      setIsCommentHovering(false)
      setIsCommentActive(false)
      return
    }

    const handleCommentHover = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isHovering: boolean }>).detail
      if (detail.id === attrs.commentId) {
        setIsCommentHovering(detail.isHovering)
      }
    }

    const handleCommentActive = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isActive: boolean }>).detail
      if (detail.id === attrs.commentId) {
        setIsCommentActive(detail.isActive)
      }
    }

    window.addEventListener('cs:comment-hover', handleCommentHover)
    window.addEventListener('cs:comment-active', handleCommentActive)
    return () => {
      window.removeEventListener('cs:comment-hover', handleCommentHover)
      window.removeEventListener('cs:comment-active', handleCommentActive)
    }
  }, [attrs.commentId])

  const handleCommentWidget = () => {
    if (!props.editor) return
    if (typeof props.getPos !== 'function') return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const commentId = attrs.commentId ?? `c-${Date.now()}-${Math.random().toString(16).slice(2)}`
    if (!attrs.commentId) {
      props.updateAttributes({ commentId })
    }
    window.dispatchEvent(
      new CustomEvent('cs:comment-widget', {
        detail: {
          id: commentId,
          from: pos,
          to: pos + props.node.nodeSize,
          label: 'Countdown',
        },
      })
    )
  }

  const handleWrapperDragStart: React.DragEventHandler<HTMLDivElement> = (e) => {
    const target = e.target as HTMLElement
    const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
    const lastHandleAt = Number(document.documentElement.dataset.csLastDragHandleAt ?? '0')
    const hadRecentHandleIntent = Number.isFinite(lastHandleAt) && Date.now() - lastHandleAt <= 900
    if (!isDragHandle && !hadRecentHandleIntent) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const handleWidgetDragStart: React.DragEventHandler = (e) => {
    dragHandleMouseDownIntentRef.current = false
    e.stopPropagation()
  }

  useEffect(() => {
    const clearSelectionAfterHandleClick = () => {
      if (!dragHandleMouseDownIntentRef.current) return
      dragHandleMouseDownIntentRef.current = false
      if (!props.editor || typeof props.getPos !== 'function') return
      const pos = props.getPos()
      if (typeof pos !== 'number') return
      const selection = props.editor.state.selection
      if (selection instanceof NodeSelection && selection.from === pos) {
        props.editor.chain().focus().setTextSelection(pos + props.node.nodeSize).run()
      }
    }

    window.addEventListener('mouseup', clearSelectionAfterHandleClick, true)
    window.addEventListener('pointerup', clearSelectionAfterHandleClick, true)
    window.addEventListener('dragend', clearSelectionAfterHandleClick, true)
    window.addEventListener('drop', clearSelectionAfterHandleClick, true)

    return () => {
      window.removeEventListener('mouseup', clearSelectionAfterHandleClick, true)
      window.removeEventListener('pointerup', clearSelectionAfterHandleClick, true)
      window.removeEventListener('dragend', clearSelectionAfterHandleClick, true)
      window.removeEventListener('drop', clearSelectionAfterHandleClick, true)
    }
  }, [props.editor, props.getPos, props.node.nodeSize])

  const deleteCountdownNode = () => {
    if (!props.editor) return
    if (typeof props.getPos !== 'function') return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const { state, view } = props.editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection

    if (attrs.commentId) {
      window.dispatchEvent(new CustomEvent('cs:comment-widget-delete', {
        detail: { id: String(attrs.commentId) },
      }))
    }

    let tr = state.tr.deleteRange(pos, pos + props.node.nodeSize)
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
    } catch {
      // ignore selection mapping errors
    }
    view.dispatch(tr)
  }

  const duplicateCountdownNode = () => {
    if (!props.editor) return
    if (typeof props.getPos !== 'function') return
    const pos = props.getPos()
    if (typeof pos !== 'number') return
    const { state, view } = props.editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection
    const insertPos = pos + props.node.nodeSize
    const countdownNodeType = state.schema.nodes.countdown
    if (!countdownNodeType) return

    setSelectionPreviewActive(false)
    ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 500

    let tr = state.tr.insert(
      insertPos,
      countdownNodeType.create({
        commentId: null,
        state: attrs.state ?? null,
      })
    )
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
    } catch {
      // ignore selection mapping errors
    }
    view.dispatch(tr)

  }

  const cutCountdownNode = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ type: 'countdown', attrs: { commentId: attrs.commentId ?? null } }))
    } catch {
      // ignore clipboard errors
    }
    deleteCountdownNode()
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
      const countdownMain = wrapper.querySelector('[data-countdown-main="true"]') as HTMLElement | null
      const host = (countdownMain ?? wrapper) as HTMLElement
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
        draggingUp,
        draggingDown,
        reachedViewportTop,
        reachedViewportBottom,
        reachedTopEdge,
        reachedBottomEdge,
        oppositeTopZoneY,
        oppositeBottomZoneY,
        reachedOppositeTopZone,
        reachedOppositeBottomZone,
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
      const gestureState = getGestureState(gesture, clientY)
      const { movedDistance, reachedDirectionalTarget } = gestureState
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
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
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

      // Guard: the pointer must have actually crossed INTO the widget's vertical range.
      // Without this, a drag that starts and stays entirely below (or above) the widget
      // trivially satisfies reachedBottomEdge / reachedTopEdge and falsely selects the node.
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
      const startedInFileManager = !!target?.closest?.('.node-fileManager, .filemanager-node-wrapper, .filemanager-wrapper')
      if (startedInFileManager) {
        clearGesture()
        return
      }

      const currentWrapper = wrapperRef.current
      const startedInsideThisWidget = !!(target && currentWrapper && currentWrapper.contains(target))
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
      if (!startedInsideThisWidget && suppressUntil > Date.now()) {
        // Another widget interaction (e.g., FileManager lasso/drag) is active.
        // Do not arm external drag-selection for this Countdown node.
        clearGesture()
        return
      }

      isPointerDownRef.current = true
      setSelectionPreviewActive(false)
      externalDragStartY = e.clientY
      externalDragStartedInsideThisWidget = !!(target && currentWrapper && currentWrapper.contains(target))
      // If drag started outside this widget, mark as external to suppress accidental selection highlight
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
      className={`countdown-node-wrapper${isVisuallySelected ? ' countdown-selected' : ''}`}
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
            const countdownMain = host.querySelector('[data-countdown-main="true"]') as HTMLElement | null
            const rect = (countdownMain ?? host).getBoundingClientRect()
            pendingSelectionGestureRef.current = { rect, startY: e.clientY, selected: false }
            lastGesturePointerYRef.current = e.clientY
          }
        }}
        onDragStart={handleWrapperDragStart}
        style={{ width: '100%', position: 'relative' }}
      >
        <Countdown
          onCommentWidget={handleCommentWidget}
          onDuplicateWidget={duplicateCountdownNode}
          onCutWidget={cutCountdownNode}
          onDeleteWidget={deleteCountdownNode}
          onDragStart={handleWidgetDragStart}
          onDragMouseDown={() => {
            dragHandleMouseDownIntentRef.current = true
            ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 700
          }}
          hideTopButtons
          commentHoverLock={isCommentHovering || isCommentActive}
          selected={isVisuallySelected}
          initialState={attrs.state ?? null}
          onStateChange={(nextState) => {
            scheduleStateAttributeUpdate(nextState)
          }}
        />
        {attrs.commentId && (
          <div
            className="shared-widget-comment-line"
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
      </div>
    </NodeViewWrapper>
  )
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    countdown: {
      insertCountdown: () => ReturnType
    }
  }
}

export const CountdownNode = TiptapNode.create({
  name: 'countdown',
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
      state: {
        default: null,
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-countdown-widget]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-countdown-widget': 'true' })]
  },

  addCommands() {
    return {
      insertCountdown:
        () =>
        ({ chain }) => {
          return chain()
            .insertContent({ type: this.name })
            .run()
        },
    }
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { state, view } = this.editor
        const { selection } = state

        if (selection instanceof NodeSelection && selection.node.type.name === 'countdown') {
          view.dispatch(state.tr.deleteSelection())
          return true
        }

        if (!selection.empty) return false
        if (!(selection instanceof TextSelection)) return false

        const pos = selection.from
        if (pos <= 0) return false

        const $pos = state.doc.resolve(pos)
        const nodeBefore = $pos.nodeBefore
        if (!nodeBefore || nodeBefore.type.name !== 'countdown') return false

        const nodePos = pos - nodeBefore.nodeSize
        view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, nodePos)))
        return true
      },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(CountdownNodeView)
  },
})
