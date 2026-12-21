import { useEditor, EditorContent, Editor } from '@tiptap/react'
import { Extension, Node } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import { forwardRef, useImperativeHandle, useCallback, useMemo, useEffect, useState, useRef } from 'react'
import { OutlineParagraph, OutlineBehavior, TextAppearance, SoftIndent } from './extensions'
import { HeadingFolding } from '../custom/HeadingFolding'
import { CodeInline } from '../custom/CodeInline'
import { CopyBoxNode } from '../custom/CopyBoxNode'
import { HinweisNode } from '../custom/HinweisNode'
import { TrennstrichNode } from '../custom/TrennstrichNode'
import { FormulaBoxNode } from '../custom/FormelboxNode'
import { FormelFeldNode } from '../custom/FormelFeldNode'
import { CodeBoxNode } from '../custom/CodeBoxNode'
import { TableOfContentsNode } from '../custom/TableOfContentsNode'
import { CountdownNode } from '../custom/CountdownNode'
import {widgetExtensions} from '../../../../../Widgets'
import {SheetTable} from './SheetTable'
import { CopyHighlightMark, CopyHighlightOverlay } from '../custom/CopyHighlight'
import { CommentAnchorMark } from '../custom/CommentAnchorMark'
import SubpageNode from '../custom/SubpageNode'
import LinkHoverEditor from '../custom/LinkHoverEditor'
import SubpageHoverEditor from '../custom/SubpageHoverEditor'
import { Plugin, PluginKey, TextSelection, NodeSelection, Selection, AllSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { DOMSerializer, Slice, Fragment, DOMParser as PMDOMParser } from '@tiptap/pm/model'
import { inputRules, InputRule } from '@tiptap/pm/inputrules'
import { createPortal } from 'react-dom'

export interface EditorHandle {
  startNumberedList: () => void
  startBulletList: () => void
  focus: () => void
  getHTML: () => string
  isActive: (name: string, attributes?: Record<string, unknown>) => boolean
}

declare global {
  interface Window {
    __csHeadingDebugNoTransition?: boolean
    __csHeadingDebugShowHitboxes?: boolean
    __csHeadingConvertedAt?: number
  }
}

const headingFlowLog = (event: string, payload?: Record<string, unknown>) => {
  void event
  void payload
}

const widgetBackspaceDebugLog = (event: string, payload?: Record<string, unknown>) => {
  void event
  void payload
}

// Define extensions at module level to prevent duplicate registration in React Strict Mode
// Uses ProseMirror plugin (handleKeyDown) instead of TipTap addKeyboardShortcuts to avoid
// the dry-run command mechanism that silently fails for the last character in headings.
const HeadingBackspaceToParagraph = Extension.create({
  name: 'headingBackspaceToParagraph',
  priority: 1000,

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('heading-backspace-to-paragraph'),
        props: {
          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false
            if (e.key !== 'Backspace') return false

            const { state } = view
            const { selection, schema } = state
            if (!selection.empty) return false
            if (!(selection instanceof TextSelection)) return false

            const paragraphType = schema.nodes.paragraph
            if (!paragraphType) return false

            const $from = selection.$from
            const parent = $from.parent
            if (parent.type.name !== 'heading') return false

            const normalizedText = String(parent.textContent ?? '').replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, '').trim()
            headingFlowLog('backspace:heading:check', {
              parentType: parent.type.name,
              normalizedText,
              parentOffset: $from.parentOffset,
              from: selection.from,
            })

            // Case 1: heading has visible text → delete one character
            if (normalizedText !== '') {
              if ($from.parentOffset <= 0) return false

              const tr = state.tr
              const deleteFrom = selection.from - 1
              const deleteTo = selection.from

              tr.delete(deleteFrom, deleteTo)
              tr.setSelection(TextSelection.create(tr.doc, deleteFrom))

              // After deleting, check if heading is now empty → strip comment anchors + stored marks
              const $newFrom = tr.doc.resolve(deleteFrom)
              const newParent = $newFrom.parent
              const newNorm = String(newParent.textContent ?? '').replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, '').trim()
              if (newNorm === '') {
                const commentAnchorType = schema.marks.commentAnchor
                if (commentAnchorType) {
                  // Collect comment IDs before removing marks
                  const orphanedCommentIds: string[] = []
                  const blockStart = $newFrom.start($newFrom.depth)
                  const blockEnd = $newFrom.end($newFrom.depth)
                  state.doc.nodesBetween(deleteFrom > 0 ? deleteFrom - 1 : 0, deleteTo + 1, (node: any) => {
                    if (!node?.isText || !node.marks?.length) return
                    for (const m of node.marks) {
                      if (m.type === commentAnchorType && m.attrs?.id) {
                        orphanedCommentIds.push(String(m.attrs.id))
                      }
                    }
                  })
                  tr.removeMark(blockStart, blockEnd, commentAnchorType)

                  // Dispatch delete events after transaction so the comment box is removed
                  if (orphanedCommentIds.length > 0) {
                    setTimeout(() => {
                      for (const id of orphanedCommentIds) {
                        window.dispatchEvent(new CustomEvent('cs:comment-widget-delete', { detail: { id } }))
                      }
                    }, 0)
                  }
                }
                tr.setStoredMarks([])
              }

              view.dispatch(tr)

              headingFlowLog('backspace:heading:deleted-char', {
                deleteFrom,
                deleteTo,
                newFrom: deleteFrom,
                nowEmpty: newNorm === '',
              })

              e.preventDefault()
              return true
            }

            // Case 2: heading is empty, cursor at start → convert to paragraph
            if ($from.parentOffset !== 0) return false

            const tr = state.tr
            const blockPos = $from.before($from.depth)

            tr.setNodeMarkup(blockPos, paragraphType, { kind: 'text' } as any)
            const mappedFrom = tr.mapping.map(selection.from)
            tr.setSelection(TextSelection.create(tr.doc, mappedFrom))
            ;(window as any).__csHeadingConvertedAt = Date.now()

            headingFlowLog('backspace:heading:converted-to-paragraph', {
              blockPos,
              mappedFrom: tr.selection.from,
            })

            view.dispatch(tr)
            e.preventDefault()
            return true
          },
        },
      }),
    ]
  },
})

const SuppressImmediateBackspaceAfterHeadingConvert = Extension.create({
  name: 'suppressImmediateBackspaceAfterHeadingConvert',
  priority: 1001,

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('suppress-immediate-backspace-after-heading-convert'),
        props: {
          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false
            if (e.key !== 'Backspace') return false

            const convertedAt = Number((window as Window).__csHeadingConvertedAt ?? 0)
            if (!convertedAt) return false
            if (Date.now() - convertedAt > 180) return false

            const { selection } = view.state
            if (!selection.empty) return false
            if (!(selection instanceof TextSelection)) return false

            const { $from } = selection
            const parent = $from.parent
            if (parent.type.name !== 'paragraph') return false
            const kind = (parent.attrs as { kind?: string })?.kind
            if (kind && kind !== 'text') return false
            if (parent.content.size !== 0) return false
            if ($from.parentOffset !== 0) return false

            ;(window as Window).__csHeadingConvertedAt = 0
            headingFlowLog('backspace:paragraph:suppressed-after-convert', {
              from: selection.from,
            })
            e.preventDefault()
            return true
          },
        },
      }),
    ]
  },
})

// Quote: when empty, Backspace removes the quote formatting and places cursor at start
const QuoteBackspaceToParagraph = Extension.create({
  name: 'quoteBackspaceToParagraph',

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { state } = this.editor
        const { selection } = state
        if (!selection.empty) return false

        const $from = selection.$from
        const parent = $from.parent

        // Check if we're in a quote paragraph (kind='quote')
        if (parent.type.name !== 'paragraph') return false
        const kind = (parent.attrs as { kind?: string })?.kind
        if (kind !== 'quote') return false

        // Only trigger when text is empty and cursor is at start
        if ((parent.textContent ?? '').trim() !== '') return false
        if ($from.parentOffset !== 0) return false

        return this.editor.commands.command(({ tr, dispatch }) => {
          // Get the block position
          const blockPos = $from.before($from.depth)

          // Change kind to 'text' (remove quote formatting) but keep other attributes
          const newAttrs = { ...parent.attrs, kind: 'text' }
          tr.setNodeMarkup(blockPos, undefined, newAttrs)

          // Keep cursor in same position
          const newPos = tr.mapping.map(selection.from)
          tr.setSelection(TextSelection.create(tr.doc, newPos))

          if (dispatch) dispatch(tr)
          return true
        })
      },
    }
  },
})

// Widgets: first Backspace selects the widget when cursor is at start of following text.
const WidgetBackspaceSelect = Extension.create({
  name: 'widgetBackspaceSelect',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('widget-backspace-select'),
        props: {
          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false
            if (e.key !== 'Backspace') return false

            const { state } = view
            const { selection } = state
            if (!selection.empty) {
              widgetBackspaceDebugLog('widget-backspace:skip-non-empty-selection', {
                selectionType: selection.constructor?.name ?? 'UnknownSelection',
                from: selection.from,
                to: selection.to,
              })
              return false
            }
            if (!(selection instanceof TextSelection)) {
              widgetBackspaceDebugLog('widget-backspace:skip-non-text-selection', {
                selectionType: selection.constructor?.name ?? 'UnknownSelection',
                from: selection.from,
                to: selection.to,
              })
              return false
            }

            const { $from } = selection
            if ($from.parentOffset !== 0) {
              widgetBackspaceDebugLog('widget-backspace:skip-parent-offset', {
                parentOffset: $from.parentOffset,
                from: selection.from,
              })
              return false
            }

            const parent = $from.parent
            const parentText = String(parent.textContent ?? '')
            const normalizedParentText = parentText.replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, '').trim()

            const beforePos = $from.before($from.depth)
            const before = state.doc.resolve(beforePos).nodeBefore
            const after = state.doc.resolve(beforePos).nodeAfter
            if (!before) {
              widgetBackspaceDebugLog('widget-backspace:skip-no-before-node', {
                from: selection.from,
                beforePos,
                parentType: parent.type.name,
                parentSize: parent.content.size,
                normalizedParentText,
                afterType: after?.type?.name ?? null,
              })
              return false
            }

            const typeName = before.type.name
            if (!['formulaBox', 'tableOfContents', 'countdown', 'fileManager', 'codeBox', 'hinweis', 'trennstrich'].includes(typeName)) {
              widgetBackspaceDebugLog('widget-backspace:skip-before-not-widget', {
                beforeType: typeName,
                afterType: after?.type?.name ?? null,
                from: selection.from,
                beforePos,
                parentType: parent.type.name,
                parentSize: parent.content.size,
                normalizedParentText,
              })
              return false
            }

            const nodeStart = beforePos - before.nodeSize
            widgetBackspaceDebugLog('widget-backspace:select-widget', {
              beforeType: typeName,
              from: selection.from,
              beforePos,
              nodeStart,
              beforeNodeSize: before.nodeSize,
              parentType: parent.type.name,
              parentSize: parent.content.size,
              normalizedParentText,
              afterType: after?.type?.name ?? null,
            })
            const tr = state.tr.setSelection(NodeSelection.create(state.doc, nodeStart))
            view.dispatch(tr)
            e.preventDefault()
            widgetBackspaceDebugLog('widget-backspace:selected-widget-dispatched', {
              selectedType: typeName,
              nodeStart,
            })
            return true
          },
        },
      }),
    ]
  },
})

// Suppress node-selection highlight when deleting an empty paragraph between widgets
const SuppressWidgetSelectionOnGapDelete = Extension.create({
  name: 'suppressWidgetSelectionOnGapDelete',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('suppress-widget-selection-on-gap-delete'),
        props: {
          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false
            if (e.key !== 'Backspace' && e.key !== 'Delete') return false

            const { selection, doc } = view.state
            if (!selection.empty) return false
            if (!(selection instanceof TextSelection)) return false

            const { $from } = selection
            const parent = $from.parent
            if (!parent.isTextblock || parent.content.size !== 0) return false

            const beforePos = $from.before($from.depth)
            const beforeNode = doc.resolve(beforePos).nodeBefore
            const afterPos = beforePos + parent.nodeSize
            const afterNode = doc.resolve(afterPos).nodeAfter
            const isWidget = (node?: typeof beforeNode) => !!node && ['formulaBox', 'tableOfContents', 'countdown', 'fileManager', 'codeBox'].includes(node.type.name)
            if (!isWidget(beforeNode) && !isWidget(afterNode)) return false

            // Only suppress selection highlight for true "gap paragraph between widgets" cases.
            // If the empty paragraph is merely after a widget (default trailing paragraph),
            // we want first Backspace to show widget NodeSelection visually.
            const isTrueWidgetGap = isWidget(beforeNode) && isWidget(afterNode)
            if (!isTrueWidgetGap) {
              widgetBackspaceDebugLog('gap-delete:no-suppress-non-gap', {
                key: e.key,
                from: selection.from,
                parentType: parent.type.name,
                parentSize: parent.content.size,
                beforeType: beforeNode?.type?.name ?? null,
                afterType: afterNode?.type?.name ?? null,
              })
              return false
            }

            ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 200
            widgetBackspaceDebugLog('gap-delete:suppress-widget-selection', {
              key: e.key,
              from: selection.from,
              parentType: parent.type.name,
              parentSize: parent.content.size,
              beforeType: beforeNode?.type?.name ?? null,
              afterType: afterNode?.type?.name ?? null,
              suppressUntil: (window as any).__csSuppressWidgetSelectionUntil,
            })
            return false
          },
        },
      }),
    ]
  },
})

const ClearStoredMarksOnEnter = Extension.create({
  name: 'clearStoredMarksOnEnter',

  addStorage() {
    return {
      pending: false as boolean,
    }
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        // Let normal Enter behavior run (split paragraph, handle headings, etc.),
        // then clear stored marks so formatting toggles don't carry over.
        this.storage.pending = true
        return false
      },
      // Disable Ctrl+Enter soft break (creates line within paragraph instead of new paragraph)
      // This prevents accidental soft breaks when user presses Ctrl+Enter quickly
      'Mod-Enter': () => {
        // Convert to regular Enter (new paragraph)
        return this.editor.commands.splitBlock()
      },
    }
  },

  addProseMirrorPlugins() {
    const extension = this
    return [
      new Plugin({
        key: new PluginKey('cleansheet-clear-stored-marks-on-enter'),
        appendTransaction: (transactions, _oldState, newState) => {
          if (!extension.storage.pending) return null

          const relevant = transactions.some(tr => tr.docChanged || tr.selectionSet)
          if (!relevant) return null

          extension.storage.pending = false

          // Only matters for caret positions; selection formatting is handled by normal commands.
          if (!newState.selection.empty) return null

          const tr = newState.tr
          tr.setStoredMarks([])

          // Enter after centered/right-aligned text should start a new paragraph at default left alignment.
          try {
            const $from = newState.selection.$from
            let depth = $from.depth
            while (depth > 0) {
              const node = $from.node(depth)
              if (node.type.name === 'paragraph' || node.type.name === 'heading') {
                const currentAlign = (node.attrs as any)?.textAlign
                if (currentAlign === 'center' || currentAlign === 'right') {
                  const nodePos = $from.before(depth)
                  tr.setNodeMarkup(nodePos, undefined, {
                    ...(node.attrs ?? {}),
                    textAlign: 'left',
                  })
                }
                break
              }
              depth -= 1
            }
          } catch {
            // ignore
          }

          return tr
        },
      }),
    ]
  },
})

// Clear link mark from stored marks when the link text is completely deleted
const ClearLinkMarkOnEmpty = Extension.create({
  name: 'clearLinkMarkOnEmpty',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('cleansheet-clear-link-mark-on-empty'),
        appendTransaction: (transactions, oldState, newState) => {
          // Only process if document changed (text was deleted/added)
          const docChanged = transactions.some(tr => tr.docChanged)
          if (!docChanged) return null

          // Only matters for caret positions
          if (!newState.selection.empty) return null

          const pos = newState.selection.from
          const linkType = newState.schema.marks.link
          if (!linkType) return null

          // Check if there's link text around the cursor
          const hasLinkBefore = pos > 0 && newState.doc.rangeHasMark(pos - 1, pos, linkType)
          const hasLinkAfter = pos < newState.doc.content.size && newState.doc.rangeHasMark(pos, pos + 1, linkType)

          // If cursor is not adjacent to any link text, but we have link in stored marks, remove it
          if (!hasLinkBefore && !hasLinkAfter) {
            const storedMarks = newState.storedMarks || newState.selection.$from.marks()
            const hasStoredLink = storedMarks.some(m => m.type.name === 'link')

            if (hasStoredLink) {
              const tr = newState.tr
              tr.setStoredMarks(storedMarks.filter(m => m.type.name !== 'link'))
              return tr
            }
          }

          return null
        },
      }),
    ]
  },
})

// If user deletes formatted text entirely, ProseMirror can keep the deleted marks in `storedMarks`,
// so subsequent typing inherits bold/italic/underline/color/etc. Clear any stored marks that are
// not actually adjacent to text at the caret so typing continues as normal text.
const ClearStoredMarksWhenOrphaned = Extension.create({
  name: 'clearStoredMarksWhenOrphaned',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('cleansheet-clear-stored-marks-when-orphaned'),
        appendTransaction: (transactions, _oldState, newState) => {
          const docChanged = transactions.some(tr => tr.docChanged)
          if (!docChanged) return null

          if (!newState.selection.empty) return null

          const stored = newState.storedMarks
          if (!stored || stored.length === 0) return null

          const pos = newState.selection.from
          const maxPos = newState.doc.content.size

          const hasAdjacentMark = (markType: any) => {
            try {
              const hasBefore = pos > 0 && newState.doc.rangeHasMark(pos - 1, pos, markType)
              const hasAfter = pos < maxPos && newState.doc.rangeHasMark(pos, pos + 1, markType)
              return hasBefore || hasAfter
            } catch {
              return false
            }
          }

          const keep = stored.filter(m => hasAdjacentMark(m.type))
          if (keep.length === stored.length) return null

          const tr = newState.tr
          tr.setStoredMarks(keep)
          return tr
        },
      }),
    ]
  },
})

