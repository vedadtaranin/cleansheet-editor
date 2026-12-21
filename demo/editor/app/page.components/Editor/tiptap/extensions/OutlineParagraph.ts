import Paragraph from '@tiptap/extension-paragraph'

export type OutlineKind = 'text' | 'outline' | 'bullet' | 'todo' | 'quote'
export const MAX_OUTLINE_LEVEL = 11
export type OutlineLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11

export const OutlineParagraph = Paragraph.extend({
  addAttributes() {
    return {
      blockId: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.blockId || '',
        renderHTML: attributes => {
          const blockId = (attributes as any).blockId as string
          if (!blockId) return {}
          return { 'data-block-id': blockId }
        },
      },
      kind: {
        default: 'text' as OutlineKind,
        parseHTML: element => (element as HTMLElement).dataset.kind || 'text',
        renderHTML: attributes => ({
          'data-kind': attributes.kind,
        }),
      },
      level: {
        default: 0 as OutlineLevel,
        parseHTML: element => {
          const raw = (element as HTMLElement).dataset.level
          const n = raw ? parseInt(raw, 10) : 0
          return (Number.isFinite(n) ? Math.max(0, Math.min(MAX_OUTLINE_LEVEL, n)) : 0) as OutlineLevel
        },
        renderHTML: attributes => ({
          'data-level': String(attributes.level ?? 0),
        }),
      },
      marker: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.marker || '',
        renderHTML: attributes => {
          const marker = (attributes as any).marker as string
          if (!marker) return {}
          return { 'data-marker': marker }
        },
      },
      listId: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.listId || '',
        renderHTML: attributes => {
          const listId = (attributes as any).listId as string
          if (!listId) return {}
          return { 'data-list-id': listId }
        },
      },
      continued: {
        default: false,
        parseHTML: element => (element as HTMLElement).dataset.continued === 'true',
        renderHTML: attributes => {
          const continued = Boolean((attributes as any).continued)
          if (!continued) return {}
          return { 'data-continued': 'true' }
        },
      },
      checked: {
        default: false,
        parseHTML: element => (element as HTMLElement).dataset.checked === 'true',
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const checked = Boolean((attributes as any).checked)
          if (kind !== 'todo') return {}
          if (!checked) return {}
          return { 'data-checked': 'true' }
        },
      },
      indent: {
        default: 0,
        parseHTML: element => {
          const raw = (element as HTMLElement).dataset.indent
          const n = raw ? parseInt(raw, 10) : 0
          return Number.isFinite(n) ? Math.max(0, Math.min(8, n)) : 0
        },
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const indent = Number((attributes as any).indent ?? 0)
          if (kind !== 'text') return {}
          if (!Number.isFinite(indent) || indent <= 0) return {}
          return { 'data-indent': String(Math.max(0, Math.min(8, indent))) }
        },
      },
      textAlign: {
        default: 'left',
        parseHTML: element => element.style.textAlign || 'left',
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const indent = Number((attributes as any).indent ?? 0)
          const indentClamped = Number.isFinite(indent) ? Math.max(0, Math.min(8, indent)) : 0
          const quoteColor = (attributes as any).quoteColor as string
          const quoteBg = (attributes as any).quoteBg as string

          const styles: string[] = []
          if (attributes.textAlign !== 'left') styles.push(`text-align: ${attributes.textAlign}`)
          if (kind === 'text' && indentClamped > 0) styles.push(`margin-left: ${indentClamped * 28}px`)
          if (kind === 'quote' && quoteColor) styles.push(`color: ${quoteColor}`)
          if (kind === 'quote' && quoteBg) styles.push(`background-color: ${quoteBg}`)

          if (styles.length === 0) return {}
          return { style: styles.join('; ') }
        },
      },
      quoteColor: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.quoteColor || '',
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const color = (attributes as any).quoteColor as string
          if (kind !== 'quote' || !color) return {}
          return { 'data-quote-color': color }
        },
      },
      quoteBg: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.quoteBg || '',
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const bg = (attributes as any).quoteBg as string
          if (kind !== 'quote' || !bg) return {}
          return { 'data-quote-bg': bg }
        },
      },
      quoteEffect: {
        default: '',
        parseHTML: element => (element as HTMLElement).dataset.quoteEffect || '',
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const effect = (attributes as any).quoteEffect as string
          if (kind !== 'quote' || !effect) return {}
          return { 'data-quote-effect': effect }
        },
      },
      quoteItalic: {
        default: true,
        parseHTML: element => {
          const dataset = (element as HTMLElement).dataset.quoteItalic
          if (dataset === 'false') return false
          return true
        },
        renderHTML: attributes => {
          const kind = (attributes as any).kind as OutlineKind
          const italic = (attributes as any).quoteItalic !== false
          if (kind !== 'quote') return {}
          if (italic) return {}
          return { 'data-quote-italic': 'false' }
        },
      },
    }
  },
})

export function clampLevel(level: number): OutlineLevel {
  if (level <= 0) return 0
  if (level >= MAX_OUTLINE_LEVEL) return MAX_OUTLINE_LEVEL as OutlineLevel
  return level as OutlineLevel
}
