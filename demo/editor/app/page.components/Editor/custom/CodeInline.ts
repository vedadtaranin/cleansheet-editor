import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Fragment } from '@tiptap/pm/model'
import type { Node as PMNode } from '@tiptap/pm/model'

const TRAILING_CODE_GAP = '\u200A'

// Extend TipTap Commands type
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    code: {
      setCode: () => ReturnType
      unsetCode: () => ReturnType
      toggleCode: () => ReturnType
    }
  }
}

// === INLINE NODE EXTENSION (Variante A) ===
// This replaces the old `code` mark with an inline node wrapper so formatting marks
// (bold/italic/underline/strike) can exist inside without splitting the outer chip.
export const CodeInline = TiptapNode.create({
  name: 'code',

  group: 'inline',
  inline: true,
  selectable: false,
  atom: false,

  content: 'inline*',

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      bg: {
        default: null,
        parseHTML: (element) => {
          const bg = element.getAttribute('data-code-bg')
          return bg || null
        },
        renderHTML: (attrs) => {
          if (!attrs.bg) return {}

          return {
            'data-code-bg': attrs.bg,
            style: `--cs-code-bg: ${attrs.bg};`,
          }
        },
      },
    }
  },

  parseHTML() {
    return [
      { tag: 'span[data-code]' },
      { tag: 'code' },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    const bg = (node.attrs?.bg as string | null) ?? null
    const baseStyle = bg ? `--cs-code-bg: ${bg};` : ''
    const mergedStyle = (() => {
      const existing = (HTMLAttributes as any)?.style as string | undefined
      if (!baseStyle) return existing
      if (!existing) return baseStyle
      return `${existing}; ${baseStyle}`
    })()

    return ['span', mergeAttributes(
      {
        'data-code': 'true',
        spellcheck: 'false',
      },
      this.options.HTMLAttributes,
      {
        ...HTMLAttributes,
        ...(bg ? { 'data-code-bg': bg } : null),
        ...(mergedStyle ? { style: mergedStyle } : null),
      }
    ), 0]
  },

  addCommands() {
    return {
      setCode: () => ({ state, dispatch }: any) => {
        const { selection, schema } = state
        const codeType = schema.nodes[this.name]
        if (!codeType) return false

        const selectionWasInHeading =
          selection.$from?.parent?.type?.name === 'heading' &&
          selection.$to?.parent?.type?.name === 'heading'

        const flattenCodeFromFragment = (fragment: Fragment): Fragment => {
          const out: PMNode[] = []

          fragment.forEach((child) => {
            if (child.type === codeType) {
              const flattenedInner = flattenCodeFromFragment(child.content)
              flattenedInner.forEach((n) => out.push(n))
              return
            }

            if (child.isInline && child.content && child.content.size > 0) {
              out.push(child.copy(flattenCodeFromFragment(child.content)))
              return
            }

            out.push(child)
          })

          return Fragment.fromArray(out)
        }

        const tr = state.tr

        if (selection.empty) {
          const codeNode = codeType.create({ bg: null })
          const insertPos = selection.from
          const shouldAppendSpace = selection.$from.parentOffset === selection.$from.parent.content.size

          tr.insert(insertPos, shouldAppendSpace ? Fragment.fromArray([codeNode, schema.text(TRAILING_CODE_GAP)]) : codeNode)
          // Place caret inside the code node.
          tr.setSelection(TextSelection.create(tr.doc, insertPos + 1))
          tr.scrollIntoView()
          if (dispatch) dispatch(tr)
          return true
        }

        const findCodeDepth = (resolvedPos: any): number => {
          for (let d = resolvedPos.depth; d > 0; d--) {
            if (resolvedPos.node(d).type === codeType) return d
          }
          return -1
        }

        // Expand the range to include any code nodes intersecting the selection.
        // This prevents leftover adjacent code nodes (which show up as double borders).
        let expandedFrom = selection.from
        let expandedTo = selection.to

        // Clamp selection to stay within the same paragraph.
        // This prevents the paragraph boundary from being removed when converting to codefeld.
        const $from = selection.$from
        const $to = selection.$to
        const fromParent = $from.parent
        const toParent = $to.parent

        // If selection crosses paragraph boundaries, clamp to the first paragraph
        if (fromParent.isTextblock && toParent.isTextblock) {
          const fromParentStart = $from.start($from.depth)
          const fromParentEnd = $from.end($from.depth)

          // If expandedTo goes beyond the first paragraph, clamp it
          if (expandedTo > fromParentEnd) {
            expandedTo = fromParentEnd
          }
        }

        const tryExpandAt = (resolvedPos: any) => {
          const depth = findCodeDepth(resolvedPos)
          if (depth < 0) return
          expandedFrom = Math.min(expandedFrom, resolvedPos.before(depth))
          expandedTo = Math.max(expandedTo, resolvedPos.after(depth))
        }

        tryExpandAt(selection.$from)
        tryExpandAt(selection.$to)

        let changed = true
        while (changed) {
          changed = false
          state.doc.nodesBetween(expandedFrom, expandedTo, (node: any, pos: number) => {
            if (node.type !== codeType) return true
            const end = pos + node.nodeSize
            if (pos < expandedFrom) {
              expandedFrom = pos
              changed = true
            }
            if (end > expandedTo) {
              expandedTo = end
              changed = true
            }
            return false
          })
        }

        const slice = state.doc.slice(expandedFrom, expandedTo)

        const isInlineSlice = (() => {
          if (slice.openStart !== 0 || slice.openEnd !== 0) return false
          let ok = true
          slice.content.descendants((n: any) => {
            if (n.isBlock) ok = false
          })
          return ok
        })()

        const codeNode = (() => {
          if (isInlineSlice && slice.content.size > 0) {
            // Flatten any existing Codefeld nodes inside the selection so we never create nested code nodes.
            return codeType.create({ bg: null }, flattenCodeFromFragment(slice.content))
          }

          // Use textBetween to get text content, but trim trailing whitespace
          // that can be added by block separators when selection includes paragraph boundaries
          const text = state.doc.textBetween(expandedFrom, expandedTo, ' ', ' ').trimEnd()
          if (text) return codeType.create({ bg: null }, schema.text(text))
          return codeType.create({ bg: null })
        })()

        tr.replaceWith(expandedFrom, expandedTo, codeNode)

        const startPos = tr.mapping.map(expandedFrom, -1)
        const afterCodePos = Math.min(startPos + codeNode.nodeSize, tr.doc.content.size)
        const $afterCode = tr.doc.resolve(afterCodePos)

        if ($afterCode.parent.isTextblock && $afterCode.parentOffset === $afterCode.parent.content.size) {
          tr.insert(afterCodePos, schema.text(TRAILING_CODE_GAP))
        }

        // UX:
        // - Default: keep the Codefeld content selected (nice for immediate edits).
        // - Heading edge-case: selecting inside the Codefeld makes the first typed character
        //   replace content inside the Codefeld. In headings we want typing to continue outside.
        if (selectionWasInHeading) {
          const safeAfter = Math.min(Math.max(1, afterCodePos), tr.doc.content.size)
          tr.setSelection(TextSelection.create(tr.doc, safeAfter))
        } else {
          // Keep typing inside the Codefeld by placing the caret at the end of its content.
          const innerEnd = Math.min(
            Math.max(startPos + 1, startPos + codeNode.nodeSize - 1),
            tr.doc.content.size,
          )

          tr.setSelection(TextSelection.create(tr.doc, innerEnd))
        }
        tr.setStoredMarks([])
        tr.scrollIntoView()
        if (dispatch) dispatch(tr)

        return true
      },

      unsetCode: () => ({ state, dispatch }: any) => {
        const { selection, schema } = state
        const codeType = schema.nodes[this.name]
        if (!codeType) return false

        const { $from, $to } = selection
        const { from, to } = selection

        const findCodeDepth = (resolvedPos: any): number => {
          for (let d = resolvedPos.depth; d > 0; d--) {
            if (resolvedPos.node(d).type === codeType) return d
          }
          return -1
        }

        const fromDepth = findCodeDepth($from)
        const toDepth = findCodeDepth($to)

        // If selection is not entirely within the same Codefeld node,
        // unwrap ALL code nodes that intersect the selection range.
        if (fromDepth < 0 || toDepth < 0) {
          const tr = state.tr
          const codeNodes: Array<{ pos: number; node: any }> = []

          state.doc.nodesBetween(from, to, (node: any, pos: number) => {
            if (node.type === codeType) {
              codeNodes.push({ pos, node })
              return false
            }
            return true
          })

          if (!codeNodes.length) return false

          for (let i = codeNodes.length - 1; i >= 0; i--) {
            const { pos, node } = codeNodes[i]
            tr.replaceWith(pos, pos + node.nodeSize, node.content)
          }

          const mappedFrom = tr.mapping.map(from, -1)
          const mappedTo = tr.mapping.map(to, 1)
          tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
          tr.setStoredMarks([])
          tr.scrollIntoView()
          if (dispatch) dispatch(tr)
          return true
        }

        // Only unwrap when selection stays within the same code node.
        const fromStart = $from.before(fromDepth)
        const fromEnd = $from.after(fromDepth)
        const toStart = $to.before(toDepth)
        const toEnd = $to.after(toDepth)
        if (fromStart !== toStart || fromEnd !== toEnd) {
          const tr = state.tr
          const codeNodes: Array<{ pos: number; node: any }> = []

          state.doc.nodesBetween(from, to, (node: any, pos: number) => {
            if (node.type === codeType) {
              codeNodes.push({ pos, node })
              return false
            }
            return true
          })

          if (!codeNodes.length) return false

          for (let i = codeNodes.length - 1; i >= 0; i--) {
            const { pos, node } = codeNodes[i]
            tr.replaceWith(pos, pos + node.nodeSize, node.content)
          }

          const mappedFrom = tr.mapping.map(from, -1)
          const mappedTo = tr.mapping.map(to, 1)
          tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
          tr.setStoredMarks([])
          tr.scrollIntoView()
          if (dispatch) dispatch(tr)
          return true
        }

        const codeNode = $from.node(fromDepth)
        const tr = state.tr

        // Preserve selection precisely within the code content.
        const contentStart = fromStart + 1
        const max = codeNode.content.size

        let innerFrom = Math.max(0, Math.min(max, selection.from - contentStart))
        let innerTo = Math.max(0, Math.min(max, selection.to - contentStart))

        // Workaround: if selection covers most of the content (off by 1 at start or end),
        // extend to include the full content. This compensates for edge cases where
        // selection gets slightly shifted during setCode due to paragraph clamping.
        if (innerFrom === 1 && innerTo === max) {
          innerFrom = 0
        }
        if (innerFrom === 0 && innerTo === max - 1) {
          innerTo = max
        }

        // If only part of the Codefeld is selected, unwrap just that segment.
        // Result: code(before) + plain(middle) + code(after)
        // Note: Use parentheses to ensure correct precedence
        const isPartialSelection = !selection.empty && (innerFrom > 0 || innerTo < max)

        if (isPartialSelection) {
          if (innerFrom < innerTo) {
            const beforeContent = codeNode.content.cut(0, innerFrom)
            const middleContent = codeNode.content.cut(innerFrom, innerTo)
            const afterContent = codeNode.content.cut(innerTo, max)

            const parts: PMNode[] = []
            if (beforeContent.size > 0) {
              parts.push(codeType.create({ ...codeNode.attrs }, beforeContent))
            }
            // middleContent inserted as plain inlines
            middleContent.forEach((n: PMNode) => parts.push(n))
            if (afterContent.size > 0) {
              parts.push(codeType.create({ ...codeNode.attrs }, afterContent))
            }

            tr.replaceWith(fromStart, fromEnd, Fragment.fromArray(parts))

            const middleStart = fromStart + (beforeContent.size > 0 ? parts[0].nodeSize : 0)
            const newFrom = Math.min(middleStart, tr.doc.content.size)
            const newTo = Math.min(middleStart + middleContent.size, tr.doc.content.size)

            tr.setSelection(TextSelection.create(tr.doc, newFrom, newTo))
            tr.setStoredMarks([])
            tr.scrollIntoView()
            if (dispatch) dispatch(tr)
            return true
          }
        }

        tr.replaceWith(fromStart, fromEnd, codeNode.content)

        const newFrom = Math.min(fromStart + innerFrom, tr.doc.content.size)
        const newTo = Math.min(fromStart + innerTo, tr.doc.content.size)
        tr.setSelection(TextSelection.create(tr.doc, newFrom, newTo))
        tr.setStoredMarks([])
        tr.scrollIntoView()
        if (dispatch) dispatch(tr)
        return true
      },

      toggleCode: () => ({ commands }: any) => {
        if (this.editor.isActive('code')) {
          return commands.unsetCode()
        }
        return commands.setCode()
      },
    }
  },

  addKeyboardShortcuts() {
    return {
      'Mod-e': () => this.editor.commands.toggleCode(),

      // ArrowRight at end of code node → move cursor after the node
      ArrowRight: () => {
        const { state, view } = this.editor
        const { selection } = state
        if (!selection.empty) return false

        const $from = selection.$from
        if ($from.parent.type.name !== 'code') return false

        const codeNode = $from.parent
        const atEnd = $from.parentOffset === codeNode.content.size
        if (!atEnd) return false

        const afterPos = $from.after($from.depth)
        const nextNode = state.doc.resolve(afterPos).nodeAfter
        const gapChar = nextNode?.isText ? nextNode.text?.[0] : null
        const targetPos = gapChar === ' ' || gapChar === '\u2009' || gapChar === '\u200A'
          ? Math.min(state.doc.content.size, afterPos + 1)
          : afterPos

        view.dispatch(
          state.tr
            .setSelection(TextSelection.create(state.doc, targetPos))
            .setStoredMarks([])
            .scrollIntoView()
        )
        return true
      },

      // ArrowLeft at start of code node → move cursor before the node
      ArrowLeft: () => {
        const { state, view } = this.editor
        const { selection } = state
        if (!selection.empty) return false

        const $from = selection.$from
        if ($from.parent.type.name !== 'code') return false

        const atStart = $from.parentOffset === 0
        if (!atStart) {
          const previousPos = Math.max(1, selection.from - 1)
          view.dispatch(
            state.tr
              .setSelection(TextSelection.create(state.doc, previousPos))
              .setStoredMarks([])
              .scrollIntoView()
          )
          return true
        }

        const beforePos = $from.before($from.depth)
        view.dispatch(
          state.tr
            .setSelection(TextSelection.create(state.doc, beforePos))
            .setStoredMarks([])
            .scrollIntoView()
        )
        return true
      },
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('codeClipboard'),
        props: {
          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false

            // Enter at the end of a Codefeld should create a new paragraph immediately.
            // Without this, ProseMirror can't split the block because the selection's parent is `code` (inline node).
            if (e.key === 'Enter') {
              const { state } = view
              const { selection } = state
              if (!selection.empty) return false

              const $from = selection.$from
              if ($from.parent.type.name !== 'code') return false

              const codeNode = $from.parent
              const atEnd = $from.parentOffset === codeNode.content.size
              if (!atEnd) return false

              const depth = $from.depth
              const afterCodePos = $from.after(depth)

              // Move the selection out of the inline node and split the surrounding paragraph.
              let tr = state.tr.setSelection(TextSelection.create(state.doc, afterCodePos))

              try {
                tr = tr.split(afterCodePos)
              } catch {
                // If split fails for any reason, still exit code so subsequent Enter works.
              }

              tr = tr.setStoredMarks([]).scrollIntoView()
              view.dispatch(tr)
              e.preventDefault()
              return true
            }

            if (e.key.length !== 1) return false

            const { state } = view
            const { selection } = state
            if (!selection.empty) return false

            const $from = selection.$from

            // If the caret is immediately before/after a Codefeld node, ProseMirror can
            // sometimes route the first typed character into the Codefeld. Intercept and
            // force insertion outside.
            {
              const codeType = state.schema.nodes.code
              if (codeType && $from.parent.type.name !== 'code') {
                const atStartOfParent = $from.parentOffset === 0
                const atEndOfParent = $from.parentOffset === $from.parent.content.size
                const nodeBefore = $from.nodeBefore
                const nodeAfter = $from.nodeAfter

                const adjacentCodeAfter = atStartOfParent && nodeAfter?.type === codeType
                const adjacentCodeBefore = atEndOfParent && nodeBefore?.type === codeType

                if (adjacentCodeAfter || adjacentCodeBefore) {
                  const insertPos = selection.from
                  let tr = state.tr.insertText(e.key, insertPos, insertPos)
                  tr = tr
                    .setSelection(TextSelection.create(tr.doc, insertPos + e.key.length))
                    .setStoredMarks([])
                    .scrollIntoView()
                  view.dispatch(tr)
                  e.preventDefault()
                  return true
                }
              }
            }

            if ($from.parent.type.name !== 'code') return false

            // Typing inside a code node at any position should stay inside.
            // Use ArrowRight/ArrowLeft to exit the code node at boundaries.
            return false
          },

          handleTextInput: (view, _from, _to, text) => {
            const { state } = view
            const { selection } = state
            if (!selection.empty) return false

            const $from = selection.$from

            // Same as handleKeyDown: keep first character outside adjacent Codefeld.
            {
              const codeType = state.schema.nodes.code
              if (codeType && $from.parent.type.name !== 'code') {
                const atStartOfParent = $from.parentOffset === 0
                const atEndOfParent = $from.parentOffset === $from.parent.content.size
                const nodeBefore = $from.nodeBefore
                const nodeAfter = $from.nodeAfter

                const adjacentCodeAfter = atStartOfParent && nodeAfter?.type === codeType
                const adjacentCodeBefore = atEndOfParent && nodeBefore?.type === codeType

                if (adjacentCodeAfter || adjacentCodeBefore) {
                  const insertPos = selection.from
                  let tr = state.tr.insertText(text, insertPos, insertPos)
                  tr = tr
                    .setSelection(TextSelection.create(tr.doc, insertPos + text.length))
                    .setStoredMarks([])
                    .scrollIntoView()
                  view.dispatch(tr)
                  return true
                }
              }
            }

            // Only when the caret is inside a code node.
            if ($from.parent.type.name !== 'code') return false

            // Typing inside a code node at any position should stay inside.
            // Use ArrowRight/ArrowLeft to exit the code node at boundaries.
            return false
          },
        },
        // Cleanup: remove ZWSP placeholders and restore trailing exit gap after terminal Codefelder.
        appendTransaction: (transactions: readonly Transaction[], _oldState: EditorState, newState: EditorState) => {
          if (!transactions.some((tx) => tx.docChanged)) return null

          const zwsp = '\u200B'

          // Collect deletions for ZWSP only.
          const zwspDeletions: Array<{ from: number; to: number }> = []
          const trailingGapInsertions: number[] = []

          newState.doc.descendants((node: any, pos: number) => {
            if (node.isTextblock && node.childCount > 0) {
              const lastChild = node.lastChild
              if (lastChild?.type?.name === 'code') {
                trailingGapInsertions.push(pos + 1 + node.content.size)
              }
            }

            // Check for ZWSP in text nodes
            if (node.isText && node.text) {
              let idx = node.text.indexOf(zwsp)
              while (idx >= 0) {
                const from = pos + idx
                zwspDeletions.push({ from, to: from + 1 })
                idx = node.text.indexOf(zwsp, idx + 1)
              }
            }
          })

          if (!zwspDeletions.length && !trailingGapInsertions.length) return null

          let tr = newState.tr

          for (let i = trailingGapInsertions.length - 1; i >= 0; i--) {
            const insertPos = tr.mapping.map(trailingGapInsertions[i])
            tr = tr.insertText(TRAILING_CODE_GAP, insertPos)
          }

          // Then delete ZWSP characters (positions already mapped by previous deletions)
          for (let i = zwspDeletions.length - 1; i >= 0; i--) {
            const mappedFrom = tr.mapping.map(zwspDeletions[i].from)
            const mappedTo = tr.mapping.map(zwspDeletions[i].to)
            tr = tr.delete(mappedFrom, mappedTo)
          }

          return tr
        },
      }),
    ]
  },
})