// Replace "-> " with "→ " when typed as a standalone token (boundary before), anywhere in a paragraph.
// Trigger happens only after the trailing space is typed.
const ArrowTextReplacement = Extension.create({
  name: 'arrowTextReplacement',

  addProseMirrorPlugins() {
    return [
      inputRules({
        rules: [
          new InputRule(/(^|\s)-> $/, (state, match, start, end) => {
            // Avoid transforming inside code-like nodes.
            if (state.selection.$from.parent.type.spec.code) return null

            const leading = match[1] ?? ''
            const tr = state.tr
            tr.insertText(`${leading}→ `, start, end)
            return tr
          }),
        ],
      }),
    ]
  },
})

const CodeElementCaretFix = Extension.create({
  name: 'codeElementCaretFix',

  addProseMirrorPlugins() {
    const key = new PluginKey('cleansheet-code-element-caret-fix')

    return [
      new Plugin({
        key,
        props: {
          handleClick: (view, _pos, event) => {
            const e = event as MouseEvent
            if (e.button !== 0) return false

            const { state } = view
            const codeType = state.schema.marks.code
            if (!codeType) return false

            const coords = view.posAtCoords({ left: e.clientX, top: e.clientY })
            if (!coords) return false

            const clickPos = coords.pos
            // Only intervene when the click is on a code boundary (no-space adjacency).
            const leftHas = clickPos > 0 ? state.doc.rangeHasMark(clickPos - 1, clickPos, codeType) : false
            const rightHas = clickPos < state.doc.content.size
              ? state.doc.rangeHasMark(clickPos, clickPos + 1, codeType)
              : false

            if (leftHas === rightHas) return false

            // Decide which "side" the user intended based on x relative to the caret's x.
            // Left of caret => left side marks, right of caret => right side marks.
            const caret = view.coordsAtPos(clickPos)
            const chooseRightSide = e.clientX >= caret.left
            const shouldHaveCode = chooseRightSide ? rightHas : leftHas

            // Pick a sample position that definitely carries the intended marks.
            const samplePos = shouldHaveCode
              ? (chooseRightSide ? Math.min(clickPos + 1, state.doc.content.size) : Math.max(clickPos - 1, 0))
              : (chooseRightSide ? Math.min(clickPos + 1, state.doc.content.size) : Math.max(clickPos - 1, 0))

            const marks = (() => {
              try {
                return state.doc.resolve(samplePos).marks()
              } catch {
                return []
              }
            })()

            const tr = state.tr
              .setSelection(TextSelection.create(state.doc, clickPos))
              .setStoredMarks(shouldHaveCode
                ? Array.from(new Set([...marks.filter(m => m.type.name !== 'code'), codeType.create()]))
                : marks.filter(m => m.type.name !== 'code')
              )

            view.dispatch(tr)
            return true
          },

          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return false

            const { state } = view
            const codeType = state.schema.marks.code
            if (!codeType) return false
            if (!state.selection.empty) return false

            const pos = state.selection.from
            const leftHas = pos > 0 ? state.doc.rangeHasMark(pos - 1, pos, codeType) : false
            const rightHas = pos < state.doc.content.size
              ? state.doc.rangeHasMark(pos, pos + 1, codeType)
              : false

            // Only override at code boundaries to avoid the "two-step" cursor.
            if (leftHas === rightHas) return false

            const dir = e.key === 'ArrowRight' ? 1 : -1
            const nextPos = pos + dir
            if (nextPos < 0 || nextPos > state.doc.content.size) return false

            // Move the caret in one step, and update stored marks to match the side we moved into.
            const nextMarks = (() => {
              const sample = dir === 1 ? Math.min(nextPos, state.doc.content.size) : Math.max(nextPos - 1, 0)
              try {
                return state.doc.resolve(sample).marks()
              } catch {
                return []
              }
            })()

            const tr = state.tr
              .setSelection(TextSelection.create(state.doc, nextPos))
              .setStoredMarks(nextMarks)

            view.dispatch(tr)
            e.preventDefault()
            return true
          },
        },
      }),
    ]
  },
})

// Intercepts double-click at mousedown (detail===2) BEFORE browser selects word+space
// This prevents the flash of trailing space entirely
const DoubleClickWordSelectNoSpace = Extension.create({
  name: 'doubleClickWordSelectNoSpace',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('cleansheet-dblclick-word-no-space'),
        view: (view) => {
          let blockNextMouseUp = false

          const resolveNearestTextblock = (doc: typeof view.state.doc, centerPos: number, limit: number) => {
            for (let offset = 0; offset <= limit; offset++) {
              const candidates = offset === 0
                ? [centerPos]
                : [centerPos + offset, centerPos - offset]
              for (const rawPos of candidates) {
                if (rawPos < 0 || rawPos > doc.content.size) continue
                try {
                  const $try = doc.resolve(rawPos)
                  for (let d = $try.depth; d > 0; d--) {
                    if ($try.node(d).isTextblock) {
                      return { $resolved: $try, depth: d }
                    }
                  }
                } catch {
                  // ignore
                }
              }
            }
            return null
          }

          const handleMouseDown = (event: MouseEvent) => {
            const target = event.target as HTMLElement | null

            if (target?.closest?.('[data-drag-handle]')) {
              return
            }

            // Keep widget/internal form interactions fully isolated from editor dblclick logic.
            // Otherwise quick/double-clicks inside widgets (e.g. CodeBox textarea) can
            // trigger editor-side word selection/toolbars outside the widget.
            const isInternalWidgetOrFormTarget = !!target?.closest?.(
              'textarea, input, select, button, [data-codebox-main], .codebox-wrapper, .formelbox-wrapper, .copybox-wrapper, .toc-wrapper, .countdown-wrapper, .filemanager-wrapper'
            )
            if (isInternalWidgetOrFormTarget) {
              return
            }

            // Right-click behavior:
            // - If user right-clicks inside an existing text selection, keep that selection.
            // - Otherwise place a caret at click position (without selecting the whole word).
            if (event.button === 2) {
              const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
              if (!coords) return

              const { state } = view
              const clickPos = Math.max(0, Math.min(state.doc.content.size, coords.pos))
              const selection = state.selection
              const hasTextSelection = !selection.empty
              const clickedInsideCurrentSelection = hasTextSelection && clickPos >= selection.from && clickPos <= selection.to

              event.preventDefault()
              event.stopPropagation()

              if (!clickedInsideCurrentSelection) {
                try {
                  const tr = state.tr.setSelection(TextSelection.create(state.doc, clickPos))
                  view.dispatch(tr)
                } catch {
                  // ignore
                }
              }

              requestAnimationFrame(() => {
                try {
                  view.focus()
                } catch {
                  // ignore
                }
              })
              return
            }

            // Deterministic triple-click handling: always select the whole textblock ourselves.
            // This avoids browser-specific collapse behavior near widget boundaries.
            if (event.detail === 3 && event.button === 0) {
              const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
              if (coords) {
                const { state } = view
                const doc = state.doc
                let $base = doc.resolve(coords.pos)
                let blockDepth = -1
                for (let d = $base.depth; d > 0; d--) {
                  if ($base.node(d).isTextblock) {
                    blockDepth = d
                    break
                  }
                }

                if (blockDepth < 0) {
                  const nearest = resolveNearestTextblock(doc, coords.pos, 24)
                  if (nearest) {
                    $base = nearest.$resolved
                    blockDepth = nearest.depth
                  }
                }

                if (blockDepth > 0) {
                  const blockStart = $base.start(blockDepth)
                  const blockEnd = $base.end(blockDepth)
                  if (blockEnd > blockStart) {
                    event.preventDefault()
                    event.stopPropagation()
                    blockNextMouseUp = true
                    const tr = state.tr.setSelection(TextSelection.create(state.doc, blockStart, blockEnd))
                    view.dispatch(tr)
                    view.focus()
                    return
                  }
                }
              }
            }

            // Only intercept double-click (detail === 2)
            if (event.detail !== 2) return
            if (event.button !== 0) return

            const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
            if (!coords) return

            const { state } = view
            const doc = state.doc
            const isWordChar = (ch: string) => /[\p{L}\p{N}_]/u.test(ch)
            const isDebug = typeof window !== 'undefined' && (window as any).__CS_CODE_DEBUG__ === true
            const dbg = (stage: string, data?: Record<string, unknown>) => {
              if (!isDebug) return
              void stage
              void data
            }

            const findCodeDepth = (resolvedPos: any): number => {
              for (let d = resolvedPos.depth; d > 0; d--) {
                if (resolvedPos.node(d).type?.name === 'code') return d
              }
              return -1
            }

            const hasCodeAncestor = (resolvedPos: any) => findCodeDepth(resolvedPos) > 0

            const charBetween = (from: number, to: number) => {
              if (from < 0 || to < 0 || from > doc.content.size || to > doc.content.size) return ''
              return doc.textBetween(from, to, '', '')
            }

            const basePos = coords.pos
            let $base = doc.resolve(basePos)
            const firstClickCaretPos = state.selection.empty ? state.selection.from : null
            const preferredPos = (() => {
              if (typeof firstClickCaretPos !== 'number') return basePos
              const max = doc.content.size
              return Math.max(0, Math.min(max, firstClickCaretPos))
            })()

            dbg('mousedown', {
              mouseX: event.clientX,
              mouseY: event.clientY,
              basePos,
              preferredPos,
              selectionFrom: state.selection.from,
              selectionTo: state.selection.to,
              selectionEmpty: state.selection.empty,
            })


            const codeDepthAtBase = (() => {
              for (let d = $base.depth; d > 0; d--) {
                if ($base.node(d).type?.name === 'code') return d
              }
              return -1
            })()

            const insideCode = codeDepthAtBase > 0

            // Find the surrounding textblock boundary for scanning.
            let blockDepth = -1
            for (let d = $base.depth; d > 0; d--) {
              if ($base.node(d).isTextblock) {
                blockDepth = d
                break
              }
            }

            // If clicked between blocks (depth=0), find nearest textblock
            if (blockDepth < 0) {

              // First choice: use the caret location from the first click so visual position stays stable.
              try {
                const $preferred = doc.resolve(preferredPos)
                for (let d = $preferred.depth; d > 0; d--) {
                  if ($preferred.node(d).isTextblock) {
                    $base = $preferred
                    blockDepth = d
                    dbg('picked-from-first-click-caret', { preferredPos, blockDepth })
                    break
                  }
                }
              } catch {
                // ignore
              }

              // If still unresolved: probe around preferred position (nearest first, then around basePos).
              const resolveNearestTextblock = (centerPos: number, limit: number) => {
                for (let offset = 0; offset <= limit; offset++) {
                  const candidates = offset === 0
                    ? [centerPos]
                    : [centerPos + offset, centerPos - offset]
                  for (const rawPos of candidates) {
                    if (rawPos < 0 || rawPos > doc.content.size) continue
                    try {
                      const $try = doc.resolve(rawPos)
                      for (let d = $try.depth; d > 0; d--) {
                        if ($try.node(d).isTextblock) {
                          return { $resolved: $try, depth: d, pos: rawPos }
                        }
                      }
                    } catch {
                      // ignore
                    }
                  }
                }
                return null
              }

              if (blockDepth < 0) {
                const fromPreferred = resolveNearestTextblock(preferredPos, 24)
                if (fromPreferred) {
                  $base = fromPreferred.$resolved
                  blockDepth = fromPreferred.depth
                  dbg('picked-nearest-preferred', {
                    preferredPos,
                    pickedPos: fromPreferred.pos,
                    blockDepth,
                  })
                }
              }

              if (blockDepth < 0) {
                const fromBase = resolveNearestTextblock(basePos, 24)
                if (fromBase) {
                  $base = fromBase.$resolved
                  blockDepth = fromBase.depth
                  dbg('picked-nearest-base', {
                    basePos,
                    pickedPos: fromBase.pos,
                    blockDepth,
                  })
                }
              }
            }

            if (blockDepth < 0) {
              dbg('abort-no-textblock-found', { basePos, preferredPos })
              return
            }

            const blockStart = $base.start(blockDepth)
            const blockEnd = $base.end(blockDepth)

            const scanStart = insideCode ? ($base.before(codeDepthAtBase) + 1) : blockStart
            const scanEnd = insideCode ? ($base.after(codeDepthAtBase) - 1) : blockEnd
            if (scanEnd <= scanStart) return

            // Choose an anchor position inside a word character.
            const pickAnchor = (): number | null => {
              // Start with basePos candidates, but also include positions at block edges
              // if basePos is outside the block (clicked between lines)
              const anchorBase = preferredPos
              const candidates = [anchorBase, anchorBase - 1, basePos, basePos - 1]

              // If basePos is outside block, add block edge positions
              if (anchorBase >= scanEnd || basePos >= scanEnd) {
                // Clicked after/below block - try end of block (last char)
                candidates.push(scanEnd - 1, scanEnd - 2)
              }
              if (anchorBase < scanStart || basePos < scanStart) {
                // Clicked before/above block - try start of block
                candidates.push(scanStart, scanStart + 1)
              }



              for (const p of candidates) {
                if (p < scanStart || p >= scanEnd) {

                  continue
                }
                const $p = doc.resolve(p)
                // Outside Codefeld: don't cross into code nodes.
                if (!insideCode && hasCodeAncestor($p)) {

                  continue
                }
                const ch = charBetween(p, p + 1)

                if (ch && isWordChar(ch)) return p
              }

              return null
            }

            const anchorPos = pickAnchor()

            if (anchorPos == null) return

            let fromPos = anchorPos
            let toPos = anchorPos + 1

            // Expand left
            while (fromPos > scanStart) {
              const next = fromPos - 1
              if (!insideCode) {
                const $next = doc.resolve(next)
                if (hasCodeAncestor($next)) break
              }
              const ch = charBetween(next, fromPos)
              if (!ch || !isWordChar(ch)) break
              fromPos = next
            }

            // Expand right
            while (toPos < scanEnd) {
              if (!insideCode) {
                const $next = doc.resolve(toPos)
                if (hasCodeAncestor($next)) break
              }
              const ch = charBetween(toPos, toPos + 1)
              if (!ch || !isWordChar(ch)) break
              toPos += 1
            }

            if (isDebug) {
              dbg('selection-computed', {
                basePos,
                preferredPos,
                anchorPos,
                fromPos,
                toPos,
                blockStart,
                blockEnd,
              })
            }

            // Prevent browser's native word+space selection
            event.preventDefault()
            event.stopPropagation()

            // Block the next mouseup to prevent it from collapsing our selection
            blockNextMouseUp = true

            // Set our clean selection (no trailing space)
            const tr = state.tr.setSelection(TextSelection.create(state.doc, fromPos, toPos))
            view.dispatch(tr)
            view.focus()
          }

          // Use capture phase to run before ProseMirror's handlers
          view.dom.addEventListener('mousedown', handleMouseDown, true)

          // Block mouseup after double-click to prevent selection collapse
          const handleMouseUp = (event: MouseEvent) => {
            if (blockNextMouseUp) {
              blockNextMouseUp = false
              event.preventDefault()
              event.stopPropagation()
              event.stopImmediatePropagation()
            }
          }
          view.dom.addEventListener('mouseup', handleMouseUp, true)

          // Also block the dblclick event to prevent browser from overriding our selection
          const handleDblClick = (event: MouseEvent) => {
            event.preventDefault()
            event.stopPropagation()
            event.stopImmediatePropagation()
          }
          view.dom.addEventListener('dblclick', handleDblClick, true)

          return {
            destroy: () => {
              view.dom.removeEventListener('mousedown', handleMouseDown, true)
              view.dom.removeEventListener('mouseup', handleMouseUp, true)
              view.dom.removeEventListener('dblclick', handleDblClick, true)
            }
          }
        }
      }),
    ]
  },
})

// =============================================


// Inline Code Element:
// Implemented as a custom inline `code` NodeView (CopyWrap-like UX).

