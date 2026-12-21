import { Mark, mergeAttributes, RawCommands } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Fragment, Slice } from '@tiptap/pm/model'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'

// Extend TipTap Commands type
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    copyHighlight: {
      setCopyHighlight: () => ReturnType
      unsetCopyHighlight: () => ReturnType
      toggleCopyHighlight: () => ReturnType
    }
  }
}

// === CONSTANTS ===
const HOLD_DURATION = 700 // ms to complete hold
const TOOLTIP_FEEDBACK_DURATION = 1500 // ms to show "Kopiert" feedback

const COLORS = {
  tooltipBg: '#2C2F2E',
  tooltipText: '#fff',
  progressBg: 'rgba(0, 0, 0, 0.15)', // Darker background during hold
}

// === SESSION STATE ===
// Track which highlights have shown the instruction tooltip this session
const shownInstructionFor = new Set<string>()

// === TYPES ===
interface LineRect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  bgColor?: string // Optional background color from textAppearance
}

interface CopyHighlightState {
  isHovering: boolean
  isHolding: boolean
  holdProgress: number // 0-1
  showInstruction: boolean
  showFeedback: boolean
  lineRects: LineRect[] // Individual line rects for underlines
  boundingBox: { left: number; top: number; right: number; bottom: number; width: number; height: number } | null
  markId: string | null
}

