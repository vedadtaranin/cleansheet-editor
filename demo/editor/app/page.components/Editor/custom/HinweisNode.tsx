import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { CopyBoxNodeView } from './CopyBoxNode'

export const HinweisNode = TiptapNode.create({
  name: 'hinweis',
  group: 'block',
  content: 'block*',
  draggable: true,

  addAttributes() {
    return {
      text: {
        default: '',
      },
      commentId: {
        default: null,
        renderHTML: (attributes) => (attributes.commentId ? { 'data-comment-anchor-id': attributes.commentId } : {}),
      },
      bgColor: {
        default: '#FFFAE6',
      },
      bgPresetId: {
        default: '',
      },
      bgImage: {
        default: null,
      },
      bgPositionX: {
        default: 50,
      },
      bgPositionY: {
        default: 50,
      },
      bgZoom: {
        default: 100,
      },
      borderColor: {
        default: '#ff9500',
        parseHTML: (element) => element.getAttribute('data-hinweis-border-color') || '#ff9500',
        renderHTML: (attributes) => ({ 'data-hinweis-border-color': attributes.borderColor || '#ff9500' }),
      },
      hinweisIcon: {
        default: '💡',
        parseHTML: (element) => element.getAttribute('data-hinweis-icon') || '💡',
        renderHTML: (attributes) => ({ 'data-hinweis-icon': attributes.hinweisIcon || '💡' }),
      },
      hinweisIconPinnedTop: {
        default: false,
        parseHTML: (element) => element.getAttribute('data-hinweis-icon-pinned') === 'true',
        renderHTML: (attributes) => (attributes.hinweisIconPinnedTop ? { 'data-hinweis-icon-pinned': 'true' } : {}),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-hinweis]' }, { tag: 'div[data-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-hinweis': 'true' }), 0]
  },

  addCommands() {
    return {
      insertHinweis:
        (attrs?: { text?: string; hinweisIcon?: string }) =>
        ({ chain }) => {
          const text = attrs?.text?.trim() ?? ''
          return chain()
            .insertContent({
              type: this.name,
              attrs: {
                text: '',
                bgColor: '#FFFAE6',
                bgPresetId: '',
                borderColor: '#ff9500',
                hinweisIcon: attrs?.hinweisIcon ?? '💡',
                hinweisIconPinnedTop: text.length > 0,
              },
              content: text ? [{ type: 'paragraph', content: [{ type: 'text', text }] }] : [{ type: 'paragraph' }],
            })
            .run()
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(CopyBoxNodeView)
  },
})

declare module '@tiptap/core' {interface Commands<ReturnType> { hinweis: { insertHinweis: () => ReturnType } }}
