import Heading from '@tiptap/extension-heading'
import { Extension } from '@tiptap/core'
import type { CommandProps } from '@tiptap/core'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { TextSelection } from 'prosemirror-state'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    headingFolding: {
      toggleHeadingFold: (pos?: number) => ReturnType
    }
  }
}

type CollapsedState = {
  collapsedHeadingPositions: Set<number>
  decorations: DecorationSet
  decorationSignature: string
}

type ToggleMeta = {
  type: 'toggle'
  pos: number
}

export const headingFoldingPluginKey = new PluginKey<CollapsedState>('headingFolding')

const headingFlowLog = (event: string, payload?: Record<string, unknown>) => {
  void event
  void payload
}

function hasVisibleHeadingText(text: string): boolean {
  const normalized = String(text ?? '')
    .replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, '')
    .trim()
  return normalized.length > 0
}

function isHeadingNode(node: any): boolean {
  return node?.type?.name === 'heading'
}

function getHeadingLevel(node: any): number {
  const level = Number(node?.attrs?.level ?? 1)
  return Number.isFinite(level) ? level : 1
}

function computeTopLevelPositions(doc: any) {
  const items: Array<{ index: number; pos: number; node: any }> = []
  let pos = 0
  for (let i = 0; i < doc.childCount; i += 1) {
    const node = doc.child(i)
    items.push({ index: i, pos, node })
    pos += node.nodeSize
  }
  return items
}

function findNextHeadingAtOrAboveLevel(doc: any, headingIndex: number, headingLevel: number) {
  const top = computeTopLevelPositions(doc)
  for (let i = headingIndex + 1; i < top.length; i += 1) {
    const item = top[i]
    if (!isHeadingNode(item.node)) continue
    const lvl = getHeadingLevel(item.node)
    if (lvl <= headingLevel) return item.pos
  }
  return doc.content.size
}

function findNextHeadingAtOrAboveLevelFromTop(
  top: Array<{ index: number; pos: number; node: any }>,
  headingIndex: number,
  headingLevel: number,
  docSize: number,
) {
  for (let i = headingIndex + 1; i < top.length; i += 1) {
    const item = top[i]
    if (!isHeadingNode(item.node)) continue
    const lvl = getHeadingLevel(item.node)
    if (lvl <= headingLevel) return item.pos
  }
  return docSize
}

function buildDecorations(doc: any, selection: any, collapsedPositions: Set<number>) {
  const decorations: Decoration[] = []
  const top = computeTopLevelPositions(doc)
  const docSize = doc.content.size

  for (let i = 0; i < top.length; i += 1) {
    const item = top[i]
    if (!isHeadingNode(item.node)) continue

    const headingPos = item.pos
    const headingLevel = getHeadingLevel(item.node)
    const endPos = findNextHeadingAtOrAboveLevelFromTop(top, item.index, headingLevel, docSize)

    const isCollapsed = collapsedPositions.has(headingPos)

    if (isCollapsed) {
      const attrs: Record<string, string> = {}
      if (isCollapsed) attrs['data-cs-collapsed'] = 'true'

      decorations.push(
        Decoration.node(headingPos, headingPos + item.node.nodeSize, attrs),
      )
    }

    if (!isCollapsed) continue

    // Hide all top-level blocks after the heading until endPos
    for (let j = item.index + 1; j < top.length; j += 1) {
      const child = top[j]
      if (child.pos >= endPos) break
      decorations.push(
        Decoration.node(child.pos, child.pos + child.node.nodeSize, {
          style: 'display: none;',
        }),
      )
    }
  }

  if (!decorations.length) return DecorationSet.empty
  return DecorationSet.create(doc, decorations)
}

function buildDecorationSignature(doc: any, selection: any, collapsedPositions: Set<number>) {
  const collapsed = Array.from(collapsedPositions).sort((a, b) => a - b).join(',')
  return `${doc.content.size}|${selection.from}|${selection.to}|${collapsed}`
}

function selectionIntersectsRange(selection: any, from: number, to: number) {
  const selFrom = selection.from
  const selTo = selection.to
  return selFrom < to && selTo > from
}

function headingAnchorSelection(doc: any, headingPos: number) {
  const headingNode = doc.nodeAt(headingPos)
  if (!headingNode) return null
  const inside = headingPos + 1
  const end = headingPos + headingNode.nodeSize - 1
  const anchor = Math.max(inside, Math.min(end, end))
  return TextSelection.create(doc, anchor)
}