// === MARK EXTENSION ===
export const CopyHighlightMark = Mark.create({
  name: 'copyHighlight',

  // Do NOT extend when typing at the edges.
  // CopyHighlight is meant to be a fixed snippet, and typing before/after should be normal text.
  inclusive: false,

  // Prevent the mark from spanning across multiple blocks (paragraphs)
  // This ensures that when you press Enter inside a copyHighlight,
  // the mark is split into two separate marks
  spanning: false,

  // Let TipTap merge adjacent marks automatically
  // (no excludes setting = default merging behavior)

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: element => element.getAttribute('data-copy-id'),
        renderHTML: attributes => {
          if (!attributes.id) {
            return {}
          }
          return { 'data-copy-id': attributes.id }
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-copy-highlight]',
        // Preserve the unique ID when parsing
        getAttrs: element => {
          const id = (element as HTMLElement).getAttribute('data-copy-id')
          return { id }
        },
      },
      {
        tag: 'span[data-copy-id]',
        // Fallback: some clipboard pipelines keep data-copy-id but drop data-copy-highlight.
        getAttrs: element => {
          const id = (element as HTMLElement).getAttribute('data-copy-id')
          return { id }
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(
      {
        'data-copy-highlight': '',
      },
      this.options.HTMLAttributes,
      HTMLAttributes
    ), 0]
  },

  addCommands() {
    return {
      setCopyHighlight: () => ({ commands }: { commands: any }) => {
        const id = `copy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        return commands.setMark(this.name, { id })
      },
      unsetCopyHighlight: () => ({ commands }: { commands: any }) => {
        return commands.unsetMark(this.name)
      },
      toggleCopyHighlight: () => ({ commands }: { commands: any }) => {
        const id = `copy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        return commands.toggleMark(this.name, { id })
      },
    }
  },

  addKeyboardShortcuts() {
    return {
      // @ts-ignore - custom command
      'Mod-Shift-c': () => this.editor.commands.toggleCopyHighlight(),
    }
  },

  addProseMirrorPlugins() {
    const markType = this.type

    return [
      new Plugin({
        key: new PluginKey('copyHighlightClipboard'),
        props: {
          handleKeyDown: (view, event) => {
            const e = event as KeyboardEvent
            if (e.defaultPrevented) return false
            if (e.metaKey || e.ctrlKey || e.altKey) return false
            if (e.key.length !== 1) return false

            const { state } = view
            const { selection } = state
            if (!selection.empty) return false

            const $from = selection.$from
            const marksAtCursor = $from.marks()
            const stored = state.storedMarks ?? marksAtCursor

            const hasStoredCopy = !!stored?.some((m) => m.type === markType)
            const isInsideCopy = !!marksAtCursor?.some((m) => m.type === markType)

            const atCopyEdge = (() => {
              const pos = selection.from
              const doc = state.doc
              const leftMarks = (() => {
                if (pos <= 0) return []
                try {
                  return doc.resolve(pos - 1).marks()
                } catch {
                  return []
                }
              })()
              const rightMarks = (() => {
                if (pos >= doc.content.size) return []
                try {
                  return doc.resolve(pos + 1).marks()
                } catch {
                  return []
                }
              })()

              const beforeHas = !!leftMarks.some((m) => m.type === markType)
              const afterHas = !!rightMarks.some((m) => m.type === markType)
              return {
                atStart: afterHas && !beforeHas,
                atEnd: beforeHas && !afterHas,
              }
            })()

            // If we're NOT inside the highlight but storedMarks would apply it,
            // insert as normal text and clear the stored copyHighlight.
            // Also: if we ARE inside the highlight but we're at its end/start edge,
            // prevent extending it with new typing.
            if ((hasStoredCopy && !isInsideCopy) || (isInsideCopy && (atCopyEdge.atEnd || atCopyEdge.atStart))) {
              const nextStored = (stored || []).filter((m) => m.type !== markType)

              const insertFrom = selection.from
              const insertTo = selection.to
              const tr = state.tr.insertText(e.key, insertFrom, insertTo)
              const nextPos = Math.min(insertFrom + e.key.length, tr.doc.content.size)
              tr.setSelection(TextSelection.create(tr.doc, nextPos))
              tr.setStoredMarks(nextStored)

              view.dispatch(tr)
              e.preventDefault()
              return true
            }

            return false
          },

          handleTextInput: (view, from, to, text) => {
            const { state } = view
            const { selection } = state
            if (!selection.empty) return false

            const $from = selection.$from
            const marksAtCursor = $from.marks()
            const stored = state.storedMarks ?? marksAtCursor

            const hasStoredCopy = !!stored?.some((m) => m.type === markType)
            const isInsideCopy = !!marksAtCursor?.some((m) => m.type === markType)

            const atCopyEdge = (() => {
              const pos = selection.from
              const doc = state.doc
              const leftMarks = (() => {
                if (pos <= 0) return []
                try {
                  return doc.resolve(pos - 1).marks()
                } catch {
                  return []
                }
              })()
              const rightMarks = (() => {
                if (pos >= doc.content.size) return []
                try {
                  return doc.resolve(pos + 1).marks()
                } catch {
                  return []
                }
              })()

              const beforeHas = !!leftMarks.some((m) => m.type === markType)
              const afterHas = !!rightMarks.some((m) => m.type === markType)
              return {
                atStart: afterHas && !beforeHas,
                atEnd: beforeHas && !afterHas,
              }
            })()

            if ((hasStoredCopy && !isInsideCopy) || (isInsideCopy && (atCopyEdge.atEnd || atCopyEdge.atStart))) {
              const nextStored = (stored || []).filter((m) => m.type !== markType)
              const insertFrom = selection.from
              const insertTo = selection.to
              const tr = state.tr.insertText(text, insertFrom, insertTo)
              const nextPos = Math.min(insertFrom + text.length, tr.doc.content.size)
              tr.setSelection(TextSelection.create(tr.doc, nextPos))
              tr.setStoredMarks(nextStored)

              view.dispatch(tr)
              return true
            }

            return false
          },

          // Handle copy: put both HTML and plain text on clipboard
          handleDOMEvents: {
            copy: (view, event) => {
              const { state } = view
              const { selection } = state

              if (selection.empty) return false

              // Check if selection contains copyHighlight marks
              let hasCopyHighlight = false
              state.doc.nodesBetween(selection.from, selection.to, (node) => {
                if (node.marks?.some(m => m.type === markType)) {
                  hasCopyHighlight = true
                }
              })

              if (!hasCopyHighlight) return false

              // Get plain text for external apps
              const plainText = state.doc.textBetween(selection.from, selection.to, '\n', '')

              // Get HTML with copyHighlight preserved for internal paste
              const slice = selection.content()
              const serializer = view.props.clipboardSerializer || view.dom.ownerDocument.defaultView?.DOMParser

              // Create a temporary div to serialize the content
              const div = document.createElement('div')
              slice.content.forEach(node => {
                const dom = view.nodeDOM(0) // Get DOM serialization context
                const fragment = (view as any).docView?.serializeContent?.(slice.content)
                  || serializeFragment(slice.content, view)
                if (fragment) {
                  div.appendChild(fragment)
                }
              })

              // If we couldn't serialize properly, let default handle it
              if (!div.innerHTML) return false

              event.preventDefault()
              event.clipboardData?.setData('text/plain', plainText)
              event.clipboardData?.setData('text/html', div.innerHTML)

              return true
            },
          },

          // Handle paste: preserve copyHighlight when pasting HTML from our editor
          transformPasted: (slice) => {
            // On paste, we want the copied snippet to become normal text again.
            // Otherwise pasted content keeps the copyHighlight styling (gray), which is confusing.
            const strip = (content: any) => {
              const out: any[] = []
              content.forEach((node: any) => {
                if (node.isText) {
                  const nextMarks = (node.marks || []).filter((m: any) => {
                    if (m.type === markType) return false

                    // If the clipboard HTML included inline color from the Kopierfeld styling,
                    // ProseMirror can parse it as TextAppearance. Drop gray-only appearances.
                    if (m.type?.name === 'textAppearance') {
                      const color = String(m.attrs?.color || '').toLowerCase().replace(/\s+/g, '')
                      const bg = String(m.attrs?.bg || '')
                      const effect = String(m.attrs?.effect || '')
                      const isGrayColor =
                        color === '#888' ||
                        color === '#888888' ||
                        color === '#b7b7b7' ||
                        color === '#8a8a8a' ||
                        color === 'rgb(136,136,136)' ||
                        color === 'rgba(136,136,136,1)'

                      // Only strip when it's just a gray text color (no bg/effect).
                      if (isGrayColor && !bg && (!effect || effect === 'null')) return false
                    }

                    return true
                  })
                  out.push(node.mark(nextMarks))
                  return
                }

                if (!node.content || node.isLeaf) {
                  out.push(node)
                  return
                }

                const nextContent = strip(node.content)
                out.push(node.copy(nextContent))
              })
              return Fragment.from(out)
            }

            const next = strip(slice.content)
            return new Slice(next, slice.openStart, slice.openEnd)
          },
        },
      }),
    ]
  },
})

