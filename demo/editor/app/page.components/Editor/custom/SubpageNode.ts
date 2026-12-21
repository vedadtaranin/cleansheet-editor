import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export interface SubpageNodeOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    subpageNode: {
      insertSubpage: (attributes: { id: string; title: string }) => ReturnType
    }
  }
}

const SubpageNode = TiptapNode.create<SubpageNodeOptions>({
  name: 'subpage',

  group: 'inline',

  inline: true,

  // This makes the node atomic - it can't be split or partially selected
  atom: true,

  // Don't allow any marks inside (not applicable for atom nodes, but explicit)
  marks: '',

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: element => element.getAttribute('data-subpage-id'),
        renderHTML: attributes => {
          if (!attributes.id) return {}
          return { 'data-subpage-id': attributes.id }
        },
      },
      title: {
        default: 'New page',
        parseHTML: element => element.getAttribute('data-subpage-title') || element.textContent,
        renderHTML: attributes => {
          return { 'data-subpage-title': attributes.title || 'New page' }
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-subpage-id]',
      },
    ]
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: 'subpage-link',
      }),
      node.attrs.title || 'New page',
    ]
  },

  addCommands() {
    return {
      insertSubpage:
        (attributes) =>
        ({ commands, state }) => {
          return commands.insertContent({
            type: this.name,
            attrs: attributes,
          })
        },
    }
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { state, view } = this.editor
        const { selection } = state

        // Case 1: Node is already selected (NodeSelection) - delete it
        if (selection instanceof NodeSelection && selection.node.type.name === 'subpage') {
          // Remove pending-delete class and delete
          view.dom.querySelectorAll('.subpage-pending-delete').forEach(el =>
            el.classList.remove('subpage-pending-delete')
          )
          view.dispatch(state.tr.deleteSelection())
          return true
        }

        // Case 2: Cursor is right after a subpage node - select it (first backspace)
        if (!selection.empty) return false

        const pos = selection.from
        if (pos <= 0) return false

        const $pos = state.doc.resolve(pos)
        const nodeBefore = $pos.nodeBefore

        if (nodeBefore && nodeBefore.type.name === 'subpage') {
          // Select the node (first backspace)
          const nodePos = pos - nodeBefore.nodeSize
          const nodeSelection = NodeSelection.create(state.doc, nodePos)
          view.dispatch(state.tr.setSelection(nodeSelection))

          // Add visual highlight
          setTimeout(() => {
            const subpageElements = view.dom.querySelectorAll('.subpage-link')
            subpageElements.forEach(el => {
              // Find the element that corresponds to this node
              const rect = el.getBoundingClientRect()
              const coords = view.posAtCoords({ left: rect.left + 1, top: rect.top + rect.height / 2 })
              if (coords) {
                const resolved = state.doc.resolve(coords.pos)
                // Check if this position is inside or at the start of our node
                if (coords.pos >= nodePos && coords.pos < nodePos + nodeBefore.nodeSize) {
                  el.classList.add('subpage-pending-delete')
                }
              }
            })
          }, 0)
          return true
        }

        return false
      },

      Delete: () => {
        const { state, view } = this.editor
        const { selection } = state

        // Case 1: Node is already selected - delete it
        if (selection instanceof NodeSelection && selection.node.type.name === 'subpage') {
          view.dispatch(state.tr.deleteSelection())
          return true
        }

        // Case 2: Cursor is right before a subpage node - select it
        if (!selection.empty) return false

        const pos = selection.from
        if (pos >= state.doc.content.size) return false

        const $pos = state.doc.resolve(pos)
        const nodeAfter = $pos.nodeAfter

        if (nodeAfter && nodeAfter.type.name === 'subpage') {
          // Select the node
          const nodeSelection = NodeSelection.create(state.doc, pos)
          view.dispatch(state.tr.setSelection(nodeSelection))

          // Add visual highlight
          setTimeout(() => {
            const subpageElements = view.dom.querySelectorAll('.subpage-link')
            subpageElements.forEach(el => {
              const rect = el.getBoundingClientRect()
              const coords = view.posAtCoords({ left: rect.left + 1, top: rect.top + rect.height / 2 })
              if (coords && coords.pos >= pos && coords.pos < pos + nodeAfter.nodeSize) {
                el.classList.add('subpage-pending-delete')
              }
            })
          }, 0)
          return true
        }

        return false
      },

      // Arrow keys skip over the node
      ArrowLeft: () => {
        const { state, view } = this.editor
        const { selection } = state

        // If node is selected, move cursor before it
        if (selection instanceof NodeSelection && selection.node.type.name === 'subpage') {
          const pos = selection.from
          view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)))
          return true
        }

        // If cursor is right after a subpage, skip over it
        if (!selection.empty) return false

        const pos = selection.from
        if (pos <= 0) return false

        const $pos = state.doc.resolve(pos)
        const nodeBefore = $pos.nodeBefore

        if (nodeBefore && nodeBefore.type.name === 'subpage') {
          const newPos = pos - nodeBefore.nodeSize
          view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, newPos)))
          return true
        }

        return false
      },

      ArrowRight: () => {
        const { state, view } = this.editor
        const { selection } = state

        // If node is selected, move cursor after it
        if (selection instanceof NodeSelection && selection.node.type.name === 'subpage') {
          const pos = selection.to
          view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)))
          return true
        }

        // If cursor is right before a subpage, skip over it
        if (!selection.empty) return false

        const pos = selection.from
        if (pos >= state.doc.content.size) return false

        const $pos = state.doc.resolve(pos)
        const nodeAfter = $pos.nodeAfter

        if (nodeAfter && nodeAfter.type.name === 'subpage') {
          const newPos = pos + nodeAfter.nodeSize
          view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, newPos)))
          return true
        }

        return false
      },

      // Shift+Arrow to include subpage in selection
      'Shift-ArrowLeft': () => {
        const { state, view } = this.editor
        const { selection } = state

        const head = selection.head
        if (head <= 0) return false

        const $head = state.doc.resolve(head)
        const nodeBefore = $head.nodeBefore

        if (nodeBefore && nodeBefore.type.name === 'subpage') {
          const newHead = head - nodeBefore.nodeSize
          view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, selection.anchor, newHead)))
          return true
        }

        return false
      },

      'Shift-ArrowRight': () => {
        const { state, view } = this.editor
        const { selection } = state

        const head = selection.head
        if (head >= state.doc.content.size) return false

        const $head = state.doc.resolve(head)
        const nodeAfter = $head.nodeAfter

        if (nodeAfter && nodeAfter.type.name === 'subpage') {
          const newHead = head + nodeAfter.nodeSize
          view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, selection.anchor, newHead)))
          return true
        }

        return false
      },
    }
  },

  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      // Plugin to clear pending-delete highlight when selection changes away from subpage
      new Plugin({
        key: new PluginKey('subpagePendingDelete'),
        appendTransaction: (transactions, oldState, newState) => {
          if (oldState.selection.eq(newState.selection)) return null

          const { selection } = newState

          // If selection is NOT a NodeSelection of a subpage, clear the highlight
          const isSubpageSelected = selection instanceof NodeSelection &&
            selection.node.type.name === 'subpage'

          if (!isSubpageSelected) {
            editor.view.dom.querySelectorAll('.subpage-pending-delete').forEach(el =>
              el.classList.remove('subpage-pending-delete')
            )
          }

          return null
        },
      }),

      // Plugin to highlight subpage nodes that fall within a text selection
      new Plugin({
        key: new PluginKey('subpageSelectionHighlight'),
        props: {
          decorations(state) {
            const { selection, doc } = state
            if (selection.empty) return DecorationSet.empty
            // Only for text selections (not NodeSelection which already has ProseMirror-selectednode)
            if (selection instanceof NodeSelection) return DecorationSet.empty

            const { from, to } = selection
            const decorations: Decoration[] = []

            doc.nodesBetween(from, to, (node, pos) => {
              if (node.type.name === 'subpage') {
                decorations.push(
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: 'subpage-in-selection',
                  })
                )
              }
            })

            return decorations.length > 0 ? DecorationSet.create(doc, decorations) : DecorationSet.empty
          },
        },
      }),

      // DOM fallback: also toggle .subpage-in-selection via appendTransaction for inline atoms
      // where Decoration.node may not always apply to the correct element
      new Plugin({
        key: new PluginKey('subpageSelectionHighlightDOM'),
        view() {
          return {
            update(view) {
              const { selection, doc } = view.state
              const subpageEls = view.dom.querySelectorAll('.subpage-link')

              if (selection.empty || selection instanceof NodeSelection) {
                subpageEls.forEach(el => el.classList.remove('subpage-in-selection'))
                return
              }

              const { from, to } = selection
              // Collect positions of subpage nodes within selection
              const selectedPositions = new Set<number>()
              doc.nodesBetween(from, to, (node, pos) => {
                if (node.type.name === 'subpage') {
                  selectedPositions.add(pos)
                }
              })

              subpageEls.forEach(el => {
                const rect = el.getBoundingClientRect()
                const coords = view.posAtCoords({ left: rect.left + 1, top: rect.top + rect.height / 2 })
                if (coords && selectedPositions.size > 0) {
                  // Check if this element's position is one of the selected subpage positions
                  let found = false
                  for (const pos of selectedPositions) {
                    // coords.pos might be inside the node, so check range
                    const nodeAtPos = doc.nodeAt(pos)
                    if (nodeAtPos && coords.pos >= pos && coords.pos < pos + nodeAtPos.nodeSize) {
                      found = true
                      break
                    }
                  }
                  if (found) {
                    el.classList.add('subpage-in-selection')
                  } else {
                    el.classList.remove('subpage-in-selection')
                  }
                } else {
                  el.classList.remove('subpage-in-selection')
                }
              })
            },
          }
        },
      }),

      // Plugin to handle clicks on subpage
      new Plugin({
        key: new PluginKey('subpageClick'),
        props: {
          handleClick: (view, pos, event) => {
            const target = event.target as HTMLElement
            const subpageElement = target.closest('.subpage-link')

            if (!subpageElement) return false

            const subpageId = subpageElement.getAttribute('data-subpage-id')
            if (!subpageId) return false


            window.dispatchEvent(new CustomEvent('cs-subpage',{detail:{id:subpageId,title:subpageElement.textContent}}))

            return true
          },
        },
      }),

      // Plugin to handle mousedown - select the node when clicked
      new Plugin({
        key: new PluginKey('subpageMousedown'),
        props: {
          handleDOMEvents: {
            mousedown: (view, event) => {
              const target = event.target as HTMLElement
              const subpageElement = target.closest('.subpage-link') as HTMLElement

              if (!subpageElement) return false

              // Prevent default to stop native selection
              event.preventDefault()

              // Find the node position
              const rect = subpageElement.getBoundingClientRect()
              const coords = view.posAtCoords({ left: rect.left + 1, top: rect.top + rect.height / 2 })
              if (!coords) return true

              const $pos = view.state.doc.resolve(coords.pos)

              // Find the subpage node at this position
              // coords.pos might be inside the node, so we need to find the node's start
              let nodePos = coords.pos
              let node = view.state.doc.nodeAt(nodePos)

              // If we didn't find it, check if we're at the end of the node
              if (!node || node.type.name !== 'subpage') {
                // Try one position back
                if (nodePos > 0) {
                  const $resolved = view.state.doc.resolve(nodePos)
                  if ($resolved.nodeBefore && $resolved.nodeBefore.type.name === 'subpage') {
                    nodePos = nodePos - $resolved.nodeBefore.nodeSize
                    node = $resolved.nodeBefore
                  }
                }
              }

              if (node && node.type.name === 'subpage') {
                // Select the entire node
                const nodeSelection = NodeSelection.create(view.state.doc, nodePos)
                view.dispatch(view.state.tr.setSelection(nodeSelection))
              }

              return true
            },
          },
        },
      }),
    ]
  },
})

export default SubpageNode
export { SubpageNode }
