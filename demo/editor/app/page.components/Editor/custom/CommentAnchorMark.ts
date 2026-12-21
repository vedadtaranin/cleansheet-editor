import { Mark, mergeAttributes } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'

// Extend TipTap Commands type (optional; we still use setMark directly in Toolbar)
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    commentAnchor: {
      setCommentAnchor: (attrs: { id: string }) => ReturnType
      unsetCommentAnchor: () => ReturnType
    }
  }
}

export const CommentAnchorMark = Mark.create({
  name: 'commentAnchor',

  // Keep inclusive: true so text typed in the middle of a comment anchor IS included.
  // We handle boundary behavior (start/end should NOT be included) in the plugin below.
  inclusive: true,

  // Don't allow one anchor to accidentally span multiple blocks via Enter.
  spanning: false,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => (element as HTMLElement).getAttribute('data-comment-anchor-id'),
        renderHTML: (attributes) => {
          if (!attributes.id) return {}
          return { 'data-comment-anchor-id': attributes.id }
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-comment-anchor-id]',
        getAttrs: (element) => {
          const id = (element as HTMLElement).getAttribute('data-comment-anchor-id')
          return { id }
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(
        {
          'data-comment-anchor': '',
        },
        this.options.HTMLAttributes,
        HTMLAttributes
      ),
      0,
    ]
  },

  addCommands() {
    return {
      setCommentAnchor:
        (attrs: { id: string }) =>
        ({ commands }) =>
          commands.setMark(this.name, attrs),
      unsetCommentAnchor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    }
  },

  addProseMirrorPlugins() {
    const markType = this.type

    return [
      new Plugin({
        key: new PluginKey('commentAnchorBoundary'),

        appendTransaction(transactions, oldState, newState) {
          // Only process if document changed
          const hasDocChange = transactions.some(tr => tr.docChanged)
          if (!hasDocChange) return null

          // Check if this looks like a paste (multiple characters inserted at once)
          const oldFrom = oldState.selection.from
          const newFrom = newState.selection.from
          const insertedLength = newFrom - oldFrom

          // If multiple characters were inserted (paste), remove all comment marks from pasted content
          if (insertedLength > 1) {
            // Check if any of the inserted content has comment marks
            let hasCommentMark = false
            newState.doc.nodesBetween(oldFrom, newFrom, (node) => {
              if (node.isText && node.marks.some(m => m.type === markType)) {
                hasCommentMark = true
                return false
              }
              return true
            })

            if (hasCommentMark) {
              const tr = newState.tr
              tr.removeMark(oldFrom, newFrom, markType)
              return tr
            }
            return null
          }

          // For single character inserts, check if we're at a boundary
          if (insertedLength === 1) {
            // Find all comment anchor ranges in the document
            const anchorRanges: { from: number; to: number; id: string }[] = []
            newState.doc.descendants((node, pos) => {
              if (!node.isText) return true
              const mark = node.marks.find(m => m.type === markType)
              if (!mark) return true

              const id = mark.attrs.id
              const from = pos
              const to = pos + node.nodeSize

              // Merge with existing range if same id and adjacent
              const existing = anchorRanges.find(r => r.id === id && r.to === from)
              if (existing) {
                existing.to = to
              } else {
                anchorRanges.push({ from, to, id })
              }
              return true
            })

            // Check if the inserted character is at the boundary of any anchor
            for (const range of anchorRanges) {
              // Character was inserted at the START of the anchor (now it's the first character)
              // The inserted position is oldFrom, and the anchor now starts there
              if (range.from === oldFrom) {
                // This means the new character is now at the start of the anchor
                // Remove the mark from just this character
                const tr = newState.tr
                tr.removeMark(oldFrom, oldFrom + 1, markType)
                return tr
              }

              // Character was inserted at the END of the anchor (now it's the last character)
              // The inserted position is oldFrom, and the anchor ends at newFrom (oldFrom + 1)
              if (range.to === newFrom) {
                // This means the new character is now at the end of the anchor
                // Remove the mark from just this character
                const tr = newState.tr
                tr.removeMark(newFrom - 1, newFrom, markType)
                return tr
              }
            }
          }

          return null
        },
      }),
    ]
  },
})