// Helper to serialize fragment to DOM
function serializeFragment(content: any, view: any): DocumentFragment | null {
  try {
    const fragment = document.createDocumentFragment()
    const schema = view.state.schema

    content.forEach((node: any) => {
      const dom = serializeNode(node, schema)
      if (dom) fragment.appendChild(dom)
    })

    return fragment
  } catch {
    return null
  }
}

function serializeNode(node: any, schema: any): Node | null {
  if (node.isText) {
    let dom: Node = document.createTextNode(node.text || '')

    // Apply marks in reverse order (innermost first)
    for (const mark of node.marks || []) {
      if (mark.type.name === 'copyHighlight') {
        const span = document.createElement('span')
        span.setAttribute('data-copy-highlight', '')
        if (mark.attrs?.id) {
          span.setAttribute('data-copy-id', mark.attrs.id)
        }
        span.appendChild(dom)
        dom = span
      } else if (mark.type.name === 'bold') {
        const strong = document.createElement('strong')
        strong.appendChild(dom)
        dom = strong
      } else if (mark.type.name === 'italic') {
        const em = document.createElement('em')
        em.appendChild(dom)
        dom = em
      } else if (mark.type.name === 'underline') {
        const u = document.createElement('u')
        u.appendChild(dom)
        dom = u
      } else if (mark.type.name === 'strike') {
        const s = document.createElement('s')
        s.appendChild(dom)
        dom = s
      } else if (mark.type.name === 'link') {
        const a = document.createElement('a')
        a.href = mark.attrs?.href || ''
        a.appendChild(dom)
        dom = a
      }
    }

    return dom
  }

  if (node.type.name === 'paragraph') {
    const p = document.createElement('p')
    node.content?.forEach((child: any) => {
      const childDom = serializeNode(child, schema)
      if (childDom) p.appendChild(childDom)
    })
    return p
  }

  if (node.type.name === 'text') {
    return document.createTextNode(node.text || '')
  }

  // For other nodes, try to serialize children
  const div = document.createElement('div')
  node.content?.forEach((child: any) => {
    const childDom = serializeNode(child, schema)
    if (childDom) div.appendChild(childDom)
  })
  return div.childNodes.length > 0 ? div : null
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// === RECT CALCULATION ===
// Get background color from textAppearance parent (if any)
// Only looks for data-ta-bg attribute - explicit textAppearance backgrounds
function getElementBgColor(element: Element): string | undefined {
  // Check if this element or a parent has data-ta-bg (textAppearance background)
  let el: Element | null = element
  while (el) {
    const taBg = el.getAttribute('data-ta-bg')
    if (taBg) return taBg
    el = el.parentElement
  }
  return undefined
}

function getLineRects(element: Element): LineRect[] {
  const range = document.createRange()
  range.selectNodeContents(element)
  const rects = range.getClientRects()

  if (rects.length === 0) return []

  // Get the background color for this element
  const bgColor = getElementBgColor(element)

  const lines: LineRect[] = []

  for (let i = 0; i < rects.length; i++) {
    const rect = rects[i]
    if (rect.width === 0 || rect.height === 0) continue

    lines.push({
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      bgColor,
    })
  }

  return lines
}

function calculateBoundingBox(lineRects: LineRect[]): { left: number; top: number; right: number; bottom: number; width: number; height: number } | null {
  if (lineRects.length === 0) return null

  let left = Infinity
  let right = -Infinity
  let top = Infinity
  let bottom = -Infinity

  for (const rect of lineRects) {
    left = Math.min(left, rect.left)
    right = Math.max(right, rect.right)
    top = Math.min(top, rect.top)
    bottom = Math.max(bottom, rect.bottom)
  }

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  }
}

