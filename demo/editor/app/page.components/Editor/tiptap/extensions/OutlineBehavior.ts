import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { MAX_OUTLINE_LEVEL, OutlineKind, OutlineLevel, clampLevel } from './OutlineParagraph'

function isListKind(kind: OutlineKind): kind is Extract<OutlineKind, 'outline' | 'bullet' | 'todo'> {
  return kind === 'outline' || kind === 'bullet' || kind === 'todo'
}

function createListId(): string {
  return `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

// Throttle state for toast and wiggle
let toastActive = false
let lastWiggleTime = 0
const WIGGLE_COOLDOWN = 1000

function showValidationToast(message: string) {
  if (typeof document === 'undefined') return
  if (toastActive) return
  toastActive = true

  const el = document.createElement('div')
  el.textContent = message
  Object.assign(el.style, {
    position: 'fixed',
    bottom: '80px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#2C2F2E',
    color: '#fff',
    fontSize: '11px',
    fontFamily: 'Satoshi, Inter Variable, system-ui',
    fontWeight: '400',
    padding: '8px 12px',
    borderRadius: '6px',
    zIndex: '100000',
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
    animation: 'toastFadeIn 2.5s ease forwards',
  } as any)

  document.body.appendChild(el)
  window.setTimeout(() => {
    el.remove()
    toastActive = false
  }, 2500)
}

function triggerWiggle(editor: any) {
  const now = Date.now()
  if (now - lastWiggleTime < WIGGLE_COOLDOWN) return
  lastWiggleTime = now

  try {
    const view = editor?.view
    const state = editor?.state
    if (!view || !state) return

    const { $from } = state.selection
    const paragraphPos = $from.before($from.depth)
    const dom = view.nodeDOM(paragraphPos) as unknown
    const line = (dom instanceof HTMLElement ? dom : (dom as any)?.parentElement) as HTMLElement | null
    if (!line) return

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        line.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-3px)' },
            { transform: 'translateX(3px)' },
            { transform: 'translateX(0)' },
          ],
          { duration: 300, easing: 'ease-out' },
        )
      })
    })
  } catch {
    // ignore
  }
}

// === MARKER COMPUTATION ===

function toAlpha(n: number): string {
  let x = Math.max(1, Math.floor(n))
  let s = ''
  while (x > 0) {
    x -= 1
    s = String.fromCharCode(97 + (x % 26)) + s
    x = Math.floor(x / 26)
  }
  return s
}

function toRoman(n: number): string {
  let x = Math.max(1, Math.floor(n))
  const map: Array<[number, string]> = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'],
    [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'],
    [5, 'v'], [4, 'iv'], [1, 'i'],
  ]
  let out = ''
  for (const [value, sym] of map) {
    while (x >= value) { out += sym; x -= value }
  }
  return out
}

function markerFor(level: OutlineLevel, counters: number[]): string {
  const n = Math.max(1, Math.floor(counters[level] ?? 1))
  const style = Number(level) % 3
  if (style === 0) return `${n}.`
  if (style === 1) return `${toAlpha(n)}.`
  return `${toRoman(n)}.`
}

function bulletMarkerFor(level: OutlineLevel): string {
  const style = Number(level) % 3
  if (style === 0) return '•'
  if (style === 1) return '◦'
  return '▪'
}

function computeMarkers(doc: any): Map<number, string> {
  const counters = new Array(MAX_OUTLINE_LEVEL + 1).fill(0)
  const map = new Map<number, string>()
  let activeListId = ''

  doc.descendants((node: any, pos: number) => {
    if (node.type?.name !== 'paragraph') return
    if ((node.attrs?.kind ?? 'text') !== 'outline') return

    const listId = String(node.attrs?.listId ?? '')
    if (listId && listId !== activeListId) {
      activeListId = listId
      counters.fill(0)
    }

    const level = clampLevel(Number(node.attrs?.level ?? 0))
    counters[level] += 1
    for (let i = Number(level) + 1; i <= MAX_OUTLINE_LEVEL; i += 1) counters[i] = 0

    map.set(pos, markerFor(level, counters))
  })

  return map
}

// === PASTE DETECTION ===

const OUTLINE_MARKER_REGEX = /^(\d+\.|[a-z]+\.|[ivxlcdm]+\.)$/i
const BULLET_MARKER_REGEX = /^(•|◦|▪|-|\*|–)$/
const TODO_MARKER_REGEX = /^(\[ \]|\[x\]|\[X\])$/
const QUOTE_MARKER_REGEX = /^>$/

function detectMarkerFromText(text: string): { kind: OutlineKind; level: OutlineLevel; marker: string; rest: string; checked?: boolean } | null {
  // Count leading tabs to determine indentation level
  const tabMatch = text.match(/^(\t*)/)
  const indentLevel = tabMatch ? tabMatch[1].length : 0

  const trimmed = text.trimStart()

  // Special handling for quote markers: > text
  const quoteMatch = trimmed.match(/^>\s(.*)$/s)
  if (quoteMatch) {
    const rest = quoteMatch[1] ?? ''
    return { kind: 'quote', level: 0 as OutlineLevel, marker: '>', rest }
  }

  // Special handling for todo markers which contain a space: [ ] and [x]
  const todoMatch = trimmed.match(/^(\[ \]|\[x\]|\[X\])\s(.*)$/s)
  if (todoMatch) {
    const marker = todoMatch[1]
    const rest = todoMatch[2] ?? ''
    const level: OutlineLevel = clampLevel(indentLevel)
    const checked = marker.toLowerCase() === '[x]'
    return { kind: 'todo', level, marker, rest, checked }
  }

  const separatorMatch = trimmed.match(/^([^\s]+)([\s])(.*)$/s)

  if (!separatorMatch) return null

  const potentialMarker = separatorMatch[1]
  const rest = separatorMatch[3] ?? ''

  if (BULLET_MARKER_REGEX.test(potentialMarker)) {
    // Use indentation level if present, otherwise fall back to marker-based detection
    let level: OutlineLevel = clampLevel(indentLevel)
    if (indentLevel === 0) {
      // No indentation - determine level from bullet symbol (for manual typing)
      if (potentialMarker === '•' || potentialMarker === '-' || potentialMarker === '*' || potentialMarker === '–') {
        level = 0
      } else if (potentialMarker === '◦') {
        level = 1
      } else if (potentialMarker === '▪') {
        level = 2
      }
    }
    return { kind: 'bullet', level, marker: potentialMarker, rest }
  }

  if (OUTLINE_MARKER_REGEX.test(potentialMarker)) {
    // Use indentation level if present, otherwise fall back to marker-based detection
    let level: OutlineLevel = clampLevel(indentLevel)
    if (indentLevel === 0) {
      // No indentation - determine level from marker pattern (for manual typing)
      if (/^\d+\.$/.test(potentialMarker)) level = 0
      // Check roman numerals BEFORE letters since i, v, x, l, c, d, m are also letters
      else if (/^[ivxlcdm]+\.$/i.test(potentialMarker)) level = 2
      else if (/^[a-z]+\.$/i.test(potentialMarker)) level = 1
    }
    return { kind: 'outline', level, marker: potentialMarker, rest }
  }

  // Note: Todo markers are handled at the top of this function with special regex
  // because [ ] contains a space which breaks the normal separator match

  return null
}

// === EXTENSION ===

export const OutlineBehavior = Extension.create({
  name: 'outlineBehavior',

  addProseMirrorPlugins() {
    const listKey = new PluginKey('outlineListIdSync')
    const markerKey = new PluginKey('outlineMarkerSync')
    const todoCheckboxKey = new PluginKey('todoCheckboxes')

    return [
      // Sync listId across consecutive list items
      new Plugin({
        key: listKey,
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some(tr => tr.docChanged)) return null

          const tr = newState.tr
          let changed = false

          let lastOutlineListId = ''
          let lastBulletListId = ''
          let lastTodoListId = ''
          let lastKind: 'outline' | 'bullet' | 'todo' | null = null

          newState.doc.descendants((node: any, pos: number, parent: any) => {
            if (parent?.type?.name === 'doc' && node.type?.name !== 'paragraph') {
              lastOutlineListId = ''
              lastBulletListId = ''
              lastKind = null
              return
            }

            if (node.type?.name !== 'paragraph') return

            const kind = (node.attrs?.kind ?? 'text') as OutlineKind
            if (!isListKind(kind)) {
              lastKind = null
              return
            }

            const currentListId = String(node.attrs?.listId ?? '')
            const lastForKind = kind === 'outline' ? lastOutlineListId : (kind === 'bullet' ? lastBulletListId : lastTodoListId)
            const canContinue = lastKind === kind && Boolean(lastForKind)
            const listId = currentListId || (canContinue ? lastForKind : createListId())
            const continued = canContinue && lastForKind === listId

            // For todos: empty paragraphs should always be unchecked
            const isEmptyTodo = kind === 'todo' && (node.textContent ?? '').trim().length === 0
            const checkedValue = isEmptyTodo ? false : Boolean(node.attrs?.checked)

            const needsUpdate =
              currentListId !== listId ||
              Boolean(node.attrs?.continued) !== continued ||
              (kind === 'todo' && Boolean(node.attrs?.checked) !== checkedValue)

            if (needsUpdate) {
              tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                listId,
                continued,
                ...(kind === 'todo' ? { checked: checkedValue } : null),
              })
              changed = true
            }

            if (kind === 'outline') lastOutlineListId = listId
            else if (kind === 'bullet') lastBulletListId = listId
            else lastTodoListId = listId
            lastKind = kind
          })

          return changed ? tr : null
        },
      }),

      // Sync marker attribute for CSS ::before
      new Plugin({
        key: markerKey,
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some(tr => tr.docChanged)) return null

          const markers = computeMarkers(newState.doc)
          const tr = newState.tr
          let changed = false

          newState.doc.descendants((node: any, pos: number) => {
            if (node.type?.name !== 'paragraph') return

            const kind = (node.attrs?.kind ?? 'text') as OutlineKind

            if (kind === 'outline') {
              const marker = markers.get(pos) ?? ''
              if ((node.attrs?.marker ?? '') !== marker) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, marker })
                changed = true
              }
              return
            }

            if (kind === 'bullet') {
              const marker = bulletMarkerFor(clampLevel(Number(node.attrs?.level ?? 0)))
              if ((node.attrs?.marker ?? '') !== marker) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, marker })
                changed = true
              }
              return
            }

            if (kind === 'todo') {
              if (node.attrs?.marker) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, marker: '' })
                changed = true
              }
              return
            }

            if (node.attrs?.marker) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, marker: '' })
              changed = true
            }
          })

          return changed ? tr : null
        },
      }),

      // Render clickable todo checkboxes via decorations
      new Plugin({
        key: todoCheckboxKey,
        state: {
          init: (_config, state) => {
            const buildTodoDecorations = (doc: any) => {
              const decos: Decoration[] = []
              doc.descendants((node: any, pos: number) => {
                if (node.type?.name !== 'paragraph') return
                if ((node.attrs?.kind ?? 'text') !== 'todo') return

                const checked = Boolean(node.attrs?.checked)
                decos.push(
                  Decoration.widget(
                    pos + 1,
                    (view, getPos) => {
                      const el = document.createElement('span')
                      el.className = 'cs-todo-checkbox'
                      el.setAttribute('role', 'checkbox')
                      el.setAttribute('aria-checked', checked ? 'true' : 'false')
                      el.setAttribute('tabindex', '-1')
                      el.contentEditable = 'false'

                      el.addEventListener('mousedown', (e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      })

                      el.addEventListener('click', (e) => {
                        e.preventDefault()
                        e.stopPropagation()

                        const at = typeof getPos === 'function' ? getPos() : null
                        if (typeof at !== 'number') return
                        const paragraphPos = at - 1

                        const paragraph = view.state.doc.nodeAt(paragraphPos)
                        if (!paragraph) return
                        if (paragraph.type?.name !== 'paragraph') return
                        if ((paragraph.attrs?.kind ?? 'text') !== 'todo') return

                        const nextChecked = !Boolean(paragraph.attrs?.checked)
                        if (nextChecked) el.dataset.checked = 'true'
                        else el.removeAttribute('data-checked')
                        el.setAttribute('aria-checked', nextChecked ? 'true' : 'false')
                        if (typeof document !== 'undefined') {
                          document.documentElement.dataset.csToolbarForceCloseUntil = String(Date.now() + 450)
                        }
                        const tr = view.state.tr.setNodeMarkup(paragraphPos, undefined, {
                          ...paragraph.attrs,
                          checked: nextChecked,
                        })
                        const cursorPos = Math.max(1, Math.min(tr.doc.content.size, paragraphPos + paragraph.nodeSize - 1))
                        tr.setSelection(TextSelection.create(tr.doc, cursorPos))
                        tr.setStoredMarks([])
                        view.dispatch(tr)
                        view.focus()
                        try {
                          const nativeSel = window.getSelection()
                          if (nativeSel && !nativeSel.isCollapsed) nativeSel.removeAllRanges()
                        } catch {
                          // ignore
                        }
                      })

                      if (checked) el.dataset.checked = 'true'
                      return el
                    },
                    {
                      side: -1,
                      key: `todo-checkbox-${pos}`,
                    },
                  ),
                )
              })

              return DecorationSet.create(doc, decos)
            }

            return buildTodoDecorations(state.doc)
          },
          apply: (tr, prev: DecorationSet, _oldState, newState) => {
            if (!tr.docChanged) return prev

            const decos: Decoration[] = []
            newState.doc.descendants((node: any, pos: number) => {
              if (node.type?.name !== 'paragraph') return
              if ((node.attrs?.kind ?? 'text') !== 'todo') return

              const checked = Boolean(node.attrs?.checked)
              decos.push(
                Decoration.widget(
                  pos + 1,
                  (view, getPos) => {
                    const el = document.createElement('span')
                    el.className = 'cs-todo-checkbox'
                    el.setAttribute('role', 'checkbox')
                    el.setAttribute('aria-checked', checked ? 'true' : 'false')
                    el.setAttribute('tabindex', '-1')
                    el.contentEditable = 'false'

                    el.addEventListener('mousedown', (e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    })

                    el.addEventListener('click', (e) => {
                      e.preventDefault()
                      e.stopPropagation()

                      const at = typeof getPos === 'function' ? getPos() : null
                      if (typeof at !== 'number') return
                      const paragraphPos = at - 1

                      const paragraph = view.state.doc.nodeAt(paragraphPos)
                      if (!paragraph) return
                      if (paragraph.type?.name !== 'paragraph') return
                      if ((paragraph.attrs?.kind ?? 'text') !== 'todo') return

                      const nextChecked = !Boolean(paragraph.attrs?.checked)
                      if (nextChecked) el.dataset.checked = 'true'
                      else el.removeAttribute('data-checked')
                      el.setAttribute('aria-checked', nextChecked ? 'true' : 'false')
                      if (typeof document !== 'undefined') {
                        document.documentElement.dataset.csToolbarForceCloseUntil = String(Date.now() + 450)
                      }
                      const nextTr = view.state.tr.setNodeMarkup(paragraphPos, undefined, {
                        ...paragraph.attrs,
                        checked: nextChecked,
                      })
                      const cursorPos = Math.max(1, Math.min(nextTr.doc.content.size, paragraphPos + paragraph.nodeSize - 1))
                      nextTr.setSelection(TextSelection.create(nextTr.doc, cursorPos))
                      nextTr.setStoredMarks([])
                      view.dispatch(nextTr)
                      view.focus()
                      try {
                        const nativeSel = window.getSelection()
                        if (nativeSel && !nativeSel.isCollapsed) nativeSel.removeAllRanges()
                      } catch {
                        // ignore
                      }
                    })

                    if (checked) el.dataset.checked = 'true'
                    return el
                  },
                  {
                    side: -1,
                    key: `todo-checkbox-${pos}`,
                  },
                ),
              )
            })

            return DecorationSet.create(newState.doc, decos)
          },
        },
        props: {
          decorations(state) {
            return this.getState(state)
          },
        },
      }),

      // Handle paste: detect marker patterns (supports multi-line)
      new Plugin({
        key: new PluginKey('outlinePasteHandler'),
        props: {
          handlePaste: (view, event) => {
            const { state } = view
            const { $from } = state.selection
            const node = $from.parent

            if (node.type.name !== 'paragraph') return false
            const currentKind = (node.attrs?.kind ?? 'text') as OutlineKind
            if (isListKind(currentKind)) return false

            const text = event.clipboardData?.getData('text/plain') ?? ''
            if (!text) return false

            // Split into lines and check if first line has a marker
            const lines = text.split(/\r?\n/)
            const firstLineDetected = detectMarkerFromText(lines[0])
            if (!firstLineDetected) return false

            const tr = state.tr
            const pos = $from.before($from.depth)
            const paragraphStart = $from.start()
            const paragraphEnd = $from.end()

            // Delete existing content in current paragraph
            if (paragraphEnd > paragraphStart) {
              tr.delete(paragraphStart, paragraphEnd)
            }

            let currentPos = tr.mapping.map(pos)
            const listId = createListId()

            // Process each line
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i]
              const detected = detectMarkerFromText(line)

              if (i === 0) {
                // First line: update current paragraph
                if (detected) {
                  tr.setNodeMarkup(currentPos, undefined, {
                    ...node.attrs,
                    kind: detected.kind,
                    level: detected.level,
                    listId,
                    ...(detected.kind === 'todo' ? { checked: detected.checked ?? false } : null),
                  })
                  const $newPos = tr.doc.resolve(currentPos + 1)
                  const insertPos = $newPos.start()
                  if (detected.rest.length > 0) {
                    tr.insertText(detected.rest, insertPos)
                  }
                }
              } else {
                // Subsequent lines: insert new paragraphs
                // Find end of previous paragraph
                const $prevEnd = tr.doc.resolve(currentPos + 1)
                const prevParagraphEnd = $prevEnd.end()

                // Insert new paragraph after current one
                const paragraphType = state.schema.nodes.paragraph

                if (detected) {
                  // Line has a marker - create list item
                  const newPara = paragraphType.create(
                    {
                      kind: detected.kind,
                      level: detected.level,
                      listId,
                      ...(detected.kind === 'todo' ? { checked: detected.checked ?? false } : null),
                    },
                    detected.rest.length > 0 ? state.schema.text(detected.rest) : null
                  )
                  tr.insert(prevParagraphEnd + 1, newPara)
                } else if (line.trim().length > 0) {
                  // Regular text line
                  const newPara = paragraphType.create(
                    { kind: 'text' },
                    state.schema.text(line)
                  )
                  tr.insert(prevParagraphEnd + 1, newPara)
                } else {
                  // Empty line - create empty text paragraph
                  const newPara = paragraphType.create({ kind: 'text' })
                  tr.insert(prevParagraphEnd + 1, newPara)
                }

                // Update currentPos to new paragraph
                currentPos = prevParagraphEnd + 1
              }
            }

            // Place cursor at end of last inserted paragraph
            // currentPos points to the start of the last paragraph
            const $lastPara = tr.doc.resolve(currentPos + 1)
            const lastParaEnd = $lastPara.end()
            tr.setSelection(TextSelection.create(tr.doc, lastParaEnd))
            tr.scrollIntoView()

            view.dispatch(tr)
            return true
          },

          // Copy: prepend marker to copied text with tabs for indentation level
          clipboardTextSerializer: (slice) => {
            let text = ''

            slice.content.forEach((node: any) => {
              if (node.type?.name === 'paragraph') {
                const kind = (node.attrs?.kind ?? 'text') as OutlineKind
                const marker = node.attrs?.marker ?? ''
                const level = Number(node.attrs?.level ?? 0)
                const nodeText = node.textContent ?? ''

                if (kind === 'quote') {
                  // Serialize quote with > marker
                  text += '> ' + nodeText + '\n'
                } else if (kind === 'todo') {
                  // Serialize todo with [ ] or [x] marker
                  const checked = Boolean(node.attrs?.checked)
                  const todoMarker = checked ? '[x]' : '[ ]'
                  const indent = '\t'.repeat(level)
                  text += indent + todoMarker + ' ' + nodeText + '\n'
                } else if (isListKind(kind) && marker) {
                  // Add tabs based on level to preserve indentation when pasting
                  const indent = '\t'.repeat(level)
                  text += indent + marker + ' ' + nodeText + '\n'
                } else {
                  text += nodeText + '\n'
                }
              } else {
                text += node.textContent + '\n'
              }
            })

            return text.trimEnd()
          },
        },
      }),
    ]
  },

  addKeyboardShortcuts() {
    const setCurrentBlockAttrs = (attrs: { kind?: OutlineKind; level?: OutlineLevel; checked?: boolean }) =>
      this.editor.commands.command(({ tr, state }) => {
        const { $from } = state.selection
        const pos = $from.before($from.depth)
        const node = $from.parent
        if (node.type.name !== 'paragraph') return false
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs })
        return true
      })

    const currentBlockInfo = () => {
      const { state } = this.editor
      const { $from } = state.selection
      const node = $from.parent
      const kind = (node.attrs.kind ?? 'text') as OutlineKind
      const level = clampLevel(Number(node.attrs.level ?? 0))
      const isEmpty = (node.textContent ?? '').trim().length === 0
      return { kind, level, isEmpty, node }
    }

    return {
      Enter: () => {
        const { kind, level, isEmpty } = currentBlockInfo()

        // Handle quote: if Enter is pressed in a quote
        if (kind === 'quote') {
          return this.editor.commands.command(({ tr, state, dispatch }) => {
            const { $from } = state.selection
            const schema = state.schema
            const blockStart = $from.start()
            const cursorOffset = $from.pos - blockStart

            // If cursor is at the very beginning of the quote, insert empty text paragraph above
            if (cursorOffset === 0) {
              const paragraphPos = $from.before($from.depth)
              const emptyTextPara = schema.nodes.paragraph.create({ kind: 'text' })
              tr.insert(paragraphPos, emptyTextPara)
              // Cursor stays in the quote (which moved down)
              if (dispatch) dispatch(tr)
              return true
            }

            // Otherwise, split and create new text paragraph below
            const newAttrs = { kind: 'text' }
            tr.split($from.pos, 1, [{ type: schema.nodes.paragraph, attrs: newAttrs }])

            if (dispatch) dispatch(tr)
            return true
          })
        }

        if (!isListKind(kind)) return false

        // Empty list item: cycle up levels, then exit
        if (isEmpty) {
          return this.editor.commands.command(({ tr, state, dispatch }) => {
            const { $from } = state.selection
            const pos = $from.before($from.depth)

            if (level > 0) {
              tr.setNodeMarkup(pos, undefined, {
                ...$from.parent.attrs,
                kind,
                level: clampLevel(level - 1),
                ...(kind === 'todo' ? { checked: false } : null),
              })
              if (dispatch) dispatch(tr)
              return true
            }

            tr.setNodeMarkup(pos, undefined, {
              ...$from.parent.attrs,
              kind: 'text',
              checked: false,
            })
            if (dispatch) dispatch(tr)
            return true
          })
        }

        // Non-empty: split and continue list (atomic transaction so new todo starts unchecked)
        return this.editor.commands.command(({ tr, state, dispatch }) => {
          const { $from } = state.selection
          const parentNode = $from.parent
          const schema = state.schema

          // Build attrs for the NEW paragraph (always unchecked for todos)
          const newAttrs = {
            ...parentNode.attrs,
            kind,
            level,
            checked: false,
          }

          // Split at cursor, providing the type+attrs for the new node directly
          // This ensures the new paragraph is created with checked: false from the start
          tr.split($from.pos, 1, [{ type: schema.nodes.paragraph, attrs: newAttrs }])

          if (dispatch) dispatch(tr)
          return true
        })
      },

      Backspace: () => {
        const { kind, level, isEmpty } = currentBlockInfo()

        const { state } = this.editor
        const { selection } = state
        // When a range is selected, Backspace should behave like normal text deletion.
        // Do NOT convert list items back to plain text in this case.
        if (!selection.empty) return false
        const { $from } = state.selection

        // Only intercept at start of text
        if ($from.parentOffset > 0) return false

        // Handle quote: Backspace at start removes quote formatting (converts to text)
        if (kind === 'quote') {
          return this.editor.commands.command(({ tr, state, dispatch }) => {
            const { $from } = state.selection
            const pos = $from.before($from.depth)

            tr.setNodeMarkup(pos, undefined, { ...$from.parent.attrs, kind: 'text' })
            if (dispatch) dispatch(tr)
            return true
          })
        }

        if (!isListKind(kind)) return false

        // At start of line: convert to plain text (keeps text content)
        return this.editor.commands.command(({ tr, state, dispatch }) => {
          const { $from } = state.selection
          const pos = $from.before($from.depth)

          tr.setNodeMarkup(pos, undefined, { ...$from.parent.attrs, kind: 'text', level: 0, checked: false })
          if (dispatch) dispatch(tr)
          return true
        })
      },

      Tab: () => {
        const { kind, level } = currentBlockInfo()
        if (!isListKind(kind)) return false

        const { state } = this.editor
        const { $from } = state.selection
        const currentPos = $from.before($from.depth)

        let prevLevel = -1
        state.doc.descendants((node: any, pos: number) => {
          if (pos >= currentPos) return false
          if (node.type?.name !== 'paragraph') return
          if ((node.attrs?.kind ?? 'text') !== kind) return
          prevLevel = clampLevel(Number(node.attrs?.level ?? 0))
        })

        const newLevel = level + 1

        // For outlines, max 3 levels (0=numbers, 1=letters, 2=roman)
        // Cycling back to numbers at level 3+ doesn't make sense
        const maxLevel = kind === 'outline' ? 2 : MAX_OUTLINE_LEVEL

        if (newLevel > maxLevel) {
          showValidationToast('Maximum level reached')
          triggerWiggle(this.editor)
          return true
        }

        if (prevLevel < 0 || newLevel > prevLevel + 1) {
          showValidationToast('Create a parent level first')
          triggerWiggle(this.editor)
          return true
        }

        return setCurrentBlockAttrs({ level: clampLevel(newLevel) })
      },

      'Shift-Tab': () => {
        const { kind, level } = currentBlockInfo()
        if (!isListKind(kind)) return false
        if (level <= 0) return true
        return setCurrentBlockAttrs({ level: clampLevel(level - 1) })
      },

      Space: () => {
        const { state } = this.editor
        const { $from } = state.selection
        const node = $from.parent
        if (node.type.name !== 'paragraph') return false

        // Only convert to list if paragraph is plain text (not already a list)
        const currentKind = (node.attrs?.kind ?? 'text') as OutlineKind
        if (isListKind(currentKind)) return false

        const before = node.textContent.slice(0, $from.parentOffset)
        const marker = before.trim()

        let next: { kind: OutlineKind; level: OutlineLevel } | null = null
        if (marker === '-') next = { kind: 'bullet', level: 0 }
        else if (marker === '1.') next = { kind: 'outline', level: 0 }
        else if (marker === 'a)') next = { kind: 'outline', level: 1 }
        else if (marker === 'i)') next = { kind: 'outline', level: 2 }
        else return false

        const isAtStart = before.replace(/\s/g, '') === marker
        if (!isAtStart) return false

        return this.editor.commands.command(({ tr, state, dispatch }) => {
          const pos = $from.before($from.depth)
          const from = $from.start()
          const to = $from.start() + before.length

          // Delete the typed marker
          tr.delete(from, to)

          const mappedPos = tr.mapping.map(pos)
          tr.setNodeMarkup(mappedPos, undefined, { ...node.attrs, ...next, listId: createListId() })

          if (dispatch) dispatch(tr)
          return true
        })
      },
    }
  },
})
