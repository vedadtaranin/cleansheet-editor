import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { CopyBoxNodeView } from './CopyBoxNode'

export const TrennstrichNode = TiptapNode.create({
  name: 'trennstrich',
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
        default: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)',
      },
      bgPresetId: {
        default: 'default',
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
        default: '#7E8387',
        parseHTML: (element) => element.getAttribute('data-trennstrich-border-color') || '#7E8387',
        renderHTML: (attributes) => ({ 'data-trennstrich-border-color': attributes.borderColor || '#7E8387' }),
      },
      lineWeight: {
        default: 'thin',
        parseHTML: (element) => element.getAttribute('data-trennstrich-line-weight') || 'thin',
        renderHTML: (attributes) => ({ 'data-trennstrich-line-weight': attributes.lineWeight || 'thin' }),
      },
      lineStyle: {
        default: 'solid',
        parseHTML: (element) => element.getAttribute('data-trennstrich-line-style') || 'solid',
        renderHTML: (attributes) => ({ 'data-trennstrich-line-style': attributes.lineStyle || 'solid' }),
      },
      hinweisIcon: {
        default: '💡',
        parseHTML: (element) => element.getAttribute('data-trennstrich-icon') || '💡',
        renderHTML: (attributes) => ({ 'data-trennstrich-icon': attributes.hinweisIcon || '💡' }),
      },
      hinweisIconPinnedTop: {
        default: false,
        parseHTML: (element) => element.getAttribute('data-trennstrich-icon-pinned') === 'true',
        renderHTML: (attributes) => (attributes.hinweisIconPinnedTop ? { 'data-trennstrich-icon-pinned': 'true' } : {}),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-trennstrich]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-trennstrich': 'true' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CopyBoxNodeView)
  },
})