// Merge adjacent rects on the same line into continuous rects
// Only merges rects with the same background color
// This ensures the background appears as one continuous shape per line per color
function mergeLineRects(rects: LineRect[]): LineRect[] {
  if (rects.length === 0) return []

  // Group rects by their vertical position AND background color
  // (same line = same top/bottom within tolerance, same color)
  const tolerance = 2 // pixels
  const groups: LineRect[][] = []

  for (const rect of rects) {
    // Find an existing group with matching top/bottom AND same bgColor
    let foundGroup = groups.find(group =>
      Math.abs(group[0].top - rect.top) < tolerance &&
      Math.abs(group[0].bottom - rect.bottom) < tolerance &&
      group[0].bgColor === rect.bgColor
    )

    if (foundGroup) {
      foundGroup.push(rect)
    } else {
      groups.push([rect])
    }
  }

  // Merge each group's rects into one continuous rect (preserving bgColor)
  return groups.map(groupRects => {
    const left = Math.min(...groupRects.map(r => r.left))
    const right = Math.max(...groupRects.map(r => r.right))
    const top = Math.min(...groupRects.map(r => r.top))
    const bottom = Math.max(...groupRects.map(r => r.bottom))

    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      bgColor: groupRects[0].bgColor,
    }
  })
}

// Default background color for copyHighlight (gray)
const DEFAULT_COPY_BG = 'rgba(0, 0, 0, 0.06)'

// Merge ALL rects on the same line (ignoring bgColor) to get line boundaries
function mergeLineRectsIgnoringColor(rects: LineRect[]): LineRect[] {
  if (rects.length === 0) return []

  const tolerance = 2
  const groups: LineRect[][] = []

  for (const rect of rects) {
    const foundGroup = groups.find(group =>
      Math.abs(group[0].top - rect.top) < tolerance &&
      Math.abs(group[0].bottom - rect.bottom) < tolerance
    )

    if (foundGroup) {
      foundGroup.push(rect)
    } else {
      groups.push([rect])
    }
  }

  return groups.map(groupRects => {
    const left = Math.min(...groupRects.map(r => r.left))
    const right = Math.max(...groupRects.map(r => r.right))
    const top = Math.min(...groupRects.map(r => r.top))
    const bottom = Math.max(...groupRects.map(r => r.bottom))

    return { left, top, right, bottom, width: right - left }
  })
}