// Paste Widget Extension: intercepts paste events and checks for widget JSON
const PasteWidget = Extension.create({
  name: 'pasteWidget',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('pasteWidget'),
        props: {
          handlePaste: (view, event, slice) => {
            try {
              const html = event.clipboardData?.getData('text/html') || ''
              const text = event.clipboardData?.getData('text/plain') || ''
              const trimmedText = text.trim()
              const sanitizedText = trimmedText.replace(/[\u200B-\u200D\uFEFF]/g, '')

              // Handle special paragraph paste (quote, bullet, outline, todo)
              // Check for any data-kind attribute
              const dataKindMatch = html.match(/data-kind="(quote|bullet|outline|todo)"/) || html.match(/data-kind='(quote|bullet|outline|todo)'/)
              if (dataKindMatch) {
                const { state, dispatch } = view

                const domParser = new DOMParser()
                const doc = domParser.parseFromString(html, 'text/html')

                const pmParser = PMDOMParser.fromSchema(state.schema)
                const parsedSlice = pmParser.parseSlice(doc.body, {
                  preserveWhitespace: true,
                })

                let hasSpecialParagraph = false
                let specialNode: any = null
                parsedSlice.content.descendants((node) => {
                  if (node.type.name === 'paragraph' && ['quote', 'bullet', 'outline', 'todo'].includes(node.attrs.kind)) {
                    hasSpecialParagraph = true
                    if (!specialNode) specialNode = node
                  }
                  return true
                })

                // Only intercept if we actually reconstructed at least one special paragraph
                if (hasSpecialParagraph && specialNode) {
                  const $from = state.selection.$from
                  const parent = $from.parent
                  const isEmptyParagraph = parent.isTextblock && parent.content.size === 0
                  const hasSelection = !state.selection.empty

                  // If pasting into an empty paragraph, replace it with the special block
                  if (isEmptyParagraph && !hasSelection) {
                    // Replace the current empty paragraph with the special block
                    const paragraphStart = $from.before($from.depth)
                    const paragraphEnd = $from.after($from.depth)
                    const tr = state.tr.replaceWith(paragraphStart, paragraphEnd, specialNode)
                    // Place cursor at the end of the block
                    const newPos = paragraphStart + specialNode.nodeSize - 1
                    tr.setSelection(TextSelection.create(tr.doc, newPos))
                    dispatch(tr.scrollIntoView())
                    event.preventDefault()
                    return true
                  }

                  // If pasting with a selection or into existing content, insert just the content (inline)
                  // This preserves the current paragraph type while inserting the text with marks
                  const tr = state.tr.replaceSelection(new Slice(specialNode.content, 0, 0))
                  dispatch(tr.scrollIntoView())
                  event.preventDefault()
                  return true
                }
              }

              // Handle copyHighlight (Kopierfeld) paste
              // The mark uses data-copy-highlight attribute
              if (html.includes('data-copy-highlight')) {
                const { state, dispatch } = view

                const domParser = new DOMParser()
                const doc = domParser.parseFromString(html, 'text/html')

                // Generate new unique IDs for all copyHighlight elements
                // This ensures pasted Kopierfelder are independent from the originals
                const copyHighlightElements = doc.querySelectorAll('[data-copy-id]')
                const idMapping = new Map<string, string>()
                copyHighlightElements.forEach((el) => {
                  const oldId = el.getAttribute('data-copy-id')
                  if (oldId) {
                    // Use same new ID for all elements with the same old ID (preserves grouping within paste)
                    if (!idMapping.has(oldId)) {
                      idMapping.set(oldId, `copy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
                    }
                    el.setAttribute('data-copy-id', idMapping.get(oldId)!)
                  }
                })

                const pmParser = PMDOMParser.fromSchema(state.schema)
                const parsedSlice = pmParser.parseSlice(doc.body, {
                  preserveWhitespace: true,
                })

                // Check if we reconstructed at least one copyHighlight mark
                let hasCopyHighlightMark = false
                let copyHighlightNode: any = null
                parsedSlice.content.descendants((node) => {
                  if (node.marks?.some((m: any) => m.type.name === 'copyHighlight')) {
                    hasCopyHighlightMark = true
                    if (!copyHighlightNode) copyHighlightNode = node
                  }
                  return true
                })

                if (hasCopyHighlightMark) {
                  const paragraphType = state.schema.nodes.paragraph
                  const hardBreakType = state.schema.nodes.hardBreak

                  const $from = state.selection.$from
                  const targetIsTextblock = $from.parent.isTextblock
                  const isEmptyParagraph = $from.parent.content.size === 0

                  // Collect all nodes, only stripping browser-added hardBreaks (not paragraphs)
                  const nodes: any[] = []
                  parsedSlice.content.forEach((node: any) => nodes.push(node))

                  // Remove leading hardBreaks (browser artifact)
                  while (nodes.length > 0 && nodes[0].type === hardBreakType) {
                    nodes.shift()
                  }
                  // Remove trailing hardBreaks (browser artifact)
                  while (nodes.length > 0 && nodes[nodes.length - 1].type === hardBreakType) {
                    nodes.pop()
                  }
                  // Remove trailing EMPTY paragraphs (browser artifact from triple-click)
                  while (nodes.length > 0 &&
                         nodes[nodes.length - 1].type === paragraphType &&
                         nodes[nodes.length - 1].content.size === 0) {
                    nodes.pop()
                  }

                  let sliceToInsert: Slice

                  // If we have a single paragraph, unwrap its content for inline insertion
                  if (
                    targetIsTextblock &&
                    nodes.length === 1 &&
                    nodes[0].type === paragraphType
                  ) {
                    const inlineContent = nodes[0].content
                    sliceToInsert = new Slice(inlineContent, 0, 0)
                  } else if (targetIsTextblock && nodes.every((n: any) => n.isInline)) {
                    // All nodes are inline (text with marks), insert directly
                    sliceToInsert = new Slice(Fragment.from(nodes), 0, 0)
                  } else if (isEmptyParagraph && nodes.length > 0) {
                    // Pasting into an empty paragraph - replace the paragraph with the blocks
                    const paragraphStart = $from.before($from.depth)
                    const paragraphEnd = $from.after($from.depth)
                    const tr = state.tr.replaceWith(paragraphStart, paragraphEnd, nodes)

                    // Calculate cursor position at end of last inserted node's content
                    let totalSize = 0
                    nodes.forEach((n: any) => { totalSize += n.nodeSize })
                    const cursorPos = paragraphStart + totalSize - 1 // -1 to be inside last block's content

                    try {
                      const $pos = tr.doc.resolve(cursorPos)
                      if ($pos.parent.isTextblock) {
                        tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                      }
                    } catch (e) {
                      // fallback: don't change selection
                    }

                    dispatch(tr.scrollIntoView())
                    event.preventDefault()
                    return true
                  } else {
                    // Multiple blocks or non-inline content - use open slice for proper cursor
                    sliceToInsert = new Slice(Fragment.from(nodes), 1, 1)
                  }

                  const tr = state.tr.replaceSelection(sliceToInsert)
                  dispatch(tr.scrollIntoView())
                  event.preventDefault()
                  return true
                }
              }

              // Handle Codefeld paste.
              // Important: when a selection contains Codefeld + other content (normal text/copyBox/etc),
              // we must paste the WHOLE selection, not just the first Codefeld.
              if (html.includes('data-code')) {
                const { state, dispatch } = view

                const domParser = new DOMParser()
                const doc = domParser.parseFromString(html, 'text/html')

                // Normalize <span data-code> into <code> to help schema parsing.
                // (Our CodeInline node supports parsing both span[data-code] and code tags.)
                doc.querySelectorAll('span[data-code]').forEach((span) => {
                  const codeEl = doc.createElement('code')

                  // Copy relevant attributes
                  for (const attr of Array.from(span.attributes)) {
                    codeEl.setAttribute(attr.name, attr.value)
                  }

                  // IMPORTANT: preserve inner markup (e.g. spans used to represent text color/background/effects)
                  // so formatting inside Codefeld survives copy/paste.
                  while (span.firstChild) {
                    codeEl.appendChild(span.firstChild)
                  }

                  // Fallback: if the span was empty for some reason, keep it empty.
                  // (Do not force textContent here, it would flatten formatting.)
                  span.replaceWith(codeEl)
                })

                const pmParser = PMDOMParser.fromSchema(state.schema)
                const parsedSlice = pmParser.parseSlice(doc.body, {
                  preserveWhitespace: true,
                })

                let hasCodeNode = false
                let codeNode: any = null
                parsedSlice.content.descendants((node) => {
                  if (node.type.name === 'code') {
                    hasCodeNode = true
                    if (!codeNode) codeNode = node
                  }
                  return true
                })

                // Only intercept if we actually reconstructed at least one Codefeld.
                if (hasCodeNode) {
                  const paragraphType = state.schema.nodes.paragraph
                  const hardBreakType = state.schema.nodes.hardBreak
                  const codeType = state.schema.nodes.code

                  const $from = state.selection.$from

                  // Check if we're inside a code node - if so, we'll paste AFTER it
                  // to prevent nesting codefelds
                  let insideCodeNode = false
                  let codeNodeEnd = -1
                  for (let d = $from.depth; d > 0; d--) {
                    const node = $from.node(d)
                    if (node.type === codeType) {
                      insideCodeNode = true
                      codeNodeEnd = $from.after(d)
                      break
                    }
                  }

                  // Find the containing textblock - might be the parent, or we need to look up
                  // (e.g., when cursor is inside a code node which is inline)
                  let targetIsTextblock = $from.parent.isTextblock
                  let isEmptyParagraph = $from.parent.content.size === 0

                  // If we're inside an inline node (like code), look up to find the textblock
                  if (!targetIsTextblock) {
                    for (let d = $from.depth - 1; d >= 0; d--) {
                      const ancestor = $from.node(d)
                      if (ancestor.isTextblock) {
                        targetIsTextblock = true
                        isEmptyParagraph = ancestor.content.size === 0
                        break
                      }
                    }
                  }

                  // Collect all nodes, only stripping browser-added hardBreaks (not paragraphs)
                  const nodes: any[] = []
                  parsedSlice.content.forEach((node: any) => nodes.push(node))

                  // Remove leading hardBreaks (browser artifact)
                  while (nodes.length > 0 && nodes[0].type === hardBreakType) {
                    nodes.shift()
                  }
                  // Remove trailing hardBreaks (browser artifact)
                  while (nodes.length > 0 && nodes[nodes.length - 1].type === hardBreakType) {
                    nodes.pop()
                  }
                  // Remove trailing EMPTY paragraphs (browser artifact from triple-click)
                  while (nodes.length > 0 &&
                         nodes[nodes.length - 1].type === paragraphType &&
                         nodes[nodes.length - 1].content.size === 0) {
                    nodes.pop()
                  }

                  // If we're inside a code node, paste AFTER it to prevent nesting
                  if (insideCodeNode && codeNodeEnd > 0) {
                    const tr = state.tr.insert(codeNodeEnd, Fragment.from(nodes))
                    // Position cursor at end of inserted content
                    const lastNode = nodes[nodes.length - 1]
                    const insertedSize = nodes.reduce((sum: number, n: any) => sum + n.nodeSize, 0)
                    const cursorPos = lastNode.type.name === 'code'
                      ? codeNodeEnd + insertedSize - 1
                      : codeNodeEnd + insertedSize

                    try {
                      tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                    } catch (e) {
                      // fallback
                    }

                    dispatch(tr.scrollIntoView())
                    event.preventDefault()
                    return true
                  }

                  let sliceToInsert: Slice

                  // If we have a single paragraph containing the code node, unwrap it for inline insertion
                  if (
                    targetIsTextblock &&
                    nodes.length === 1 &&
                    nodes[0].type === paragraphType
                  ) {
                    const inlineContent = nodes[0].content
                    sliceToInsert = new Slice(inlineContent, 0, 0)
                  } else if (targetIsTextblock && nodes.every((n: any) => n.isInline)) {
                    // All nodes are inline, insert directly
                    sliceToInsert = new Slice(Fragment.from(nodes), 0, 0)
                  } else if (isEmptyParagraph && nodes.length > 0) {
                    // Pasting into an empty paragraph - replace the paragraph with the blocks
                    // Use openStart/openEnd = 1 to merge properly
                    const paragraphStart = $from.before($from.depth)
                    const paragraphEnd = $from.after($from.depth)
                    const tr = state.tr.replaceWith(paragraphStart, paragraphEnd, nodes)

                    // Calculate cursor position at end of last inserted node's content
                    // The last node ends at paragraphStart + sum of all node sizes
                    let totalSize = 0
                    nodes.forEach((n: any) => { totalSize += n.nodeSize })
                    // Position cursor inside the last paragraph's text, not after the block
                    const lastNode = nodes[nodes.length - 1]
                    const cursorPos = paragraphStart + totalSize - 1 // -1 to be inside last block's content

                    try {
                      const $pos = tr.doc.resolve(cursorPos)
                      if ($pos.parent.isTextblock) {
                        tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                      }
                    } catch (e) {
                      // fallback: don't change selection
                    }

                    dispatch(tr.scrollIntoView())
                    event.preventDefault()
                    return true
                  } else {
                    // Multiple blocks or non-inline content - insert as blocks (not merged)
                    sliceToInsert = new Slice(Fragment.from(nodes), 0, 0)
                  }

                  const tr = state.tr.replaceSelection(sliceToInsert)

                  // Position cursor INSIDE the code node's content, not after it.
                  // After replaceSelection, cursor is at the end boundary (outside the node).
                  // From that position, backspace would delete the entire code node.
                  // Move cursor 1 position back to be inside the content.
                  const insertEnd = tr.selection.to
                  const lastNode = nodes[nodes.length - 1]
                  const cursorPos = lastNode.type.name === 'code' ? insertEnd - 1 : insertEnd

                  try {
                    tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                  } catch (e) {
                    // fallback: use original position
                    tr.setSelection(TextSelection.create(tr.doc, insertEnd))
                  }

                  dispatch(tr.scrollIntoView())
                  event.preventDefault()
                  return true
                }
              }

              // Generic handler for all HTML paste - filter trailing empty paragraphs
              // This handles normal text copy/paste where browser adds empty paragraphs from triple-click
              // Note: data-kind="text" is normal text and should go through this handler
              // Only skip for special kinds: quote, bullet, outline, todo
              const hasSpecialDataKind = /data-kind="(quote|bullet|outline|todo)"/.test(html) || /data-kind='(quote|bullet|outline|todo)'/.test(html)
              if (html && !html.includes('data-copy-highlight') && !html.includes('data-code') && !hasSpecialDataKind) {
                const { state, dispatch } = view

                const domParser = new DOMParser()
                const doc = domParser.parseFromString(html, 'text/html')

                const pmParser = PMDOMParser.fromSchema(state.schema)
                const parsedSlice = pmParser.parseSlice(doc.body, {
                  preserveWhitespace: true,
                })

                const paragraphType = state.schema.nodes.paragraph
                const hardBreakType = state.schema.nodes.hardBreak

                // Collect all nodes
                const nodes: any[] = []
                parsedSlice.content.forEach((node: any) => nodes.push(node))

                // Remove leading hardBreaks (browser artifact)
                while (nodes.length > 0 && nodes[0].type === hardBreakType) {
                  nodes.shift()
                }
                // Remove trailing hardBreaks (browser artifact)
                while (nodes.length > 0 && nodes[nodes.length - 1].type === hardBreakType) {
                  nodes.pop()
                }
                // Remove trailing EMPTY paragraphs (browser artifact from triple-click)
                while (nodes.length > 0 &&
                       nodes[nodes.length - 1].type === paragraphType &&
                       nodes[nodes.length - 1].content.size === 0) {
                  nodes.pop()
                }

                // Only intercept if we actually have nodes to paste
                if (nodes.length > 0) {
                  const $from = state.selection.$from
                  const targetIsTextblock = $from.parent.isTextblock
                  const isEmptyParagraph = $from.parent.content.size === 0

                  let sliceToInsert: Slice
                  let isBlockContent = false

                  // If we have a single paragraph, unwrap its content for inline insertion
                  if (
                    targetIsTextblock &&
                    nodes.length === 1 &&
                    nodes[0].type === paragraphType
                  ) {
                    const inlineContent = nodes[0].content
                    sliceToInsert = new Slice(inlineContent, 0, 0)
                  } else if (targetIsTextblock && nodes.every((n: any) => n.isInline)) {
                    // All nodes are inline (text with marks), insert directly
                    sliceToInsert = new Slice(Fragment.from(nodes), 0, 0)
                  } else {
                    // Multiple blocks - use openStart/openEnd=1 to merge with surrounding context
                    // This allows the first paragraph's content to merge into current paragraph
                    // and the last paragraph to accept trailing content
                    sliceToInsert = new Slice(Fragment.from(nodes), 1, 1)
                    isBlockContent = true
                  }

                  const from = state.selection.from
                  const tr = state.tr.replaceSelection(sliceToInsert)

                  // For block content, ProseMirror's replaceSelection handles cursor correctly
                  // For inline content, we need to ensure cursor is at end of inserted text
                  if (!isBlockContent) {
                    // Calculate content size of inserted slice for inline content
                    let insertedSize = 0
                    sliceToInsert.content.forEach((node: any) => {
                      insertedSize += node.nodeSize
                    })
                    const cursorPos = from + insertedSize

                    // Only set selection if valid position inside text
                    try {
                      const $pos = tr.doc.resolve(cursorPos)
                      if ($pos.parent.isTextblock) {
                        tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                      }
                    } catch (e) {
                      // fallback: don't change selection
                    }
                  }

                  dispatch(tr.scrollIntoView())
                  event.preventDefault()
                  return true
                }
              }

              // Check if it's a widget JSON
              let widgetData
              try {
                widgetData = JSON.parse(sanitizedText)
              } catch {
                // Try parsing a JSON substring (guards against stray chars)
                const startIdx = sanitizedText.indexOf('{')
                const endIdx = sanitizedText.lastIndexOf('}')
                if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return false
                try {
                  widgetData = JSON.parse(sanitizedText.slice(startIdx, endIdx + 1))
                } catch {
                  // Not JSON - already handled above or let default paste handler deal with it
                  return false
                }
              }

              // Check if it's a copyBox widget
              if (widgetData.type === 'copyBox' && widgetData.attrs) {
                const { state, dispatch } = view
                const { tr, schema } = state

                // Create the copyBox node
                const copyBoxType = schema.nodes.copyBox
                if (!copyBoxType) return false

                const node = copyBoxType.create(widgetData.attrs)

                // Insert at current selection
                tr.replaceSelectionWith(node)
                dispatch(tr)

                event.preventDefault()
                return true
              }

              // Check if it's a hinweis/trennstrich widget (backward-compatible with callout payloads)
              if ((widgetData.type === 'hinweis' || widgetData.type === 'callout' || widgetData.type === 'trennstrich') && widgetData.attrs) {
                const { state, dispatch } = view
                const { tr, schema } = state

                const widgetType = widgetData.type === 'trennstrich' ? schema.nodes.trennstrich : schema.nodes.hinweis
                if (!widgetType) return false

                const serializedContent = Array.isArray(widgetData.content) ? widgetData.content : null
                const legacyText = typeof widgetData.attrs.text === 'string' ? widgetData.attrs.text.trim() : ''
                const paragraphType = schema.nodes.paragraph
                const node = serializedContent
                  ? widgetType.create(widgetData.attrs, Fragment.fromJSON(schema, serializedContent))
                  : legacyText && paragraphType
                  ? widgetType.create(widgetData.attrs, paragraphType.create(null, schema.text(legacyText)))
                  : widgetType.create(widgetData.attrs)

                tr.replaceSelectionWith(node)
                dispatch(tr)

                event.preventDefault()
                return true
              }

              // Check if it's a codeBox widget
              if (widgetData.type === 'codeBox' && widgetData.attrs) {
                const { state, dispatch } = view
                const { tr, schema } = state

                // Create the codeBox node
                const codeBoxType = schema.nodes.codeBox
                if (!codeBoxType) return false

                const node = codeBoxType.create(widgetData.attrs)

                // Insert at current selection
                tr.replaceSelectionWith(node)
                dispatch(tr)

                event.preventDefault()
                return true
              }

              // Check if it's a formulaBox widget
              if (widgetData.type === 'formulaBox' && widgetData.attrs) {
                const { state, dispatch } = view
                const { tr, schema } = state

                const formulaBoxType = schema.nodes.formulaBox
                if (!formulaBoxType) return false

                const node = formulaBoxType.create(widgetData.attrs)
                const insertFrom = state.selection.from
                tr.replaceSelectionWith(node)
                const cursorPos = Math.min(tr.doc.content.size, insertFrom + node.nodeSize)
                tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                dispatch(tr)

                event.preventDefault()
                return true
              }

              // Check if it's a tableOfContents widget
              if (widgetData.type === 'tableOfContents' && widgetData.attrs) {
                const { state, dispatch } = view
                const { tr, schema } = state

                const tocType = schema.nodes.tableOfContents
                if (!tocType) return false

                const node = tocType.create(widgetData.attrs)
                const insertFrom = state.selection.from
                tr.replaceSelectionWith(node)
                const cursorPos = Math.min(tr.doc.content.size, insertFrom + node.nodeSize)
                tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                dispatch(tr)

                event.preventDefault()
                return true
              }

              // Check if it's a countdown widget
              if (widgetData.type === 'countdown') {
                const { state, dispatch } = view
                const { tr, schema } = state

                const countdownType = schema.nodes.countdown
                if (!countdownType) return false

                const node = countdownType.create(widgetData.attrs ?? {})
                const insertFrom = state.selection.from
                tr.replaceSelectionWith(node)
                const cursorPos = Math.min(tr.doc.content.size, insertFrom + node.nodeSize)
                tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                dispatch(tr)

                event.preventDefault()
                return true
              }

              // Check if it's a fileManager widget
              if (widgetData.type === 'fileManager') {
                const { state, dispatch } = view
                const { tr, schema } = state

                const fileManagerType = schema.nodes.fileManager
                if (!fileManagerType) return false

                const attrs = widgetData.attrs ?? {}
                if (!attrs.id) {
                  attrs.id = `fm-${Date.now()}-${Math.random().toString(16).slice(2)}`
                }
                const node = fileManagerType.create()
                const insertFrom = state.selection.from
                tr.replaceSelectionWith(node)
                const cursorPos = Math.min(tr.doc.content.size, insertFrom + node.nodeSize)
                tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                dispatch(tr)

                event.preventDefault()
                return true
              }

            } catch {
            }

            return false // Let default handler deal with it
          },
        },
      }),
    ]
  },
})

// Extension to exit code/copyHighlight marks when cursor is at their boundary
const ExitMarkAtBoundary = Extension.create({
  name: 'exitMarkAtBoundary',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('exitMarkAtBoundary'),
        props: {
          // handleTextInput runs BEFORE text is inserted - perfect for clearing marks
          handleTextInput: (view, from, to, text) => {
            const { state } = view
            const $pos = state.doc.resolve(from)

            // Only handle if cursor (no selection)
            if (from !== to) return false

            // Check both $pos.marks() AND storedMarks for code/copyHighlight
            const posMarks = $pos.marks()
            const storedMarks = state.storedMarks || []

            // Find code/copyHighlight in either position marks or stored marks
            const codeOrCopyFromPos = posMarks.find(
              m => m.type.name === 'code' || m.type.name === 'copyHighlight'
            )
            const codeOrCopyFromStored = storedMarks.find(
              (m: any) => m.type.name === 'code' || m.type.name === 'copyHighlight'
            )

            const codeOrCopyMark = codeOrCopyFromPos || codeOrCopyFromStored

            // No code/copyHighlight active - let default handle
            if (!codeOrCopyMark) return false

            // Check if there's content BEFORE or AFTER cursor with the same mark
            const nodeBefore = $pos.nodeBefore
            const nodeAfter = $pos.nodeAfter

            const beforeHasSameMark = nodeBefore?.marks?.some(
              m => m.type.name === codeOrCopyMark.type.name
            )
            const afterHasSameMark = nodeAfter?.marks?.some(
              m => m.type.name === codeOrCopyMark.type.name
            )

            // Exit mark if:
            // 1. At the END of the mark (before has mark, after doesn't)
            // 2. Mark is "orphaned" - storedMarks has it but no surrounding content has it
            const atEnd = beforeHasSameMark && !afterHasSameMark
            const orphanedMark = codeOrCopyFromStored && !beforeHasSameMark && !afterHasSameMark

            if (atEnd || orphanedMark) {
              // Insert text WITHOUT any marks
              const tr = state.tr.insertText(text, from, to)
              // Remove ALL marks from inserted text (clean slate)
              const insertEnd = from + text.length
              tr.removeMark(from, insertEnd)
              // Clear stored marks for subsequent typing
              tr.setStoredMarks([])
              view.dispatch(tr)
              return true // Prevent default handling
            }

            return false // Let default handling proceed
          },
        },
      }),
    ]
  },
})

export const baseExtensions = [
  StarterKit.configure({
    paragraph: false, // We use custom OutlineParagraph
    bulletList: false,
    orderedList: false,
    listItem: false,
    heading: false,
    code: false, // Disable built-in code mark; we use a custom inline `code` NodeView
    dropcursor: false, // Disabled - too slow, we use custom RAF-based indicator
    gapcursor: false, // We hide via CSS anyway, disabled to avoid visual artifacts
    link: false, // Disabled - we add Link.configure() separately with custom options
    underline: false, // Disabled - we add Underline separately
    trailingNode: {
      // Add trailing paragraph after widgets so users can continue writing,
      // but NOT after headings (headings should stay compact)
      notAfter: ['heading'],
    },
  }),
  HeadingFolding.configure({
    // Include a 7th heading level (rendered as <h7>)
    levels: [1, 2, 3, 4, 5, 6, 7] as any,
  }),
  OutlineParagraph,
  OutlineBehavior,
  SoftIndent,
  DoubleClickWordSelectNoSpace,
  ClearStoredMarksOnEnter,
  ClearStoredMarksWhenOrphaned,
  ClearLinkMarkOnEmpty,
  ArrowTextReplacement,
  HeadingBackspaceToParagraph,
  SuppressImmediateBackspaceAfterHeadingConvert,
  QuoteBackspaceToParagraph,
  WidgetBackspaceSelect,
  SuppressWidgetSelectionOnGapDelete,
  TextAppearance,
  CodeInline,
  CopyBoxNode,
  HinweisNode,
  TrennstrichNode,
  CodeBoxNode,
  FormulaBoxNode,
  FormelFeldNode,
  TableOfContentsNode,
  CountdownNode,
  widgetExtensions[0], SheetTable,
  CopyHighlightMark,
  CommentAnchorMark,
  SubpageNode,
  ExitMarkAtBoundary,
  PasteWidget,
  Underline,
  TextAlign.configure({
    types: ['heading', 'paragraph'],
  }),
  Link.configure({
    openOnClick: false,
    HTMLAttributes: {
      style: 'color: #0066cc; text-decoration: none; cursor: pointer;',
      target: '_blank',
      rel: 'noopener noreferrer',
    },
  }),
]

const dedupeExtensions = <T extends { name: string }>(extensions: T[]) => {
  const byName = new Map<string, T>()

  extensions.forEach(extension => {
    if (byName.has(extension.name)) {
      byName.delete(extension.name)
    }
    byName.set(extension.name, extension)
  })

  return Array.from(byName.values())
}

const EDITOR_SCHEMA_DEV_VERSION = 'stable'

export interface TipTapEditorProps {
  onUpdate?: (editor: Editor) => void
  onSelectionUpdate?: (editor: Editor) => void
  onEditorElement?: (element: HTMLElement | null) => void
  placeholder?: string
  initialContent?: string
}

const TipTapEditor = forwardRef<EditorHandle, TipTapEditorProps>(function TipTapEditor(
  { onUpdate, onSelectionUpdate, onEditorElement, placeholder = '', initialContent = '' },
  ref
) {
  // Track editor DOM element for CopyHighlightOverlay
  const [editorElement, setEditorElement] = useState<HTMLElement | null>(null)

  // Notify parent when editor element changes
  useEffect(() => {
    onEditorElement?.(editorElement)
  }, [editorElement, onEditorElement])

  // Link hover state
  const [hoveredLink, setHoveredLink] = useState<{
    element: HTMLElement
    url: string
    text: string
  } | null>(null)

  // Subpage hover state
  // IMPORTANT: We use a ref (hoveredSubpageIdRef) alongside the state to avoid flicker.
  // The useEffect for event listeners must NOT have hoveredSubpage in its dependencies,
  // otherwise event listeners get re-registered on every hover, causing DOM flicker.
  // The ref is updated synchronously and read by the event handlers.
  const [hoveredSubpage, setHoveredSubpage] = useState<{
    element: HTMLElement
    id: string
    title: string
    nodePos: number
  } | null>(null)
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null)
  const subpageHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoveredSubpageIdRef = useRef<string | null>(null)
  const hoveredSubpageElRef = useRef<HTMLElement | null>(null)

  // Keep ref in sync with state (synchronous update in render)
  hoveredSubpageIdRef.current = hoveredSubpage?.id ?? null

  useEffect(() => {
    const updatePointerPos = (x: number, y: number) => {
      lastPointerPosRef.current = { x, y }
      ;(window as unknown as { _lastMouseX?: number })._lastMouseX = x
      ;(window as unknown as { _lastMouseY?: number })._lastMouseY = y
    }

    const onPointerMove = (e: PointerEvent) => updatePointerPos(e.clientX, e.clientY)
    const onMouseMove = (e: MouseEvent) => updatePointerPos(e.clientX, e.clientY)

    let resyncRaf: number | null = null
    const scheduleHoverResync = (event?: Event) => {
      // Never dispatch synthetic hover resync during zoom (Ctrl/Cmd + wheel).
      // Zooming shifts element positions without the mouse moving, which would
      // cause block detection to pick a different block and close open menus.
      if (event instanceof WheelEvent && (event.ctrlKey || event.metaKey)) {
        return
      }
      if (resyncRaf != null) return
      resyncRaf = window.requestAnimationFrame(() => {
        resyncRaf = null

        const fallbackX = (window as unknown as { _lastMouseX?: number })._lastMouseX
        const fallbackY = (window as unknown as { _lastMouseY?: number })._lastMouseY
        const point = lastPointerPosRef.current ?? (
          typeof fallbackX === 'number' && typeof fallbackY === 'number'
            ? { x: fallbackX, y: fallbackY }
            : null
        )
        if (!point) return

        const syntheticMouseMove = new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          clientX: point.x,
          clientY: point.y,
        })
        document.dispatchEvent(syntheticMouseMove)

        const syntheticPointerMove = new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientX: point.x,
          clientY: point.y,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
        })
        document.dispatchEvent(syntheticPointerMove)

        window.dispatchEvent(new CustomEvent('cs-hover-resync', {
          detail: { x: point.x, y: point.y, reason: 'scroll' },
        }))
      })
    }

    const wheelOptions: AddEventListenerOptions = { capture: true, passive: true }
    window.addEventListener('pointermove', onPointerMove, true)
    window.addEventListener('mousemove', onMouseMove, true)
    window.addEventListener('scroll', scheduleHoverResync, true)
    document.addEventListener('scroll', scheduleHoverResync, true)
    window.addEventListener('wheel', scheduleHoverResync, wheelOptions)

    return () => {
      if (resyncRaf != null) {
        window.cancelAnimationFrame(resyncRaf)
      }
      window.removeEventListener('pointermove', onPointerMove, true)
      window.removeEventListener('mousemove', onMouseMove, true)
      window.removeEventListener('scroll', scheduleHoverResync, true)
      document.removeEventListener('scroll', scheduleHoverResync, true)
      window.removeEventListener('wheel', scheduleHoverResync, wheelOptions)
    }
  }, [])

  useEffect(() => {
    const setPrimaryPointerDown = (down: boolean) => {
      const root = document.documentElement
      if (down) root.dataset.csPrimaryPointerDown = 'true'
      else delete root.dataset.csPrimaryPointerDown
      ;(window as any).__csPrimaryPointerDown = down
    }

    const handlePointerDown = (event: MouseEvent | PointerEvent) => {
      if ('button' in event && event.button !== 0) return
      setPrimaryPointerDown(true)
    }
    const handlePointerUp = () => {
      setPrimaryPointerDown(false)
    }

    window.addEventListener('mousedown', handlePointerDown, true)
    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('mouseup', handlePointerUp, true)
    window.addEventListener('pointerup', handlePointerUp, true)
    window.addEventListener('dragstart', handlePointerUp, true)
    window.addEventListener('dragend', handlePointerUp, true)
    window.addEventListener('drop', handlePointerUp, true)
    window.addEventListener('blur', handlePointerUp)

    return () => {
      window.removeEventListener('mousedown', handlePointerDown, true)
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('mouseup', handlePointerUp, true)
      window.removeEventListener('pointerup', handlePointerUp, true)
      window.removeEventListener('dragstart', handlePointerUp, true)
      window.removeEventListener('dragend', handlePointerUp, true)
      window.removeEventListener('drop', handlePointerUp, true)
      window.removeEventListener('blur', handlePointerUp)
      setPrimaryPointerDown(false)
    }
  }, [])

  // Create extensions array once per component instance to avoid TipTap duplicate warning
  const extensions = useMemo(() => [
    ...dedupeExtensions([
      ...baseExtensions,
      Placeholder.configure({
        placeholder,
        emptyEditorClass: 'is-editor-empty',
      }),
    ]),
  ], [placeholder, EDITOR_SCHEMA_DEV_VERSION])

  const editor = useEditor({
    extensions,
    content: initialContent || '<p></p>',
    editorProps: {
      attributes: {
        class: 'tiptap-editor', 'aria-label':'Editable journal', role:'textbox', 'aria-multiline':'true',
        spellcheck: 'false',
        style: `
          min-height: 400px;
          outline: none;
          font-family: Satoshi, Inter Variable, system-ui;
          font-size: 17.5px;
          font-weight: 400;
          line-height: 1.5rem;
          color: #2C2F2E;
          padding-left: 0;
          padding-right: 0;
          box-sizing: border-box;
        `.replace(/\s+/g, ' ').trim(),
      },
      // Preserve inline styles when pasting HTML - convert rgb() to hex for consistency
      transformPastedHTML(html) {
        const result = html.replace(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/gi, (_, r, g, b) => {
          const toHex = (n: string) => parseInt(n, 10).toString(16).padStart(2, '0')
          return `#${toHex(r)}${toHex(g)}${toHex(b)}`
        })
        return result
      },
      handleDOMEvents: {
        copy: (view, event) => {
          try {
            const dbg = (window as any).__CS_COPY_DEBUG__
            const { from, to, empty } = view.state.selection
            if (empty) return false

            let slice = view.state.doc.slice(from, to)
            const $from = view.state.selection.$from
            const $to = view.state.selection.$to

            // Remove trailing empty paragraphs from slice (browser artifact from triple-click)
            const paragraphType = view.state.schema.nodes.paragraph
            const contentNodes: any[] = []
            slice.content.forEach(node => contentNodes.push(node))

            // Strip trailing empty paragraphs
            while (contentNodes.length > 0 &&
                   contentNodes[contentNodes.length - 1].type === paragraphType &&
                   contentNodes[contentNodes.length - 1].content.size === 0) {
              contentNodes.pop()
            }

            // Recreate slice if we removed nodes
            if (contentNodes.length !== slice.content.childCount) {
              slice = new Slice(
                Fragment.from(contentNodes),
                slice.openStart,
                slice.openEnd
              )
            }

            const markCounts: Record<string, number> = {}
            let hasCodeNode = false
            let hasCopyHighlight = false
            let hasQuote = false
            let hasSpecialParagraph = false // bullet, outline, todo, quote
            let hasHeading = false

            // Check the parent node of the selection (important for partial selections
            // where the slice doesn't contain the block node itself)
            const parentNode = $from.parent
            if (parentNode.type.name === 'paragraph') {
              const kind = parentNode.attrs.kind
              if (kind === 'quote') {
                hasQuote = true
                hasSpecialParagraph = true
              } else if (kind === 'bullet' || kind === 'outline' || kind === 'todo') {
                hasSpecialParagraph = true
              }
            }
            if (parentNode.type.name === 'heading') {
              hasHeading = true
            }

            slice.content.descendants((node) => {
              if (node.type.name === 'code') {
                hasCodeNode = true
              }
              // Check if any paragraph has special formatting
              if (node.type.name === 'paragraph') {
                const kind = node.attrs.kind
                if (kind === 'quote') {
                  hasQuote = true
                  hasSpecialParagraph = true
                } else if (kind === 'bullet' || kind === 'outline' || kind === 'todo') {
                  hasSpecialParagraph = true
                }
              }
              // Check for headings
              if (node.type.name === 'heading') {
                hasHeading = true
              }

              if (!node.isText) return
              for (const m of node.marks) {
                markCounts[m.type.name] = (markCounts[m.type.name] || 0) + 1
                if (m.type.name === 'copyHighlight') {
                  hasCopyHighlight = true
                }
              }
            })

            const hasTextAppearance = Boolean(markCounts.textAppearance)
            const hasBold = Boolean(markCounts.bold)
            const hasItalic = Boolean(markCounts.italic)
            const hasStrike = Boolean(markCounts.strike)
            const hasAnyMark = Object.keys(markCounts).length > 0

            // Check if selection covers the FULL content of the block
            // If not, we should strip block-level formatting (quote, bullet, heading, etc.)
            const parentStart = $from.start($from.depth)
            const parentEnd = $from.end($from.depth)

            // Check if $from and $to are in the same block
            const sameBlock = $from.sameParent($to)

            // For single block: must select entire content
            // For multi-block: first block must start at beginning (full first block selected)
            const isFullBlockSelection = sameBlock
              ? ($from.parentOffset === 0 && $to.parentOffset === parentNode.content.size)
              : ($from.parentOffset === 0) // Multi-block selection starting at block beginning

            // For special blocks (quotes, bullets, headings), only preserve block formatting
            // if the ENTIRE content is selected
            const shouldStripBlockFormatting = (hasSpecialParagraph || hasHeading) && !isFullBlockSelection

            // Check if selection covers the FULL copyHighlight mark
            // If partial, we should strip the copyHighlight mark
            let isFullCopyHighlightSelection = false
            let shouldStripCopyHighlight = false
            if (hasCopyHighlight) {
              // Find the copyHighlight mark boundaries in the parent
              const copyHighlightMarkType = view.state.schema.marks.copyHighlight
              let copyHighlightStart = -1
              let copyHighlightEnd = -1

              // Iterate through the parent's children to find copyHighlight boundaries
              let offset = parentStart
              parentNode.forEach((child) => {
                const childEnd = offset + child.nodeSize
                const hasCHMark = child.marks?.some((m: any) => m.type === copyHighlightMarkType)
                if (hasCHMark) {
                  if (copyHighlightStart === -1) copyHighlightStart = offset
                  copyHighlightEnd = childEnd
                }
                offset = childEnd
              })

              // Selection must be EXACTLY the copyHighlight, not more
              // Also must be within the same block (sameBlock) to preserve the mark
              // Allow from <= copyHighlightStart (can start before) and to >= copyHighlightEnd (can extend to end of paragraph)
              // BUT only if the selection is contained within the same paragraph
              const selectionContainsCopyHighlight = from <= copyHighlightStart && to >= copyHighlightEnd
              const selectionIsOnlyCopyHighlight = selectionContainsCopyHighlight && sameBlock &&
                // Check if there's no other content in the paragraph besides the copyHighlight
                (parentNode.content.size === (copyHighlightEnd - copyHighlightStart))

              isFullCopyHighlightSelection = selectionIsOnlyCopyHighlight
              shouldStripCopyHighlight = hasCopyHighlight && !isFullCopyHighlightSelection
            }

            // Detect Codefeld (inline code node) selection
            // Kopierfeld is an inline node, so we need to check if the slice contains it
            // or if the selection is inside one
            const codeNodeType = view.state.schema.nodes.code

            // Check if slice contains a complete code node
            let sliceCodeNode: any = null
            slice.content.descendants((node) => {
              if (node.type.name === 'code' && !sliceCodeNode) {
                sliceCodeNode = node
              }
            })

            // Check if selection spans a code node (Kopierfeld)
            // We need to check if there's a code node in the document at this position
            const findCodeNodeInSelection = (): { node: any, pos: number, start: number, end: number } | null => {
              if (!codeNodeType) return null

              let foundCode: { node: any, pos: number, start: number, end: number } | null = null

              // Use nodesBetween to find any code node that the selection touches
              view.state.doc.nodesBetween(from, to, (node, pos) => {
                if (node.type === codeNodeType && !foundCode) {
                  const nodeEnd = pos + node.nodeSize
                  foundCode = {
                    node,
                    pos,
                    start: pos + 1, // +1 to get inside the node
                    end: nodeEnd - 1 // -1 to get inside the node
                  }
                }
              })
              return foundCode
            }

            const codeAtSelection = findCodeNodeInSelection()
            const isInsideSameCodeNode = Boolean(codeAtSelection)
            const hasCodeContext = hasCodeNode || isInsideSameCodeNode

            // Check if selection covers the FULL Codefeld content
            let isFullCodefeldSelection = false
            let shouldStripCodefeldFormatting = false
            if (codeAtSelection) {
              const codefeldContentSize = codeAtSelection.node.content.size
              // Check if selection CONTAINS the full codefeld (from <= start and to >= end)
              // This allows for triple-click which selects the whole paragraph plus trailing content
              const selectionContainsFullCodefeld = from <= codeAtSelection.start && to >= codeAtSelection.end

              // Check if the codefeld is the ONLY meaningful content in the selection
              // by checking if the parent paragraph only contains this code node
              const parentOfCode = view.state.doc.resolve(codeAtSelection.pos).parent
              const codefeldIsOnlyContent = parentOfCode.content.childCount === 1 &&
                                            parentOfCode.content.firstChild?.type.name === 'code'

              // Check if the slice contains any OTHER meaningful content beyond the codefeld
              // (i.e., paragraphs with actual text content, not just empty paragraphs)
              let sliceHasOtherContent = false
              slice.content.forEach((node: any) => {
                if (node.type.name === 'paragraph') {
                  // Check if paragraph has content that's NOT from the codefeld
                  if (node.content.size > 0) {
                    // Check if it's NOT the codefeld paragraph
                    let hasCodeChild = false
                    node.content.forEach((child: any) => {
                      if (child.type.name === 'code') hasCodeChild = true
                    })
                    if (!hasCodeChild) {
                      sliceHasOtherContent = true
                    }
                  }
                } else if (node.type.name !== 'code' && node.content?.size > 0) {
                  sliceHasOtherContent = true
                }
              })

              isFullCodefeldSelection = selectionContainsFullCodefeld && codefeldIsOnlyContent && !sliceHasOtherContent
              shouldStripCodefeldFormatting = !isFullCodefeldSelection && !sliceHasOtherContent

            }

            // Targeted fixes:
            // - Codefeld: browser path can drop the wrapper (span[data-code]/<code>), causing paste to become plain text
            // - copyHighlight: browser path can drop data-copy-highlight, leaving only inline color
            // - code + textAppearance: browser path can drop textAppearance wrapper
            // - Quotes/special paragraphs with formatting: browser path can drop marks like bold/italic/strike
            // - Partial selection of special blocks: strip block formatting, keep only inline marks
            // - Full selection of special blocks: always use schema override to preserve block formatting
            // Force ProseMirror schema serialization into the clipboard.
            const needsSchemaOverride = hasCodeContext || hasCopyHighlight || (hasCodeNode && hasTextAppearance) || ((hasQuote || hasSpecialParagraph || hasHeading) && hasAnyMark) || shouldStripBlockFormatting || hasSpecialParagraph || hasHeading

            if (needsSchemaOverride) {
              if (!event.clipboardData) return false

              const serializer = DOMSerializer.fromSchema(view.state.schema)
              const wrapper = document.createElement('div')

              if (codeNodeType && codeAtSelection && isFullCodefeldSelection) {
                // Full Codefeld selection - serialize ONLY the code node, not trailing empty paragraphs
                wrapper.appendChild(serializer.serializeNode(codeAtSelection.node, { document }))
              } else if (shouldStripCodefeldFormatting) {
                // For partial selection inside a Codefeld, strip the Codefeld wrapper
                // and just paste as plain text with marks preserved
                wrapper.appendChild(serializer.serializeFragment(slice.content, { document }))
              } else if (shouldStripCopyHighlight) {
                // For partial selection of copyHighlight, strip the copyHighlight mark
                // but preserve other inline marks (bold, italic, colors, etc.)
                const copyHighlightMarkType = view.state.schema.marks.copyHighlight
                const strippedContent: any[] = []

                slice.content.forEach((node: any) => {
                  if (node.isText && node.marks?.length > 0) {
                    // Remove copyHighlight mark but keep other marks
                    const filteredMarks = node.marks.filter((m: any) => m.type !== copyHighlightMarkType)
                    if (filteredMarks.length > 0) {
                      strippedContent.push(node.mark(filteredMarks))
                    } else {
                      strippedContent.push(node.mark([]))
                    }
                  } else {
                    strippedContent.push(node)
                  }
                })

                const strippedFragment = Fragment.from(strippedContent)
                wrapper.appendChild(serializer.serializeFragment(strippedFragment, { document }))
              } else if (hasCopyHighlight && isFullCopyHighlightSelection) {
                // For FULL copyHighlight selection, ensure the mark is preserved
                // The slice.content should already have the marks, just serialize it
                wrapper.appendChild(serializer.serializeFragment(slice.content, { document }))
              } else if (shouldStripBlockFormatting) {
                // For partial selection of special blocks, convert to plain paragraph
                // but preserve inline marks (bold, italic, colors, etc.)
                const paragraphType = view.state.schema.nodes.paragraph
                const newContent: any[] = []

                slice.content.forEach((node: any) => {
                  if (node.type.name === 'paragraph' || node.type.name === 'heading') {
                    // Create a plain paragraph with kind='text' but preserve inline content with marks
                    const plainPara = paragraphType.create({ kind: 'text' }, node.content)
                    newContent.push(plainPara)
                  } else {
                    newContent.push(node)
                  }
                })

                const strippedFragment = Fragment.from(newContent)
                wrapper.appendChild(serializer.serializeFragment(strippedFragment, { document }))
              } else if (isFullBlockSelection && sameBlock && (hasSpecialParagraph || hasHeading)) {
                // For SINGLE block full selection, wrap the inline content in the parent node
                // because the slice might not contain the block wrapper (open slice)
                const wrappedNode = parentNode.type.create(parentNode.attrs, slice.content)
                wrapper.appendChild(serializer.serializeNode(wrappedNode, { document }))
              } else {
                // Multi-block selection or normal case: slice already contains block nodes
                wrapper.appendChild(serializer.serializeFragment(slice.content, { document }))
              }

              const html = wrapper.innerHTML
              const text = slice.content.textBetween(0, slice.content.size, '\n\n')

              event.clipboardData.setData('text/html', html)
              event.clipboardData.setData('text/plain', text)
              event.preventDefault()

              return true
            }
          } catch (err) {
            // Ignore and let ProseMirror handle default copy.
          }

          // Return false so ProseMirror performs the real copy.
          return false
        },

        paste: (view, event) => {
          const dbg = (window as any).__CS_COPY_DEBUG__
          try {
            const html = event.clipboardData?.getData('text/html') || ''
            const text = event.clipboardData?.getData('text/plain') || ''

            if (dbg) {
              // debug disabled
            }
          } catch {
            // ignore
          }
          return false
        },
      },
      // Disable ProseMirror's built-in drop handler for widget nodes
      // We handle block reordering ourselves with custom drop indicator
      handleDrop: (view, event, slice, moved) => {
        const movedType = slice.content.firstChild?.type.name
        if (moved && movedType && ['copyBox', 'hinweis', 'trennstrich', 'callout', 'formulaBox', 'countdown', 'fileManager'].includes(movedType)) {
          // Return true to prevent ProseMirror's default drop behavior
          return true
        }
        // Let ProseMirror handle other drops (text, etc.)
        return false
      },
    },
    onCreate: ({ editor }) => {
      // If the initial selection is a NodeSelection on the first atom node (e.g. a widget),
      // move to the first available text cursor so the widget doesn't appear selected on load.
      const { selection, doc, tr } = editor.state
      if (selection instanceof NodeSelection && selection.from === 0) {
        // Walk the document to find the first text-cursor position after the atom
        let resolved = false
        doc.descendants((node, pos) => {
          if (resolved) return false
          if (node.isTextblock) {
            // Place cursor at the start of the first text block
            const textPos = pos + 1
            try {
              const newSel = TextSelection.create(doc, textPos)
              editor.view.dispatch(tr.setSelection(newSel))
              resolved = true
            } catch {
              // ignore
            }
            return false
          }
        })
      }
      onUpdate?.(editor as Editor)
    },
    onUpdate: ({ editor }) => {
      onUpdate?.(editor as Editor)
    },
    onSelectionUpdate: ({ editor }) => {
      onSelectionUpdate?.(editor as Editor)
    },
    immediatelyRender: false,
  }, [extensions, EDITOR_SCHEMA_DEV_VERSION])



  // Expose editor globally for drag-drop handling
  useEffect(() => {
    if (editor) {
      (window as unknown as { tiptapEditor?: typeof editor }).tiptapEditor = editor
      // Set editor element for CopyHighlightOverlay
      setEditorElement(editor.view.dom as HTMLElement)
    }
    return () => {
      (window as unknown as { tiptapEditor?: typeof editor }).tiptapEditor = undefined
      setEditorElement(null)
    }
  }, [editor])

  // Ensure consumers get the editor instance as soon as it's available.
  // NOTE: Intentionally not including onUpdate in deps - we only want to call it once
  // when editor becomes available, not every time the callback reference changes.
  useEffect(() => {
    if (!editor) return
    onUpdate?.(editor as Editor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  // Keep Mod+A stable inside editor (avoid brief native page-selection flash/collapse)
  useEffect(() => {
    if (!editor) return

    const root = editor.view.dom as HTMLElement
    let suppressSelectionTimer: number | null = null

    const applyWidgetSelectionSuppress = (durationMs = 260) => {
      const until = Date.now() + durationMs
      ;(window as any).__csSuppressWidgetSelectionUntil = until
      document.documentElement.dataset.suppressWidgetSelection = 'true'

      if (suppressSelectionTimer !== null) {
        window.clearTimeout(suppressSelectionTimer)
      }

      suppressSelectionTimer = window.setTimeout(() => {
        suppressSelectionTimer = null
        if (Number((window as any).__csSuppressWidgetSelectionUntil ?? 0) <= Date.now()) {
          delete document.documentElement.dataset.suppressWidgetSelection
        }
      }, durationMs + 40)
    }

    const clearDomSelectionImmediately = () => {
      try {
        const domSelection = window.getSelection?.()
        if (domSelection && domSelection.rangeCount > 0) {
          domSelection.removeAllRanges()
        }
      } catch {
        // ignore
      }
    }

    const collapseEditorSelectionAtPointer = (event: MouseEvent) => {
      try {
        const coordsPos = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })
        const fallbackPos = editor.state.selection.to
        const nextPos = typeof coordsPos?.pos === 'number'
          ? Math.max(0, Math.min(editor.state.doc.content.size, coordsPos.pos))
          : fallbackPos
        const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, nextPos))
        editor.view.dispatch(tr)
      } catch {
        // ignore
      }
    }

    const onEditorKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const isModA = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'a'
      if (!isModA) return

      const target = event.target as HTMLElement | null
      if (target && !root.contains(target)) return

      event.preventDefault()
      event.stopPropagation()

      editor.chain().focus().selectAll().run()
    }

    const onEditorMouseDownCapture = (event: MouseEvent) => {
      if (event.defaultPrevented) return
      if (event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return

      const target = event.target as HTMLElement | null
      if (target && !root.contains(target)) return

      const selection = editor.state.selection
      const hasMarkedSelection =
        selection instanceof AllSelection ||
        selection instanceof NodeSelection ||
        !selection.empty
      if (!hasMarkedSelection) return

      applyWidgetSelectionSuppress(260)
      clearDomSelectionImmediately()
      collapseEditorSelectionAtPointer(event)
    }

    root.addEventListener('keydown', onEditorKeyDown, true)
    root.addEventListener('mousedown', onEditorMouseDownCapture, true)
    return () => {
      root.removeEventListener('keydown', onEditorKeyDown, true)
      root.removeEventListener('mousedown', onEditorMouseDownCapture, true)
      if (suppressSelectionTimer !== null) {
        window.clearTimeout(suppressSelectionTimer)
      }
    }
  }, [editor])

  // Debug switches for heading flicker analysis (toggle via DevTools globals).
  useEffect(() => {
    if (!editor) return

    const root = editor.view.dom as HTMLElement

    const syncDebugClasses = () => {
      const noTransition = typeof window !== 'undefined' && window.__csHeadingDebugNoTransition === true
      const showHitboxes = typeof window !== 'undefined' && window.__csHeadingDebugShowHitboxes === true
      root.classList.toggle('cs-heading-debug-no-transition', noTransition)
      root.classList.toggle('cs-heading-debug-hitboxes', showHitboxes)
    }

    syncDebugClasses()
    const timer = window.setInterval(syncDebugClasses, 250)

    return () => {
      window.clearInterval(timer)
      root.classList.remove('cs-heading-debug-no-transition')
      root.classList.remove('cs-heading-debug-hitboxes')
    }
  }, [editor])

  // Suppress a brief native caret flash when clicking in the editor's left padding
  // and the clicked line starts with a CopyWrap/CodeInline node.
  useEffect(() => {
    if (!editor) return

    const view = editor.view
    const CLICK_MOVE_CANCEL_PX = 4
    let pendingPaddingClick: {
      startX: number
      startY: number
      blockStart: number
    } | null = null

    const getPaddingLeftPx = () => {
      try {
        const cs = window.getComputedStyle(view.dom as HTMLElement)
        const v = Number.parseFloat(cs.paddingLeft || '0')
        return Number.isFinite(v) ? v : 0
      } catch {
        return 0
      }
    }

    const findTextblockDepth = ($pos: any) => {
      for (let d = $pos.depth; d >= 0; d -= 1) {
        if ($pos.node(d)?.isTextblock) return d
      }
      return -1
    }

    const logPointerPadDiag = (_stage: string, _data?: Record<string, unknown>) => {}

    const onPointerDownCapture = (event: PointerEvent) => {
      if (event.defaultPrevented) return
      if (event.button !== 0) return
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return

      const root = view.dom as HTMLElement
      const targetNode = event.target as globalThis.Node | null
      if (!targetNode || !root.contains(targetNode)) return

      const rect = root.getBoundingClientRect()
      const paddingLeft = getPaddingLeftPx()

      // Only care about clicks inside the left padding area.
      if (event.clientX >= rect.left + paddingLeft) return
      if (event.clientX < rect.left - 2) return
      if (event.clientY < rect.top - 2 || event.clientY > rect.bottom + 2) return

      // Resolve document position using the *content edge* x for a stable hit,
      // not the raw click x inside the padding.
      const coords = view.posAtCoords({ left: rect.left + paddingLeft + 1, top: event.clientY })
      if (!coords) return

      const { state } = view
      const $pos = state.doc.resolve(coords.pos)
      const depth = findTextblockDepth($pos)
      if (depth < 0) return

      const block = $pos.node(depth)
      const first = block?.firstChild
      if (!first) return
      if (first.type?.name !== 'code') return

      const blockStart = $pos.start(depth)
      pendingPaddingClick = {
        startX: event.clientX,
        startY: event.clientY,
        blockStart,
      }
      logPointerPadDiag('pending-padding-click-set', {
        x: event.clientX,
        y: event.clientY,
        blockStart,
        targetTag: targetNode instanceof HTMLElement ? targetNode.tagName : null,
        isDragHandleTarget: targetNode instanceof HTMLElement ? Boolean(targetNode.closest('[data-drag-handle]')) : false,
      })
    }

    const onPointerMoveCapture = (event: PointerEvent) => {
      if (!pendingPaddingClick) return
      const movedDistance = Math.hypot(event.clientX - pendingPaddingClick.startX, event.clientY - pendingPaddingClick.startY)
      if (movedDistance >= CLICK_MOVE_CANCEL_PX) {
        pendingPaddingClick = null
      }
    }

    const onPointerUpCapture = () => {
      if (!pendingPaddingClick) return
      const { blockStart } = pendingPaddingClick
      pendingPaddingClick = null

      const { state } = view
      if (state.selection.empty && state.selection.from === blockStart) {
        logPointerPadDiag('pending-padding-click-focus-only', {
          blockStart,
          selectionFrom: state.selection.from,
          scrollY: window.scrollY,
          rootScrollTop: document.documentElement.scrollTop,
        })
        view.focus()
        return
      }

      logPointerPadDiag('pending-padding-click-scrollIntoView', {
        blockStart,
        selectionFrom: state.selection.from,
        selectionTo: state.selection.to,
        scrollYBefore: window.scrollY,
        rootScrollTopBefore: document.documentElement.scrollTop,
      })
      view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, blockStart)).scrollIntoView())
      logPointerPadDiag('pending-padding-click-scrollIntoView-after', {
        blockStart,
        scrollYAfter: window.scrollY,
        rootScrollTopAfter: document.documentElement.scrollTop,
      })
      view.focus()
    }

    // Capture on document so we run before ProseMirror's own DOM handlers.
    document.addEventListener('pointerdown', onPointerDownCapture, true)
    document.addEventListener('pointermove', onPointerMoveCapture, true)
    document.addEventListener('pointerup', onPointerUpCapture, true)
    document.addEventListener('pointercancel', onPointerUpCapture, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDownCapture, true)
      document.removeEventListener('pointermove', onPointerMoveCapture, true)
      document.removeEventListener('pointerup', onPointerUpCapture, true)
      document.removeEventListener('pointercancel', onPointerUpCapture, true)
      pendingPaddingClick = null
    }
  }, [editor])

  // Prevent between-line right-side clicks from landing at start of next line.
  useEffect(() => {
    if (!editor) return

    const view = editor.view
    const LEFT_INTENT_SLOP_PX = 40
    const LINE_START_SLOP_PX = 24

    const findTextblockDepth = ($pos: any) => {
      for (let d = $pos.depth; d >= 0; d -= 1) {
        if ($pos.node(d)?.isTextblock) return d
      }
      return -1
    }

    const resolveNearestTextblock = (doc: any, centerPos: number, limit = 24) => {
      for (let offset = 0; offset <= limit; offset += 1) {
        const probe = offset === 0 ? [centerPos] : [centerPos - offset, centerPos + offset]
        for (const rawPos of probe) {
          if (rawPos < 0 || rawPos > doc.content.size) continue
          try {
            const $try = doc.resolve(rawPos)
            const depth = findTextblockDepth($try)
            if (depth >= 0) return { $pos: $try, depth, pos: rawPos }
          } catch {
            // ignore
          }
        }
      }
      return null
    }

    const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

    const getPaddingRightPx = () => {
      try {
        const cs = window.getComputedStyle(view.dom as HTMLElement)
        const v = Number.parseFloat(cs.paddingRight || '0')
        return Number.isFinite(v) ? v : 0
      } catch {
        return 0
      }
    }

    const scorePosAgainstY = (pos: number, y: number) => {
      try {
        const rect = view.coordsAtPos(pos)
        return Math.abs(((rect.top + rect.bottom) / 2) - y)
      } catch {
        return Number.POSITIVE_INFINITY
      }
    }

    const findVisualLineEnd = (lineStartPos: number, docSize: number) => {
      try {
        const baseRect = view.coordsAtPos(lineStartPos)
        let lastPos = lineStartPos
        for (let pos = lineStartPos; pos < docSize; pos += 1) {
          const nextPos = pos + 1
          const nextRect = view.coordsAtPos(nextPos)
          if (Math.abs(nextRect.top - baseRect.top) >= 2) break
          lastPos = nextPos
        }
        return lastPos
      } catch {
        return lineStartPos
      }
    }

    const handleMouseDownCapture = (event: MouseEvent) => {
      if (event.defaultPrevented) return
      if (event.button !== 0) return
      if (event.detail !== 1) return
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return

      const root = view.dom as HTMLElement
      const targetNode = event.target as HTMLElement | null
      if (targetNode?.closest("[data-dropdown]")) return

      const rect = root.getBoundingClientRect()
      const paddingLeft = (() => {
        try {
          const cs = window.getComputedStyle(view.dom as HTMLElement)
          const v = Number.parseFloat(cs.paddingLeft || '0')
          return Number.isFinite(v) ? v : 0
        } catch {
          return 0
        }
      })()
      const paddingRight = getPaddingRightPx()
      const contentLeft = rect.left + paddingLeft
      const contentRight = rect.right - paddingRight

      const isInsideEditorBand =
        event.clientX >= contentLeft - 2 &&
        event.clientX <= contentRight + 2 &&
        event.clientY >= rect.top - 2 &&
        event.clientY <= rect.bottom + 2

      if (!targetNode && !isInsideEditorBand) return
      if (targetNode && !root.contains(targetNode) && !isInsideEditorBand) return

      if (
        targetNode && (
          targetNode.closest('[data-drag-handle]') ||
          targetNode.closest('.formelbox-wrapper') ||
          targetNode.closest('.copybox-wrapper') ||
          targetNode.closest('.codebox-wrapper') ||
          targetNode.closest('.toc-wrapper') ||
          targetNode.closest('.countdown-wrapper') ||
          targetNode.closest('.filemanager-wrapper')
        )
      ) {
        return
      }

      if (event.clientX < contentLeft - 2 || event.clientX > contentRight + 2) return
      if (event.clientY < rect.top - 2 || event.clientY > rect.bottom + 2) return

      const clickX = clamp(event.clientX, contentLeft + 1, contentRight - 1)
      const clickedCoords = view.posAtCoords({ left: clickX, top: event.clientY })
      if (!clickedCoords) return

      const { state } = view
      const clickedPos = Math.max(0, Math.min(state.doc.content.size, clickedCoords.pos))
      const resolvedClick = (() => {
        try {
          const $clicked = state.doc.resolve(clickedPos)
          const depth = findTextblockDepth($clicked)
          if (depth >= 0) return { $pos: $clicked, depth, source: 'direct' as const }
        } catch {
          // ignore
        }
        const nearest = resolveNearestTextblock(state.doc, clickedPos, 28)
        if (!nearest) return null
          return { $pos: nearest.$pos, depth: nearest.depth }
      })()

        if (!resolvedClick) return

      const $clicked = resolvedClick.$pos
      const blockDepth = resolvedClick.depth

      const blockStart = $clicked.start(blockDepth)
      const blockEnd = $clicked.end(blockDepth)
      const hasRightIntent = event.clientX > contentLeft + LEFT_INTENT_SLOP_PX
      const isVisualLineStartPlacement = (() => {
        if (clickedPos <= 0) return false
        try {
          const caretRect = view.coordsAtPos(clickedPos)
          const prevRect = view.coordsAtPos(clickedPos - 1)
          const nearLeft = caretRect.left <= contentLeft + LINE_START_SLOP_PX
          const prevOnDifferentLine = Math.abs(prevRect.top - caretRect.top) >= 2
          return nearLeft && prevOnDifferentLine
        } catch {
          return false
        }
      })()

      if (!isVisualLineStartPlacement || !hasRightIntent) return

      const candidates: number[] = []
      const addCandidate = (pos: number) => {
        if (pos < 0 || pos > state.doc.content.size) return
        if (!candidates.includes(pos)) candidates.push(pos)
      }

      if (clickedPos > 0) {
        addCandidate(clickedPos - 1)
      }
      const currentLineEnd = findVisualLineEnd(clickedPos, state.doc.content.size)
      if (currentLineEnd > clickedPos) addCandidate(currentLineEnd)
      if (candidates.length === 0 && blockEnd > blockStart && blockEnd !== clickedPos) {
        addCandidate(blockEnd)
      }
      if (candidates.length === 0) return

      const targetPos = candidates.reduce((best, current) => {
        const bestScore = scorePosAgainstY(best, event.clientY)
        const currentScore = scorePosAgainstY(current, event.clientY)
        return currentScore < bestScore ? current : best
      }, candidates[0])

      // Prevent the browser from setting its own DOM selection at the wrong position.
      // Without this, ProseMirror's selectionchange observer reads the browser's stale
      // DOM selection ~1s later and resets our correction (readDOMChange → onSelectionChange).
      event.preventDefault()
      event.stopPropagation()

      // Set ProseMirror selection directly — since we prevented default, the browser
      // never establishes a competing DOM selection.
      requestAnimationFrame(() => {
        try {
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, targetPos)).scrollIntoView())
          view.focus()
        } catch {
          // ignore
        }
      })

      // Handle drag-to-select: since we prevented default, the browser won't do
      // native text selection. We track mousemove ourselves and update ProseMirror selection.
      const anchorPos = targetPos
      let isDragging = false

      const handleDragMove = (ev: MouseEvent) => {
        isDragging = true
        const moveCoords = view.posAtCoords({ left: ev.clientX, top: ev.clientY })
        if (!moveCoords) return
        const headPos = Math.max(0, Math.min(view.state.doc.content.size, moveCoords.pos))
        const from = Math.min(anchorPos, headPos)
        const to = Math.max(anchorPos, headPos)
        try {
          const sel = TextSelection.create(view.state.doc, anchorPos, headPos)
          view.dispatch(view.state.tr.setSelection(sel))
        } catch {
          // ignore
        }
      }

      const handleDragUp = () => {
        window.removeEventListener('mousemove', handleDragMove, true)
        window.removeEventListener('mouseup', handleDragUp, true)
      }

      window.addEventListener('mousemove', handleDragMove, true)
      window.addEventListener('mouseup', handleDragUp, true)
    }

    document.addEventListener('mousedown', handleMouseDownCapture, true)

    return () => {
      document.removeEventListener('mousedown', handleMouseDownCapture, true)
    }
  }, [editor])

  // Clear widget NodeSelection on margin/page clicks (same behavior as text selection)
  useEffect(() => {
    if (!editor) return

    let suppressSelectionTimer: number | null = null

    const applyWidgetSelectionSuppress = (durationMs = 260) => {
      const until = Date.now() + durationMs
      ;(window as any).__csSuppressWidgetSelectionUntil = until
      document.documentElement.dataset.suppressWidgetSelection = 'true'

      if (suppressSelectionTimer !== null) {
        window.clearTimeout(suppressSelectionTimer)
      }

      suppressSelectionTimer = window.setTimeout(() => {
        suppressSelectionTimer = null
        if (Number((window as any).__csSuppressWidgetSelectionUntil ?? 0) <= Date.now()) {
          delete document.documentElement.dataset.suppressWidgetSelection
        }
      }, durationMs + 40)
    }

    const handlePointerDownCapture = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return

      const sel = editor.state.selection
      if (!(sel instanceof NodeSelection)) return

      const clickedToolbarUi = Boolean(
        target.closest('[data-toolbar]') ||
          target.closest('[data-dropdown]') ||
          target.closest('[data-emoji-picker]') ||
          target.closest('[data-link-input]') ||
          target.closest('[data-page-title-input]') ||
          target.closest('[data-ai-inline-allow-interaction]') ||
          target.closest('[data-ai-inline-allow-focus]') ||
          target.closest('[data-comment-modal-backdrop]') ||
          target.closest('[data-formelbox-dropdown]')
      )
      if (clickedToolbarUi) return

      // Also skip if clicking inside a widget wrapper (these handle their own selection)
      const clickedWidget = Boolean(
        target.closest('.formelbox-wrapper') ||
          target.closest('.copybox-wrapper') ||
          target.closest('.codebox-wrapper') ||
          target.closest('.toc-wrapper') ||
            target.closest('.countdown-wrapper') ||
            target.closest('.filemanager-wrapper')
      )
      if (clickedWidget) return

      const pointerLeft = event.clientX
      const pointerTop = event.clientY
      applyWidgetSelectionSuppress(260)
      try {
        const currentSel = editor.state.selection
        if (currentSel instanceof NodeSelection) {
          const coordsPos = editor.view.posAtCoords({ left: pointerLeft, top: pointerTop })
          const fallbackPos = currentSel.to
          const nextPos = typeof coordsPos?.pos === 'number' ? coordsPos.pos : fallbackPos
          const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, nextPos))
          editor.view.dispatch(tr)
        }
      } catch {
        // ignore
      }
    }

    document.addEventListener('pointerdown', handlePointerDownCapture, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownCapture, true)
      if (suppressSelectionTimer !== null) {
        window.clearTimeout(suppressSelectionTimer)
      }
    }
  }, [editor])

  // Link hover functionality
  useEffect(() => {
    if (!editor) return

    const editorDom = editor.view.dom
    let hoverTimeout: ReturnType<typeof setTimeout> | null = null
    let hideTimeout: ReturnType<typeof setTimeout> | null = null

    const handleMouseOver = (e: Event) => {
      const target = e.target as HTMLElement

      // Check if target is a link or inside a link
      const linkElement = target.tagName === 'A' ? target : target.closest('a')
      if (!linkElement) return

      const href = linkElement.getAttribute('href')
      if (!href) return

      // Clear any pending hide timeout
      if (hideTimeout) {
        clearTimeout(hideTimeout)
        hideTimeout = null
      }

      // Clear existing hover timeout
      if (hoverTimeout) {
        clearTimeout(hoverTimeout)
      }

      // Show hover quickly
      hoverTimeout = setTimeout(() => {
        setHoveredLink({
          element: linkElement as HTMLElement,
          url: href,
          text: linkElement.textContent || href
        })
      }, 100)
    }

    const handleMouseOut = (e: Event) => {
      const target = e.target as HTMLElement
      const relatedTarget = (e as MouseEvent).relatedTarget as HTMLElement

      // Check if we're leaving a link
      const linkElement = target.tagName === 'A' ? target : target.closest('a')
      if (!linkElement) return

      // Check if we're moving to the hover popup, bridge, or staying in link
      if (relatedTarget) {
        const isMovingToPopup = relatedTarget.closest('[data-link-hover-editor]')
        const isMovingToBridge = relatedTarget.closest('[data-link-hover-bridge]')
        const isStillInLink = linkElement.contains(relatedTarget)
        if (isMovingToPopup || isMovingToBridge || isStillInLink) return
      }

      // Clear hover timeout if pending
      if (hoverTimeout) {
        clearTimeout(hoverTimeout)
        hoverTimeout = null
      }

      // Hide after a short delay
      hideTimeout = setTimeout(() => {
        setHoveredLink(null)
      }, 150)
    }

    editorDom.addEventListener('mouseover', handleMouseOver, true)
    editorDom.addEventListener('mouseout', handleMouseOut, true)

    return () => {
      editorDom.removeEventListener('mouseover', handleMouseOver, true)
      editorDom.removeEventListener('mouseout', handleMouseOut, true)
      if (hoverTimeout) clearTimeout(hoverTimeout)
      if (hideTimeout) clearTimeout(hideTimeout)
    }
  }, [editor])

  // Link hover handlers
  const handleLinkEdit = useCallback(() => {
    if (!hoveredLink || !editor) return

    // Find the link position in the document
    const linkElement = hoveredLink.element
    const view = editor.view
    const coords = view.posAtCoords({
      left: linkElement.offsetLeft + linkElement.offsetWidth / 2,
      top: linkElement.offsetTop + linkElement.offsetHeight / 2
    })

    if (!coords) return

    // Select the link and trigger edit mode
    const { state } = view
    const $pos = state.doc.resolve(coords.pos)

    // Find link mark
    const link = $pos.marks().find(mark => mark.type.name === 'link')
    if (!link) return

    // Find link boundaries
    let start = coords.pos
    let end = coords.pos

    // Expand to full link
    while (start > 0 && state.doc.rangeHasMark(start - 1, start, link.type)) {
      start--
    }
    while (end < state.doc.content.size && state.doc.rangeHasMark(end, end + 1, link.type)) {
      end++
    }

    // Select the link
    view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, start, end)))

    // Close hover
    setHoveredLink(null)
  }, [hoveredLink, editor])

  const handleLinkDelete = useCallback(() => {
    if (!hoveredLink || !editor) return

    // Find the link position and remove the link mark
    const linkElement = hoveredLink.element
    const view = editor.view
    const coords = view.posAtCoords({
      left: linkElement.offsetLeft + linkElement.offsetWidth / 2,
      top: linkElement.offsetTop + linkElement.offsetHeight / 2
    })

    if (!coords) return

    // Find and remove link
    const { state } = view
    const $pos = state.doc.resolve(coords.pos)
    const link = $pos.marks().find(mark => mark.type.name === 'link')
    if (!link) return

    let start = coords.pos
    let end = coords.pos

    // Find link boundaries
    while (start > 0 && state.doc.rangeHasMark(start - 1, start, link.type)) {
      start--
    }
    while (end < state.doc.content.size && state.doc.rangeHasMark(end, end + 1, link.type)) {
      end++
    }

    // Remove link mark
    view.dispatch(state.tr.removeMark(start, end, link.type))

    // Close hover
    setHoveredLink(null)
  }, [hoveredLink, editor])

  const handleLinkHoverClose = useCallback(() => {
    setHoveredLink(null)
  }, [])

  // Subpage hover functionality
  useEffect(() => {
    if (!editor) return

    const editorDom = editor.view.dom
    let hoverTimeout: ReturnType<typeof setTimeout> | null = null

    const handleMouseOver = (e: Event) => {
      const target = e.target as HTMLElement

      // Don't show subpage hover if toolbar is open
      if (document.querySelector('[data-toolbar-visible="true"]')) return

      // Check if target is a subpage link or inside one
      const subpageElement = target.closest('.subpage-link') as HTMLElement
      if (!subpageElement) return

      const subpageId = subpageElement.getAttribute('data-subpage-id')
      const subpageTitle = subpageElement.getAttribute('data-subpage-title')
      if (!subpageId || !subpageTitle) return

      // If already showing popup for this element, do nothing (use ref to avoid stale closure)
      if (hoveredSubpageIdRef.current === subpageId) return

      // Clear any pending hide timeout
      if (subpageHideTimeoutRef.current) {
        clearTimeout(subpageHideTimeoutRef.current)
        subpageHideTimeoutRef.current = null
      }

      // Clear existing hover timeout
      if (hoverTimeout) {
        clearTimeout(hoverTimeout)
      }

      // Show hover quickly
      hoverTimeout = setTimeout(() => {
        // Double-check toolbar is still not open before showing
        if (document.querySelector('[data-toolbar-visible="true"]')) return

        // Find the node position in the document
        const rect = subpageElement.getBoundingClientRect()
        const coords = editor.view.posAtCoords({ left: rect.left + 1, top: rect.top + rect.height / 2 })
        if (!coords) return

        // Find the exact node position
        let nodePos = coords.pos
        let node = editor.state.doc.nodeAt(nodePos)

        // If we didn't find it directly, check if we're at the end
        if (!node || node.type.name !== 'subpage') {
          if (nodePos > 0) {
            const $resolved = editor.state.doc.resolve(nodePos)
            if ($resolved.nodeBefore && $resolved.nodeBefore.type.name === 'subpage') {
              nodePos = nodePos - $resolved.nodeBefore.nodeSize
              node = $resolved.nodeBefore
            }
          }
        }

        if (!node || node.type.name !== 'subpage') return

        // Keep background stable while popup is open
        if (hoveredSubpageElRef.current && hoveredSubpageElRef.current !== subpageElement) {
          hoveredSubpageElRef.current.removeAttribute('data-subpage-hover')
        }
        subpageElement.setAttribute('data-subpage-hover', 'true')
        hoveredSubpageElRef.current = subpageElement

        setHoveredSubpage({
          element: subpageElement,
          id: subpageId,
          title: subpageTitle,
          nodePos
        })
      }, 100)
    }

    const handleMouseOut = (e: Event) => {
      const target = e.target as HTMLElement
      const relatedTarget = (e as MouseEvent).relatedTarget as HTMLElement

      // Check if we're leaving a subpage
      const subpageElement = target.closest('.subpage-link') as HTMLElement
      if (!subpageElement) return

      // Check if we're moving to the hover popup, bridge, or staying in subpage
      if (relatedTarget) {
        const isMovingToPopup = relatedTarget.closest('[data-subpage-hover-editor]')
        const isMovingToBridge = relatedTarget.closest('[data-subpage-hover-bridge]')
        const isStillInSubpage = subpageElement.contains(relatedTarget)

        if (isMovingToPopup || isMovingToBridge || isStillInSubpage) {
          return
        }
      }

      // Clear hover timeout if pending
      if (hoverTimeout) {
        clearTimeout(hoverTimeout)
        hoverTimeout = null
      }

      // Hide after a short delay - use ref so popup can cancel it
      subpageHideTimeoutRef.current = setTimeout(() => {
        if (hoveredSubpageElRef.current) {
          hoveredSubpageElRef.current.removeAttribute('data-subpage-hover')
          hoveredSubpageElRef.current = null
        }
        setHoveredSubpage(null)
        subpageHideTimeoutRef.current = null
      }, 150)
    }

    editorDom.addEventListener('mouseover', handleMouseOver, true)
    editorDom.addEventListener('mouseout', handleMouseOut, true)

    return () => {
      editorDom.removeEventListener('mouseover', handleMouseOver, true)
      editorDom.removeEventListener('mouseout', handleMouseOut, true)
      if (hoverTimeout) clearTimeout(hoverTimeout)
      if (subpageHideTimeoutRef.current) clearTimeout(subpageHideTimeoutRef.current)
      if (hoveredSubpageElRef.current) {
        hoveredSubpageElRef.current.removeAttribute('data-subpage-hover')
        hoveredSubpageElRef.current = null
      }
    }
  }, [editor]) // CRITICAL: Do NOT add hoveredSubpage here - causes flicker (see comment above)

  const handleSubpageHoverClose = useCallback(() => {
    if (hoveredSubpageElRef.current) {
      hoveredSubpageElRef.current.removeAttribute('data-subpage-hover')
      hoveredSubpageElRef.current = null
    }
    setHoveredSubpage(null)
  }, [])

  // Expose imperative methods via ref
  useImperativeHandle(ref, () => ({
    startNumberedList: () => {
      if (!editor) return
      // Convert current block to outline level 0
      editor.commands.command(({ tr, state, dispatch }) => {
        const { $from } = state.selection
        const pos = $from.before($from.depth)
        const node = $from.parent
        if (node.type.name !== 'paragraph') return false
        const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
        tr.setNodeMarkup(pos, undefined, { kind: 'outline', level: 0, listId })
        if (dispatch) dispatch(tr)
        return true
      })
      editor.commands.focus()
    },
    startBulletList: () => {
      if (!editor) return
      editor.commands.command(({ tr, state, dispatch }) => {
        const { $from } = state.selection
        const pos = $from.before($from.depth)
        const node = $from.parent
        if (node.type.name !== 'paragraph') return false
        const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
        tr.setNodeMarkup(pos, undefined, { kind: 'bullet', level: 0, listId })
        if (dispatch) dispatch(tr)
        return true
      })
      editor.commands.focus()
    },
    focus: () => {
      editor?.commands.focus()
    },
    getHTML: () => {
      return editor?.getHTML() || ''
    },
    isActive: (name: string, attributes?: Record<string, unknown>) => {
      return editor?.isActive(name, attributes) ?? false
    },
  }), [editor])

  return (
    <>
      {/* Wrapper for scroll-synced popups - position:relative so absolute children scroll with content */}
      <div style={{ position: 'relative', overflow: 'visible' }}>
        <EditorContent editor={editor} />
      </div>

      {/* Link hover editor - portal into the same wrapper layer as Toolbar/LinkInput so glass/backdrop matches */}
      {hoveredLink && editor && editor.view?.dom?.parentElement && typeof document !== 'undefined' &&
        createPortal(
          <LinkHoverEditor
            editor={editor}
            linkElement={hoveredLink.element}
            linkUrl={hoveredLink.url}
            linkText={hoveredLink.text}
            onEdit={handleLinkEdit}
            onDelete={handleLinkDelete}
            onClose={handleLinkHoverClose}
          />,
          editor.view.dom.parentElement
        )}

      {/* Subpage hover editor */}
      {hoveredSubpage && editor && editor.view?.dom?.parentElement && typeof document !== 'undefined' &&
        createPortal(
          <SubpageHoverEditor
            editor={editor}
            subpageElement={hoveredSubpage.element}
            subpageId={hoveredSubpage.id}
            subpageTitle={hoveredSubpage.title}
            nodePos={hoveredSubpage.nodePos}
            onClose={handleSubpageHoverClose}
            onCancelHideTimeout={() => {
              if (subpageHideTimeoutRef.current) {
                clearTimeout(subpageHideTimeoutRef.current)
                subpageHideTimeoutRef.current = null
              }
            }}
          />,
          editor.view.dom.parentElement
        )}

      <CopyHighlightOverlay editorElement={editorElement} />

      <style>{`
        .tiptap-editor {
          outline: none;
          caret-color: #2C2F2E;
          overflow: visible;
        }

        .tiptap-editor p.outline-wiggle-line {
          will-change: transform, background-color;
          animation: outlineWiggleLine 520ms ease;
          border-radius: 6px;
          box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35) inset;
        }

        @keyframes csBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }

        @keyframes outlineWiggleLine {
          0% { transform: translateX(0); background-color: rgba(239, 68, 68, 0); }
          16% { transform: translateX(-10px); background-color: rgba(239, 68, 68, 0.14); }
          32% { transform: translateX(10px); }
          48% { transform: translateX(-7px); }
          64% { transform: translateX(7px); }
          100% { transform: translateX(0); background-color: rgba(239, 68, 68, 0); }
        }

        @keyframes tooltipFadeScale {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .tiptap-editor p,
        .tiptap-editor h1,
        .tiptap-editor h2,
        .tiptap-editor h3,
        .tiptap-editor h4,
        .tiptap-editor h5,
        .tiptap-editor h6 {
          margin: 0;
          position: relative;
          overflow: visible;
        }

        .tiptap-editor::after {
          content: '';
          display: block;
          height: 160px;
        }

        /* Paragraph drag handle */
        .paragraph-drag-handle {
          position: absolute !important;
          top: 0 !important;
          left: -32px !important;
          width: 22px !important;
          height: 26px !important;
          z-index: 15 !important;
        }

        /* Headings: move drag handle further left so it doesn't overlap the fold toggle */
        .tiptap-editor .cs-heading .paragraph-drag-handle {
          left: -76px !important;
        }

        /* TextAppearance mark (color / background / effects) */
        .tiptap-editor span[data-ta-color],
        .tiptap-editor span[data-ta-bg],
        .tiptap-editor span[data-ta-effect] {
          box-decoration-break: clone;
        }

        .tiptap-editor span[data-ta-bg] {
          /* Simple background - no padding, square corners */
        }

        .tiptap-editor span[data-ta-effect='glow'] {
          text-shadow: 0 0 0 currentColor;
          animation: csTextGlow 2.2s ease-in-out infinite;
        }

        @keyframes csTextGlow {
          0%, 100% { text-shadow: 0 0 0 currentColor; }
          50% { text-shadow: 0 0 8px currentColor; }
        }

        .tiptap-editor span[data-ta-effect='shimmer'] {
          background-image:
            linear-gradient(
              105deg,
              rgba(255, 255, 255, 0) 0%,
              rgba(255, 255, 255, 0.55) 50%,
              rgba(255, 255, 255, 0) 100%
            );
          background-size: 240% 100%;
          background-repeat: no-repeat;
          animation: csTextShimmer 3.6s ease-in-out infinite;
        }

        @keyframes csTextShimmer {
          0% { background-position: -140% 0; }
          100% { background-position: 140% 0; }
        }

        .tiptap-editor span[data-ta-effect='underlineWave'] {
          background-image: linear-gradient(
            90deg,
            currentColor 0 25%,
            transparent 25% 50%,
            currentColor 50% 75%,
            transparent 75% 100%
          );
          background-size: 16px 2px;
          background-repeat: repeat-x;
          background-position: 0 calc(100% - 1px);
          padding-bottom: 2px;
          animation: csTextUnderlineWave 1.2s linear infinite;
        }

        /* Inline code (Code Element) - CopyWrap clone (1:1 identical) */
        .tiptap-editor .cs-code {
          position: relative;
          display: inline !important;
          white-space: normal;
          vertical-align: 2px;
        }

        .tiptap-editor .cs-code-box {
          display: inline;
          position: relative;
        }

        .tiptap-editor .cs-code-content {
          display: inline;
          outline: none;
          cursor: text;
          caret-color: transparent;
          -webkit-text-fill-color: #2C2F2E;
          color: #2C2F2E;
          font-family: 'JetBrains Mono', 'Fira Code', 'SF Mono', Monaco, Consolas, monospace;
          font-size: 17px;
          background-color: transparent;
          border: 1px solid #999999;
          border-radius: 5px;
          /* No horizontal padding: selection highlight should hug text */
          padding: 0.5px 0px 1.5px 0px;
          margin: 0 1px;
          box-shadow: inset 0 0 0 100px #fafafa;
          min-height: 1.4em;
          line-height: 1.4;
          word-break: break-all;
          overflow-wrap: break-word;
          -webkit-box-decoration-break: clone;
          box-decoration-break: clone;
          position: relative;
        }

        /* Force caret visibility in code */
        .tiptap-editor .cs-code-content::before {
          content: '';
          display: inline;
        }

        .tiptap-editor .cs-code-content:focus {
          caret-color: #2C2F2E;
          outline: none;
        }

        .tiptap-editor .cs-code-content::selection {
          background: rgba(44, 47, 46, 0.2);
        }

        .tiptap-editor .cs-code-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 16px;
          position: absolute;
          right: 6px;
          top: 2.8px;
          vertical-align: middle;
          border: none;
          background: #2C2F2E;
          border-radius: 3px;
          color: #fff;
          cursor: pointer;
          padding: 0;
          user-select: none;
          transition: background 140ms cubic-bezier(0.4,0.2,0.2,1);
          flex-shrink: 0;
          z-index: 2;
          pointer-events: auto;
        }

        .tiptap-editor .cs-code-btn svg {
          width: 12px;
          height: 12px;
          transform: translate(-0.05px, 0.6px);
        }

        .tiptap-editor .cs-code-btn:hover {
          background: #1a1c1b;
        }

        .tiptap-editor .cs-code-btn:active {
          transform: scale(0.9);
          background: #0a0b0a;
        }

        /* Inline code mark - default blue color (only when no TextColor applied) */
        .tiptap-editor span[data-code]:not([data-ta-color] span[data-code]):not(span[data-ta-color] > span[data-code]) {
          color: #1e40af;
        }
        /* Override: when inside a TextColor span, inherit the color */
        .tiptap-editor span[data-ta-color] span[data-code] {
          color: inherit;
        }

        /* Inline code mark background - subtle blue (default), no border-radius for seamless connection */
        .tiptap-editor span[data-code] {
          background-color: var(--cs-code-bg, rgba(59, 130, 246, 0.12));
          border: 1px solid rgba(30, 64, 175, 0.32);
          border-radius: 6px;
          padding: 0px 3px 0px 1px;
          font-family: 'Satoshi', Inter, system-ui;
          vertical-align: baseline;
          line-height: inherit;
          -webkit-box-decoration-break: clone;
          box-decoration-break: clone;
        }

        /* If TextAppearance bg wraps a code chip (legacy content/paste), don't draw an extra highlight behind it. */
        .tiptap-editor span[data-ta-bg]:has(span[data-code]) {
          background-color: transparent !important;
          box-shadow: none !important;
        }

        /* TextBackground inside Codefeld: match standard TextBackground style (no padding, square corners). */
        .tiptap-editor span[data-code] span[data-ta-bg] {
          padding: 0;
          margin: 0;
          border-radius: 0;
          -webkit-box-decoration-break: clone;
          box-decoration-break: clone;
        }

        /* Inline code mark underline color - match text color */
        .tiptap-editor span[data-code] u,
        .tiptap-editor u span[data-code],
        .tiptap-editor span[data-code] u *,
        .tiptap-editor u span[data-code] *,
          /* No horizontal padding: selection highlight should hug text */
          padding: 0px;
        .tiptap-editor u:has(span[data-code]) * {
          text-decoration-color: currentColor !important;
        }

        /* If a code block ever appears, keep it clean and consistent */
        .tiptap-editor pre {
          background: rgba(0, 0, 0, 0.04);
          border: 1px solid #e0e0e0;
          border-radius: 10px;
          padding: 10px 12px;
          overflow-x: auto;
        }

        .tiptap-editor pre code {
          background: transparent;
          box-shadow: none;
          padding: 0;
          margin: 0;
          font-size: 0.92em;
        }

        .tiptap-editor pre code::before {
          content: none;
        }

        @keyframes csTextUnderlineWave {
          0% { background-position: 0 calc(100% - 1px); }
          100% { background-position: 16px calc(100% - 1px); }
        }

        /* Unified spacing: All list items (outline, bullet, todo) use standard gap spacing
           Same 10px gap as paragraphs - no special margins between consecutive items */
        .tiptap-editor p[data-kind='outline'][data-continued='true'],
        .tiptap-editor p[data-kind='bullet'][data-continued='true'],
        .tiptap-editor p[data-kind='todo'][data-continued='true'] {
          /* No negative margin - use standard gap */
        }

        /* Quote styling */
        .tiptap-editor p[data-kind='quote'] {
          position: relative;
          padding-left: 16px;
          margin-left: 4px;
          font-style: italic;
        }
        .tiptap-editor p[data-kind='quote'][data-quote-italic='false'] {
          font-style: normal;
        }
        /* Inside quotes: italic mark makes text NOT italic (reverses the default) */
        .tiptap-editor p[data-kind='quote'] em {
          font-style: normal;
        }
        /* But if quote itself is not italic, italic mark makes it italic */
        .tiptap-editor p[data-kind='quote'][data-quote-italic='false'] em {
          font-style: italic;
        }

        /* Quote bar - default left */
        .tiptap-editor p[data-kind='quote']::before {
          content: '';
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 2px;
          background: #2C2F2E;
          border-radius: 1px;
        }

        /* Quote bar - right aligned */
        .tiptap-editor p[data-kind='quote'][style*='text-align: right']::before,
        .tiptap-editor p[data-kind='quote'][style*='text-align:right']::before {
          left: auto;
          right: 0;
        }
        .tiptap-editor p[data-kind='quote'][style*='text-align: right'],
        .tiptap-editor p[data-kind='quote'][style*='text-align:right'] {
          padding-left: 0;
          padding-right: 16px;
          margin-left: 0;
          margin-right: 4px;
        }

        /* Quote with custom background gets extra padding */
        .tiptap-editor p[data-kind='quote'][data-quote-bg]:not([data-quote-bg='']) {
          padding-top: 4px;
          padding-bottom: 4px;
          padding-right: 12px;
          border-radius: 6px;
        }
        /* Quote effects */
        .tiptap-editor p[data-kind='quote'][data-quote-effect='pulse'] {
          animation: csTextPulse 2s ease-in-out infinite;
        }
        .tiptap-editor p[data-kind='quote'][data-quote-effect='shake'] {
          animation: csTextShake 0.5s ease-in-out infinite;
        }
        /* Consecutive quotes have same spacing as paragraphs (standard gap applies) */

        /* Unified spacing: No special margins between text and list blocks
           Standard gap (10px) applies to all block transitions */

        .tiptap-editor p[data-kind='outline'],
        .tiptap-editor p[data-kind='bullet'],
        .tiptap-editor p[data-kind='todo'] {
          position: relative;
        }

        /* Marker gutter widths (controls the gap between marker and text). */
        .tiptap-editor {
          --outline-gutter-l0: 26px;
          --outline-gutter-l1: 21px;
          --outline-gutter-l2: 18px;
          --outline-level0-shift: 4px;
        }

        /* Base styles for list markers via ::before */
        .tiptap-editor p[data-kind='outline']::before,
        .tiptap-editor p[data-kind='bullet']::before {
          position: absolute;
          left: 0;
          top: 0;
          color: #2C2F2E;
          font-weight: 400;
          font-family: Satoshi, Inter Variable, system-ui, sans-serif;
          pointer-events: none;
          user-select: none;
          white-space: nowrap;
          text-align: left;
          box-sizing: border-box;
          content: attr(data-marker);
        }

        /* Todo checkbox (rendered via decoration span.cs-todo-checkbox) */
        .tiptap-editor .cs-todo-checkbox {
          position: absolute;
          left: 0;
          top: calc(0.22em + 2px);
          width: 14px;
          height: 14px;
          border: 1px solid #d0d0d0;
          border-radius: 2px;
          background: #fff;
          box-sizing: border-box;
          cursor: pointer;
          text-decoration: none;
          transition: background 140ms cubic-bezier(0.4,0.2,0.2,1), border-color 140ms cubic-bezier(0.4,0.2,0.2,1);
        }

        /* Level 0 matches outline marker's slight shift */
        .tiptap-editor p[data-kind='todo'][data-level='0'] .cs-todo-checkbox {
          left: var(--outline-level0-shift);
        }

        .tiptap-editor .cs-todo-checkbox[data-checked='true'] {
          background: #2C2F2E;
          border-color: #2C2F2E;
        }

        .tiptap-editor .cs-todo-checkbox::after {
          content: '✓';
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          font-size: 11px;
          line-height: 14px;
          font-family: Satoshi, Inter Variable, system-ui, sans-serif;
          font-weight: 600;
          opacity: 0;
          transform: scale(0.6) translateY(-1px);
          transition: opacity 140ms cubic-bezier(0.4,0.2,0.2,1), transform 140ms cubic-bezier(0.4,0.2,0.2,1);
        }

        .tiptap-editor .cs-todo-checkbox[data-checked='true']::after {
          opacity: 1;
          transform: scale(1) translateY(-1px);
        }

        /* Level 1+: softer visual (circle + check only, no fill) */
        .tiptap-editor p[data-kind='todo']:not([data-level='0']) .cs-todo-checkbox {
          border-radius: 999px;
        }
        .tiptap-editor p[data-kind='todo']:not([data-level='0']) .cs-todo-checkbox[data-checked='true'] {
          background: #fff;
          border-color: #2C2F2E;
        }
        .tiptap-editor p[data-kind='todo']:not([data-level='0']) .cs-todo-checkbox::after {
          color: #2C2F2E;
        }

        .tiptap-editor p[data-kind='todo'][data-checked='true'] {
          text-decoration: line-through;
        }

        /*
          Alignment fix (center/right):
          Our markers are normally positioned in the left gutter (absolute), which means they don't move
          when the paragraph is centered or right-aligned.
          For non-left alignment, render the marker inline so it becomes part of the aligned text flow.
        */
        .tiptap-editor p[data-kind='outline'][style*='text-align: center'],
        .tiptap-editor p[data-kind='bullet'][style*='text-align: center'],
        .tiptap-editor p[data-kind='outline'][style*='text-align: right'],
        .tiptap-editor p[data-kind='bullet'][style*='text-align: right'] {
          padding-left: 0 !important;
        }

        .tiptap-editor p[data-kind='outline'][style*='text-align: center']::before,
        .tiptap-editor p[data-kind='bullet'][style*='text-align: center']::before,
        .tiptap-editor p[data-kind='outline'][style*='text-align: right']::before,
        .tiptap-editor p[data-kind='bullet'][style*='text-align: right']::before {
          position: static;
          display: inline-block;
          width: auto !important;
          padding-left: 0 !important;
          margin-right: 8px;
          vertical-align: baseline;
        }

        /* Level 0: 1. 2. 3. / • */
        .tiptap-editor p[data-kind='outline'][data-level='0'],
        .tiptap-editor p[data-kind='bullet'][data-level='0'],
        .tiptap-editor p[data-kind='todo'][data-level='0'] {
          padding-left: var(--outline-gutter-l0);
        }
        .tiptap-editor p[data-kind='outline'][data-level='0']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='0']::before {
          width: var(--outline-gutter-l0);
          padding-left: var(--outline-level0-shift);
        }

        /* Level 1: a. b. c. / ◦ */
        .tiptap-editor p[data-kind='outline'][data-level='1'],
        .tiptap-editor p[data-kind='bullet'][data-level='1'],
        .tiptap-editor p[data-kind='todo'][data-level='1'] {
          margin-left: 1.5em;
          padding-left: var(--outline-gutter-l1);
        }
        .tiptap-editor p[data-kind='outline'][data-level='1']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='1']::before {
          width: var(--outline-gutter-l1);
        }

        /* Level 2: i. ii. iii. / ▪ */
        .tiptap-editor p[data-kind='outline'][data-level='2'],
        .tiptap-editor p[data-kind='bullet'][data-level='2'],
        .tiptap-editor p[data-kind='todo'][data-level='2'] {
          margin-left: 3em;
          padding-left: var(--outline-gutter-l2);
        }
        .tiptap-editor p[data-kind='outline'][data-level='2']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='2']::before {
          width: var(--outline-gutter-l2);
        }

        /* Level 3 */
        .tiptap-editor p[data-kind='outline'][data-level='3'],
        .tiptap-editor p[data-kind='bullet'][data-level='3'],
        .tiptap-editor p[data-kind='todo'][data-level='3'] {
          margin-left: 4.5em;
          padding-left: var(--outline-gutter-l0);
        }
        .tiptap-editor p[data-kind='outline'][data-level='3']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='3']::before {
          width: var(--outline-gutter-l0);
        }

        /* Level 4 */
        .tiptap-editor p[data-kind='outline'][data-level='4'],
        .tiptap-editor p[data-kind='bullet'][data-level='4'],
        .tiptap-editor p[data-kind='todo'][data-level='4'] {
          margin-left: 6em;
          padding-left: var(--outline-gutter-l1);
        }
        .tiptap-editor p[data-kind='outline'][data-level='4']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='4']::before {
          width: var(--outline-gutter-l1);
        }

        /* Level 5 */
        .tiptap-editor p[data-kind='outline'][data-level='5'],
        .tiptap-editor p[data-kind='bullet'][data-level='5'],
        .tiptap-editor p[data-kind='todo'][data-level='5'] {
          margin-left: 7.5em;
          padding-left: var(--outline-gutter-l2);
        }
        .tiptap-editor p[data-kind='outline'][data-level='5']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='5']::before {
          width: var(--outline-gutter-l2);
        }

        /* Level 6 */
        .tiptap-editor p[data-kind='outline'][data-level='6'],
        .tiptap-editor p[data-kind='bullet'][data-level='6'],
        .tiptap-editor p[data-kind='todo'][data-level='6'] {
          margin-left: 9em;
          padding-left: var(--outline-gutter-l0);
        }
        .tiptap-editor p[data-kind='outline'][data-level='6']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='6']::before {
          width: var(--outline-gutter-l0);
        }

        /* Level 7 */
        .tiptap-editor p[data-kind='outline'][data-level='7'],
        .tiptap-editor p[data-kind='bullet'][data-level='7'],
        .tiptap-editor p[data-kind='todo'][data-level='7'] {
          margin-left: 10.5em;
          padding-left: var(--outline-gutter-l1);
        }
        .tiptap-editor p[data-kind='outline'][data-level='7']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='7']::before {
          width: var(--outline-gutter-l1);
        }

        /* Level 8 */
        .tiptap-editor p[data-kind='outline'][data-level='8'],
        .tiptap-editor p[data-kind='bullet'][data-level='8'],
        .tiptap-editor p[data-kind='todo'][data-level='8'] {
          margin-left: 12em;
          padding-left: var(--outline-gutter-l2);
        }
        .tiptap-editor p[data-kind='outline'][data-level='8']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='8']::before {
          width: var(--outline-gutter-l2);
        }

        /* Level 9 */
        .tiptap-editor p[data-kind='outline'][data-level='9'],
        .tiptap-editor p[data-kind='bullet'][data-level='9'],
        .tiptap-editor p[data-kind='todo'][data-level='9'] {
          margin-left: 13.5em;
          padding-left: var(--outline-gutter-l0);
        }
        .tiptap-editor p[data-kind='outline'][data-level='9']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='9']::before {
          width: var(--outline-gutter-l0);
        }

        /* Level 10 */
        .tiptap-editor p[data-kind='outline'][data-level='10'],
        .tiptap-editor p[data-kind='bullet'][data-level='10'],
        .tiptap-editor p[data-kind='todo'][data-level='10'] {
          margin-left: 15em;
          padding-left: var(--outline-gutter-l1);
        }
        .tiptap-editor p[data-kind='outline'][data-level='10']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='10']::before {
          width: var(--outline-gutter-l1);
        }

        /* Level 11 */
        .tiptap-editor p[data-kind='outline'][data-level='11'],
        .tiptap-editor p[data-kind='bullet'][data-level='11'],
        .tiptap-editor p[data-kind='todo'][data-level='11'] {
          margin-left: 16.5em;
          padding-left: var(--outline-gutter-l2);
        }
        .tiptap-editor p[data-kind='outline'][data-level='11']::before,
        .tiptap-editor p[data-kind='bullet'][data-level='11']::before {
          width: var(--outline-gutter-l2);
        }

        /* Headings: folding toggle */
        .tiptap-editor .cs-heading {
          position: relative;
        }

        /* Hover bridge between heading text start and fold toggle to prevent flicker on pointer transition */
        .tiptap-editor .cs-heading::before {
          content: '';
          position: absolute;
          left: -25px;
          top: 0;
          width: 25px;
          height: 100%;
          background: transparent;
        }

        /* Reserve a tiny bit of space for the collapsed indicator so it doesn't overlap the next block */
        .tiptap-editor .cs-heading[data-cs-collapsed='true'] {
          padding-bottom: 12px;
        }

        /* Heading placeholder is rendered as a real DOM span (.cs-heading-placeholder)
           inside the heading nodeview for reliability — no CSS pseudo-element needed */

        .tiptap-editor .cs-heading-content {
          display: inline-block;
          min-width: 1px;
        }

        .tiptap-editor .cs-heading {
          --cs-heading-toggle-top: calc((1.4em - 26px) / 2);
        }

        .tiptap-editor h1.cs-heading,
        .tiptap-editor h2.cs-heading,
        .tiptap-editor h3.cs-heading,
        .tiptap-editor h4.cs-heading,
        .tiptap-editor h5.cs-heading,
        .tiptap-editor h6.cs-heading,
        .tiptap-editor h7.cs-heading {
          --cs-heading-toggle-top: calc((1.4em - 26px) / 2);
        }

        .tiptap-editor .cs-heading-toggle {
          position: absolute;
          left: -25.5px;
          top: var(--cs-heading-toggle-top, 4px);
          width: 22px;
          height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding-right: 0;
          background: transparent;
          border: none;
          cursor: pointer;
          opacity: 0;
          z-index: 2;
          /* No transition - prevents flicker when NodeViews are recreated */
        }

        .tiptap-editor .cs-heading-toggle:hover,
        .tiptap-editor .cs-heading:hover .cs-heading-toggle,
        .tiptap-editor .cs-heading.cs-heading-selected .cs-heading-toggle,
        .tiptap-editor .cs-heading[data-cs-drag-active='true'] .cs-heading-toggle,
        .tiptap-editor .cs-heading[data-cs-active='true'] .cs-heading-toggle {
          opacity: 1;
        }

        .tiptap-editor .cs-heading .cs-heading-toggle:hover {
          opacity: 1;
        }

        .tiptap-editor .cs-heading-triangle {
          width: 0;
          height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 6px solid rgba(0, 0, 0, 0.14);
          transform: translateY(0.5px) rotate(0deg);
          transform-origin: 50% 50%;
          transition: transform 0.15s ease, border-top-color 0.15s ease;
        }

        .tiptap-editor .cs-heading-toggle:hover .cs-heading-triangle {
          border-top-color: #2C2F2E;
        }

        .tiptap-editor .cs-heading.cs-heading-collapsed .cs-heading-triangle,
        .tiptap-editor .cs-heading[data-cs-collapsed='true'] .cs-heading-triangle {
          transform: translateY(0.5px) rotate(-90deg);
        }

        /* Collapsed indicator under heading */
        .tiptap-editor .cs-heading-collapsed-indicator {
          position: absolute;
          left: 0;
          top: 100%;
          margin-top: 2px;
          height: 12px;
          display: none;
          align-items: center;
          gap: 6px;
          padding: 0;
          background: transparent;
          border: none;
          cursor: pointer;
          font-size: 11px;
          font-weight: 400;
          color: #888;
          opacity: 0.9;
          transition: opacity 0.15s ease;
          position: absolute;
          /* allow overlay swap without layout jump */
          white-space: nowrap;
        }

        .tiptap-editor .cs-heading[data-cs-collapsed='true'] .cs-heading-collapsed-indicator {
          display: inline-flex;
        }

        .tiptap-editor .cs-heading-collapsed-indicator:hover {
          opacity: 1;
        }

        /* Make the swap feel like our standard "appear" without moving layout */
        .tiptap-editor .cs-heading-collapsed-indicator {
          position: absolute;
        }

        .tiptap-editor .cs-heading-collapsed-dots,
        .tiptap-editor .cs-heading-collapsed-label {
          line-height: 12px;
          transition:
            opacity 140ms cubic-bezier(0.4, 0.2, 0.2, 1),
            transform 140ms cubic-bezier(0.4, 0.2, 0.2, 1);
        }

        /* Keep label in flow to reserve width; overlay dots on top */
        .tiptap-editor .cs-heading-collapsed-label {
          opacity: 0;
          transform: translateY(1px) scale(0.98);
        }

        .tiptap-editor .cs-heading-collapsed-dots {
          position: absolute;
          left: 0;
          top: 0;
          opacity: 1;
          transform: translateY(0) scale(1);
          letter-spacing: 2px;
        }

        .tiptap-editor .cs-heading-collapsed-indicator:hover .cs-heading-collapsed-label {
          opacity: 1;
          transform: translateY(0) scale(1);
        }

        .tiptap-editor .cs-heading-collapsed-indicator:hover .cs-heading-collapsed-dots {
          opacity: 0;
          transform: translateY(-1px) scale(0.98);
        }

        .tiptap-editor.cs-heading-debug-no-transition .cs-heading-toggle,
        .tiptap-editor.cs-heading-debug-no-transition .cs-heading-triangle,
        .tiptap-editor.cs-heading-debug-no-transition .cs-heading-collapsed-indicator,
        .tiptap-editor.cs-heading-debug-no-transition .cs-heading-collapsed-dots,
        .tiptap-editor.cs-heading-debug-no-transition .cs-heading-collapsed-label {
          transition: none !important;
        }

        .tiptap-editor.cs-heading-debug-hitboxes .cs-heading {
          outline: 1px dashed rgba(0, 120, 255, 0.45);
          outline-offset: 2px;
        }

        .tiptap-editor.cs-heading-debug-hitboxes .cs-heading-content {
          outline: 1px dashed rgba(0, 170, 110, 0.45);
          outline-offset: 1px;
        }

        .tiptap-editor.cs-heading-debug-hitboxes .cs-heading-toggle {
          outline: 1px solid rgba(255, 80, 0, 0.75);
          background: rgba(255, 80, 0, 0.08);
        }

        .tiptap-editor h1 {
          font-size: 24px;
          font-weight: 700;
          line-height: 1.4;
          margin: 0;
        }
        .tiptap-editor h2 {
          font-size: 22px;
          font-weight: 700;
          line-height: 1.4;
          margin: 0;
        }
        .tiptap-editor h3 {
          font-size: 20px;
          font-weight: 700;
          line-height: 1.4;
          margin: 0;
        }
        .tiptap-editor h4,
        .tiptap-editor h5,
        .tiptap-editor h6,
        .tiptap-editor h7 {
          display: block;
          font-size: 17.5px;
          font-weight: 700;
          line-height: 1.4;
          margin: 0;
        }

        /* Placeholder */
        .tiptap-editor.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: #adb5bd;
          pointer-events: none;
          height: 0;
        }

        /* Links */
        .tiptap-editor a {
          color: #0066cc;
          text-decoration: none;
          cursor: pointer;
        }

        .tiptap-editor a:hover {
          text-decoration: underline;
          color: #004182 !important;
        }

        /* NUMBER_COLORS hover states - each color gets a darker version */
        /* Target spans inside hovered links using data-ta-color attribute */

        /* #2C2F2E (dark gray) → #1a1c1b */
        .tiptap-editor a:hover [data-ta-color="#2C2F2E"],
        .tiptap-editor a:hover [data-ta-color="#2c2f2e"] {
          color: #1a1c1b !important;
        }

        /* #6f84fc (blue) → #4a5fd4 */
        .tiptap-editor a:hover [data-ta-color="#6f84fc"],
        .tiptap-editor a:hover [data-ta-color="#6F84FC"] {
          color: #4a5fd4 !important;
        }

        /* #85F274 (green) → #5ac04d */
        .tiptap-editor a:hover [data-ta-color="#85F274"],
        .tiptap-editor a:hover [data-ta-color="#85f274"] {
          color: #5ac04d !important;
        }

        /* #f78585 (coral/red) → #d45a5a */
        .tiptap-editor a:hover [data-ta-color="#f78585"],
        .tiptap-editor a:hover [data-ta-color="#F78585"] {
          color: #d45a5a !important;
        }

        /* #cb91f7 (purple) → #a86ad4 */
        .tiptap-editor a:hover [data-ta-color="#cb91f7"],
        .tiptap-editor a:hover [data-ta-color="#CB91F7"] {
          color: #a86ad4 !important;
        }

        /* #f779dc (pink) → #d454b8 */
        .tiptap-editor a:hover [data-ta-color="#f779dc"],
        .tiptap-editor a:hover [data-ta-color="#F779DC"] {
          color: #d454b8 !important;
        }

        /* #f94d4d (red) → #d42a2a */
        .tiptap-editor a:hover [data-ta-color="#f94d4d"],
        .tiptap-editor a:hover [data-ta-color="#F94D4D"] {
          color: #d42a2a !important;
        }
      `}</style>
    </>
  )
})

export default TipTapEditor

// Also export the Editor type for consumers
export type { Editor } from '@tiptap/react'