const FoldingBehavior = Extension.create({
  name: 'headingFoldingBehavior',

  addCommands() {
    return {
      toggleHeadingFold:
        (pos?: number) =>
        ({ state, dispatch }: CommandProps) => {
          const doc = state.doc

          let headingPos = typeof pos === 'number' ? pos : null
          if (headingPos == null) {
            const $from = state.selection.$from
            if ($from.parent?.type?.name !== 'heading') return false
            headingPos = $from.before($from.depth)
          }

          if (headingPos == null) return false

          const headingNode = doc.nodeAt(headingPos)
          if (!headingNode || !isHeadingNode(headingNode)) return false

          const pluginState = headingFoldingPluginKey.getState(state) as CollapsedState | null
          const collapsed = pluginState?.collapsedHeadingPositions ?? new Set<number>()
          const willCollapse = !collapsed.has(headingPos)

          const tr = state.tr

          if (willCollapse) {
            // If cursor/selection is inside the content that will be hidden, move it into the heading.
            const headingIndex = (() => {
              const top = computeTopLevelPositions(doc)
              return top.findIndex(it => it.pos === headingPos)
            })()

            const headingLevel = getHeadingLevel(headingNode)
            const foldStart = headingPos + headingNode.nodeSize
            const foldEnd =
              headingIndex >= 0
                ? findNextHeadingAtOrAboveLevel(doc, headingIndex, headingLevel)
                : doc.content.size

            if (selectionIntersectsRange(state.selection, foldStart, foldEnd)) {
              const sel = headingAnchorSelection(tr.doc, headingPos)
              if (sel) tr.setSelection(sel)
            }
          }

          tr.setMeta(headingFoldingPluginKey, { type: 'toggle', pos: headingPos } satisfies ToggleMeta)
          if (dispatch) dispatch(tr)
          return true
        },
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<CollapsedState>({
        key: headingFoldingPluginKey,
        state: {
          init: (_config, state) => {
            const collapsedHeadingPositions = new Set<number>()
            const decorations = buildDecorations(state.doc, state.selection, collapsedHeadingPositions)
            const decorationSignature = buildDecorationSignature(state.doc, state.selection, collapsedHeadingPositions)
            return { collapsedHeadingPositions, decorations, decorationSignature }
          },
          apply: (tr, pluginState, _oldState, newState) => {
            // Map positions through document changes
            const next = new Set<number>()
            for (const oldPos of pluginState.collapsedHeadingPositions) {
              const mapped = tr.mapping.mapResult(oldPos)
              if (mapped.deleted) continue
              const mappedPos = mapped.pos
              const node = newState.doc.nodeAt(mappedPos)
              if (!node || !isHeadingNode(node)) continue
              next.add(mappedPos)
            }

            const meta = tr.getMeta(headingFoldingPluginKey) as ToggleMeta | undefined
            if (meta?.type === 'toggle' && typeof meta.pos === 'number') {
              const mappedMeta = tr.mapping.mapResult(meta.pos)
              if (!mappedMeta.deleted) {
                const p = mappedMeta.pos
                const node = newState.doc.nodeAt(p)
                if (node && isHeadingNode(node)) {
                  if (next.has(p)) next.delete(p)
                  else next.add(p)
                }
              }
            }

            const nextSignature = buildDecorationSignature(newState.doc, newState.selection, next)
            const reuseDecorations = nextSignature === pluginState.decorationSignature
            const decorations = reuseDecorations
              ? pluginState.decorations
              : buildDecorations(newState.doc, newState.selection, next)

            return {
              collapsedHeadingPositions: next,
              decorations,
              decorationSignature: nextSignature,
            }
          },
        },
        props: {
          decorations: state => {
            const s = headingFoldingPluginKey.getState(state)
            return s?.decorations ?? DecorationSet.empty
          },
        },
      }),
    ]
  },
})