// === BACKGROUND OVERLAY ===
// Renders background in two layers:
// 1. Outer container with rounded corners (per line) - clips content
// 2. Inner segments for each color - no rounded corners, seamless
function BackgroundOverlay({
  lineRects
}: {
  lineRects: LineRect[]
}) {
  if (lineRects.length === 0) return null

  // Get the full line boundaries (for the rounded container)
  const lineBounds = mergeLineRectsIgnoringColor(lineRects)

  // For each line, render a clipping container with the colored segments inside
  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
      {lineBounds.map((line, lineIdx) => {
        // Find all rects on this line
        const rectsOnLine = lineRects.filter(r =>
          Math.abs(r.top - line.top) < 2 && Math.abs(r.bottom - line.bottom) < 2
        )

        return (
          <div
            key={lineIdx}
            style={{
              position: 'absolute',
              left: line.left,
              top: line.top,
              width: line.width,
              height: line.bottom - line.top,
              borderRadius: 3,
              overflow: 'hidden', // Clips the inner segments
              background: DEFAULT_COPY_BG, // Base gray
            }}
          >
            {/* Render colored segments on top of gray base */}
            {rectsOnLine.map((rect, idx) => (
              rect.bgColor && (
                <div
                  key={idx}
                  style={{
                    position: 'absolute',
                    left: rect.left - line.left,
                    top: 0,
                    width: rect.width,
                    height: '100%',
                    background: rect.bgColor,
                    // No border-radius - clipped by parent
                  }}
                />
              )
            ))}
          </div>
        )
      })}
    </div>
  )
}

// === HOLD PROGRESS OVERLAY ===
// Shows a background fill from bottom to top during hold
function HoldProgressOverlay({
  lineRects,
  holdProgress
}: {
  lineRects: LineRect[]
  holdProgress: number
}) {
  if (holdProgress === 0) return null

  // Merge rects on the same line for continuous appearance
  const mergedRects = mergeLineRects(lineRects)

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9997 }}>
      {mergedRects.map((rect, idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.bottom - rect.top,
            borderRadius: 3,
            overflow: 'hidden',
          }}
        >
          {/* Progress fill from bottom to top */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: `${holdProgress * 100}%`,
              background: COLORS.progressBg,
              transition: 'none',
            }}
          />
        </div>
      ))}
    </div>
  )
}

// === TOOLTIP COMPONENT ===
function CopyTooltip({
  box,
  text,
  isVisible
}: {
  box: { left: number; top: number; right: number; bottom: number; width: number; height: number }
  text: string
  isVisible: boolean
}) {
  if (!isVisible) return null

  const centerX = box.left + box.width / 2
  const topY = box.top - 3

  return (
    <div
      style={{
        position: 'fixed',
        left: centerX,
        top: topY,
        transform: 'translate(-50%, -100%)',
        background: COLORS.tooltipBg,
        color: COLORS.tooltipText,
        fontSize: 11,
        fontFamily: 'Satoshi, Inter Variable, system-ui',
        fontWeight: 400,
        padding: '6px 10px',
        borderRadius: 6,
        boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
        zIndex: 9999,
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
        opacity: 0,
        animation: 'fadeScaleTooltip 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
      }}
    >
      {text}
    </div>
  )
}

