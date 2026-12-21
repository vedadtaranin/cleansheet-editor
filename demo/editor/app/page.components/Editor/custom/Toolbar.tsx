import {hasWritingProvider} from './AITextImprovement/provider'
import { useState, useRef, useEffect, useCallback, useMemo, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'

import type { Editor } from '@tiptap/react'
import { TextSelection, NodeSelection } from '@tiptap/pm/state'
import { Fragment } from '@tiptap/pm/model'
import { EMOJI_CATEGORIES, EMOJI_CATEGORY_TABS, DEFAULT_RECENT_EMOJIS, getEmojiDisplayName, getEmojiKeywords, EMOJI_SKIN_TONE_OPTIONS, applyEmojiSkinTone, emojiSupportsSkinTone, type EmojiSkinTone } from './emojiConstants'
import { NUMBER_COLORS, PASTEL_COLORS } from '../../../../lib/palettes'
import FormatButton from './FormatButton'
import SingleWordInlineBox from './AITextImprovement/SingleWordInlineBox'
import MultiWordInlineBox from './AITextImprovement/MultiWordInlineBox'
import CommentMarginBox, { type CommentEntry } from './CommentMarginBox'


const trailingFormelGap = '\u200A'
interface ToolbarProps {
  editor: Editor | null
  isPageReady?: boolean
  commentMarginTarget?: HTMLElement | null
  iconsContainerTarget?: HTMLElement | null
  onHasVisibleCommentBoxes?: (hasVisible: boolean) => void
}

export default function Toolbar({ editor, isPageReady = false, commentMarginTarget, iconsContainerTarget, onHasVisibleCommentBoxes }: ToolbarProps) {
  // Dropdown states
  const [showTextFormatDropdown, setShowTextFormatDropdown] = useState(false)
  const [showMoreHeadingsDropdown, setShowMoreHeadingsDropdown] = useState(false)
  const [showColorsDropdown, setShowColorsDropdown] = useState(false)
  const [showAlignmentDropdown, setShowAlignmentDropdown] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [linkAutoFocus, setLinkAutoFocus] = useState(false)
  const [linkSelection, setLinkSelection] = useState<{ from: number; to: number } | null>(null)
  // Selection rects managed purely via DOM for instant scroll response (no React state)
  const [linkConfirmTooltip, setLinkConfirmTooltip] = useState<
    | { show: true; x: number; y: number; message: string }
    | { show: false }
  >({ show: false })
  const [rainbowTooltip, setRainbowTooltip] = useState<
    | { show: true; x: number; y: number }
    | { show: false }
  >({ show: false })
  const [colorEffectTooltip, setColorEffectTooltip] = useState<
    | { show: true; x: number; y: number; text: string }
    | { show: false }
  >({ show: false })
  const [emojiTabTooltip, setEmojiTabTooltip] = useState<{ x: number; y: number; text: string } | null>(null)
  const [emojiInlineTooltip, setEmojiInlineTooltip] = useState<{ key: string; text: string } | null>(null)

  // Format states
  const [linkUrl, setLinkUrl] = useState('')
  // linkAnchor state removed - position is set directly via DOM for instant scroll tracking
  const [emojiCategory, setEmojiCategory] = useState<string>('smileys')
  const [emojiSearchQuery, setEmojiSearchQuery] = useState('')
  const [emojiSkinTone, setEmojiSkinTone] = useState<EmojiSkinTone>(0)
  const [recentEmojis, setRecentEmojis] = useState<string[]>(DEFAULT_RECENT_EMOJIS)

  const [recentTextColors, setRecentTextColors] = useState<string[]>([])
  const [recentBgColors, setRecentBgColors] = useState<string[]>([])

  // Quick formatting: stores the last applied text appearance for one-click reapply
  const [quickFormat, setQuickFormat] = useState<{ color?: string; bg?: string; effect?: string } | null>(null)

  // Floating toolbar position state
  const [toolbarPosition, setToolbarPosition] = useState<{ x: number; y: number } | null>(null)
  const [toolbarWidth, setToolbarWidth] = useState(0)

  type ToolbarPhase = 'hidden' | 'opening' | 'visible' | 'closing'
  const TOOLBAR_ANIM_MS = 150

  const [toolbarPhase, setToolbarPhase] = useState<ToolbarPhase>('hidden')
  const toolbarPhaseRef = useRef<ToolbarPhase>('hidden')

  const [aiContextBefore, setAiContextBefore] = useState('')
  const [aiContextAfter, setAiContextAfter] = useState('')
  const aiSelectionRef = useRef<{ from: number; to: number } | null>(null)

  const [showAiInline, setShowAiInline] = useState(false)
  const [aiInlineWord, setAiInlineWord] = useState('')
  const [aiInlineAnchor, setAiInlineAnchor] = useState<{ top: number; left: number; width: number } | null>(null)

  const [showAiInlineMulti, setShowAiInlineMulti] = useState(false)
  const [aiInlineText, setAiInlineText] = useState('')

  const showAiInlineAny = showAiInline || showAiInlineMulti

  // Gray selection highlight while the inline AI box is open.
  // Uses DOM rects (like LinkInput) to match native selection geometry.
  const aiInlineSelectionRectsRef = useRef<HTMLDivElement>(null)

  // Refs to avoid dependency array churn in long-lived effects.
  const showAiInlineRef = useRef(false)
  const startCloseRef = useRef<((opts?: { keepDropdowns?: boolean }) => void) | null>(null)
  const startOpenRef = useRef<((next: { from: number; to: number; pos: { x: number; y: number } }) => void) | null>(null)

  const toolbarPositionRef = useRef<{ x: number; y: number } | null>(null)

  const isMouseDownRef = useRef(false)
  const isDragSelectingRef = useRef(false)
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null)
  const mouseDownPosRef = useRef<{ x: number; y: number } | null>(null)
  const lastTripleClickRef = useRef<{ x: number; y: number; at: number; paragraphPos: number | null; computedPosY?: number } | null>(null)
  const lastMouseDownDetailRef = useRef<number>(0)
  const lastMouseDownAtRef = useRef<number>(0)

  const activeSelectionRef = useRef<{ from: number; to: number } | null>(null)
  const latestSelectionRef = useRef<{ from: number; to: number; pos: { x: number; y: number } } | null>(null)
  const pendingSwitchRef = useRef<{ from: number; to: number; pos: { x: number; y: number } } | null>(null)

  const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stableTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stableTokenRef = useRef(0)
  const stableRaf1Ref = useRef<number | null>(null)
  const stableRaf2Ref = useRef<number | null>(null)
  const mouseUpFlushRafRef = useRef<number | null>(null)

  // UI refs
  const dropdownCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)


  // Hover open/close management
  const hoverCloseTimersRef = useRef<Record<string, number>>({})
  const HOVER_CLOSE_DELAY = 140
  type HoverDropdownKey = 'textFormat' | 'colors' | 'alignment' | 'emoji' | 'link'

  // Refs
  const toolbarRef = useRef<HTMLDivElement>(null)
  const textFormatButtonRef = useRef<HTMLButtonElement>(null)
  const textFormatDropdownRef = useRef<HTMLDivElement>(null)
  const colorsButtonRef = useRef<HTMLButtonElement>(null)
  const alignmentButtonRef = useRef<HTMLButtonElement>(null)

  const moreHeadingsBridgeRef = useRef<HTMLDivElement>(null)
  const moreHeadingsSubmenuRef = useRef<HTMLDivElement>(null)

  // Refs for link input floating elements (direct DOM manipulation for smooth scrolling)
  const linkInputRef = useRef<HTMLDivElement>(null)
  const linkSelectionRectsRef = useRef<HTMLDivElement>(null)

  // Editor wrapper container for portal-based link UI (scrolls with content)
  const [editorWrapper, setEditorWrapper] = useState<HTMLElement | null>(null)

  // Get editor wrapper when editor is available
  useEffect(() => {
    if (!editor) return

    // Check immediately
    const wrapper = editor.view?.dom?.parentElement
    if (wrapper) {
      setEditorWrapper(wrapper)
      return
    }

    // Retry on next tick if not yet available
    const raf = requestAnimationFrame(() => {
      const w = editor.view?.dom?.parentElement
      if (w) setEditorWrapper(w)
    })

    return () => cancelAnimationFrame(raf)
  }, [editor])

  type CommentThread = {
    id: string
    selectionText: string
  }

  const [commentThreads, setCommentThreads] = useState<CommentThread[]>([])
  const [commentThreadRangesById, setCommentThreadRangesById] = useState<Record<string, { from: number; to: number }>>({})
  const [commentThreadHeights, setCommentThreadHeights] = useState<Record<string, number>>({})
  const [commentThreadIdealTops, setCommentThreadIdealTops] = useState<Record<string, number>>({})
  const [commentThreadLeft, setCommentThreadLeft] = useState<number>(0)
  const [commentThreadEntriesById, setCommentThreadEntriesById] = useState<Record<string, CommentEntry[]>>({})
  const [skipInitialFocusThreadIds, setSkipInitialFocusThreadIds] = useState<Set<string>>(new Set())
  const [movingThreadIds, setMovingThreadIds] = useState<Set<string>>(new Set())
  // Counter for each thread's moves - used as key suffix to trigger re-mount + animation
  const [threadMoveCounters, setThreadMoveCounters] = useState<Record<string, number>>({})

  // Mini/Expanded view mode per comment thread - each thread can be independently mini or expanded
  const [commentThreadViewModes, setCommentThreadViewModes] = useState<Record<string, 'expanded' | 'mini'>>({})
  // Invisible state per thread - view is rendered but opacity: 0 during transition
  const [invisibleThreadIds, setInvisibleThreadIds] = useState<Set<string>>(new Set())
  const [deletingThreadIds, setDeletingThreadIds] = useState<Set<string>>(new Set())
  const deletingThreadIdsRef = useRef<Set<string>>(new Set())
  // Tracks threads auto-forced to mini due to narrow viewport.
  // Only these threads should auto-expand again when width is available.
  const forcedMiniThreadIdsRef = useRef<Set<string>>(new Set())
  // Track if we just switched from mini to expanded (to skip focus)
  const [expandedFromMini, setExpandedFromMini] = useState(false)
  // Modal view for when there's not enough space on the right
  const [modalCommentId, setModalCommentId] = useState<string | null>(null)
  // Modal closing state - for fade out animation
  const [isModalClosing, setIsModalClosing] = useState(false)
  // Mini icon tooltip
  const [miniIconTooltip, setMiniIconTooltip] = useState<{ x: number; y: number } | null>(null)
  const [toolbarIconTooltip, setToolbarIconTooltip] = useState<
    | { show: true; x: number; y: number; text: string; placement: 'above' | 'below' }
    | { show: false }
  >({ show: false })
  // Ref to updateCommentThreadAnchors - set later, used by switchViewMode
  const updateAnchorsRef = useRef<(() => void) | null>(null)
  // Active (textarea open) and hovered comment thread IDs for text highlighting
  const [activeCommentThreadId, setActiveCommentThreadId] = useState<string | null>(null)
  // Two separate hover states: one from hovering the CommentMarginBox, one from hovering text in editor
  const [boxHoveredThreadId, setBoxHoveredThreadId] = useState<string | null>(null)
  const [textHoveredThreadId, setTextHoveredThreadId] = useState<string | null>(null)
  // Track which thread has cursor/selection in its anchored text
  const [selectionInThreadId, setSelectionInThreadId] = useState<string | null>(null)
  const suppressSelectionInThreadUntilRef = useRef<number>(0)
  const suppressTextHoverUntilRef = useRef<number>(0)
  const suppressBoxHoverUntilRef = useRef<number>(0)
  const bridgeHoverTimeoutsRef = useRef<Record<string, number>>({})
  const bridgeHoveredRef = useRef<Record<string, boolean>>({})
  // Effective hover = either source (box hover takes priority for visual consistency)
  // Include selectionInThreadId for cursor/selection-based highlighting
  const hoveredCommentThreadId = boxHoveredThreadId ?? textHoveredThreadId ?? selectionInThreadId

  // Helper to get view mode for a thread (defaults to 'expanded' for new threads)
  const getThreadViewMode = useCallback((threadId: string): 'expanded' | 'mini' => {
    return commentThreadViewModes[threadId] ?? 'expanded'
  }, [commentThreadViewModes])

  // Helper to switch view mode for a specific thread with transition
  const switchThreadViewMode = useCallback((threadId: string, newMode: 'expanded' | 'mini', options?: { expandedFromMini?: boolean }) => {
    // Any explicit user toggle overrides previous auto-forced behavior.
    if (forcedMiniThreadIdsRef.current.has(threadId)) {
      forcedMiniThreadIdsRef.current.delete(threadId)
    }

    if (options?.expandedFromMini) {
      setExpandedFromMini(true)
    }
    if (newMode === 'mini') {
      setBoxHoveredThreadId(null)
      window.dispatchEvent(new CustomEvent('cs:comment-hover', { detail: { id: threadId, isHovering: false } }))
    }
    // Make this thread invisible and switch mode immediately
    setInvisibleThreadIds(prev => new Set(prev).add(threadId))
    setCommentThreadViewModes(prev => ({ ...prev, [threadId]: newMode }))
    // Wait for layout to settle, then update anchors and show
    setTimeout(() => {
      updateAnchorsRef.current?.()
      // Double requestAnimationFrame to ensure browser has painted opacity: 0 first
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setInvisibleThreadIds(prev => {
            const next = new Set(prev)
            next.delete(threadId)
            return next
          })
        })
      })
    }, 400)
  }, [])

  // Helper to open modal with 100ms delay
  const openModalWithTransition = useCallback((threadId: string) => {
    setTimeout(() => {
      setModalCommentId(threadId)
    }, 100)
  }, [])

  // Helper to close modal with fade out
  const closeModalWithTransition = useCallback(() => {
    // Start fade out animation
    setIsModalClosing(true)
    // Then actually close after animation completes
    setTimeout(() => {
      setModalCommentId(null)
      setIsModalClosing(false)
    }, 150)
  }, [])

  // Block hover effects on page when modal is open
  useEffect(() => {
    if (modalCommentId) {
      // Set global flag to signal other components to hide hover UI
      document.documentElement.dataset.commentModalOpen = 'true'

      return () => {
        delete document.documentElement.dataset.commentModalOpen
      }
    }
  }, [modalCommentId])

  // Constants for space checking
  const COMMENT_BOX_WIDTH = 260
  const MIN_RIGHT_PADDING = 15

  // Reset expandedFromMini after render
  useEffect(() => {
    if (expandedFromMini) {
      // Reset after a short delay so the CommentMarginBox sees the true value
      const timeoutId = setTimeout(() => setExpandedFromMini(false), 100)
      return () => clearTimeout(timeoutId)
    }
  }, [expandedFromMini])

  // Notify parent about visible comment boxes
  useEffect(() => {
    const hasAnyVisibleCommentUi = commentThreads.length > 0
    onHasVisibleCommentBoxes?.(hasAnyVisibleCommentUi)
  }, [commentThreads.length, onHasVisibleCommentBoxes])

  // Auto-switch to mini when viewport edge overlaps comment box
  // Only triggered by ACTUAL resize events, NOT when comments are added
  useEffect(() => {
    if (!commentMarginTarget || commentThreads.length === 0) return

    const checkWidth = () => {
      const marginRect = commentMarginTarget.getBoundingClientRect()
      // Check if there's enough space from margin left edge to viewport right edge
      const availableWidth = window.innerWidth - marginRect.left - MIN_RIGHT_PADDING

      // Switch all expanded threads to mini if not enough space
      if (availableWidth < COMMENT_BOX_WIDTH) {
        const expandedThreadIds = commentThreads
          .filter(t => getThreadViewMode(t.id) === 'expanded')
          .map(t => t.id)
        if (expandedThreadIds.length > 0) {
          expandedThreadIds.forEach((id) => {
            forcedMiniThreadIdsRef.current.add(id)
          })
          // Make all expanded threads invisible
          setInvisibleThreadIds(prev => {
            const next = new Set(prev)
            expandedThreadIds.forEach(id => next.add(id))
            return next
          })
          // Switch them all to mini
          setCommentThreadViewModes(prev => {
            const next = { ...prev }
            expandedThreadIds.forEach(id => { next[id] = 'mini' })
            return next
          })
          // Update anchors and show
          setTimeout(() => {
            updateAnchorsRef.current?.()
            requestAnimationFrame(() => {
              setInvisibleThreadIds(prev => {
                const next = new Set(prev)
                expandedThreadIds.forEach(id => next.delete(id))
                return next
              })
            })
          }, 400)
        }
      } else {
        // Width available again: only restore threads that were auto-forced to mini.
        const forcedMiniIds = commentThreads
          .map((t) => t.id)
          .filter((id) => forcedMiniThreadIdsRef.current.has(id) && getThreadViewMode(id) === 'mini')

        if (forcedMiniIds.length > 0) {
          setExpandedFromMini(true)
          setInvisibleThreadIds((prev) => {
            const next = new Set(prev)
            forcedMiniIds.forEach((id) => next.add(id))
            return next
          })
          setCommentThreadViewModes((prev) => {
            const next = { ...prev }
            forcedMiniIds.forEach((id) => {
              next[id] = 'expanded'
            })
            return next
          })

          forcedMiniIds.forEach((id) => {
            forcedMiniThreadIdsRef.current.delete(id)
          })

          setTimeout(() => {
            updateAnchorsRef.current?.()
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                setInvisibleThreadIds((prev) => {
                  const next = new Set(prev)
                  forcedMiniIds.forEach((id) => next.delete(id))
                  return next
                })
              })
            })
          }, 400)
        }
      }
    }

    // Only listen to resize - no initial check
    // New comments should always open expanded
    window.addEventListener('resize', checkWidth)
    return () => window.removeEventListener('resize', checkWidth)
  }, [commentMarginTarget, commentThreads, commentThreadViewModes, getThreadViewMode])

  useEffect(() => {
    const activeIds = new Set(commentThreads.map((thread) => thread.id))
    const forced = forcedMiniThreadIdsRef.current
    if (!forced.size) return
    Array.from(forced).forEach((id) => {
      if (!activeIds.has(id)) forced.delete(id)
    })
  }, [commentThreads])

  const prevIdealTopsRef = useRef<Record<string, number>>({})
  const pendingCommentThreadHeightsRef = useRef<Record<string, number>>({})
  const commentThreadHeightsRafRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (commentThreadHeightsRafRef.current != null) {
        cancelAnimationFrame(commentThreadHeightsRafRef.current)
        commentThreadHeightsRafRef.current = null
      }
    }
  }, [])

  const queueCommentThreadHeight = useCallback((threadId: string, height: number) => {
    const normalizedHeight = Math.round(height)
    pendingCommentThreadHeightsRef.current[threadId] = normalizedHeight

    if (commentThreadHeightsRafRef.current != null) return
    commentThreadHeightsRafRef.current = requestAnimationFrame(() => {
      commentThreadHeightsRafRef.current = null
      const pending = pendingCommentThreadHeightsRef.current
      pendingCommentThreadHeightsRef.current = {}

      setCommentThreadHeights((prev) => {
        let changed = false
        let next = prev
        for (const [id, h] of Object.entries(pending)) {
          const prevHeight = prev[id]
          if (prevHeight != null && Math.abs(prevHeight - h) <= 1) continue
          if (prevHeight === h) continue
          if (!changed) {
            next = { ...prev }
            changed = true
          }
          next[id] = h
        }
        return changed ? next : prev
      })
    })
  }, [])

  const commentThreadsRef = useRef<CommentThread[]>([])
  const commentThreadRangesRef = useRef<Record<string, { from: number; to: number }>>({})
  const missingAnchorStreakRef = useRef<Record<string, number>>({})
  const commentRecoveryUntilRef = useRef<Record<string, number>>({})
  useEffect(() => {
    commentThreadsRef.current = commentThreads
  }, [commentThreads])

  useEffect(() => {
    commentThreadRangesRef.current = commentThreadRangesById
  }, [commentThreadRangesById])

  const commentAnchorSyncRafIdRef = useRef<number | null>(null)

  const getWrapperAnchorOffsets = useCallback(() => {
    if (!editorWrapper || typeof window === 'undefined') {
      return { top: 0, left: 0, width: 0 }
    }
    const rect = editorWrapper.getBoundingClientRect()
    const style = window.getComputedStyle(editorWrapper)
    const borderTop = parseFloat(style.borderTopWidth || '0') || 0
    const borderLeft = parseFloat(style.borderLeftWidth || '0') || 0

    // Absolutely-positioned children are positioned relative to the padding box.
    // The padding box origin is the inner border edge (i.e. rect + border), NOT the content edge.
    return {
      top: rect.top + borderTop,
      left: rect.left + borderLeft,
      width: rect.width,
    }
  }, [editorWrapper])

  const getCommentThreadLeft = useCallback(() => {
    const offsets = getWrapperAnchorOffsets()
    return Math.round(offsets.width + 18)
  }, [getWrapperAnchorOffsets])

  const sortedCommentThreads = useMemo(() => {
    const next = [...commentThreads]
    next.sort((a, b) => {
      const aTop = commentThreadIdealTops[a.id]
      const bTop = commentThreadIdealTops[b.id]
      const aHasTop = Number.isFinite(aTop)
      const bHasTop = Number.isFinite(bTop)

      // Primary sort by live visual top position so boxes can naturally reflow upward
      // after temporary collision push-downs during reorder operations.
      if (aHasTop && bHasTop && aTop !== bTop) return Number(aTop) - Number(bTop)
      if (aHasTop !== bHasTop) return aHasTop ? -1 : 1

      const aRange = commentThreadRangesById[a.id]
      const bRange = commentThreadRangesById[b.id]
      const aFrom = aRange?.from ?? Number.MAX_SAFE_INTEGER
      const bFrom = bRange?.from ?? Number.MAX_SAFE_INTEGER

      if (aFrom !== bFrom) return aFrom - bFrom

      if (aHasTop && bHasTop && aTop !== bTop) return Number(aTop) - Number(bTop)

      return a.id.localeCompare(b.id)
    })
    return next
  }, [commentThreads, commentThreadRangesById, commentThreadIdealTops])

  const commentThreadLayoutMeta = useMemo(() => {
    const MIN_GAP = 12
    const EXPANDED_GAP = 22
    const MINI_THREAD_HEIGHT = 24
    const EXTRA_GAP_MODE_SWITCH = 10
    const ABSOLUTE_MIN_CLEARANCE = 16
    const layout: Record<string, { top: number; left: number }> = {}
    let prevBottom: number | null = null
    let prevMode: 'expanded' | 'mini' | null = null

    for (const thread of sortedCommentThreads) {
      const idealTop = commentThreadIdealTops[thread.id] ?? 8
      const viewMode = commentThreadViewModes[thread.id] ?? 'expanded'
      // Use actual height from state, with a reasonable minimum
      // Active thread may be taller due to textarea expansion
      const storedHeight = commentThreadHeights[thread.id]
      const height = viewMode === 'mini'
        ? MINI_THREAD_HEIGHT
        : Math.max(storedHeight ?? 140, 64)
      // Extra gap when switching between mini and expanded (either direction)
      const isModeSwitch = prevMode !== null && prevMode !== viewMode
      const extraGap = isModeSwitch ? EXTRA_GAP_MODE_SWITCH : 0
      // Use larger gap between expanded boxes
      const baseGap = (prevMode === 'expanded' && viewMode === 'expanded') ? EXPANDED_GAP : MIN_GAP
      const requiredGap = Math.max(baseGap + extraGap, ABSOLUTE_MIN_CLEARANCE)
      const nextTop: number =
        prevBottom === null
          ? idealTop
          : prevBottom + requiredGap > idealTop
            ? prevBottom + requiredGap
            : idealTop
      layout[thread.id] = { top: nextTop, left: commentThreadLeft }
      prevBottom = nextTop + height
      prevMode = viewMode
    }
    return { layout }
  }, [sortedCommentThreads, commentThreadIdealTops, commentThreadHeights, commentThreadLeft, commentThreadViewModes])

  const isThreadInRecoveryWindow = useCallback((threadId: string) => {
    const until = commentRecoveryUntilRef.current[threadId] ?? 0
    return until > Date.now()
  }, [])

  // Track all threads with significant idealTop changes so swaps animate consistently for both boxes.
  useEffect(() => {
    const prev = prevIdealTopsRef.current
    prevIdealTopsRef.current = commentThreadIdealTops

    const changedIds: string[] = []

    for (const id of Object.keys(commentThreadIdealTops)) {
      // Don't skip recovery-window threads: widget DnD causes temporary anchor loss
      // which sets a recovery window, but the thread genuinely moves (large delta).
      // Widget anchors can move in smaller steps (esp. upward), so use a lower threshold.
      const oldTop = prev[id]
      const newTop = commentThreadIdealTops[id]
      if (oldTop == null || newTop == null) continue
      const delta = Math.abs(newTop - oldTop)
      const anchorEl = typeof document !== 'undefined'
        ? (document.querySelector(`[data-comment-anchor-id="${CSS.escape(id)}"]`) as HTMLElement | null)
        : null
      const isWidgetAnchor = !!anchorEl?.closest?.('.formelbox-wrapper, .toc-wrapper, .copybox-wrapper, .node-hinweis, .node-trennstrich')
      const threshold = isWidgetAnchor ? 8 : 20
      if (delta > threshold) changedIds.push(id)
    }

    // Don't trigger move animation during view mode transitions.
    const isAnyInvisible = invisibleThreadIds.size > 0 || deletingThreadIds.size > 0
    if (!isAnyInvisible && changedIds.length > 0) {
      setMovingThreadIds(new Set(changedIds))
      setThreadMoveCounters(prev => {
        const next = { ...prev }
        for (const id of changedIds) {
          next[id] = (next[id] || 0) + 1
        }
        return next
      })
      const timerId = setTimeout(() => setMovingThreadIds(new Set()), 300)
      return () => clearTimeout(timerId)
    }

    setMovingThreadIds(new Set())
  }, [commentThreadIdealTops, invisibleThreadIds, deletingThreadIds, commentThreads.length])

  useEffect(() => {
    if (!editor) return

    const runCommentAnchorSync = () => {
      const ids = new Set(commentThreadsRef.current.map((t) => t.id))
      if (!ids.size) return

      const markType = editor.state.schema.marks.commentAnchor
      if (!markType) return

      const nextRanges: Record<string, { from: number; to: number }> = {}
      editor.state.doc.descendants((node: any, pos: number) => {
        if (!node?.isText || !node.marks?.length) return
        const mark = node.marks.find((m: any) => m?.type === markType && m?.attrs?.id && ids.has(String(m.attrs.id)))
        if (!mark) return
        const id = String(mark.attrs.id)
        const size = typeof node.text === 'string' ? node.text.length : node.nodeSize
        const from = pos
        const to = pos + size
        const existing = nextRanges[id]
        if (!existing) {
          nextRanges[id] = { from, to }
        } else {
          nextRanges[id] = { from: Math.min(existing.from, from), to: Math.max(existing.to, to) }
        }
      })

      // Widget anchors can have commentId without text marks.
      // Add deterministic ranges directly from node attrs so TOC/widget threads stay ordered
      // and positioned near their widget instead of falling to the end.
      const widgetFormulaBoxType = editor.state.schema.nodes.formulaBox
      const widgetHinweisType = editor.state.schema.nodes.hinweis
      const widgetTrennstrichType = editor.state.schema.nodes.trennstrich
      const widgetTocType = editor.state.schema.nodes.tableOfContents
      const widgetCountdownType = editor.state.schema.nodes.countdown
      const widgetFileManagerType = editor.state.schema.nodes.fileManager
      if (widgetFormulaBoxType || widgetHinweisType || widgetTrennstrichType || widgetTocType || widgetCountdownType || widgetFileManagerType) {
        editor.state.doc.descendants((node: any, pos: number) => {
          if (
            node.type !== widgetFormulaBoxType &&
            node.type !== widgetHinweisType &&
            node.type !== widgetTrennstrichType &&
            node.type !== widgetTocType &&
            node.type !== widgetCountdownType &&
            node.type !== widgetFileManagerType
          ) return
          const id = String(node?.attrs?.commentId ?? '')
          if (!id || !ids.has(id)) return
          const from = pos
          const to = pos + node.nodeSize
          const existing = nextRanges[id]
          if (!existing) {
            nextRanges[id] = { from, to }
          } else {
            nextRanges[id] = {
              from: Math.min(existing.from, from),
              to: Math.max(existing.to, to),
            }
          }
        })
      }

      const root = editor.view?.dom as HTMLElement | null
      const anchorEls = root?.querySelectorAll?.('[data-comment-anchor-id]') ?? []
      anchorEls.forEach((el) => {
        const id = (el as HTMLElement).getAttribute('data-comment-anchor-id')
        if (!id || !ids.has(id)) return

        const anchorElement = el as HTMLElement
        const isWidgetAnchor = !!anchorElement.closest?.('.formelbox-wrapper, .toc-wrapper, .copybox-wrapper, .node-hinweis, .node-trennstrich, .countdown-node-wrapper, .filemanager-node-wrapper')
        if (isWidgetAnchor && nextRanges[id]) {
          return
        }

        // Prefer live DOM-derived positions after drag/drop so ordering updates immediately.
        try {
          const pos = editor.view.posAtDOM(anchorElement as Element, 0)
          const from = Math.max(0, pos)
          const to = from + 1
          const existing = nextRanges[id]
          if (!existing) {
            nextRanges[id] = { from, to }
          } else {
            nextRanges[id] = {
              from: Math.min(existing.from, from),
              to: Math.max(existing.to, to),
            }
          }
        } catch {
          if (!nextRanges[id]) {
            const prev = commentThreadRangesRef.current[id]
            nextRanges[id] = prev ?? { from: 0, to: 0 }
          }
        }
      })

      const dragHoverLock = document.documentElement?.dataset?.csDragHoverLock === 'true'
      const dragHoverUnlockAt = Number(document.documentElement?.dataset?.csDragHoverUnlockAt ?? '0')
      const dropFadeActive = document.documentElement?.dataset?.dropFadeActive === 'true'
      const isDragDropWindow =
        dragHoverLock ||
        dropFadeActive ||
        (Number.isFinite(dragHoverUnlockAt) && dragHoverUnlockAt > Date.now())

      const missingAnchorIds: string[] = []
      const MISSING_ANCHOR_GRACE_TICKS = 16
      const TRANSIENT_ANCHOR_GRACE_TICKS = 3

      const prevStreaks = missingAnchorStreakRef.current
      const nextStreaks: Record<string, number> = {}
      for (const id of ids) {
        const hasRange = !!nextRanges[id]
        nextStreaks[id] = hasRange ? 0 : (prevStreaks[id] ?? 0) + 1
      }
      missingAnchorStreakRef.current = nextStreaks

      const rangeLength = (range?: { from: number; to: number } | null) => {
        if (!range) return 0
        return Math.max(0, Math.max(range.from, range.to) - Math.min(range.from, range.to))
      }

      const hasAnyCommentAnchorInRange = (from: number, to: number) => {
        let found = false
        editor.state.doc.nodesBetween(from, to, (node: any) => {
          if (!node?.isText || !node.marks?.length) return
          const mark = node.marks.find((m: any) => m?.type === markType)
          if (mark) {
            found = true
            return false
          }
        })
        return found
      }

      const findUniqueTextRangeForThread = (id: string) => {
        const thread = commentThreadsRef.current.find((t) => t.id === id)
        const needle = thread?.selectionText?.trim()
        if (!needle || needle.length < 2) return null

        const candidates: Array<{ from: number; to: number }> = []
        editor.state.doc.descendants((node: any, pos: number) => {
          if (!node?.isText || typeof node.text !== 'string') return
          let idx = node.text.indexOf(needle)
          while (idx !== -1) {
            const from = pos + idx
            const to = from + needle.length
            if (!hasAnyCommentAnchorInRange(from, to)) {
              candidates.push({ from, to })
            }
            idx = node.text.indexOf(needle, idx + 1)
          }
        })

        if (candidates.length === 1) return candidates[0]
        return null
      }

      // Guard: during reorder, a thread range can transiently collapse to 1 char.
      // Keep/recover the previous range so highlight and ordering do not break.
      for (const id of ids) {
        const next = nextRanges[id]
        const prev = commentThreadRangesRef.current[id]
        if (!next || !prev) continue

        const liveAnchor = root?.querySelector?.(`[data-comment-anchor-id="${CSS.escape(id)}"]`) as HTMLElement | null
        if (liveAnchor && liveAnchor.isConnected) continue

        const nextLen = rangeLength(next)
        const prevLen = rangeLength(prev)
        const thread = commentThreadsRef.current.find((t) => t.id === id)
        const expectedLen = Math.max(2, thread?.selectionText?.trim().length ?? 0)
        const suspiciousShrink =
          prevLen >= 2 &&
          nextLen > 0 &&
          nextLen < Math.min(prevLen, expectedLen)

        if (!suspiciousShrink) continue

        const recovered = findUniqueTextRangeForThread(id)
        if (recovered) {
          nextRanges[id] = recovered
          commentRecoveryUntilRef.current[id] = Date.now() + 700
          continue
        }

        nextRanges[id] = prev
        commentRecoveryUntilRef.current[id] = Date.now() + (isDragDropWindow ? 700 : 260)
      }

      // Anchors can be transiently absent for a frame during reflow/reorder (drag/drop and fast updates).
      // Keep the last known valid range briefly so boxes don't collapse/overlap and highlights don't vanish.
      for (const id of ids) {
        if (nextRanges[id]) continue
        const prev = commentThreadRangesRef.current[id]
        if (!prev) continue
        if ((prev.from ?? 0) <= 0 && (prev.to ?? 0) <= 0) continue
        const streak = nextStreaks[id] ?? 0
        const maxGrace = isDragDropWindow ? MISSING_ANCHOR_GRACE_TICKS : TRANSIENT_ANCHOR_GRACE_TICKS
        if (streak <= 0 || streak > maxGrace) continue
        nextRanges[id] = prev
        missingAnchorIds.push(id)
        commentRecoveryUntilRef.current[id] = Date.now() + (isDragDropWindow ? 700 : 220)
      }

        // During active drag/drop, keep previous range ordering stable to prevent
        // transient order flips that can visually shove one box into another.
        if (isDragDropWindow) {
          for (const id of ids) {
            const prev = commentThreadRangesRef.current[id]
            const next = nextRanges[id]
            if (!prev || !next) continue
            nextRanges[id] = prev
          }
        }

      // Self-heal: if an anchor disappeared during DnD but thread still exists, reapply mark
      // on the preserved range so highlight/DOM anchor returns.
      if (isDragDropWindow && missingAnchorIds.length > 0) {
        let repairTr = editor.state.tr
        let repaired = false

        const hasMarkInRange = (id: string, from: number, to: number) => {
          let found = false
          editor.state.doc.nodesBetween(from, to, (node: any) => {
            if (!node?.isText || !node.marks?.length) return
            const mark = node.marks.find((m: any) => m?.type === markType && String(m?.attrs?.id ?? '') === id)
            if (mark) {
              found = true
              return false
            }
          })
          return found
        }

        for (const id of missingAnchorIds) {
          const range = nextRanges[id]
          if (!range) continue
          const streak = nextStreaks[id] ?? 0
          if (streak > 2) continue
          const from = Math.max(0, Math.min(range.from, range.to))
          const to = Math.min(editor.state.doc.content.size, Math.max(range.from, range.to))
          if (to <= from) continue
          if (hasMarkInRange(id, from, to)) continue
          // Critical guard: do not heal over another existing comment-anchor range,
          // otherwise two threads can keep stealing the same text segment.
          if (hasAnyCommentAnchorInRange(from, to)) {
            const recovered = findUniqueTextRangeForThread(id)
            if (recovered) {
              nextRanges[id] = recovered
              repairTr = repairTr.addMark(recovered.from, recovered.to, markType.create({ id }))
              repaired = true
              commentRecoveryUntilRef.current[id] = Date.now() + 700
              continue
            }
            continue
          }
          repairTr = repairTr.addMark(from, to, markType.create({ id }))
          repaired = true
        }

        if (repaired) {
          editor.view.dispatch(repairTr)
        }
      }

      // Clear widget comment IDs that no longer have a thread
      const validIds = new Set(Object.keys(nextRanges))
      const formulaBoxType = editor.state.schema.nodes.formulaBox
      const tocType = editor.state.schema.nodes.tableOfContents
      if (formulaBoxType || tocType) {
        let tr = editor.state.tr
        let changed = false
        editor.state.doc.descendants((node: any, pos: number) => {
          if (node.type !== formulaBoxType && node.type !== tocType) return
          const commentId = node.attrs?.commentId
          if (!commentId || validIds.has(String(commentId))) return
          tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, commentId: null })
          changed = true
        })
        if (changed) editor.view.dispatch(tr)
      }

      // 1) Update ranges
      setCommentThreadRangesById((prev) => {
        let changed = false
        const prevKeys = Object.keys(prev)
        const nextKeys = Object.keys(nextRanges)
        if (prevKeys.length !== nextKeys.length) {
          changed = true
        } else {
          for (const key of nextKeys) {
            const a = prev[key]
            const b = nextRanges[key]
            if (!a || a.from !== b.from || a.to !== b.to) {
              changed = true
              break
            }
          }
        }
        return changed ? nextRanges : prev
      })

      // 2) Remove threads whose anchored text was fully deleted
      setCommentThreads((prev) => {
        if (!prev.length) return prev
        const next = prev.filter((t) => {
          if (nextRanges[t.id]) return true
          const recovering = (commentRecoveryUntilRef.current[t.id] ?? 0) > Date.now()
          if (recovering) return true
          const streak = nextStreaks[t.id] ?? 0
          const maxGrace = isDragDropWindow ? MISSING_ANCHOR_GRACE_TICKS : TRANSIENT_ANCHOR_GRACE_TICKS
          // Keep thread briefly during transient anchor gaps.
          return streak > 0 && streak <= maxGrace
        })
        return next.length === prev.length ? prev : next
      })

      // 3) Cleanup per-thread caches for removed threads
      const retainedIds = new Set<string>()
      for (const id of ids) {
        if (nextRanges[id]) {
          retainedIds.add(id)
          continue
        }
        const recovering = (commentRecoveryUntilRef.current[id] ?? 0) > Date.now()
        if (recovering) {
          retainedIds.add(id)
          continue
        }
        const streak = nextStreaks[id] ?? 0
        const maxGrace = isDragDropWindow ? MISSING_ANCHOR_GRACE_TICKS : TRANSIENT_ANCHOR_GRACE_TICKS
        if (streak > 0 && streak <= maxGrace) {
          retainedIds.add(id)
        }
      }

      setCommentThreadHeights((prev) => {
        let changed = false
        const out: Record<string, number> = {}
        for (const [k, v] of Object.entries(prev)) {
          if (retainedIds.has(k)) out[k] = v
          else changed = true
        }
        return changed ? out : prev
      })
      setCommentThreadIdealTops((prev) => {
        let changed = false
        const out: Record<string, number> = {}
        for (const [k, v] of Object.entries(prev)) {
          if (retainedIds.has(k)) out[k] = v
          else changed = true
        }
        return changed ? out : prev
      })
      setCommentThreadEntriesById((prev) => {
        let changed = false
        const out: Record<string, CommentEntry[]> = {}
        for (const [k, v] of Object.entries(prev)) {
          if (retainedIds.has(k)) out[k] = v
          else changed = true
        }
        return changed ? out : prev
      })
    }

    const syncCommentThreadAnchors = ({ transaction }: any) => {
      if (!transaction?.docChanged) return
      if (commentAnchorSyncRafIdRef.current !== null) return
      commentAnchorSyncRafIdRef.current = window.requestAnimationFrame(() => {
        commentAnchorSyncRafIdRef.current = null
        try {
          runCommentAnchorSync()
        } catch {
          // ignore
        }
      })
    }

    editor.on('transaction', syncCommentThreadAnchors)
    return () => {
      editor.off('transaction', syncCommentThreadAnchors)
      if (commentAnchorSyncRafIdRef.current !== null) {
        cancelAnimationFrame(commentAnchorSyncRafIdRef.current)
        commentAnchorSyncRafIdRef.current = null
      }
    }
  }, [editor])

  // (Debug logging removed.)

  // ProseMirror selection can collapse when the editor blurs (e.g., clicking the toolbar).
  // Keep the last non-empty selection so formatting actions can still apply.
  const lastNonEmptySelectionRef = useRef<{ from: number; to: number } | null>(null)

  // Track last selection range to detect mark-only changes (not position changes)
  const lastSelectionRangeRef = useRef<{ from: number; to: number } | null>(null)

  // When clicking the toolbar UI, ProseMirror can transiently collapse the selection.
  // Don't close the toolbar in that case (prevents a visible blink).
  const isToolbarPointerDownRef = useRef(false)
  const lastToolbarUiInteractionAtRef = useRef(0)
  const restoringSelectionRef = useRef(false)

  // When clicking outside the editor (margin, page background), force close
  // and prevent selectionUpdate from reopening until the next valid selection.
  const forcedCloseUntilRef = useRef(0)

  // When toggling formatting (bold, italic, etc.), text metrics change which causes
  // coordsAtPos to return different values. We set this flag before the formatting
  // command and clear it after a RAF to skip position updates during that window.
  const formattingInProgressRef = useRef(false)

  const markToolbarUiInteraction = useCallback(() => {
    lastToolbarUiInteractionAtRef.current = Date.now()
    // This flag is used as an additional signal that selection-collapse is transient.
    isToolbarPointerDownRef.current = true
  }, [])

  const closeAiInline = useCallback((keepSelection: boolean = true, collapseSelection: boolean = true) => {
    // Important: selection updates can happen immediately.
    // If this ref stays true until the next effect tick, the toolbar logic can suppress opening.
    showAiInlineRef.current = false

    // Close the inline UI and clear the gray selection overlay.
    setShowAiInline(false)
    setShowAiInlineMulti(false)
    setAiInlineWord('')
    setAiInlineText('')
    if (aiInlineSelectionRectsRef.current) {
      aiInlineSelectionRectsRef.current.innerHTML = ''
    }

    // If keepSelection is false (e.g. outside click), collapse the selection and don't reopen toolbar.
    if (!keepSelection) {
      if (collapseSelection) {
        forcedCloseUntilRef.current = Date.now() + 220
        try {
          // Collapse selection to end (caret)
          const sel = editor?.state.selection
          if (sel && !sel.empty) {
            editor?.chain().focus().setTextSelection(sel.to).run()
          }
        } catch {
          // ignore
        }
      }
      return
    }

    // UX: when the inline AI closes via Escape, keep the word selected and reopen the toolbar.
    // Inline AI uses a DOM-managed highlight; we restore the real ProseMirror selection first to avoid
    // a 1-frame "no selection" flicker (gray overlay disappears before blue selection returns).
    const sel = aiSelectionRef.current ?? lastNonEmptySelectionRef.current
    if (!editor || !sel) return
    const from = Math.min(sel.from, sel.to)
    const to = Math.max(sel.from, sel.to)
    if (from === to) return

    // Block the normal selectionUpdate auto-open for a beat; we'll reopen via startOpenRef
    // so we always get the standard fade-in (opacity transition from 0 -> 1).
    forcedCloseUntilRef.current = Date.now() + 220

    // Restore selection immediately (same frame) so the blue selection appears seamlessly.
    try {
      editor.chain().focus().setTextSelection({ from, to }).run()
    } catch {
      // ignore
    }

    // Reopen toolbar with the standard fade animation on the next frame.
    window.requestAnimationFrame(() => {
      if (!editor || !editorWrapper) return
      try {
        const start = editor.view.coordsAtPos(from)
        const end = editor.view.coordsAtPos(to)
        const wrapperRect = editorWrapper.getBoundingClientRect()
        const centerX = ((start.left + end.right) / 2) - wrapperRect.left
        const posY = Math.min(start.top, end.top) - wrapperRect.top - 5
        startOpenRef.current?.({ from, to, pos: { x: centerX, y: posY } })
      } catch {
        // ignore
      }
    })
  }, [editor, editorWrapper])

  const extractSingleWordSelection = (text: string): string | null => {
    const t = (text || '').trim()
    if (!t) return null
    if (t.includes('\n')) return null

    const cleaned = t
      .replace(/^[^\p{L}\p{N}]+/gu, '')
      .replace(/[^\p{L}\p{N}]+$/gu, '')

    if (!cleaned) return null
    if (/\s/u.test(cleaned)) return null
    if (!/^[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*$/u.test(cleaned)) return null
    return cleaned
  }

  const extractMultiWordSelection = (text: string): string | null => {
    const t = (text || '').trim()
    if (!t) return null

    // Must contain whitespace to be considered multi-word.
    if (!/\s/u.test(t)) return null

    // Require at least 2 word-ish tokens (unicode letters/digits), otherwise ignore.
    const tokens = (t.match(/[\p{L}\p{N}]+/gu) ?? []).filter(Boolean)
    if (tokens.length < 2) return null

    return t
  }

  const computeInlineAnchorForSelection = useCallback(() => {
    if (!editor) return null
    const pm = editor.view?.dom as HTMLElement | null
    if (!pm) return null

    const wrapper = editorWrapper ?? (editor.view?.dom?.parentElement as HTMLElement | null)
    if (!wrapper) return null

    const sel = aiSelectionRef.current ?? lastNonEmptySelectionRef.current
    if (!sel) return null
    const from = Math.min(sel.from, sel.to)
    const to = Math.max(sel.from, sel.to)
    const anchorPos = to > from ? Math.max(from, to - 1) : to

    try {
      const coords = editor.view.coordsAtPos(anchorPos)
      const pmRect = pm.getBoundingClientRect()

      const wrapperRect = wrapper.getBoundingClientRect()

      const findParaDepth = ($p: any) => {
        let d = $p.depth
        while (d > 0 && !['paragraph', 'heading'].includes($p.node(d)?.type?.name)) d -= 1
        return d > 0 ? d : null
      }

      let paraBottom: number | null = null
      try {
        const $from = editor.state.doc.resolve(from)
        const toInside = to > from ? Math.max(from, to - 1) : to
        const $to = editor.state.doc.resolve(toInside)
        const fromDepth = findParaDepth($from)
        const toDepth = findParaDepth($to)
        let sameParaPos: number | null = null

        if (fromDepth != null) {
          const fromParaPos = $from.before(fromDepth)
          const fromParaNode = $from.node(fromDepth)
          const fromParaEnd = fromParaPos + fromParaNode.nodeSize

          if (toDepth != null) {
            const toParaPos = $to.before(toDepth)
            if (fromParaPos === toParaPos) {
              sameParaPos = fromParaPos
            }
          } else if (toInside <= fromParaEnd) {
            // Full-paragraph selections can resolve $to outside the paragraph.
            // If the selection ends at (or before) the paragraph end, treat it as same paragraph.
            sameParaPos = fromParaPos
          }
        }

        if (sameParaPos != null) {
          const paraDom = editor.view.nodeDOM(sameParaPos) as HTMLElement | null
          const paraRect = paraDom?.getBoundingClientRect?.()
          if (paraRect) paraBottom = paraRect.bottom
        }
      } catch {
        // ignore
      }

      // Align to the actual writable text column (exclude ProseMirror padding).
      // This makes the inline box span exactly from left-to-right like the text.
      const cs = window.getComputedStyle(pm)
      const padLeft = Number.parseFloat(cs.paddingLeft || '0') || 0
      const padRight = Number.parseFloat(cs.paddingRight || '0') || 0
      const left = pmRect.left + padLeft
      const width = Math.max(0, pmRect.width - padLeft - padRight)
      return {
        top: Math.round(((paraBottom ?? coords.bottom) + 10) - wrapperRect.top),
        left: Math.round(left - wrapperRect.left),
        width: Math.round(width),
      }
    } catch {
      return null
    }
  }, [editor, editorWrapper])

  const replaceAiSelection = useCallback((nextText: string) => {
    if (!editor) return false

    // Close inline AI *before* we change selection.
    // Otherwise the selectionUpdate event is suppressed (showAiInlineRef=true) and the toolbar won't reopen.
    if (showAiInlineRef.current) {
      closeAiInline()
    }

    const sel = aiSelectionRef.current
    if (!sel) return false

    const from = Math.min(sel.from, sel.to)
    const to = Math.max(sel.from, sel.to)
    if (from === to) return false

    const insertedLength = String(nextText || '').length
    const nextTo = Math.max(from, from + insertedLength)
    const ok = editor
      .chain()
      .focus()
      .insertContentAt({ from, to }, nextText)
      // Keep the inserted word fully selected so the toolbar opens again.
      .setTextSelection({ from, to: nextTo })
      .run()
    if (ok) {
      aiSelectionRef.current = null
      lastNonEmptySelectionRef.current = { from, to: nextTo }
    }
    return ok
  }, [editor, closeAiInline])

  const getSelectionTextSnapshot = useCallback(() => {
    if (!editor) return ''

    const sel = lastNonEmptySelectionRef.current ?? {
      from: editor.state.selection.from,
      to: editor.state.selection.to,
    }
    const from = Math.min(sel.from, sel.to)
    const to = Math.max(sel.from, sel.to)
    if (from === to) return ''
    return editor.state.doc.textBetween(from, to, '\n')
  }, [editor])

  const openCommentBox = useCallback(() => {
    if (!editor || !editorWrapper) return
    const sel = lastNonEmptySelectionRef.current ?? {
      from: editor.state.selection.from,
      to: editor.state.selection.to,
    }
    const from = Math.min(sel.from, sel.to)
    const to = Math.max(sel.from, sel.to)
    if (from === to) return

    const text = editor.state.doc.textBetween(from, to, ' ').replace(/\s+/g, ' ').trim()
    if (!text) return

    try {
      const id = `c-${Date.now()}-${Math.random().toString(16).slice(2)}`
      // Close toolbar immediately and block reopen
      forcedCloseUntilRef.current = Date.now() + 500
      startCloseRef.current?.()

      // Suppress selection-based highlight during create -> focus transition (skip light yellow)
      suppressSelectionInThreadUntilRef.current = Date.now() + 100
      setActiveCommentThreadId(id)

      // New thread starts in expanded mode with invisible transition
      setCommentThreadViewModes(prev => ({ ...prev, [id]: 'expanded' }))
      setInvisibleThreadIds(prev => new Set(prev).add(id))
      setTimeout(() => {
        updateAnchorsRef.current?.()
        // Double requestAnimationFrame to ensure browser has painted opacity: 0 first
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setInvisibleThreadIds(prev => {
              const next = new Set(prev)
              next.delete(id)
              return next
            })
          })
        })
      }, 400)

      // IMPORTANT: Add thread to list FIRST before setting mark
      // This prevents the anchor sync from immediately removing the thread
      // (sync checks commentThreadsRef.current for valid IDs)
      setCommentThreads((prev) => {
        // Avoid duplicates if the command fires twice.
        if (prev.some((t) => t.id === id)) return prev
        const next = [...prev, { id, selectionText: text }]
        // Also update the ref synchronously so the sync logic sees it
        commentThreadsRef.current = next
        return next
      })

      // Seed range immediately so the first render doesn't fall back to top=8.
      setCommentThreadRangesById((prev) => {
        if (prev[id] && prev[id].from === from && prev[id].to === to) return prev
        return { ...prev, [id]: { from, to } }
      })

      // Now set the mark - the sync will find the thread in the list
      // Then move cursor to end of selection so user can continue typing
      editor
        .chain()
        .focus()
        .setTextSelection({ from, to })
        .setMark('commentAnchor', { id })
        .run()

      // Move cursor to end of selection after mark is applied
      editor.commands.setTextSelection(to)

      // Seed left/top immediately so the first paint doesn't render at left=0/top=8 and then slide.
      try {
        const offsets = getWrapperAnchorOffsets()
        const nextLeft = getCommentThreadLeft()
        setCommentThreadLeft(nextLeft)

        const root = editor.view?.dom as HTMLElement | null
        const els = root?.querySelectorAll?.(`[data-comment-anchor-id="${id}"]`) ?? null
        let minTop = Number.POSITIVE_INFINITY
        if (els && els.length) {
          els.forEach((el) => {
            const rect = (el as HTMLElement).getBoundingClientRect()
            if (rect.height <= 0 || rect.width <= 0) return
            if (rect.top < minTop) minTop = rect.top
          })
        }

        // Convert viewport coords -> wrapper content coords
        const seededTop = Number.isFinite(minTop) ? Math.round(minTop - offsets.top + editorWrapper.scrollTop) : null
        if (seededTop !== null) {
          setCommentThreadIdealTops((prev) => {
            if (prev[id] === seededTop) return prev
            return { ...prev, [id]: Math.max(8, seededTop) }
          })
        }
      } catch {
        // ignore
      }
    } catch {
      // ignore
    }
  }, [editor, editorWrapper, getCommentThreadLeft, getWrapperAnchorOffsets])

  const createWidgetCommentThread = useCallback((detail: { id: string; from: number; to: number; label?: string }) => {
    if (!editor || !editorWrapper) return
    if (!detail?.id) return

    const debugCommentScroll = (_phase: string, _extra?: Record<string, unknown>) => {}

    const preservedWindowX = window.scrollX
    const preservedWindowY = window.scrollY
    const preservedWrapperScrollTop = editorWrapper.scrollTop
    const restoreViewScroll = () => {
      window.scrollTo(preservedWindowX, preservedWindowY)
      editorWrapper.scrollTop = preservedWrapperScrollTop
    }
    const restoreViewScrollSoon = () => {
      debugCommentScroll('restore-soon:start')
      requestAnimationFrame(() => {
        restoreViewScroll()
        debugCommentScroll('restore-soon:raf')
      })
      window.setTimeout(() => {
        restoreViewScroll()
        debugCommentScroll('restore-soon:timeout0')
      }, 0)
    }

    const { id, from, to } = detail
    const text = (detail.label || 'Widget').trim()
    if (!text) return

    if (commentThreadsRef.current.some((t) => t.id === id)) {
      setActiveCommentThreadId(id)
      setCommentThreadViewModes(prev => ({ ...prev, [id]: 'expanded' }))
      return
    }

    forcedCloseUntilRef.current = Date.now() + 2200
    startCloseRef.current?.()
    debugCommentScroll('after-start-close')
    restoreViewScrollSoon()

    suppressSelectionInThreadUntilRef.current = Date.now() + 100
    setActiveCommentThreadId(id)

    setCommentThreadViewModes(prev => ({ ...prev, [id]: 'expanded' }))
    setInvisibleThreadIds(prev => new Set(prev).add(id))
    debugCommentScroll('after-set-expanded')
    restoreViewScrollSoon()
    setTimeout(() => {
      restoreViewScroll()
      debugCommentScroll('timeout400:after-restore')
      updateAnchorsRef.current?.()
      requestAnimationFrame(() => {
        setInvisibleThreadIds(prev => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })

        requestAnimationFrame(() => {
          try {
            const threadRoot = document.querySelector(`[data-comment-thread-id="${CSS.escape(id)}"]`) as HTMLElement | null
            const input = threadRoot?.querySelector('textarea') as HTMLTextAreaElement | null
            if (!input) return
            const prevWindowX = window.scrollX
            const prevWindowY = window.scrollY
            const prevWrapperScrollTop = editorWrapper.scrollTop
            try {
              input.focus({ preventScroll: true })
              debugCommentScroll('focus-thread-input:preventScroll')
            } catch {
              input.focus()
              debugCommentScroll('focus-thread-input:fallback')
            }
            const len = input.value.length
            input.setSelectionRange(len, len)
            requestAnimationFrame(() => {
              window.scrollTo(prevWindowX, prevWindowY)
              editorWrapper.scrollTop = prevWrapperScrollTop
              restoreViewScroll()
              requestAnimationFrame(() => {
                restoreViewScroll()
              })
              window.setTimeout(() => {
                restoreViewScroll()
              }, 120)
            })
          } catch {
            // ignore
          }
        })
      })
    }, 400)

    setCommentThreads((prev) => {
      if (prev.some((t) => t.id === id)) return prev
      const next = [...prev, { id, selectionText: text }]
      commentThreadsRef.current = next
      return next
    })

    setCommentThreadRangesById((prev) => {
      if (prev[id] && prev[id].from === from && prev[id].to === to) return prev
      return { ...prev, [id]: { from, to } }
    })

    try {
      const offsets = getWrapperAnchorOffsets()
      const nextLeft = getCommentThreadLeft()
      setCommentThreadLeft(nextLeft)

      const root = editor.view?.dom as HTMLElement | null
      const els = root?.querySelectorAll?.(`[data-comment-anchor-id="${id}"]`) ?? null
      let minTop = Number.POSITIVE_INFINITY
      if (els && els.length) {
        els.forEach((el) => {
          const rect = (el as HTMLElement).getBoundingClientRect()
          if (rect.height <= 0 || rect.width <= 0) return
          if (rect.top < minTop) minTop = rect.top
        })
      }
      const seededTop = Number.isFinite(minTop) ? Math.round(minTop - offsets.top + editorWrapper.scrollTop) : null
      if (seededTop !== null) {
        setCommentThreadIdealTops((prev) => {
          if (prev[id] === seededTop) return prev
          return { ...prev, [id]: Math.max(8, seededTop) }
        })
      }
    } catch {
      // ignore
    }
    requestAnimationFrame(() => {
      restoreViewScroll()
    })
  }, [editor, editorWrapper, getCommentThreadLeft, getWrapperAnchorOffsets])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { id: string; from: number; to: number; label?: string }
      createWidgetCommentThread(detail)
    }
    window.addEventListener('cs:comment-widget', handler as EventListener)
    return () => window.removeEventListener('cs:comment-widget', handler as EventListener)
  }, [createWidgetCommentThread])

  useEffect(() => {
    ;(window as unknown as { __CS_CREATE_WIDGET_COMMENT__?: (detail: { id: string; from: number; to: number; label?: string }) => void }).__CS_CREATE_WIDGET_COMMENT__ =
      (detail) => createWidgetCommentThread(detail)
    return () => {
      delete (window as unknown as { __CS_CREATE_WIDGET_COMMENT__?: unknown }).__CS_CREATE_WIDGET_COMMENT__
    }
  }, [createWidgetCommentThread])

  const updateCommentThreadAnchors = useCallback(() => {
    if (!editor || !editorWrapper) return
    const offsets = getWrapperAnchorOffsets()
    const left = getCommentThreadLeft()
    setCommentThreadLeft((prev) => (prev === left ? prev : left))
    const wrapperScrollTop = editorWrapper.scrollTop

    const getCommentAnchorDomTop = (id: string): number | null => {
      try {
        const root = editor.view?.dom as HTMLElement | null
        if (!root || typeof document === 'undefined') return null
        const els = root.querySelectorAll(`[data-comment-anchor-id="${id}"]`)
        if (!els || els.length === 0) return null
        let minTop = Number.POSITIVE_INFINITY
        els.forEach((el) => {
          const rect = (el as HTMLElement).getBoundingClientRect()
          if (rect.height <= 0 || rect.width <= 0) return
          if (rect.top < minTop) minTop = rect.top
        })
        return Number.isFinite(minTop) ? minTop : null
      } catch {
        return null
      }
    }

    const getSelectionHighlightTop = (from: number, to: number): number => {
      try {
        if (typeof document === 'undefined') {
          return editor.view.coordsAtPos(from).top
        }

        const start = editor.view.domAtPos(from)
        const end = editor.view.domAtPos(to)

        const range = document.createRange()
        range.setStart(start.node, start.offset)
        range.setEnd(end.node, end.offset)

        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)
        if (rects.length > 0) {
          return Math.min(...rects.map((r) => r.top))
        }

        const rect = range.getBoundingClientRect()
        if (rect && rect.height > 0) return rect.top
      } catch {
        // ignore
      }

      try {
        return editor.view.coordsAtPos(from).top
      } catch {
        return 0
      }
    }

    const nextIdealTops: Record<string, number> = {}
    for (const thread of commentThreads) {
      try {
        const range = commentThreadRangesById[thread.id]
        if (!range) continue
        const from = Math.min(range.from, range.to)
        const to = Math.max(range.from, range.to)

        // Prefer DOM measurement of the actual commentAnchor spans.
        const domTop = getCommentAnchorDomTop(thread.id)
        const highlightTop = domTop ?? getSelectionHighlightTop(from, to)
        // Convert viewport coords -> wrapper content coords so anchors stay correct on long scroll jumps.
        const idealTop = Math.max(0, Math.round(highlightTop - offsets.top + wrapperScrollTop))
        nextIdealTops[thread.id] = idealTop

      } catch {
        // ignore
      }
    }
    setCommentThreadIdealTops((prev) => {
      const next: Record<string, number> = {}
      const threadIds = new Set(commentThreads.map((thread) => thread.id))

      for (const id of threadIds) {
        const measuredTop = nextIdealTops[id]
        if (typeof measuredTop === 'number' && Number.isFinite(measuredTop)) {
          next[id] = measuredTop
          continue
        }

        const prevTop = prev[id]
        if (typeof prevTop === 'number' && Number.isFinite(prevTop)) {
          next[id] = prevTop
          continue
        }

        next[id] = 8
      }

      const prevKeys = Object.keys(prev)
      const nextKeys = Object.keys(next)
      if (prevKeys.length !== nextKeys.length) return next
      for (const key of nextKeys) {
        if (prev[key] !== next[key]) return next
      }
      return prev
    })
  }, [commentThreads, commentThreadRangesById, editor, editorWrapper, getCommentThreadLeft, getWrapperAnchorOffsets])

  // Keep ref updated so switchViewMode can call it
  useEffect(() => {
    updateAnchorsRef.current = updateCommentThreadAnchors
  }, [updateCommentThreadAnchors])

  useEffect(() => {
    if (!commentThreads.length) return

    let rafId: number | null = null
    const schedule = () => {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        rafId = null
        updateCommentThreadAnchors()
      })
    }

    schedule() // Initial
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)

    // Also update when doc content changes (lines moved, text edited)
    const handleTransaction = ({ transaction }: any) => {
      if (transaction?.docChanged) {
        schedule()
      }
    }
    editor?.on('transaction', handleTransaction)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      editor?.off('transaction', handleTransaction)
    }
  }, [commentThreads.length, commentThreadRangesById, updateCommentThreadAnchors, editor])

  const clearWidgetCommentId = useCallback((threadId: string) => {
    if (!editor) return
    const formulaBoxType = editor.state.schema.nodes.formulaBox
    const tocType = editor.state.schema.nodes.tableOfContents
    const copyBoxType = editor.state.schema.nodes.copyBox
    const hinweisType = editor.state.schema.nodes.hinweis
    const trennstrichType = editor.state.schema.nodes.trennstrich
    const countdownType = editor.state.schema.nodes.countdown
    const fileManagerType = editor.state.schema.nodes.fileManager
    const codeBoxType = editor.state.schema.nodes.codeBox
    if (!formulaBoxType && !tocType && !copyBoxType && !hinweisType && !trennstrichType && !countdownType && !fileManagerType && !codeBoxType) return
    let tr = editor.state.tr
    let changed = false
    editor.state.doc.descendants((node: any, pos: number) => {
      if (
        node.type !== formulaBoxType &&
        node.type !== tocType &&
        node.type !== copyBoxType &&
        node.type !== hinweisType &&
        node.type !== trennstrichType &&
        node.type !== countdownType &&
        node.type !== fileManagerType &&
        node.type !== codeBoxType
      ) return
      const commentId = node.attrs?.commentId
      if (!commentId || String(commentId) !== threadId) return
      tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, commentId: null })
      changed = true
    })
    if (changed) editor.view.dispatch(tr)
  }, [editor])

  const isThreadEmpty = useCallback((threadId: string) => {
    const entries = commentThreadEntriesById[threadId] ?? []
    if (!entries.length) return true
    return entries.every((entry) => {
      const hasText = typeof entry.text === 'string' && entry.text.trim().length > 0
      const hasAttachment = !!entry.attachment
      const hasAttachments = Array.isArray(entry.attachments) && entry.attachments.length > 0
      return !hasText && !hasAttachment && !hasAttachments
    })
  }, [commentThreadEntriesById])

  const deleteCommentThreadWithFade = useCallback((threadId: string) => {
    const logDeleteFlow = (_event: string, _extra?: Record<string, unknown>) => {}

    if (deletingThreadIdsRef.current.has(threadId)) {
      logDeleteFlow('skip-duplicate')
      return
    }
    deletingThreadIdsRef.current.add(threadId)
    setDeletingThreadIds((prev) => new Set(prev).add(threadId))
    logDeleteFlow('start')

    // Prevent toolbar from reopening when comment is deleted
    forcedCloseUntilRef.current = Date.now() + 500

    // Fade out first so UI responds instantly on click.
    setInvisibleThreadIds((prev) => new Set(prev).add(threadId))
    logDeleteFlow('set-invisible')

    // Defer cleanup by one frame so hide paint happens before hover/selection churn.
    requestAnimationFrame(() => {
      logDeleteFlow('raf-start')
      // Suppress selection-based highlight during delete (skip light yellow)
      const suppressUntil = Date.now() + 600
      suppressSelectionInThreadUntilRef.current = suppressUntil
      suppressTextHoverUntilRef.current = suppressUntil
      suppressBoxHoverUntilRef.current = suppressUntil
      setActiveCommentThreadId(null)
      setSelectionInThreadId(null)
      setTextHoveredThreadId(null)
      setBoxHoveredThreadId(null)
      setMovingThreadIds(new Set())

      clearWidgetCommentId(threadId)

      // Remove the anchor mark after fade starts to avoid visual flash and input lag.
      // We scan the ENTIRE document for marks with this thread id rather than relying
      // on the cached range, which becomes stale after the text has been moved via drag-drop.
      try {
        if (editor) {
          editor.commands.command(({ tr, state, dispatch }) => {
            const markType = state.schema.marks.commentAnchor
            if (!markType) return false

            // Collect all ranges that carry this comment's mark
            const rangesToRemove: { from: number; to: number }[] = []
            state.doc.descendants((node, pos) => {
              if (!node.isText) return
              const hasMark = node.marks.some(
                (m) => m.type === markType && m.attrs.id === threadId
              )
              if (hasMark) {
                rangesToRemove.push({ from: pos, to: pos + node.nodeSize })
              }
            })

            if (rangesToRemove.length === 0) {
              // Fallback: try the cached range in case the doc scan missed it
              const range = commentThreadRangesById[threadId]
              if (range) {
                tr.removeMark(range.from, range.to, markType)
              }
            } else {
              for (const r of rangesToRemove) {
                tr.removeMark(r.from, r.to, markType)
              }
            }

            if (dispatch) dispatch(tr)
            return true
          })
          logDeleteFlow('mark-removed', { docScan: true })
        } else {
          logDeleteFlow('mark-removed', { hasRange: false })
        }
      } catch {
        logDeleteFlow('mark-remove-error')
      }
    })

    setTimeout(() => {
      logDeleteFlow('timeout-remove-start')
      setCommentThreads((prev) => prev.filter((t) => t.id !== threadId))
      setCommentThreadHeights((prev) => {
        const { [threadId]: _removed, ...rest } = prev
        return rest
      })
      setCommentThreadIdealTops((prev) => {
        const { [threadId]: _removed, ...rest } = prev
        return rest
      })
      setCommentThreadRangesById((prev) => {
        const { [threadId]: _removed, ...rest } = prev
        return rest
      })
      setCommentThreadEntriesById((prev) => {
        const { [threadId]: _removed, ...rest } = prev
        return rest
      })
      setCommentThreadViewModes((prev) => {
        const { [threadId]: _removed, ...rest } = prev
        return rest
      })
      setInvisibleThreadIds((prev) => {
        const next = new Set(prev)
        next.delete(threadId)
        return next
      })
      setDeletingThreadIds((prev) => {
        const next = new Set(prev)
        next.delete(threadId)
        return next
      })
      deletingThreadIdsRef.current.delete(threadId)
      logDeleteFlow('timeout-remove-done')
    }, 400)
  }, [commentThreadRangesById, editor, clearWidgetCommentId, invisibleThreadIds.size])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { id?: string } | undefined
      const threadId = detail?.id
      if (!threadId) return
      deleteCommentThreadWithFade(String(threadId))
    }

    window.addEventListener('cs:comment-widget-delete', handler as EventListener)
    return () => {
      window.removeEventListener('cs:comment-widget-delete', handler as EventListener)
    }
  }, [deleteCommentThreadWithFade])

  // Update comment anchor highlight states based on active/hovered thread
  useEffect(() => {
    if (!editor) return
    const root = editor.view?.dom as HTMLElement | null
    if (!root) return

    // Inject a dynamic <style> tag with the specific thread IDs
    // This survives ProseMirror's DOM re-renders

    // Find or create the dynamic style element
    let styleEl = document.getElementById('comment-highlight-styles') as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = 'comment-highlight-styles'
      document.head.appendChild(styleEl)
    }

    // Build CSS rules based on current state
    // Use ::before pseudo-element for background so cursor stays in foreground
    let css = ''

    // Hover state - darker yellow (for mouse hover OR cursor in text)
    if (hoveredCommentThreadId && hoveredCommentThreadId !== activeCommentThreadId) {
      const escapedId = CSS.escape(hoveredCommentThreadId)
      css += `
        /* Hover state for thread: ${hoveredCommentThreadId} */
        span[data-comment-anchor-id="${escapedId}"]::before {
          background-color: rgba(253, 224, 71, 0.7) !important;
        }
        span[data-comment-anchor-id="${escapedId}"] {
          border-bottom-color: rgba(202, 138, 4, 0.85) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .formelbox-comment-line {
          background-color: rgba(253, 224, 71, 0.9) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .toc-comment-line {
          background-color: rgba(253, 224, 71, 0.95) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .copybox-comment-line {
          background-color: rgba(253, 224, 71, 0.9) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .shared-widget-comment-line {
          background-color: rgba(253, 224, 71, 0.9) !important;
        }
      `
    }

    // Active state - darkest yellow (textarea in CommentBox is focused)
    if (activeCommentThreadId) {
      const escapedId = CSS.escape(activeCommentThreadId)
      css += `
        /* Active state for thread: ${activeCommentThreadId} */
        span[data-comment-anchor-id="${escapedId}"]::before {
          background-color: rgba(250, 204, 21, 0.7) !important;
        }
        span[data-comment-anchor-id="${escapedId}"] {
          border-bottom-color: rgba(161, 98, 7, 0.9) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .formelbox-comment-line {
          background-color: rgba(250, 204, 21, 0.9) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .toc-comment-line {
          background-color: rgba(250, 204, 21, 0.95) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .copybox-comment-line {
          background-color: rgba(250, 204, 21, 0.9) !important;
        }
        [data-comment-anchor-id="${escapedId}"] .shared-widget-comment-line {
          background-color: rgba(250, 204, 21, 0.9) !important;
        }
      `
    }

    styleEl.textContent = css
  }, [editor, activeCommentThreadId, hoveredCommentThreadId, selectionInThreadId])

  // Listen for hover on comment anchor spans in the editor
  useEffect(() => {
    if (!editor) return
    const root = editor.view?.dom as HTMLElement | null
    if (!root) return

    let currentHoveredId: string | null = null

    const handleMouseMove = (e: MouseEvent) => {
      if (Date.now() < suppressTextHoverUntilRef.current) {
        if (currentHoveredId !== null) {
          currentHoveredId = null
          setTextHoveredThreadId(null)
        }
        return
      }
      const target = e.target as HTMLElement
      if (!target) return

      const anchor = target.closest?.('[data-comment-anchor-id]') as HTMLElement | null
      const newId = anchor?.getAttribute('data-comment-anchor-id') ?? null

      if (newId !== currentHoveredId) {
        currentHoveredId = newId
        setTextHoveredThreadId(newId)
      }
    }

    const handleMouseLeave = () => {
      if (currentHoveredId !== null) {
        currentHoveredId = null
        setTextHoveredThreadId(null)
      }
    }

    root.addEventListener('mousemove', handleMouseMove)
    root.addEventListener('mouseleave', handleMouseLeave)

    return () => {
      root.removeEventListener('mousemove', handleMouseMove)
      root.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [editor, commentThreads.length])

  // Track cursor/selection position within comment anchors
  useEffect(() => {
    if (!editor) return
    if (commentThreads.length === 0) {
      setSelectionInThreadId(null)
      return
    }

    const checkSelectionInCommentAnchor = () => {
      const sel = editor.state.selection
      const from = sel.from
      const to = sel.to

      // Check if cursor/selection overlaps with any comment anchor
      const markType = editor.state.schema.marks.commentAnchor
      if (!markType) {
        setSelectionInThreadId(null)
        return
      }

      // Use a unified approach: scan the range [from-1, to+1] to catch cursor at boundaries
      // For empty selection (cursor), this checks the characters around the cursor
      // For range selection, this checks all characters in the selection
      let foundId: string | null = null
      const docSize = editor.state.doc.content.size
      const scanFrom = Math.max(0, from - 1)
      const scanTo = Math.min(docSize, to + 1)

      editor.state.doc.nodesBetween(scanFrom, scanTo, (node, pos) => {
        if (foundId) return false
        if (!node.isText) return true
        const nodeMark = node.marks.find(m => m.type === markType)
        if (nodeMark && nodeMark.attrs?.id) {
          // Check if the cursor/selection actually overlaps with this marked range
          const nodeEnd = pos + node.nodeSize
          // For cursor: from === to, check if cursor is within [pos, nodeEnd]
          // For selection: check if [from, to] overlaps with [pos, nodeEnd]
          const overlaps = from < nodeEnd && to > pos
          if (overlaps) {
            foundId = String(nodeMark.attrs.id)
            return false
          }
        }
        return true
      })

      // If suppressed AND cursor is NOT in a comment anchor, set null (prevent flash)
      // If cursor IS in a comment anchor, ALWAYS set it (legitimate highlighting)
      const now = Date.now()
      const suppressUntil = suppressSelectionInThreadUntilRef.current
      if (now < suppressUntil && !foundId) {
        setSelectionInThreadId(null)
        return
      }

      setSelectionInThreadId(foundId)
    }

    // Check on mount
    checkSelectionInCommentAnchor()

    // Listen for selection changes
    const handleSelectionUpdate = () => {
      checkSelectionInCommentAnchor()
    }

    editor.on('selectionUpdate', handleSelectionUpdate)
    editor.on('update', handleSelectionUpdate)

    return () => {
      editor.off('selectionUpdate', handleSelectionUpdate)
      editor.off('update', handleSelectionUpdate)
    }
  }, [editor, commentThreads.length])

  const getSelectionContextSnapshot = useCallback(() => {
    if (!editor) return { before: '', after: '' }

    const sel = lastNonEmptySelectionRef.current ?? {
      from: editor.state.selection.from,
      to: editor.state.selection.to,
    }
    const from = Math.min(sel.from, sel.to)
    const to = Math.max(sel.from, sel.to)

    const doc = editor.state.doc
    const maxPos = doc.content.size

    // We only need a small amount of local context for language disambiguation.
    // If the selection sits at a paragraph boundary, keep expanding the search window
    // until we have enough words (or hit the start/end of the document).
    const CONTEXT_WORDS = 4
    const INITIAL_WINDOW_CHARS = 320
    const MAX_WINDOW_CHARS = 6000

    const getWords = (text: string) =>
      (text || '')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .filter(Boolean)

    const collectBeforeWords = () => {
      let windowChars = INITIAL_WINDOW_CHARS
      let words: string[] = []
      while (true) {
        const start = Math.max(0, from - windowChars)
        const raw = doc.textBetween(start, Math.max(0, from), ' ')
        const all = getWords(raw)
        words = all.slice(-CONTEXT_WORDS)

        const atStart = start === 0
        const enough = words.length >= CONTEXT_WORDS
        const canExpand = windowChars < MAX_WINDOW_CHARS && !atStart

        if (enough || !canExpand) return words.join(' ')
        windowChars = Math.min(MAX_WINDOW_CHARS, windowChars * 2)
      }
    }

    const collectAfterWords = () => {
      let windowChars = INITIAL_WINDOW_CHARS
      let words: string[] = []
      while (true) {
        const end = Math.min(maxPos, to + windowChars)
        const raw = doc.textBetween(Math.min(maxPos, to), end, ' ')
        const all = getWords(raw)
        words = all.slice(0, CONTEXT_WORDS)

        const atEnd = end === maxPos
        const enough = words.length >= CONTEXT_WORDS
        const canExpand = windowChars < MAX_WINDOW_CHARS && !atEnd

        if (enough || !canExpand) return words.join(' ')
        windowChars = Math.min(MAX_WINDOW_CHARS, windowChars * 2)
      }
    }

    return {
      before: collectBeforeWords(),
      after: collectAfterWords(),
    }
  }, [editor])

  // Close the inline AI box if the user clicks/types back into the editor (caret change),
  // or if selection changes away from the original word.
  useEffect(() => {
    if (!showAiInlineAny) return
    if (!editor) return

    const editorDom = editor.view?.dom
    if (!editorDom) return

    const handleMouseDown = () => {
      // Let the user place a caret / new selection - don't keep old selection or collapse here.
      closeAiInline(false, false)
    }

    editorDom.addEventListener('mousedown', handleMouseDown, true)
    return () => {
      editorDom.removeEventListener('mousedown', handleMouseDown, true)
    }
  }, [showAiInlineAny, editor, closeAiInline])

  // Lag-free scroll sync (STICKY-SCROLL.md): the box is absolutely positioned inside the wrapper,
  // so it scrolls naturally. Only recompute on open and on resize.
  useEffect(() => {
    if (!showAiInlineAny) return
    if (!editor) return

    const update = () => {
      setAiInlineAnchor(computeInlineAnchorForSelection())
    }

    update()
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
    }
  }, [showAiInlineAny, editor, computeInlineAnchorForSelection])

  // Click-away close for inline box (clear selection on outside click).
  useEffect(() => {
    if (!showAiInlineAny) return

    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('[data-ai-inline-box]')) return

      const editorDom = editor?.view?.dom
      if (editorDom && (editorDom === target || editorDom.contains(target))) return

      closeAiInline(false)
    }

    document.addEventListener('mousedown', onDown, true)
    return () => document.removeEventListener('mousedown', onDown, true)
  }, [showAiInlineAny, editor, closeAiInline])



  // If the selection collapses very briefly during a formatting transaction, ignore it.
  // This happens commonly on toolbar clicks (focus/blur/DOM selection syncing).
  const TOOLBAR_EMPTY_SELECTION_GRACE_MS = 220
  const CONTEXTMENU_SELECTION_GRACE_MS = 1200
  const lastContextMenuAtRef = useRef(0)
  const contextMenuHadSelectionRef = useRef(false)
  const suppressNextContextMenuDismissMouseDownRef = useRef(false)

  useEffect(() => {
    const isToolbarUiTarget = (target: HTMLElement | null) =>
      Boolean(
        target?.closest('[data-toolbar]') ||
          target?.closest('[data-dropdown]') ||
          target?.closest('[data-emoji-picker]') ||
          target?.closest('[data-link-input]') ||
          target?.closest('[data-page-title-input]')
      )

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const inToolbarUi = isToolbarUiTarget(target)
      isToolbarPointerDownRef.current = inToolbarUi
      if (inToolbarUi) lastToolbarUiInteractionAtRef.current = Date.now()
    }

    const handleMouseUp = () => {
      isToolbarPointerDownRef.current = false
    }

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const inEditorContent = Boolean(target?.closest('.ProseMirror'))
      if (!inEditorContent) return

      const sel = editor?.state.selection
      const hasSelection = Boolean(sel && !sel.empty)

      // Right-click without an active selection should never open/reopen the floating toolbar.
      if (!hasSelection) {
        contextMenuHadSelectionRef.current = false
        suppressNextContextMenuDismissMouseDownRef.current = false
        latestSelectionRef.current = null
        activeSelectionRef.current = null
        forcedCloseUntilRef.current = Date.now() + 450
        startCloseRef.current?.()
        return
      }

      if (hasSelection) {
        lastContextMenuAtRef.current = Date.now()
        contextMenuHadSelectionRef.current = true
        suppressNextContextMenuDismissMouseDownRef.current = true
      }
    }

    document.addEventListener('mousedown', handleMouseDown, true)
    document.addEventListener('mouseup', handleMouseUp, true)
    document.addEventListener('contextmenu', handleContextMenu, true)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown, true)
      document.removeEventListener('mouseup', handleMouseUp, true)
      document.removeEventListener('contextmenu', handleContextMenu, true)
    }
  }, [editor])

  const glassRafRef = useRef<number | null>(null)

  // Keep a measured width so centering doesn't depend on translateX(-50%).
  // This prevents subtle horizontal "jumps" when the toolbar's size changes during click/active states.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const el = toolbarRef.current
    if (!el) return

    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      setToolbarWidth(prev => (prev === w ? prev : w))
    }

    update()

    const ro = new ResizeObserver(() => {
      update()
    })
    ro.observe(el)

    return () => {
      ro.disconnect()
    }
  }, [toolbarPhase])

  const updateToolbarGlassVars = useCallback((clientX: number, clientY: number) => {
    const el = toolbarRef.current
    if (!el) return

    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const nx = (clientX - rect.left) / rect.width
    const ny = (clientY - rect.top) / rect.height

    const clampedX = Math.max(0, Math.min(1, nx))
    const clampedY = Math.max(0, Math.min(1, ny))

    // Very subtle parallax translate (px)
    const tx = (clampedX - 0.5) * 8
    const ty = (clampedY - 0.5) * 6

    el.style.setProperty('--glass-x', `${(clampedX * 100).toFixed(1)}%`)
    el.style.setProperty('--glass-y', `${(clampedY * 100).toFixed(1)}%`)
    el.style.setProperty('--glass-tx', `${tx.toFixed(2)}px`)
    el.style.setProperty('--glass-ty', `${ty.toFixed(2)}px`)
  }, [])

  const resetToolbarGlassVars = useCallback(() => {
    const el = toolbarRef.current
    if (!el) return
    el.style.setProperty('--glass-x', '50%')
    el.style.setProperty('--glass-y', '50%')
    el.style.setProperty('--glass-tx', '0px')
    el.style.setProperty('--glass-ty', '0px')
  }, [])

  const clearHoverCloseTimer = useCallback((key: HoverDropdownKey) => {
    const existing = hoverCloseTimersRef.current[key]
    if (existing) {
      window.clearTimeout(existing)
      delete hoverCloseTimersRef.current[key]
    }
  }, [])

  const closeHoverDropdown = useCallback((key: HoverDropdownKey) => {
    if (key === 'textFormat') {
      setShowTextFormatDropdown(false)
      setShowMoreHeadingsDropdown(false)
    }
    if (key === 'colors') setShowColorsDropdown(false)
    if (key === 'alignment') setShowAlignmentDropdown(false)
    if (key === 'emoji') setShowEmojiPicker(false)
    if (key === 'link') {
      setShowLinkInput(false)
      setLinkAutoFocus(false)
      setLinkUrl('')
      setLinkSelection(null)
      // Clear DOM selection rects
      if (linkSelectionRectsRef.current) {
        linkSelectionRectsRef.current.innerHTML = ''
      }
      setLinkConfirmTooltip({ show: false })
    }
  }, [])

  const scheduleHoverClose = useCallback((key: HoverDropdownKey) => {
    clearHoverCloseTimer(key)
    hoverCloseTimersRef.current[key] = window.setTimeout(() => {
      closeHoverDropdown(key)
    }, HOVER_CLOSE_DELAY)
  }, [clearHoverCloseTimer, closeHoverDropdown])

  const openHoverDropdown = useCallback((key: HoverDropdownKey) => {
    clearHoverCloseTimer(key)

    // Close other dropdowns first
    if (key !== 'textFormat') {
      setShowTextFormatDropdown(false)
      setShowMoreHeadingsDropdown(false)
    }
    if (key !== 'colors') setShowColorsDropdown(false)
    if (key !== 'alignment') setShowAlignmentDropdown(false)
    if (key !== 'emoji') setShowEmojiPicker(false)
    if (key !== 'link') {
      setShowLinkInput(false)
      setLinkAutoFocus(false)
    }

    // Open the requested dropdown
    if (key === 'textFormat') setShowTextFormatDropdown(true)
    if (key === 'colors') setShowColorsDropdown(true)
    if (key === 'alignment') setShowAlignmentDropdown(true)
    if (key === 'emoji') setShowEmojiPicker(true)
    if (key === 'link') setShowLinkInput(true)
  }, [clearHoverCloseTimer])

  const keepHoverDropdownOpen = useCallback((key: HoverDropdownKey) => {
    clearHoverCloseTimer(key)
  }, [clearHoverCloseTimer])

  const openMoreHeadings = useCallback(() => {
    if (dropdownCloseTimerRef.current) {
      clearTimeout(dropdownCloseTimerRef.current)
      dropdownCloseTimerRef.current = null
    }
    setShowMoreHeadingsDropdown(true)
  }, [])

  const scheduleCloseMoreHeadings = useCallback(() => {
    if (dropdownCloseTimerRef.current) clearTimeout(dropdownCloseTimerRef.current)
    dropdownCloseTimerRef.current = setTimeout(() => setShowMoreHeadingsDropdown(false), 250)
  }, [])

  // Helper to close all dropdowns
  const closeAllDropdowns = useCallback(() => {
    setShowTextFormatDropdown(false)
    setShowMoreHeadingsDropdown(false)
    setShowColorsDropdown(false)
    setShowAlignmentDropdown(false)
    setShowEmojiPicker(false)
    setShowLinkInput(false)
    setLinkAutoFocus(false)
    setLinkSelection(null)
    // Clear DOM selection rects
    if (linkSelectionRectsRef.current) {
      linkSelectionRectsRef.current.innerHTML = ''
    }
    setLinkConfirmTooltip({ show: false })
  }, [])

  const getRangeForDocSelection = useCallback(
    (from: number, to: number) => {
      if (!editor) return null

      const safeFrom = Math.min(from, to)
      const safeTo = Math.max(from, to)

      const start = editor.view.domAtPos(safeFrom)
      const end = editor.view.domAtPos(safeTo)

      const range = document.createRange()
      range.setStart(start.node, start.offset)
      range.setEnd(end.node, end.offset)
      return range
    },
    [editor]
  )

  const recomputeLinkUiFromSelection = useCallback(
    (sel: { from: number; to: number }) => {
      if (!editor) return

      // Get editor wrapper for relative positioning
      const wrapper = editor.view.dom.parentElement
      if (!wrapper) return
      const wrapperRect = wrapper.getBoundingClientRect()

      let rects: DOMRect[] = []

      try {
        const range = getRangeForDocSelection(sel.from, sel.to)
        if (range) {
          rects = Array.from(range.getClientRects())
        }
      } catch {
        // ignore
      }

      // NOTE: LinkInput position is now set at toolbar position in the click handler,
      // not based on selection. This function only updates the selection highlight rects.

      // Create/update selection rects purely via DOM (no React state)
      // Position: absolute relative to wrapper
      if (linkSelectionRectsRef.current) {
        const container = linkSelectionRectsRef.current
        // Reuse or create rect elements
        while (container.children.length > rects.length) {
          container.removeChild(container.lastChild!)
        }
        while (container.children.length < rects.length) {
          const div = document.createElement('div')
          div.style.cssText = 'position:absolute;background:rgba(176,176,176,0.4);pointer-events:none;z-index:1;'
          container.appendChild(div)
        }
        // Update positions (relative to wrapper)
        rects.forEach((r, idx) => {
          const child = container.children[idx] as HTMLDivElement
          // Avoid inset gaps: round OUTWARDS so highlight hugs the glyphs.
          const left = Math.floor(r.left - wrapperRect.left)
          const right = Math.ceil(r.right - wrapperRect.left)
          const top = Math.floor(r.top - wrapperRect.top)
          const bottom = Math.ceil(r.bottom - wrapperRect.top)

          child.style.left = `${left}px`
          child.style.top = `${top}px`
          child.style.width = `${Math.max(0, right - left)}px`
          child.style.height = `${Math.max(0, bottom - top)}px`
        })
      }
    },
    [editor, getRangeForDocSelection]
  )

  const recomputeAiInlineSelectionRects = useCallback(
    (sel: { from: number; to: number }) => {
      if (!editor) return

      const wrapper = editorWrapper ?? editor.view.dom.parentElement
      if (!wrapper) return
      const wrapperRect = wrapper.getBoundingClientRect()

      let rects: DOMRect[] = []
      try {
        const range = getRangeForDocSelection(sel.from, sel.to)
        if (range) rects = Array.from(range.getClientRects())
      } catch {
        // ignore
      }

      const container = aiInlineSelectionRectsRef.current
      if (!container) return

      while (container.children.length > rects.length) {
        container.removeChild(container.lastChild!)
      }
      while (container.children.length < rects.length) {
        const div = document.createElement('div')
        div.style.cssText = 'position:absolute;background:rgba(176,176,176,0.4);pointer-events:none;z-index:1;'
        container.appendChild(div)
      }

      rects.forEach((r, idx) => {
        const child = container.children[idx] as HTMLDivElement

        // Avoid inset gaps: round OUTWARDS so highlight hugs the glyphs.
        const left = Math.floor(r.left - wrapperRect.left)
        const right = Math.ceil(r.right - wrapperRect.left)
        const top = Math.floor(r.top - wrapperRect.top)
        const bottom = Math.ceil(r.bottom - wrapperRect.top)

        child.style.left = `${left}px`
        child.style.top = `${top}px`
        child.style.width = `${Math.max(0, right - left)}px`
        child.style.height = `${Math.max(0, bottom - top)}px`
      })
    },
    [editor, editorWrapper, getRangeForDocSelection]
  )

  // Multi-word apply: replace selection but keep the inline AI box open.
  // (The normal replaceAiSelection() intentionally closes the box before changing selection.)
  const replaceAiSelectionKeepInlineOpen = useCallback(
    (nextText: string) => {
      if (!editor) return false

      const sel = aiSelectionRef.current
      if (!sel) return false

      const from = Math.min(sel.from, sel.to)
      const to = Math.max(sel.from, sel.to)
      if (from === to) return false

      const insertedLength = String(nextText || '').length
      const nextTo = Math.max(from, from + insertedLength)

      const ok = editor
        .chain()
        .focus()
        .insertContentAt({ from, to }, nextText)
        .setTextSelection({ from, to: nextTo })
        .run()

      if (!ok) return false

      aiSelectionRef.current = { from, to: nextTo }
      setAiInlineText(nextText)

      try {
        recomputeAiInlineSelectionRects({ from, to: nextTo })
      } catch {
        // ignore
      }
      try {
        setAiInlineAnchor(computeInlineAnchorForSelection())
      } catch {
        // ignore
      }

      return true
    },
    [editor, computeInlineAnchorForSelection, recomputeAiInlineSelectionRects]
  )

  // When the inline AI box opens: show a gray selection highlight immediately
  // (matching LinkInput) and blur the editor so the native blue highlight disappears.
  useEffect(() => {
    if (!editor) return

    if (!showAiInlineAny) {
      if (aiInlineSelectionRectsRef.current) aiInlineSelectionRectsRef.current.innerHTML = ''
      return
    }

    const sel = aiSelectionRef.current ?? lastNonEmptySelectionRef.current
    if (sel) recomputeAiInlineSelectionRects(sel)

    window.requestAnimationFrame(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(editor.view.dom as any).blur?.()
      } catch {
        // ignore
      }
    })

    const onResize = () => {
      const s = aiSelectionRef.current ?? lastNonEmptySelectionRef.current
      if (s) recomputeAiInlineSelectionRects(s)
    }

    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [editor, showAiInlineAny, recomputeAiInlineSelectionRects])

  // Format states - separate variables so React only re-renders changed buttons
  const [isBoldActive, setIsBoldActive] = useState(false)
  const [isItalicActive, setIsItalicActive] = useState(false)
  const [isUnderlineActive, setIsUnderlineActive] = useState(false)
  const [isStrikeActive, setIsStrikeActive] = useState(false)
  const [isCodeActive, setIsCodeActive] = useState(false)
  const [isCopyHighlightActive, setIsCopyHighlightActive] = useState(false)
  const [isFormelFeldActive, setIsFormelFeldActive] = useState(false)
  const [currentTextFormat, setCurrentTextFormat] = useState<'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'h7'>('p')
  const [currentAlignment, setCurrentAlignment] = useState<'left' | 'center' | 'right'>('left')
  const [currentBlockKind, setCurrentBlockKind] = useState<'text' | 'outline' | 'bullet' | 'todo' | 'quote'>('text')
  const [currentQuoteAttrs, setCurrentQuoteAttrs] = useState<{ color: string; bg: string; effect: string }>({ color: '', bg: '', effect: '' })
  const [currentQuoteItalic, setCurrentQuoteItalic] = useState(true)
  const [currentTextAppearance, setCurrentTextAppearance] = useState<{ color?: string; bg?: string; effect?: string }>({})

  const EFFECT_TOOLTIP_LABELS: Record<string, string> = {
    none: 'No effect',
    pulse: 'Pulse',
    rainbow: 'Rainbow',
    shake: 'Shake',
  }

  const BG_COLOR_TOOLTIP_LABELS: Record<string, string> = {
    transparent: 'No background',
    '#ffd9d9': 'Pastel red',
    '#ffe4c4': 'Peach',
    '#fff0b3': 'Vanilla',
    '#d4f0cd': 'Pastel green',
    '#c9efef': 'Mint',
    '#d9d9ff': 'Lavender',
    '#f5d9ff': 'Lilac',
    '#e8e8e8': 'Gray',
  }

  const TEXT_COLOR_TOOLTIP_LABELS: Record<string, string> = {
    '#2c2f2e': 'Default',
    '#6f84fc': 'Blue',
    '#85f274': 'Green',
    '#f78585': 'Coral',
    '#cb91f7': 'Purple',
    '#f779dc': 'Pink',
    '#f94d4d': 'Red',
    '#ff9500': 'Orange',
    '#00a86b': 'Emerald',
  }

  const showColorEffectTooltip = useCallback((target: HTMLElement, text: string) => {
    const rect = target.getBoundingClientRect()
    setColorEffectTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 6, text })
  }, [])

  const hideColorEffectTooltip = useCallback(() => {
    setColorEffectTooltip({ show: false })
  }, [])

  useEffect(() => {
    if (!showColorsDropdown) {
      setColorEffectTooltip({ show: false })
    }
  }, [showColorsDropdown])

  // Update format states independently to prevent unnecessary re-renders
  useEffect(() => {
    if (!editor) return

    const updateStates = () => {
      const bold = editor.isActive('bold')
      const italic = editor.isActive('italic')
      const underline = editor.isActive('underline')
      const strike = editor.isActive('strike')
      const code = editor.isActive('code')
      const copyHighlight = editor.isActive('copyHighlight')

      // Detect FormelFeld: selection on node, adjacent to cursor, or within range
      let formelFeld = false
      try {
        const selection = editor.state.selection
        if (selection instanceof NodeSelection && selection.node?.type.name === 'formelFeld') {
          formelFeld = true
        } else if (editor.isActive('formelFeld')) {
          formelFeld = true
        } else {
          const { $from, from, to } = selection
          if (from === to) {
            const nodeBefore = $from.nodeBefore
            const nodeAfter = $from.nodeAfter
            if (nodeBefore?.type.name === 'formelFeld' || nodeAfter?.type.name === 'formelFeld') {
              formelFeld = true
            }
          } else {
            editor.state.doc.nodesBetween(from, to, (node) => {
              if (node.type.name === 'formelFeld') {
                formelFeld = true
                return false
              }
              return true
            })
          }
        }
      } catch {
        // ignore
      }

      // Compute text format
      let textFormat: 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'h7' = 'p'
      if (editor.isActive('heading', { level: 1 })) textFormat = 'h1'
      else if (editor.isActive('heading', { level: 2 })) textFormat = 'h2'
      else if (editor.isActive('heading', { level: 3 })) textFormat = 'h3'
      else if (editor.isActive('heading', { level: 4 })) textFormat = 'h4'
      else if (editor.isActive('heading', { level: 5 })) textFormat = 'h5'
      else if (editor.isActive('heading', { level: 6 })) textFormat = 'h6'
      else if (editor.isActive('heading', { level: 7 })) textFormat = 'h7'

      // Compute alignment
      // Prefer the block attrs at selection head/anchor (robust for whitespace-only / empty-line selections),
      // then fall back to mark-based isActive checks.
      let alignment: 'left' | 'center' | 'right' = 'left'
      const readBlockAlignment = ($pos: any): 'left' | 'center' | 'right' | null => {
        let depth = $pos.depth
        while (depth > 0) {
          const node = $pos.node(depth)
          if (node.type.name === 'paragraph' || node.type.name === 'heading') {
            const nodeAlign = (node.attrs as any)?.textAlign
            if (nodeAlign === 'center' || nodeAlign === 'right' || nodeAlign === 'left') {
              return nodeAlign
            }
            return 'left'
          }
          depth--
        }
        return null
      }

      const headAlign = readBlockAlignment(editor.state.selection.$head)
      const anchorAlign = readBlockAlignment(editor.state.selection.$anchor)

      if (headAlign) alignment = headAlign
      else if (anchorAlign) alignment = anchorAlign
      else if (editor.isActive({ textAlign: 'center' })) alignment = 'center'
      else if (editor.isActive({ textAlign: 'right' })) alignment = 'right'

      // Compute block kind and quote attrs
      let blockKind: 'text' | 'outline' | 'bullet' | 'todo' | 'quote' = 'text'
      let quoteAttrs = { color: '', bg: '', effect: '' }
      let quoteItalic = true
      try {
        const $from = editor.state.selection.$from
        let depth = $from.depth
        while (depth > 0) {
          const node = $from.node(depth)
          if (node.type.name === 'paragraph') {
            const kind = String((node.attrs as any)?.kind ?? 'text')
            if (kind === 'outline' || kind === 'bullet' || kind === 'todo' || kind === 'quote' || kind === 'text') {
              blockKind = kind as any
            }
            if (kind === 'quote') {
              quoteAttrs = {
                color: (node.attrs as any)?.quoteColor || '',
                bg: (node.attrs as any)?.quoteBg || '',
                effect: (node.attrs as any)?.quoteEffect || '',
              }
              quoteItalic = (node.attrs as any)?.quoteItalic !== false
            }
            break
          }
          depth--
        }
      } catch {
        // ignore
      }

      // Get text appearance
      const textAppearance = editor.getAttributes('textAppearance') as { color?: string; bg?: string; effect?: string }

      // Update each state independently - React will batch these updates
      // and only re-render buttons whose state actually changed
      setIsBoldActive(prev => prev === bold ? prev : bold)
      setIsItalicActive(prev => prev === italic ? prev : italic)
      setIsUnderlineActive(prev => prev === underline ? prev : underline)
      setIsStrikeActive(prev => prev === strike ? prev : strike)
      setIsCodeActive(prev => prev === code ? prev : code)
      setIsCopyHighlightActive(prev => prev === copyHighlight ? prev : copyHighlight)
      setIsFormelFeldActive(prev => prev === formelFeld ? prev : formelFeld)
      setCurrentTextFormat(prev => prev === textFormat ? prev : textFormat)
      setCurrentAlignment(prev => prev === alignment ? prev : alignment)
      setCurrentBlockKind(prev => prev === blockKind ? prev : blockKind)
      setCurrentQuoteAttrs(prev =>
        prev.color === quoteAttrs.color && prev.bg === quoteAttrs.bg && prev.effect === quoteAttrs.effect
          ? prev : quoteAttrs
      )
      setCurrentQuoteItalic(prev => (prev === quoteItalic ? prev : quoteItalic))
      setCurrentTextAppearance(prev =>
        prev?.color === textAppearance?.color && prev?.bg === textAppearance?.bg && prev?.effect === textAppearance?.effect
          ? prev : textAppearance
      )
    }

    // Initial update
    updateStates()

    // Update on transaction (after command completes)
    editor.on('transaction', updateStates)

    return () => {
      editor.off('transaction', updateStates)
    }
  }, [editor])

  // Active UI states - show format state regardless of focus
  const boldActiveUi = isBoldActive
  const underlineActiveUi = isUnderlineActive
  const strikeActiveUi = isStrikeActive
  const codeActiveUi = isCodeActive
  const copyHighlightActiveUi = isCopyHighlightActive
  const formelFeldActiveUi = isFormelFeldActive

  const textBlockActiveUi = currentTextFormat === 'p' && currentBlockKind === 'text' && !isCodeActive && !isCopyHighlightActive && !isFormelFeldActive
  const numberedListActiveUi = currentBlockKind === 'outline'
  const bulletListActiveUi = currentBlockKind === 'bullet'
  const todoListActiveUi = currentBlockKind === 'todo'
  const quoteActiveUi = currentBlockKind === 'quote'

  // Quotes are italic by default via CSS. In that mode, the *italic mark* means "not italic".
  // So the toolbar's italic active state needs inverted semantics for quoteItalic=true.
  const italicActiveUi = quoteActiveUi && currentQuoteItalic ? !isItalicActive : isItalicActive

  const textFormatTriggerIcon = useMemo(() => {
    if (quoteActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 17h3l2-4V7H5v6h3l-2 4zm8 0h3l2-4V7h-6v6h3l-2 4z"/>
        </svg>
      )
    }

    if (copyHighlightActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
          <path d="M6 15H5a2 2 0 01-2-2V5a2 2 0 01 2-2h8a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )
    }

    if (formelFeldActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <text x="3" y="17" fontFamily="serif" fontSize="16" fontStyle="italic" fill="currentColor">f</text>
          <text x="11" y="14" fontFamily="serif" fontSize="10" fill="currentColor">(x)</text>
        </svg>
      )
    }

    if (codeActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M8 8l-4 4 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 8l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 6l-4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    }

    if (todoListActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M9 6h12M9 12h12M9 18h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          <rect x="3.5" y="4.5" width="3" height="3" rx="0.6" stroke="currentColor" strokeWidth="1.5"/>
          <rect x="3.5" y="10.5" width="3" height="3" rx="0.6" stroke="currentColor" strokeWidth="1.5"/>
          <rect x="3.5" y="16.5" width="3" height="3" rx="0.6" stroke="currentColor" strokeWidth="1.5"/>
        </svg>
      )
    }

    if (numberedListActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <text x="4.75" y="7.6" fontSize="7" fontWeight="600" fill="currentColor" textAnchor="middle">1</text>
          <text x="4.75" y="13.6" fontSize="7" fontWeight="600" fill="currentColor" textAnchor="middle">2</text>
          <text x="4.75" y="19.6" fontSize="7" fontWeight="600" fill="currentColor" textAnchor="middle">3</text>
          <path d="M9 6h12M9 12h12M9 18h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      )
    }

    if (bulletListActiveUi) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M9 6h12M9 12h12M9 18h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="5" cy="6" r="1.5" fill="currentColor"/>
          <circle cx="5" cy="12" r="1.5" fill="currentColor"/>
          <circle cx="5" cy="18" r="1.5" fill="currentColor"/>
        </svg>
      )
    }

    if (currentTextFormat !== 'p') {
      return (
        <span style={{ fontSize: 13, fontWeight: 600, fontFamily: 'Satoshi, Inter Variable, system-ui', lineHeight: 1 }}>
          H
          <sub style={{ fontSize: 8, fontWeight: 600, lineHeight: 1 }}>
            {String(currentTextFormat).slice(1)}
          </sub>
        </span>
      )
    }

    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M4 7V4h16v3M9 20h6M12 4v16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    )
  }, [
    quoteActiveUi,
    copyHighlightActiveUi,
    formelFeldActiveUi,
    codeActiveUi,
    todoListActiveUi,
    numberedListActiveUi,
    bulletListActiveUi,
    currentTextFormat,
  ])

  // For quotes:
  // - When a range is selected, allow per-word styling via marks (use mark value first).
  // - When selection is empty, treat quote attrs as the "block default".
  const quoteHasRangeSelection = Boolean(editor && !editor.state.selection.empty && quoteActiveUi)
  const currentTextColor =
    (quoteHasRangeSelection ? (currentTextAppearance?.color as string | undefined) : undefined) ||
    currentQuoteAttrs.color ||
    (currentTextAppearance?.color as string | undefined) ||
    ''
  const currentTextBg =
    (quoteHasRangeSelection ? (currentTextAppearance?.bg as string | undefined) : undefined) ||
    currentQuoteAttrs.bg ||
    (currentTextAppearance?.bg as string | undefined) ||
    ''
  const currentTextEffect =
    (quoteHasRangeSelection ? (currentTextAppearance?.effect as string | undefined) : undefined) ||
    currentQuoteAttrs.effect ||
    (currentTextAppearance?.effect as string | undefined) ||
    ''
  const isAnyTextAppearanceActive = Boolean(currentTextColor || currentTextBg || currentTextEffect)
  const textAppearanceActiveUi = isAnyTextAppearanceActive && !isCodeActive

  const RECENT_TEXT_COLORS_KEY = 'cs-recent-text-colors'
  const RECENT_BG_COLORS_KEY = 'cs-recent-bg-colors'

  // Normalize color for comparison (convert to lowercase hex)
  const normalizeColor = (color: string): string => {
    if (!color) return ''
    // Remove whitespace and convert to lowercase
    const cleaned = color.trim().toLowerCase()
    // If already hex, return as-is
    if (cleaned.startsWith('#')) return cleaned
    // If rgb/rgba format, we need to keep it as-is for now
    // Both values should be in same format from our setters
    return cleaned
  }

  useEffect(() => {
    if (typeof window === 'undefined') return

    const safeParseArray = (raw: string | null) => {
      if (!raw) return [] as string[]
      try {
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return parsed.filter(v => typeof v === 'string') as string[]
      } catch {
        return []
      }
    }

    setRecentTextColors(safeParseArray(window.localStorage.getItem(RECENT_TEXT_COLORS_KEY)).slice(0, 10))
    setRecentBgColors(safeParseArray(window.localStorage.getItem(RECENT_BG_COLORS_KEY)).slice(0, 10))
  }, [])

  const pushRecent = (key: string, value: string, max: number, setter: Dispatch<SetStateAction<string[]>>) => {
    setter(prev => {
      const next = [value, ...prev.filter(v => v !== value)].slice(0, max)
      try {
        window.localStorage.setItem(key, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const runFormattingWithStableScroll = (action: () => void, freezeToolbar: boolean) => {
    if (!editor) return



    if (freezeToolbar) {
      formattingInProgressRef.current = true
      // Also bump lastToolbarUiInteractionAtRef so inToolbarGrace logic kicks in
      lastToolbarUiInteractionAtRef.current = Date.now()

    }

    // Some browsers/containers can adjust horizontal scroll when the editor blurs/refocuses.
    // Ctrl+B doesn't involve any pointer/focus juggling, so we defensively restore scrollLeft.
    const wrapperEl = editorWrapper ?? editor.view?.dom?.parentElement ?? null
    const rootEl = document.documentElement
    const bodyEl = document.body

    const before = {
      wrapperLeft: wrapperEl ? wrapperEl.scrollLeft : null,
      rootLeft: rootEl ? rootEl.scrollLeft : 0,
      bodyLeft: bodyEl ? bodyEl.scrollLeft : 0,
    }

    // Prevent any scroll-jump while still ensuring the editor is focused.
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(editor.view.dom as any).focus?.({ preventScroll: true })
    } catch {
      // ignore
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(editor.commands as any).focus?.(undefined, { scrollIntoView: false })
    } catch {
      // ignore
    }

    action()

    const restoreScrollLeft = () => {
      if (before.wrapperLeft != null && wrapperEl && wrapperEl.scrollLeft !== before.wrapperLeft) {
        wrapperEl.scrollLeft = before.wrapperLeft
      }
      if (rootEl && rootEl.scrollLeft !== before.rootLeft) rootEl.scrollLeft = before.rootLeft
      if (bodyEl && bodyEl.scrollLeft !== before.bodyLeft) bodyEl.scrollLeft = before.bodyLeft
    }

    // Restore immediately + after layout settles.
    requestAnimationFrame(() => {
      restoreScrollLeft()
      setTimeout(restoreScrollLeft, 50)
    })

    if (freezeToolbar) {
      // Keep protection active briefly to block late selectionUpdate/update events.
      setTimeout(() => {

        formattingInProgressRef.current = false
      }, 150)
    }
  }

  // Helper: Clear formatting marks from storedMarks so new typed text won't inherit formatting.
  // Call this after applying formatting to a selection (non-empty).
  // markTypes: array of mark type names to clear (e.g., ['textAppearance', 'bold', 'italic'])
  const clearStoredMarks = (markTypes: string[]) => {
    if (!editor) return
    const { state, view } = editor

    // Get the current storedMarks - need to get fresh state after formatting was applied
    const freshState = view.state
    const storedMarks = freshState.storedMarks
    if (!storedMarks || storedMarks.length === 0) return

    // Get mark types to remove
    const typesToRemove = markTypes
      .map(name => freshState.schema.marks[name])
      .filter(Boolean)

    if (typesToRemove.length === 0) return

    // Filter out the specified marks from stored marks
    const filteredMarks = storedMarks.filter(m => !typesToRemove.includes(m.type))

    // Only dispatch if we actually removed something
    if (filteredMarks.length < storedMarks.length) {
      const tr = freshState.tr.setStoredMarks(filteredMarks.length > 0 ? filteredMarks : [])
      view.dispatch(tr)
    }
  }

  // Convenience helpers for specific mark types
  const clearTextAppearanceFromStoredMarks = () => clearStoredMarks(['textAppearance'])
  const clearBasicFormattingFromStoredMarks = () => clearStoredMarks(['bold', 'italic', 'underline', 'strike'])

  const getParagraphBlockInfo = ($pos: any) => {
    let depth = $pos.depth
    while (depth > 0) {
      const node = $pos.node(depth)
      if (node.type.name === 'paragraph') {
        const blockPos = $pos.before(depth)
        const blockStart = $pos.start(depth)
        const blockEnd = $pos.end(depth)
        const kind = String((node.attrs as any)?.kind ?? 'text')
        return { depth, blockPos, blockStart, blockEnd, node, kind }
      }
      depth--
    }
    return null
  }

  // Apply heading
  const applyHeading = (level: number) => {
    if (!editor) return

    // Ensure the editor keeps focus so the selection doesn't get nudged by the toolbar click.
    // This is especially important for the very first paragraph->heading conversion.
    editor.commands.focus()

    // If the cursor/selection is inside an existing heading, just switch the heading level.
    // (Previously we only handled paragraphs, so H1 -> H2 clicks were a no-op.)
    try {
      const { state } = editor
      const { selection } = state
      const { $from, $to } = selection

      const findClosestHeading = ($pos: any) => {
        let depth = $pos.depth
        while (depth > 0) {
          const node = $pos.node(depth)
          if (node.type.name === 'heading') {
            return { headingPos: $pos.before(depth), headingNode: node }
          }
          depth -= 1
        }
        return null
      }

      const fromHeading = findClosestHeading($from)
      const toHeading = findClosestHeading($to)

      // Only handle the simple case: selection fully contained within the same heading node.
      if (fromHeading && toHeading && fromHeading.headingPos === toHeading.headingPos) {
        const { headingPos, headingNode } = fromHeading

        if (headingNode) {
          runFormattingWithStableScroll(() => {
            editor.commands.focus()
            editor.commands.command(({ tr, state, dispatch }) => {
              const { selection } = state
              const originalFrom = selection.from
              const originalTo = selection.to
              const hadSelection = !selection.empty

              const mappedHeading = tr.mapping.mapResult(headingPos)
              if (mappedHeading.deleted) return false
              const liveHeadingPos = mappedHeading.pos
              const liveHeadingNode = tr.doc.nodeAt(liveHeadingPos)
              if (!liveHeadingNode || liveHeadingNode.type.name !== 'heading') return false

              tr.setNodeMarkup(liveHeadingPos, state.schema.nodes.heading, {
                ...(liveHeadingNode.attrs ?? {}),
                level,
              })

              // Preserve selection so the toolbar doesn't blink/close.
              const docMax = tr.doc.content.size
              const insideMin = liveHeadingPos + 1
              const insideMax = liveHeadingPos + liveHeadingNode.nodeSize - 1
              if (hadSelection) {
                let mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
                let mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
                mappedFrom = Math.max(insideMin, Math.min(insideMax, mappedFrom))
                mappedTo = Math.max(insideMin, Math.min(insideMax, mappedTo))
                if (mappedTo < mappedFrom) mappedTo = mappedFrom
                tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
              } else {
                let mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
                mappedCursor = Math.max(insideMin, Math.min(insideMax, mappedCursor))
                tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
              }

              if (dispatch) dispatch(tr.scrollIntoView())
              return true
            })
          }, true)

          closeAllDropdowns()
          return
        }
      }
    } catch {
      // fall through to existing paragraph-based logic
    }

    const { state } = editor
    const { selection } = state

    const fromInfo = getParagraphBlockInfo(selection.$from)
    const toInfo = getParagraphBlockInfo(selection.$to)
    const sameParagraphBlock = Boolean(fromInfo && toInfo && fromInfo.blockPos === toInfo.blockPos)
    const selectionStartsAtParagraphStart = Boolean(sameParagraphBlock && fromInfo && selection.from === fromInfo.blockStart)

    // If the selection/cursor is within a single paragraph (even if only part of the text is selected),
    // convert the WHOLE paragraph to a heading in-place (no splitting / no "jump to next line").
    if (sameParagraphBlock && fromInfo) {
      const freezeToolbar = selection.empty || selectionStartsAtParagraphStart

      runFormattingWithStableScroll(() => {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { selection } = state
          const originalFrom = selection.from
          const originalTo = selection.to
          const hadSelection = !selection.empty

          const $from = selection.$from
          let depth = $from.depth
          let paragraphPos = -1
          let paragraphNode: any = null
          while (depth > 0) {
            const node = $from.node(depth)
            if (node.type.name === 'paragraph') {
              paragraphPos = $from.before(depth)
              paragraphNode = node
              break
            }
            depth--
          }

          if (!paragraphNode || paragraphPos < 0) return false

          const schema = state.schema
          const headingType = schema.nodes.heading
          if (!headingType) return false

          // Strip inline code NODE wrappers and copyHighlight marks (headings shouldn't have these).
          const codeNodeType = schema.nodes.code
          const formelFeldType = schema.nodes.formelFeld
          const copyHighlightMark = schema.marks.copyHighlight

          const out: any[] = []
          paragraphNode.content.forEach((node: any) => {
            if (codeNodeType && node.type === codeNodeType) {
              node.content.forEach((child: any) => {
                out.push(child)
              })
              return
            }

            if (formelFeldType && node.type === formelFeldType) {
              const formulaText = node.attrs?.formula || ''
              if (formulaText) {
                out.push(schema.text(formulaText))
              }
              return
            }

            if (node.isText && node.marks?.length && copyHighlightMark) {
              const filteredMarks = node.marks.filter((m: any) => m.type !== copyHighlightMark)
              out.push(node.mark(filteredMarks))
              return
            }

            out.push(node)
          })

          const headingNode = headingType.create(
            {
              level,
              textAlign: (paragraphNode.attrs as any)?.textAlign,
            },
            Fragment.from(out),
          )

          // Capture selection as offsets within the current paragraph node.
          // IMPORTANT: We replace the whole paragraph node below. ProseMirror's mapping collapses
          // positions inside a replaced range to its boundaries, which would expand the selection
          // to the whole heading. Using relative offsets preserves the user's partial selection.
          const paraInsideMin = paragraphPos + 1
          const paraInsideMax = paragraphPos + paragraphNode.nodeSize - 1
          const normalizedFrom = Math.max(paraInsideMin, Math.min(paraInsideMax, originalFrom))
          const normalizedTo = Math.max(paraInsideMin, Math.min(paraInsideMax, originalTo))
          const relFrom = normalizedFrom - paragraphPos
          const relTo = normalizedTo - paragraphPos
          const relCursor = normalizedFrom - paragraphPos

          // When we unwrap Codefeld nodes (inline `code` node) into plain inline content,
          // positions inside the paragraph shift left by 1 for content that used to be
          // inside the code wrapper. Map old relative positions -> new relative positions.
          const mapRelPosThroughCodeUnwrap = (oldRelPos: number) => {
            if (!codeNodeType && !formelFeldType) return oldRelPos

            // Clamp to inside the old paragraph content.
            const oldMin = 1
            const oldMax = paragraphNode.nodeSize - 1
            const p = Math.max(oldMin, Math.min(oldMax, oldRelPos))

            let oldCursor = 1
            let newCursor = 1

            for (let i = 0; i < paragraphNode.content.childCount; i += 1) {
              const child = paragraphNode.content.child(i)
              const oldStart = oldCursor
              const oldEnd = oldCursor + child.nodeSize

              if (codeNodeType && child.type === codeNodeType) {
                const contentSize = child.content.size
                const newStart = newCursor
                const newEnd = newCursor + contentSize

                if (p <= oldStart) return newStart
                if (p >= oldEnd) {
                  oldCursor = oldEnd
                  newCursor = newEnd
                  continue
                }

                // Inside the code wrapper:
                // oldStart -> before code
                // oldStart+1 .. oldEnd-1 -> inside content
                const insideOffset = Math.max(0, Math.min(contentSize, p - oldStart - 1))
                return newStart + insideOffset
              }

              if (formelFeldType && child.type === formelFeldType) {
                const formulaText = child.attrs?.formula || ''
                const contentSize = formulaText.length
                const newStart = newCursor
                const newEnd = newCursor + contentSize

                if (p <= oldStart) return newStart
                if (p >= oldEnd) {
                  oldCursor = oldEnd
                  newCursor = newEnd
                  continue
                }

                const insideOffset = Math.max(0, Math.min(contentSize, p - oldStart))
                return newStart + insideOffset
              }

              // Normal inline node: sizes match.
              const newStart = newCursor
              const newEnd = newCursor + child.nodeSize
              if (p <= oldStart) return newStart
              if (p < oldEnd) return newStart + (p - oldStart)

              oldCursor = oldEnd
              newCursor = newEnd
            }

            return newCursor
          }

          tr.replaceWith(paragraphPos, paragraphPos + paragraphNode.nodeSize, headingNode)

          // Preserve selection so the toolbar doesn't blink/close.
          const docMax = tr.doc.content.size

          // Clamp the restored selection to inside the new heading.
          // IMPORTANT: On the first-ever conversion in a fresh editor, mapping a probe position can land
          // on the doc boundary (end position). Then TextSelection.create warns and the cursor jumps.
          // The reliable approach: read the actually inserted node from tr.doc at paragraphPos.
          const insertedAtPos = tr.doc.nodeAt(paragraphPos)
          const insertedHeading = insertedAtPos?.type?.name === 'heading' ? insertedAtPos : null

          let insideMin = 1
          let insideMax = docMax
          if (insertedHeading) {
            insideMin = paragraphPos + 1
            insideMax = paragraphPos + insertedHeading.nodeSize - 1
          } else {
            // Fallback: derive heading bounds from a resolved position near the insertion.
            const findClosestHeadingFromResolved = ($pos: any) => {
              let depth = $pos.depth
              while (depth > 0) {
                const node = $pos.node(depth)
                if (node.type.name === 'heading') {
                  return { headingPos: $pos.before(depth), headingNode: node }
                }
                depth -= 1
              }
              return null
            }

            // Use assoc=-1 so the probe lands near the start of the inserted node (not the end).
            const probePos = Math.max(1, Math.min(docMax, tr.mapping.map(paragraphPos + 1, -1)))
            const probe = findClosestHeadingFromResolved(tr.doc.resolve(probePos))
            if (probe) {
              insideMin = probe.headingPos + 1
              insideMax = probe.headingPos + probe.headingNode.nodeSize - 1
            }

          }

          if (hadSelection) {
            if (insertedHeading) {
              const mappedRelFrom = mapRelPosThroughCodeUnwrap(relFrom)
              const mappedRelTo = mapRelPosThroughCodeUnwrap(relTo)
              let nextFrom = paragraphPos + Math.max(1, Math.min(insertedHeading.nodeSize - 1, mappedRelFrom))
              let nextTo = paragraphPos + Math.max(1, Math.min(insertedHeading.nodeSize - 1, mappedRelTo))
              nextFrom = Math.max(insideMin, Math.min(insideMax, nextFrom))
              nextTo = Math.max(insideMin, Math.min(insideMax, nextTo))
              if (nextTo < nextFrom) nextTo = nextFrom
              tr.setSelection(TextSelection.create(tr.doc, nextFrom, nextTo))
            } else {
              // Fallback to mapping if for some reason we can't read the inserted node.
              let mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
              let mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
              mappedFrom = Math.max(insideMin, Math.min(insideMax, mappedFrom))
              mappedTo = Math.max(insideMin, Math.min(insideMax, mappedTo))
              if (mappedTo < mappedFrom) mappedTo = mappedFrom
              tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
            }
          } else {
            if (insertedHeading) {
              const mappedRelCursor = mapRelPosThroughCodeUnwrap(relCursor)
              let nextCursor = paragraphPos + Math.max(1, Math.min(insertedHeading.nodeSize - 1, mappedRelCursor))
              nextCursor = Math.max(insideMin, Math.min(insideMax, nextCursor))
              tr.setSelection(TextSelection.create(tr.doc, nextCursor))
            } else {
              let mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
              mappedCursor = Math.max(insideMin, Math.min(insideMax, mappedCursor))
              tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
            }
          }

          if (dispatch) dispatch(tr.scrollIntoView())

          return true
        })
      }, freezeToolbar)

      closeAllDropdowns()
      return
    }

    // Check if current paragraph has incompatible format
    const { $from } = selection
    let depth = $from.depth
    let blockPos = -1
    let blockNode = null
    let currentKind = 'text'

    while (depth > 0) {
      const node = $from.node(depth)
      if (node.type.name === 'paragraph') {
        blockPos = $from.before(depth)
        blockNode = node
        currentKind = String((node.attrs as any)?.kind ?? 'text')
        break
      }
      depth--
    }

    // Quotes and headings are mutually exclusive.
    // If the current block is a quote, convert the WHOLE quote block to a heading (no splitting).
    if (currentKind === 'quote' && blockNode && blockPos >= 0) {
      const freezeToolbar = selection.empty || (sameParagraphBlock && selectionStartsAtParagraphStart)

      runFormattingWithStableScroll(() => {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { selection } = state
          const originalFrom = selection.from
          const originalTo = selection.to
          const hadSelection = !selection.empty

          // Re-find the live block in the transaction doc.
          const $from = selection.$from
          let depth = $from.depth
          let paragraphPos = -1
          let paragraphNode: any = null
          while (depth > 0) {
            const node = $from.node(depth)
            if (node.type.name === 'paragraph' && String((node.attrs as any)?.kind ?? 'text') === 'quote') {
              paragraphPos = $from.before(depth)
              paragraphNode = node
              break
            }
            depth--
          }

          if (!paragraphNode || paragraphPos < 0) return false

          const schema = state.schema
          const headingType = schema.nodes.heading
          if (!headingType) return false

          // Strip inline code NODE wrappers and copyHighlight marks (headings shouldn't have these).
          const codeNodeType = schema.nodes.code
          const copyHighlightMark = schema.marks.copyHighlight

          const out: any[] = []
          paragraphNode.content.forEach((node: any) => {
            if (codeNodeType && node.type === codeNodeType) {
              node.content.forEach((child: any) => {
                out.push(child)
              })
              return
            }

            if (node.isText && node.marks?.length && copyHighlightMark) {
              const filteredMarks = node.marks.filter((m: any) => m.type !== copyHighlightMark)
              out.push(node.mark(filteredMarks))
              return
            }

            out.push(node)
          })

          const headingNode = headingType.create(
            {
              level,
              textAlign: (paragraphNode.attrs as any)?.textAlign,
            },
            Fragment.from(out),
          )

          tr.replaceWith(paragraphPos, paragraphPos + paragraphNode.nodeSize, headingNode)

          const insertedAtPos = tr.doc.nodeAt(paragraphPos)
          const insertedHeading = insertedAtPos?.type?.name === 'heading' ? insertedAtPos : null
          const docMax = tr.doc.content.size
          const insideMin = insertedHeading ? paragraphPos + 1 : 1
          const insideMax = insertedHeading ? paragraphPos + insertedHeading.nodeSize - 1 : docMax

          if (hadSelection) {
            let mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
            let mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
            mappedFrom = Math.max(insideMin, Math.min(insideMax, mappedFrom))
            mappedTo = Math.max(insideMin, Math.min(insideMax, mappedTo))
            if (mappedTo < mappedFrom) mappedTo = mappedFrom
            tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
          } else {
            let mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
            mappedCursor = Math.max(insideMin, Math.min(insideMax, mappedCursor))
            tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
          }

          if (dispatch) dispatch(tr.scrollIntoView())
          return true
        })
      }, freezeToolbar)

      closeAllDropdowns()
      return
    }

    // If bullet, todo, outline, or code is active, create new paragraph below with heading
    // Code fields can't be converted to headings - just create new heading below
    const isCodeActive = editor.isActive('code')
    if (['bullet', 'todo', 'outline'].includes(currentKind) || isCodeActive) {
      runFormattingWithStableScroll(() => {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { $from } = state.selection
          const afterPara = $from.after()  // Position after current paragraph

          // Create new heading node (without empty text node)
          const headingNode = state.schema.nodes.heading.create({ level })
          tr.insert(afterPara, headingNode)

          // Cursor inside the heading (afterPara + 1 = inside the new heading node)
          tr.setSelection(TextSelection.create(tr.doc, afterPara + 1))
          tr.scrollIntoView()

          if (dispatch) dispatch(tr)
          return true
        })
      }, false)
    } else {
      // Standard text (kind === 'text') - no code mark
      // The whole-block conversion is already handled above (sameParagraphBlock && fromInfo).
      // This branch should never be reached for normal text paragraphs anymore.
      // Keep it as a fallback for edge cases.
      const { selection } = editor.state
      const hasSelection = !selection.empty

      if (hasSelection) {
        const freezeToolbar = sameParagraphBlock && selectionStartsAtParagraphStart
        // Text is selected: convert only selected text to heading
        runFormattingWithStableScroll(() => {
          editor.commands.command(({ tr, state, dispatch }) => {
            const { selection } = state
            const { $from } = selection

            // Find current block
            let blockDepth = $from.depth
            let blockPos = -1
            let blockNode = null
            while (blockDepth > 0) {
              const node = $from.node(blockDepth)
              if (node.type.name === 'paragraph') {
                blockPos = $from.before(blockDepth)
                blockNode = node
                break
              }
              blockDepth--
            }

            if (!blockNode || blockPos < 0) return false

            const blockStart = $from.start(blockDepth)
            const blockEnd = $from.end(blockDepth)
            const selStart = selection.from
            const selEnd = selection.to

            const textBefore = state.doc.textBetween(blockStart, selStart, '', '')
            const textAfter = state.doc.textBetween(selEnd, blockEnd, '', '')

            const selectedSlice = state.doc.slice(selStart, selEnd)
            const beforeSlice = state.doc.slice(blockStart, selStart)
            const afterSlice = state.doc.slice(selEnd, blockEnd)

            const schema = state.schema
            const paragraphType = schema.nodes.paragraph
            const headingType = schema.nodes.heading

            // Helper to remove code inline NODE wrappers and copyHighlight marks (headings shouldn't have these)
            const stripCodeAndMarks = (content: any) => {
              const codeNodeType = schema.nodes.code
              const copyHighlightMark = schema.marks.copyHighlight

              const out: any[] = []
              content.forEach((node: any) => {
                // Unwrap inline code nodes into their children.
                if (codeNodeType && node.type === codeNodeType) {
                  node.content.forEach((child: any) => {
                    out.push(child)
                  })
                  return
                }

                if (node.isText && node.marks.length > 0 && copyHighlightMark) {
                  const filteredMarks = node.marks.filter((m: any) => m.type !== copyHighlightMark)
                  out.push(node.mark(filteredMarks))
                  return
                }

                out.push(node)
              })

              return Fragment.from(out)
            }

            // Helper to check if content has actual visible text (not just empty nodes with marks)
            const hasVisibleContent = (content: any): boolean => {
              if (!content || content.size === 0) return false
              let hasText = false
              content.forEach((node: any) => {
                if (node.isText && node.text && node.text.trim().length > 0) {
                  hasText = true
                }
              })
              return hasText
            }

            // Helper to filter out empty text nodes (nodes with no text or only whitespace)
            const filterEmptyNodes = (content: any) => {
              const newContent: any[] = []
              content.forEach((node: any) => {
                if (node.isText) {
                  // Only keep text nodes with actual visible content
                  if (node.text && node.text.trim().length > 0) {
                    newContent.push(node)
                  }
                } else {
                  newContent.push(node)
                }
              })
              return Fragment.from(newContent)
            }

            // Use both textBetween check AND slice content check
            const hasTextBefore = textBefore.trim().length > 0 && hasVisibleContent(beforeSlice.content)
            const hasTextAfter = textAfter.trim().length > 0 && hasVisibleContent(afterSlice.content)

            if (!hasTextBefore && !hasTextAfter) {
              // Entire block selected: convert to heading and strip code marks
              const strippedContent = stripCodeAndMarks(filterEmptyNodes(blockNode.content))
              tr.delete(blockPos, blockPos + blockNode.nodeSize)
              const headingPara = headingType.create({ level }, strippedContent)
              tr.insert(blockPos, headingPara)
              // Select the entire heading content
              tr.setSelection(TextSelection.create(tr.doc, blockPos + 1, blockPos + headingPara.nodeSize - 1))
            } else if (!hasTextBefore && hasTextAfter) {
              // Beginning selected: selection becomes heading, rest stays paragraph (only if visible content)
              tr.delete(blockPos, blockPos + blockNode.nodeSize)

              const headingPara = headingType.create({ level }, stripCodeAndMarks(filterEmptyNodes(selectedSlice.content)))
              tr.insert(blockPos, headingPara)

              if (hasVisibleContent(afterSlice.content)) {
                const textPara = paragraphType.create({ kind: 'text' }, filterEmptyNodes(afterSlice.content))
                tr.insert(blockPos + headingPara.nodeSize, textPara)
              }
              // Select the entire heading content
              tr.setSelection(TextSelection.create(tr.doc, blockPos + 1, blockPos + headingPara.nodeSize - 1))
            } else if (hasTextBefore && !hasTextAfter) {
              // End selected: paragraph stays on top, selection becomes heading below
              tr.delete(blockPos, blockPos + blockNode.nodeSize)

              // Only create text paragraph if there's actual visible content
              if (hasVisibleContent(beforeSlice.content)) {
                const textPara = paragraphType.create({ kind: 'text' }, filterEmptyNodes(beforeSlice.content))
                const headingPara = headingType.create({ level }, stripCodeAndMarks(filterEmptyNodes(selectedSlice.content)))

                tr.insert(blockPos, textPara)
                tr.insert(blockPos + textPara.nodeSize, headingPara)

                const headingParaStart = blockPos + textPara.nodeSize
                // Select the entire heading content
                tr.setSelection(TextSelection.create(tr.doc, headingParaStart + 1, headingParaStart + headingPara.nodeSize - 1))
              } else {
                // No visible content before, just create heading
                const headingPara = headingType.create({ level }, stripCodeAndMarks(filterEmptyNodes(selectedSlice.content)))
                tr.insert(blockPos, headingPara)
                // Select the entire heading content
                tr.setSelection(TextSelection.create(tr.doc, blockPos + 1, blockPos + headingPara.nodeSize - 1))
              }
            } else {
              // Middle selected: split into 3 parts (text, heading, text) - only include parts with visible content
              tr.delete(blockPos, blockPos + blockNode.nodeSize)

              const hasVisibleBefore = hasVisibleContent(beforeSlice.content)
              const hasVisibleAfter = hasVisibleContent(afterSlice.content)

              let insertPos = blockPos

              if (hasVisibleBefore) {
                const textParaBefore = paragraphType.create({ kind: 'text' }, filterEmptyNodes(beforeSlice.content))
                tr.insert(insertPos, textParaBefore)
                insertPos += textParaBefore.nodeSize
              }

              const headingPara = headingType.create({ level }, stripCodeAndMarks(filterEmptyNodes(selectedSlice.content)))
              const headingStart = insertPos
              tr.insert(insertPos, headingPara)
              insertPos += headingPara.nodeSize

              if (hasVisibleAfter) {
                const textParaAfter = paragraphType.create({ kind: 'text' }, filterEmptyNodes(afterSlice.content))
                tr.insert(insertPos, textParaAfter)
              }

              // Select the entire heading content
              tr.setSelection(TextSelection.create(tr.doc, headingStart + 1, headingStart + headingPara.nodeSize - 1))
            }

            if (dispatch) dispatch(tr)
            return true
          })
        }, freezeToolbar)
      }
      // Note: The "no selection" case for standard text is handled by the sameParagraphBlock branch above,
      // which converts the entire paragraph to a heading in-place without creating extra paragraphs.
    }

    closeAllDropdowns()
  }

  // Apply paragraph (remove heading and inline marks like code/copyHighlight)
  const applyParagraph = () => {
    if (!editor) return

    // If this was triggered from the "T" dropdown, always close only that dropdown.
    // Keep the toolbar itself visible.
    setShowTextFormatDropdown(false)
    setShowMoreHeadingsDropdown(false)

    // Check if we're in a quote - if so, use the quote-to-text logic
    const { state } = editor
    const { selection } = state
    const { $from } = selection

    // Find the paragraph or heading
    let depth = $from.depth
    let blockPos = -1
    let blockNode = null
    while (depth > 0) {
      const node = $from.node(depth)
      if (node.type.name === 'paragraph' || node.type.name === 'heading') {
        blockPos = $from.before(depth)
        blockNode = node
        break
      }
      depth--
    }

    const currentKind = blockNode ? (blockNode.attrs as any)?.kind : null
    const isHeading = blockNode?.type.name === 'heading'

    // If it's a list type (outline/bullet/todo), convert to plain text
    if ((currentKind === 'outline' || currentKind === 'bullet' || currentKind === 'todo') && blockNode && blockPos >= 0) {
      editor.commands.command(({ tr, dispatch }) => {
        tr.setNodeMarkup(blockPos, undefined, { kind: 'text' })
        if (dispatch) dispatch(tr)
        return true
      })
      editor.commands.focus()
      return
    }

    // If it's a heading: convert the WHOLE heading to normal text (paragraph), even on partial selection.
    // This mirrors the "partial selection -> heading" behavior (whole-block conversion) and prevents data loss.
    if (isHeading && blockNode && blockPos >= 0) {
      runFormattingWithStableScroll(() => {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { selection } = state
          const originalFrom = selection.from
          const originalTo = selection.to
          const hadSelection = !selection.empty

          const schema = state.schema
          const paragraphType = schema.nodes.paragraph
          if (!paragraphType) return false

          const $from = selection.$from
          let depth = $from.depth
          let headingPos = -1
          let headingNode: any = null
          while (depth > 0) {
            const node = $from.node(depth)
            if (node.type.name === 'heading') {
              headingPos = $from.before(depth)
              headingNode = node
              break
            }
            depth -= 1
          }

          if (!headingNode || headingPos < 0) return false

          tr.setNodeMarkup(headingPos, paragraphType, {
            kind: 'text',
            textAlign: (headingNode.attrs as any)?.textAlign,
          })

          const updatedNode = tr.doc.nodeAt(headingPos)
          const insideMin = headingPos + 1
          const insideMax = updatedNode ? headingPos + updatedNode.nodeSize - 1 : tr.doc.content.size
          const docMax = tr.doc.content.size

          if (hadSelection) {
            let mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
            let mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
            mappedFrom = Math.max(insideMin, Math.min(insideMax, mappedFrom))
            mappedTo = Math.max(insideMin, Math.min(insideMax, mappedTo))
            if (mappedTo < mappedFrom) mappedTo = mappedFrom
            tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
          } else {
            let mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
            mappedCursor = Math.max(insideMin, Math.min(insideMax, mappedCursor))
            tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
          }

          if (dispatch) dispatch(tr.scrollIntoView())
          return true
        })
      }, true)

      editor.commands.focus()
      return
    }

    // If it's a quote, handle quote-to-text conversion with selection support
    if (currentKind === 'quote' && blockNode && blockPos >= 0) {
      const { selection } = editor.state
      const hadSelection = !selection.empty
      const originalFrom = selection.from
      const originalTo = selection.to

      // Convert to text and strip inline formats inside the quote (Codefeld nodes + Kopierfeld mark)
      editor.commands.command(({ tr, state, dispatch }) => {
        const from = blockPos + 1
        const to = blockPos + blockNode.nodeSize - 1

        const copyHighlightType = state.schema.marks.copyHighlight
        if (copyHighlightType) {
          tr.removeMark(from, to, copyHighlightType)
          tr.removeStoredMark(copyHighlightType)
        }

        const codeNodeType = state.schema.nodes.code
        if (codeNodeType) {
          const toUnwrap: Array<{ pos: number; node: any }> = []
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (node.type === codeNodeType) {
              toUnwrap.push({ pos, node })
              return false
            }
            return true
          })

          for (let i = toUnwrap.length - 1; i >= 0; i -= 1) {
            const { pos, node } = toUnwrap[i]
            tr.replaceWith(pos, pos + node.nodeSize, node.content)
          }
        }

        tr.setNodeMarkup(blockPos, undefined, { ...blockNode.attrs, kind: 'text' })
        tr.setStoredMarks([])

        // Preserve selection so the toolbar stays open.
        // (Previously we forced a cursor via setTextSelection which collapsed the selection.)
        const docMax = tr.doc.content.size
        if (hadSelection) {
          const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
        } else {
          const mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
          tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
        }

        if (dispatch) dispatch(tr.scrollIntoView())
        return true
      })

      editor.commands.focus()
      return
    }

    // Check if copyHighlight (Kopierfeld) is active - handle it specially
    if (isCopyHighlightActive) {
      const { selection } = editor.state
      const { from, to } = selection
      const hadSelection = from !== to

      // Remove copyHighlight mark but keep selection
      editor.chain()
        .focus()
        .unsetMark('copyHighlight')
        .command(({ tr, state }) => {
          // Restore selection after mark removal
          if (hadSelection) {
            tr.setSelection(TextSelection.create(tr.doc, from, to))
          }
          const copyHighlightType = state.schema.marks.copyHighlight
          if (copyHighlightType) {
            tr.removeStoredMark(copyHighlightType)
          }
          // Clear all stored marks to ensure new text is plain
          tr.setStoredMarks([])
          return true
        })
        .run()

      // Don't close dropdowns - keep toolbar open with selection
      return
    }

    // Mixed selection: if the selection contains any Codefeld nodes, unwrap them all.
    // (editor.isActive('code') is often false for mixed selections.)
    {
      const { selection } = editor.state
      const { from, to } = selection
      const hadSelection = from !== to

      const selectionHasCode = !selection.empty && (() => {
        let has = false
        editor.state.doc.nodesBetween(from, to, (node) => {
          if (node.type?.name === 'code') {
            has = true
            return false
          }
          return true
        })
        return has
      })()

      if (selectionHasCode) {
        // Prevent toolbar blink during unwrap (selection position changes)
        formattingInProgressRef.current = true

        // unsetCode already handles selection positioning correctly
        editor.chain()
          .focus()
          .unsetCode()
          .command(({ tr }) => {
            tr.setStoredMarks([])
            return true
          })
          .run()

        // Reset formatting flag after a short delay
        setTimeout(() => { formattingInProgressRef.current = false }, 150)

        return
      }
    }

    // Check if code (Codefeld) is active - unwrap the inline node and clear stored marks
    if (isCodeActive) {
      // Prevent toolbar blink during unwrap (selection position changes)
      formattingInProgressRef.current = true

      // unsetCode already handles selection positioning correctly
      editor.chain()
        .focus()
        .unsetCode()
        .command(({ tr }) => {
          // Clear all stored marks to ensure new text is plain
          tr.setStoredMarks([])
          return true
        })
        .run()

      // Reset formatting flag after a short delay
      setTimeout(() => { formattingInProgressRef.current = false }, 150)

      // Don't close dropdowns - keep toolbar open with selection
      return
    }

    // Normal paragraph conversion (for other cases)
    // Remove copyHighlight mark from selection AND from stored marks
    editor.chain()
      .focus()
      .unsetMark('copyHighlight')  // Remove from selection
      .setParagraph()
      .command(({ tr, state }) => {
        // Remove copyHighlight mark specifically from stored marks
        const copyHighlightType = state.schema.marks.copyHighlight
        if (copyHighlightType) {
          tr.removeStoredMark(copyHighlightType)
        }
        // Also clear all stored marks to be safe
        tr.setStoredMarks([])
        return true
      })
      .run()
  }

  // Apply alignment
  const applyAlignment = (align: 'left' | 'center' | 'right') => {
    if (!editor) return
    editor.chain().focus().setTextAlign(align).run()

    // Alignment can move the selected text while keeping the same range.
    // Force a toolbar position refresh so it doesn't stay at the old x/y.
    const refreshToolbarPositionFromSelection = () => {
      if (!editor || !editorWrapper) return
      const sel = editor.state.selection
      if (sel.empty) return
      if (sel instanceof NodeSelection) return

      try {
        const { from, to } = sel
        const start = editor.view.coordsAtPos(from)
        const endPos = Math.max(from, to - 1)
        const end = editor.view.coordsAtPos(endPos)
        const wrapperRect = editorWrapper.getBoundingClientRect()

        const centerX = ((start.left + end.right) / 2) - wrapperRect.left
        const posY = Math.min(start.top, end.top) - wrapperRect.top - 5
        const pos = { x: centerX, y: posY }

        setToolbarPosition(pos)
        latestSelectionRef.current = { from, to, pos }
        activeSelectionRef.current = { from, to }
      } catch {
        // ignore
      }
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(refreshToolbarPositionFromSelection)
    })

    setShowAlignmentDropdown(false)
  }

  // Apply quick formatting (last used text appearance)
  const applyQuickFormat = () => {
    if (!editor || !quickFormat) return

    runFormattingWithStableScroll(() => {
      const chain = editor.chain().focus()

      // Apply color if set
      if (quickFormat.color) {
        chain.setTextColor(quickFormat.color)
      }

      // Apply background if set
      if (quickFormat.bg && quickFormat.bg !== 'transparent') {
        chain.setTextBackground(quickFormat.bg)
      }

      // Apply effect if set
      if (quickFormat.effect) {
        chain.setTextEffect(quickFormat.effect as any)
      }

      chain.run()
    }, true)

    // Clear stored marks so new text after selection is unformatted
    if (!editor.state.selection.empty) {
      requestAnimationFrame(() => clearTextAppearanceFromStoredMarks())
    }
  }

  // Update quick format when applying formatting
  const updateQuickFormat = (update: { color?: string; bg?: string; effect?: string }) => {
    setQuickFormat(prev => {
      const next = { ...prev, ...update }
      // Remove empty/default values
      if (!next.color || next.color === '#2C2F2E') delete next.color
      if (!next.bg || next.bg === 'transparent') delete next.bg
      if (!next.effect) delete next.effect
      // Return null if nothing is set
      if (!next.color && !next.bg && !next.effect) return null
      return next
    })
  }

  const applyTextColor = (color: string) => {
    if (!editor) return

    // Capture selection state before formatting
    const hadSelection = !editor.state.selection.empty

    // Prevent toolbar close->open flicker while marks/attrs are applied.
    runFormattingWithStableScroll(() => {

    const isQuoteRangeSelection = quoteActiveUi && !editor.state.selection.empty

    // If clicking same color again (except default black), reset to default
    const isCurrentColor = normalizeColor(currentTextColor) === normalizeColor(color)
    const isDefaultBlack = color === '#2C2F2E'

    if (isCurrentColor && !isDefaultBlack) {
      // Reset the selection.
      // In quotes with a range selection, reset means: remove the mark so it falls back to quote defaults.
      if (isQuoteRangeSelection) editor.chain().focus().unsetTextColor().run()
      else if (quoteActiveUi) applyQuoteColor('#2C2F2E')
      else editor.chain().focus().setTextColor('#2C2F2E').run()
      // Reset color in quick format
      updateQuickFormat({ color: undefined })
      return
    }

    // In quotes with a selection: apply to selection only (mark).
    // Otherwise: apply to quote block.
    if (isQuoteRangeSelection) editor.chain().focus().setTextColor(color).run()
    else if (quoteActiveUi) applyQuoteColor(color)
    else editor.chain().focus().setTextColor(color).run()
    pushRecent(RECENT_TEXT_COLORS_KEY, color, 10, setRecentTextColors)
    // Update quick format with new color
    updateQuickFormat({ color })
    }, true)

    // Clear stored marks so new text after selection is unformatted
    // Must happen AFTER runFormattingWithStableScroll completes
    if (hadSelection) requestAnimationFrame(() => clearTextAppearanceFromStoredMarks())
  }

  const applyTextBackground = (bg: string) => {
    if (!editor) return

    // Capture selection state before formatting
    const hadSelection = !editor.state.selection.empty

    // Prevent toolbar close->open flicker while marks/attrs are applied.
    runFormattingWithStableScroll(() => {

    const isQuoteRangeSelection = quoteActiveUi && !editor.state.selection.empty

    // Variante A: If we're inside Codefeld, treat TextBackground as the code chip background.
    // This keeps the blue border intact and avoids splitting visuals.
    // BUT: if user selected a range inside Codefeld, keep TextBackground as a normal mark
    // so they can color only part of the chip.
    if (!quoteActiveUi && editor.isActive('code') && editor.state.selection.empty) {
      const currentCodeBg = (editor.getAttributes('code') as any)?.bg as string | null | undefined
      const normalizedCurrent = normalizeColor(currentCodeBg || 'transparent')
      const normalizedNext = normalizeColor(bg)
      const isCurrentBg = normalizedCurrent === normalizedNext
      const isDefaultTransparent = bg === 'transparent'

      if (isCurrentBg && !isDefaultTransparent) {
        editor.chain().focus().updateAttributes('code', { bg: null }).run()
        return
      }

      if (bg === 'transparent') {
        editor.chain().focus().updateAttributes('code', { bg: null }).run()
      } else {
        editor.chain().focus().updateAttributes('code', { bg }).run()
        pushRecent(RECENT_BG_COLORS_KEY, bg, 10, setRecentBgColors)
        // Update quick format with new background
        updateQuickFormat({ bg })
      }
      return
    }

    // If clicking same color again (except default transparent), reset to transparent
    const isCurrentBg = normalizeColor(currentTextBg) === normalizeColor(bg)
    const isDefaultTransparent = bg === 'transparent'

    if (isCurrentBg && !isDefaultTransparent) {
      // Reset to transparent (no background)
      if (isQuoteRangeSelection) editor.chain().focus().unsetTextBackground().run()
      else if (quoteActiveUi) applyQuoteBackground('transparent')
      else editor.chain().focus().unsetTextBackground().run()
      // Reset background in quick format
      updateQuickFormat({ bg: undefined })
      return
    }

    // In quotes with a selection: apply to selection only (mark).
    // Otherwise: apply to quote block.
    if (isQuoteRangeSelection) {
      if (bg === 'transparent') editor.chain().focus().unsetTextBackground().run()
      else editor.chain().focus().setTextBackground(bg).run()
    } else if (quoteActiveUi) {
      applyQuoteBackground(bg)
    } else {
      if (bg === 'transparent') editor.chain().focus().unsetTextBackground().run()
      else editor.chain().focus().setTextBackground(bg).run()
    }
    if (bg !== 'transparent') {
      pushRecent(RECENT_BG_COLORS_KEY, bg, 10, setRecentBgColors)
      // Update quick format with new background
      updateQuickFormat({ bg })
    }
    }, true)

    // Clear stored marks so new text after selection is unformatted
    // Must happen AFTER runFormattingWithStableScroll completes
    if (hadSelection) requestAnimationFrame(() => clearTextAppearanceFromStoredMarks())
  }

  const toggleTextEffect = (effect: string) => {
    if (!editor) return

    // Capture selection state before formatting
    const hadSelection = !editor.state.selection.empty

    // Prevent toolbar close->open flicker while marks/attrs are applied.
    runFormattingWithStableScroll(() => {

    const isQuoteRangeSelection = quoteActiveUi && !editor.state.selection.empty

    // In quotes with a selection: apply effect to selection only (mark).
    if (isQuoteRangeSelection) {
      const selectedEffect = (currentTextAppearance?.effect as string | undefined) || ''
      if (selectedEffect === effect) {
        editor.chain().focus().unsetTextEffect().run()
        // Reset effect in quick format
        updateQuickFormat({ effect: undefined })
        return
      }
      editor.chain().focus().setTextEffect(effect as any).run()
      // Update quick format with new effect
      updateQuickFormat({ effect })
      return
    }

    // If in quote, apply to quote block instead
    if (quoteActiveUi) {
      toggleQuoteEffect(effect)
      // Update quick format with new effect (for quotes too)
      updateQuickFormat({ effect: currentTextEffect === effect ? undefined : effect })
      return
    }

    if (currentTextEffect === effect) {
      editor.chain().focus().unsetTextEffect().run()
      // Reset effect in quick format
      updateQuickFormat({ effect: undefined })
      return
    }

    editor.chain().focus().setTextEffect(effect as any).run()
    // Update quick format with new effect
    updateQuickFormat({ effect })
    }, true)

    // Clear stored marks so new text after selection is unformatted
    // Must happen AFTER runFormattingWithStableScroll completes
    if (hadSelection) requestAnimationFrame(() => clearTextAppearanceFromStoredMarks())
  }

  // Helper function to handle quote-to-X conversion
  const convertQuoteToKind = (
    editor: Editor,
    targetKind: 'outline' | 'bullet' | 'todo' | 'text',
    extraAttrs: Record<string, unknown> = {}
  ): boolean => {
    return editor.commands.command(({ tr, state, dispatch }) => {
      const { selection } = state
      const { $from } = selection

      // Find the paragraph
      let depth = $from.depth
      let blockPos = -1
      let blockNode = null
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          blockPos = $from.before(depth)
          blockNode = node
          break
        }
        depth--
      }
      if (!blockNode || blockPos < 0) return false

      const currentKind = (blockNode.attrs as any)?.kind
      if (currentKind !== 'quote') return false

      // Quotes are mutually exclusive with lists/todos.
      // Always convert the WHOLE quote block in place (no partial splitting).
      const originalFrom = selection.from
      const originalTo = selection.to
      const hadSelection = !selection.empty

      const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
      tr.setNodeMarkup(blockPos, undefined, { kind: targetKind, level: 0, listId, ...extraAttrs })

      const docMax = tr.doc.content.size
      if (hadSelection) {
        const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
        const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
        tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
      } else {
        const mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
        tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
      }

      if (dispatch) dispatch(tr)
      return true
    })
  }

  const runFormattingWithoutToolbarShift = (action: () => void) => {
    if (!editor) return

    formattingInProgressRef.current = true

    // Some browsers/containers can adjust horizontal scroll when the editor blurs/refocuses.
    // Ctrl+B doesn't involve any pointer/focus juggling, so we defensively restore scrollLeft.
    const wrapperEl = editorWrapper ?? editor.view?.dom?.parentElement ?? null
    const rootEl = document.documentElement
    const bodyEl = document.body

    const before = {
      wrapperLeft: wrapperEl ? wrapperEl.scrollLeft : null,
      rootLeft: rootEl ? rootEl.scrollLeft : 0,
      bodyLeft: bodyEl ? bodyEl.scrollLeft : 0,
    }

    // Prevent any scroll-jump while still ensuring the editor is focused.
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(editor.view.dom as any).focus?.({ preventScroll: true })
    } catch {
      // ignore
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(editor.commands as any).focus?.(undefined, { scrollIntoView: false })
    } catch {
      // ignore
    }

    action()

    const restoreScrollLeft = () => {
      if (before.wrapperLeft != null && wrapperEl && wrapperEl.scrollLeft !== before.wrapperLeft) {
        wrapperEl.scrollLeft = before.wrapperLeft
      }
      if (rootEl && rootEl.scrollLeft !== before.rootLeft) rootEl.scrollLeft = before.rootLeft
      if (bodyEl && bodyEl.scrollLeft !== before.bodyLeft) bodyEl.scrollLeft = before.bodyLeft
    }

    // Restore immediately + after layout settles.
    requestAnimationFrame(() => {
      restoreScrollLeft()
      setTimeout(restoreScrollLeft, 50)
    })

    // Keep protection active briefly to block late selectionUpdate/update events.
    setTimeout(() => {
      formattingInProgressRef.current = false
    }, 150)
  }

  // Start numbered list (outline)
  const startNumberedList = () => {
    if (!editor) return

    runFormattingWithoutToolbarShift(() => {
      // Multi-block selection: if selection spans multiple top-level blocks, convert ALL of them.
      const multiTargets = (() => {
        const { state } = editor
        const { selection, doc } = state
        if (selection.empty) return [] as Array<{ pos: number; node: any }>
        const selFrom = selection.from
        const selTo = selection.to

        const targets: Array<{ pos: number; node: any }> = []
        let pos = 0
        for (let i = 0; i < doc.childCount; i += 1) {
          const node = doc.child(i)
          const from = pos
          const to = pos + node.nodeSize
          pos = to

          if (node.type.name !== 'paragraph' && node.type.name !== 'heading') continue
          if (selFrom < to && selTo > from) targets.push({ pos: from, node })
        }
        return targets
      })()

      if (multiTargets.length > 1) {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { selection, schema } = state
          const originalFrom = selection.from
          const originalTo = selection.to

          const paragraphType = schema.nodes.paragraph
          if (!paragraphType) return false

          const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

          for (const t of multiTargets) {
            if (t.node.type.name === 'heading') {
              tr.setNodeMarkup(t.pos, paragraphType, {
                kind: 'outline',
                level: 0,
                listId,
                checked: false,
                continued: false,
                textAlign: (t.node.attrs as any)?.textAlign,
              })
            } else {
              const prevAttrs = (t.node.attrs ?? {}) as any
              const { quoteColor: _qc, quoteBg: _qb, quoteEffect: _qe, ...rest } = prevAttrs
              tr.setNodeMarkup(t.pos, undefined, {
                ...rest,
                kind: 'outline',
                level: 0,
                listId,
                checked: false,
                continued: false,
              })
            }
          }

          const docMax = tr.doc.content.size
          const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))

          if (dispatch) dispatch(tr.scrollIntoView())
          return true
        })

        closeAllDropdowns()
        return
      }

      // Check if we're in a quote - handle partial conversion
      const { state } = editor
      const { $from } = state.selection
      let depth = $from.depth
      let blockPos = -1
      let blockNode = null
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          blockPos = $from.before(depth)
          blockNode = node
          break
        }
        depth--
      }

      // If already outline, toggle off to text
      if (blockNode && (blockNode.attrs as any)?.kind === 'outline' && blockPos >= 0) {
        editor.commands.command(({ tr, dispatch }) => {
          tr.setNodeMarkup(blockPos, undefined, { kind: 'text' })
          if (dispatch) dispatch(tr)
          return true
        })
        closeAllDropdowns()
        return
      }

      if (blockNode && (blockNode.attrs as any)?.kind === 'quote') {
        if (convertQuoteToKind(editor, 'outline')) {
          closeAllDropdowns()
          return
        }
      }

      // If we're in a heading (even with only partial selection), convert the WHOLE heading in place.
      try {
        const { selection } = editor.state
        const { $from, $to } = selection
        if ($from.parent.type.name === 'heading') {
          const fromHeadingPos = $from.before($from.depth)
          const toHeadingPos = $to.before($to.depth)
          if (fromHeadingPos === toHeadingPos) {
            const originalFrom = selection.from
            const originalTo = selection.to
            const hadSelection = !selection.empty

            editor.commands.command(({ tr, state, dispatch }) => {
              const $from = state.selection.$from
              let depth = $from.depth
              let headingPos = -1
              let headingNode: any = null
              while (depth > 0) {
                const node = $from.node(depth)
                if (node.type.name === 'heading') {
                  headingPos = $from.before(depth)
                  headingNode = node
                  break
                }
                depth--
              }
              if (!headingNode || headingPos < 0) return false

              const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
              tr.setNodeMarkup(headingPos, state.schema.nodes.paragraph, {
                kind: 'outline',
                level: 0,
                listId,
                textAlign: (headingNode.attrs as any)?.textAlign,
              })

              const docMax = tr.doc.content.size
              if (hadSelection) {
                const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
                const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
                tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
              } else {
                const mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
                tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
              }

              if (dispatch) dispatch(tr.scrollIntoView())
              return true
            })

            closeAllDropdowns()
            return
          }
        }
      } catch {
        // fall through
      }

      // Normal numbered list logic
      editor.commands.command(({ tr, state, dispatch }) => {
        const { $from } = state.selection
        // Find the paragraph or heading
        let depth = $from.depth
        let blockPos = -1
        let blockNode = null
        while (depth > 0) {
          const node = $from.node(depth)
          if (node.type.name === 'paragraph' || node.type.name === 'heading') {
            blockPos = $from.before(depth)
            blockNode = node
            break
          }
          depth--
        }
        if (!blockNode || blockPos < 0) return false

        const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
        // Apply to the current block (paragraph). Headings are handled above (convert whole heading in place).
        tr.setNodeMarkup(blockPos, undefined, { kind: 'outline', level: 0, listId })

        if (dispatch) dispatch(tr)
        return true
      })
      closeAllDropdowns()
    })
  }

  // Start bullet list (custom bullet)
  const startBulletList = () => {
    if (!editor) return

    runFormattingWithoutToolbarShift(() => {
      // Multi-block selection: if selection spans multiple top-level blocks, convert ALL of them.
      const multiTargets = (() => {
        const { state } = editor
        const { selection, doc } = state
        if (selection.empty) return [] as Array<{ pos: number; node: any }>
        const selFrom = selection.from
        const selTo = selection.to

        const targets: Array<{ pos: number; node: any }> = []
        let pos = 0
        for (let i = 0; i < doc.childCount; i += 1) {
          const node = doc.child(i)
          const from = pos
          const to = pos + node.nodeSize
          pos = to

          if (node.type.name !== 'paragraph' && node.type.name !== 'heading') continue
          if (selFrom < to && selTo > from) targets.push({ pos: from, node })
        }
        return targets
      })()

      if (multiTargets.length > 1) {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { selection, schema } = state
          const originalFrom = selection.from
          const originalTo = selection.to

          const paragraphType = schema.nodes.paragraph
          if (!paragraphType) return false

          const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

          for (const t of multiTargets) {
            if (t.node.type.name === 'heading') {
              tr.setNodeMarkup(t.pos, paragraphType, {
                kind: 'bullet',
                level: 0,
                listId,
                checked: false,
                continued: false,
                textAlign: (t.node.attrs as any)?.textAlign,
              })
            } else {
              const prevAttrs = (t.node.attrs ?? {}) as any
              const { quoteColor: _qc, quoteBg: _qb, quoteEffect: _qe, ...rest } = prevAttrs
              tr.setNodeMarkup(t.pos, undefined, {
                ...rest,
                kind: 'bullet',
                level: 0,
                listId,
                checked: false,
                continued: false,
              })
            }
          }

          const docMax = tr.doc.content.size
          const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))

          if (dispatch) dispatch(tr.scrollIntoView())
          return true
        })

        closeAllDropdowns()
        return
      }

      // Check if we're in a quote - handle partial conversion
      const { state } = editor
      const { $from } = state.selection
      let depth = $from.depth
      let blockPos = -1
      let blockNode = null
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          blockPos = $from.before(depth)
          blockNode = node
          break
        }
        depth--
      }

      // If already bullet, toggle off to text
      if (blockNode && (blockNode.attrs as any)?.kind === 'bullet' && blockPos >= 0) {
        editor.commands.command(({ tr, dispatch }) => {
          tr.setNodeMarkup(blockPos, undefined, { kind: 'text' })
          if (dispatch) dispatch(tr)
          return true
        })
        closeAllDropdowns()
        return
      }

      if (blockNode && (blockNode.attrs as any)?.kind === 'quote') {
        if (convertQuoteToKind(editor, 'bullet')) {
          closeAllDropdowns()
          return
        }
      }

      // If we're in a heading (even with only partial selection), convert the WHOLE heading in place.
      try {
        const { selection } = editor.state
        const { $from, $to } = selection
        if ($from.parent.type.name === 'heading') {
          const fromHeadingPos = $from.before($from.depth)
          const toHeadingPos = $to.before($to.depth)
          if (fromHeadingPos === toHeadingPos) {
            const originalFrom = selection.from
            const originalTo = selection.to
            const hadSelection = !selection.empty

            editor.commands.command(({ tr, state, dispatch }) => {
              const $from = state.selection.$from
              let depth = $from.depth
              let headingPos = -1
              let headingNode: any = null
              while (depth > 0) {
                const node = $from.node(depth)
                if (node.type.name === 'heading') {
                  headingPos = $from.before(depth)
                  headingNode = node
                  break
                }
                depth--
              }
              if (!headingNode || headingPos < 0) return false

              const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
              tr.setNodeMarkup(headingPos, state.schema.nodes.paragraph, {
                kind: 'bullet',
                level: 0,
                listId,
                textAlign: (headingNode.attrs as any)?.textAlign,
              })

              const docMax = tr.doc.content.size
              if (hadSelection) {
                const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
                const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
                tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
              } else {
                const mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
                tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
              }

              if (dispatch) dispatch(tr.scrollIntoView())
              return true
            })

            closeAllDropdowns()
            return
          }
        }
      } catch {
        // fall through
      }

      // Normal bullet list logic
      editor.commands.command(({ tr, state, dispatch }) => {
        const { $from } = state.selection
        // Find the paragraph or heading
        let depth = $from.depth
        let blockPos = -1
        let blockNode = null
        while (depth > 0) {
          const node = $from.node(depth)
          if (node.type.name === 'paragraph' || node.type.name === 'heading') {
            blockPos = $from.before(depth)
            blockNode = node
            break
          }
          depth--
        }
        if (!blockNode || blockPos < 0) return false

        const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
        // Apply to the current block (paragraph). Headings are handled above (convert whole heading in place).
        tr.setNodeMarkup(blockPos, undefined, { kind: 'bullet', level: 0, listId })

        if (dispatch) dispatch(tr)
        return true
      })
      closeAllDropdowns()
    })
  }

  // Start todo list (checkbox)
  const startTodoList = () => {
    if (!editor) return

    runFormattingWithoutToolbarShift(() => {
      // Multi-block selection: if selection spans multiple top-level blocks, convert ALL of them.
      const multiTargets = (() => {
        const { state } = editor
        const { selection, doc } = state
        if (selection.empty) return [] as Array<{ pos: number; node: any }>
        const selFrom = selection.from
        const selTo = selection.to

        const targets: Array<{ pos: number; node: any }> = []
        let pos = 0
        for (let i = 0; i < doc.childCount; i += 1) {
          const node = doc.child(i)
          const from = pos
          const to = pos + node.nodeSize
          pos = to

          if (node.type.name !== 'paragraph' && node.type.name !== 'heading') continue
          if (selFrom < to && selTo > from) targets.push({ pos: from, node })
        }
        return targets
      })()

      if (multiTargets.length > 1) {
        editor.commands.command(({ tr, state, dispatch }) => {
          const { selection, schema } = state
          const originalFrom = selection.from
          const originalTo = selection.to

          const paragraphType = schema.nodes.paragraph
          if (!paragraphType) return false

          const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

          for (const t of multiTargets) {
            if (t.node.type.name === 'heading') {
              tr.setNodeMarkup(t.pos, paragraphType, {
                kind: 'todo',
                level: 0,
                listId,
                checked: false,
                continued: false,
                textAlign: (t.node.attrs as any)?.textAlign,
              })
            } else {
              const prevAttrs = (t.node.attrs ?? {}) as any
              const { quoteColor: _qc, quoteBg: _qb, quoteEffect: _qe, ...rest } = prevAttrs
              tr.setNodeMarkup(t.pos, undefined, {
                ...rest,
                kind: 'todo',
                level: 0,
                listId,
                checked: false,
                continued: false,
              })
            }
          }

          const docMax = tr.doc.content.size
          const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))

          if (dispatch) dispatch(tr.scrollIntoView())
          return true
        })

        closeAllDropdowns()
        return
      }

      // Check if we're in a quote - handle partial conversion
      const { state } = editor
      const { $from } = state.selection
      let depth = $from.depth
      let blockPos = -1
      let blockNode = null
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          blockPos = $from.before(depth)
          blockNode = node
          break
        }
        depth--
      }

      // If already todo, toggle off to text
      if (blockNode && (blockNode.attrs as any)?.kind === 'todo' && blockPos >= 0) {
        editor.commands.command(({ tr, dispatch }) => {
          tr.setNodeMarkup(blockPos, undefined, { kind: 'text' })
          if (dispatch) dispatch(tr)
          return true
        })
        closeAllDropdowns()
        return
      }

      if (blockNode && (blockNode.attrs as any)?.kind === 'quote') {
        if (convertQuoteToKind(editor, 'todo', { checked: false })) {
          closeAllDropdowns()
          return
        }
      }

      // If we're in a heading (even with only partial selection), convert the WHOLE heading in place.
      try {
        const { selection } = editor.state
        const { $from, $to } = selection
        if ($from.parent.type.name === 'heading') {
          const fromHeadingPos = $from.before($from.depth)
          const toHeadingPos = $to.before($to.depth)
          if (fromHeadingPos === toHeadingPos) {
            const originalFrom = selection.from
            const originalTo = selection.to
            const hadSelection = !selection.empty

            editor.commands.command(({ tr, state, dispatch }) => {
              const $from = state.selection.$from
              let depth = $from.depth
              let headingPos = -1
              let headingNode: any = null
              while (depth > 0) {
                const node = $from.node(depth)
                if (node.type.name === 'heading') {
                  headingPos = $from.before(depth)
                  headingNode = node
                  break
                }
                depth--
              }
              if (!headingNode || headingPos < 0) return false

              const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
              tr.setNodeMarkup(headingPos, state.schema.nodes.paragraph, {
                kind: 'todo',
                level: 0,
                listId,
                checked: false,
                textAlign: (headingNode.attrs as any)?.textAlign,
              })

              const docMax = tr.doc.content.size
              if (hadSelection) {
                const mappedFrom = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom, -1)))
                const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
                tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
              } else {
                const mappedCursor = Math.max(1, Math.min(docMax, tr.mapping.map(originalFrom)))
                tr.setSelection(TextSelection.create(tr.doc, mappedCursor))
              }

              if (dispatch) dispatch(tr.scrollIntoView())
              return true
            })

            closeAllDropdowns()
            return
          }
        }
      } catch {
        // fall through
      }

      // Normal todo list logic
      editor.commands.command(({ tr, state, dispatch }) => {
        const { $from } = state.selection
        // Find the paragraph or heading
        let depth = $from.depth
        let blockPos = -1
        let blockNode = null
        while (depth > 0) {
          const node = $from.node(depth)
          if (node.type.name === 'paragraph' || node.type.name === 'heading') {
            blockPos = $from.before(depth)
            blockNode = node
            break
          }
          depth--
        }
        if (!blockNode || blockPos < 0) return false

        const listId = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
        // Apply to the current block (paragraph). Headings are handled above (convert whole heading in place).
        tr.setNodeMarkup(blockPos, undefined, { kind: 'todo', level: 0, listId, checked: false })

        if (dispatch) dispatch(tr)
        return true
      })
      closeAllDropdowns()
    })
  }

  // Start quote
  const startQuote = () => {
    if (!editor) return
    let collapseTo: number | null = null
    let shouldCloseToolbar = false
    editor.commands.command(({ tr, state, dispatch }) => {
      const { selection } = state
      const { $from, $to } = selection

      const originalFrom = selection.from
      const originalTo = selection.to
      const hadSelection = !selection.empty
      if (hadSelection) shouldCloseToolbar = true

      // Find the paragraph or heading
      let depth = $from.depth
      let blockPos = -1
      let blockNode = null
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          blockPos = $from.before(depth)
          blockNode = node
          break
        }
        depth--
      }
      if (!blockNode || blockPos < 0) return false

      const currentKind = (blockNode.attrs as any)?.kind

      // If already a quote, clicking Quote again should deactivate it.
      // Match the "quote -> text" behavior of the Text button: convert the WHOLE block to text.
      if (currentKind === 'quote') {
        const prevAttrs = (blockNode.attrs ?? {}) as any
        const { quoteColor: _qc, quoteBg: _qb, quoteEffect: _qe, ...rest } = prevAttrs

        tr.setNodeMarkup(blockPos, undefined, {
          ...rest,
          kind: 'text',
        })

        if (hadSelection) {
          const docMax = tr.doc.content.size
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedTo))
          collapseTo = mappedTo
        }

        if (dispatch) dispatch(tr)
        return true
      }

      // Not a quote: convert to quote
      // Check if current block is a heading
      const isHeading = blockNode.type.name === 'heading'

      // Check if there's an actual text selection (not just cursor)
      const hasSelection = !selection.empty

      // Quotes and list kinds are mutually exclusive.
      // Converting to a quote while inside a list/todo converts the WHOLE block to quote.
      if (currentKind === 'outline' || currentKind === 'bullet' || currentKind === 'todo') {
        tr.setNodeMarkup(blockPos, undefined, {
          kind: 'quote',
          quoteColor: currentQuoteAttrs.color || undefined,
          quoteBg: currentQuoteAttrs.bg || undefined,
          quoteEffect: currentQuoteAttrs.effect || undefined,
          textAlign: (blockNode.attrs as any)?.textAlign,
        })

        if (hadSelection) {
          const docMax = tr.doc.content.size
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedTo))
          collapseTo = mappedTo
        }

        if (dispatch) dispatch(tr)
        return true
      }

      if (isHeading) {
        // Quotes and headings are mutually exclusive.
        // Converting to a quote while inside a heading converts the WHOLE heading to a quote paragraph.
        const paragraphType = state.schema.nodes.paragraph
        if (!paragraphType) return false

        tr.setNodeMarkup(blockPos, paragraphType, {
          kind: 'quote',
          quoteColor: currentQuoteAttrs.color || undefined,
          quoteBg: currentQuoteAttrs.bg || undefined,
          quoteEffect: currentQuoteAttrs.effect || undefined,
          textAlign: (blockNode.attrs as any)?.textAlign,
        })

        if (hadSelection) {
          const docMax = tr.doc.content.size
          const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
          tr.setSelection(TextSelection.create(tr.doc, mappedTo))
          collapseTo = mappedTo
        }

        if (dispatch) dispatch(tr)
        return true
      }

      // Regular paragraph handling
      if (hasSelection) {
        // Match paragraph->bullet behavior: if any part of a paragraph is selected,
        // applying Quote converts the WHOLE block to quote (no splitting).
        tr.setNodeMarkup(blockPos, undefined, {
          ...(blockNode.attrs ?? {}),
          kind: 'quote',
          quoteColor: currentQuoteAttrs.color || (blockNode.attrs as any)?.quoteColor || undefined,
          quoteBg: currentQuoteAttrs.bg || (blockNode.attrs as any)?.quoteBg || undefined,
          quoteEffect: currentQuoteAttrs.effect || (blockNode.attrs as any)?.quoteEffect || undefined,
        })
      } else {
        // No selection - check if cursor is at end of block
        const endOfBlock = $from.end(depth)
        const cursorAtEnd = selection.from === endOfBlock

        if (cursorAtEnd) {
          // Cursor at end: create new quote paragraph below
          const afterBlock = $from.after(depth)
          const newPara = tr.doc.type.schema.nodes.paragraph.create({ kind: 'quote' })
          tr.insert(afterBlock, newPara)
          tr.setSelection(TextSelection.create(tr.doc, afterBlock + 1))
          tr.scrollIntoView()
        } else {
          // Cursor in middle/start of text: convert entire block to quote
          tr.setNodeMarkup(blockPos, undefined, { kind: 'quote' })
          // Keep cursor position
        }
      }

      if (hadSelection) {
        const docMax = tr.doc.content.size
        const mappedTo = Math.max(1, Math.min(docMax, tr.mapping.map(originalTo, 1)))
        tr.setSelection(TextSelection.create(tr.doc, mappedTo))
        collapseTo = mappedTo
      } else if (!selection.empty) {
        collapseTo = tr.selection.to
      }

      if (dispatch) dispatch(tr)
      return true
    })
    editor.commands.focus(collapseTo ?? undefined)
    closeAllDropdowns()
    if (shouldCloseToolbar) startClose()
  }

  // Apply quote color
  const applyQuoteColor = (color: string) => {
    if (!editor) return
    editor.commands.command(({ tr, state, dispatch }) => {
      const { $from } = state.selection
      let depth = $from.depth
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' && (node.attrs as any)?.kind === 'quote') {
          const blockPos = $from.before(depth)
          tr.setNodeMarkup(blockPos, undefined, { ...node.attrs, quoteColor: color })
          if (dispatch) dispatch(tr)
          return true
        }
        depth--
      }
      return false
    })
    pushRecent(RECENT_TEXT_COLORS_KEY, color, 10, setRecentTextColors)
  }

  // Apply quote background
  const applyQuoteBackground = (bg: string) => {
    if (!editor) return
    editor.commands.command(({ tr, state, dispatch }) => {
      const { $from } = state.selection
      let depth = $from.depth
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' && (node.attrs as any)?.kind === 'quote') {
          const blockPos = $from.before(depth)
          tr.setNodeMarkup(blockPos, undefined, { ...node.attrs, quoteBg: bg })
          if (dispatch) dispatch(tr)
          return true
        }
        depth--
      }
      return false
    })
    pushRecent(RECENT_BG_COLORS_KEY, bg, 10, setRecentBgColors)
  }

  // Toggle quote effect
  const toggleQuoteEffect = (effect: string) => {
    if (!editor) return
    editor.commands.command(({ tr, state, dispatch }) => {
      const { $from } = state.selection
      let depth = $from.depth
      while (depth > 0) {
        const node = $from.node(depth)
        if (node.type.name === 'paragraph' && (node.attrs as any)?.kind === 'quote') {
          const blockPos = $from.before(depth)
          const currentEffect = (node.attrs as any)?.quoteEffect || ''
          const newEffect = currentEffect === effect ? '' : effect
          tr.setNodeMarkup(blockPos, undefined, { ...node.attrs, quoteEffect: newEffect })
          if (dispatch) dispatch(tr)
          return true
        }
        depth--
      }
      return false
    })
  }

  // Insert emoji
  const resolveEmojiWithSkinTone = useCallback((emoji: string) => {
    return emojiSupportsSkinTone(emoji)
      ? applyEmojiSkinTone(emoji, emojiSkinTone)
      : emoji
  }, [emojiSkinTone])

  const insertEmoji = (emoji: string) => {
    const resolvedEmoji = resolveEmojiWithSkinTone(emoji)

    // Add to recent
    setRecentEmojis(prev => {
      const filtered = prev.filter(e => e !== resolvedEmoji)
      return [resolvedEmoji, ...filtered].slice(0, 24)
    })

    if (!editor) return
    editor.chain().focus().insertContent(resolvedEmoji + ' ').run()
    setShowEmojiPicker(false)
    setEmojiSearchQuery('')
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('cs-toolbar-emoji-skin-tone')
      if (raw == null) return
      const parsed = Number(raw)
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 5) {
        setEmojiSkinTone(parsed as EmojiSkinTone)
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem('cs-toolbar-emoji-skin-tone', String(emojiSkinTone))
    } catch {
      // ignore
    }
  }, [emojiSkinTone])

  // Apply link
  const applyLink = () => {
    if (!editor || !linkUrl.trim()) return

    let fullUrl = linkUrl.trim()
    if (!fullUrl.match(/^https?:\/\//i)) {
      fullUrl = `https://${fullUrl}`
    }

    const sel = linkSelection ?? editor.state.selection
    const linkEnd = Math.max(sel.from, sel.to)

    // Remove black text color (#2C2F2E) so link uses default blue
    // User can manually change it back to black after if desired
    editor.chain()
      .focus()
      .setTextSelection({ from: sel.from, to: sel.to })
      .unsetTextColor()
      .setLink({ href: fullUrl })
      .run()

    // Continue typing as normal text (not as link)
    setTimeout(() => {
      if (!editor) return
      editor.chain().focus().setTextSelection(linkEnd).run()
      const tr = editor.state.tr.setStoredMarks([])
      editor.view.dispatch(tr)
    }, 0)

    setLinkUrl('')
    setShowLinkInput(false)
    setLinkAutoFocus(false)
    setLinkSelection(null)
    // Clear DOM selection rects
    if (linkSelectionRectsRef.current) {
      linkSelectionRectsRef.current.innerHTML = ''
    }
    setLinkConfirmTooltip({ show: false })
  }

  // Get filtered emojis - memoized to avoid recalculating on every render
  const filteredEmojis = useMemo(() => {
    const categoryKey = emojiCategory as keyof typeof EMOJI_CATEGORIES
    const emojis = EMOJI_CATEGORIES[categoryKey] || []
    const cleanEmojis = emojis.filter((emoji: string) => emoji && emoji.trim() !== '')

    if (!emojiSearchQuery.trim()) return cleanEmojis

    const query = emojiSearchQuery.toLowerCase()
    return cleanEmojis.filter((emoji: string) => getEmojiKeywords(emoji).includes(query))
  }, [emojiCategory, emojiSearchQuery])

  const showRecentInSmileys = emojiCategory === 'smileys' && !emojiSearchQuery.trim() && recentEmojis.length > 0
  const recentEmojiSet = useMemo(() => new Set(recentEmojis), [recentEmojis])
  const categoryEmojisWithoutRecent = useMemo(
    () => (showRecentInSmileys ? filteredEmojis.filter((emoji: string) => !recentEmojiSet.has(emoji)) : filteredEmojis),
    [showRecentInSmileys, filteredEmojis, recentEmojiSet]
  )

  const getEmojiTooltipLabel = useCallback((emoji: string) => {
    return getEmojiDisplayName(emoji)
  }, [])

  useEffect(() => {
    if (!showEmojiPicker) {
      setEmojiTabTooltip(null)
      setEmojiInlineTooltip(null)
    }
  }, [showEmojiPicker])

  const showEmojiTooltip = useCallback((target: HTMLElement, text: string) => {
    const rect = target.getBoundingClientRect()
    setEmojiTabTooltip({ x: rect.left + rect.width / 2, y: rect.top, text })
  }, [])

  const showEmojiInlineTooltip = useCallback((key: string, text: string) => {
    setEmojiInlineTooltip({ key, text })
  }, [])

  const hideEmojiInlineTooltip = useCallback((key: string) => {
    setEmojiInlineTooltip((prev) => (prev?.key === key ? null : prev))
  }, [])

  // URL validation
  const isValidUrl = (url: string): boolean => {
    if (!url.trim()) return false
    const urlPattern = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/i
    const localhostPattern = /^(https?:\/\/)?(localhost|(\d{1,3}\.){3}\d{1,3})(:\d+)?(\/.*)?$/i
    return urlPattern.test(url) || localhostPattern.test(url)
  }

  // === TOOLBAR VISIBILITY CONTROLLER (state machine) ===
  const setGlobalToolbarOpen = useCallback((open: boolean) => {
    try {
      const root = document.documentElement
      const toolbarHoverSuppressUntil = Number.MAX_SAFE_INTEGER

      if (open) {
        root.dataset.csToolbarOpen = 'true'
        root.dataset.csToolbarHoverSuppressed = 'true'
        ;(window as any).__csSuppressWidgetHoverUntil = toolbarHoverSuppressUntil
        delete root.dataset.csWidgetHoverLock
        delete root.dataset.csWidgetHoverOwner
        window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
          detail: { locked: false, owner: null },
        }))
      } else {
        delete root.dataset.csToolbarOpen
        const toolbarOwnedSuppression = root.dataset.csToolbarHoverSuppressed === 'true'
        delete root.dataset.csToolbarHoverSuppressed
        if (toolbarOwnedSuppression && Number((window as any).__csSuppressWidgetHoverUntil ?? 0) === toolbarHoverSuppressUntil) {
          ;(window as any).__csSuppressWidgetHoverUntil = 0
        }
      }

      const lastX = (window as unknown as { _lastMouseX?: number })._lastMouseX
      const lastY = (window as unknown as { _lastMouseY?: number })._lastMouseY
      if (typeof lastX === 'number' && typeof lastY === 'number') {
        document.dispatchEvent(new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          clientX: lastX,
          clientY: lastY,
        }))
      }

      window.dispatchEvent(new CustomEvent('cs-toolbar-open-change', { detail: { open } }))
    } catch {
      // ignore
    }
  }, [])

  const isWidgetSelectionSuppressed = useCallback(() => {
    if (typeof window === 'undefined') return false
    const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
    const suppressToolbarAfterDragUntil = Number((window as any).__csSuppressToolbarAfterFileManagerDragUntil ?? 0)
    if (suppressToolbarAfterDragUntil > Date.now()) return true
    const isFileManagerHovered = document.documentElement?.dataset?.csFileManagerHovered === 'true'
    return suppressUntil > Date.now() && isFileManagerHovered
  }, [])

  const setPhase = useCallback((phase: ToolbarPhase) => {
    const nextPhase = ((phase === 'opening' || phase === 'visible') && isWidgetSelectionSuppressed())
      ? 'hidden'
      : phase

    toolbarPhaseRef.current = nextPhase
    setToolbarPhase(nextPhase)
    setGlobalToolbarOpen(nextPhase !== 'hidden')

  }, [setGlobalToolbarOpen, isWidgetSelectionSuppressed])

  const cancelStableChecks = useCallback(() => {
    stableTokenRef.current += 1
    if (stableTimeoutRef.current) {
      clearTimeout(stableTimeoutRef.current)
      stableTimeoutRef.current = null
    }
    if (mouseUpFlushRafRef.current != null) {
      cancelAnimationFrame(mouseUpFlushRafRef.current)
      mouseUpFlushRafRef.current = null
    }
    if (stableRaf1Ref.current != null) {
      cancelAnimationFrame(stableRaf1Ref.current)
      stableRaf1Ref.current = null
    }
    if (stableRaf2Ref.current != null) {
      cancelAnimationFrame(stableRaf2Ref.current)
      stableRaf2Ref.current = null
    }
  }, [])

  const clearTransition = useCallback(() => {
    if (transitionTimeoutRef.current) {
      clearTimeout(transitionTimeoutRef.current)
      transitionTimeoutRef.current = null
    }
  }, [])

  const startOpen = useCallback((next: { from: number; to: number; pos: { x: number; y: number } }) => {
    // While the inline single-word AI box is open, keep the toolbar closed.
    if (showAiInlineRef.current) return

    if (isWidgetSelectionSuppressed()) {
      setPhase('hidden')
      return
    }

    const formelboxCloseUntil = Number(document.documentElement?.dataset?.formelboxCloseUntil ?? 0)
    if (Date.now() < formelboxCloseUntil) {
      forcedCloseUntilRef.current = Math.max(forcedCloseUntilRef.current, formelboxCloseUntil)
      return
    }

    cancelStableChecks()
    clearTransition()
    pendingSwitchRef.current = null

    activeSelectionRef.current = { from: next.from, to: next.to }
    setToolbarPosition(next.pos)
    setPhase('opening')

    transitionTimeoutRef.current = setTimeout(() => {
      setPhase('visible')
    }, TOOLBAR_ANIM_MS)
  }, [cancelStableChecks, clearTransition, setPhase, isWidgetSelectionSuppressed])

  const startClose = useCallback((opts?: { keepDropdowns?: boolean }) => {
    const phase = toolbarPhaseRef.current
    if (phase === 'hidden' || phase === 'closing') return

    cancelStableChecks()
    clearTransition()

    setPhase('closing')
    transitionTimeoutRef.current = setTimeout(() => {
      const pending = pendingSwitchRef.current
      pendingSwitchRef.current = null

      if (pending) {
        // If selection is empty at close completion, do NOT reopen.
        if (editor?.state.selection.empty) {
          activeSelectionRef.current = null
          setPhase('hidden')
          return
        }
        activeSelectionRef.current = { from: pending.from, to: pending.to }
        setToolbarPosition(pending.pos)
        setPhase('opening')

        transitionTimeoutRef.current = setTimeout(() => {
          setPhase('visible')
        }, TOOLBAR_ANIM_MS)
        return
      }

      activeSelectionRef.current = null
      setPhase('hidden')
    }, TOOLBAR_ANIM_MS)

    if (!opts?.keepDropdowns) {
      closeAllDropdowns()
    }
  }, [cancelStableChecks, clearTransition, closeAllDropdowns, setPhase])

  useEffect(() => {
    showAiInlineRef.current = showAiInlineAny
  }, [showAiInlineAny])

  useEffect(() => {
    startCloseRef.current = startClose
  }, [startClose])

  useEffect(() => {
    startOpenRef.current = startOpen
  }, [startOpen])

  // Escape: close toolbar + clear text selection (collapse to cursor).
  useEffect(() => {
    if (typeof window === 'undefined') return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return

      // Inline single-word AI box has its own Escape behavior.
      if (showAiInlineRef.current) return

      const phase = toolbarPhaseRef.current
      const hasSelection = Boolean(editor && !editor.state.selection.empty)
      const shouldHandle = phase !== 'hidden' || hasSelection
      if (!shouldHandle) return

      e.preventDefault()
      e.stopPropagation()

      // Don't allow selectionUpdate to instantly reopen.
      forcedCloseUntilRef.current = Date.now() + 300

      // Close dropdowns first.
      closeAllDropdowns()

      // Collapse selection to a cursor.
      if (editor && !editor.state.selection.empty) {
        const to = editor.state.selection.to
        try {
          editor.chain().focus().setTextSelection({ from: to, to }).run()
        } catch {
          // ignore
        }
      }

      // Close toolbar with the standard animation.
      startCloseRef.current?.()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [editor, closeAllDropdowns])

  const startSwitch = useCallback((next: { from: number; to: number; pos: { x: number; y: number } }) => {
    // If we're hidden, it's just an open.
    if (toolbarPhaseRef.current === 'hidden') {
      startOpen(next)
      return
    }

    // If we're already closing, DO NOT cancel transitions.
    // Just update the pending switch target so the existing close->open completes.
    if (toolbarPhaseRef.current === 'closing') {
      pendingSwitchRef.current = next
      return
    }

    // Fade-out old position, then fade-in at the new position.
    // We already guard against formatting-driven selection remaps elsewhere via
    // formattingInProgressRef, so this animation should reflect true repositioning.

    pendingSwitchRef.current = next
    startClose()
  }, [startClose, startOpen])

  const scheduleStableOpen = useCallback((next: { from: number; to: number; pos: { x: number; y: number } }) => {
    // Coalesce rapid selection changes (double->triple) into the final selection.
    const token = stableTokenRef.current + 1
    stableTokenRef.current = token

    if (stableRaf1Ref.current != null) cancelAnimationFrame(stableRaf1Ref.current)
    if (stableRaf2Ref.current != null) cancelAnimationFrame(stableRaf2Ref.current)

    stableRaf1Ref.current = requestAnimationFrame(() => {
      stableRaf2Ref.current = requestAnimationFrame(() => {
        if (stableTokenRef.current !== token) return
        if (isMouseDownRef.current) return
        if (showAiInlineRef.current) return
        const formelboxCloseUntil = Number(document.documentElement?.dataset?.formelboxCloseUntil ?? 0)
        if (Date.now() < formelboxCloseUntil) {
          forcedCloseUntilRef.current = Math.max(forcedCloseUntilRef.current, formelboxCloseUntil)
          return
        }
        // Don't switch/blink the toolbar while formatting is in progress
        if (formattingInProgressRef.current) {

          return
        }

        const s = editor?.state.selection
        if (!s || s.empty) return

        // The selection range can still be adjusted by ProseMirror/plugins across frames,
        // especially for double-click. Prefer the latest computed snapshot.
        const latest = latestSelectionRef.current
        const openTarget = latest ?? next

        // Only delay the FIRST open to avoid showing a toolbar on click 2
        // when the user is actually heading into a triple click.
        const phase = toolbarPhaseRef.current

        // Check if this is a double/triple click - we need special handling
        const now = Date.now()
        const timeSinceMouseDown = now - lastMouseDownAtRef.current
        const recentClick = timeSinceMouseDown < 650
        const clickDetail = recentClick ? lastMouseDownDetailRef.current : 0

        // Toolbar is already hidden on mousedown, so we just need the gate logic
        if (phase === 'hidden') {
          // Gate after double click: wait for potential 3rd click (triple-click).
          // Gate after triple click: wait briefly for potential another triple-click elsewhere.
          // The delay should be measured from the mousedown, not from when this RAF fires.
          // This ensures consistent timing even when RAFs are delayed by slow JS.
          const MIN_GATE_MS = 10 // Minimum delay to let ProseMirror update selection
          const SINGLE_CLICK_GATE_MS = 50 // Short gate for single-click to let selection settle
          const DOUBLE_CLICK_GATE_MS = 300
          const TRIPLE_CLICK_GATE_MS = 150 // Shorter gate for triple-click

          // Determine gate time based on click type
          const gateMs = clickDetail === 2 ? DOUBLE_CLICK_GATE_MS
                       : clickDetail === 3 ? TRIPLE_CLICK_GATE_MS
                       : SINGLE_CLICK_GATE_MS

          // Calculate remaining time relative to the original mousedown
          // Always use at least MIN_GATE_MS to let ProseMirror update selection
          const remaining = Math.max(MIN_GATE_MS, gateMs - timeSinceMouseDown)

          if (stableTimeoutRef.current) clearTimeout(stableTimeoutRef.current)
          stableTimeoutRef.current = setTimeout(() => {
            stableTimeoutRef.current = null
            if (stableTokenRef.current !== token) {
              return
            }
            if (isMouseDownRef.current) return
            if (showAiInlineRef.current) return
            const formelboxCloseUntilNow = Number(document.documentElement?.dataset?.formelboxCloseUntil ?? 0)
            if (Date.now() < formelboxCloseUntilNow) {
              forcedCloseUntilRef.current = Math.max(forcedCloseUntilRef.current, formelboxCloseUntilNow)
              return
            }

            // Re-check selection - it may have collapsed (e.g. user clicked to deselect)
            const s2 = editor?.state.selection
            if (!s2 || s2.empty) {
              return
            }

            // For double/triple click, restore selection if it collapsed
            if ((clickDetail === 2 || clickDetail === 3) && s2.empty) {
              const latestNow = latestSelectionRef.current
              const openTargetNow = latestNow ?? openTarget
              if (editor && openTargetNow) {
                try {
                  editor.commands.setTextSelection({ from: openTargetNow.from, to: openTargetNow.to })
                } catch {
                  // ignore
                }
              }
            }

            const s3 = editor?.state.selection
            if (!s3 || s3.empty) return
            if (toolbarPhaseRef.current !== 'hidden') return

            // Use latest selection position for accurate toolbar placement
            const latestNow = latestSelectionRef.current
            const openTargetNow = latestNow ?? openTarget
            startOpen(openTargetNow)
          }, remaining)
          return
        }

        startSwitch(openTarget)
      })
    })
  }, [editor, startOpen, startSwitch])

  const scheduleStableClose = useCallback(() => {
    // If we're hidden, there's nothing to close.
    // Important: don't bump the stable token here, otherwise transient "empty" selectionUpdate events
    // can cancel a pending open (e.g. during double-click word selection).
    if (toolbarPhaseRef.current === 'hidden') return

    const token = stableTokenRef.current + 1
    stableTokenRef.current = token

    if (stableRaf1Ref.current != null) cancelAnimationFrame(stableRaf1Ref.current)
    if (stableRaf2Ref.current != null) cancelAnimationFrame(stableRaf2Ref.current)

    stableRaf1Ref.current = requestAnimationFrame(() => {
      stableRaf2Ref.current = requestAnimationFrame(() => {
        if (stableTokenRef.current !== token) return
        if (isMouseDownRef.current) return
        if (isToolbarPointerDownRef.current) return
        if (formattingInProgressRef.current) return
        if (Date.now() - lastToolbarUiInteractionAtRef.current < TOOLBAR_EMPTY_SELECTION_GRACE_MS) return
        if (Date.now() - lastContextMenuAtRef.current < CONTEXTMENU_SELECTION_GRACE_MS) return
        if (!editor?.state.selection.empty) return
        startClose()
      })
    })
  }, [editor, startClose])

  // Click outside handler for dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const now = Date.now()
      const inContextMenuGrace = now - lastContextMenuAtRef.current < CONTEXTMENU_SELECTION_GRACE_MS

      if (e.button === 0 && suppressNextContextMenuDismissMouseDownRef.current) {
        suppressNextContextMenuDismissMouseDownRef.current = false
        if (!inContextMenuGrace) {
          contextMenuHadSelectionRef.current = false
        }
        return
      }

      const target = e.target as HTMLElement

      // Drag handles live outside .ProseMirror (in the editor wrapper via portal).
      // Treating them as "click outside" triggers focus() → scrollToSelection which
      // causes a ~800 px viewport jump.  Bail out early.
      if (target.closest('[data-drag-handle]')) return

      const isFormelboxEditing = document.documentElement?.dataset?.formelboxEditing === 'true'
      const hasSelection = Boolean(editor && !editor.state.selection.empty)
      const hasSelectionContext = hasSelection || Boolean(lastNonEmptySelectionRef.current) || contextMenuHadSelectionRef.current

      const clickedToolbarUi = Boolean(
        target.closest('[data-toolbar]') ||
          target.closest('[data-dropdown]') ||
          target.closest('[data-emoji-picker]') ||
          target.closest('[data-link-input]') ||
          target.closest('[data-page-title-input]') ||
          // Inline AI (single-word) UI lives outside .ProseMirror but should not trigger forced close.
          target.closest('[data-ai-inline-allow-interaction]') ||
          target.closest('[data-ai-inline-allow-focus]')
      )

      const clickedHinweisRichText = Boolean(
        target.closest('.node-hinweis .hinweis-rich-content, .node-trennstrich .hinweis-rich-content')
      )

      const clickedWidgetInteraction = Boolean(
        target.closest('.codebox-wrapper') ||
          target.closest('.formelbox-wrapper') ||
          target.closest('.copybox-wrapper')
      ) && !clickedHinweisRichText

      if (clickedToolbarUi) return
      if (inContextMenuGrace && hasSelectionContext) return
      if (!inContextMenuGrace) {
        contextMenuHadSelectionRef.current = false
      }

      if (clickedWidgetInteraction) {
        closeAllDropdowns()
        cancelStableChecks()
        clearTransition()
        pendingSwitchRef.current = null
        activeSelectionRef.current = null
        latestSelectionRef.current = null
        forcedCloseUntilRef.current = Date.now() + 450
        setPhase('hidden')
        return
      }

      if (isFormelboxEditing) {
        closeAllDropdowns()
        cancelStableChecks()
        clearTransition()
        pendingSwitchRef.current = null
        activeSelectionRef.current = null
        latestSelectionRef.current = null
        forcedCloseUntilRef.current = Date.now() + 300
        setPhase('hidden')
        return
      }

      // Check if click is inside the editor content area (not just wrapper)
      const clickedEditorContent = Boolean(target.closest('.ProseMirror'))

      // Close dropdowns + toolbar on any click-away.
      // Selection updates will reopen/switch after the click finishes (for editor clicks).
      closeAllDropdowns()

      // For clicks outside editor content (margin, page background), force close immediately
      if (!clickedEditorContent) {
        // Prevent browser from stealing focus from editor (so Ctrl+A still works)
        e.preventDefault()

        cancelStableChecks()
        clearTransition()
        pendingSwitchRef.current = null
        activeSelectionRef.current = null
        latestSelectionRef.current = null
        // Block selectionUpdate from reopening for a short window
        forcedCloseUntilRef.current = Date.now() + 300

        // Clear any widget selection and keep editor focused for Ctrl+A to work
        try {
          if (editor) {
            const sel = editor.state.selection
            const pos = sel?.to ?? sel?.from ?? 0
            // Focus + setTextSelection ensures editor stays focused and widget deselects
            editor.chain().focus().setTextSelection(pos).run()
          }
        } catch {
          // ignore
        }
        // Force immediate close without animation
        setPhase('hidden')
        return
      }

      // For clicks inside editor content, let TipTap handle the selection naturally.
      // Don't set forcedCloseUntilRef or collapse selection manually - this breaks double/triple-click.
      // The selectionUpdate handler will close the toolbar when selection becomes empty,
      // and will open it when a new selection is made (double-click, triple-click, drag).
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [closeAllDropdowns, cancelStableChecks, clearTransition, setPhase, editor])

  // Capture-phase handler to robustly clear selection on click-away
  useEffect(() => {
    const handleCaptureMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      const target = e.target as HTMLElement | null
      if (!target) return

      // Drag handles live outside .ProseMirror — ignore to avoid scrollToSelection jump
      if (target.closest('[data-drag-handle]')) return

      const inContextMenuGrace = Date.now() - lastContextMenuAtRef.current < CONTEXTMENU_SELECTION_GRACE_MS
      if (inContextMenuGrace && contextMenuHadSelectionRef.current) return
      if (!inContextMenuGrace) {
        contextMenuHadSelectionRef.current = false
      }

      const clickedToolbarUi = Boolean(
        target.closest('[data-toolbar]') ||
          target.closest('[data-dropdown]') ||
          target.closest('[data-emoji-picker]') ||
          target.closest('[data-link-input]') ||
          target.closest('[data-page-title-input]') ||
          target.closest('[data-ai-inline-allow-interaction]') ||
          target.closest('[data-ai-inline-allow-focus]')
      )

      const clickedHinweisRichText = Boolean(
        target.closest('.node-hinweis .hinweis-rich-content, .node-trennstrich .hinweis-rich-content')
      )

      const clickedWidgetInteraction = Boolean(
        target.closest('.codebox-wrapper') ||
          target.closest('.formelbox-wrapper') ||
          target.closest('.copybox-wrapper')
      ) && !clickedHinweisRichText

      if (clickedToolbarUi) return

      if (clickedWidgetInteraction) {
        forcedCloseUntilRef.current = Date.now() + 450

        closeAllDropdowns()
        cancelStableChecks()
        clearTransition()
        pendingSwitchRef.current = null
        activeSelectionRef.current = null
        latestSelectionRef.current = null

        setPhase('hidden')
        return
      }

      const clickedEditorContent = Boolean(target.closest('.ProseMirror'))
      if (clickedEditorContent) return

      const sel = editor?.state.selection
      if (!sel || sel.empty) return

      forcedCloseUntilRef.current = Date.now() + 300

      closeAllDropdowns()
      cancelStableChecks()
      clearTransition()
      pendingSwitchRef.current = null
      activeSelectionRef.current = null
      latestSelectionRef.current = null

      try {
        const pos = sel.to ?? sel.from
        const tr = editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos))
        editor.view.dispatch(tr)
        editor.commands.blur()
      } catch {
        // ignore
      }

      setPhase('hidden')
    }

    document.addEventListener('mousedown', handleCaptureMouseDown, true)
    return () => document.removeEventListener('mousedown', handleCaptureMouseDown, true)
  }, [editor, closeAllDropdowns, cancelStableChecks, clearTransition, setPhase])

  // Capture-phase mousedown on toolbar to set grace period BEFORE TipTap's selection update
  useEffect(() => {
    const handleToolbarMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const toolbarEl = target?.closest('[data-toolbar]')
      // Check if click is inside toolbar (data-toolbar attribute)
      if (!toolbarEl) return

      // Set grace period timestamp in capture phase, before TipTap sees the event
      lastToolbarUiInteractionAtRef.current = Date.now()
    }

    // Use capture phase on document to fire BEFORE any other handlers
    document.addEventListener('mousedown', handleToolbarMouseDown, true)
    return () => document.removeEventListener('mousedown', handleToolbarMouseDown, true)
  }, [])

  useEffect(() => { toolbarPositionRef.current = toolbarPosition }, [toolbarPosition])
  useEffect(() => { toolbarPhaseRef.current = toolbarPhase }, [toolbarPhase])

  // Ensure global toolbar-open flag is correct on mount/unmount.
  useEffect(() => {
    setGlobalToolbarOpen(toolbarPhase !== 'hidden')
    return () => {
      setGlobalToolbarOpen(false)
    }
  }, [setGlobalToolbarOpen, toolbarPhase])

  // Track mousedown/mouseup to only show toolbar on mouseup (prevents toolbar moving while selecting)
  useEffect(() => {
    if (!editorWrapper) return

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return

      if (suppressNextContextMenuDismissMouseDownRef.current) {
        suppressNextContextMenuDismissMouseDownRef.current = false
        return
      }

      const targetNode = e.target as Node | null
      if (!targetNode) return

      const targetEl = e.target as HTMLElement | null
      const inToolbarUi = Boolean(
        targetEl?.closest('[data-toolbar]') ||
          targetEl?.closest('[data-dropdown]') ||
          targetEl?.closest('[data-emoji-picker]') ||
          targetEl?.closest('[data-link-input]') ||
          targetEl?.closest('[data-page-title-input]')
      )
      if (inToolbarUi) return

      if (!editorWrapper.contains(targetNode)) return

      const inContextMenuGrace = Date.now() - lastContextMenuAtRef.current < CONTEXTMENU_SELECTION_GRACE_MS
      const hasSelection = Boolean(editor && !editor.state.selection.empty)
      if (inContextMenuGrace && hasSelection) {
        return
      }

      isMouseDownRef.current = true
      lastMouseDownDetailRef.current = (e as MouseEvent & { detail?: number }).detail ?? 0
      lastMouseDownAtRef.current = Date.now()

      // Cancel any scheduled open/close while user is actively clicking.
      cancelStableChecks()

      // Instantly hide toolbar on any mousedown (no fade animation)
      if (toolbarPhaseRef.current !== 'hidden') {
        clearTransition()
        pendingSwitchRef.current = null
        activeSelectionRef.current = null
        setPhase('hidden')
      }

      // Clear stale selection cache on new click - prevents toolbar from opening
      // at old position when rapidly clicking different locations
      latestSelectionRef.current = null

      isDragSelectingRef.current = false
      lastMousePosRef.current = { x: e.clientX, y: e.clientY }
      mouseDownPosRef.current = { x: e.clientX, y: e.clientY }

      // Clear triple-click ref on single-click (new click cycle starts).
      // Keep it for double-click (detail=2) since that's part of the triple-click sequence.
      if (lastMouseDownDetailRef.current === 1) {
        lastTripleClickRef.current = null
      }

      // Track triple-click anchor position so we can place the toolbar closest to the cursor.
      if (lastMouseDownDetailRef.current === 3 && editor) {
        let paragraphPos: number | null = null
        try {
          const hit = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })
          if (hit?.pos != null) {
            const $p = editor.view.state.doc.resolve(hit.pos)
            let d = $p.depth
            while (d > 0 && !['paragraph', 'heading'].includes($p.node(d)?.type?.name)) d -= 1
            if (d > 0) {
              paragraphPos = $p.before(d)
            } else if ($p.depth >= 1 && ['paragraph', 'heading'].includes($p.node(1)?.type?.name)) {
              // Fallback: if we're at depth 0 (doc level), check if there's a paragraph at depth 1
              // This can happen when clicking at the very edge of a paragraph
              paragraphPos = $p.before(1)
            }
          }
        } catch {
          // ignore
        }

        lastTripleClickRef.current = { x: e.clientX, y: e.clientY, at: Date.now(), paragraphPos }
      }
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (isMouseDownRef.current) {
        // Only treat as drag-selection for single-click drags.
        // Multi-click (double/triple) selection should NOT switch to mouse-position mode.
        const startPos = lastMousePosRef.current
        const moved = startPos && (Math.abs(e.clientX - startPos.x) > 8 || Math.abs(e.clientY - startPos.y) > 8)
        if (moved && lastMouseDownDetailRef.current <= 1) {
          isDragSelectingRef.current = true
        }
        // Track current mouse position for toolbar placement
        lastMousePosRef.current = { x: e.clientX, y: e.clientY }
      }
    }

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return

      isMouseDownRef.current = false

      // Don't do anything if formatting is in progress - the toolbar should stay put
      if (formattingInProgressRef.current) {

        return
      }

      // If the mouseup is on the toolbar itself, don't trigger any toolbar repositioning
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-toolbar]')) {

        return
      }

      // Also skip if we're in the toolbar grace period (user just interacted with toolbar)
      const inToolbarGrace = Date.now() - lastToolbarUiInteractionAtRef.current < TOOLBAR_EMPTY_SELECTION_GRACE_MS
      if (inToolbarGrace) {

        return
      }

      // selectionUpdate timing around double/triple click is inconsistent.
      // Flush on the next frame so latestSelectionRef has a chance to populate.
      if (mouseUpFlushRafRef.current != null) cancelAnimationFrame(mouseUpFlushRafRef.current)
      mouseUpFlushRafRef.current = requestAnimationFrame(() => {
        mouseUpFlushRafRef.current = null

        // Re-check in case formattingInProgress changed during the RAF
        if (formattingInProgressRef.current) {

          return
        }

        // If we're in a forced close window (clicked outside editor), don't reopen
        if (Date.now() < forcedCloseUntilRef.current) {
          return
        }

        if (!editor || !editorWrapper) return

        const sel = editor.state.selection

        // Don't show toolbar for node selections on widgets
        if (sel instanceof NodeSelection) {
          const nodeName = sel.node.type.name
          if (nodeName === 'subpage' || nodeName === 'formulaBox' || nodeName === 'formelFeld' || nodeName === 'codeBox' || nodeName === 'copyBox' || nodeName === 'hinweis' || nodeName === 'trennstrich' || nodeName === 'tableOfContents' || nodeName === 'countdown' || nodeName === 'fileManager') {
            latestSelectionRef.current = null
            scheduleStableClose()
            return
          }
        }

        if (sel.empty) {
          // Clear stored positions when selection becomes empty (clicking elsewhere)
          latestSelectionRef.current = null
          // Don't clear lastTripleClickRef during mouse down - selection may be
          // temporarily empty between click 2 and click 3 of a triple-click
          if (!isMouseDownRef.current) {
            lastTripleClickRef.current = null
          }
          scheduleStableClose()
          return
        }

        const triple = lastTripleClickRef.current
        const now = Date.now()
        const hasRecentTriple = triple && now - triple.at < 900

        // If we have a recent triple-click, recompute position using the triple-click coordinates,
        // even if latestSelectionRef already has a position (which may have been computed before
        // the triple-click was registered).
        if (hasRecentTriple) {
          try {
            const { from, to } = sel
            const start = editor.view.coordsAtPos(from)
            const endPos = Math.max(from, to - 1)
            const end = editor.view.coordsAtPos(endPos)
            const wrapperRect = editorWrapper.getBoundingClientRect()

            // Try to get paragraph position - first from stored triple-click, then from current selection
            let paragraphPos = triple?.paragraphPos
            if (paragraphPos == null) {
              // Fallback: find paragraph from current selection (which now contains the full paragraph)
              try {
                const $from = sel.$from
                let d = $from.depth
                while (d > 0 && !['paragraph', 'heading'].includes($from.node(d)?.type?.name)) d -= 1
                if (d > 0) paragraphPos = $from.before(d)
              } catch {
                // ignore
              }
            }

            const paraDom =
              paragraphPos != null ? (editor.view.nodeDOM(paragraphPos) as HTMLElement | null) : null
            const paraRect = paraDom?.getBoundingClientRect?.()

            // Use paragraph height to determine if multi-line, not selection coordinates
            // (selection may include trailing newline which is on the next line)
            const lineHeight = 24 // approximate single line height
            const isMultiLine = paraRect ? paraRect.height > lineHeight * 1.5 : Math.abs(start.top - end.top) > 5

            // Horizontal: at click/cursor X.
            let centerX = triple.x - wrapperRect.left

            // Vertical: use paraRect for accurate positioning, fallback to selection coords
            // For single-line, always position above using paraRect.top (not selection coords which may include newline)
            const paraTop = paraRect?.top ?? Math.min(start.top, end.top)
            const paraBottom = paraRect?.bottom ?? Math.max(start.bottom, end.bottom)
            let posY = paraTop - wrapperRect.top - 5

            // For multi-line, check if click was in lower half and position below if so
            if (isMultiLine) {
              const mid = paraRect ? paraRect.top + paraRect.height / 2 : (paraTop + paraBottom) / 2
              const inLowerHalf = triple.y >= mid
              if (inLowerHalf) {
                posY = paraBottom - wrapperRect.top + 5 + 34
              }
            }

            const next = { from, to, pos: { x: centerX, y: posY } }
            latestSelectionRef.current = next
            // Don't clear lastTripleClickRef here - let it expire naturally (900ms timeout)
            // or be cleared on new mousedown. Clearing here causes issues when updateToolbarPosition
            // is called multiple times during the same triple-click sequence.
            scheduleStableOpen(next)
            return
          } catch {
            // Fall through to normal handling
          }
        }

        const latest = latestSelectionRef.current
        if (latest) {
          scheduleStableOpen(latest)
          return
        }

        // Fallback: compute position from the current selection.
        try {
          const { from, to } = sel
          const start = editor.view.coordsAtPos(from)
          const endPos = Math.max(from, to - 1)
          const end = editor.view.coordsAtPos(endPos)
          const wrapperRect = editorWrapper.getBoundingClientRect()
          let centerX = ((start.left + end.right) / 2) - wrapperRect.left
          let posY = Math.min(start.top, end.top) - wrapperRect.top - 5

          // If the selection covers the full paragraph (common on triple-click),
          // customize the position based on where the triple-click happened.
          try {
            const $from = sel.$from
            const $to = sel.$to

            const findPara = ($p: any) => {
              let d = $p.depth
              while (d > 0 && !['paragraph', 'heading'].includes($p.node(d)?.type?.name)) d -= 1
              return d > 0 ? d : null
            }

            const fromDepth = findPara($from)
            const toDepth = findPara($to)
            if (fromDepth != null && toDepth != null) {
              const fromParaPos = $from.before(fromDepth)
              const toParaPos = $to.before(toDepth)

              if (fromParaPos === toParaPos) {
                const paraDom = editor.view.nodeDOM(fromParaPos) as HTMLElement | null
                const paraRect = paraDom?.getBoundingClientRect?.()

                // Use paragraph height to determine if multi-line, not selection coordinates
                const lineHeight = 24
                const isMultiLine = paraRect ? paraRect.height > lineHeight * 1.5 : Math.abs(start.top - end.top) > 5

                const now = Date.now()
                const triple = lastTripleClickRef.current

                const isMatchingTriple =
                  triple &&
                  now - triple.at < 900 &&
                  (triple.paragraphPos == null || triple.paragraphPos === fromParaPos)

                if (isMatchingTriple) {
                  // Horizontal: at click/cursor X.
                  centerX = triple.x - wrapperRect.left

                  // Vertical:
                  // - single-line paragraphs: always above using paraRect.top
                  // - multi-line: above if click in upper half, else below
                  const paraTop = paraRect?.top ?? Math.min(start.top, end.top)
                  if (!isMultiLine) {
                    posY = paraTop - wrapperRect.top - 5
                  } else if (paraRect && paraRect.height > 0) {
                    const mid = paraRect.top + paraRect.height / 2
                    const inLowerHalf = triple.y >= mid
                    posY = inLowerHalf
                      ? paraRect.bottom - wrapperRect.top + 5 + 34
                      : paraRect.top - wrapperRect.top - 5
                  }
                }
              }
            }
          } catch {
            // ignore
          }

          scheduleStableOpen({ from, to, pos: { x: centerX, y: posY } })
        } catch {
          // ignore
        }
      })
    }

    // Use capture on document so ProseMirror can't stop propagation and break clickDetail tracking.
    document.addEventListener('mousedown', handleMouseDown, true)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp, true)

    return () => {
      document.removeEventListener('mousedown', handleMouseDown, true)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp, true)

      cancelStableChecks()
    }
  }, [editorWrapper, editor, cancelStableChecks, scheduleStableClose, scheduleStableOpen])

  // Track selection and position floating toolbar above selected text
  useEffect(() => {
    if (!editor) return
    if (!editorWrapper) return
    const updateToolbarPosition = () => {
      try {
        // If we're in a forced close window (clicked outside editor), don't reopen
        const now = Date.now()
        const formelboxCloseUntil = Number(document.documentElement?.dataset?.formelboxCloseUntil ?? 0)
        const toolbarForceCloseUntil = Number(document.documentElement?.dataset?.csToolbarForceCloseUntil ?? 0)
        if (now < formelboxCloseUntil) {
          forcedCloseUntilRef.current = Math.max(forcedCloseUntilRef.current, formelboxCloseUntil)
          if (toolbarPhaseRef.current !== 'hidden') startCloseRef.current?.()
          return
        }
        if (now < toolbarForceCloseUntil) {
          forcedCloseUntilRef.current = Math.max(forcedCloseUntilRef.current, toolbarForceCloseUntil)
          lastNonEmptySelectionRef.current = null
          lastSelectionRangeRef.current = null
          latestSelectionRef.current = null
          if (toolbarPhaseRef.current !== 'hidden') startCloseRef.current?.()
          return
        }
        const forcedUntil = forcedCloseUntilRef.current
        if (now < forcedUntil) {
          return
        }

        const sel = editor.state.selection

        if (sel.empty) {
          latestSelectionRef.current = null

          // If user is clicking the toolbar, the selection can temporarily collapse.
          // Keep the toolbar open and keep the last selection snapshot.
          const inToolbarGrace =
            formattingInProgressRef.current ||
            isToolbarPointerDownRef.current ||
            (Date.now() - lastToolbarUiInteractionAtRef.current < TOOLBAR_EMPTY_SELECTION_GRACE_MS) ||
            (Date.now() - lastContextMenuAtRef.current < CONTEXTMENU_SELECTION_GRACE_MS)


          // If selection collapsed during a toolbar interaction, restore it from lastNonEmptySelectionRef.
          // This prevents the toolbar from closing and reopening (blink) on mark toggles.
          // Don't restore if toolbar is already closing - that means user clicked away intentionally.
          const phase = toolbarPhaseRef.current
          if (
            inToolbarGrace &&
            editor &&
            !restoringSelectionRef.current &&
            lastNonEmptySelectionRef.current &&
            (phase === 'visible' || phase === 'opening')
          ) {
            restoringSelectionRef.current = true
            try {
              const last = lastNonEmptySelectionRef.current
              editor.commands.setTextSelection({ from: last.from, to: last.to })
              // Keep toolbar open; the next selectionUpdate will handle positioning.
              return
            } catch {
              // ignore
            } finally {
              // Let ProseMirror apply its transaction before allowing another restore attempt.
              setTimeout(() => {
                restoringSelectionRef.current = false
              }, 0)
            }
          }

          if (!inToolbarGrace) {
            lastSelectionRangeRef.current = null
            if (!isMouseDownRef.current) {
              scheduleStableClose()
            }
          }
          return
        }

        const { from, to } = sel

        // Don't show toolbar for node selections on widgets or atoms
        // NodeSelection means the entire node is selected as a unit
        if (sel instanceof NodeSelection) {
          const nodeName = sel.node.type.name
          if (nodeName === 'subpage' || nodeName === 'formulaBox' || nodeName === 'formelFeld' || nodeName === 'codeBox' || nodeName === 'copyBox' || nodeName === 'hinweis' || nodeName === 'trennstrich' || nodeName === 'tableOfContents' || nodeName === 'countdown' || nodeName === 'fileManager') {
            if (toolbarPhaseRef.current !== 'hidden') startCloseRef.current?.()
            return
          }
        }

        const inToolbarGrace =
          formattingInProgressRef.current ||
          isToolbarPointerDownRef.current ||
          (Date.now() - lastToolbarUiInteractionAtRef.current < TOOLBAR_EMPTY_SELECTION_GRACE_MS) ||
          (Date.now() - lastContextMenuAtRef.current < CONTEXTMENU_SELECTION_GRACE_MS)

        const setPos = (pos: { x: number; y: number }) => {
          setToolbarPosition(pos)
        }

        // Calculate position relative to wrapper (lag-free pattern)
        const start = editor.view.coordsAtPos(from)
        const endPos = Math.max(from, to - 1)
        const end = editor.view.coordsAtPos(endPos)
        const wrapperRect = editorWrapper.getBoundingClientRect()

        let newPosition: { x: number; y: number }
        if (isDragSelectingRef.current && lastMousePosRef.current && lastMouseDownDetailRef.current <= 1) {
          const mouseX = lastMousePosRef.current.x - wrapperRect.left
          const isMultiLine = Math.abs(start.top - end.top) > 5
          const mouseDown = mouseDownPosRef.current
          const isDraggingUp = Boolean(mouseDown && lastMousePosRef.current && lastMousePosRef.current.y < mouseDown.y)
          const posY = isMultiLine
            ? (isDraggingUp
                ? Math.min(start.top, end.top) - wrapperRect.top - 5
                : Math.max(start.bottom, end.bottom) - wrapperRect.top + 5 + 34)
            : Math.min(start.top, end.top) - wrapperRect.top - 5
          newPosition = { x: mouseX, y: posY }
        } else {
          let centerX = ((start.left + end.right) / 2) - wrapperRect.left
          let posY = Math.min(start.top, end.top) - wrapperRect.top - 5

          // If the selection covers the full paragraph (common on triple-click),
          // customize the position based on where the triple-click happened.
          const triple = lastTripleClickRef.current
          const now = Date.now()
          const hasRecentTriple = triple && now - triple.at < 900

          // If we have a previously computed position from a triple-click that's still valid
          // (same selection range), use it even after the 900ms window
          const hasStoredTriplePos = triple && triple.computedPosY !== undefined

          if (hasRecentTriple) {
            // Use the paragraph from triple-click if available, otherwise try to find it from selection
            let paraPos: number | null = triple.paragraphPos

            if (paraPos == null) {
              try {
                const $from = sel.$from
                const findPara = ($p: any) => {
                  let d = $p.depth
                  while (d > 0 && !['paragraph', 'heading'].includes($p.node(d)?.type?.name)) d -= 1
                  return d > 0 ? d : null
                }
                const fromDepth = findPara($from)
                if (fromDepth != null) {
                  paraPos = $from.before(fromDepth)
                }
              } catch {
                // ignore
              }
            }

            if (paraPos != null) {
              const paraDom = editor.view.nodeDOM(paraPos) as HTMLElement | null
              const paraRect = paraDom?.getBoundingClientRect?.()

              if (paraRect) {
                // Use paragraph height to determine if multi-line, not selection coordinates
                const lineHeight = 24
                const isMultiLine = paraRect.height > lineHeight * 1.5

                // Horizontal: at click/cursor X.
                centerX = triple.x - wrapperRect.left

                // Vertical:
                // - single-line paragraphs: always above
                // - multi-line: above if click in upper half, else below
                if (!isMultiLine) {
                  posY = paraRect.top - wrapperRect.top - 5
                } else {
                  const mid = paraRect.top + paraRect.height / 2
                  const inLowerHalf = triple.y >= mid
                  posY = inLowerHalf
                    ? paraRect.bottom - wrapperRect.top + 5 + 34
                    : paraRect.top - wrapperRect.top - 5
                }

                // Store the computed position for later use
                triple.computedPosY = posY
              }
            }
          } else if (hasStoredTriplePos) {
            // Use the previously computed position from triple-click
            posY = triple.computedPosY!
            centerX = triple.x - wrapperRect.left
          }

          newPosition = { x: centerX, y: posY }
        }

        const next = { from, to, pos: newPosition }
        latestSelectionRef.current = next

        // Keep selection refs updated for other UI flows (e.g. link selection restoration)
        lastSelectionRangeRef.current = { from, to }
        lastNonEmptySelectionRef.current = { from, to }

        // If mouse is down, defer open/switch until mouseup flush.
        if (isMouseDownRef.current) {
          return
        }

        // If we're already open and selection changed, switch (close -> open).
        const active = activeSelectionRef.current
        const selectionChanged = !active || active.from !== from || active.to !== to

        // Skip position updates while a formatting operation (bold/unbold) is in progress.
        // The text metrics change but we want the toolbar to stay perfectly still.
        if (formattingInProgressRef.current && toolbarPhaseRef.current !== 'hidden') {
          activeSelectionRef.current = { from, to }
          return
        }

        // While the inline single-word AI box is open, keep the toolbar closed.
        // Otherwise selectionUpdate would immediately reopen the toolbar under the box.
        if (showAiInlineRef.current) {
          if (toolbarPhaseRef.current !== 'hidden') startCloseRef.current?.()
          return
        }

        if (toolbarPhaseRef.current === 'hidden') {
          scheduleStableOpen(next)
        } else if (selectionChanged) {
          // While interacting with the toolbar UI, ProseMirror can map/adjust the selection range.
          // We still want the toolbar to stay visible (no close/open animation).
          if (inToolbarGrace) {
            activeSelectionRef.current = { from, to }
            // IMPORTANT: do NOT reposition while the user is clicking/dragging on the toolbar.
            // This is the behavioral difference vs Ctrl+B and is what causes the visible "jump".
          } else {
            startSwitch(next)
          }
        } else {
          // Same selection but different position (e.g. triple-click after double-click)
          // Check if we have a recent triple-click and update position anyway
          const triple = lastTripleClickRef.current
          if (triple && triple.computedPosY !== undefined) {
            setToolbarPosition(newPosition)
          }
        }
        // Same selection: do NOT update position.
        // This prevents tiny shifts when toggling bold/italic (text metrics change but selection range doesn't)
      } catch {
        // ignore
      }
    }

    editor.on('selectionUpdate', updateToolbarPosition)
    editor.on('update', updateToolbarPosition)

    return () => {
      editor.off('selectionUpdate', updateToolbarPosition)
      editor.off('update', updateToolbarPosition)
      cancelStableChecks()
      clearTransition()
    }
  }, [editor, editorWrapper, cancelStableChecks, clearTransition, scheduleStableClose, scheduleStableOpen, startSwitch])

  // Keep selection highlight rects in sync while link input is open
  useEffect(() => {
    if (!editor) return
    if (!showLinkInput) return
    if (!linkSelection) return

    // Update selection highlight rects (LinkInput position comes from toolbarPosition in JSX)
    recomputeLinkUiFromSelection(linkSelection)
  }, [editor, linkSelection, recomputeLinkUiFromSelection, showLinkInput])

  // === FORMAT BUTTON CALLBACKS (memoized to prevent re-creation) ===
  const handleBoldClick = useCallback(() => {
    if (!editor) return

    // Capture selection state before formatting
    const hadSelection = !editor.state.selection.empty

    formattingInProgressRef.current = true

    // Some browsers/containers can adjust horizontal scroll when the editor blurs/refocuses.
    // Ctrl+B doesn't involve any pointer/focus juggling, so we defensively restore scrollLeft.
    const wrapperEl = editorWrapper ?? editor.view?.dom?.parentElement ?? null
    const rootEl = document.documentElement
    const bodyEl = document.body

    const before = {
      wrapperLeft: wrapperEl ? wrapperEl.scrollLeft : null,
      rootLeft: rootEl ? rootEl.scrollLeft : 0,
      bodyLeft: bodyEl ? bodyEl.scrollLeft : 0,
    }

    // Key difference vs Ctrl+B: a click can trigger focus() which may scroll a container horizontally.
    // Prevent any scroll-jump while still ensuring the editor is focused.
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(editor.view.dom as any).focus?.({ preventScroll: true })
    } catch {
      // ignore
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(editor.commands as any).focus?.(undefined, { scrollIntoView: false })
    } catch {
      // ignore
    }

    editor.chain().toggleBold().run()

    // Clear stored marks so new text after selection is unformatted
    if (hadSelection) requestAnimationFrame(() => clearStoredMarks(['bold']))

    const restoreScrollLeft = () => {
      if (before.wrapperLeft != null && wrapperEl && wrapperEl.scrollLeft !== before.wrapperLeft) {
        wrapperEl.scrollLeft = before.wrapperLeft
      }
      if (rootEl && rootEl.scrollLeft !== before.rootLeft) rootEl.scrollLeft = before.rootLeft
      if (bodyEl && bodyEl.scrollLeft !== before.bodyLeft) bodyEl.scrollLeft = before.bodyLeft
    }

    // Restore immediately + after layout settles.
    requestAnimationFrame(() => {
      restoreScrollLeft()
      setTimeout(restoreScrollLeft, 50)
    })

    // Keep protection active briefly to block late selectionUpdate/update events.
    setTimeout(() => {
      formattingInProgressRef.current = false
    }, 150)
  }, [editor, editorWrapper, clearStoredMarks])

  const handleDropdownClose = useCallback(() => {
    setShowTextFormatDropdown(false)
    setShowMoreHeadingsDropdown(false)
  }, [])

  const showToolbarIconTooltip = useCallback((target: HTMLElement, text: string, opts?: { dropdownHeight?: number }) => {
    const rect = target.getBoundingClientRect()
    const toolbarRect = toolbarRef.current?.getBoundingClientRect() ?? rect
    const isDropdownTrigger = !!target.closest('.toolbar-dropdown-trigger')
    const placement: 'above' | 'below' = (() => {
      if (!isDropdownTrigger) return 'above'
      const dropdownHeight = opts?.dropdownHeight ?? 280
      const spaceBelow = window.innerHeight - toolbarRect.bottom
      const openUpward = spaceBelow < dropdownHeight + 10
      return openUpward ? 'below' : 'above'
    })()
    setToolbarIconTooltip({
      show: true,
      x: rect.left + rect.width / 2,
      y: placement === 'below' ? toolbarRect.bottom + 3 : toolbarRect.top - 3,
      text,
      placement,
    })
  }, [])

  const hideToolbarIconTooltip = useCallback(() => {
    setToolbarIconTooltip({ show: false })
  }, [])

  const toolbarTree = (
    <>
      {(() => {
        const viewportPadding = 8
        let clampedToolbarLeft = toolbarPosition ? toolbarPosition.x : 0

        if (toolbarPosition && toolbarWidth > 0 && editorWrapper && typeof window !== 'undefined') {
          const wrapperRect = editorWrapper.getBoundingClientRect()
          const rawLeft = toolbarPosition.x - toolbarWidth / 2
          const minLeft = viewportPadding - wrapperRect.left
          const maxLeft = window.innerWidth - viewportPadding - wrapperRect.left - toolbarWidth
          const safeMaxLeft = Math.max(minLeft, maxLeft)
          clampedToolbarLeft = Math.min(Math.max(rawLeft, minLeft), safeMaxLeft)
        }

        return (
      <>
      {/* Main Toolbar */}
      <div
        ref={toolbarRef}
        className="toolbar-box"
        data-toolbar
        data-toolbar-visible={(isPageReady && (toolbarPhase === 'opening' || toolbarPhase === 'visible') && !showLinkInput) ? 'true' : undefined}
        onMouseEnter={() => {
          if (showTextFormatDropdown) {
            keepHoverDropdownOpen('textFormat')
          }
        }}
        onMouseMove={() => {
          if (showTextFormatDropdown) {
            keepHoverDropdownOpen('textFormat')
          }
        }}
        onMouseDownCapture={(e) => {
          // Keep editor focused + selection visible while interacting with toolbar,
          // including clicking on "dead" space.
          // (This is the standard ProseMirror/TipTap toolbar pattern.)
          const target = e.target as HTMLElement | null
          const allowFocusChange = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'))
          if (!allowFocusChange) e.preventDefault()
          markToolbarUiInteraction()
        }}
        onMouseLeave={() => {
          hideToolbarIconTooltip()
          if (showTextFormatDropdown) {
            scheduleHoverClose('textFormat')
          }
          if (glassRafRef.current) {
            cancelAnimationFrame(glassRafRef.current)
            glassRafRef.current = null
          }
          resetToolbarGlassVars()
        }}
        style={{
          position: 'absolute',
          top: toolbarPosition ? toolbarPosition.y : 0,
          left:
            toolbarPosition && toolbarWidth > 0
              ? clampedToolbarLeft
              : (toolbarPosition ? toolbarPosition.x : '50%'),
          transform:
            toolbarPosition && toolbarWidth > 0
              ? 'translateY(-100%)'
              : 'translate(-50%, -100%)',
          willChange: 'auto',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1px solid rgba(0, 0, 0, 0.12)',
          borderRadius: 6,
          overflow: 'hidden',
          padding: '0px 10px',
          height: 34,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
          whiteSpace: 'nowrap',
          zIndex: 9999,
          pointerEvents: (isPageReady && toolbarPhase === 'visible' && !showLinkInput) ? 'auto' : 'none',
          opacity: (isPageReady && (toolbarPhase === 'opening' || toolbarPhase === 'visible') && !showLinkInput) ? 1 : 0,
          // Only animate when opening, not when closing (instant hide on mousedown)
          transition: toolbarPhase === 'opening' ? `opacity ${TOOLBAR_ANIM_MS}ms ease` : 'none',
        }}
      >
        {hasWritingProvider() && <>
{/* AI Text Improvement Button */}
        <button aria-label="Improve with AI"
          onMouseDown={(e) => {
            // Keep selection visible until we capture + act on it.
            e.preventDefault()
          }}
          onClick={() => {
            if (!editor) return

            // Capture the selection snapshot before ProseMirror potentially collapses it.
            const snapshot = getSelectionTextSnapshot()
            const ctx = getSelectionContextSnapshot()
            const sel = lastNonEmptySelectionRef.current ?? {
              from: editor.state.selection.from,
              to: editor.state.selection.to,
            }
            aiSelectionRef.current = sel
            setAiContextBefore(ctx.before)
            setAiContextAfter(ctx.after)

            const single = extractSingleWordSelection(snapshot)
            if (single) {
              setAiInlineWord(single)
              setAiInlineAnchor(computeInlineAnchorForSelection())
              setShowAiInline(true)
              setShowAiInlineMulti(false)
              setAiInlineText('')
              // UX: inline box replaces the toolbar (never show both at once).
              startClose()
              return
            }

            const multi = extractMultiWordSelection(snapshot)
            if (multi) {
              setAiInlineText(multi)
              setAiInlineAnchor(computeInlineAnchorForSelection())
              setShowAiInlineMulti(true)
              setShowAiInline(false)
              setAiInlineWord('')
              // UX: inline box replaces the toolbar (never show both at once).
              startClose()
              return
            }
          }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Improve with AI')
            e.currentTarget.style.background = 'rgba(44,47,46,0.09)'
            e.currentTarget.style.borderColor = '#b7b7b7'
            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.12)'
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Improve with AI')}
          onMouseLeave={(e) => {
            hideToolbarIconTooltip()
            e.currentTarget.style.background = 'rgba(44,47,46,0.06)'
            e.currentTarget.style.borderColor = 'rgba(44,47,46,0.18)'
            e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.12)'
          }}
          className="toolbar-icon-button"
          style={{
            height: 24,
            padding: '0 8px',
            border: '1px solid rgba(44,47,46,0.18)',
            background: 'rgba(44,47,46,0.06)',
            borderRadius: 999,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
            transform: 'translateY(0px)',
            transition: 'background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
            color: '#2C2F2E',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M9.5 2l1.5 3.5L14.5 7l-3.5 1.5L9.5 12 8 8.5 4.5 7l3.5-1.5L9.5 2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M17 12l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M6 16l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5L4 18l1.5-.5.5-1.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Separator */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        </>}
{/* Text Format Button */}
        <div
          className={`toolbar-dropdown-trigger ${showTextFormatDropdown ? 'open' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: 0, padding: '0 2px', borderRadius: 6 }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Text style')
            openHoverDropdown('textFormat')
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Text style')}
          onMouseLeave={() => {
            hideToolbarIconTooltip()
            scheduleHoverClose('textFormat')
          }}
        >
          <button aria-label="Text style"
            ref={textFormatButtonRef}
            onMouseDown={() => {
              // Prevent toolbar blink when clicking on dropdown trigger
              lastToolbarUiInteractionAtRef.current = Date.now()
            }}
            onClick={() => {
              if (showTextFormatDropdown) closeAllDropdowns()
              else openHoverDropdown('textFormat')
            }}
            className="toolbar-icon-button"
            style={{
              width: 24,
              height: 24,
              border: 'none',
              background: 'transparent',
              borderRadius: 6,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.15s ease',
              color: '#2C2F2E',
            }}
          >
            {textFormatTriggerIcon}
          </button>
          <svg className={`dropdown-arrow ${showTextFormatDropdown && toolbarRef.current && (window.innerHeight - toolbarRef.current.getBoundingClientRect().bottom) >= 290 ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ marginLeft: 0, marginRight: -2 }}>
            <path d="M6 9l6 6 6-6" stroke="#888" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>

        {/* Separator */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        {/* Bold */}
        <FormatButton
          isActive={boldActiveUi}
          onClick={handleBoldClick}
          onDropdownClose={handleDropdownClose}
          tooltipLabel="Bold"
          onTooltipShow={showToolbarIconTooltip}
          onTooltipHide={hideToolbarIconTooltip}
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          }
        />

        {/* Italic */}
        <button aria-label="Italic"
          onClick={() => {
            if (!editor) return

            // Capture selection state before formatting
            const hadSelection = !editor.state.selection.empty

            runFormattingWithStableScroll(() => {
              // Quote behavior:
              // - If cursor only (no selection): toggle quoteItalic on the block (turn quote italic on/off)
              // - If range selection: use inverted italic mark semantics when quoteItalic=true
              const isRange = !editor.state.selection.empty

              // Find quote paragraph (if any) at selection
              let inQuote = false
              let quoteNotItalic = false
              let quoteBlockPos = -1
              let quoteBlockNode: any = null
              try {
                const { $from } = editor.state.selection
                let depth = $from.depth
                while (depth > 0) {
                  const node = $from.node(depth)
                  if (node.type.name === 'paragraph') {
                    const kind = String((node.attrs as any)?.kind ?? 'text')
                    if (kind === 'quote') {
                      inQuote = true
                      quoteNotItalic = (node.attrs as any)?.quoteItalic === false
                      quoteBlockPos = $from.before(depth)
                      quoteBlockNode = node
                    }
                    break
                  }
                  depth--
                }
              } catch {}

              // Cursor in quote: toggle the quote's default italic (block attribute).
              if (inQuote && !isRange && quoteBlockPos >= 0 && quoteBlockNode) {
                editor.commands.command(({ tr, state, dispatch }) => {
                  const { from, to } = state.selection
                  const nextItalic = (quoteBlockNode.attrs as any)?.quoteItalic === false

                  tr.setNodeMarkup(quoteBlockPos, undefined, {
                    ...(quoteBlockNode.attrs ?? {}),
                    quoteItalic: nextItalic,
                  })

                  // Preserve selection so the toolbar doesn't blink.
                  const mappedFrom = tr.mapping.map(from, -1)
                  const mappedTo = tr.mapping.map(to, 1)
                  tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))

                  if (dispatch) dispatch(tr)
                  return true
                })
                return
              }

              // Range in quote with default italic: italic mark means "not italic".
              if (inQuote && !quoteNotItalic) {
                if (italicActiveUi) {
                  // currently italic (visually) -> user wants NOT italic -> add italic mark
                  editor.chain().setItalic().run()
                } else {
                  // currently not italic (visually) -> user wants italic -> remove italic mark
                  editor.chain().unsetItalic().run()
                }
                return
              }

              // Normal behavior (or quote with quoteItalic=false)
              if (italicActiveUi) editor.chain().unsetItalic().run()
              else editor.chain().setItalic().run()
            }, true)

            // Clear stored marks so new text after selection is unformatted
            if (hadSelection) requestAnimationFrame(() => clearStoredMarks(['italic']))
          }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Italic')
            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
            setShowTextFormatDropdown(false)
            setShowMoreHeadingsDropdown(false)
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Italic')}
          onMouseLeave={(e) => {
            hideToolbarIconTooltip()
            e.currentTarget.style.background = italicActiveUi ? 'rgba(0, 0, 0, 0.06)' : 'transparent'
          }}
          style={useMemo(() => ({
            width: 24,
            height: 24,
            border: 'none',
            background: italicActiveUi ? 'rgba(0, 0, 0, 0.06)' : 'transparent',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
            color: '#2C2F2E',
          }), [italicActiveUi])}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M10 4h10M6 20h10M14 4l-4 16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Underline */}
        <button aria-label="Underline"
          onClick={() => {
            if (!editor) return
            // Capture selection state before formatting
            const hadSelection = !editor.state.selection.empty
            runFormattingWithStableScroll(() => {
              editor.chain().toggleUnderline().run()
            }, true)
            // Clear stored marks so new text after selection is unformatted
            if (hadSelection) requestAnimationFrame(() => clearStoredMarks(['underline']))
          }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Underline')
            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
            setShowTextFormatDropdown(false)
            setShowMoreHeadingsDropdown(false)
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Underline')}
          onMouseLeave={(e) => {
            hideToolbarIconTooltip()
            e.currentTarget.style.background = underlineActiveUi ? 'rgba(0, 0, 0, 0.06)' : 'transparent'
          }}
          style={useMemo(() => ({
            width: 24,
            height: 24,
            border: 'none',
            background: underlineActiveUi ? 'rgba(0, 0, 0, 0.06)' : 'transparent',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
            color: '#2C2F2E',
          }), [underlineActiveUi])}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M6 4v7a6 6 0 0 0 12 0V4M4 21h16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Strikethrough */}
        <button aria-label="Strikethrough"
          onClick={() => {
            if (!editor) return
            // Capture selection state before formatting
            const hadSelection = !editor.state.selection.empty
            runFormattingWithStableScroll(() => {
              editor.chain().toggleStrike().run()
            }, true)
            // Clear stored marks so new text after selection is unformatted
            if (hadSelection) requestAnimationFrame(() => clearStoredMarks(['strike']))
          }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Strikethrough')
            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
            setShowTextFormatDropdown(false)
            setShowMoreHeadingsDropdown(false)
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Strikethrough')}
          onMouseLeave={(e) => {
            hideToolbarIconTooltip()
            e.currentTarget.style.background = strikeActiveUi ? 'rgba(0, 0, 0, 0.06)' : 'transparent'
          }}
          style={useMemo(() => ({
            width: 24,
            height: 24,
            border: 'none',
            background: strikeActiveUi ? 'rgba(0, 0, 0, 0.06)' : 'transparent',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
            color: '#2C2F2E',
            fontSize: 17,
            fontWeight: 500,
            textDecoration: 'line-through',
            fontFamily: 'Satoshi, Inter Variable, system-ui',
          }), [strikeActiveUi])}
        >
          S
        </button>

        {/* Separator */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        {/* Colors */}
        <div
          className={`toolbar-dropdown-trigger ${showColorsDropdown ? 'open' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: 0, padding: '0 2px', borderRadius: 6 }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Colors')
            openHoverDropdown('colors')
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Colors')}
          onMouseLeave={() => {
            hideToolbarIconTooltip()
            scheduleHoverClose('colors')
          }}
          onMouseDown={(e) => {
            // Prevent toolbar blink when clicking anywhere in the colors dropdown trigger area
            e.preventDefault()
            lastToolbarUiInteractionAtRef.current = Date.now()
          }}
        >
          <button aria-label="Apply colors"
            ref={colorsButtonRef}
            onClick={() => {
              // If quickFormat is set, apply it on click
              if (quickFormat) {
                applyQuickFormat()
              } else {
                // Otherwise toggle dropdown
                if (showColorsDropdown) closeAllDropdowns()
                else openHoverDropdown('colors')
              }
            }}
            className="toolbar-icon-button"
            style={{
              width: 24,
              height: 24,
              border: 'none',
              background: 'transparent',
              borderRadius: 6,
              cursor: quickFormat ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.15s ease',
              color: '#2C2F2E',
            }}
            onMouseEnter={() => {
              setShowTextFormatDropdown(false)
              setShowMoreHeadingsDropdown(false)
            }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" style={{ overflow: 'visible' }}>
              <defs>
                <linearGradient id="colorIconDefaultBg" x1="0" y1="0" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop offset="5%" stopColor="#FF6B6B" />
                  <stop offset="50%" stopColor="#98F5B3" />
                  <stop offset="95%" stopColor="#4DA3FF" />
                </linearGradient>
                <linearGradient id="colorIconRainbow" x1="8" y1="12" x2="16" y2="12" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ff0000" />
                  <stop offset="25%" stopColor="#ff8000" />
                  <stop offset="50%" stopColor="#00ff00" />
                  <stop offset="75%" stopColor="#0080ff" />
                  <stop offset="100%" stopColor="#8000ff" />
                </linearGradient>
              </defs>
              <rect x="1" y="1" width="22" height="22" rx="5" fill={quickFormat?.bg || 'url(#colorIconDefaultBg)'} stroke="#d0d0d0" strokeWidth="1.2" />
              <g className={quickFormat?.effect === 'pulse' ? 'toolbar-icon-pulse' : quickFormat?.effect === 'shake' ? 'toolbar-icon-shake' : ''}>
                <path d="M8 17L12 7l4 10" stroke={quickFormat?.effect === 'rainbow' ? 'url(#colorIconRainbow)' : (quickFormat?.color || '#2C2F2E')} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M9.2 14h5.6" stroke={quickFormat?.effect === 'rainbow' ? 'url(#colorIconRainbow)' : (quickFormat?.color || '#2C2F2E')} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </svg>
          </button>
          <button aria-label="Color options"
            onClick={() => {
              if (showColorsDropdown) closeAllDropdowns()
              else openHoverDropdown('colors')
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: 0,
              marginLeft: 0,
              marginRight: -2,
            }}
          >
            <svg className={`dropdown-arrow ${showColorsDropdown && toolbarRef.current && (window.innerHeight - toolbarRef.current.getBoundingClientRect().bottom) >= 290 ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none">
              <path d="M6 9l6 6 6-6" stroke="#888" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>

        {/* Separator */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        {/* Alignment */}
        <div
          className={`toolbar-dropdown-trigger ${showAlignmentDropdown ? 'open' : ''}`}
          style={{ display: 'flex', alignItems: 'center', gap: 0, padding: '0 2px', borderRadius: 6 }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Alignment', { dropdownHeight: 100 })
            openHoverDropdown('alignment')
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Alignment', { dropdownHeight: 100 })}
          onMouseLeave={() => {
            hideToolbarIconTooltip()
            scheduleHoverClose('alignment')
          }}
        >
          <button aria-label="Alignment"
            ref={alignmentButtonRef}
            onMouseDown={() => {
              // Prevent toolbar blink when clicking on dropdown trigger
              lastToolbarUiInteractionAtRef.current = Date.now()
            }}
            onClick={() => {
              if (showAlignmentDropdown) closeAllDropdowns()
              else openHoverDropdown('alignment')
            }}
            className="toolbar-icon-button"
            style={{
              width: 24,
              height: 24,
              border: 'none',
              background: 'transparent',
              borderRadius: 6,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.15s ease',
              color: '#2C2F2E',
            }}
          >
            {currentAlignment === 'left' && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M3 6h18M3 12h12M3 18h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
            {currentAlignment === 'center' && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M3 6h18M6 12h12M3 18h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
            {currentAlignment === 'right' && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M3 6h18M9 12h12M3 18h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </button>
          <svg className={`dropdown-arrow ${showAlignmentDropdown && toolbarRef.current && (window.innerHeight - toolbarRef.current.getBoundingClientRect().bottom) >= 110 ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ marginLeft: 0, marginRight: -2 }}>
            <path d="M6 9l6 6 6-6" stroke="#888" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>

        {/* Separator */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        {/* Link */}
        <div
          style={{ display: 'flex' }}
        >
          <button aria-label="Add link"
            onMouseDown={(e) => {
              // Prevent the toolbar click from collapsing selection before we capture it.
              e.preventDefault()
              // Prevent toolbar blink when clicking on dropdown trigger
              lastToolbarUiInteractionAtRef.current = Date.now()
            }}
            onClick={() => {
              if (!editor) return

              if (showLinkInput) {
                closeAllDropdowns()
                return
              }
              const sel = { from: editor.state.selection.from, to: editor.state.selection.to }
              setLinkSelection(sel)
              // Selection rects for highlight (LinkInput position is handled by toolbarPosition in JSX)
              recomputeLinkUiFromSelection(sel)

              openHoverDropdown('link')
              setLinkAutoFocus(true)
            }}
            onMouseEnter={(e) => {
              showToolbarIconTooltip(e.currentTarget, 'Add link')
              e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
              setShowTextFormatDropdown(false)
              setShowMoreHeadingsDropdown(false)
            }}
            onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Add link')}
            onMouseLeave={(e) => {
              hideToolbarIconTooltip()
              e.currentTarget.style.background = 'transparent'
            }}
            style={{
              width: 24,
              height: 24,
              border: 'none',
              background: 'transparent',
              borderRadius: 6,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.15s ease',
              color: '#2C2F2E',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>

        {/* Separator */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        {/* Subpage Button */}
        <button aria-label="Create subpage"
          onClick={() => {
            markToolbarUiInteraction()
            // Create subpage from selection
            if (!editor) return

            const { from, to } = editor.state.selection
            if (from === to) return // No selection

            const selectedText = editor.state.doc.textBetween(from, to, ' ')
            if (!selectedText.trim()) return

            // Generate unique subpage ID
            const subpageId = `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

            let insertedCursorPos: number | null = null

            // Replace selected text with subpage node in a single transaction
            // This avoids selection jumping to the right after insertion.
            editor.commands.command(({ tr, state, dispatch }) => {
              const subpageNode = state.schema.nodes.subpage?.create({
                id: subpageId,
                title: selectedText.trim(),
              })

              if (!subpageNode) return false

              tr.delete(from, to)
              tr.insert(from, subpageNode)

              const cursorPos = from + subpageNode.nodeSize
              tr.setSelection(TextSelection.create(tr.doc, cursorPos))
              insertedCursorPos = cursorPos

              if (dispatch) dispatch(tr)
              return true
            })
            editor.commands.focus()

            if (insertedCursorPos !== null) {
              requestAnimationFrame(() => {
                try {
                  editor.commands.setTextSelection({ from: insertedCursorPos!, to: insertedCursorPos! })
                  editor.commands.focus()
                  const sel = window.getSelection()
                  sel?.collapseToEnd()
                } catch {
                  // ignore
                }
              })
            }

            // Prevent toolbar selection-restore from reselecting text to the right
            lastNonEmptySelectionRef.current = null
            lastSelectionRangeRef.current = null
            forcedCloseUntilRef.current = Date.now() + 220
            restoringSelectionRef.current = true
            setTimeout(() => {
              restoringSelectionRef.current = false
            }, 0)

            startCloseRef.current?.()


            window.dispatchEvent(new CustomEvent('cs-subpage',{detail:{id:subpageId,title:selectedText}}))
          }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Create subpage')
            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Create subpage')}
          onMouseLeave={(e) => {
            hideToolbarIconTooltip()
            e.currentTarget.style.background = 'transparent'
          }}
          className="toolbar-icon-button"
          style={{
            width: 24,
            height: 24,
            border: 'none',
            background: 'transparent',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
            color: '#2C2F2E',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Separator (not full height) */}
        <div style={{ width: 1, height: 18, background: 'rgba(0, 0, 0, 0.08)', margin: '0 2px' }} />

        {/* Comment Button */}
        <button aria-label="Comment"
          data-toolbar-comment-button
          onClick={() => {
            markToolbarUiInteraction()
            openCommentBox()
          }}
          onMouseEnter={(e) => {
            showToolbarIconTooltip(e.currentTarget, 'Comment')
            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
          }}
          onMouseMove={(e) => showToolbarIconTooltip(e.currentTarget, 'Comment')}
          onMouseLeave={(e) => {
            hideToolbarIconTooltip()
            e.currentTarget.style.background = 'transparent'
          }}
          className="toolbar-icon-button"
          style={{
            width: 24,
            height: 24,
            border: 'none',
            background: 'transparent',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
            color: '#2C2F2E',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <line x1="8" y1="9" x2="16" y2="9" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
      </>
        )
      })()}

      {toolbarIconTooltip.show && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: toolbarIconTooltip.x,
              top: toolbarIconTooltip.y,
              transform: toolbarIconTooltip.placement === 'below' ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: 11,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              fontWeight: 400,
              padding: '6px 10px',
              borderRadius: 6,
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
              zIndex: 100001,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            {toolbarIconTooltip.text}
          </div>,
          document.body
        )}

      {/* Fake selection highlight for inline AI (DOM-managed, like LinkInput). */}
      {showAiInlineAny && editorWrapper && typeof document !== 'undefined' && (
        <div ref={aiInlineSelectionRectsRef} style={{ pointerEvents: 'none' }} />
      )}

      <SingleWordInlineBox
        isOpen={showAiInline}
        word={aiInlineWord}
        contextBefore={aiContextBefore}
        contextAfter={aiContextAfter}
        anchor={aiInlineAnchor}
        portalTarget={editorWrapper ?? (editor?.view?.dom?.parentElement ?? null)}
        onClose={closeAiInline}
        onUiPointerDown={markToolbarUiInteraction}
        onReplace={replaceAiSelection}
      />

      <MultiWordInlineBox
        isOpen={showAiInlineMulti}
        text={aiInlineText}
        contextBefore={aiContextBefore}
        contextAfter={aiContextAfter}
        anchor={aiInlineAnchor}
        portalTarget={editorWrapper ?? (editor?.view?.dom?.parentElement ?? null)}
        onClose={closeAiInline}
        onUiPointerDown={markToolbarUiInteraction}
        onReplace={replaceAiSelectionKeepInlineOpen}
      />

      {/* Mini comment icons - shown for threads in mini mode */}
      {sortedCommentThreads.length > 0 && editorWrapper && typeof document !== 'undefined' &&
        createPortal(
          <>
            {sortedCommentThreads
              .filter(thread => getThreadViewMode(thread.id) === 'mini')
              .map((thread) => {
              const layoutAnchor = commentThreadLayoutMeta.layout[thread.id]
              const idealTop = commentThreadIdealTops[thread.id] ?? 0
              const miniLeft = layoutAnchor?.left ?? commentThreadLeft
              const entries = commentThreadEntriesById[thread.id] ?? []
              const commentCount = entries.length
              const commentCountLabel = commentCount > 9 ? '9+' : String(commentCount)
              const isMoving = movingThreadIds.has(thread.id)
              // Show shadow when text is hovered, cursor is inside, or mini icon itself is hovered
              const isHighlighted = hoveredCommentThreadId === thread.id || activeCommentThreadId === thread.id
              const moveCount = threadMoveCounters[thread.id] || 0
              const isDeleting = deletingThreadIds.has(thread.id)
              const isInvisible = isDeleting || (invisibleThreadIds.has(thread.id) && !isThreadInRecoveryWindow(thread.id))
              return (
                <div
                  key={`${thread.id}-${moveCount}`}
                  onClick={() => {
                    setMiniIconTooltip(null)
                    // Calculate available space
                    const editorRect = editorWrapper?.getBoundingClientRect()
                    if (!editorRect) {
                      setModalCommentId(thread.id)
                      return
                    }

                    // Available width = from editor right edge to viewport right edge
                    const availableWidth = window.innerWidth - editorRect.right - MIN_RIGHT_PADDING
                    const minNeededWidth = 140 // Lower threshold - open on right earlier

                    if (availableWidth >= minNeededWidth) {
                      // Enough space - expand this thread
                      switchThreadViewMode(thread.id, 'expanded', { expandedFromMini: true })
                    } else {
                      // Not enough space - open as modal in center
                      openModalWithTransition(thread.id)
                    }
                  }}
                  style={{
                    position: 'absolute',
                    top: (layoutAnchor?.top ?? idealTop) - 1, // Align with expanded box + respect min gap
                    left: miniLeft,
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    border: isHighlighted ? '1px solid #888' : '1px solid #d0d0d0',
                    backgroundColor: isHighlighted ? '#fff' : 'rgba(255,255,255,0.9)',
                    boxShadow: isHighlighted ? '0 4px 12px rgba(0,0,0,0.12)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
                    zIndex: 10,
                    opacity: isInvisible ? 0 : (moveCount > 0 ? 1 : 0),
                    transform: 'none',
                    animation: isInvisible ? 'none' : 'fadeIn 50ms ease-out forwards',
                  }}
                  onMouseEnter={(e) => {
                    setBoxHoveredThreadId(thread.id)
                    const rect = e.currentTarget.getBoundingClientRect()
                    setMiniIconTooltip({ x: rect.left + rect.width / 2, y: rect.top - 6 })
                  }}
                  onMouseLeave={() => {
                    setBoxHoveredThreadId((prev) => (prev === thread.id ? null : prev))
                    setMiniIconTooltip(null)
                  }}
                >
                  {/* Comment icon */}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                  </svg>
                  {/* Badge with comment count */}
                  {commentCount > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: -6,
                      right: -6,
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: '#2C2F2E',
                      color: '#fff',
                      fontSize: 9,
                      fontWeight: 500,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      {commentCountLabel}
                    </div>
                  )}
                </div>
              )
            })}
          </>,
          editorWrapper
        )}

      {/* Mini icon tooltip */}
      {miniIconTooltip && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: miniIconTooltip.x,
              top: miniIconTooltip.y,
              transform: 'translate(-50%, -100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: 11,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              fontWeight: 400,
              padding: '6px 10px',
              borderRadius: 6,
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              zIndex: 100001,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              opacity: 0,
              animation: 'tooltipFadeIn 100ms ease forwards',
            }}
          >
            Enlarge
          </div>,
          document.body
        )}

      {/* Expanded comment boxes - shown for threads in expanded mode */}
      {sortedCommentThreads.length > 0 && editorWrapper && typeof document !== 'undefined' &&
        createPortal(
          <>
            {sortedCommentThreads
              .filter(thread => getThreadViewMode(thread.id) === 'expanded')
              .map((thread) => {
              const layoutAnchor = commentThreadLayoutMeta.layout[thread.id]
              const anchorEl = document.querySelector(`[data-comment-anchor-id="${thread.id}"]`) as HTMLElement | null
              const isTocAnchor = !!anchorEl?.closest?.('.toc-wrapper')
              const anchorTopOffset = isTocAnchor ? 0 : 3
              const adjustedAnchor = layoutAnchor ? { ...layoutAnchor, top: layoutAnchor.top + anchorTopOffset } : null
              const isDeleting = deletingThreadIds.has(thread.id)
              const isInvisible = isDeleting || (invisibleThreadIds.has(thread.id) && !isThreadInRecoveryWindow(thread.id))
              const wrapperRect = editorWrapper?.getBoundingClientRect()
              const anchorRect = anchorEl?.getBoundingClientRect() ?? null
              const isWidgetAnchor = !!anchorEl?.closest?.('.formelbox-wrapper')
              // No bridge for widget anchors - widgets handle their own hover via events
              const bridgeTop = null
              const bridgeHeight = null
              const bridgeLeft = null
              const bridgeWidth = 0
              // Reset bridge hover state if bridge doesn't exist
              if (bridgeWidth === 0 && bridgeHoveredRef.current[thread.id]) {
                bridgeHoveredRef.current[thread.id] = false
              }
              const setCommentHover = (isHovering: boolean, source: 'bridge' | 'box') => {
                if (Date.now() < suppressBoxHoverUntilRef.current) {
                  setBoxHoveredThreadId(null)
                  return
                }
                // Track bridge hover state separately
                if (source === 'bridge') {
                  bridgeHoveredRef.current[thread.id] = isHovering
                }
                // If box says "not hovering", check if bridge is actively being hovered
                // Only block if there's a pending bridge timeout (user is transitioning via bridge)
                const hasPendingBridgeTimeout = !!bridgeHoverTimeoutsRef.current[thread.id]
                if (source === 'box' && !isHovering && hasPendingBridgeTimeout) {
                  return
                }
                // If box says not hovering and no bridge timeout, reset bridge hover state
                if (source === 'box' && !isHovering) {
                  bridgeHoveredRef.current[thread.id] = false
                }
                const existing = bridgeHoverTimeoutsRef.current[thread.id]
                if (existing) {
                  clearTimeout(existing)
                  delete bridgeHoverTimeoutsRef.current[thread.id]
                }
                setBoxHoveredThreadId((prev) => {
                  if (isHovering) return thread.id
                  return prev === thread.id ? null : prev
                })
                window.dispatchEvent(new CustomEvent('cs:comment-hover', { detail: { id: thread.id, isHovering } }))
              }
              // Show shadow when text is hovered, cursor is inside, or selection overlaps
              const isHighlighted = hoveredCommentThreadId === thread.id || activeCommentThreadId === thread.id
              // Calculate z-index: higher boxes (lower top value) should have higher z-index
              // Also, actively hovered/highlighted boxes should be on top
              const baseZIndex = 1000 - Math.floor((layoutAnchor?.top ?? 0) / 10)
              const zIndex = isHighlighted ? 10000 : baseZIndex
              return (
              <div
                key={thread.id}
                style={{
                  opacity: isInvisible ? 0 : 1,
                  transition: 'opacity 50ms ease-out',
                  pointerEvents: isInvisible ? 'none' : 'auto',
                  zIndex
                }}
              >
              {bridgeTop != null && bridgeHeight != null && bridgeLeft != null && bridgeWidth > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: bridgeTop,
                    left: bridgeLeft,
                    width: bridgeWidth,
                    height: bridgeHeight,
                    background: 'transparent',
                    pointerEvents: 'auto',
                    zIndex: 100001,
                  }}
                  onMouseEnter={() => {
                    bridgeHoveredRef.current[thread.id] = true
                    setCommentHover(true, 'bridge')
                  }}
                  onMouseLeave={() => {
                    const existing = bridgeHoverTimeoutsRef.current[thread.id]
                    if (existing) clearTimeout(existing)
                    bridgeHoverTimeoutsRef.current[thread.id] = window.setTimeout(() => {
                      bridgeHoveredRef.current[thread.id] = false
                      setCommentHover(false, 'bridge')
                      delete bridgeHoverTimeoutsRef.current[thread.id]
                    }, 80)
                  }}
                />
              )}
              <CommentMarginBox
                isOpen={true}
                anchor={adjustedAnchor}
                selectionText={thread.selectionText}
                debugId={thread.id}
                initialComments={commentThreadEntriesById[thread.id] ?? []}
                isMoving={movingThreadIds.has(thread.id)}
                skipInitialFocus={expandedFromMini}
                skipInitialFocusOnNew={skipInitialFocusThreadIds.has(thread.id)}
                isInvisible={isInvisible}
                isTextHighlighted={isHighlighted}
                onActiveChange={(isActive) => {
                  if (!isActive) {
                    // Suppress selection-based highlight during deactivate (skip light yellow)
                    // Don't set selectionInThreadId to null - let checkSelectionInCommentAnchor
                    // determine if cursor is still in a comment anchor
                    const until = Date.now() + 100 // Short suppress to avoid flash
                    suppressSelectionInThreadUntilRef.current = until
                  }
                  setActiveCommentThreadId(isActive ? thread.id : null)
                  // Notify widgets about active state change
                  window.dispatchEvent(new CustomEvent('cs:comment-active', { detail: { id: thread.id, isActive } }))
                }}
                onHoverChange={(isHovering) => {
                  setCommentHover(isHovering, 'box')
                }}
                onCommentsChange={(nextComments) => {
                  setCommentThreadEntriesById((prev) => {
                    const current = prev[thread.id] ?? []
                    if (current === nextComments) return prev
                    if (
                      current.length === nextComments.length &&
                      current.every((c, i) => {
                        const n = nextComments[i]
                        if (!n) return false
                        if (c.createdAt !== n.createdAt) return false
                        if (c.text !== n.text) return false

                        const cAtt = c.attachment
                        const nAtt = n.attachment
                        if ((cAtt ? 1 : 0) !== (nAtt ? 1 : 0)) return false
                        if (cAtt && nAtt) {
                          if (cAtt.name !== nAtt.name) return false
                          if (cAtt.type !== nAtt.type) return false
                          if (cAtt.url !== nAtt.url) return false
                        }

                        const cAtts = c.attachments ?? []
                        const nAtts = n.attachments ?? []
                        if (cAtts.length !== nAtts.length) return false
                        for (let j = 0; j < cAtts.length; j++) {
                          const ca = cAtts[j]
                          const na = nAtts[j]
                          if (!ca || !na) return false
                          if (ca.name !== na.name) return false
                          if (ca.type !== na.type) return false
                          if (ca.url !== na.url) return false
                        }

                        return true
                      })
                    ) {
                      return prev
                    }
                    return { ...prev, [thread.id]: nextComments }
                  })
                }}
                onCancel={() => {
                  deleteCommentThreadWithFade(thread.id)
                }}
                onSubmit={() => {
                  // Position cursor at end of comment anchor text
                  const range = commentThreadRangesById[thread.id]
                  if (editor && range) {
                    // Set cursor to end of the marked text
                    editor.chain().focus().setTextSelection(range.to).run()
                  }
                }}
                onHeightChange={(height) => {
                  queueCommentThreadHeight(thread.id, height)
                }}
                onMinimize={() => {
                  if (isThreadEmpty(thread.id)) {
                    deleteCommentThreadWithFade(thread.id)
                    return
                  }
                  switchThreadViewMode(thread.id, 'mini')
                }}
              />
              </div>
            )})}
          </>,
          editorWrapper
        )}

      {/* Modal comment box - shown when clicking mini icon with no space on right */}
      {modalCommentId && (() => {
        const thread = sortedCommentThreads.find(t => t.id === modalCommentId)
        if (!thread) return null
        return createPortal(
          <>
            {/* Backdrop - blocks page interactions */}
            <div
              data-comment-modal-backdrop
              onClick={() => closeModalWithTransition()}
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.3)',
                zIndex: 10000,
                opacity: 0,
                animation: isModalClosing
                  ? 'fadeOut 150ms ease forwards'
                  : 'fadeIn 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                cursor: 'default',
                pointerEvents: isModalClosing ? 'none' : 'auto',
              }}
            />
            {/* Modal box centered */}
            <div
              data-comment-modal-box
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 10001,
                opacity: 0,
                animation: isModalClosing
                  ? 'modalFadeOut 150ms ease forwards'
                  : 'modalFadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                cursor: 'pointer',
                pointerEvents: isModalClosing ? 'none' : 'auto',
              }}
            >
              <CommentMarginBox
                isOpen={true}
                anchor={{ top: 0, left: 0 }}
                selectionText={thread.selectionText}
                debugId={thread.id}
                initialComments={commentThreadEntriesById[thread.id] ?? []}
                isMoving={false}
                skipInitialFocus={false}
                skipAnimation={true}
                useStaticPosition={true}
                isModal={true}
                isTextHighlighted={hoveredCommentThreadId === thread.id || activeCommentThreadId === thread.id}
                onActiveChange={(isActive) => {
                  setActiveCommentThreadId(isActive ? thread.id : null)
                }}
                onHoverChange={(isHovering) => {
                  setBoxHoveredThreadId(isHovering ? thread.id : null)
                }}
                onCommentsChange={(nextComments) => {
                  setCommentThreadEntriesById((prev) => ({ ...prev, [thread.id]: nextComments }))
                }}
                onCancel={() => {
                  // Prevent toolbar from reopening when comment is deleted
                  forcedCloseUntilRef.current = Date.now() + 500

                  // Close modal with fade animation, then remove thread
                  closeModalWithTransition()
                  // Remove thread with fade-out timing (400ms)
                  deleteCommentThreadWithFade(thread.id)
                }}
                onSubmit={() => {
                  // Position cursor at end of comment anchor text
                  const range = commentThreadRangesById[thread.id]
                  if (editor && range) {
                    editor.chain().focus().setTextSelection(range.to).run()
                  }
                }}
                onHeightChange={() => {}}
                onMinimize={() => {
                  // Close modal, stay in mini mode
                  closeModalWithTransition()
                }}
              />
            </div>
          </>,
          document.body
        )
      })()}

      {/* Text Format Dropdown */}
      {showTextFormatDropdown && textFormatButtonRef.current && toolbarRef.current && (() => {
        const toolbarRect = toolbarRef.current!.getBoundingClientRect()
        const wrapperRect = editorWrapper?.getBoundingClientRect() || { left: 0, top: 0, bottom: 0 }
        const dropdownHeight = 280 // approximate height of dropdown
        const spaceBelow = window.innerHeight - toolbarRect.bottom
        const openUpward = spaceBelow < dropdownHeight + 10
        const formelFeldOrder = -1
        const quoteOrder = -2

        return (
          <>
            {/* Bridge to connect toolbar and dropdown */}
            <div
              data-dropdown
              onMouseEnter={() => keepHoverDropdownOpen('textFormat')}
              style={{
                position: 'absolute',
                ...(openUpward
                  ? {
                      bottom: (wrapperRect.bottom - toolbarRect.top) - 4,
                      height: 8,
                    }
                  : {
                      top: (toolbarRect.bottom - wrapperRect.top) - 4,
                      height: 8,
                    }
                ),
                left: toolbarRect.left - wrapperRect.left,
                width: 200,
                background: 'transparent',
                borderLeft: 'none',
                borderRight: 'none',
                boxShadow: 'none',
                zIndex: 1001,
              }}
            />
            <div
              data-dropdown
              className="toolbar-dropdown-glass"
              onMouseEnter={() => keepHoverDropdownOpen('textFormat')}
              onMouseMove={(e) => {
                if (!showMoreHeadingsDropdown) return
                const target = e.target as HTMLElement | null
                if (!target) return
                if (target.closest('[data-more-headings-trigger]')) return
                setShowMoreHeadingsDropdown(false)
              }}
              onMouseLeave={(e) => {
                const next = e.relatedTarget as Node | null
                const goingToBridge = !!(next && moreHeadingsBridgeRef.current?.contains(next))
                const goingToSubmenu = !!(next && moreHeadingsSubmenuRef.current?.contains(next))

                if (goingToBridge || goingToSubmenu) return
                scheduleHoverClose('textFormat')
              }}
              ref={textFormatDropdownRef}
              style={{
                position: 'absolute',
                ...(openUpward
                  ? { bottom: (wrapperRect.bottom - toolbarRect.top) + 3 }
                  : { top: (toolbarRect.bottom - wrapperRect.top) + 3 }
                ),
                left: toolbarRect.left - wrapperRect.left,
                background: 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(24px) saturate(180%)',
                WebkitBackdropFilter: 'blur(24px) saturate(180%)',
                border: '1px solid rgba(0, 0, 0, 0.12)',
                borderRadius: 6,
                padding: '6px',
                display: 'flex',
                flexDirection: openUpward ? 'column' : 'column-reverse',
                gap: 0,
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
                zIndex: 1000,
                width: 200,
                transformOrigin: openUpward ? 'center bottom' : 'center top',
                opacity: 0,
                transform: 'scale(0.96)',
                animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                overflow: 'hidden',
              }}
            >
            {/* Quote */}
            <button
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onClick={startQuote}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = quoteActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'}
              style={{ padding: '4px 8px', border: 'none', background: quoteActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease', order: quoteOrder }}
            >
              <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6 17h3l2-4V7H5v6h3l-2 4zm8 0h3l2-4V7h-6v6h3l-2 4z"/>
                </svg>
              </div>
              <span>Quote</span>
            </button>

            {/* Kopierfeld - hold-to-copy highlight */}
            <button
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onClick={() => {
                if (!editor) return
                formattingInProgressRef.current = true
                let shouldCloseToolbar = false
                if (isCopyHighlightActive) {
                  // Deactivating - remove copyHighlight mark but keep selection
                  // Save selection BEFORE any editor operations
                  const { from, to } = editor.state.selection
                  const hadSelection = from !== to

                  editor.chain()
                    .focus()
                    .unsetMark('copyHighlight')
                    .command(({ tr }) => {
                      // Restore selection after mark removal
                      if (hadSelection) {
                        tr.setSelection(TextSelection.create(tr.doc, from, to))
                      }
                      tr.setStoredMarks([])
                      return true
                    })
                    .run()

                  setTimeout(() => { formattingInProgressRef.current = false }, 150)
                  closeAllDropdowns()
                  return
                } else {
                  // Activating - check if there's a selection
                  const { from, to } = editor.state.selection
                  const hasSelection = from !== to

                  if (hasSelection) {
                    shouldCloseToolbar = true
                    // Check for adjacent copyHighlight marks to merge with
                    const doc = editor.state.doc
                    const copyHighlightType = editor.state.schema.marks.copyHighlight

                    let expandedFrom = from
                    let expandedTo = to
                    let existingId: string | null = null

                    if (copyHighlightType) {
                      // Helper to check if position has copyHighlight mark
                      const hasCopyHighlightAt = (pos: number): { hasMark: boolean; id: string | null } => {
                        if (pos < 0 || pos >= doc.content.size) return { hasMark: false, id: null }
                        const $pos = doc.resolve(pos)
                        // Check marks at this position (look at the character after this position)
                        const node = $pos.nodeAfter
                        if (node && node.isText && node.marks) {
                          const mark = node.marks.find(m => m.type === copyHighlightType)
                          if (mark) return { hasMark: true, id: mark.attrs.id }
                        }
                        // Also check parent marks
                        const marks = $pos.marks()
                        const mark = marks.find(m => m.type === copyHighlightType)
                        if (mark) return { hasMark: true, id: mark.attrs.id }
                        return { hasMark: false, id: null }
                      }

                      // Check before selection - look at the character just before `from`
                      // We need to check the text node ending at `from`
                      const $from = doc.resolve(from)
                      const nodeBefore = $from.nodeBefore
                      if (nodeBefore && nodeBefore.isText && nodeBefore.marks) {
                        const mark = nodeBefore.marks.find(m => m.type === copyHighlightType)
                        if (mark) {
                          // There's a copyHighlight directly before - find its start
                          let markStart = from - nodeBefore.nodeSize
                          // Keep going back if there's more copyHighlight
                          let checkPos = markStart
                          while (checkPos > 0) {
                            const $check = doc.resolve(checkPos)
                            const prevNode = $check.nodeBefore
                            if (!prevNode || !prevNode.isText) break
                            const prevMark = prevNode.marks?.find(m => m.type === copyHighlightType)
                            if (!prevMark) break
                            markStart = checkPos - prevNode.nodeSize
                            checkPos = markStart
                          }
                          expandedFrom = markStart
                          existingId = mark.attrs.id
                        } else {
                          // Check if it's whitespace and there's copyHighlight before that
                          const textBefore = nodeBefore.text || ''
                          if (/^\s*$/.test(textBefore)) {
                            // It's whitespace - check what's before it
                            const beforeWhitespace = from - nodeBefore.nodeSize
                            if (beforeWhitespace > 0) {
                              const $beforeWs = doc.resolve(beforeWhitespace)
                              const nodeBeforeWs = $beforeWs.nodeBefore
                              if (nodeBeforeWs && nodeBeforeWs.isText && nodeBeforeWs.marks) {
                                const mark = nodeBeforeWs.marks.find(m => m.type === copyHighlightType)
                                if (mark) {
                                  // Include the whitespace in the merge
                                  let markStart = beforeWhitespace - nodeBeforeWs.nodeSize
                                  let checkPos = markStart
                                  while (checkPos > 0) {
                                    const $check = doc.resolve(checkPos)
                                    const prevNode = $check.nodeBefore
                                    if (!prevNode || !prevNode.isText) break
                                    const prevMark = prevNode.marks?.find(m => m.type === copyHighlightType)
                                    if (!prevMark) break
                                    markStart = checkPos - prevNode.nodeSize
                                    checkPos = markStart
                                  }
                                  expandedFrom = markStart
                                  existingId = mark.attrs.id
                                }
                              }
                            }
                          }
                        }
                      }

                      // Check after selection - look at the character at `to`
                      const $to = doc.resolve(to)
                      const nodeAfter = $to.nodeAfter
                      if (nodeAfter && nodeAfter.isText && nodeAfter.marks) {
                        const mark = nodeAfter.marks.find(m => m.type === copyHighlightType)
                        if (mark) {
                          // There's a copyHighlight directly after - find its end
                          let markEnd = to + nodeAfter.nodeSize
                          // Keep going forward if there's more copyHighlight
                          let checkPos = markEnd
                          while (checkPos < doc.content.size) {
                            const $check = doc.resolve(checkPos)
                            const nextNode = $check.nodeAfter
                            if (!nextNode || !nextNode.isText) break
                            const nextMark = nextNode.marks?.find(m => m.type === copyHighlightType)
                            if (!nextMark) break
                            markEnd = checkPos + nextNode.nodeSize
                            checkPos = markEnd
                          }
                          expandedTo = markEnd
                          if (!existingId) existingId = mark.attrs.id
                        } else {
                          // Check if it's whitespace and there's copyHighlight after that
                          const textAfter = nodeAfter.text || ''
                          if (/^\s*$/.test(textAfter)) {
                            // It's whitespace - check what's after it
                            const afterWhitespace = to + nodeAfter.nodeSize
                            if (afterWhitespace < doc.content.size) {
                              const $afterWs = doc.resolve(afterWhitespace)
                              const nodeAfterWs = $afterWs.nodeAfter
                              if (nodeAfterWs && nodeAfterWs.isText && nodeAfterWs.marks) {
                                const mark = nodeAfterWs.marks.find(m => m.type === copyHighlightType)
                                if (mark) {
                                  // Include the whitespace in the merge
                                  let markEnd = afterWhitespace + nodeAfterWs.nodeSize
                                  let checkPos = markEnd
                                  while (checkPos < doc.content.size) {
                                    const $check = doc.resolve(checkPos)
                                    const nextNode = $check.nodeAfter
                                    if (!nextNode || !nextNode.isText) break
                                    const nextMark = nextNode.marks?.find(m => m.type === copyHighlightType)
                                    if (!nextMark) break
                                    markEnd = checkPos + nextNode.nodeSize
                                    checkPos = markEnd
                                  }
                                  expandedTo = markEnd
                                  if (!existingId) existingId = mark.attrs.id
                                }
                              }
                            }
                          }
                        }
                      }
                    }

                    // Apply copyHighlight to expanded range
                    const id = existingId || `copy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
                    let collapseTo: number | null = null
                    editor.chain()
                      .focus()
                      .setTextSelection({ from: expandedFrom, to: expandedTo })
                      .unsetCode()  // Remove Codefeld first - mutually exclusive
                      .setMark('copyHighlight', { id })
                      .command(({ tr }) => {
                        const mappedTo = tr.mapping.map(to, 1)
                        tr.setSelection(TextSelection.create(tr.doc, mappedTo))
                        tr.setStoredMarks([])
                        collapseTo = mappedTo
                        return true
                      })
                      .run()
                    forcedCloseUntilRef.current = Date.now() + 300
                    requestAnimationFrame(() => {
                      editor.commands.focus(collapseTo ?? undefined)
                      if (!editor.state.selection.empty) {
                        window.getSelection()?.removeAllRanges()
                      }
                    })
                  } else {
                    // No selection - enable for future typing
                    editor.chain()
                      .focus()
                      .unsetCode()  // Remove Codefeld first - mutually exclusive
                      .toggleCopyHighlight()
                      .run()
                  }
                }
                setTimeout(() => { formattingInProgressRef.current = false }, 150)
                closeAllDropdowns()
                if (shouldCloseToolbar) startClose()
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = copyHighlightActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'rgba(0, 0, 0, 0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = copyHighlightActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'}
              style={{ padding: '4px 8px', border: 'none', background: copyHighlightActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease' }}
            >
              <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
                  <path d="M6 15H5a2 2 0 01-2-2V5a2 2 0 01 2-2h8a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>
              <span>Copy box</span>
            </button>

            {/* Codefeld Mark */}
            <button
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onClick={() => {
                if (!editor) return

                // Check if we're in a heading - headings can't contain code nodes
                const isInHeading = editor.isActive('heading')

                if (isInHeading) {
                  const { selection } = editor.state
                  const hasSelection = !selection.empty

                  const trailingCodeGap = '\u200A'

                  // Freeze toolbar ONLY when selection starts at the beginning of the heading.
                  // In that case the Codefeld becomes the first line, so the toolbar should not jump.
                  const freezeToolbar = (() => {
                    if (!hasSelection) return false
                    const $from = selection.$from
                    let depth = $from.depth
                    while (depth > 0) {
                      const node = $from.node(depth)
                      if (node.type.name === 'heading') {
                        const start = $from.start(depth)
                        return selection.from === start && selection.to > selection.from
                      }
                      depth -= 1
                    }
                    return false
                  })()

                  runFormattingWithStableScroll(() => {
                    editor.commands.command(({ tr, state, dispatch }) => {
                      const { $from } = state.selection
                    const schema = state.schema
                    const paragraphType = schema.nodes.paragraph
                    const headingType = schema.nodes.heading

                    // Find heading block
                    let blockDepth = $from.depth
                    let blockPos = -1
                    let blockNode = null
                    while (blockDepth > 0) {
                      const node = $from.node(blockDepth)
                      if (node.type.name === 'heading') {
                        blockPos = $from.before(blockDepth)
                        blockNode = node
                        break
                      }
                      blockDepth--
                    }

                    if (!blockNode || blockPos < 0) return false

                    const blockStart = $from.start(blockDepth)
                    const blockEnd = $from.end(blockDepth)
                    const headingLevel = blockNode.attrs.level

                    const codeType = schema.nodes.code

                    if (hasSelection) {
                      // Selection in heading: extract selected text to code paragraph
                      const selStart = selection.from
                      const selEnd = selection.to

                      const textBefore = state.doc.textBetween(blockStart, selStart, '', '')
                      const textAfter = state.doc.textBetween(selEnd, blockEnd, '', '')
                      const selectedText = state.doc.textBetween(selStart, selEnd, '', '')

                      const beforeSlice = state.doc.slice(blockStart, selStart)
                      const afterSlice = state.doc.slice(selEnd, blockEnd)

                      const hasTextBefore = textBefore.trim().length > 0
                      const hasTextAfter = textAfter.trim().length > 0

                      tr.delete(blockPos, blockPos + blockNode.nodeSize)

                      let insertPos = blockPos

                      if (hasTextBefore) {
                        const headingBefore = headingType.create({ level: headingLevel }, beforeSlice.content)
                        tr.insert(insertPos, headingBefore)
                        insertPos += headingBefore.nodeSize
                      }

                      // Create paragraph with code node containing selected text
                      const codeNode = codeType.create({}, schema.text(selectedText))
                      const codePara = paragraphType.create({ kind: 'text' }, [codeNode, schema.text(trailingCodeGap)])
                      const codeParaStart = insertPos
                      tr.insert(insertPos, codePara)
                      insertPos += codePara.nodeSize

                      if (hasTextAfter) {
                        const headingAfter = headingType.create({ level: headingLevel }, afterSlice.content)
                        tr.insert(insertPos, headingAfter)
                      }

                      // Keep the caret inside the Codefeld so typing continues there.
                      const codeNodePos = codeParaStart + 1
                      const caretPos = Math.min(codeNodePos + codeNode.nodeSize - 1, tr.doc.content.size)
                      tr.setSelection(TextSelection.create(tr.doc, caretPos))
                    } else {
                      // No selection: split heading at cursor, insert empty code paragraph
                      const cursorPos = $from.pos

                      const textBefore = state.doc.textBetween(blockStart, cursorPos, '', '')
                      const textAfter = state.doc.textBetween(cursorPos, blockEnd, '', '')

                      const beforeSlice = state.doc.slice(blockStart, cursorPos)
                      const afterSlice = state.doc.slice(cursorPos, blockEnd)

                      const hasTextBefore = textBefore.trim().length > 0
                      const hasTextAfter = textAfter.trim().length > 0

                      tr.delete(blockPos, blockPos + blockNode.nodeSize)

                      let insertPos = blockPos

                      if (hasTextBefore) {
                        const headingBefore = headingType.create({ level: headingLevel }, beforeSlice.content)
                        tr.insert(insertPos, headingBefore)
                        insertPos += headingBefore.nodeSize
                      }

                      // Create paragraph with empty code node and a trailing space outside it
                      const emptyCodeNode = codeType.create({})
                      const codePara = paragraphType.create({ kind: 'text' }, [emptyCodeNode, schema.text(trailingCodeGap)])
                      const codeParaStart = insertPos
                      tr.insert(insertPos, codePara)
                      insertPos += codePara.nodeSize

                      if (hasTextAfter) {
                        const headingAfter = headingType.create({ level: headingLevel }, afterSlice.content)
                        tr.insert(insertPos, headingAfter)
                      }

                      // Cursor inside the code node
                      tr.setSelection(TextSelection.create(tr.doc, codeParaStart + 2))
                    }

                    tr.scrollIntoView()
                    if (dispatch) dispatch(tr)
                    return true
                    })
                    editor.commands.focus()
                    closeAllDropdowns()
                  }, freezeToolbar)

                  return
                }

                formattingInProgressRef.current = true

                // Normal case: toggle inline code node
                const enabling = !editor.isActive('code')

                // Save selection BEFORE any editor operations
                const { from, to } = editor.state.selection
                const hadSelection = from !== to

                let chain = editor.chain().focus()

                if (enabling) {
                  chain = chain
                    .unsetLink()
                    .unsetMark('copyHighlight')  // Remove copyHighlight - mutually exclusive
                    .clearTextAppearance()
                }

                if (enabling) {
                  let focusTo: number | null = null
                  chain
                    .setCode()
                    .command(({ tr }) => {
                      focusTo = tr.selection.to
                      return true
                    })
                    .run()
                  forcedCloseUntilRef.current = Date.now() + 300
                  requestAnimationFrame(() => {
                    editor.commands.focus(focusTo ?? undefined)
                    if (!editor.state.selection.empty) {
                      window.getSelection()?.removeAllRanges()
                    }
                  })
                  setTimeout(() => { formattingInProgressRef.current = false }, 150)
                  closeAllDropdowns()
                  if (hadSelection) startClose()
                } else {
                  // Deactivating - keep selection, don't close dropdowns
                  chain
                    .unsetCode()
                    .command(({ tr }) => {
                      // Restore selection after unwrapping code node (must map through tr)
                      if (hadSelection) {
                        const mappedFrom = tr.mapping.map(from, -1)
                        const mappedTo = tr.mapping.map(to, 1)
                        tr.setSelection(TextSelection.create(tr.doc, mappedFrom, mappedTo))
                      }
                      tr.setStoredMarks([])
                      return true
                    })
                    .run()
                  setTimeout(() => { formattingInProgressRef.current = false }, 150)
                  closeAllDropdowns()
                }
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = codeActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'}
              style={{ padding: '4px 8px', border: 'none', background: codeActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease' }}
            >
              <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M8 8l-4 4 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M16 8l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M14 6l-4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <span>Code block</span>
            </button>

            {/* Formelfeld (inline formula) */}
            <button
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onClick={() => {
                if (!editor) return
                // Headings can't contain Formelfeld nodes; split heading into paragraph with Formelfeld
                const isInHeading = editor.isActive('heading')
                if (isInHeading) {
                  const { selection } = editor.state
                  const hasSelection = !selection.empty

                  const freezeToolbar = (() => {
                    if (!hasSelection) return false
                    const $from = selection.$from
                    let depth = $from.depth
                    while (depth > 0) {
                      const node = $from.node(depth)
                      if (node.type.name === 'heading') {
                        const start = $from.start(depth)
                        return selection.from === start && selection.to > selection.from
                      }
                      depth -= 1
                    }
                    return false
                  })()

                  runFormattingWithStableScroll(() => {
                    editor.commands.command(({ tr, state, dispatch }) => {
                      const { $from } = state.selection
                      const schema = state.schema
                      const paragraphType = schema.nodes.paragraph
                      const headingType = schema.nodes.heading
                      const formelFeldType = schema.nodes.formelFeld

                      // Find heading block
                      let blockDepth = $from.depth
                      let blockPos = -1
                      let blockNode: any = null
                      while (blockDepth > 0) {
                        const node = $from.node(blockDepth)
                        if (node.type.name === 'heading') {
                          blockPos = $from.before(blockDepth)
                          blockNode = node
                          break
                        }
                        blockDepth -= 1
                      }

                      if (!blockNode || blockPos < 0 || !paragraphType || !headingType || !formelFeldType) return false

                      const blockStart = $from.start(blockDepth)
                      const blockEnd = $from.end(blockDepth)
                      const headingLevel = blockNode.attrs.level

                      if (hasSelection) {
                        const selStart = state.selection.from
                        const selEnd = state.selection.to
                        const textBefore = state.doc.textBetween(blockStart, selStart, '', '')
                        const textAfter = state.doc.textBetween(selEnd, blockEnd, '', '')
                        const selectedText = state.doc.textBetween(selStart, selEnd, '', '')

                        const beforeSlice = state.doc.slice(blockStart, selStart)
                        const afterSlice = state.doc.slice(selEnd, blockEnd)

                        const hasTextBefore = textBefore.trim().length > 0
                        const hasTextAfter = textAfter.trim().length > 0

                        tr.delete(blockPos, blockPos + blockNode.nodeSize)

                        let insertPos = blockPos
                        if (hasTextBefore) {
                          const headingBefore = headingType.create({ level: headingLevel }, beforeSlice.content)
                          tr.insert(insertPos, headingBefore)
                          insertPos += headingBefore.nodeSize
                        }

                        const formelNode = formelFeldType.create({ formula: selectedText })
                        const formelPara = paragraphType.create({ kind: 'text' }, [formelNode, schema.text(trailingFormelGap)])
                        const formelParaStart = insertPos
                        tr.insert(insertPos, formelPara)
                        insertPos += formelPara.nodeSize

                        if (hasTextAfter) {
                          const headingAfter = headingType.create({ level: headingLevel }, afterSlice.content)
                          tr.insert(insertPos, headingAfter)
                        }

                        const cursorPos = formelParaStart + 1 + formelNode.nodeSize + 1
                        tr.setSelection(TextSelection.create(tr.doc, Math.min(cursorPos, tr.doc.content.size)))
                      } else {
                        const cursorPos = $from.pos
                        const textBefore = state.doc.textBetween(blockStart, cursorPos, '', '')
                        const textAfter = state.doc.textBetween(cursorPos, blockEnd, '', '')

                        const beforeSlice = state.doc.slice(blockStart, cursorPos)
                        const afterSlice = state.doc.slice(cursorPos, blockEnd)

                        const hasTextBefore = textBefore.trim().length > 0
                        const hasTextAfter = textAfter.trim().length > 0

                        tr.delete(blockPos, blockPos + blockNode.nodeSize)

                        let insertPos = blockPos
                        if (hasTextBefore) {
                          const headingBefore = headingType.create({ level: headingLevel }, beforeSlice.content)
                          tr.insert(insertPos, headingBefore)
                          insertPos += headingBefore.nodeSize
                        }

                        const formelNode = formelFeldType.create({ formula: '' })
                        const formelPara = paragraphType.create({ kind: 'text' }, [formelNode, schema.text(trailingFormelGap)])
                        const formelParaStart = insertPos
                        tr.insert(insertPos, formelPara)
                        insertPos += formelPara.nodeSize

                        if (hasTextAfter) {
                          const headingAfter = headingType.create({ level: headingLevel }, afterSlice.content)
                          tr.insert(insertPos, headingAfter)
                        }

                        const nextPos = formelParaStart + 1 + formelNode.nodeSize + 1
                        tr.setSelection(TextSelection.create(tr.doc, Math.min(nextPos, tr.doc.content.size)))
                      }

                      tr.scrollIntoView()
                      if (dispatch) dispatch(tr)
                      return true
                    })
                    editor.commands.focus()
                    closeAllDropdowns()
                  }, freezeToolbar)

                  return
                }

                formattingInProgressRef.current = true

                const { from, to } = editor.state.selection
                const hasSelection = from !== to

                if (hasSelection) {
                  // Grab selected text to use as initial formula
                  const selectedText = editor.state.doc.textBetween(from, to, '', '')
                  let focusTo: number | null = null
                  editor.chain()
                    .focus()
                    .unsetCode()
                    .unsetMark('copyHighlight')
                    .deleteSelection()
                    .insertFormelFeld({ formula: selectedText })
                    .command(({ tr }) => {
                      focusTo = tr.selection.to
                      return true
                    })
                    .run()
                  forcedCloseUntilRef.current = Date.now() + 300
                  requestAnimationFrame(() => {
                    editor.commands.focus(focusTo ?? undefined)
                    if (!editor.state.selection.empty) {
                      window.getSelection()?.removeAllRanges()
                    }
                  })
                } else {
                  // Insert empty formula field at cursor
                  let focusTo: number | null = null
                  editor.chain()
                    .focus()
                    .unsetCode()
                    .unsetMark('copyHighlight')
                    .insertFormelFeld({ formula: '' })
                    .command(({ tr }) => {
                      focusTo = tr.selection.to
                      return true
                    })
                    .run()
                  forcedCloseUntilRef.current = Date.now() + 300
                  requestAnimationFrame(() => {
                    editor.commands.focus(focusTo ?? undefined)
                    if (!editor.state.selection.empty) {
                      window.getSelection()?.removeAllRanges()
                    }
                  })
                }

                setTimeout(() => { formattingInProgressRef.current = false }, 150)
                closeAllDropdowns()
                if (hasSelection) startClose()
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              style={{ padding: '4px 8px', border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease', order: formelFeldOrder }}
            >
              <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <text x="3" y="17" fontFamily="serif" fontSize="16" fontStyle="italic" fill="currentColor">f</text>
                  <text x="11" y="14" fontFamily="serif" fontSize="10" fill="currentColor">(x)</text>
                </svg>
              </div>
              <span>Formula</span>
            </button>

            {/* Divider */}
            <div style={{ height: 1, background: 'rgba(0, 0, 0, 0.06)', margin: '3px 4px' }} />

          {/* Todo List */}
          <button
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onClick={startTodoList}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = todoListActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'}
            style={{ padding: '4px 8px', border: 'none', background: todoListActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease' }}
          >
            <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M9 6h12M9 12h12M9 18h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <rect x="3.5" y="4.5" width="3" height="3" rx="0.6" stroke="currentColor" strokeWidth="1.5"/>
                <rect x="3.5" y="10.5" width="3" height="3" rx="0.6" stroke="currentColor" strokeWidth="1.5"/>
                <rect x="3.5" y="16.5" width="3" height="3" rx="0.6" stroke="currentColor" strokeWidth="1.5"/>
              </svg>
            </div>
            <span>To-do</span>
          </button>

          {/* Numbered List */}
          <button
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onClick={startNumberedList}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = numberedListActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'}
            style={{ padding: '4px 8px', border: 'none', background: numberedListActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease' }}
          >
            <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <text x="4.75" y="7.6" fontSize="7" fontWeight="600" fill="currentColor" textAnchor="middle">1</text>
                <text x="4.75" y="13.6" fontSize="7" fontWeight="600" fill="currentColor" textAnchor="middle">2</text>
                <text x="4.75" y="19.6" fontSize="7" fontWeight="600" fill="currentColor" textAnchor="middle">3</text>
                <path d="M9 6h12M9 12h12M9 18h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
            <span>Numbered list</span>
          </button>

          {/* Bullet List */}
          <button
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onClick={startBulletList}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = bulletListActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'}
            style={{ padding: '4px 8px', border: 'none', background: bulletListActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease' }}
          >
            <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M9 6h12M9 12h12M9 18h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="5" cy="6" r="1.5" fill="currentColor"/><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="5" cy="18" r="1.5" fill="currentColor"/></svg>
            </div>
            <span>Bullets</span>
          </button>

          <div style={{ height: 1, background: 'rgba(0, 0, 0, 0.06)', margin: '3px 4px' }} />

          {/* More Headings (submenu) */}
          <button
            data-more-headings-trigger
            onMouseEnter={(e) => {
              const isMoreHeadingActive = ['h3', 'h4', 'h5', 'h6', 'h7'].includes(currentTextFormat)
              e.currentTarget.style.background = isMoreHeadingActive ? 'rgba(44, 47, 46, 0.1)' : 'rgba(0, 0, 0, 0.06)'
              openMoreHeadings()
            }}
            onMouseLeave={(e) => {
              const isMoreHeadingActive = ['h3', 'h4', 'h5', 'h6', 'h7'].includes(currentTextFormat)
              e.currentTarget.style.background = isMoreHeadingActive ? 'rgba(44, 47, 46, 0.1)' : 'transparent'
              // Don't schedule close here - let the submenu/bridge handle it
            }}
            style={{
              padding: '4px 8px',
              border: 'none',
              background: ['h3', 'h4', 'h5', 'h6', 'h7'].includes(currentTextFormat) ? 'rgba(44, 47, 46, 0.1)' : 'transparent',
              borderRadius: 6,
              cursor: 'default',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              justifyContent: 'space-between',
              color: '#2C2F2E',
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              fontSize: 12,
              transition: 'background 0.15s ease',
              width: '100%',
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>H<sub style={{ fontSize: 8 }}>n</sub></span>
              </div>
              <span>More levels</span>
            </div>
            <svg className={`sub-dropdown-arrow ${showMoreHeadingsDropdown ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none">
              <path d="M15 5l-7 7 7 7" stroke="#888" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {/* Headings */}
          {[2, 1].map(level => (
            <button
              key={level}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onClick={() => {
                if (currentTextFormat === `h${level}`) applyParagraph()
                else applyHeading(level)
              }}
              onMouseEnter={(e) => {
                setShowMoreHeadingsDropdown(false)
                if (currentTextFormat !== `h${level}`) {
                  e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = currentTextFormat === `h${level}` ? 'rgba(44, 47, 46, 0.1)' : 'transparent'
              }}
              style={{ padding: '4px 8px', border: 'none', background: currentTextFormat === `h${level}` ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between', color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, transition: 'background 0.15s ease' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>H<sub style={{ fontSize: 8 }}>{level}</sub></span>
                </div>
                <span>Heading {level}</span>
              </div>
            </button>
          ))}

          {/* Text (Paragraph) */}
          <button
            onClick={() => {
              if (textBlockActiveUi) {
                closeAllDropdowns()
                return
              }
              applyParagraph()
            }}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onMouseEnter={(e) => {
              setShowMoreHeadingsDropdown(false)
              if (!textBlockActiveUi) {
                e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = textBlockActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent'
            }}
            style={{ padding: '4px 8px', border: 'none', background: textBlockActiveUi ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between', color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, transition: 'background 0.15s ease' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>T</span>
              </div>
              <span>Text</span>
            </div>
          </button>
        </div>
          </>
        )
      })()}

      {/* More Headings Submenu (opens to the right of the Text Format dropdown) */}
      {showTextFormatDropdown && showMoreHeadingsDropdown && textFormatButtonRef.current && (() => {
        const wrapperRect = editorWrapper?.getBoundingClientRect() ?? { top: 0, left: 0, bottom: 0 }
        const toolbarRect = toolbarRef.current?.getBoundingClientRect() ?? { left: 0, top: 0, bottom: 0 }
        const tDropdownLeft = toolbarRect.left - wrapperRect.left
        // Calculate openUpward same as T dropdown
        const dropdownHeight = 280
        const spaceBelow = window.innerHeight - toolbarRect.bottom
        const openUpward = spaceBelow < dropdownHeight + 10
        // When opening upward: align bottom of subdropdown with bottom of T dropdown
        // When opening downward: offset so H3 aligns with "Mehr Ebenen" row (~82px from dropdown top)
        const verticalStyle = openUpward
          ? { bottom: (wrapperRect.bottom - toolbarRect.top) + 3 + 80.5 }
          : { top: (toolbarRect.bottom - wrapperRect.top) + 3 + 82 }
        const horizontalOffset = openUpward ? 2 : 3
        return (
        <>
          {/* Hover Bridge between "Mehr Ebenen" button and submenu */}
          <div
            data-dropdown
            onMouseEnter={() => {
              keepHoverDropdownOpen('textFormat')
              openMoreHeadings()
            }}
            onMouseLeave={(e) => {
              const next = e.relatedTarget as Node | null
              const goingToSubmenu = !!(next && moreHeadingsSubmenuRef.current?.contains(next))
              const goingToMain = !!(next && textFormatDropdownRef.current?.contains(next))
              if (goingToSubmenu || goingToMain) return

              scheduleCloseMoreHeadings()
              scheduleHoverClose('textFormat')
            }}
            ref={moreHeadingsBridgeRef}
            style={{
              position: 'absolute',
              ...verticalStyle,
              left: tDropdownLeft + 200 - 10,
              width: 20,
              height: 200,
              background: 'transparent',
              zIndex: 1001,
              pointerEvents: 'auto',
            }}
          />
          <div
            data-dropdown
            onMouseEnter={() => {
              keepHoverDropdownOpen('textFormat')
              openMoreHeadings()
            }}
            onMouseLeave={(e) => {
              const next = e.relatedTarget as Node | null
              const goingToBridge = !!(next && moreHeadingsBridgeRef.current?.contains(next))
              const goingToMain = !!(next && textFormatDropdownRef.current?.contains(next))
              if (goingToBridge || goingToMain) return

              scheduleCloseMoreHeadings()
              scheduleHoverClose('textFormat')
            }}
            className="toolbar-dropdown-glass"
            ref={moreHeadingsSubmenuRef}
            style={{
              position: 'absolute',
              ...verticalStyle,
              left: tDropdownLeft + 200 + horizontalOffset,
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: 6,
              padding: '6px',
              display: 'flex',
              flexDirection: openUpward ? 'column' : 'column-reverse',
              gap: 0,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              zIndex: 1000,
              width: 180,
              transformOrigin: openUpward ? 'center bottom' : 'center top',
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              overflow: 'hidden',
            }}
          >
          {[7, 6, 5, 4, 3].map(level => (
            <button
              key={level}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onClick={() => {
                if (currentTextFormat === `h${level}`) applyParagraph()
                else applyHeading(level)
              }}
              onMouseEnter={(e) => {
                openMoreHeadings()
                keepHoverDropdownOpen('textFormat')
                if (currentTextFormat !== `h${level}`) {
                  e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = currentTextFormat === `h${level}` ? 'rgba(44, 47, 46, 0.1)' : 'transparent'
              }}
              style={{
                padding: '4px 8px',
                border: 'none',
                background: currentTextFormat === `h${level}` ? 'rgba(44, 47, 46, 0.1)' : 'transparent',
                borderRadius: 6,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                justifyContent: 'space-between',
                color: '#2C2F2E',
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontSize: 12,
                transition: 'background 0.15s ease',
                width: '100%',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>H<sub style={{ fontSize: 8 }}>{level}</sub></span>
                </div>
                <span>Heading {level}</span>
              </div>
            </button>
          ))}
        </div>
        </>
      )})()}

      {/* Colors Dropdown */}
      {showColorsDropdown && colorsButtonRef.current && toolbarRef.current && (() => {
        const toolbarRect = toolbarRef.current!.getBoundingClientRect()
        const wrapperRect = editorWrapper?.getBoundingClientRect() || { left: 0, top: 0, bottom: 0 }
        const dropdownHeight = 280
        const spaceBelow = window.innerHeight - toolbarRect.bottom
        const openUpward = spaceBelow < dropdownHeight + 10
        const colorsButtonRect = colorsButtonRef.current!.getBoundingClientRect()
        const colorsDropdownWidth = Math.max(190, toolbarRect.right - colorsButtonRect.left - 1)

        return (
        <>
          {/* Bridge between toolbar button and dropdown */}
          <div
            data-dropdown
            onMouseEnter={() => keepHoverDropdownOpen('colors')}
            onMouseLeave={() => scheduleHoverClose('colors')}
            style={{
              position: 'absolute',
              ...(openUpward
                ? { bottom: (wrapperRect.bottom - toolbarRect.top), height: 3 }
                : { top: (toolbarRect.bottom - wrapperRect.top), height: 3 }
              ),
              left: colorsButtonRect.left - wrapperRect.left,
              width: colorsDropdownWidth + 3,
              background: 'transparent',
              zIndex: 1001,
              pointerEvents: 'auto',
            }}
          />
          <div
            data-dropdown
            onMouseEnter={() => keepHoverDropdownOpen('colors')}
            onMouseLeave={() => scheduleHoverClose('colors')}
            style={{
              position: 'absolute',
              ...(openUpward
                ? { bottom: (wrapperRect.bottom - toolbarRect.top) + 3 }
                : { top: (toolbarRect.bottom - wrapperRect.top) + 3 }
              ),
              left: colorsButtonRect.left - wrapperRect.left - 3,
              width: colorsDropdownWidth,
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: 6,
              padding: '10px',
              display: 'flex',
              flexDirection: openUpward ? 'column' : 'column-reverse',
              gap: 10,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              zIndex: 1000,
              transformOrigin: openUpward ? 'center bottom' : 'center top',
            opacity: 0,
            transform: 'scale(0.96)',
            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
          }}
        >
          {/* Effekte Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11, color: '#666', fontWeight: 500, fontFamily: 'Satoshi, Inter Variable, system-ui', padding: '0 2px' }}>
            Effects
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {/* No effect button */}
            {(() => {
              const active = !currentTextEffect || currentTextEffect === ''
              return (
                <button
                  onClick={() => editor?.chain().focus().unsetTextEffect().run()}
                  style={{
                    width: 16,
                    height: 16,
                    minWidth: 16,
                    minHeight: 16,
                    flex: '0 0 16px',
                    padding: 0,
                    margin: 0,
                    boxSizing: 'content-box',
                    border: '1px solid #e0e0e0',
                    outline: active ? '2px solid #2C2F2E' : 'none',
                    outlineOffset: -1,
                    background: '#fff',
                    borderRadius: active ? '2px' : '50%',
                    cursor: 'pointer',
                    transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderRadius = '2px'
                    showColorEffectTooltip(e.currentTarget, EFFECT_TOOLTIP_LABELS.none)
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.borderRadius = '50%'
                    hideColorEffectTooltip()
                  }}
                  aria-label="No effect"
                >
                  {/* Static "A" text icon */}
                  <span style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#666',
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    lineHeight: 1,
                  }}>A</span>
                </button>
              )
            })()}
            {(() => {
              const active = currentTextEffect === 'pulse'
              return (
                <button
                  onClick={() => toggleTextEffect('pulse')}
                  style={{
                    width: 16,
                    height: 16,
                    minWidth: 16,
                    minHeight: 16,
                    flex: '0 0 16px',
                    border: '1px solid #e0e0e0',
                    outline: active ? '2px solid #2C2F2E' : 'none',
                    outlineOffset: -1,
                    background: '#fff',
                    borderRadius: active ? '2px' : '50%',
                    cursor: 'pointer',
                    transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderRadius = '2px'
                    showColorEffectTooltip(e.currentTarget, EFFECT_TOOLTIP_LABELS.pulse)
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.borderRadius = '50%'
                    hideColorEffectTooltip()
                  }}
                  aria-label="Pulse"
                >
                  {/* A with pulse effect */}
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#2C2F2E',
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    animation: 'pulsePreview 2s ease-in-out infinite',
                  }}>A</span>
                  {/* Play indicator - slightly cut off */}
                  <div style={{
                    position: 'absolute',
                    bottom: -1,
                    right: -1,
                    width: 10,
                    height: 10,
                    background: 'rgba(0,0,0,0.5)',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <svg width="5" height="5" viewBox="0 0 10 10" fill="white">
                      <polygon points="2,1 2,9 9,5" />
                    </svg>
                  </div>
                </button>
              )
            })()}
            {(() => {
              const active = currentTextEffect === 'rainbow'
              return (
                <button
                  onClick={() => toggleTextEffect('rainbow')}
                  style={{
                    width: 16,
                    height: 16,
                    minWidth: 16,
                    minHeight: 16,
                    flex: '0 0 16px',
                    border: '1px solid #e0e0e0',
                    outline: active ? '2px solid #2C2F2E' : 'none',
                    outlineOffset: -1,
                    background: '#fff',
                    borderRadius: active ? '2px' : '50%',
                    cursor: 'pointer',
                    transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderRadius = '2px'
                    showColorEffectTooltip(e.currentTarget, EFFECT_TOOLTIP_LABELS.rainbow)
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.borderRadius = '50%'
                    hideColorEffectTooltip()
                  }}
                  aria-label="Rainbow"
                >
                  {/* A with rainbow effect */}
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    background: 'linear-gradient(90deg, #ff6b6b, #feca57, #48dbfb, #ff9ff3, #54a0ff, #5f27cd, #ff6b6b, #feca57, #48dbfb)',
                    backgroundSize: '200% 100%',
                    backgroundClip: 'text',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    animation: 'rainbowPreview 3s linear infinite',
                  }}>A</span>
                  {/* Play indicator - slightly cut off */}
                  <div style={{
                    position: 'absolute',
                    bottom: -1,
                    right: -1,
                    width: 10,
                    height: 10,
                    background: 'rgba(0,0,0,0.5)',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <svg width="5" height="5" viewBox="0 0 10 10" fill="white">
                      <polygon points="2,1 2,9 9,5" />
                    </svg>
                  </div>
                </button>
              )
            })()}
            {(() => {
              const active = currentTextEffect === 'shake'
              return (
                <button
                  onClick={() => toggleTextEffect('shake')}
                  style={{
                    width: 16,
                    height: 16,
                    minWidth: 16,
                    minHeight: 16,
                    flex: '0 0 16px',
                    border: '1px solid #e0e0e0',
                    outline: active ? '2px solid #2C2F2E' : 'none',
                    outlineOffset: -1,
                    background: '#fff',
                    borderRadius: active ? '2px' : '50%',
                    cursor: 'pointer',
                    transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderRadius = '2px'
                    showColorEffectTooltip(e.currentTarget, EFFECT_TOOLTIP_LABELS.shake)
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.borderRadius = '50%'
                    hideColorEffectTooltip()
                  }}
                  aria-label="Shake"
                >
                  {/* A with shake effect */}
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#2C2F2E',
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    animation: 'shakePreview 2s ease-in-out infinite',
                    position: 'relative',
                  }}>A</span>
                  {/* Play indicator - slightly cut off */}
                  <div style={{
                    position: 'absolute',
                    bottom: -1,
                    right: -1,
                    width: 10,
                    height: 10,
                    background: 'rgba(0,0,0,0.5)',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <svg width="5" height="5" viewBox="0 0 10 10" fill="white">
                      <polygon points="2,1 2,9 9,5" />
                    </svg>
                  </div>
                </button>
              )
            })()}
          </div>
          </div>

          <div style={{ height: 1, background: 'rgba(0,0,0,0.08)' }} />

          {/* Hintergrundfarbe Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11, color: '#666', fontWeight: 500, fontFamily: 'Satoshi, Inter Variable, system-ui', padding: '0 2px' }}>
            Background color
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {PASTEL_COLORS.map((c) => {
              // Default background is transparent (none) - show as selected if no bg set
              const isSelected = c === 'transparent'
                ? !currentTextBg || currentTextBg === ''
                : currentTextBg && normalizeColor(currentTextBg) === normalizeColor(c)
              return (
                <button
                  key={`bg-${c}`}
                  onClick={() => applyTextBackground(c)}
                  style={{
                    width: 16,
                    height: 16,
                    minWidth: 16,
                    minHeight: 16,
                    flex: '0 0 16px',
                    border: '1px solid #e0e0e0',
                    outline: isSelected ? '2px solid #2C2F2E' : 'none',
                    outlineOffset: -1,
                    background: c === 'transparent' ? '#fff' : c,
                    borderRadius: isSelected ? '2px' : '50%',
                    cursor: 'pointer',
                    transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderRadius = '2px'
                    const normalizedColor = c === 'transparent' ? 'transparent' : normalizeColor(c)
                    const label = BG_COLOR_TOOLTIP_LABELS[normalizedColor] || c.toUpperCase()
                    showColorEffectTooltip(e.currentTarget, c === 'transparent' ? label : `Hintergrund: ${label}`)
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.borderRadius = '50%'
                    hideColorEffectTooltip()
                  }}
                  aria-label={c === 'transparent' ? 'No background' : `Background color ${c}`}
                >
                  {c === 'transparent' && (
                    <div style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      width: '80%',
                      height: 1.5,
                      background: '#b7b7b7',
                      transform: 'translate(-50%, -50%) rotate(-45deg)',
                    }} />
                  )}
                </button>
              )
            })}
          </div>
          </div>

          <div style={{ height: 1, background: 'rgba(0,0,0,0.08)' }} />

          {/* Textfarbe Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11, color: currentTextEffect === 'rainbow' ? '#b7b7b7' : '#666', fontWeight: 500, fontFamily: 'Satoshi, Inter Variable, system-ui', padding: '0 2px' }}>
            Text color {currentTextEffect === 'rainbow' && <span style={{ fontSize: 10, fontWeight: 400 }}>(Rainbow aktiv)</span>}
          </div>
          <div
            style={{ display: 'flex', gap: 4, position: 'relative' }}
            onMouseEnter={(e) => {
              if (currentTextEffect === 'rainbow') {
                const rect = e.currentTarget.getBoundingClientRect()
                setRainbowTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 6 })
              }
            }}
            onMouseLeave={() => setRainbowTooltip({ show: false })}
          >
            {NUMBER_COLORS.map((c) => {
              // Default text color is black (#2C2F2E), so if no color is set, black should be selected
              const isSelected = currentTextColor ? normalizeColor(currentTextColor) === normalizeColor(c) : c === '#2C2F2E'
              const isDisabled = currentTextEffect === 'rainbow'
              return (
                <button
                  key={`tc-${c}`}
                  onClick={() => !isDisabled && applyTextColor(c)}
                  disabled={isDisabled}
                  style={{
                    width: 16,
                    height: 16,
                    minWidth: 16,
                    minHeight: 16,
                    flex: '0 0 16px',
                    border: '1px solid #e0e0e0',
                    outline: isSelected && !isDisabled ? '2px solid #2C2F2E' : 'none',
                    outlineOffset: -1,
                    background: c,
                    borderRadius: isSelected && !isDisabled ? '2px' : '50%',
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                    transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                    opacity: isDisabled ? 0.4 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (!isDisabled) {
                      e.currentTarget.style.borderRadius = '2px'
                      const normalizedColor = normalizeColor(c)
                      const label = TEXT_COLOR_TOOLTIP_LABELS[normalizedColor] || c.toUpperCase()
                      showColorEffectTooltip(e.currentTarget, label)
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected && !isDisabled) e.currentTarget.style.borderRadius = '50%'
                    hideColorEffectTooltip()
                  }}
                  aria-label={`Text color ${c}`}
                />
              )
            })}
          </div>
          </div>
        </div>
        </>
      )})()}

      {/* Alignment Dropdown */}
      {showAlignmentDropdown && alignmentButtonRef.current && toolbarRef.current && (() => {
        const toolbarRect = toolbarRef.current!.getBoundingClientRect()
        const wrapperRect = editorWrapper?.getBoundingClientRect() || { left: 0, top: 0, bottom: 0 }
        const dropdownHeight = 100
        const spaceBelow = window.innerHeight - toolbarRect.bottom
        const openUpward = spaceBelow < dropdownHeight + 10
        const alignmentButtonRect = alignmentButtonRef.current!.getBoundingClientRect()

        return (
        <>
          {/* Bridge between toolbar button and dropdown */}
          <div
            data-dropdown
            onMouseEnter={() => keepHoverDropdownOpen('alignment')}
            onMouseLeave={() => scheduleHoverClose('alignment')}
            style={{
              position: 'absolute',
              ...(openUpward
                ? { bottom: (wrapperRect.bottom - toolbarRect.top), height: 3 }
                : { top: (toolbarRect.bottom - wrapperRect.top), height: 3 }
              ),
              left: alignmentButtonRect.left - wrapperRect.left,
              width: alignmentButtonRect.width + 100,
              background: 'transparent',
              zIndex: 1001,
              pointerEvents: 'auto',
            }}
          />
          <div
            data-dropdown
            onMouseEnter={() => keepHoverDropdownOpen('alignment')}
            onMouseLeave={() => scheduleHoverClose('alignment')}
            style={{
              position: 'absolute',
              ...(openUpward
                ? { bottom: (wrapperRect.bottom - toolbarRect.top) + 3 }
                : { top: (toolbarRect.bottom - wrapperRect.top) + 3 }
              ),
              left: alignmentButtonRect.left - wrapperRect.left - 5,
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: '1px solid rgba(0, 0, 0, 0.12)',
              borderRadius: 6,
              padding: '6px',
              display: 'flex',
              flexDirection: openUpward ? 'column' : 'column-reverse',
              gap: 0,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              zIndex: 1000,
              width: 150,
              transformOrigin: openUpward ? 'center bottom' : 'center top',
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              overflow: 'hidden',
            }}
          >
            {((openUpward ? ['left', 'center', 'right'] : ['right', 'center', 'left']) as ('left' | 'center' | 'right')[]).map(align => (
              <button
                key={align}
                onClick={() => applyAlignment(align)}
                onMouseEnter={(e) => {
                  if (currentAlignment !== align) {
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = currentAlignment === align ? 'rgba(44, 47, 46, 0.1)' : 'transparent'
                }}
                style={{ padding: '4px 8px', border: 'none', background: currentAlignment === align ? 'rgba(44, 47, 46, 0.1)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui', fontSize: 12, fontWeight: 400, textAlign: 'left', transition: 'background 0.15s ease', width: '100%' }}
              >
                <div style={{ width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    {align === 'left' && <path d="M3 6h18M3 12h12M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                    {align === 'center' && <path d="M3 6h18M6 12h12M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                    {align === 'right' && <path d="M3 6h18M9 12h12M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                  </svg>
                </div>
                <span>{align === 'left' ? 'Align left' : align === 'center' ? 'Center' : 'Align right'}</span>
              </button>
            ))}
          </div>
        </>
      )})()}

      {/* Emoji Picker */}
      {showEmojiPicker && (
        <div
          data-emoji-picker
          onMouseEnter={() => keepHoverDropdownOpen('emoji')}
          onMouseLeave={() => scheduleHoverClose('emoji')}
          style={{
            position: 'fixed',
            bottom: 24 + 56,
            left: 'calc(50% - var(--scrollbar-compensation) / 2)',
            transformOrigin: 'center bottom',
            transform: 'translateX(-50%) scale(0.96)',
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: '1px solid rgba(0, 0, 0, 0.12)',
            borderRadius: 6,
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
            zIndex: 1000,
            width: 320,
            opacity: 0,
            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            userSelect: 'none',
          }}
        >
          <input
            id="toolbar-emoji-search"
            type="text"
            value={emojiSearchQuery}
            onChange={(e) => setEmojiSearchQuery(e.target.value)}
            placeholder="Search emoji..."
            style={{ width: '100%', height: 32, padding: '0 10px', fontSize: 14, fontFamily: 'Satoshi, Inter Variable, system-ui', border: '1px solid rgba(0, 0, 0, 0.12)', borderRadius: 6, outline: 'none', color: '#2C2F2E', background: 'rgba(255, 255, 255, 0.5)' }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4, maxHeight: 200, overflowY: 'auto', padding: '4px 0' }}>
            {showRecentInSmileys && (
              <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600, color: '#444', padding: '0 4px', marginBottom: 3 }}>
                Recent
              </div>
            )}

            {showRecentInSmileys && recentEmojis.map((emoji: string, i: number) => (
              <button
                key={`recent-${emoji}-${i}`}
                onClick={() => insertEmoji(emoji)}
                aria-label={getEmojiTooltipLabel(emoji)}
                onMouseEnter={(e) => {
                  showEmojiTooltip(e.currentTarget, getEmojiTooltipLabel(emoji))
                  showEmojiInlineTooltip(`recent-${emoji}-${i}`, getEmojiTooltipLabel(emoji))
                  e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                }}
                onMouseMove={(e) => {
                  showEmojiTooltip(e.currentTarget, getEmojiTooltipLabel(emoji))
                  e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                }}
                onMouseLeave={(e) => {
                  setEmojiTabTooltip(null)
                  hideEmojiInlineTooltip(`recent-${emoji}-${i}`)
                  e.currentTarget.style.background = 'transparent'
                }}
                style={{ width: 30, height: 30, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, padding: 0, transition: 'background 0.15s ease', position: 'relative', overflow: 'visible' }}
              >
                {emoji}
                {emojiInlineTooltip?.key === `recent-${emoji}-${i}` && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: 'calc(100% + 4px)',
                      transform: 'translateX(-50%)',
                      background: '#2C2F2E',
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 500,
                      fontFamily: 'Satoshi, Inter Variable, system-ui',
                      padding: '4px 8px',
                      borderRadius: 4,
                      whiteSpace: 'nowrap',
                      zIndex: 2147483640,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                      pointerEvents: 'none',
                    }}
                  >
                    {emojiInlineTooltip.text}
                  </div>
                )}
              </button>
            ))}

            {showRecentInSmileys && (
              <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600, color: '#444', padding: '2px 4px 0', marginTop: 2, marginBottom: 3 }}>
                People
              </div>
            )}

            {categoryEmojisWithoutRecent.map((emoji: string, i: number) => {
              const displayEmoji = resolveEmojiWithSkinTone(emoji)
              return (
                <button
                  key={`${emoji}-${i}`}
                  onClick={() => insertEmoji(emoji)}
                  aria-label={getEmojiTooltipLabel(displayEmoji)}
                  onMouseEnter={(e) => {
                    showEmojiTooltip(e.currentTarget, getEmojiTooltipLabel(displayEmoji))
                    showEmojiInlineTooltip(`cat-${emoji}-${i}`, getEmojiTooltipLabel(displayEmoji))
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                  }}
                  onMouseMove={(e) => {
                    showEmojiTooltip(e.currentTarget, getEmojiTooltipLabel(displayEmoji))
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                  }}
                  onMouseLeave={(e) => {
                    setEmojiTabTooltip(null)
                    hideEmojiInlineTooltip(`cat-${emoji}-${i}`)
                    e.currentTarget.style.background = 'transparent'
                  }}
                  style={{ width: 30, height: 30, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, padding: 0, transition: 'background 0.15s ease', position: 'relative', overflow: 'visible' }}
                >
                  {displayEmoji}
                  {emojiInlineTooltip?.key === `cat-${emoji}-${i}` && (
                    <div
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: 'calc(100% + 4px)',
                        transform: 'translateX(-50%)',
                        background: '#2C2F2E',
                        color: '#fff',
                        fontSize: 10,
                        fontWeight: 500,
                        fontFamily: 'Satoshi, Inter Variable, system-ui',
                        padding: '4px 8px',
                        borderRadius: 4,
                        whiteSpace: 'nowrap',
                        zIndex: 2147483640,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                        pointerEvents: 'none',
                      }}
                    >
                      {emojiInlineTooltip.text}
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4, borderTop: '1px solid rgba(0, 0, 0, 0.08)', paddingTop: 8 }}>
            {EMOJI_CATEGORY_TABS.map((cat: { id: string; icon: string; title: string }) => (
              <button
                key={cat.id}
                onClick={() => { setEmojiCategory(cat.id); setEmojiSearchQuery('') }}
                aria-label={cat.title}
                onMouseEnter={(e) => {
                  showEmojiTooltip(e.currentTarget, cat.title)
                  showEmojiInlineTooltip(`tab-${cat.id}`, cat.title)
                  if (emojiCategory !== cat.id) {
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                  }
                }}
                onMouseMove={(e) => {
                  showEmojiTooltip(e.currentTarget, cat.title)
                }}
                onMouseLeave={(e) => {
                  setEmojiTabTooltip(null)
                  hideEmojiInlineTooltip(`tab-${cat.id}`)
                  e.currentTarget.style.background = emojiCategory === cat.id ? 'rgba(0, 0, 0, 0.08)' : 'transparent'
                }}
                style={{ width: '100%', height: 30, padding: 0, border: 'none', background: emojiCategory === cat.id ? 'rgba(0, 0, 0, 0.08)' : 'transparent', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, transition: 'background 0.15s ease', position: 'relative', overflow: 'visible' }}
              >
                {cat.icon}
                {emojiInlineTooltip?.key === `tab-${cat.id}` && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: 'calc(100% + 4px)',
                      transform: 'translateX(-50%)',
                      background: '#2C2F2E',
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 500,
                      fontFamily: 'Satoshi, Inter Variable, system-ui',
                      padding: '4px 8px',
                      borderRadius: 4,
                      whiteSpace: 'nowrap',
                      zIndex: 2147483640,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                      pointerEvents: 'none',
                    }}
                  >
                    {emojiInlineTooltip.text}
                  </div>
                )}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {EMOJI_SKIN_TONE_OPTIONS.map((tone) => (
              <button
                key={`toolbar-tone-${tone.value}`}
                type="button"
                onClick={() => setEmojiSkinTone(tone.value)}
                aria-label={`Skin tone ${tone.label}`}
                onMouseEnter={(e) => {
                  showEmojiTooltip(e.currentTarget, `Skin tone ${tone.label}`)
                  if (emojiSkinTone !== tone.value) {
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
                  }
                }}
                onMouseMove={(e) => {
                  showEmojiTooltip(e.currentTarget, `Skin tone ${tone.label}`)
                }}
                onMouseLeave={(e) => {
                  setEmojiTabTooltip(null)
                  e.currentTarget.style.background = emojiSkinTone === tone.value ? 'rgba(0, 0, 0, 0.08)' : 'transparent'
                }}
                style={{
                  width: 24,
                  height: 24,
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  background: emojiSkinTone === tone.value ? 'rgba(0, 0, 0, 0.08)' : 'transparent',
                  transition: 'background 0.15s ease',
                }}
              >
                {tone.preview}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Link Input */}
      {showLinkInput && editorWrapper && typeof document !== 'undefined' &&
        createPortal(
        <>
          {/* Fake selection highlight container - managed via DOM for instant scroll response */}
          <div ref={linkSelectionRectsRef} style={{ pointerEvents: 'none' }} />

          {/* Tooltip for disabled confirm button (Countdown-style, via portal) */}
          {linkConfirmTooltip.show &&
            createPortal(
              <div
                style={{
                  position: 'fixed',
                  left: linkConfirmTooltip.x,
                  top: linkConfirmTooltip.y,
                  transform: 'translate(-50%, -100%)',
                  background: '#2C2F2E',
                  color: '#fff',
                  fontSize: 10,
                  fontFamily: 'Satoshi, Inter Variable, system-ui',
                  fontWeight: 400,
                  padding: '4px 8px',
                  borderRadius: 4,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                  zIndex: 100001,
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                {linkConfirmTooltip.message}
              </div>,
              document.body
            )}

        <div
          ref={linkInputRef}
          data-link-input
          style={{
            position: 'absolute',
            top: toolbarPosition ? toolbarPosition.y : 0,
            left: toolbarPosition ? toolbarPosition.x : 0,
            transform: 'translateX(-50%) translateY(-100%)',
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: '1px solid rgba(0, 0, 0, 0.12)',
            borderRadius: 6,
            overflow: 'hidden',
            padding: '0px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            zIndex: 1000,
            opacity: 0,
            animation: 'linkFadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            height: 34,
            maxWidth: '320px',
          }}
        >
          {/* Link icon */}
          <div style={{ color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 14, height: 14 }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 8a2.5 2.5 0 0 0 3.5.4l1.5-1.5a2.5 2.5 0 0 0-3.5-3.5L6.5 4.4" />
              <path d="M8 6a2.5 2.5 0 0 0-3.5-.4L3 7.1a2.5 2.5 0 0 0 3.5 3.5l1-1" />
            </svg>
          </div>

          <input
            id="toolbar-link-input"
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && isValidUrl(linkUrl)) applyLink()
              else if (e.key === 'Escape') closeHoverDropdown('link')
            }}
            placeholder="URL eingeben..."
            autoFocus={true}
            style={{
              flex: 1,
              padding: '0',
              border: 'none',
              outline: 'none',
              boxShadow: 'none',
              fontSize: 12,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              maxWidth: '180px',
              color: '#666',
              background: 'transparent'
            }}
          />

          {/* Divider */}
          <div style={{ width: '1px', height: '14px', background: '#e0e0e0', flexShrink: 0 }} />

          <div
            style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 2 }}
            onMouseEnter={() => {
              if (isValidUrl(linkUrl)) return
              const el = document.getElementById('toolbar-link-confirm')
              if (!el) return
              const rect = el.getBoundingClientRect()

              const message = (linkUrl ?? '').trim() === '' ? 'Enter link' : 'Invalid link'
              setLinkConfirmTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 6, message })
            }}
            onMouseLeave={() => setLinkConfirmTooltip({ show: false })}
          >
            <button
              id="toolbar-link-confirm"
              onClick={applyLink}
              disabled={!isValidUrl(linkUrl)}
              style={{
                padding: '4px 8px',
                border: 'none',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 500,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                cursor: isValidUrl(linkUrl) ? 'pointer' : 'not-allowed',
                background: isValidUrl(linkUrl) ? '#2C2F2E' : '#e0e0e0',
                color: isValidUrl(linkUrl) ? '#fff' : '#888',
                transition: '0.15s ease',
                height: '22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              OK
            </button>
          </div>

          <button
            onClick={() => {
              setLinkConfirmTooltip({ show: false })
              // Store selection before clearing state
              const selToRestore = linkSelection

              // Clear DOM selection rects first
              if (linkSelectionRectsRef.current) {
                linkSelectionRectsRef.current.innerHTML = ''
              }

              // Clear state
              setShowLinkInput(false)
              setLinkAutoFocus(false)
              setLinkUrl('')
              setLinkSelection(null)

              // Restore original selection AFTER clearing state (in next tick)
              if (editor && selToRestore) {
                setTimeout(() => {
                  editor.commands.setTextSelection({ from: selToRestore.from, to: selToRestore.to })
                  editor.commands.focus()
                }, 0)
              }
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(0,0,0,0.06)'
              const rect = e.currentTarget.getBoundingClientRect()
              setLinkConfirmTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 6, message: 'Cancel' })
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent'
              setLinkConfirmTooltip({ show: false })
            }}
            style={{
              width: '22px',
              height: '22px',
              border: 'none',
              background: 'transparent',
              borderRadius: '4px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#666',
              padding: 0,
              transition: 'background 0.15s ease'
            }}
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.5 3.5L3.5 10.5M3.5 3.5l7 7" />
            </svg>
          </button>
        </div>
        </>,
        editorWrapper
      )}

      {rainbowTooltip.show && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: rainbowTooltip.x,
              top: rainbowTooltip.y - 6,
              transform: 'translate(-50%, -100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: 11,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              fontWeight: 400,
              padding: '6px 10px',
              borderRadius: 6,
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              zIndex: 100001,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              opacity: 0,
              animation: 'tooltipFadeIn 100ms ease forwards',
            }}
          >
            Text color disabled with Rainbow
          </div>,
          document.body
        )}

      {colorEffectTooltip.show && typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: colorEffectTooltip.x,
              top: colorEffectTooltip.y - 6,
              transform: 'translate(-50%, -100%)',
              background: '#2C2F2E',
              color: '#fff',
              fontSize: 11,
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              fontWeight: 400,
              padding: '6px 10px',
              borderRadius: 6,
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
              zIndex: 100001,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              opacity: 1,
            }}
          >
            {colorEffectTooltip.text}
          </div>,
          document.body
        )}



      <style>{`
        .toolbar-dropdown-trigger .dropdown-arrow {
          cursor: pointer;
        }

        .toolbar-dropdown-trigger:hover,
        .toolbar-dropdown-trigger.open {
          background: rgba(0, 0, 0, 0.06);
          border-radius: 6px;
        }

        .cs-color-swatch,
        .cs-effect-chip {
          border-radius: 999px;
          transition:
            border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1),
            background 0.15s ease,
            border-color 0.15s ease;
        }

        .cs-color-swatch:hover,
        .cs-effect-chip:hover {
          border-radius: 2px;
        }
      `}</style>
    </>
  )

  // Don't render anything on server - toolbar uses client-only APIs like getBoundingClientRect
  if (typeof window === 'undefined') return null
  if (!editorWrapper) return null
  return createPortal(toolbarTree, editorWrapper)
}