export const HeadingFolding = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      blockId: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.blockId || '',
        renderHTML: attributes => {
          const blockId = (attributes as any).blockId as string
          if (!blockId) return {}
          return { 'data-block-id': blockId }
        },
      },
    }
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state } = this.editor
        const { selection } = state
        if (!selection.empty) return false

        const { $from } = selection
        if ($from.parent.type.name !== 'heading') return false

        const isEmptyHeading = $from.parent.content.size === 0
        if (isEmptyHeading) {
          return this.editor.commands.setNode('paragraph')
        }

        const atEnd = $from.parentOffset === $from.parent.content.size
        if (!atEnd) return false

        return this.editor.commands.command(({ state, tr, dispatch }) => {
          const { $from } = state.selection
          if ($from.parent.type.name !== 'heading') return false

          const depth = $from.depth
          const headingPos = $from.before(depth)
          const headingNode = state.doc.nodeAt(headingPos)
          if (!headingNode) return false

          const insertPos = headingPos + headingNode.nodeSize
          const paragraph = state.schema.nodes.paragraph?.createAndFill()
          if (!paragraph) return false

          const existingNextNode = state.doc.nodeAt(insertPos)
          if (existingNextNode?.type?.name === 'paragraph' && existingNextNode.content.size === 0) {
            tr.setSelection(TextSelection.create(state.doc, insertPos + 1))
            if (dispatch) dispatch(tr.scrollIntoView())
            return true
          }

          tr.insert(insertPos, paragraph)
          tr.setSelection(TextSelection.create(tr.doc, insertPos + 1))

          if (dispatch) dispatch(tr.scrollIntoView())
          return true
        })
      },
    }
  },

  addExtensions() {
    return [FoldingBehavior]
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      let currentNode = node
      const level = getHeadingLevel(node)
      const tag = `h${level}`

      const dom = document.createElement(tag)
      dom.classList.add('cs-heading')
      dom.style.position = 'relative'

      // Apply text alignment from node attributes
      const textAlign = node.attrs?.textAlign
      if (textAlign && textAlign !== 'left') {
        dom.style.textAlign = textAlign
      }

      // Toggle button
      const toggle = document.createElement('button')
      toggle.type = 'button'
      toggle.className = 'cs-heading-toggle'
      toggle.setAttribute('contenteditable', 'false')
      toggle.setAttribute('aria-label', 'Toggle section')
      const triangle = document.createElement('span')
      triangle.className = 'cs-heading-triangle'
      triangle.setAttribute('aria-hidden', 'true')
      toggle.appendChild(triangle)

      const contentDOM = document.createElement('span')
      contentDOM.className = 'cs-heading-content'

      // Real DOM placeholder element — more reliable than CSS pseudo-elements in nodeviews
      const placeholderEl = document.createElement('span')
      placeholderEl.className = 'cs-heading-placeholder'
      placeholderEl.textContent = 'Add heading'
      placeholderEl.setAttribute('contenteditable', 'false')
      placeholderEl.style.cssText = 'color: #b7b7b7; pointer-events: none; user-select: none; position: absolute; left: 0; top: 0; white-space: nowrap; font: inherit;'
      placeholderEl.style.display = 'none'

      let isPlaceholderVisible = false

      const setPlaceholderState = (isVisible: boolean, source: 'node' | 'dom', rawText: string, currentNode?: any) => {
        if (isPlaceholderVisible === isVisible) return
        isPlaceholderVisible = isVisible

        placeholderEl.style.display = isVisible ? '' : 'none'
        if (isVisible) {
          dom.setAttribute('data-cs-empty', 'true')
        } else {
          dom.removeAttribute('data-cs-empty')
        }

        headingFlowLog(isVisible ? 'placeholder:show' : 'placeholder:hide', {
          source,
          level,
          blockId: String(currentNode?.attrs?.blockId ?? ''),
          text: rawText,
        })
      }

      const syncHeadingPlaceholder = (currentNode: any) => {
        const rawText = String(currentNode?.textContent ?? '')
        const visible = hasVisibleHeadingText(rawText)
        setPlaceholderState(!visible, 'node', rawText, currentNode)
      }

      const syncHeadingPlaceholderFromDom = () => {
        const rawText = String(contentDOM.textContent ?? '')
        const visible = hasVisibleHeadingText(rawText)
        setPlaceholderState(!visible, 'dom', rawText)
      }

      const syncHeadingActiveState = () => {
        const pos = typeof getPos === 'function' ? getPos() : null
        if (typeof pos !== 'number') {
          dom.removeAttribute('data-cs-active')
          return
        }

        const from = pos + 1
        const to = pos + currentNode.nodeSize - 1
        const selection = editor.state.selection
        const isActive = selectionIntersectsRange(selection, from, to)

        if (isActive) {
          dom.setAttribute('data-cs-active', 'true')
        } else {
          dom.removeAttribute('data-cs-active')
        }
      }

      syncHeadingPlaceholder(node)

      const contentObserver = new MutationObserver(() => {
        syncHeadingPlaceholderFromDom()
      })
      contentObserver.observe(contentDOM, {
        childList: true,
        characterData: true,
        subtree: true,
      })

      // Collapsed indicator
      const collapsedIndicator = document.createElement('button')
      collapsedIndicator.type = 'button'
      collapsedIndicator.className = 'cs-heading-collapsed-indicator'
      collapsedIndicator.setAttribute('contenteditable', 'false')
      collapsedIndicator.setAttribute('aria-label', 'Expand')
      const dots = document.createElement('span')
      dots.className = 'cs-heading-collapsed-dots'
      dots.textContent = '...'
      const label = document.createElement('span')
      label.className = 'cs-heading-collapsed-label'
      label.textContent = 'Expand'
      collapsedIndicator.appendChild(dots)
      collapsedIndicator.appendChild(label)

      // Click handlers for fold/unfold
      const handleToggleClick = (e: MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        const pos = typeof getPos === 'function' ? getPos() : null
        if (typeof pos !== 'number') return
        ;(editor.commands as any).toggleHeadingFold(pos)
      }

      const handleCollapsedClick = (e: MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        const pos = typeof getPos === 'function' ? getPos() : null
        if (typeof pos !== 'number') return
        ;(editor.commands as any).toggleHeadingFold(pos)
      }

      toggle.addEventListener('click', handleToggleClick)
      collapsedIndicator.addEventListener('click', handleCollapsedClick)
      contentDOM.addEventListener('input', syncHeadingPlaceholderFromDom)

      const handleSelectionUpdate = () => {
        syncHeadingActiveState()
      }

      const handleEditorFocus = () => {
        syncHeadingActiveState()
      }

      const handleEditorBlur = () => {
        dom.removeAttribute('data-cs-active')
      }

      editor.on('selectionUpdate', handleSelectionUpdate)
      editor.on('focus', handleEditorFocus)
      editor.on('blur', handleEditorBlur)
      syncHeadingActiveState()

      dom.appendChild(toggle)
      dom.appendChild(contentDOM)
      dom.appendChild(placeholderEl)
      dom.appendChild(collapsedIndicator)

      return {
        dom,
        contentDOM,
        ignoreMutation: (mutation: import('@tiptap/pm/view').ViewMutationRecord) => {
          if (mutation.type === 'attributes') {
            const target = mutation.target as Node
            if (target === dom || target === contentDOM || target === placeholderEl) {
              return true
            }
          }

          // Ignore mutations outside contentDOM (our buttons, placeholder, etc.)
          if (placeholderEl.contains(mutation.target as Node)) return true
          return !contentDOM.contains(mutation.target as Node)
        },
        stopEvent: (event: Event) => {
          // Stop events on buttons to prevent ProseMirror interference
          return toggle.contains(event.target as Node) || collapsedIndicator.contains(event.target as Node)
        },
        update: (updatedNode: any) => {
          if (!isHeadingNode(updatedNode)) return false
          if (getHeadingLevel(updatedNode) !== level) return false
          currentNode = updatedNode

          // Update text alignment
          const newTextAlign = updatedNode.attrs?.textAlign
          if (newTextAlign && newTextAlign !== 'left') {
            dom.style.textAlign = newTextAlign
          } else {
            dom.style.textAlign = ''
          }

          syncHeadingPlaceholder(updatedNode)
          syncHeadingActiveState()
          return true
        },
        // Show toggle when cursor is in heading (not just on hover)
        selectNode: () => {
          dom.classList.add('cs-heading-selected')
        },
        deselectNode: () => {
          dom.classList.remove('cs-heading-selected')
        },
        destroy: () => {
          contentObserver.disconnect()
          toggle.removeEventListener('click', handleToggleClick)
          collapsedIndicator.removeEventListener('click', handleCollapsedClick)
          contentDOM.removeEventListener('input', syncHeadingPlaceholderFromDom)
          editor.off('selectionUpdate', handleSelectionUpdate)
          editor.off('focus', handleEditorFocus)
          editor.off('blur', handleEditorBlur)
        },
      }
    }
  },
})