// === COPY HIGHLIGHT OVERLAY ===
export function CopyHighlightOverlay({ editorElement }: { editorElement: HTMLElement | null }) {
  const [highlights, setHighlights] = useState<Map<string, CopyHighlightState>>(new Map())
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const holdStartTimeRef = useRef<number | null>(null)
  const holdRafRef = useRef<number | null>(null)
  const activeMarkIdRef = useRef<string | null>(null)
  const lastHoveredIdRef = useRef<string | null>(null)
  const tooltipVisibleRef = useRef<boolean>(false) // Track if tooltip is currently visible
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null) // Track last pointer position

  // Find all copy-highlight elements and update their bounding boxes
  const updateHighlights = useCallback(() => {
    if (!editorElement) return

    const elements = editorElement.querySelectorAll('[data-copy-highlight]')
    const elementsArray = Array.from(elements)

    // Group elements by their data-copy-id to handle split marks (e.g., when textAppearance
    // is applied to part of a copyHighlight, it splits into multiple DOM elements but
    // should still be treated as one logical highlight)
    const groupedByCopyId = new Map<string, Element[]>()
    elementsArray.forEach((el) => {
      const copyId = el.getAttribute('data-copy-id') || `el-${elementsArray.indexOf(el)}`
      const group = groupedByCopyId.get(copyId) || []
      group.push(el)
      groupedByCopyId.set(copyId, group)
    })

    // Helper to get group ID for an element
    const getGroupId = (el: Element): string => {
      return el.getAttribute('data-copy-id') || `el-${elementsArray.indexOf(el)}`
    }

    // Recalculate which element is under the last known pointer position
    let hoveredId: string | null = null
    if (lastPointerPosRef.current) {
      const { x, y } = lastPointerPosRef.current
      const elementUnderPointer = document.elementFromPoint(x, y)
      const target = elementUnderPointer?.closest('[data-copy-highlight]')
      if (target && editorElement.contains(target)) {
        hoveredId = getGroupId(target)
      }
    }

    setHighlights(prev => {
      const newMap = new Map<string, CopyHighlightState>()

      // Process each group of elements with the same copy-id
      groupedByCopyId.forEach((groupElements, groupId) => {
        const existing = prev.get(groupId)

        // Merge line rects from all elements in the group
        const allLineRects: LineRect[] = []
        groupElements.forEach(el => {
          allLineRects.push(...getLineRects(el))
        })

        const box = calculateBoundingBox(allLineRects)

        // Calculate hover state based on actual pointer position
        const isCurrentlyHovered = groupId === hoveredId

        newMap.set(groupId, {
          isHovering: isCurrentlyHovered,
          isHolding: existing?.isHolding ?? false,
          holdProgress: existing?.holdProgress ?? 0,
          showInstruction: isCurrentlyHovered && !existing?.isHolding,
          showFeedback: existing?.showFeedback ?? false,
          lineRects: allLineRects,
          boundingBox: box,
          markId: groupId,
        })
      })

      // Update the lastHoveredIdRef to match
      lastHoveredIdRef.current = hoveredId

      return newMap
    })
  }, [editorElement])

  // Update on scroll/resize/mutation
  useEffect(() => {
    if (!editorElement) return

    // Initial update
    updateHighlights()

    // Observe mutations
    const observer = new MutationObserver(updateHighlights)
    observer.observe(editorElement, {
      childList: true,
      subtree: true,
      characterData: true
    })

    // Scroll/resize
    window.addEventListener('scroll', updateHighlights, { passive: true })
    window.addEventListener('resize', updateHighlights)

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', updateHighlights)
      window.removeEventListener('resize', updateHighlights)
    }
  }, [editorElement, updateHighlights])

  // Handle pointer events using pointermove for hover detection
  useEffect(() => {
    if (!editorElement) return

    const handlePointerMove = (e: PointerEvent) => {
      // Store the current pointer position for use in updateHighlights
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY }

      // During hold, ignore hover changes
      if (holdStartTimeRef.current !== null) return

      // Use elementFromPoint to get the actual element under the pointer
      // (e.target can be wrong if the event originates from a different element)
      const elementUnderPointer = document.elementFromPoint(e.clientX, e.clientY)

      // Check if we're over a copy-highlight element within our editor
      const target = elementUnderPointer?.closest('[data-copy-highlight]')
      const isWithinEditor = target && editorElement.contains(target)

      // Get group ID based on data-copy-id (elements with same copy-id are grouped)
      let id: string | null = null
      if (isWithinEditor && target) {
        id = target.getAttribute('data-copy-id') || null
        // Fallback to DOM index if no copy-id
        if (!id) {
          const allElements = Array.from(editorElement.querySelectorAll('[data-copy-highlight]'))
          const idx = allElements.indexOf(target)
          if (idx !== -1) {
            id = `el-${idx}`
          }
        }
      }

      // Only update if hover target changed
      if (id === lastHoveredIdRef.current) return

      // Clear previous hover and tooltip
      if (lastHoveredIdRef.current) {
        const prevId = lastHoveredIdRef.current

        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current)
          hoverTimerRef.current = null
        }

        // Reset tooltip tracking
        tooltipVisibleRef.current = false

        // Clear hover and hide tooltip
        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(prevId)
          if (state) {
            newMap.set(prevId, {
              ...state,
              isHovering: false,
              showInstruction: false
            })
          }
          return newMap
        })
      }

      lastHoveredIdRef.current = id

      // Set new hover and show tooltip immediately
      if (id) {
        tooltipVisibleRef.current = true

        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(id)
          if (state) {
            newMap.set(id, { ...state, isHovering: true, showInstruction: true })
          }
          return newMap
        })
      }
    }

    const handlePointerLeave = () => {
      // Clear pointer position when leaving editor
      lastPointerPosRef.current = null

      // Clear hover when leaving editor entirely
      if (lastHoveredIdRef.current && holdStartTimeRef.current === null) {
        const prevId = lastHoveredIdRef.current

        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current)
          hoverTimerRef.current = null
        }

        // Reset tooltip tracking
        tooltipVisibleRef.current = false

        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(prevId)
          if (state) {
            newMap.set(prevId, {
              ...state,
              isHovering: false,
              showInstruction: false
            })
          }
          return newMap
        })

        lastHoveredIdRef.current = null
      }
    }

    const handlePointerDown = (e: PointerEvent) => {
      const target = (e.target as HTMLElement).closest('[data-copy-highlight]') as HTMLElement | null
      if (!target || !editorElement.contains(target)) return

      // Get the group ID based on data-copy-id (elements with same copy-id are grouped)
      let id = target.getAttribute('data-copy-id')
      // Fallback to DOM index if no copy-id
      if (!id) {
        const allElements = Array.from(editorElement.querySelectorAll('[data-copy-highlight]'))
        const idx = allElements.indexOf(target)
        if (idx === -1) return
        id = `el-${idx}`
      }

      // Don't prevent default - allow normal text editing
      // The hold-to-copy only triggers if the user holds long enough

      // Hide instruction immediately when starting hold
      setHighlights(prev => {
        const newMap = new Map(prev)
        const state = newMap.get(id!)
        if (state) {
          newMap.set(id!, { ...state, isHolding: true, showInstruction: false })
        }
        return newMap
      })

      // Start hold progress
      holdStartTimeRef.current = performance.now()
      activeMarkIdRef.current = id

      const animateProgress = () => {
        if (!holdStartTimeRef.current || activeMarkIdRef.current !== id) return

        const elapsed = performance.now() - holdStartTimeRef.current
        const progress = Math.min(elapsed / HOLD_DURATION, 1)

        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(id!)
          if (state) {
            newMap.set(id!, { ...state, holdProgress: progress })
          }
          return newMap
        })

        if (progress < 1) {
          holdRafRef.current = requestAnimationFrame(animateProgress)
        } else {
          // Copy complete! - Get text from ALL elements with this copy-id
          const allElementsWithId = editorElement.querySelectorAll(`[data-copy-id="${id}"]`)
          const text = allElementsWithId.length > 0
            ? Array.from(allElementsWithId).map(el => el.textContent || '').join('')
            : target.textContent || ''
          copyToClipboard(text, id!)
        }
      }

      holdRafRef.current = requestAnimationFrame(animateProgress)
    }

    const handlePointerUp = () => {
      // Cancel if not complete
      const wasHolding = holdStartTimeRef.current !== null
      holdStartTimeRef.current = null

      if (holdRafRef.current) {
        cancelAnimationFrame(holdRafRef.current)
        holdRafRef.current = null
      }

      const id = activeMarkIdRef.current
      if (id) {
        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(id)
          if (state && state.holdProgress < 1) {
            // Reset without feedback (incomplete hold)
            newMap.set(id, { ...state, isHolding: false, holdProgress: 0 })
          }
          return newMap
        })

        // Only clear active if we were actually holding
        if (wasHolding) {
          activeMarkIdRef.current = null
        }
      }
    }

    const copyToClipboard = async (text: string, id: string) => {
      try {
        // Hold-to-copy should only copy plain text, not the copyHighlight formatting
        // This way, pasting will insert plain text without the Kopierfeld styling
        await navigator.clipboard.writeText(text)

        // Show feedback
        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(id)
          if (state) {
            newMap.set(id, {
              ...state,
              isHolding: false,
              holdProgress: 0,
              showFeedback: true
            })
          }
          return newMap
        })

        // Hide feedback after duration
        setTimeout(() => {
          setHighlights(prev => {
            const newMap = new Map(prev)
            const state = newMap.get(id)
            if (state) {
              newMap.set(id, { ...state, showFeedback: false })
            }
            return newMap
          })
        }, TOOLTIP_FEEDBACK_DURATION)

        // Clear hold state
        holdStartTimeRef.current = null
        activeMarkIdRef.current = null

      } catch {
        // Fallback: select text and show hint
        const selection = window.getSelection()
        const range = document.createRange()
        const el = editorElement.querySelector(`[data-copy-id="${id}"]`)
        if (el && selection) {
          range.selectNodeContents(el)
          selection.removeAllRanges()
          selection.addRange(range)
        }

        // Reset state
        holdStartTimeRef.current = null
        activeMarkIdRef.current = null

        setHighlights(prev => {
          const newMap = new Map(prev)
          const state = newMap.get(id)
          if (state) {
            newMap.set(id, { ...state, isHolding: false, holdProgress: 0 })
          }
          return newMap
        })
      }
    }

    // Use pointermove for hover detection (works better with nested elements)
    editorElement.addEventListener('pointermove', handlePointerMove)
    editorElement.addEventListener('pointerleave', handlePointerLeave)
    editorElement.addEventListener('pointerdown', handlePointerDown, true)
    editorElement.addEventListener('pointerup', handlePointerUp, true)
    editorElement.addEventListener('pointercancel', handlePointerUp, true)

    return () => {
      editorElement.removeEventListener('pointermove', handlePointerMove)
      editorElement.removeEventListener('pointerleave', handlePointerLeave)
      editorElement.removeEventListener('pointerdown', handlePointerDown, true)
      editorElement.removeEventListener('pointerup', handlePointerUp, true)
      editorElement.removeEventListener('pointercancel', handlePointerUp, true)

      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
      if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current)
    }
  }, [editorElement])

  // Render overlays via portal
  if (typeof document === 'undefined') return null

  return createPortal(
    <>
      {Array.from(highlights.values()).map((state) => {
        if (!state.boundingBox || !state.markId) return null

        return (
          <div key={state.markId}>
            {/* Background overlay - continuous across entire copyHighlight group */}
            {state.lineRects.length > 0 && (
              <BackgroundOverlay lineRects={state.lineRects} />
            )}
            {/* Hold progress overlay - fills from bottom to top */}
            {state.holdProgress > 0 && state.lineRects.length > 0 && (
              <HoldProgressOverlay
                lineRects={state.lineRects}
                holdProgress={state.holdProgress}
              />
            )}
            <CopyTooltip
              box={state.boundingBox}
              text="Hold to copy"
              isVisible={state.showInstruction && !state.isHolding}
            />
            <CopyTooltip
              box={state.boundingBox}
              text="Copied"
              isVisible={state.showFeedback}
            />
          </div>
        )
      })}
    </>,
    document.body
  )
}

// === TOOLBAR BUTTON HELPER ===
export function toggleCopyHighlight(editor: { commands: { toggleCopyHighlight: () => boolean } }) {
  return editor.commands.toggleCopyHighlight()
}
