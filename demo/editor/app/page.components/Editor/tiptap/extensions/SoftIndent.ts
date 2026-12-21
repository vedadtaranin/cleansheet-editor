import { Extension } from '@tiptap/core'

const INDENT_PX = 28
const MAX_TEXT_INDENT = 8

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    softIndent: {
      indentText: () => ReturnType
      outdentText: () => ReturnType
    }
  }
}

function clampIndent(n: number): number {
  if (!Number.isFinite(n)) return 0
  if (n <= 0) return 0
  if (n >= MAX_TEXT_INDENT) return MAX_TEXT_INDENT
  return n
}

type ParagraphAttrs = Record<string, any>

export const SoftIndent = Extension.create({
  name: 'softIndent',
  priority: 1000,

  addCommands() {
    const updateIndent = (delta: number) =>
      ({ state, dispatch }: any) => {
        const { selection } = state
        const tr = state.tr

        let changed = false

        const applyToParagraphAt = (pos: number, node: any) => {
          if (!node || node.type?.name !== 'paragraph') return
          const kind = (node.attrs?.kind ?? 'text') as string
          if (kind !== 'text') return

          const current = clampIndent(Number(node.attrs?.indent ?? 0))
          const next = clampIndent(current + delta)
          if (next === current) return

          const nextAttrs: ParagraphAttrs = { ...node.attrs, indent: next }
          tr.setNodeMarkup(pos, undefined, nextAttrs)
          changed = true
        }

        if (selection.empty) {
          const { $from } = selection
          const node = $from.parent
          applyToParagraphAt($from.before($from.depth), node)
        } else {
          const from = selection.from
          const to = selection.to
          state.doc.nodesBetween(from, to, (node: any, pos: number) => {
            if (node.type?.name !== 'paragraph') return
            applyToParagraphAt(pos, node)
          })
        }

        if (!changed) return false
        if (dispatch) dispatch(tr)
        return true
      }

    return {
      indentText: () => updateIndent(+1),
      outdentText: () => updateIndent(-1),
    }
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => {
        const { state } = this.editor
        const { $from } = state.selection
        const node = $from.parent
        if (node.type?.name !== 'paragraph') return false
        const kind = (node.attrs?.kind ?? 'text') as string
        if (kind !== 'text') return false

        return this.editor.commands.indentText() || true
      },
      'Shift-Tab': () => {
        const { state } = this.editor
        const { $from } = state.selection
        const node = $from.parent
        if (node.type?.name !== 'paragraph') return false
        const kind = (node.attrs?.kind ?? 'text') as string
        if (kind !== 'text') return false

        // Always consume Shift-Tab in text blocks so focus doesn't jump.
        return this.editor.commands.outdentText() || true
      },
      Enter: () => {
        const { state } = this.editor
        const { selection } = state
        if (!selection.empty) return false

        const { $from } = selection
        const node = $from.parent
        if (node.type?.name !== 'paragraph') return false
        const kind = (node.attrs?.kind ?? 'text') as string
        if (kind !== 'text') return false

        const current = clampIndent(Number(node.attrs?.indent ?? 0))
        if (current <= 0) return false

        // Split as usual and keep the current indent on the next paragraph.
        const didSplit = this.editor.commands.splitBlock()
        if (!didSplit) return false

        const nextState = this.editor.state
        const nextSelection = nextState.selection
        if (!nextSelection.empty) return true

        const { $from: $after } = nextSelection
        const afterNode = $after.parent
        if (afterNode.type?.name !== 'paragraph') return true
        const afterKind = (afterNode.attrs?.kind ?? 'text') as string
        if (afterKind !== 'text') return true

        const afterIndent = clampIndent(Number(afterNode.attrs?.indent ?? 0))
        if (afterIndent === current) return true

        const pos = $after.before($after.depth)
        return this.editor.commands.command(({ tr, dispatch }) => {
          tr.setNodeMarkup(pos, undefined, { ...afterNode.attrs, indent: current })
          if (dispatch) dispatch(tr)
          return true
        })
      },
      Backspace: () => {
        const { state } = this.editor
        const { selection } = state
        if (!selection.empty) return false

        const { $from } = selection
        const node = $from.parent
        if (node.type?.name !== 'paragraph') return false
        const kind = (node.attrs?.kind ?? 'text') as string
        if (kind !== 'text') return false

        // Best-practice: if you're at the start of an indented line, Backspace outdents.
        if ($from.parentOffset !== 0) return false
        const current = clampIndent(Number(node.attrs?.indent ?? 0))
        if (current <= 0) return false

        return this.editor.commands.outdentText() || true
      },
    }
  },
})
