import { Mark, mergeAttributes } from '@tiptap/core'
import { DOMSerializer } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'

export type TextEffectId = '' | 'pulse' | 'rainbow' | 'shake'

export interface TextAppearanceAttrs {
  color?: string
  bg?: string
  effect?: TextEffectId
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    textAppearance: {
      setTextColor: (color: string) => ReturnType
      unsetTextColor: () => ReturnType
      setTextBackground: (bg: string) => ReturnType
      unsetTextBackground: () => ReturnType
      setTextEffect: (effect: TextEffectId) => ReturnType
      unsetTextEffect: () => ReturnType
      clearTextAppearance: () => ReturnType
    }
  }
}

export const TextAppearance = Mark.create({
  name: 'textAppearance',

  // High priority ensures this mark wraps around other marks (bold, italic, etc.)
  // This prevents inline-block line-break issues with scale effect
  priority: 1000,

  // Allow spanning across other marks without splitting
  spanning: true,

  // Include new text typed at mark boundaries
  inclusive: true,

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-ta-color') || element.style.color || null,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.color) return {}
          return { 'data-ta-color': attributes.color }
        },
      },
      bg: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-ta-bg') || element.style.backgroundColor || null,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.bg) return {}
          return { 'data-ta-bg': attributes.bg }
        },
      },
      effect: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-ta-effect') || null,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.effect) return {}
          return { 'data-ta-effect': attributes.effect }
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-ta-color]',
        getAttrs: (el: HTMLElement) => ({
          color: el.getAttribute('data-ta-color') || el.style.color || null,
          bg: el.getAttribute('data-ta-bg') || el.style.backgroundColor || null,
          effect: el.getAttribute('data-ta-effect') || null,
        }),
      },
      {
        tag: 'span[data-ta-bg]',
        getAttrs: (el: HTMLElement) => ({
          color: el.getAttribute('data-ta-color') || el.style.color || null,
          bg: el.getAttribute('data-ta-bg') || el.style.backgroundColor || null,
          effect: el.getAttribute('data-ta-effect') || null,
        }),
      },
      {
        tag: 'span[data-ta-effect]',
        getAttrs: (el: HTMLElement) => ({
          color: el.getAttribute('data-ta-color') || el.style.color || null,
          bg: el.getAttribute('data-ta-bg') || el.style.backgroundColor || null,
          effect: el.getAttribute('data-ta-effect') || null,
        }),
      },
      // Fallback: parse spans with inline background-color style
      {
        tag: 'span[style]',
        getAttrs: (el: HTMLElement) => {
          const bg = el.style.backgroundColor
          const color = el.style.color

          // Skip if no relevant styles
          if ((!bg || bg === 'transparent') && !color) return false

          // Skip if already handled by data attributes
          if (el.hasAttribute('data-ta-bg') || el.hasAttribute('data-ta-color')) return false

          return {
            color: color || null,
            bg: (bg && bg !== 'transparent') ? bg : null,
            effect: null,
          }
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    const color = HTMLAttributes['data-ta-color']
    const bg = HTMLAttributes['data-ta-bg']
    const effect = HTMLAttributes['data-ta-effect']

    const styleParts: string[] = []
    if (color) styleParts.push(`color: ${color}`)
    // For rainbow effect with bg, use CSS custom property so ::before pseudo-element can access it
    if (bg && effect === 'rainbow') {
      styleParts.push(`--ta-bg-color: ${bg}`)
    } else if (bg) {
      // Set both the CSS variable (for code spans to inherit) and background-color
      // Height reduction and border-radius handled via CSS in globals.css
      styleParts.push(`--ta-bg: ${bg}; background-color: ${bg}`)
    }

    const style = styleParts.length > 0 ? styleParts.join('; ') + ';' : undefined

    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        ...(style ? { style } : {}),
      }),
      0,
    ]
  },

  addCommands() {
    const markName = this.name

    const withMark = (attrs: Partial<TextAppearanceAttrs>) =>
      ({ state, commands }: any) => {
        const { selection } = state
        const { from, to, empty } = selection

        // For cursor (no selection), use storedMarks or marks at cursor
        if (empty) {
          const existing = state.storedMarks || selection.$from.marks()
          const mark = existing.find((m: any) => m.type.name === markName)
          const existingAttrs = mark ? mark.attrs : {}
          const mergedAttrs = { ...existingAttrs, ...attrs }
          return commands.setMark(markName, mergedAttrs)
        }

        // For range selection, find existing textAppearance mark in the selection
        let existingAttrs: Record<string, any> = {}
        state.doc.nodesBetween(from, to, (node: any) => {
          // Only text nodes have marks
          if (node.isText && node.marks) {
            const mark = node.marks.find((m: any) => m.type.name === markName)
            if (mark) {
              // Merge all existing attrs from marks in selection
              existingAttrs = { ...existingAttrs, ...mark.attrs }
            }
          }
        })

        const mergedAttrs = { ...existingAttrs, ...attrs }
        return commands.setMark(markName, mergedAttrs)
      }

    const withoutAttr = (attr: keyof TextAppearanceAttrs) =>
      ({ state, commands }: any) => {
        const { selection } = state
        const { from, to, empty } = selection

        // For cursor (no selection), use storedMarks or marks at cursor
        if (empty) {
          const existing = state.storedMarks || selection.$from.marks()
          const mark = existing.find((m: any) => m.type.name === markName)

          if (!mark) return commands.unsetMark(markName)

          const nextAttrs = { ...mark.attrs, [attr]: null } as Record<string, any>

          const hasAny = Boolean(nextAttrs.color || nextAttrs.bg || nextAttrs.effect)
          if (!hasAny) return commands.unsetMark(markName)

          return commands.setMark(markName, nextAttrs)
        }

        // For range selection, find existing textAppearance mark in the selection
        let existingAttrs: Record<string, any> = {}
        state.doc.nodesBetween(from, to, (node: any) => {
          // Only text nodes have marks
          if (node.isText && node.marks) {
            const mark = node.marks.find((m: any) => m.type.name === markName)
            if (mark) {
              existingAttrs = { ...existingAttrs, ...mark.attrs }
            }
          }
        })

        // If no existing mark found, just unset
        if (Object.keys(existingAttrs).length === 0) {
          return commands.unsetMark(markName)
        }

        // Explicitly set the attribute to null (not delete) so TipTap removes it
        const nextAttrs = { ...existingAttrs, [attr]: null }

        const hasAny = Boolean(nextAttrs.color || nextAttrs.bg || nextAttrs.effect)
        if (!hasAny) return commands.unsetMark(markName)

        return commands.setMark(markName, nextAttrs)
      }

    return {
      setTextColor: (color: string) => withMark({ color }),
      unsetTextColor: () => withoutAttr('color'),
      setTextBackground: (bg: string) => withMark({ bg }),
      unsetTextBackground: () => withoutAttr('bg'),
      setTextEffect: (effect: TextEffectId) => withMark({ effect }),
      unsetTextEffect: () => withoutAttr('effect'),
      clearTextAppearance:
        () =>
        ({ chain }: any) =>
          chain().unsetMark(markName).run(),
    }
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('textAppearanceClipboard'),
        props: {
          clipboardSerializer: DOMSerializer.fromSchema(this.editor.schema),
        },
      }),
    ]
  },
})
