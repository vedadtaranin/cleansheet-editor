import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { EMOJI_CATEGORIES, getEmojiDisplayName, EMOJI_SKIN_TONE_OPTIONS, applyEmojiSkinTone, emojiSupportsSkinTone, EMOJI_VERSION_MAP, type EmojiSkinTone } from './emoji-constants'

interface CommentMarginBoxProps {
  isOpen: boolean
  anchor: { top: number; left: number } | null
  selectionText: string
  debugId?: string
  initialComments?: CommentEntry[]
  onCommentsChange?: (comments: CommentEntry[]) => void
  onCancel: () => void
  onSubmit: (value: string) => void
  onHeightChange?: (height: number) => void
  isMoving?: boolean
  /** If provided, shows a minimize button that calls this callback (used for mini mode) */
  onMinimize?: () => void
  /** If true, don't auto-focus the textarea when opening */
  skipInitialFocus?: boolean
  skipInitialFocusOnNew?: boolean
  /** If true, skip the initial fade-in animation (used when rendered in portal) */
  skipAnimation?: boolean
  /** If true, use static positioning (parent handles position) */
  useStaticPosition?: boolean
  /** If true, box is shown as modal in center - use higher z-index and styled reply button */
  isModal?: boolean
  /** If true, start box expanded (not collapsed) even with existing comments */
  initialExpanded?: boolean
  /** If true, box is in fade-out transition - hide hover effects like reply button */
  isInvisible?: boolean
  /** Called when box becomes active (textarea open) or inactive */
  onActiveChange?: (isActive: boolean) => void
  /** Called when hover state changes */
  onHoverChange?: (isHovering: boolean) => void
  /** If true, show shadow on box (triggered by text highlight from cursor/selection) */
  isTextHighlighted?: boolean
}

type CommentPriority = 'normal' | 'important' | 'critical'

export type CommentAttachment = {
  name: string
  type: string
  url: string
}

export type CommentEntry = {
  text: string
  attachments?: CommentAttachment[]
  attachment?: CommentAttachment
  createdAt: number
}

type ReactionPickerPosition = {
  direction: 'up' | 'down'
  top?: number
  bottom?: number
  left?: number
  right?: number
}

// Helper function to format relative time
const formatRelativeTime = (timestamp: number, now: number): string => {
  const diffMs = now - timestamp
  const diffMin = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  const diffYears = Math.floor(diffDays / 365)

  if (diffMin < 3) return 'Just now'
  if (diffMin < 60) return `${diffMin} Minutes`
  if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? 'Hour' : 'Hours'}`
  if (diffDays < 365) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'}`
  return `${diffYears} ${diffYears === 1 ? 'year' : 'years'}`
}

const PRIORITY_OPTIONS: Array<{ value: CommentPriority; label: string; color: string }> = [
  { value: 'normal', label: 'Normal', color: '#b7b7b7' },
  { value: 'important', label: 'Important', color: '#f59e0b' },
  { value: 'critical', label: 'Critical', color: '#ef4444' },
]

const PINNED_REACTION_EMOJIS: string[] = [
  '👍',
  '❤️',
  '😂',
  '😮',
  '😢',
  '😡',
  '🥰',
  '😘',
  '😆',
  '😁',
  '🙂',
  '😉',
  '😇',
  '🤗',
  '😜',
  '😋',
  '🤩',
  '👏',
  '🙌',
  '🎉',
  '🔥',
  '😍',
  '🙏',
  '🤝',
  '🤞',
  '🤟',
  '🤘',
  '🤙',
  '✅',
  '❌',
  '⚠️',
  '❗️',
  '❓',
  '💯',
  '💡',
  '👀',
  '🤔',
  '😅',
  '🤣',
  '😎',
  '🥳',
  '🤯',
  '🥺',
  '😬',
  '😴',
  '😱',
  '🙃',
  '😐',
  '😑',
  '😭',
  '😤',
  '😪',
  '😵‍💫',
  '🤒',
  '🤕',
  '😷',
  '🤢',
  '🤮',
  '🤧',
  '🤠',
  '😈',
  '👻',
  '💀',
  '🤖',
  '🤍',
  '🖤',
  '💙',
  '💚',
  '💛',
  '🧡',
  '💜',
  '💗',
  '💓',
  '💖',
  '💘',
  '💔',
  '⭐️',
  '🌟',
  '✨',
  '💫',
  '🚀',
  '🎯',
  '🏁',
  '🏆',
  '🎁',
  '🎈',
  '🫡',
  '🫶',
  '👋',
  '👌',
  '👎',
  '👉',
  '👈',
  '👆',
  '👇',
  '✍️',
  '📝',
  '📌',
  '📎',
  '🔗',
  '🔔',
  '🔒',
  '🔓',
  // Animals
  '🐶',
  '🐱',
  '🐭',
  '🐹',
  '🐰',
  '🦊',
  '🐻',
  '🐼',
  '🐨',
  '🐯',
  '🦁',
  '🐮',
  '🐷',
  '🐸',
  '🐵',
  '🐔',
  '🐧',
  '🐦',
  '🦆',
  '🦅',
  '🦉',
  '🦇',
  '🐺',
  '🐗',
  '🐴',
  '🦄',
  '🐝',
  '🪲',
  '🦋',
  '🐌',
  '🐞',
  '🐜',
  '🪱',
  '🕷️',
  '🦂',
  '🐢',
  '🐍',
  '🦎',
  '🦖',
  '🦕',
  '🐙',
  '🦑',
  '🦀',
  '🐡',
  '🐠',
  '🐟',
  '🐬',
  '🐳',
  '🦈',
  // Plants / Nature
  '🌱',
  '🌿',
  '☘️',
  '🍀',
  '🪴',
  '🌵',
  '🌾',
  '🌳',
  '🌲',
  '🌴',
  '🌸',
  '🌹',
  '🥀',
  '🌺',
  '🌻',
  '🌼',
  '🍄',
  '🤷‍♂️',
  '🤷‍♀️',
]

// Build the full emoji array (used for resolving skin tones etc.)
const ALL_REACTION_EMOJIS: string[] = (() => {
  const fromDb = Object.entries(EMOJI_CATEGORIES)
    .filter(([category]) => category !== 'recent')
    .flatMap(([, items]) => items)
  return Array.from(new Set([...PINNED_REACTION_EMOJIS, ...fromDb]))
})()

// Curated reaction emoji set (hardcoded to prevent index drift)
const CURATED_REACTION_EMOJIS: string[] = [
  // Faces: happy / positive
  '😀', '😃', '😁', '😂', '🤣', '😅', '😆', '🙂',
  '😉', '😇', '😍', '🥰', '😘', '😋', '😎', '🤩',
  // Faces: playful / thinking / neutral
  '🤔', '😏', '🥳', '🙃', '🤗', '😜', '😬', '😐',
  // Faces: shocked / negative
  '😮', '🤯', '😱', '😵‍💫', '😶‍🌫️', '😭', '😢', '😡',
  '😤', '🥺',
  // Hands & gestures
  '👍', '🙏', '👌', '👏', '✍️', '🤝', '👀', '🙌',
  '🤞',
  // Symbols & objects
  '❤️', '✅', '❌', '❗️', '❓', '💯', '🔥', '🎉',
  '💡', '⭐️', '🚀', '🎯', '🏆', '📌',
  // Animals & nature
  '🐶', '🐱', '🦊', '🐻', '🐼', '🐧', '🌸',
]

// Detect max supported emoji version via canvas (same approach as title picker)
const detectMaxEmojiVersion = (): number => {
  if (typeof document === 'undefined') return 999
  try {
    const test = (char: string): boolean => {
      const canvas = document.createElement('canvas')
      canvas.width = 32; canvas.height = 32
      const ctx = canvas.getContext('2d')
      if (!ctx) return true
      ctx.font = '24px sans-serif'
      ctx.fillText(char, 4, 4)
      const { data } = ctx.getImageData(0, 0, 32, 32)
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 20) continue
        const r = data[i], g = data[i + 1], b = data[i + 2]
        if (Math.abs(r - g) > 10 || Math.abs(g - b) > 10 || Math.abs(r - b) > 10) return true
      }
      return false
    }
    const v14 = test('\u{1FAE0}') // 🫠
    const v15 = v14 && test('\u{1FAE8}') // 🫨
    return v15 ? 999 : v14 ? 14 : 13.1
  } catch { return 999 }
}

let _maxEmojiVersion: number | null = null
const getMaxEmojiVersion = () => {
  if (_maxEmojiVersion === null) _maxEmojiVersion = detectMaxEmojiVersion()
  return _maxEmojiVersion
}

const REACTION_EMOJIS: string[] = typeof window !== 'undefined'
  ? CURATED_REACTION_EMOJIS.filter(e => (EMOJI_VERSION_MAP[e] ?? 0) <= getMaxEmojiVersion())
  : CURATED_REACTION_EMOJIS

// Max characters per comment/reply
const MAX_COMMENT_CHARS = 2000
const TEXTAREA_LINE_HEIGHT = 18
const TEXTAREA_MAX_LINES = 5
const TEXTAREA_MAX_HEIGHT = TEXTAREA_LINE_HEIGHT * TEXTAREA_MAX_LINES

// Max height for the scrollable comment area (before scrollbar appears)
const COMMENT_SCROLL_MAX_HEIGHT = 400

// Expandable text component for long comments (>5 lines)
const MAX_COLLAPSED_LINES = 5
const LINE_HEIGHT = 16 // ~11px font * 1.45 line-height
const COLLAPSED_HEIGHT = MAX_COLLAPSED_LINES * LINE_HEIGHT

function ExpandableText({
  text,
  style,
  resetKey,
  forceCollapsed,
  onExpandClick,
  onBeforeExpand,
}: {
  text: string
  style?: CSSProperties
  resetKey?: number
  forceCollapsed?: boolean
  onExpandClick?: () => void
  onBeforeExpand?: () => void
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  // Start as null (unknown), then measure to determine if truncation needed
  const [needsTruncation, setNeedsTruncation] = useState<boolean | null>(null)
  const [fullHeight, setFullHeight] = useState(0)
  const measureRef = useRef<HTMLDivElement>(null)

  // Reset expanded state when resetKey changes (e.g., when clicking outside)
  useLayoutEffect(() => {
    if (resetKey !== undefined) {
      setIsExpanded(false)
    }
  }, [resetKey])

  useLayoutEffect(() => {
    if (forceCollapsed) {
      setIsExpanded(false)
    }
  }, [forceCollapsed])

  // Measure on mount and when text changes - use useLayoutEffect to avoid flicker
  useLayoutEffect(() => {
    if (measureRef.current) {
      const height = measureRef.current.scrollHeight
      setFullHeight(height)
      setNeedsTruncation(height > COLLAPSED_HEIGHT + 4) // +4 for tolerance
    }
  }, [text])

  // Always render with maxHeight constraint initially to prevent flicker
  // The button only shows after measurement confirms truncation is needed
  const expanded = forceCollapsed ? false : isExpanded

  return (
    <div style={{ ...style, position: 'relative' }}>
      {/* Hidden element to measure full height */}
      <div
        ref={measureRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          visibility: 'hidden',
          pointerEvents: 'none',
          height: 0,
          overflow: 'hidden',
          fontSize: 11,
          lineHeight: '1.45',
          width: '100%',
          top: 0,
          left: 0,
          wordBreak: 'break-word',
          overflowWrap: 'break-word',
        }}
      >
        {text}
      </div>

      <div style={{ position: 'relative', overflow: 'hidden' }}>
        <div
          style={{
            fontSize: 11,
            color: '#2C2F2E',
            lineHeight: '1.45',
            overflow: 'hidden',
            wordBreak: 'break-word',
            overflowWrap: 'break-word',
            // Always constrain height initially, expand only when isExpanded=true AND we know truncation is needed
            maxHeight: (expanded && needsTruncation) ? fullHeight : COLLAPSED_HEIGHT,
            transition: needsTruncation !== null ? 'max-height 0.2s ease-out' : 'none',
          }}
        >
          {text}
        </div>

        {/* Fade overlay - only show when truncation is confirmed and not expanded */}
        {needsTruncation && (
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: LINE_HEIGHT,
              background: 'linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.9) 60%, rgba(255,255,255,1) 100%)',
              pointerEvents: 'none',
              opacity: expanded ? 0 : 1,
              transition: 'opacity 0.2s ease-out',
            }}
          />
        )}
      </div>

      {/* Toggle button - only show when truncation is confirmed */}
      {needsTruncation && (
        <button
          data-no-activate
          onClick={(e) => {
            e.stopPropagation()
            e.preventDefault()
            // If the box is collapsed, "Erweitern" should expand the whole comment box.
            if (forceCollapsed && onExpandClick) {
              onExpandClick()
              return
            }

            // Preserve scroll position when expanding/collapsing inside a scrollable container.
            const scroller = (e.currentTarget as HTMLElement).closest('[data-comment-scroll]') as HTMLElement | null
            const prevScrollTop = scroller?.scrollTop ?? 0

            setIsExpanded((v) => !v)

            if (scroller) {
              requestAnimationFrame(() => {
                scroller.scrollTop = prevScrollTop
                requestAnimationFrame(() => {
                  scroller.scrollTop = prevScrollTop
                })
              })
            }
          }}
          onMouseDown={(e) => {
            e.stopPropagation()
            // Some browsers can skip the click if focus/selection changes.
            // Trigger expand immediately on mousedown when the box is collapsed.
            if (forceCollapsed && onExpandClick) {
              e.preventDefault()
              onExpandClick()
              return
            }
            e.preventDefault()
          }}
          onPointerDown={(e) => {
            // Set blocking flag BEFORE any other handlers run
            onBeforeExpand?.()
          }}
          onFocus={(e) => {
            e.stopPropagation()
            e.currentTarget.blur()
          }}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            marginTop: 4,
            fontSize: 10,
            fontWeight: 500,
            color: '#666',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            userSelect: 'none',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = '#2C2F2E' }}
          onMouseLeave={(e) => { e.currentTarget.style.color = '#666' }}
        >
          {expanded ? (
            <>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                <path d="M18 15L12 9L6 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Collapse
            </>
          ) : (
            <>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Expand
            </>
          )}
        </button>
      )}
    </div>
  )
}

export default function CommentMarginBox({
  isOpen,
  anchor,
  selectionText: _selectionText,
  debugId,
  initialComments = [],
  onCommentsChange,
  onCancel,
  onSubmit,
  onHeightChange,
  isMoving = false,
  onMinimize,
  skipInitialFocus = false,
  skipInitialFocusOnNew = false,
  skipAnimation = false,
  useStaticPosition = false,
  isModal = false,
  initialExpanded = false,
  isInvisible = false,
  onActiveChange,
  onHoverChange,
  isTextHighlighted = false,
}: CommentMarginBoxProps) {
  const CURRENT_USER_NAME = 'You'
  const [value, setValue] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  // For NEW comments (no existing entries), start with textarea visible and active
  // For modal mode, always start active
  const [isBoxActive, setIsBoxActive] = useState(() => initialComments.length === 0 || isModal)
  const [priority, setPriority] = useState<CommentPriority>('normal')
  const [isPriorityOpen, setIsPriorityOpen] = useState(false)
  const [comments, setComments] = useState<CommentEntry[]>(() => initialComments)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [selectedFileUrls, setSelectedFileUrls] = useState<string[]>([])
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([])
  const [hoveringIndex, setHoveringIndex] = useState<number | null>(null)
  const [isInputHovering, setIsInputHovering] = useState(false)
  const [isQuoteTruncated, setIsQuoteTruncated] = useState(false)
  const [currentTime, setCurrentTime] = useState(Date.now())
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxScale, setLightboxScale] = useState(1)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [loadingIndices, setLoadingIndices] = useState<Set<number>>(new Set())
  const [uploadProgress, setUploadProgress] = useState<Map<number, number>>(new Map())
  const [isCollapsed, setIsCollapsed] = useState(() => !initialExpanded && !isModal && initialComments.length > 0)
  const [isBoxHovering, setIsBoxHovering] = useState(false)
  const [hoveredReplyIndex, setHoveredReplyIndex] = useState<number | null>(null)
  const [openReplyMenuIndex, setOpenReplyMenuIndex] = useState<number | null>(null)
  const [editingCommentIndex, setEditingCommentIndex] = useState<number | null>(null)
  const [isHoveringMainComment, setIsHoveringMainComment] = useState(false)
  const [isMainMenuOpen, setIsMainMenuOpen] = useState(false)
  const [editingExistingAttachments, setEditingExistingAttachments] = useState<CommentAttachment[]>([])
  const [hoveredFinalAttachment, setHoveredFinalAttachment] = useState<string | null>(null)
  const [threadLineTop, setThreadLineTop] = useState<number | null>(null)
  const [threadLineBottom, setThreadLineBottom] = useState<number | null>(null)
  const [replyButtonPos, setReplyButtonPos] = useState<{ top: number; left: number } | null>(null)
  const [pinnedSelectionText, setPinnedSelectionText] = useState('')
  const [openReactionPickerKey, setOpenReactionPickerKey] = useState<string | null>(null)
  const [reactionPickerOrigin, setReactionPickerOrigin] = useState<'action' | 'add'>('action')
  const [reactionEmojiSkinTone, setReactionEmojiSkinTone] = useState<EmojiSkinTone>(0)
  const [reactionsByKey, setReactionsByKey] = useState<Record<string, Record<string, string[]>>>({})
  const [recentReactionEmojis, setRecentReactionEmojis] = useState<string[]>([])
  const [showAllReplies, setShowAllReplies] = useState(false)
  const [expandResetKey, setExpandResetKey] = useState(0)
  const [charLimitToast, setCharLimitToast] = useState<string | null>(null)
  const lastCharLimitToastAtRef = useRef(0)
  const loadingTimeoutsRef = useRef<Map<number, number>>(new Map())
  const progressIntervalsRef = useRef<Map<number, number>>(new Map())
  const fileIdCounterRef = useRef(0)
  const hoverHideTimeoutRef = useRef<number | null>(null)
  const reactionPickerCloseTimeoutRef = useRef<number | null>(null)
  const reactionOrderRef = useRef<Record<string, string[]>>({})
  const [hoveredReaction, setHoveredReaction] = useState<{ entryKey: string; emoji: string } | null>(null)
  const addReactionAnchorRef = useRef<HTMLElement | null>(null)
  const addReactionDropdownRef = useRef<HTMLDivElement | null>(null)
  const [addPickerLeftOffset, setAddPickerLeftOffset] = useState<number>(0)

  // Dropdown positions relative to containerRef (for portaling outside scroll area)
  const [mainMenuPos, setMainMenuPos] = useState<{ top: number; right: number } | null>(null)
  const [replyMenuPos, setReplyMenuPos] = useState<{ top: number; right: number } | null>(null)
  const [mainActionPickerPos, setMainActionPickerPos] = useState<ReactionPickerPosition | null>(null)
  const [replyActionPickerPos, setReplyActionPickerPos] = useState<ReactionPickerPosition | null>(null)
  const [addReactionPickerPos, setAddReactionPickerPos] = useState<ReactionPickerPosition | null>(null)
  // Button tooltip state
  const [buttonTooltip, setButtonTooltip] = useState<{ text: string; x: number; y: number } | null>(null)
  const mainMenuTriggerRef = useRef<HTMLDivElement | null>(null)
  const mainActionTriggerRef = useRef<HTMLDivElement | null>(null)
  const mainActionBarRef = useRef<HTMLDivElement | null>(null)
  // Dynamic refs for reply triggers (keyed by index)
  const replyMenuTriggerRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
  const replyActionTriggerRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
  const replyActionBarRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const priorityRef = useRef<HTMLDivElement>(null)
  const quoteTextRef = useRef<HTMLDivElement>(null)
  const prevAnchorRef = useRef<{ top: number; left: number } | null>(null)
  const snapAnimationRef = useRef<Animation | null>(null)
  const initialCommentsRef = useRef<CommentEntry[]>(initialComments)
  const prevIsOpenRef = useRef<boolean>(false)
  // Store callbacks in refs to avoid useEffect re-triggering on every render
  const onHoverChangeRef = useRef(onHoverChange)
  onHoverChangeRef.current = onHoverChange
  const lastHoverNotifiedRef = useRef<boolean | null>(null)
  const onActiveChangeRef = useRef(onActiveChange)
  onActiveChangeRef.current = onActiveChange
  const lastReportedHeightRef = useRef<number | null>(null)

  const syncTextareaHeight = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = 'auto'
    const nextHeight = Math.min(el.scrollHeight, TEXTAREA_MAX_HEIGHT)
    el.style.height = `${nextHeight}px`
    el.style.overflowY = el.scrollHeight > TEXTAREA_MAX_HEIGHT ? 'auto' : 'hidden'
  }, [])
  const focusTextareaWithoutScroll = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return
    const prevWindowX = window.scrollX
    const prevWindowY = window.scrollY
    try {
      el.focus({ preventScroll: true })
    } catch {
      el.focus()
      window.scrollTo(prevWindowX, prevWindowY)
      requestAnimationFrame(() => {
        window.scrollTo(prevWindowX, prevWindowY)
      })
    }
  }, [])
  const onCommentsChangeRef = useRef<CommentMarginBoxProps['onCommentsChange']>(onCommentsChange)
  const shouldNotifyCommentsChangeRef = useRef(false)
  const hasAnimatedRef = useRef(skipAnimation) // Skip animation if prop is true
  const wasEverVisibleRef = useRef(!isInvisible) // Track if box was ever visible (for delayed animation)
  const lightboxOpeningRef = useRef(false)
  const lightboxOpenBlockUntilRef = useRef(0)
  const threadContainerRef = useRef<HTMLDivElement>(null)
  const closingPickerRef = useRef(false) // Track when picker is being closed to prevent box activation
  const closingPickerResetTimeoutRef = useRef<number | null>(null)
  const blockActivationRef = useRef(false) // Block activation when expand button is clicked

  // Update wasEverVisible when visibility changes
  if (!isInvisible && !wasEverVisibleRef.current) {
    wasEverVisibleRef.current = true
  }

  const mainEntryKey = comments[0] ? `main-${comments[0].createdAt}` : 'main-0'
  const getReactionEmojiLabel = (emoji: string) => getEmojiDisplayName(emoji)
  const resolveReactionEmoji = useCallback((emoji: string) => {
    return emojiSupportsSkinTone(emoji)
      ? applyEmojiSkinTone(emoji, reactionEmojiSkinTone)
      : emoji
  }, [reactionEmojiSkinTone])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('cs-comment-emoji-skin-tone')
      if (raw == null) return
      const parsed = Number(raw)
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 5) {
        setReactionEmojiSkinTone(parsed as EmojiSkinTone)
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem('cs-comment-emoji-skin-tone', String(reactionEmojiSkinTone))
    } catch {
      // ignore
    }
  }, [reactionEmojiSkinTone])

  const getReactionPickerDirection = useCallback((elementRect: DOMRect): 'up' | 'down' => {
    const pickerHeight = 250
    const minSpace = pickerHeight + 10
    const spaceAbove = elementRect.top
    const spaceBelow = window.innerHeight - elementRect.bottom

    if (spaceAbove < minSpace && spaceBelow > spaceAbove) {
      return 'down'
    }

    return 'up'
  }, [])

  // Button tooltip helper - show 3px above button center
  const showButtonTooltip = (e: React.MouseEvent, text: string) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const actionBar = (e.currentTarget as HTMLElement).closest('[data-reaction-picker-root]') as HTMLElement | null
    const actionBarRect = actionBar?.getBoundingClientRect()
    const preferredX = rect.left + rect.width / 2
    const viewportPadding = 8
    const estimatedTooltipWidth = Math.max(48, text.length * 6.8 + 20)
    const minX = viewportPadding + estimatedTooltipWidth / 2
    const maxX = window.innerWidth - viewportPadding - estimatedTooltipWidth / 2
    const clampedX = Math.max(minX, Math.min(preferredX, maxX))

    setButtonTooltip({
      text,
      x: clampedX,
      y: (actionBarRect?.top ?? rect.top) - 3,
    })
  }
  const hideButtonTooltip = () => setButtonTooltip(null)

  // Character limit toast helpers
  const showCharLimitToast = (message: string) => {
    setCharLimitToast(message)
    window.setTimeout(() => setCharLimitToast(null), 2500)
  }

  const isPointerOverBox = (x: number, y: number) => {
    const hoveredEl = document.elementFromPoint(x, y) as HTMLElement | null
    if (hoveredEl?.closest('[data-comment-minimize]')) {
      return true
    }
    if (
      hoveredEl?.closest('[data-reaction-picker]') ||
      hoveredEl?.closest('[data-reaction-picker-root]') ||
      hoveredEl?.closest('[data-main-menu]') ||
      hoveredEl?.closest('[data-reply-menu]')
    ) {
      return true
    }
    const boxEl = containerRef.current
    if (!boxEl) return false
    const rect = boxEl.getBoundingClientRect()
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom + 25
  }

  const maybeShowCharLimitToast = () => {
    const now = Date.now()
    if (now - lastCharLimitToastAtRef.current < 2500) return // Wait for animation to complete
    lastCharLimitToastAtRef.current = now
    showCharLimitToast(`Maximal ${MAX_COMMENT_CHARS} characters.`)
  }

  const recordRecentReactionEmoji = (emoji: string) => {
    setRecentReactionEmojis((prev) => {
      const next = [emoji, ...prev.filter((e) => e !== emoji)]
      return next.slice(0, 8)
    })
  }

  const updateReplyButtonPos = () => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setReplyButtonPos({
      top: rect.bottom + 3 + window.scrollY,
      left: rect.left + window.scrollX,
    })
  }

  const setCommentsSilently = (next: CommentEntry[] | ((prev: CommentEntry[]) => CommentEntry[])) => {
    shouldNotifyCommentsChangeRef.current = false
    setComments(next)
  }

  const setCommentsAndNotify = (next: CommentEntry[] | ((prev: CommentEntry[]) => CommentEntry[])) => {
    setComments((prev) => {
      const computed = typeof next === 'function' ? (next as (p: CommentEntry[]) => CommentEntry[])(prev) : next
      if (Object.is(prev, computed)) {
        shouldNotifyCommentsChangeRef.current = false
        return prev
      }
      shouldNotifyCommentsChangeRef.current = true
      return computed
    })
  }

  useEffect(() => {
    if (!isOpen) return
    if (!onHeightChange) return
    const el = containerRef.current
    if (!el) return

    const report = () => {
      const rect = el.getBoundingClientRect()
      const h = Math.round(rect.height)
      if (lastReportedHeightRef.current === h) return
      lastReportedHeightRef.current = h
      onHeightChange(h)
    }

    report()
    const ro = new ResizeObserver(() => report())
    ro.observe(el)
    return () => ro.disconnect()
  }, [isOpen, onHeightChange])

  useEffect(() => {
    initialCommentsRef.current = initialComments
  }, [initialComments])

  useEffect(() => {
    onCommentsChangeRef.current = onCommentsChange
  }, [onCommentsChange])

  const needsFocusOnActiveRef = useRef(false)
  // Track if this is the initial mount with a new comment (no existing entries)
  const isInitialNewCommentRef = useRef(initialComments.length === 0)

  // Focus textarea on initial mount for new comments
  useEffect(() => {
    if (isInitialNewCommentRef.current && textareaRef.current && !skipInitialFocusOnNew) {
      isInitialNewCommentRef.current = false
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          focusTextareaWithoutScroll(textareaRef.current)
          syncTextareaHeight(textareaRef.current)
        }
      })
    }
  }, [focusTextareaWithoutScroll, syncTextareaHeight, skipInitialFocusOnNew])

  useEffect(() => {
    const wasOpen = prevIsOpenRef.current
    prevIsOpenRef.current = isOpen
    if (!isOpen || wasOpen) return
    hasAnimatedRef.current = false
    setValue('')
    setCommentsSilently(initialCommentsRef.current)
    clearAllFiles()
    setIsCollapsed(false)
    // For NEW comments (no existing entries), always show textarea and focus
    // For existing comments being expanded from mini, respect skipInitialFocus
    const isNewComment = initialCommentsRef.current.length === 0
    const shouldActivateAndFocus = isNewComment ? !skipInitialFocusOnNew : !skipInitialFocus
    needsFocusOnActiveRef.current = shouldActivateAndFocus
    setIsBoxActive(shouldActivateAndFocus)
    setHoveredReplyIndex(null)
    setOpenReplyMenuIndex(null)
    setEditingCommentIndex(null)
    setEditingExistingAttachments([])
  }, [isOpen, _selectionText, anchor, skipInitialFocus])

  // Focus textarea after box becomes active from initial open
  useEffect(() => {
    if (isBoxActive && needsFocusOnActiveRef.current && textareaRef.current) {
      needsFocusOnActiveRef.current = false
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          focusTextareaWithoutScroll(textareaRef.current)
          syncTextareaHeight(textareaRef.current)
        }
      })
    }
  }, [isBoxActive, focusTextareaWithoutScroll, syncTextareaHeight])

  useEffect(() => {
    syncTextareaHeight(textareaRef.current)
  }, [value, syncTextareaHeight])

  useEffect(() => {
    if (!shouldNotifyCommentsChangeRef.current) return
    shouldNotifyCommentsChangeRef.current = false
    onCommentsChangeRef.current?.(comments)
  }, [comments])

  // Force expanded state in modal mode on mount
  useEffect(() => {
    if (isModal) {
      setIsCollapsed(false)
      setIsBoxActive(true)
    }
  }, [isModal])

  // Auto-collapse when comments exist and box is not active (e.g., after submit)
  // This ensures collapsed state and pointer cursor when box has comments but user isn't editing
  // Skip in modal mode - modal should stay expanded
  const hasSetInitialCollapsedRef = useRef(false)
  useEffect(() => {
    if (comments.length > 0 && !initialExpanded && !isModal) {
      // Normal mode: collapse when box becomes inactive
      if (!isBoxActive) {
        setIsCollapsed(true)
      }
    }
  }, [comments.length, isBoxActive, initialExpanded, isModal])



  useEffect(() => {
    if (comments.length <= 1) {
      setThreadLineTop(null)
      setThreadLineBottom(null)
      return
    }
    const updateLine = () => {
      const container = threadContainerRef.current
      if (!container) return
      const avatars = container.querySelectorAll('[data-thread-avatar]')
      if (avatars.length < 2) return
      const first = avatars[0] as HTMLElement
      const last = avatars[avatars.length - 1] as HTMLElement
      const firstCenter = first.offsetTop + first.offsetHeight / 2
      const lastCenter = last.offsetTop + last.offsetHeight / 2
      setThreadLineTop(firstCenter)
      const containerHeight = container.offsetHeight
      setThreadLineBottom(containerHeight - lastCenter)
    }
    updateLine()
    const ro = new ResizeObserver(() => updateLine())
    if (threadContainerRef.current) ro.observe(threadContainerRef.current)
    window.addEventListener('resize', updateLine)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', updateLine)
    }
  }, [comments.length, editingCommentIndex, value, selectedFiles.length, editingExistingAttachments.length])

  const handleBoxMouseEnter = () => {
    if (hoverHideTimeoutRef.current) {
      clearTimeout(hoverHideTimeoutRef.current)
      hoverHideTimeoutRef.current = null
    }
    setIsBoxHovering(true)
    if (lastHoverNotifiedRef.current !== true) {
      lastHoverNotifiedRef.current = true
      onHoverChangeRef.current?.(true)
    }
    // Always calculate position - the render condition will decide if to show
    updateReplyButtonPos()
  }

  const syncHoverStateFromCursor = () => {
    const mouseX = (window as unknown as { _lastMouseX?: number })._lastMouseX ?? -1
    const mouseY = (window as unknown as { _lastMouseY?: number })._lastMouseY ?? -1
    if (isPointerOverBox(mouseX, mouseY)) {
      setIsBoxHovering(true)
      if (lastHoverNotifiedRef.current !== true) {
        lastHoverNotifiedRef.current = true
        onHoverChangeRef.current?.(true)
      }
      updateReplyButtonPos()
      return
    }
    setIsBoxHovering(false)
    if (lastHoverNotifiedRef.current !== false) {
      lastHoverNotifiedRef.current = false
      onHoverChangeRef.current?.(false)
    }
    setReplyButtonPos(null)
  }

  const syncHoverStateAfterCollapse = () => {
    requestAnimationFrame(() => {
      syncHoverStateFromCursor()
      window.setTimeout(() => {
        syncHoverStateFromCursor()
      }, 90)
      window.setTimeout(() => {
        syncHoverStateFromCursor()
      }, 180)
    })
  }

  const handleBoxMouseLeave = () => {
    if (hoverHideTimeoutRef.current) {
      clearTimeout(hoverHideTimeoutRef.current)
      hoverHideTimeoutRef.current = null
    }
    hoverHideTimeoutRef.current = window.setTimeout(() => {
      hoverHideTimeoutRef.current = null
      const mouseX = (window as unknown as { _lastMouseX?: number })._lastMouseX ?? -1
      const mouseY = (window as unknown as { _lastMouseY?: number })._lastMouseY ?? -1

      if (isPointerOverBox(mouseX, mouseY)) {
        setIsBoxHovering(true)
        if (lastHoverNotifiedRef.current !== true) {
          lastHoverNotifiedRef.current = true
          onHoverChangeRef.current?.(true)
        }
        updateReplyButtonPos()
        return
      }

      setIsBoxHovering(false)
      if (lastHoverNotifiedRef.current !== false) {
        lastHoverNotifiedRef.current = false
        onHoverChangeRef.current?.(false)
      }
      setReplyButtonPos(null)
    }, 24)
  }

  // Track pointer position globally for hover detection
  useEffect(() => {
    const trackPointer = (e: MouseEvent | PointerEvent) => {
      ;(window as unknown as { _lastMouseX?: number })._lastMouseX = e.clientX
      ;(window as unknown as { _lastMouseY?: number })._lastMouseY = e.clientY
    }
    window.addEventListener('mousemove', trackPointer, true)
    window.addEventListener('pointermove', trackPointer, true)
    window.addEventListener('pointerdown', trackPointer, true)
    window.addEventListener('pointerup', trackPointer, true)
    return () => {
      window.removeEventListener('mousemove', trackPointer, true)
      window.removeEventListener('pointermove', trackPointer, true)
      window.removeEventListener('pointerdown', trackPointer, true)
      window.removeEventListener('pointerup', trackPointer, true)
    }
  }, [])

  // Notify parent of active state changes (textarea open/closed)
  useEffect(() => {
    onActiveChangeRef.current?.(isBoxActive)
  }, [isBoxActive])

  // Notify parent of hover state changes
  useEffect(() => {
    if (lastHoverNotifiedRef.current === isBoxHovering) return
    lastHoverNotifiedRef.current = isBoxHovering
    onHoverChangeRef.current?.(isBoxHovering)
  }, [isBoxHovering])

  useEffect(() => {
    if (!isBoxHovering) return
    const el = containerRef.current
    if (!el) return

    const update = () => updateReplyButtonPos()
    update()

    const ro = new ResizeObserver(update)
    ro.observe(el)

    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)

    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [isBoxHovering])

  useEffect(() => {
    if (!isBoxHovering) return
    const handleMouseMove = (e: MouseEvent) => {
      if (!isPointerOverBox(e.clientX, e.clientY)) {
        setIsBoxHovering(false)
        setReplyButtonPos(null)
      }
    }
    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [isBoxHovering])

  // Live update for relative time display
  useEffect(() => {
    if (comments.length === 0) return
    const interval = setInterval(() => {
      setCurrentTime(Date.now())
    }, 60000) // Update every minute
    return () => clearInterval(interval)
  }, [comments.length])

  const expandBox = () => {
    setIsCollapsed(false)
    setIsBoxActive(true)
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        focusTextareaWithoutScroll(textareaRef.current)
      }
    })
  }

  const expandBoxNoActivate = () => {
    blockActivationRef.current = true
    setIsCollapsed(false)
    setIsBoxActive(false)
    // Clear the block after events have settled
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        blockActivationRef.current = false
      })
    })
  }

  const clearAllFiles = () => {
    selectedFileUrls.forEach((url) => URL.revokeObjectURL(url))
    loadingTimeoutsRef.current.forEach((timeoutId) => clearTimeout(timeoutId))
    loadingTimeoutsRef.current.clear()
    progressIntervalsRef.current.forEach((intervalId) => clearInterval(intervalId))
    progressIntervalsRef.current.clear()
    setSelectedFiles([])
    setSelectedFileUrls([])
    setSelectedFileIds([])
    setLoadingIndices(new Set())
    setUploadProgress(new Map())
    fileIdCounterRef.current = 0
  }

  const addFiles = (files: File[]) => {
    if (!files.length) return
    const newUrls = files.map((file) => URL.createObjectURL(file))
    const startIndex = fileIdCounterRef.current
    const newIds = files.map((_, i) => startIndex + i)
    fileIdCounterRef.current = startIndex + files.length

    setSelectedFiles((prev) => [...prev, ...files])
    setSelectedFileUrls((prev) => [...prev, ...newUrls])
    setSelectedFileIds((prev) => [...prev, ...newIds])

    files.forEach((file, i) => {
      const fileId = newIds[i]

      if (file.size <= 500 * 1024) return

      setLoadingIndices((prev) => {
        const next = new Set(prev)
        next.add(fileId)
        return next
      })

      setUploadProgress((prev) => {
        const next = new Map(prev)
        next.set(fileId, 5)
        return next
      })

      const delay = Math.min(Math.max(file.size / 1000, 500), 3000)
      const startTime = Date.now()

      const intervalId = window.setInterval(() => {
        const elapsed = Date.now() - startTime
        const progress = Math.min(95, Math.round(5 + (elapsed / delay) * 90))
        setUploadProgress((prev) => {
          const next = new Map(prev)
          next.set(fileId, progress)
          return next
        })
        if (progress >= 95) {
          const activeInterval = progressIntervalsRef.current.get(fileId)
          if (activeInterval) {
            clearInterval(activeInterval)
            progressIntervalsRef.current.delete(fileId)
          }
        }
      }, 50)

      progressIntervalsRef.current.set(fileId, intervalId)

      const timeoutId = window.setTimeout(() => {
        setLoadingIndices((prev) => {
          const next = new Set(prev)
          next.delete(fileId)
          return next
        })
        setUploadProgress((prev) => {
          const next = new Map(prev)
          next.set(fileId, 100)
          return next
        })
        loadingTimeoutsRef.current.delete(fileId)
        const activeInterval = progressIntervalsRef.current.get(fileId)
        if (activeInterval) {
          clearInterval(activeInterval)
          progressIntervalsRef.current.delete(fileId)
        }
      }, delay)

      loadingTimeoutsRef.current.set(fileId, timeoutId)
    })

    requestAnimationFrame(() => {
      if (!textareaRef.current) return
      const el = textareaRef.current
      focusTextareaWithoutScroll(el)
      const pos = value.length
      el.setSelectionRange(pos, pos)
      syncTextareaHeight(el)
    })
  }

  const removeFileAtIndex = (index: number) => {
    const urlToRemove = selectedFileUrls[index]
    const fileId = selectedFileIds[index]

    if (urlToRemove) URL.revokeObjectURL(urlToRemove)

    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
    setSelectedFileUrls((prev) => prev.filter((_, i) => i !== index))
    setSelectedFileIds((prev) => prev.filter((_, i) => i !== index))
    setLoadingIndices((prev) => {
      const next = new Set(prev)
      next.delete(fileId)
      return next
    })
    setUploadProgress((prev) => {
      const next = new Map(prev)
      next.delete(fileId)
      return next
    })

    const timeoutId = loadingTimeoutsRef.current.get(fileId)
    if (timeoutId) {
      clearTimeout(timeoutId)
      loadingTimeoutsRef.current.delete(fileId)
    }

    const intervalId = progressIntervalsRef.current.get(fileId)
    if (intervalId) {
      clearInterval(intervalId)
      progressIntervalsRef.current.delete(fileId)
    }
  }

  // Cleanup only on unmount
  useEffect(() => {
    return () => {
      loadingTimeoutsRef.current.forEach((timeoutId) => clearTimeout(timeoutId))
      loadingTimeoutsRef.current.clear()
      progressIntervalsRef.current.forEach((intervalId) => clearInterval(intervalId))
      progressIntervalsRef.current.clear()
      if (closingPickerResetTimeoutRef.current !== null) {
        window.clearTimeout(closingPickerResetTimeoutRef.current)
        closingPickerResetTimeoutRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!lightboxOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        closeLightbox()
      }
    }
    document.addEventListener('keydown', handleKey, true)
    return () => document.removeEventListener('keydown', handleKey, true)
  }, [lightboxOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleClick = (event: MouseEvent) => {
      const targetNode = event.target as Node
      const targetEl = event.target as HTMLElement | null

      const clickedInside = !!(containerRef.current && containerRef.current.contains(targetNode))
      if (targetEl?.closest('[data-lightbox-trigger]')) {
        return
      }
      if (targetEl?.closest('[data-comment-done]')) {
        return
      }
      if (lightboxOpen) {
        return
      }
      if (targetEl?.closest('[data-lightbox]')) {
        return
      }

      if (!clickedInside) {
        // In modal mode, don't change any state - the modal will be closed by backdrop click
        if (isModal) {
          return
        }

        setIsPriorityOpen(false)
        setOpenReplyMenuIndex(null)
        setHoveredReplyIndex(null)
        setIsBoxActive(false)
        setShowAllReplies(false)
        setExpandResetKey(k => k + 1) // Reset expanded text when clicking outside

        // Cancel editing without saving changes
        if (editingCommentIndex !== null) {
          setEditingCommentIndex(null)
          setValue('')
          clearAllFiles()
          setEditingExistingAttachments([])
        }

        if (comments.length > 0) {
          setIsFocused(false)
          setIsCollapsed(true)
          return
        }

        onCancel()
        return
      }

      if (targetEl?.closest('[data-add-reaction-trigger]')) {
        return
      }

      // If emoji dropdown is open, close it and don't activate box
      if (openReactionPickerKey && !targetEl?.closest('[data-reaction-picker]') && !targetEl?.closest('[data-reaction-picker-root]')) {
        closingPickerRef.current = true
        if (closingPickerResetTimeoutRef.current !== null) {
          window.clearTimeout(closingPickerResetTimeoutRef.current)
        }
        closingPickerResetTimeoutRef.current = window.setTimeout(() => {
          closingPickerRef.current = false
          closingPickerResetTimeoutRef.current = null
        }, 0)
        setOpenReactionPickerKey(null)
        return
      }

      // Don't activate box if clicking on elements marked with data-no-activate or data-reaction-picker
      if (!targetEl?.closest('[data-no-activate]') && !targetEl?.closest('[data-reaction-picker]')) {
        setIsBoxActive(true)
      }

      if (priorityRef.current && !priorityRef.current.contains(targetNode)) {
        setIsPriorityOpen(false)
      }

      if (targetEl) {
        if (
          openReplyMenuIndex !== null &&
          !targetEl.closest('[data-reply-menu]') &&
          !targetEl.closest('[data-reply-menu-trigger]')
        ) {
          setOpenReplyMenuIndex(null)
        }

        if (
          isMainMenuOpen &&
          !targetEl.closest('[data-main-menu]') &&
          !targetEl.closest('[data-main-menu-trigger]')
        ) {
          setIsMainMenuOpen(false)
        }
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lightboxOpen) {
        // Close nested UI first
        if (openReactionPickerKey) {
          setOpenReactionPickerKey(null)
          return
        }

        if (openReplyMenuIndex !== null) {
          setOpenReplyMenuIndex(null)
          return
        }

        if (isMainMenuOpen) {
          setIsMainMenuOpen(false)
          return
        }

        setIsPriorityOpen(false)
        setIsFocused(false)

        // New/uncommitted thread: close + delete (same behavior as outside click)
        if (comments.length === 0) {
          onCancel()
          return
        }

        if (comments.length > 0) {
          setIsCollapsed(true)
          setIsBoxActive(false)
        }
      }
    }
    document.addEventListener('pointerdown', handleClick, true)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handleClick, true)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen, onCancel, comments.length, lightboxOpen, openReplyMenuIndex, openReactionPickerKey, isMainMenuOpen])

  useEffect(() => {
    if (openReactionPickerKey) return
    closingPickerRef.current = false
    if (closingPickerResetTimeoutRef.current !== null) {
      window.clearTimeout(closingPickerResetTimeoutRef.current)
      closingPickerResetTimeoutRef.current = null
    }
  }, [openReactionPickerKey])

  // Position cursor at end when entering edit mode
  useEffect(() => {
    if (editingCommentIndex !== null && textareaRef.current) {
      const el = textareaRef.current
      focusTextareaWithoutScroll(el)
      el.selectionStart = el.value.length
      el.selectionEnd = el.value.length
      // Also adjust height
      syncTextareaHeight(el)
    }
    if (editingCommentIndex !== null) {
      setIsMainMenuOpen(false)
    }
  }, [editingCommentIndex, focusTextareaWithoutScroll, syncTextareaHeight])

  // Helper to calculate position relative to containerRef
  const getPositionRelativeToContainer = useCallback((element: HTMLElement | null) => {
    if (!element || !containerRef.current) return null
    const containerRect = containerRef.current.getBoundingClientRect()
    const elementRect = element.getBoundingClientRect()
    return {
      top: elementRect.top - containerRect.top,
      bottom: containerRect.bottom - elementRect.bottom,
      left: elementRect.left - containerRect.left,
      right: containerRect.right - elementRect.right,
      width: elementRect.width,
      height: elementRect.height,
    }
  }, [])

  // Calculate main menu position when opened (aligned with action bar)
  useEffect(() => {
    if (isMainMenuOpen && mainActionBarRef.current) {
      const pos = getPositionRelativeToContainer(mainActionBarRef.current)
      if (pos) {
        // 3px below action bar, right-aligned with action bar
        setMainMenuPos({ top: pos.top + pos.height + 3, right: pos.right })
      }
    } else {
      setMainMenuPos(null)
    }
  }, [isMainMenuOpen, getPositionRelativeToContainer])

  // Calculate main action picker position when opened (aligned with action bar)
  useEffect(() => {
    if (openReactionPickerKey === mainEntryKey && reactionPickerOrigin === 'action' && mainActionBarRef.current) {
      const pos = getPositionRelativeToContainer(mainActionBarRef.current)
      if (pos) {
        const rect = mainActionBarRef.current.getBoundingClientRect()
        const direction = getReactionPickerDirection(rect)
        if (direction === 'down') {
          setMainActionPickerPos({ direction, top: pos.top + pos.height + 3, right: pos.right })
        } else {
          setMainActionPickerPos({ direction, bottom: pos.bottom + pos.height + 3, right: pos.right })
        }
      }
    } else if (reactionPickerOrigin !== 'action' || openReactionPickerKey !== mainEntryKey) {
      setMainActionPickerPos(null)
    }
  }, [openReactionPickerKey, reactionPickerOrigin, mainEntryKey, getPositionRelativeToContainer, getReactionPickerDirection])

  // Calculate add reaction picker position when opened
  useEffect(() => {
    if (openReactionPickerKey && reactionPickerOrigin === 'add' && addReactionAnchorRef.current) {
      const pos = getPositionRelativeToContainer(addReactionAnchorRef.current)
      if (pos) {
        const rect = addReactionAnchorRef.current.getBoundingClientRect()
        const direction = getReactionPickerDirection(rect)
        if (direction === 'down') {
          setAddReactionPickerPos({ direction, top: pos.top + pos.height + 3, left: pos.left + pos.width / 2 })
        } else {
          setAddReactionPickerPos({ direction, bottom: pos.bottom + pos.height + 3, left: pos.left + pos.width / 2 })
        }
      }
    } else if (reactionPickerOrigin !== 'add') {
      setAddReactionPickerPos(null)
    }
  }, [openReactionPickerKey, reactionPickerOrigin, getPositionRelativeToContainer, getReactionPickerDirection])

  // Calculate reply menu position when opened (aligned with action bar)
  useEffect(() => {
    if (openReplyMenuIndex !== null) {
      const actionBarEl = replyActionBarRefs.current.get(openReplyMenuIndex)
      if (actionBarEl) {
        const pos = getPositionRelativeToContainer(actionBarEl)
        if (pos) {
          // 3px below action bar, right-aligned with action bar
          setReplyMenuPos({ top: pos.top + pos.height + 3, right: pos.right })
        }
      }
    } else {
      setReplyMenuPos(null)
    }
  }, [openReplyMenuIndex, getPositionRelativeToContainer])

  // Calculate reply action picker position when opened (aligned with action bar)
  useEffect(() => {
    if (openReactionPickerKey?.startsWith('reply-') && reactionPickerOrigin === 'action') {
      // Extract index from key like "reply-123456-2"
      const parts = openReactionPickerKey.split('-')
      const replyIndex = parseInt(parts[parts.length - 1], 10)
      if (!isNaN(replyIndex)) {
        const actionBarEl = replyActionBarRefs.current.get(replyIndex)
        if (actionBarEl) {
          const pos = getPositionRelativeToContainer(actionBarEl)
          if (pos) {
            const rect = actionBarEl.getBoundingClientRect()
            const direction = getReactionPickerDirection(rect)
            if (direction === 'down') {
              setReplyActionPickerPos({ direction, top: pos.top + pos.height + 3, right: pos.right })
            } else {
              setReplyActionPickerPos({ direction, bottom: pos.bottom + pos.height + 3, right: pos.right })
            }
          }
        }
      }
    } else if (reactionPickerOrigin !== 'action' || !openReactionPickerKey?.startsWith('reply-')) {
      setReplyActionPickerPos(null)
    }
  }, [openReactionPickerKey, reactionPickerOrigin, getPositionRelativeToContainer, getReactionPickerDirection])

  useEffect(() => {
    const trimmed = (_selectionText || '').trim()
    if (trimmed.length > 0) {
      setPinnedSelectionText(_selectionText)
    }
  }, [_selectionText])

  useEffect(() => {
    if (!anchor) {
      if (snapAnimationRef.current) {
        try {
          snapAnimationRef.current.cancel()
        } catch {
          // ignore
        }
        snapAnimationRef.current = null
      }
      return
    }
    prevAnchorRef.current = { top: anchor.top, left: anchor.left }

    // Important: clear any previous WAAPI animation so inline transform from props
    // remains the single source of truth during normal reflow.
    if (snapAnimationRef.current) {
      try {
        snapAnimationRef.current.cancel()
      } catch {
        // ignore
      }
      snapAnimationRef.current = null
    }

    // Only the actively moved box gets the slide-in animation
    if (!isMoving) return
    if (!hasAnimatedRef.current) return

    const el = containerRef.current
    if (!el) return

    try {
      // Slide in from right: start offset, then ease into final position
      snapAnimationRef.current = el.animate(
        [
          { transform: `translate3d(${anchor.left + 16}px, ${anchor.top}px, 0)` },
          { transform: `translate3d(${anchor.left}px, ${anchor.top}px, 0)` },
        ],
        {
          duration: 220,
          easing: 'cubic-bezier(0.2, 0, 0.2, 1)',
          fill: 'forwards',
        },
      )
    } catch {
      // ignore
    }
    return () => {
      if (snapAnimationRef.current) {
        try {
          snapAnimationRef.current.cancel()
        } catch {
          // ignore
        }
        snapAnimationRef.current = null
      }
    }
  }, [anchor?.top, anchor?.left, isMoving])

  const canSend = value.trim().length > 0 || selectedFiles.length > 0 || editingExistingAttachments.length > 0
  const priorityColor = PRIORITY_OPTIONS.find((item) => item.value === priority)?.color || '#b7b7b7'

  const selectionPreview = (pinnedSelectionText || _selectionText).trim()

  const getEntryAttachments = (entry?: CommentEntry) => {
    if (!entry) return [] as CommentAttachment[]
    if (entry.attachments && entry.attachments.length > 0) return entry.attachments
    if (entry.attachment) return [entry.attachment]
    return [] as CommentAttachment[]
  }

  const removeExistingAttachmentAt = (index: number) => {
    setEditingExistingAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  const closeLightbox = () => {
    if (Date.now() < lightboxOpenBlockUntilRef.current) return
    setLightboxOpen(false)
    setLightboxScale(1)
    setLightboxUrl(null)
    setIsCollapsed(false)
    setIsBoxActive(true)
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        focusTextareaWithoutScroll(textareaRef.current)
      }
    })
  }

  const openLightbox = (url?: string) => {
    if (!url) return
    lightboxOpeningRef.current = true
    lightboxOpenBlockUntilRef.current = Date.now() + 250
    setLightboxUrl(url)
    setLightboxOpen(true)
    setLightboxScale(1)
  }

  const editingAttachmentItems = editingCommentIndex !== null
    ? [
        ...editingExistingAttachments.map((attachment, existingIndex) => ({
          kind: 'existing' as const,
          attachment,
          existingIndex,
          key: `existing-${existingIndex}`,
        })),
        ...selectedFiles.map((file, fileIndex) => ({
          kind: 'new' as const,
          file,
          fileIndex,
          url: selectedFileUrls[fileIndex],
          fileId: selectedFileIds[fileIndex],
          key: `new-${selectedFileIds[fileIndex] ?? fileIndex}`,
        })),
      ]
    : []

  const mainHasContent =
    !!comments[0] &&
    (comments[0].text.trim().length > 0 || getEntryAttachments(comments[0]).length > 0)

  const getReactionsForKey = (entryKey: string) => reactionsByKey[entryKey] ?? {}

  const getReactionUsers = (entryKey: string, emoji: string) => getReactionsForKey(entryKey)[emoji] ?? []
  const hasCurrentUserReacted = (entryKey: string, emoji: string) => getReactionUsers(entryKey, emoji).includes(CURRENT_USER_NAME)

  const addReaction = (entryKey: string, emoji: string) => {
    setReactionsByKey((prev) => {
      const current = prev[entryKey] ?? {}
      const users = current[emoji] ?? []
      if (users.includes(CURRENT_USER_NAME)) return prev

      const nextUsers = [...users, CURRENT_USER_NAME]
      const nextCurrent: Record<string, string[]> = { ...current, [emoji]: nextUsers }

      const existing = reactionOrderRef.current[entryKey] ?? []
      if (!existing.includes(emoji)) {
        reactionOrderRef.current[entryKey] = [...existing, emoji]
      }

      return {
        ...prev,
        [entryKey]: nextCurrent,
      }
    })
  }

  const toggleReaction = (entryKey: string, emoji: string) => {
    setReactionsByKey((prev) => {
      const current = prev[entryKey] ?? {}
      const users = current[emoji] ?? []
      const has = users.includes(CURRENT_USER_NAME)

      const nextUsers = has ? users.filter((u) => u !== CURRENT_USER_NAME) : [...users, CURRENT_USER_NAME]
      const nextCurrent: Record<string, string[]> = { ...current }

      if (nextUsers.length === 0) {
        delete nextCurrent[emoji]
        const existing = reactionOrderRef.current[entryKey] ?? []
        reactionOrderRef.current[entryKey] = existing.filter((e) => e !== emoji)
      } else {
        nextCurrent[emoji] = nextUsers
        if (!has) {
          const existing = reactionOrderRef.current[entryKey] ?? []
          if (!existing.includes(emoji)) {
            reactionOrderRef.current[entryKey] = [...existing, emoji]
          }
        }
      }

      if (Object.keys(nextCurrent).length === 0) {
        const nextAll = { ...prev }
        delete nextAll[entryKey]
        delete reactionOrderRef.current[entryKey]
        return nextAll
      }

      return {
        ...prev,
        [entryKey]: nextCurrent,
      }
    })
  }

  const removeReaction = (entryKey: string, emoji: string) => {
    setReactionsByKey((prev) => {
      const current = prev[entryKey] ?? {}
      const users = current[emoji] ?? []
      if (!users.includes(CURRENT_USER_NAME)) return prev

      const nextUsers = users.filter((u) => u !== CURRENT_USER_NAME)
      const nextCurrent: Record<string, string[]> = { ...current }
      if (nextUsers.length === 0) {
        delete nextCurrent[emoji]
        const existing = reactionOrderRef.current[entryKey] ?? []
        reactionOrderRef.current[entryKey] = existing.filter((e) => e !== emoji)
      } else {
        nextCurrent[emoji] = nextUsers
      }

      if (Object.keys(nextCurrent).length === 0) {
        const nextAll = { ...prev }
        delete nextAll[entryKey]
        delete reactionOrderRef.current[entryKey]
        return nextAll
      }

      return {
        ...prev,
        [entryKey]: nextCurrent,
      }
    })
  }

  const openReactionPicker = (entryKey: string, origin: 'action' | 'add' = 'action') => {
    if (reactionPickerCloseTimeoutRef.current) {
      window.clearTimeout(reactionPickerCloseTimeoutRef.current)
      reactionPickerCloseTimeoutRef.current = null
    }
    setReactionPickerOrigin(origin)
    setOpenReactionPickerKey(entryKey)
  }

  const updateAddReactionPickerPos = (buttonEl: HTMLElement) => {
    const buttonRect = buttonEl.getBoundingClientRect()
    const pickerWidth = 234
    const margin = 6
    const viewportWidth = window.innerWidth

    // Calculate where dropdown center would be (aligned with button center)
    const buttonCenterX = buttonRect.left + buttonRect.width / 2
    const dropdownLeft = buttonCenterX - pickerWidth / 2
    const dropdownRight = buttonCenterX + pickerWidth / 2

    let offset = 0

    // If right edge would be outside viewport, shift left
    if (dropdownRight > viewportWidth - margin) {
      offset = -(dropdownRight - viewportWidth + margin)
    }
    // If left edge would be outside viewport, shift right
    else if (dropdownLeft < margin) {
      offset = margin - dropdownLeft
    }

    setAddPickerLeftOffset(offset)
  }

  const scheduleCloseReactionPicker = () => {
    if (reactionPickerCloseTimeoutRef.current) {
      window.clearTimeout(reactionPickerCloseTimeoutRef.current)
    }
    reactionPickerCloseTimeoutRef.current = window.setTimeout(() => {
      setOpenReactionPickerKey(null)
      reactionPickerCloseTimeoutRef.current = null
    }, 120)
  }

  const closeReactionPickerNow = () => {
    if (reactionPickerCloseTimeoutRef.current) {
      window.clearTimeout(reactionPickerCloseTimeoutRef.current)
      reactionPickerCloseTimeoutRef.current = null
    }
    setOpenReactionPickerKey(null)
  }

  const renderReactionsRow = (entryKey: string, style?: CSSProperties) => {
    const reactions = getReactionsForKey(entryKey)
    const existingOrder = reactionOrderRef.current[entryKey] ?? []
    const inReactions = Object.entries(reactions)
      .filter(([, users]) => (users?.length ?? 0) > 0)
      .map(([emoji]) => emoji)

    // Keep oldest-first order, append unknown emojis at the end.
    const nextOrder = [...existingOrder.filter((e) => inReactions.includes(e)), ...inReactions.filter((e) => !existingOrder.includes(e))]
    reactionOrderRef.current[entryKey] = nextOrder

    const items = nextOrder
      .map((emoji) => ({ emoji, users: reactions[emoji] ?? [] }))
      .filter((it) => it.users.length > 0)

    if (items.length === 0) return null

    return (
      <div
        style={{
          marginLeft: 38,
          marginTop: 6,
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          columnGap: 6,
          rowGap: 6,
          justifyContent: 'start',
          width: 'calc(100% - 48px)',
          boxSizing: 'border-box',
          ...style,
        }}
      >
        {items.map(({ emoji, users }) => (
          <div
            key={emoji}
            data-no-activate
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              removeReaction(entryKey, emoji)
            }}
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              padding: '2px 6px',
              borderRadius: 999,
              background: '#f2f2f2',
              fontSize: 11,
              color: '#2C2F2E',
              lineHeight: '14px',
              transition: 'background 0.15s ease',
              cursor: 'pointer',
              userSelect: 'none',
              width: '100%',
              minWidth: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#e0e0e0'
              setHoveredReaction({ entryKey, emoji })
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f2f2f2'
              setHoveredReaction((prev) => (prev?.entryKey === entryKey && prev?.emoji === emoji ? null : prev))
            }}
          >
            <span style={{ fontSize: 12, lineHeight: '12px' }}>{emoji}</span>
            <span style={{ fontSize: 10, color: '#666' }}>{users.length}</span>

            {hoveredReaction?.entryKey === entryKey && hoveredReaction?.emoji === emoji && (
              <div
                style={{
                  position: 'absolute',
                  top: -3,
                  left: '50%',
                  transform: 'translate(-50%, -100%)',
                  zIndex: 100000,
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    opacity: 0,
                    transform: 'scale(0.96)',
                    animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                    background: '#2C2F2E',
                    border: 'none',
                    borderRadius: 6,
                    padding: '6px 8px',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                    fontSize: 11,
                    color: '#fff',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {users.length ? users.join(', ') : 'Guest'}
                </div>
              </div>
            )}

          </div>
        ))}

        {/* Add-more placeholder (only if at least one reaction exists) */}
        {items.length > 0 && (
          <div
            data-reaction-picker-root
            data-no-activate
            data-add-reaction-trigger
            style={{ position: 'relative', width: '100%', minWidth: 0 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              role="button"
              tabIndex={0}
              data-no-activate
              data-add-reaction-trigger
              aria-label="Add reaction"
              onPointerDown={(e) => {
                e.stopPropagation()
                e.preventDefault()
              }}
              onMouseDown={(e) => {
                e.stopPropagation()
                e.preventDefault()
              }}
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                setIsBoxActive(false)
                // Toggle: if already open, close it
                if (openReactionPickerKey === entryKey && reactionPickerOrigin === 'add') {
                  setOpenReactionPickerKey(null)
                  return
                }
                const buttonEl = e.currentTarget as HTMLElement
                addReactionAnchorRef.current = buttonEl
                updateAddReactionPickerPos(buttonEl)
                openReactionPicker(entryKey, 'add')
              }}
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '7px 6px',
                borderRadius: 999,
                background: '#f2f2f2',
                color: '#888',
                lineHeight: '14px',
                transition: 'background 0.15s ease',
                cursor: 'pointer',
                userSelect: 'none',
                width: '100%',
                minWidth: 0,
              }}
              onMouseEnter={(e) => {
                ;(e.currentTarget as HTMLDivElement).style.background = '#e0e0e0'
              }}
              onMouseLeave={(e) => {
                ;(e.currentTarget as HTMLDivElement).style.background = '#f2f2f2'
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', pointerEvents: 'none' }}>
                <circle cx="12" cy="12" r="9" />
                <path d="M9 10h.01" />
                <path d="M15 10h.01" />
                <path d="M8 14c1.2 1.3 2.6 2 4 2s2.8-.7 4-2" />
              </svg>
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 5,
                  bottom: 5,
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  background: '#888',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <svg width="6" height="6" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', pointerEvents: 'none' }}>
                  <path d="M12 5v14" />
                  <path d="M5 12h14" />
                </svg>
              </div>
            </div>
            {/* Add Reaction Emoji Picker rendered via Portal to containerRef */}
          </div>
        )}
      </div>
    )
  }

  useEffect(() => {
    if (!openReactionPickerKey) return

    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null
      if (!target) return
      if (target.closest('[data-reaction-picker-root]')) return
      if (target.closest('[data-reaction-picker]')) return
      setOpenReactionPickerKey(null)
    }

    document.addEventListener('pointerdown', onPointerDown, true)

    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [openReactionPickerKey])

  useEffect(() => {
    if (!openReactionPickerKey) {
      hideButtonTooltip()
    }
  }, [openReactionPickerKey])

  useEffect(() => {
    if (!selectionPreview) {
      setIsQuoteTruncated(false)
      return
    }
    const updateTruncation = () => {
      const el = quoteTextRef.current
      if (!el) return
      setIsQuoteTruncated(el.scrollWidth > el.clientWidth)
    }
    updateTruncation()
    window.addEventListener('resize', updateTruncation)
    return () => {
      window.removeEventListener('resize', updateTruncation)
    }
  }, [selectionPreview])

  const submitComment = () => {
    const trimmed = value.trim()
    // Allow submit if there's text, new files, or existing attachments (in edit mode)
    if (!trimmed && selectedFiles.length === 0 && editingExistingAttachments.length === 0) return

    if (editingCommentIndex !== null) {
      const newAttachments = selectedFiles.map((file) => ({
        name: file.name,
        type: file.type,
        url: URL.createObjectURL(file),
      }))
      const mergedAttachments = [...editingExistingAttachments, ...newAttachments]

      setCommentsAndNotify((prev) =>
        prev.map((entry, i) => {
          if (i !== editingCommentIndex) return entry
          return {
            ...entry,
            text: trimmed,
            attachments: mergedAttachments.length ? mergedAttachments : undefined,
          }
        })
      )
      setEditingCommentIndex(null)
      setValue('')
      setEditingExistingAttachments([])
      clearAllFiles()
      setIsCollapsed(true)
      setIsBoxActive(false)
      setIsFocused(false)
      setExpandResetKey((k) => k + 1)
      syncHoverStateAfterCollapse()
      return
    }

    const attachments = selectedFiles.map((file) => ({
      name: file.name,
      type: file.type,
      url: URL.createObjectURL(file),
    }))
    onSubmit(trimmed)
    setCommentsAndNotify((prev) => [
      ...prev,
      {
        text: trimmed,
        attachments: attachments.length ? attachments : undefined,
        createdAt: Date.now(),
      },
    ])
    setValue('')
    clearAllFiles()
    setIsCollapsed(true)
    setIsBoxActive(false)
    setIsFocused(false)
    syncHoverStateAfterCollapse()
  }

  const cancelEdit = () => {
    setEditingCommentIndex(null)
    setValue('')
    setEditingExistingAttachments([])
    clearAllFiles()
    setIsDragOver(false)
    setExpandResetKey((k) => k + 1)
  }

  if (!isOpen || !anchor) return null

  return (
    <div
      ref={containerRef}
      onPointerDownCapture={(event) => {
        // Capture phase: set blocking flag BEFORE bubble phase handlers run
        const target = event.target as HTMLElement
        if (target?.closest?.('[data-no-activate]')) {
          blockActivationRef.current = true
          // Clear the flag after events settle
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              blockActivationRef.current = false
            })
          })
        }
      }}
      onMouseDown={(event) => {
        if (event.defaultPrevented) return
        // If expand button was just clicked, skip activation
        if (blockActivationRef.current) {
          return
        }
        // If picker was just closed by global handler, skip activation
        if (closingPickerRef.current) {
          return
        }
        // If emoji dropdown is open, don't activate/expand box at all
        // (the picker handles its own clicks)
        if (openReactionPickerKey) {
          const targetEl = event.target as HTMLElement | null
          // If clicking inside the picker, let the picker handle it
          if (targetEl?.closest('[data-reaction-picker]') || targetEl?.closest('[data-reaction-picker-root]')) {
            return
          }
          // If clicking outside picker, close it but don't expand
          setOpenReactionPickerKey(null)
          return
        }
        const targetEl = event.target as HTMLElement | null
        if (targetEl?.closest('[data-add-reaction-trigger]')) {
          return
        }
        // Don't activate/expand when clicking on reaction picker (portaled dropdowns)
        if (targetEl?.closest('[data-reaction-picker]')) {
          return
        }
        // Don't activate/expand when clicking on menu dropdowns
        if (targetEl?.closest('[data-main-menu]') || targetEl?.closest('[data-reply-menu]')) {
          return
        }
        if (!targetEl?.closest('[data-no-activate]')) {
          setIsBoxActive(true)
          if (isCollapsed) {
            expandBox()
          }
        }
        if (priorityRef.current && !priorityRef.current.contains(event.target as Node)) {
          setIsPriorityOpen(false)
        }
      }}
      onMouseEnter={handleBoxMouseEnter}
      onMouseLeave={handleBoxMouseLeave}
      onAnimationEnd={() => {
        hasAnimatedRef.current = true
      }}
      onClick={(event) => {
        if (event.defaultPrevented) return
        // If picker was just closed, don't expand
        if (closingPickerRef.current) {
          closingPickerRef.current = false
          return
        }
        // If emoji picker is open, don't expand - let picker handle clicks
        if (openReactionPickerKey) {
          return
        }
        const targetEl = event.target as HTMLElement | null
        if (targetEl?.closest('[data-add-reaction-trigger]')) {
          return
        }
        if (targetEl?.closest('[data-no-activate]')) {
          return
        }
        // Don't expand when clicking on reaction picker (portaled dropdowns)
        if (targetEl?.closest('[data-reaction-picker]')) {
          return
        }
        // Don't expand when clicking on menu dropdowns
        if (targetEl?.closest('[data-main-menu]') || targetEl?.closest('[data-reply-menu]')) {
          return
        }
        if (isCollapsed) {
          expandBox()
        }
      }}
      style={{
        position: useStaticPosition ? 'relative' : 'absolute',
        top: useStaticPosition ? 0 : -5,
        left: useStaticPosition ? 0 : 0,
        transform: useStaticPosition ? 'none' : `translate3d(${anchor.left}px, ${anchor.top}px, 0)`,
        // Always teleport: instant position, snap effect handled via animation.
        transition: 'none',
        width: 260,
        fontFamily: 'Satoshi, Inter Variable, system-ui',
        color: '#2C2F2E',
        zIndex: useStaticPosition ? 'auto' : 60,
        overflow: 'visible',
        cursor: isCollapsed ? 'pointer' : 'default',
        willChange: useStaticPosition ? 'auto' : 'transform',
      }}
      data-collapsed={isCollapsed ? 'true' : 'false'}
      data-comments-count={comments.length}
      data-box-active={isBoxActive ? 'true' : 'false'}
      data-comment-thread-id={debugId ?? undefined}
      aria-live="polite"
    >
      <div
        onClick={(e) => {
          if (isCollapsed && !e.defaultPrevented) {
            const targetEl = e.target as HTMLElement | null
            if (targetEl?.closest('[data-add-reaction-trigger]')) {
              return
            }
            if (!targetEl?.closest('[data-no-activate]')) {
              e.stopPropagation()
              expandBox()
            }
          }
        }}
        style={{
          width: '100%',
          background: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)',
          border: '1px solid #e0e0e0',
          borderRadius: 10,
          boxShadow: (isFocused || isTextHighlighted || isBoxHovering) ? '0 4px 12px rgba(0,0,0,0.12)' : 'none',
          padding: '12px 10px 10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          // Animation: Skip if already animated, or if box is invisible (parent controls visibility)
          opacity: (skipAnimation || hasAnimatedRef.current || isInvisible) ? 1 : 0,
          transform: (skipAnimation || hasAnimatedRef.current || isInvisible) ? 'scale(1)' : 'scale(0.96)',
          animation: (skipAnimation || hasAnimatedRef.current || isInvisible) ? 'none' : 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
          overflow: 'visible',
          position: 'relative',
        }}
      >
      {/* Minimize button - shown when onMinimize is provided (mini mode with individual expand) */}
      {onMinimize && (
        <button
          type="button"
          data-comment-minimize
          data-no-activate
          aria-label="Minimize"
          onClick={(e) => {
            e.stopPropagation()
            hideButtonTooltip()
            onMinimize()
          }}
          style={{
            position: 'absolute',
            top: -8,
            right: -8,
            width: 22,
            height: 22,
            padding: 0,
            border: '1px solid #e0e0e0',
            borderRadius: '50%',
            background: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#888',
            transition: 'background 0.15s ease, color 0.15s ease, border-color 0.15s ease',
            zIndex: 10,
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
          }}
          onMouseEnter={(e) => {
            handleBoxMouseEnter()
            e.currentTarget.style.background = '#f2f2f2'
            e.currentTarget.style.color = '#2C2F2E'
            e.currentTarget.style.borderColor = '#b7b7b7'
            showButtonTooltip(e, 'Collapse')
          }}
          onMouseLeave={(e) => {
            handleBoxMouseLeave()
            e.currentTarget.style.background = '#fff'
            e.currentTarget.style.color = '#888'
            e.currentTarget.style.borderColor = '#e0e0e0'
            hideButtonTooltip()
          }}
        >
          {/* Collapse/minimize icon (chevron up into line) */}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
            <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      {/* Priority accent - corner triangle */}
      {/* Scrollable comments area (textarea stays outside, so it behaves like sticky) */}
      <div
        className="thin-scrollbar"
        style={{
          maxHeight: !isCollapsed ? COMMENT_SCROLL_MAX_HEIGHT : undefined,
          overflowY: !isCollapsed ? 'auto' : 'visible',
          overflowX: 'hidden',
          pointerEvents: 'auto',
        }}
        data-comment-scroll
      >
      <div ref={threadContainerRef} style={{ display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
        {comments.length > 1 && (
          <div
            style={{
              position: 'absolute',
              left: 14,
              top: threadLineTop ?? 16,
              bottom: threadLineBottom ?? 16,
              width: 1,
              background: '#e0e0e0',
              borderRadius: 1,
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        )}
        {/* Main comment block (hover area) */}
        <div
          onMouseEnter={() => setIsHoveringMainComment(true)}
          onMouseLeave={() => {
            setIsHoveringMainComment(false)
          }}
        >
            {/* User info row */}
            <div style={{ display: 'flex', alignItems: 'center', paddingTop: 2, paddingRight: 3 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                }}
              >
                <div
                  data-thread-avatar
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: '#2C2F2E',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    letterSpacing: 0.3,
                    flexShrink: 0,
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  VM
                </div>
                <div style={{ fontSize: 11, fontWeight: 500, color: '#2C2F2E', marginLeft: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, maxWidth: 122 }}>
                  Guest
                </div>
              </div>
              {mainHasContent && !isHoveringMainComment && !isBoxHovering && editingCommentIndex === null && (
                <span style={{ marginLeft: 'auto', fontSize: 10, color: '#888', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  {formatRelativeTime(comments[0].createdAt, currentTime)}
                </span>
              )}

              {mainHasContent && (isHoveringMainComment || isBoxHovering || (openReactionPickerKey === mainEntryKey && reactionPickerOrigin === 'action')) && editingCommentIndex === null && (
                <div
                  ref={mainActionBarRef}
                  data-no-activate
                  data-reaction-picker-root
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                    background: '#fff',
                    border: '1px solid #e0e0e0',
                    borderRadius: 6,
                    padding: '4px 6px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    zIndex: isMainMenuOpen || (openReactionPickerKey === mainEntryKey && reactionPickerOrigin === 'action') ? 100001 : 10,
                    position: 'relative',
                    pointerEvents: 'auto',
                  }}
                >
                  {/* Thumb/Reaction */}
                  <div
                    ref={mainActionTriggerRef}
                    data-no-activate
                    style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                    onMouseEnter={() => openReactionPicker(mainEntryKey)}
                    onMouseLeave={scheduleCloseReactionPicker}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label="Reaction"
                      onClick={(e) => {
                        e.stopPropagation()
                        const had = hasCurrentUserReacted(mainEntryKey, '👍')
                        if (!had) recordRecentReactionEmoji('👍')
                        toggleReaction(mainEntryKey, '👍')
                        setOpenReactionPickerKey(null)
                      }}
                      style={{
                        width: 16,
                        height: 16,
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        borderRadius: 5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#888',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#2C2F2E'
                        e.currentTarget.style.background = '#f2f2f2'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#888'
                        e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 169 158" fill="currentColor" style={{ display: 'block' }}>
                        <path
                          d={`M8.5 133.7V72.9c0-1.6.6-3.1 1.8-4.3 1.2-1.2 2.6-1.8 4.3-1.8H42c1.6 0 3.1.6 4.3 1.8 1.2 1.2 1.8 2.6 1.8 4.3v60.8c0 1.6-.6 3.1-1.8 4.3-1.2 1.2-2.6 1.8-4.3 1.8H14.6c-1.6 0-3.1-.6-4.3-1.8-1.2-1.2-1.8-2.6-1.8-4.3zm12.2-12.1c0 1.7.6 3.2 1.8 4.3 1.2 1.2 2.6 1.8 4.3 1.8 1.6 0 3.1-.6 4.3-1.8 1.2-1.2 1.8-2.6 1.8-4.3 0-1.6-.6-3.1-1.8-4.3-1.2-1.2-2.6-1.8-4.3-1.8-1.7 0-3.2.6-4.3 1.8-1.2 1.2-1.8 2.6-1.8 4.3zm33.4 12.1V72.8c0-1.6.6-3 1.7-4.1 1.1-1.2 2.5-1.8 4.1-1.9 1.5-.1 3.9-2 7.2-5.6 3.3-3.6 6.5-7.4 9.6-11.5 4.3-5.5 7.5-9.3 9.6-11.4 1.1-1.1 2.1-2.7 2.9-4.6.8-1.9 1.4-3.4 1.7-4.6.3-1.2.7-3.1 1.3-5.7.4-2.5.8-4.4 1.2-5.8.3-1.4 1-3 1.9-4.9.9-1.9 2-3.5 3.2-4.7 1.2-1.2 2.6-1.8 4.3-1.8 2.9 0 5.5.3 7.8 1s4.2 1.5 5.7 2.5 2.8 2.3 3.8 3.8c1 1.6 1.8 3 2.3 4.3.5 1.3.9 2.8 1.1 4.7.3 1.9.4 3.3.5 4.3v3.7c0 2.4-.3 4.8-.9 7.2-.6 2.4-1.2 4.3-1.8 5.7-.6 1.4-1.5 3.2-2.6 5.3-.2.4-.5.9-.9 1.7-.4.8-.8 1.5-1 2.1-.3.6-.5 1.4-.8 2.3h26.3c4.9 0 9.2 1.8 12.8 5.4s5.4 7.9 5.4 12.8c0 5.4-1.7 10.2-5.2 14.2.9 2.8 1.4 5.2 1.4 7.2.2 4.8-1.2 9.2-4.1 13 1.1 3.5 1.1 7.3 0 11.1-.9 3.6-2.7 6.6-5.1 8.9.6 7.1-1 12.8-4.7 17.2-4.1 4.8-10.3 7.3-18.7 7.4h-12.2c-4.2 0-8.7-.5-13.7-1.5-4.9-1-8.8-1.9-11.5-2.8-2.8-.9-6.6-2.1-11.4-3.8-7.8-2.7-12.8-4.1-15-4.2-1.6-.1-3.1-.7-4.3-1.9-1.3-1-1.9-2.4-1.9-4.1z`}
                        />
                      </svg>
                    </button>
                    {/* Main Action Emoji Picker rendered via Portal to containerRef */}
                  </div>

                  {/* Check/Done */}
                  <button
                    type="button"
                    aria-label="Done"
                    data-comment-done
                    data-no-activate
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      hideButtonTooltip()
                      onCancel()
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                    style={{
                      width: 16,
                      height: 16,
                      padding: 0,
                      border: 'none',
                      borderRadius: 5,
                      background: 'transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#28A745',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#22943d'
                      e.currentTarget.style.background = '#f2f2f2'
                      showButtonTooltip(e, 'Resolve')
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#28A745'
                      e.currentTarget.style.background = 'transparent'
                      hideButtonTooltip()
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                      <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>

                  {/* More actions "..." */}
                  <div
                    data-main-menu-trigger
                    ref={mainMenuTriggerRef}
                    style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                    onMouseEnter={() => {
                      if (editingCommentIndex === 0) return
                      setIsMainMenuOpen(true)
                    }}
                    onMouseLeave={() => setIsMainMenuOpen(false)}
                  >
                    <button
                      type="button"
                      aria-label="More actions"
                      style={{
                        width: 16,
                        height: 16,
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        borderRadius: 5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#888',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#2C2F2E'
                        e.currentTarget.style.background = '#f2f2f2'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#888'
                        e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="M5 12H5.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        <path d="M12 12H12.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        <path d="M19 12H19.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    </button>
                    {/* Main Menu rendered via Portal to containerRef */}
                  </div>
                </div>
              )}
            </div>

            {comments[0] && (
              <div style={{ marginLeft: 38, marginTop: -2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                {editingCommentIndex === 0 ? (
                  <div
                    style={{
                      borderWidth: isDragOver ? 1.5 : 1,
                      borderStyle: isDragOver ? 'dashed' : 'solid',
                      borderRadius: 6,
                      padding: '6px 8px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1,
                      borderColor: '#b7b7b7',
                      background: isDragOver ? '#fafafa' : '#fff',
                    }}
                    onDragEnter={(e) => { e.preventDefault(); setIsDragOver(true) }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setIsDragOver(true) }}
                    onDragLeave={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      const x = e.clientX
                      const y = e.clientY
                      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
                        setIsDragOver(false)
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      setIsDragOver(false)
                      const collected: File[] = []
                      if (e.dataTransfer.items && e.dataTransfer.items.length) {
                        for (let i = 0; i < e.dataTransfer.items.length; i++) {
                          const item = e.dataTransfer.items[i]
                          if (item.kind === 'file') {
                            const f = item.getAsFile()
                            if (f) collected.push(f)
                          }
                        }
                      }
                      if (!collected.length) {
                        collected.push(...Array.from(e.dataTransfer.files || []))
                      }
                      if (collected.length > 0) {
                        addFiles(collected)
                      }
                    }}
                  >
                    <textarea
                      ref={textareaRef}
                      value={value}
                      spellCheck={false}
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const next = e.target.value
                        if (next.length > MAX_COMMENT_CHARS) {
                          maybeShowCharLimitToast()
                          setValue(next.slice(0, MAX_COMMENT_CHARS))
                          return
                        }
                        setValue(next)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          submitComment()
                        }
                        if (e.key === 'Escape') {
                          setEditingCommentIndex(null)
                          setValue('')
                          setEditingExistingAttachments([])
                          clearAllFiles()
                        }
                      }}
                      rows={1}
                      className="thin-scrollbar"
                      style={{
                        width: '100%',
                        resize: 'none',
                        border: 'none',
                        padding: 0,
                        fontSize: 12,
                        fontFamily: 'Satoshi, Inter Variable, system-ui',
                        lineHeight: `${TEXTAREA_LINE_HEIGHT}px`,
                        minHeight: TEXTAREA_LINE_HEIGHT,
                        maxHeight: TEXTAREA_MAX_HEIGHT,
                        overflowY: 'hidden',
                        outline: 'none',
                        background: '#fff',
                        boxSizing: 'border-box',
                      }}
                    />
                    {editingAttachmentItems.length > 0 && (
                      <div
                        style={{
                          marginTop: 0,
                          overflowX: 'auto',
                          overflowY: 'visible',
                          marginLeft: -8,
                          marginRight: -8,
                          paddingLeft: 8,
                          paddingRight: 8,
                          paddingTop: 2,
                          scrollbarWidth: 'thin',
                          scrollbarColor: 'transparent transparent',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.scrollbarColor = 'rgba(0,0,0,0.2) transparent'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.scrollbarColor = 'transparent transparent'
                        }}
                      >
                        <div style={{ display: 'flex', gap: 8, paddingBottom: 4 }}>
                          {editingAttachmentItems.map((item, index) => {
                            const attachment = item.kind === 'existing'
                              ? item.attachment
                              : { name: item.file.name, type: item.file.type, url: item.url ?? '' }
                            const url = attachment.url
                            const isImage = attachment.type.startsWith('image/')
                            const isPdf = attachment.type === 'application/pdf'
                            const isHovering = hoveringIndex === index
                            const isLoading = item.kind === 'new' && item.fileId !== undefined
                              ? loadingIndices.has(item.fileId)
                              : false
                            const progress = item.kind === 'new' && item.fileId !== undefined
                              ? uploadProgress.get(item.fileId) ?? 0
                              : 100

                            const getExtension = (name: string) => {
                              const parts = name.split('.')
                              return parts.length > 1 ? parts.pop()?.toUpperCase() || '' : ''
                            }

                            const handleFileClick = () => {
                              if (isLoading || !url) return
                              if (!isImage) {
                                const a = document.createElement('a')
                                a.href = url
                                a.download = attachment.name
                                document.body.appendChild(a)
                                a.click()
                                document.body.removeChild(a)
                              }
                            }

                            const handleRemove = () => {
                              if (item.kind === 'new') {
                                removeFileAtIndex(item.fileIndex)
                                return
                              }
                              removeExistingAttachmentAt(item.existingIndex)
                            }

                            return (
                              <div key={item.key} style={{ flexShrink: 0 }}>
                                {isImage && url ? (
                                  <div
                                    style={{
                                      position: 'relative',
                                      width: 56,
                                      height: 56,
                                      borderRadius: 6,
                                      border: isHovering ? '1.5px solid #888' : '1.5px solid #e0e0e0',
                                      overflow: 'hidden',
                                      background: '#f7f7f7',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: isLoading ? 'wait' : 'zoom-in',
                                    }}
                                    data-lightbox-trigger
                                    onClick={() => {
                                      if (isLoading) return
                                      openLightbox(url)
                                    }}
                                    onMouseEnter={() => setHoveringIndex(index)}
                                    onMouseLeave={() => setHoveringIndex(null)}
                                  >
                                    <img
                                      src={url}
                                      alt={attachment.name}
                                      style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        opacity: isLoading ? 0.5 : 1,
                                        pointerEvents: 'none',
                                      }}
                                    />

                                    {isLoading && (
                                      <div
                                        style={{
                                          position: 'absolute',
                                          left: 6,
                                          right: 6,
                                          bottom: 6,
                                          height: 4,
                                          background: 'rgba(0,0,0,0.08)',
                                          borderRadius: 999,
                                          overflow: 'hidden',
                                        }}
                                      >
                                        <div
                                          style={{
                                            width: `${progress}%`,
                                            height: '100%',
                                            background: '#2C2F2E',
                                            transition: 'width 80ms linear',
                                          }}
                                        />
                                      </div>
                                    )}

                                    <button
                                      type="button"
                                      aria-label="Remove file"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        handleRemove()
                                      }}
                                      style={{
                                        position: 'absolute',
                                        top: 3,
                                        right: 3,
                                        width: 16,
                                        height: 16,
                                        borderRadius: '50%',
                                        border: 'none',
                                        background: '#2C2F2E',
                                        color: '#fff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        padding: 0,
                                      }}
                                    >
                                      <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                        <path d="M6 6L18 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                        <path d="M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                      </svg>
                                    </button>
                                  </div>
                                ) : (
                                  <div
                                    style={{
                                      position: 'relative',
                                      width: 56,
                                      height: 56,
                                      borderRadius: 6,
                                      border: isHovering ? '1.5px solid #888' : '1.5px solid #e0e0e0',
                                      overflow: 'hidden',
                                      background: '#f7f7f7',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: isLoading ? 'wait' : 'pointer',
                                    }}
                                    onClick={handleFileClick}
                                    onMouseEnter={() => setHoveringIndex(index)}
                                    onMouseLeave={() => setHoveringIndex(null)}
                                  >
                                    <div
                                      style={{
                                        position: 'absolute',
                                        top: '50%',
                                        left: '50%',
                                        transform: 'translate(-50%, -50%)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 2,
                                        width: '100%',
                                        padding: '0 4px',
                                        opacity: isLoading ? 0 : (isHovering ? 0 : 1),
                                      }}
                                    >
                                      {isPdf ? (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                          <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                          <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                      ) : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                          <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                          <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                      )}
                                      <div
                                        style={{
                                          fontSize: 8,
                                          fontWeight: 600,
                                          color: '#2C2F2E',
                                          textTransform: 'uppercase',
                                        }}
                                      >
                                        {getExtension(attachment.name) || 'FILE'}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 7,
                                          color: '#888',
                                          maxWidth: '100%',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                          whiteSpace: 'nowrap',
                                          textAlign: 'center',
                                        }}
                                      >
                                        {attachment.name}
                                      </div>
                                    </div>

                                    {isLoading && (
                                      <div
                                        style={{
                                          position: 'absolute',
                                          left: 6,
                                          right: 6,
                                          bottom: 6,
                                          height: 4,
                                          background: 'rgba(0,0,0,0.08)',
                                          borderRadius: 999,
                                          overflow: 'hidden',
                                        }}
                                      >
                                        <div
                                          style={{
                                            width: `${progress}%`,
                                            height: '100%',
                                            background: '#2C2F2E',
                                            transition: 'width 80ms linear',
                                          }}
                                        />
                                      </div>
                                    )}

                                    {isHovering && !isLoading && (
                                      <div
                                        style={{
                                          position: 'absolute',
                                          top: '50%',
                                          left: '50%',
                                          transform: 'translate(-50%, -50%)',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: 2,
                                          pointerEvents: 'none',
                                        }}
                                      >
                                        {isPdf ? (
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                            <path d="M18 13V19C18 19.5304 17.7893 20.0391 17.4142 20.4142C17.0391 20.7893 16.5304 21 16 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V8C3 7.46957 3.21071 6.96086 3.58579 6.58579C3.96086 6.21071 4.46957 6 5 6H11" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <path d="M15 3H21V9" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <path d="M10 14L21 3" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                          </svg>
                                        ) : (
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                            <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <path d="M7 10L12 15L17 10" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <path d="M12 15V3" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                          </svg>
                                        )}
                                      </div>
                                    )}

                                    <button
                                      type="button"
                                      aria-label="Remove file"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        handleRemove()
                                      }}
                                      style={{
                                        position: 'absolute',
                                        top: 3,
                                        right: 3,
                                        width: 16,
                                        height: 16,
                                        borderRadius: '50%',
                                        border: 'none',
                                        background: '#2C2F2E',
                                        color: '#fff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        padding: 0,
                                      }}
                                    >
                                      <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                        <path d="M6 6L18 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                        <path d="M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                      </svg>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: 4,
                      }}
                    >
                      <button
                        type="button"
                        disabled={!canSend}
                        onClick={(e) => {
                          hideButtonTooltip()
                          submitComment()
                        }}
                        aria-label="Save"
                        style={{
                          width: 22,
                          height: 22,
                          padding: 0,
                          borderRadius: 6,
                          border: 'none',
                          background: canSend ? '#2C2F2E' : '#f2f2f2',
                          color: canSend ? '#fff' : '#b7b7b7',
                          cursor: canSend ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onMouseEnter={(e) => {
                          if (!canSend) return
                          e.currentTarget.style.background = '#1a1c1b'
                          showButtonTooltip(e, 'Save')
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = canSend ? '#2C2F2E' : '#f2f2f2'
                          hideButtonTooltip()
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        aria-label="Attach file"
                        onClick={() => {
                          hideButtonTooltip()
                          fileInputRef.current?.click()
                        }}
                        style={{
                          width: 22,
                          height: 22,
                          border: 'none',
                          background: '#f2f2f2',
                          cursor: 'pointer',
                          borderRadius: 6,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#666',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = '#2C2F2E'
                          showButtonTooltip(e, 'Attach file')
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = '#666'
                          hideButtonTooltip()
                        }}
                      >
                        <span style={{ display: 'inline-flex' }}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                            <path d="M12 16V4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M8 8L12 4L16 8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M4 16V20H20V16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel editing"
                        onClick={() => {
                          hideButtonTooltip()
                          cancelEdit()
                        }}
                        style={{
                          width: 22,
                          height: 22,
                          border: 'none',
                          background: '#f2f2f2',
                          cursor: 'pointer',
                          borderRadius: 6,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#666',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = '#2C2F2E'
                          showButtonTooltip(e, 'Cancel')
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = '#666'
                          hideButtonTooltip()
                        }}
                      >
                        <span style={{ display: 'inline-flex' }}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                            <path d="M6 6L18 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                            <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                          </svg>
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  comments[0].text.trim().length > 0 && (
                    <div data-no-activate onMouseDown={(e) => { e.stopPropagation(); e.preventDefault() }} onClick={(e) => { e.stopPropagation() }}>
                      <ExpandableText
                        text={comments[0].text}
                        resetKey={expandResetKey}
                        forceCollapsed={isCollapsed}
                        onBeforeExpand={() => {
                          blockActivationRef.current = true
                        }}
                        onExpandClick={() => {
                          expandBoxNoActivate()
                        }}
                      />
                    </div>
                  )
                )}
                {editingCommentIndex !== 0 && getEntryAttachments(comments[0]).length > 0 && (
                  <div
                    style={{
                      marginTop: 0,
                      paddingTop: 2,
                      overflowX: 'auto',
                      overflowY: 'visible',
                      paddingBottom: 2,
                      scrollbarWidth: 'thin',
                      scrollbarColor: 'transparent transparent',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.scrollbarColor = 'rgba(0,0,0,0.2) transparent'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.scrollbarColor = 'transparent transparent'
                    }}
                  >
                    <div style={{ display: 'flex', gap: 10, paddingBottom: 2 }}>
                      {getEntryAttachments(comments[0]).map((attachment, index) => {
                        const isImage = attachment.type.startsWith('image/')
                        const isPdf = attachment.type === 'application/pdf'
                        const key = `main-${index}`
                        const isHovering = hoveredFinalAttachment === key

                        const handleFileClick = () => {
                          if (!attachment.url) return
                          if (!isImage) {
                            const a = document.createElement('a')
                            a.href = attachment.url
                            a.download = attachment.name
                            document.body.appendChild(a)
                            a.click()
                            document.body.removeChild(a)
                          }
                        }

                        return (
                          <div key={key} style={{ flexShrink: 0 }}>
                            <div
                              data-lightbox-trigger
                              style={{
                                position: 'relative',
                                width: 64,
                                height: 64,
                                borderRadius: 8,
                                border: '1.5px solid #e0e0e0',
                                overflow: 'hidden',
                                background: '#f7f7f7',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: isImage ? 'zoom-in' : 'pointer',
                              }}
                              onClick={() => {
                                if (!isImage) {
                                  handleFileClick()
                                  return
                                }
                                lightboxOpeningRef.current = true
                                setLightboxUrl(attachment.url)
                                setLightboxOpen(true)
                                setLightboxScale(1)
                              }}
                              onMouseEnter={() => setHoveredFinalAttachment(key)}
                              onMouseLeave={() => setHoveredFinalAttachment((prev) => (prev === key ? null : prev))}
                            >
                              {isImage ? (
                                <img
                                  src={attachment.url}
                                  alt={attachment.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 2,
                                    padding: '0 6px',
                                  }}
                                >
                                  {isPdf ? (
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                      <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                      <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                  ) : (
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                      <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                      <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                  )}
                                  <div style={{ fontSize: 9, fontWeight: 600, color: '#2C2F2E', textTransform: 'uppercase' }}>
                                    {attachment.name.split('.').pop()?.toUpperCase() || 'FILE'}
                                  </div>
                                  <div style={{ fontSize: 8, color: '#888', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {attachment.name}
                                  </div>
                                </div>
                              )}

                              {isImage && isHovering && (
                                <div
                                  style={{
                                    position: 'absolute',
                                    inset: 0,
                                    background: 'rgba(0,0,0,0.15)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    pointerEvents: 'none',
                                  }}
                                >
                                  <div
                                    style={{
                                      width: 26,
                                      height: 26,
                                      borderRadius: 999,
                                      background: 'rgba(255,255,255,0.92)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                      <circle cx="11" cy="11" r="7" stroke="#2C2F2E" strokeWidth="2" />
                                      <path d="M20 20L16.5 16.5" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" />
                                    </svg>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {editingCommentIndex !== 0 && renderReactionsRow(mainEntryKey, { marginLeft: 0, width: '100%' })}
              </div>
            )}
          </div>

        {/* Show "n Antworten anzeigen" button if there are hidden replies */}
        {(() => {
          const allReplies = comments.slice(1)
          const hiddenCount = allReplies.length - 2
          const shouldShowButton = hiddenCount > 0 && !showAllReplies

          if (shouldShowButton) {
            return (
              <button
                data-no-activate
                onClick={(e) => {
                  e.stopPropagation()
                  e.preventDefault()
                  if (isCollapsed) {
                    expandBoxNoActivate()
                    const scroller = (e.currentTarget as HTMLElement).closest('[data-comment-scroll]') as HTMLElement | null
                    if (scroller) {
                      requestAnimationFrame(() => {
                        scroller.scrollTop = 0
                        requestAnimationFrame(() => {
                          scroller.scrollTop = 0
                        })
                      })
                    }
                  }
                  setShowAllReplies(true)
                }}
                onMouseDown={(e) => {
                  e.stopPropagation()
                  // Make this reliable even when focus changes swallow the click.
                  e.preventDefault()

                  // Start revealing immediately on mousedown to feel snappier.
                  setShowAllReplies(true)

                  if (isCollapsed) {
                    expandBoxNoActivate()
                    const scroller = (e.currentTarget as HTMLElement).closest('[data-comment-scroll]') as HTMLElement | null
                    if (scroller) {
                      requestAnimationFrame(() => {
                        scroller.scrollTop = 0
                        requestAnimationFrame(() => {
                          scroller.scrollTop = 0
                        })
                      })
                    }
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  background: '#f5f5f5',
                  border: 'none',
                  borderRadius: 4,
                  padding: '4px 8px',
                  marginTop: 6,
                  marginLeft: 38,
                  fontSize: 10,
                  fontWeight: 500,
                  color: '#666',
                  cursor: 'pointer',
                  userSelect: 'none',
                  transition: 'background 0.15s ease, color 0.15s ease',
                  pointerEvents: 'auto', // Override parent's pointerEvents: none when collapsed
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#ebebeb'; e.currentTarget.style.color = '#2C2F2E' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#f5f5f5'; e.currentTarget.style.color = '#666' }}
              >
                {hiddenCount} {hiddenCount === 1 ? 'Reply' : 'Replies'} anzeigen
              </button>
            )
          }
          return null
        })()}

        {(() => {
          const allReplies = comments.slice(1)
          // If showAllReplies, show all. Otherwise show only last 2.
          const visibleReplies = showAllReplies
            ? allReplies
            : allReplies.slice(-2)
          // Calculate the offset for correct global index
          const startOffset = showAllReplies ? 0 : Math.max(0, allReplies.length - 2)
          // Check if this reply is a "newly revealed" one (hidden before, now shown)
          const hiddenCount = allReplies.length - 2

          return visibleReplies.map((entry, visibleIndex) => {
            const index = startOffset + visibleIndex // This is the index within allReplies (comments.slice(1))
            const isNewlyRevealed = showAllReplies && hiddenCount > 0 && visibleIndex < hiddenCount
            // For lots of replies, show instantly (no long stagger delays).
            const shouldAnimateNewlyRevealed = isNewlyRevealed && hiddenCount <= 8
            const animationDelay = shouldAnimateNewlyRevealed ? `${visibleIndex * 40}ms` : undefined
            return (
          <div
            key={`${entry.text}-${index + 1}`}
            style={{
              marginTop: 4,
              pointerEvents: isMainMenuOpen ? 'none' : 'auto',
              animation: shouldAnimateNewlyRevealed ? 'replySlideIn 140ms cubic-bezier(0.4,0.2,0.2,1) forwards' : undefined,
              animationDelay,
              opacity: shouldAnimateNewlyRevealed ? 0 : 1, // Start invisible for animation
            }}
            onMouseEnter={() => {
              if (isMainMenuOpen) return
              setHoveredReplyIndex(index)
            }}
            onMouseMove={() => {
              // Also update on move to handle cases where element appears under cursor
              if (isMainMenuOpen) return
              if (hoveredReplyIndex !== index) setHoveredReplyIndex(index)
            }}
            onMouseLeave={() => {
              if (isMainMenuOpen) return
              setHoveredReplyIndex((prev) => (prev === index ? null : prev))
              setOpenReplyMenuIndex((prev) => (prev === index ? null : prev))
            }}
          >
            {/* Reply user info row - identical structure to main comment */}
            <div style={{ display: 'flex', alignItems: 'center', paddingTop: 2, paddingRight: 3 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                }}
              >
                <div
                  data-thread-avatar
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: '#2C2F2E',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    letterSpacing: 0.3,
                    flexShrink: 0,
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  VM
                </div>
                <div style={{ fontSize: 11, fontWeight: 500, color: '#2C2F2E', marginLeft: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, maxWidth: 122 }}>
                  Guest
                </div>
              </div>
              {(entry.text.trim().length > 0 || getEntryAttachments(entry).length > 0) && hoveredReplyIndex !== index && openReplyMenuIndex !== index && editingCommentIndex === null && (
                <span style={{ marginLeft: 'auto', fontSize: 10, color: '#888', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  {formatRelativeTime(entry.createdAt, currentTime)}
                </span>
              )}

              {(entry.text.trim().length > 0 || getEntryAttachments(entry).length > 0) && (hoveredReplyIndex === index || openReplyMenuIndex === index || (openReactionPickerKey === `reply-${entry.createdAt}-${index}` && reactionPickerOrigin === 'action')) && editingCommentIndex === null && (
                <div
                  ref={(el) => { replyActionBarRefs.current.set(index, el) }}
                  data-reaction-picker-root
                  style={{
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                    background: '#fff',
                    border: '1px solid #e0e0e0',
                    borderRadius: 6,
                    padding: '4px 6px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    position: 'relative',
                  }}
                >
                  {/* Thumb/Reaction */}
                  <div
                    ref={(el) => { replyActionTriggerRefs.current.set(index, el) }}
                    data-no-activate
                    style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                    onMouseEnter={() => openReactionPicker(`reply-${entry.createdAt}-${index}`)}
                    onMouseLeave={scheduleCloseReactionPicker}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label="Reaction"
                      onClick={(e) => {
                        e.stopPropagation()
                        const entryKey = `reply-${entry.createdAt}-${index}`
                        const had = hasCurrentUserReacted(entryKey, '👍')
                        if (!had) recordRecentReactionEmoji('👍')
                        toggleReaction(entryKey, '👍')
                        setOpenReactionPickerKey(null)
                      }}
                      style={{
                        width: 16,
                        height: 16,
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        borderRadius: 5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#888',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#2C2F2E'
                        e.currentTarget.style.background = '#f2f2f2'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#888'
                        e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 169 158" fill="currentColor" style={{ display: 'block' }}>
                        <path
                          d={`M8.5 133.7V72.9c0-1.6.6-3.1 1.8-4.3 1.2-1.2 2.6-1.8 4.3-1.8H42c1.6 0 3.1.6 4.3 1.8 1.2 1.2 1.8 2.6 1.8 4.3v60.8c0 1.6-.6 3.1-1.8 4.3-1.2 1.2-2.6 1.8-4.3 1.8H14.6c-1.6 0-3.1-.6-4.3-1.8-1.2-1.2-1.8-2.6-1.8-4.3zm12.2-12.1c0 1.7.6 3.2 1.8 4.3 1.2 1.2 2.6 1.8 4.3 1.8 1.6 0 3.1-.6 4.3-1.8 1.2-1.2 1.8-2.6 1.8-4.3 0-1.6-.6-3.1-1.8-4.3-1.2-1.2-2.6-1.8-4.3-1.8-1.7 0-3.2.6-4.3 1.8-1.2 1.2-1.8 2.6-1.8 4.3zm33.4 12.1V72.8c0-1.6.6-3 1.7-4.1 1.1-1.2 2.5-1.8 4.1-1.9 1.5-.1 3.9-2 7.2-5.6 3.3-3.6 6.5-7.4 9.6-11.5 4.3-5.5 7.5-9.3 9.6-11.4 1.1-1.1 2.1-2.7 2.9-4.6.8-1.9 1.4-3.4 1.7-4.6.3-1.2.7-3.1 1.3-5.7.4-2.5.8-4.4 1.2-5.8.3-1.4 1-3 1.9-4.9.9-1.9 2-3.5 3.2-4.7 1.2-1.2 2.6-1.8 4.3-1.8 2.9 0 5.5.3 7.8 1s4.2 1.5 5.7 2.5 2.8 2.3 3.8 3.8c1 1.6 1.8 3 2.3 4.3.5 1.3.9 2.8 1.1 4.7.3 1.9.4 3.3.5 4.3v3.7c0 2.4-.3 4.8-.9 7.2-.6 2.4-1.2 4.3-1.8 5.7-.6 1.4-1.5 3.2-2.6 5.3-.2.4-.5.9-.9 1.7-.4.8-.8 1.5-1 2.1-.3.6-.5 1.4-.8 2.3h26.3c4.9 0 9.2 1.8 12.8 5.4s5.4 7.9 5.4 12.8c0 5.4-1.7 10.2-5.2 14.2.9 2.8 1.4 5.2 1.4 7.2.2 4.8-1.2 9.2-4.1 13 1.1 3.5 1.1 7.3 0 11.1-.9 3.6-2.7 6.6-5.1 8.9.6 7.1-1 12.8-4.7 17.2-4.1 4.8-10.3 7.3-18.7 7.4h-12.2c-4.2 0-8.7-.5-13.7-1.5-4.9-1-8.8-1.9-11.5-2.8-2.8-.9-6.6-2.1-11.4-3.8-7.8-2.7-12.8-4.1-15-4.2-1.6-.1-3.1-.7-4.3-1.9-1.3-1-1.9-2.4-1.9-4.1z`}
                        />
                      </svg>
                    </button>
                    {/* Reply Action Emoji Picker (inline, scrolls with content) */}
                    {/* Reply Action Emoji Picker - rendered via Portal to containerRef */}
                  </div>
                  {/* Action picker is rendered as Portal */}

                  {/* More actions "..." */}
                  <div
                    data-reply-menu-trigger
                    ref={(el) => { replyMenuTriggerRefs.current.set(index, el) }}
                    style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                    onMouseEnter={() => {
                      if (editingCommentIndex === index + 1) return
                      setOpenReplyMenuIndex(index)
                    }}
                    onMouseLeave={() => setOpenReplyMenuIndex(null)}
                  >
                    <button
                      type="button"
                      aria-label="More actions"
                      style={{
                        width: 16,
                        height: 16,
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        borderRadius: 5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#888',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#2C2F2E'
                        e.currentTarget.style.background = '#f2f2f2'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#888'
                        e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="M5 12H5.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        <path d="M12 12H12.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        <path d="M19 12H19.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    </button>
                    {/* Reply Menu Dropdown rendered via Portal to containerRef */}
                  </div>
                </div>
              )}
            </div>
            {editingCommentIndex === index + 1 ? (
              <div style={{ marginTop: -2, marginLeft: 38 }}>
                <div
                  style={{
                    borderWidth: isDragOver ? 1.5 : 1,
                    borderStyle: isDragOver ? 'dashed' : 'solid',
                    borderRadius: 6,
                    padding: '6px 8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    borderColor: '#b7b7b7',
                    background: isDragOver ? '#fafafa' : '#fff',
                  }}
                  onDragEnter={(e) => { e.preventDefault(); setIsDragOver(true) }}
                  onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setIsDragOver(true) }}
                  onDragLeave={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    const x = e.clientX
                    const y = e.clientY
                    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
                      setIsDragOver(false)
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragOver(false)
                    const collected: File[] = []
                    if (e.dataTransfer.items && e.dataTransfer.items.length) {
                      for (let i = 0; i < e.dataTransfer.items.length; i++) {
                        const item = e.dataTransfer.items[i]
                        if (item.kind === 'file') {
                          const f = item.getAsFile()
                          if (f) collected.push(f)
                        }
                      }
                    }
                    if (!collected.length) {
                      collected.push(...Array.from(e.dataTransfer.files || []))
                    }
                    if (collected.length > 0) {
                      addFiles(collected)
                    }
                  }}
                >
                  <textarea
                    ref={textareaRef}
                    value={value}
                    spellCheck={false}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const next = e.target.value
                      if (next.length > MAX_COMMENT_CHARS) {
                        maybeShowCharLimitToast()
                        setValue(next.slice(0, MAX_COMMENT_CHARS))
                        return
                      }
                      setValue(next)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        submitComment()
                      }
                      if (e.key === 'Escape') {
                        setEditingCommentIndex(null)
                        setValue('')
                        setEditingExistingAttachments([])
                        clearAllFiles()
                      }
                    }}
                    rows={1}
                    onDragEnter={(e) => { e.preventDefault(); setIsDragOver(true) }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }}
                    className="thin-scrollbar"
                    style={{
                      width: '100%',
                      resize: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: 12,
                      fontFamily: 'Satoshi, Inter Variable, system-ui',
                      lineHeight: `${TEXTAREA_LINE_HEIGHT}px`,
                      minHeight: TEXTAREA_LINE_HEIGHT,
                      maxHeight: TEXTAREA_MAX_HEIGHT,
                      overflowY: 'hidden',
                      outline: 'none',
                      background: '#fff',
                      boxSizing: 'border-box',
                    }}
                  />
                  {editingAttachmentItems.length > 0 && (
                    <div
                      style={{
                        marginTop: 0,
                        overflowX: 'auto',
                        overflowY: 'visible',
                        marginLeft: -8,
                        marginRight: -8,
                        paddingLeft: 8,
                        paddingRight: 8,
                        paddingTop: 2,
                        scrollbarWidth: 'thin',
                        scrollbarColor: 'transparent transparent',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.scrollbarColor = 'rgba(0,0,0,0.2) transparent'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.scrollbarColor = 'transparent transparent'
                      }}
                    >
                      <div style={{ display: 'flex', gap: 8, paddingBottom: 4 }}>
                        {editingAttachmentItems.map((item, index) => {
                          const attachment = item.kind === 'existing'
                            ? item.attachment
                            : { name: item.file.name, type: item.file.type, url: item.url ?? '' }
                          const url = attachment.url
                          const isImage = attachment.type.startsWith('image/')
                          const isPdf = attachment.type === 'application/pdf'
                          const isHovering = hoveringIndex === index
                          const isLoading = item.kind === 'new' && item.fileId !== undefined
                            ? loadingIndices.has(item.fileId)
                            : false
                          const progress = item.kind === 'new' && item.fileId !== undefined
                            ? uploadProgress.get(item.fileId) ?? 0
                            : 100

                          const getExtension = (name: string) => {
                            const parts = name.split('.')
                            return parts.length > 1 ? parts.pop()?.toUpperCase() || '' : ''
                          }

                          const handleFileClick = () => {
                            if (isLoading || !url) return
                            if (!isImage) {
                              const a = document.createElement('a')
                              a.href = url
                              a.download = attachment.name
                              document.body.appendChild(a)
                              a.click()
                              document.body.removeChild(a)
                            }
                          }

                          const handleRemove = () => {
                            if (item.kind === 'new') {
                              removeFileAtIndex(item.fileIndex)
                              return
                            }
                            removeExistingAttachmentAt(item.existingIndex)
                          }

                          return (
                            <div key={item.key} style={{ flexShrink: 0 }}>
                              {isImage && url ? (
                                <div
                                  style={{
                                    position: 'relative',
                                    width: 56,
                                    height: 56,
                                    borderRadius: 6,
                                    border: isHovering ? '1.5px solid #888' : '1.5px solid #e0e0e0',
                                    overflow: 'hidden',
                                    background: '#f7f7f7',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: isLoading ? 'wait' : 'zoom-in',
                                  }}
                                  data-lightbox-trigger
                                  onClick={() => {
                                    if (isLoading) return
                                    openLightbox(url)
                                  }}
                                  onMouseEnter={() => setHoveringIndex(index)}
                                  onMouseLeave={() => setHoveringIndex(null)}
                                >
                                  <img
                                    src={url}
                                    alt={attachment.name}
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover',
                                      opacity: isLoading ? 0.5 : 1,
                                      pointerEvents: 'none',
                                    }}
                                  />

                                  {isLoading && (
                                    <div
                                      style={{
                                        position: 'absolute',
                                        left: 6,
                                        right: 6,
                                        bottom: 6,
                                        height: 4,
                                        background: 'rgba(0,0,0,0.08)',
                                        borderRadius: 999,
                                        overflow: 'hidden',
                                      }}
                                    >
                                      <div
                                        style={{
                                          width: `${progress}%`,
                                          height: '100%',
                                          background: '#2C2F2E',
                                          transition: 'width 80ms linear',
                                        }}
                                      />
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    aria-label="Remove file"
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      handleRemove()
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top: 3,
                                      right: 3,
                                      width: 16,
                                      height: 16,
                                      borderRadius: '50%',
                                      border: 'none',
                                      background: '#2C2F2E',
                                      color: '#fff',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      padding: 0,
                                    }}
                                  >
                                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                      <path d="M6 6L18 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                      <path d="M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                    </svg>
                                  </button>
                                </div>
                              ) : (
                                <div
                                  style={{
                                    position: 'relative',
                                    width: 56,
                                    height: 56,
                                    borderRadius: 6,
                                    border: isHovering ? '1.5px solid #888' : '1.5px solid #e0e0e0',
                                    overflow: 'hidden',
                                    background: '#f7f7f7',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: isLoading ? 'wait' : 'pointer',
                                  }}
                                  onClick={handleFileClick}
                                  onMouseEnter={() => setHoveringIndex(index)}
                                  onMouseLeave={() => setHoveringIndex(null)}
                                >
                                  <div
                                    style={{
                                      position: 'absolute',
                                      top: '50%',
                                      left: '50%',
                                      transform: 'translate(-50%, -50%)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: 2,
                                      width: '100%',
                                      padding: '0 4px',
                                      opacity: isLoading ? 0 : (isHovering ? 0 : 1),
                                    }}
                                  >
                                    {isPdf ? (
                                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                        <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                        <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                      </svg>
                                    ) : (
                                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                        <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                        <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                      </svg>
                                    )}
                                    <div
                                      style={{
                                        fontSize: 8,
                                        fontWeight: 600,
                                        color: '#2C2F2E',
                                        textTransform: 'uppercase',
                                      }}
                                    >
                                      {getExtension(attachment.name) || 'FILE'}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 7,
                                        color: '#888',
                                        maxWidth: '100%',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        textAlign: 'center',
                                      }}
                                    >
                                      {attachment.name}
                                    </div>
                                  </div>

                                  {isLoading && (
                                    <div
                                      style={{
                                        position: 'absolute',
                                        left: 6,
                                        right: 6,
                                        bottom: 6,
                                        height: 4,
                                        background: 'rgba(0,0,0,0.08)',
                                        borderRadius: 999,
                                        overflow: 'hidden',
                                      }}
                                    >
                                      <div
                                        style={{
                                          width: `${progress}%`,
                                          height: '100%',
                                          background: '#2C2F2E',
                                          transition: 'width 80ms linear',
                                        }}
                                      />
                                    </div>
                                  )}

                                  {isHovering && !isLoading && (
                                    <div
                                      style={{
                                        position: 'absolute',
                                        top: '50%',
                                        left: '50%',
                                        transform: 'translate(-50%, -50%)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: 2,
                                        pointerEvents: 'none',
                                      }}
                                    >
                                      {isPdf ? (
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                          <path d="M18 13V19C18 19.5304 17.7893 20.0391 17.4142 20.4142C17.0391 20.7893 16.5304 21 16 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V8C3 7.46957 3.21071 6.96086 3.58579 6.58579C3.96086 6.21071 4.46957 6 5 6H11" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                          <path d="M15 3H21V9" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                          <path d="M10 14L21 3" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                      ) : (
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                          <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                          <path d="M7 10L12 15L17 10" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                          <path d="M12 15V3" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                      )}
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    aria-label="Remove file"
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      handleRemove()
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top: 3,
                                      right: 3,
                                      width: 16,
                                      height: 16,
                                      borderRadius: '50%',
                                      border: 'none',
                                      background: '#2C2F2E',
                                      color: '#fff',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      padding: 0,
                                    }}
                                  >
                                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                                      <path d="M6 6L18 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                      <path d="M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                    </svg>
                                  </button>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      gap: 4,
                    }}
                  >
                    <button
                      type="button"
                      disabled={!canSend}
                      onClick={(e) => {
                        hideButtonTooltip()
                        submitComment()
                      }}
                      aria-label="Save"
                      style={{
                        width: 22,
                        height: 22,
                        padding: 0,
                        borderRadius: 6,
                        border: 'none',
                        background: canSend ? '#2C2F2E' : '#f2f2f2',
                        color: canSend ? '#fff' : '#b7b7b7',
                        cursor: canSend ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      onMouseEnter={(e) => {
                        if (!canSend) return
                        e.currentTarget.style.background = '#1a1c1b'
                        showButtonTooltip(e, 'Save')
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = canSend ? '#2C2F2E' : '#f2f2f2'
                        hideButtonTooltip()
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      aria-label="Attach file"
                      onClick={() => {
                        hideButtonTooltip()
                        fileInputRef.current?.click()
                      }}
                      style={{
                        width: 22,
                        height: 22,
                        border: 'none',
                        background: '#f2f2f2',
                        cursor: 'pointer',
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#666',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#2C2F2E'
                        showButtonTooltip(e, 'Attach file')
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#666'
                        hideButtonTooltip()
                      }}
                    >
                      <span style={{ display: 'inline-flex' }}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                          <path d="M12 16V4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M8 8L12 4L16 8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M4 16V20H20V16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel editing"
                      onClick={() => {
                        hideButtonTooltip()
                        cancelEdit()
                      }}
                      style={{
                        width: 22,
                        height: 22,
                        border: 'none',
                        background: '#f2f2f2',
                        cursor: 'pointer',
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#666',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#2C2F2E'
                        showButtonTooltip(e, 'Cancel')
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#666'
                        hideButtonTooltip()
                      }}
                    >
                      <span style={{ display: 'inline-flex' }}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                          <path d="M6 6L18 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                          <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                        </svg>
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              entry.text.trim().length > 0 && (
                <div data-no-activate onMouseDown={(e) => { e.stopPropagation(); e.preventDefault() }} onClick={(e) => { e.stopPropagation() }}>
                  <ExpandableText
                    text={entry.text}
                    style={{ marginTop: -2, marginLeft: 38 }}
                    resetKey={expandResetKey}
                    forceCollapsed={isCollapsed}
                    onBeforeExpand={() => {
                      blockActivationRef.current = true
                    }}
                    onExpandClick={() => {
                      expandBoxNoActivate()
                    }}
                  />
                </div>
              )
            )}
            {editingCommentIndex !== index + 1 && getEntryAttachments(entry).length > 0 && (
              <div
                style={{
                  marginLeft: 36,
                  marginTop: 0,
                  paddingTop: 2,
                  overflowX: 'auto',
                  overflowY: 'visible',
                  paddingBottom: 2,
                  scrollbarWidth: 'thin',
                  scrollbarColor: 'transparent transparent',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.scrollbarColor = 'rgba(0,0,0,0.2) transparent'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.scrollbarColor = 'transparent transparent'
                }}
              >
                <div style={{ display: 'flex', gap: 10, paddingBottom: 2 }}>
                  {getEntryAttachments(entry).map((attachment, index) => {
                    const isImage = attachment.type.startsWith('image/')
                    const isPdf = attachment.type === 'application/pdf'
                    const key = `reply-${index}-${entry.createdAt}`
                    const isHovering = hoveredFinalAttachment === key

                    const handleFileClick = () => {
                      if (!attachment.url) return
                      if (!isImage) {
                        const a = document.createElement('a')
                        a.href = attachment.url
                        a.download = attachment.name
                        document.body.appendChild(a)
                        a.click()
                        document.body.removeChild(a)
                      }
                    }

                    return (
                      <div key={key} style={{ flexShrink: 0 }}>
                        <div
                          data-lightbox-trigger
                          style={{
                            position: 'relative',
                            width: 64,
                            height: 64,
                            borderRadius: 8,
                            border: '1.5px solid #e0e0e0',
                            overflow: 'hidden',
                            background: '#f7f7f7',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: isImage ? 'zoom-in' : 'pointer',
                          }}
                          onClick={() => {
                            if (!isImage) {
                              handleFileClick()
                              return
                            }
                            lightboxOpeningRef.current = true
                            setLightboxUrl(attachment.url)
                            setLightboxOpen(true)
                            setLightboxScale(1)
                          }}
                          onMouseEnter={() => setHoveredFinalAttachment(key)}
                          onMouseLeave={() => setHoveredFinalAttachment((prev) => (prev === key ? null : prev))}
                        >
                          {isImage ? (
                            <img
                              src={attachment.url}
                              alt={attachment.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 2,
                                padding: '0 6px',
                              }}
                            >
                              {isPdf ? (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                  <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                  <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                              ) : (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                  <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                  <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                              )}
                              <div style={{ fontSize: 9, fontWeight: 600, color: '#2C2F2E', textTransform: 'uppercase' }}>
                                {attachment.name.split('.').pop()?.toUpperCase() || 'FILE'}
                              </div>
                              <div style={{ fontSize: 8, color: '#888', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {attachment.name}
                              </div>
                            </div>
                          )}

                          {isImage && isHovering && (
                            <div
                              style={{
                                position: 'absolute',
                                inset: 0,
                                background: 'rgba(0,0,0,0.15)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                pointerEvents: 'none',
                              }}
                            >
                              <div
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: 999,
                                  background: 'rgba(255,255,255,0.92)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <circle cx="11" cy="11" r="7" stroke="#2C2F2E" strokeWidth="2" />
                                  <path d="M20 20L16.5 16.5" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" />
                                </svg>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {editingCommentIndex !== index + 1 && renderReactionsRow(`reply-${entry.createdAt}-${index}`)}
          </div>
            )
          })
        })()}
      </div>
      </div>{/* End scrollable comments area */}

      {/* Textarea section - hidden when not active (not just collapsed) */}
      {isBoxActive && editingCommentIndex === null && (
      <div
        style={{
          marginTop: 4,
          borderWidth: isDragOver ? 1.5 : isFocused || isInputHovering ? 1.25 : 1,
          borderStyle: isDragOver ? 'dashed' : 'solid',
          borderRadius: 6,
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          borderColor: isDragOver ? '#b7b7b7' : isFocused || isInputHovering ? '#b7b7b7' : '#e0e0e0',
          background: isDragOver ? '#fafafa' : '#fff',
          transition: 'background 0.15s ease',
        }}
        onMouseEnter={() => setIsInputHovering(true)}
        onMouseLeave={() => setIsInputHovering(false)}
        onDragEnter={(e) => { e.preventDefault(); setIsDragOver(true) }}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setIsDragOver(true) }}
        onDragLeave={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const x = e.clientX
          const y = e.clientY
          if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
            setIsDragOver(false)
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragOver(false)
          const collected: File[] = []
          if (e.dataTransfer.items && e.dataTransfer.items.length) {
            for (let i = 0; i < e.dataTransfer.items.length; i++) {
              const item = e.dataTransfer.items[i]
              if (item.kind === 'file') {
                const f = item.getAsFile()
                if (f) collected.push(f)
              }
            }
          }
          if (!collected.length) {
            collected.push(...Array.from(e.dataTransfer.files || []))
          }
          if (collected.length > 0) {
            addFiles(collected)
          }
        }}
      >
        <textarea
          ref={textareaRef}
          value={value}
          spellCheck={false}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            const next = e.target.value
            if (next.length > MAX_COMMENT_CHARS) {
              maybeShowCharLimitToast()
              setValue(next.slice(0, MAX_COMMENT_CHARS))
              return
            }
            setValue(next)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submitComment()
            }
          }}
          onDragEnter={(e) => { e.preventDefault(); setIsDragOver(true) }}
          onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }}
          placeholder={comments.length > 0 ? 'Write a reply' : 'Write a comment'}
          rows={1}
          className="thin-scrollbar"
          style={{
            width: '100%',
            resize: 'none',
            border: 'none',
            padding: 0,
            fontSize: 12,
            fontFamily: 'Satoshi, Inter Variable, system-ui',
            lineHeight: `${TEXTAREA_LINE_HEIGHT}px`,
            minHeight: TEXTAREA_LINE_HEIGHT,
            maxHeight: TEXTAREA_MAX_HEIGHT,
            overflowY: 'hidden',
            outline: 'none',
            background: '#fff',
            boxSizing: 'border-box',
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={(e) => {
            setIsFocused(false)
          }}
        />

        {selectedFiles.length > 0 && (
          <div
            style={{
              marginTop: 2,
              overflowX: 'auto',
              overflowY: 'visible',
              marginLeft: -8,
              marginRight: -8,
              paddingLeft: 8,
              paddingRight: 8,
              paddingTop: 2,
              scrollbarWidth: 'thin',
              scrollbarColor: 'transparent transparent',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.scrollbarColor = 'rgba(0,0,0,0.2) transparent'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.scrollbarColor = 'transparent transparent'
            }}
          >
            <div style={{ display: 'flex', gap: 8, paddingBottom: 4 }}>
              {selectedFiles.map((file, index) => {
                const url = selectedFileUrls[index]
                const fileId = selectedFileIds[index]
                const isImage = file.type.startsWith('image/')
                const isPdf = file.type === 'application/pdf'
                const isHovering = hoveringIndex === index
                const isLoading = loadingIndices.has(fileId)
                const progress = uploadProgress.get(fileId) ?? 0

                const getExtension = (name: string) => {
                  const parts = name.split('.')
                  return parts.length > 1 ? parts.pop()?.toUpperCase() || '' : ''
                }

                const handleFileClick = () => {
                  if (isLoading || !url) return
                  if (!isImage) {
                    const a = document.createElement('a')
                    a.href = url
                    a.download = file.name
                    document.body.appendChild(a)
                    a.click()
                    document.body.removeChild(a)
                  }
                }

                return (
                  <div key={index} style={{ flexShrink: 0 }}>
                    {isImage && url ? (
                      <div
                        style={{
                          position: 'relative',
                          width: 56,
                          height: 56,
                          borderRadius: 6,
                          border: isHovering ? '1.5px solid #888' : '1.5px solid #e0e0e0',
                          overflow: 'hidden',
                          background: '#f7f7f7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: isLoading ? 'wait' : 'zoom-in',
                        }}
                        data-lightbox-trigger
                        onClick={() => {
                          if (isLoading) return
                          openLightbox(url)
                        }}
                        onMouseEnter={() => setHoveringIndex(index)}
                        onMouseLeave={() => setHoveringIndex(null)}
                      >
                        <img
                          src={url}
                          alt={file.name}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            opacity: isLoading ? 0.5 : 1,
                            pointerEvents: 'none',
                          }}
                        />

                        {isLoading && (
                          <div
                            style={{
                              position: 'absolute',
                              left: 6,
                              right: 6,
                              bottom: 6,
                              height: 4,
                              background: 'rgba(0,0,0,0.08)',
                              borderRadius: 999,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${progress}%`,
                                height: '100%',
                                background: '#2C2F2E',
                                transition: 'width 80ms linear',
                              }}
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          aria-label="Remove file"
                          onClick={(event) => {
                            event.stopPropagation()
                            removeFileAtIndex(index)
                          }}
                          style={{
                            position: 'absolute',
                            top: 3,
                            right: 3,
                            width: 16,
                            height: 16,
                            borderRadius: '50%',
                            border: 'none',
                            background: '#2C2F2E',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                            <path d="M6 6L18 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            <path d="M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          position: 'relative',
                          width: 56,
                          height: 56,
                          borderRadius: 6,
                          border: isHovering ? '1.5px solid #888' : '1.5px solid #e0e0e0',
                          overflow: 'hidden',
                          background: '#f7f7f7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: isLoading ? 'wait' : 'pointer',
                        }}
                        onClick={handleFileClick}
                        onMouseEnter={() => setHoveringIndex(index)}
                        onMouseLeave={() => setHoveringIndex(null)}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            top: '50%',
                            left: '50%',
                            transform: 'translate(-50%, -50%)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 2,
                            width: '100%',
                            padding: '0 4px',
                            opacity: isLoading ? 0 : (isHovering ? 0 : 1),
                          }}
                        >
                          {isPdf ? (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                              <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          ) : (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                              <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M14 2V8H20" stroke="#2C2F2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                          <div
                            style={{
                              fontSize: 8,
                              fontWeight: 600,
                              color: '#2C2F2E',
                              textTransform: 'uppercase',
                            }}
                          >
                            {getExtension(file.name) || 'FILE'}
                          </div>
                          <div
                            style={{
                              fontSize: 7,
                              color: '#888',
                              maxWidth: '100%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              textAlign: 'center',
                            }}
                          >
                            {file.name}
                          </div>
                        </div>

                        {isLoading && (
                          <div
                            style={{
                              position: 'absolute',
                              left: 6,
                              right: 6,
                              bottom: 6,
                              height: 4,
                              background: 'rgba(0,0,0,0.08)',
                              borderRadius: 999,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${progress}%`,
                                height: '100%',
                                background: '#2C2F2E',
                                transition: 'width 80ms linear',
                              }}
                            />
                          </div>
                        )}

                        {isHovering && !isLoading && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '50%',
                              left: '50%',
                              transform: 'translate(-50%, -50%)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 2,
                              pointerEvents: 'none',
                            }}
                          >
                            {isPdf ? (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path d="M18 13V19C18 19.5304 17.7893 20.0391 17.4142 20.4142C17.0391 20.7893 16.5304 21 16 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V8C3 7.46957 3.21071 6.96086 3.58579 6.58579C3.96086 6.21071 4.46957 6 5 6H11" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M15 3H21V9" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M10 14L21 3" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            ) : (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M7 10L12 15L17 10" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M12 15V3" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          aria-label="Remove file"
                          onClick={(event) => {
                            event.stopPropagation()
                            removeFileAtIndex(index)
                          }}
                          style={{
                            position: 'absolute',
                            top: 3,
                            right: 3,
                            width: 16,
                            height: 16,
                            borderRadius: '50%',
                            border: 'none',
                            background: '#2C2F2E',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                            <path d="M6 6L18 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            <path d="M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 4,
          }}
        >
          <button
            type="button"
            disabled={!canSend}
            onClick={() => {
              hideButtonTooltip()
              submitComment()
            }}
            aria-label="Send"
            style={{
              width: 22,
              height: 22,
              padding: 0,
              borderRadius: 6,
              border: 'none',
              background: canSend ? '#2C2F2E' : '#f2f2f2',
              color: canSend ? '#fff' : '#b7b7b7',
              cursor: canSend ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onMouseEnter={(e) => {
              if (canSend) {
                e.currentTarget.style.background = '#1a1c1b'
              }
              showButtonTooltip(e, 'Send')
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = canSend ? '#2C2F2E' : '#f2f2f2'
              hideButtonTooltip()
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
              <path d="M12 19V6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M7 11L12 6L17 11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Attach file"
            onClick={() => {
              hideButtonTooltip()
              fileInputRef.current?.click()
            }}
            style={{
              width: 22,
              height: 22,
              border: 'none',
              background: '#f2f2f2',
              cursor: 'pointer',
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#666',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#2C2F2E'
              showButtonTooltip(e, 'Attach file')
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#666'
              hideButtonTooltip()
            }}
          >
            <span style={{ display: 'inline-flex' }}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                <path d="M12 16V4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M8 8L12 4L16 8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 16V20H20V16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        </div>
      </div>
      )}

      {/* Lightbox - OUTSIDE editingCommentIndex check so it renders in edit mode too */}
      {lightboxOpen && lightboxUrl && createPortal(
        <div
          data-lightbox
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onClick={closeLightbox}
        >
          <img
            src={lightboxUrl}
            alt="Preview"
            onClick={(e) => {
              e.stopPropagation()
              closeLightbox()
            }}
            style={{
              maxWidth: '70vw',
              maxHeight: '70vh',
              objectFit: 'contain',
              transform: `scale(${lightboxScale})`,
              transition: 'transform 0.15s ease',
              borderRadius: 4,
              cursor: 'zoom-out',
            }}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(28, 28, 28, 0.85)',
              backdropFilter: 'blur(12px)',
              borderRadius: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              padding: '6px 6px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
            }}
          >
            <button
              type="button"
              onClick={() => setLightboxScale((s) => Math.max(0.5, s - 0.25))}
              aria-label="Zoom out"
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                border: 'none',
                background: 'transparent',
                color: 'rgba(255,255,255,0.85)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background 0.15s ease, color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
                e.currentTarget.style.color = '#fff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = 'rgba(255,255,255,0.85)'
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setLightboxScale(1)}
              style={{
                height: 32,
                borderRadius: 6,
                border: 'none',
                background: 'transparent',
                color: 'rgba(255,255,255,0.7)',
                padding: '0 8px',
                fontSize: 12,
                fontWeight: 500,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                cursor: 'pointer',
                minWidth: 48,
                transition: 'background 0.15s ease, color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
                e.currentTarget.style.color = '#fff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = 'rgba(255,255,255,0.7)'
              }}
            >
              {Math.round(lightboxScale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setLightboxScale((s) => Math.min(3, s + 0.25))}
              aria-label="Zoom in"
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                border: 'none',
                background: 'transparent',
                color: 'rgba(255,255,255,0.85)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background 0.15s ease, color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
                e.currentTarget.style.color = '#fff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = 'rgba(255,255,255,0.85)'
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M12 5V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.15)', margin: '0 4px' }} />
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close"
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                border: 'none',
                background: 'transparent',
                color: 'rgba(255,255,255,0.85)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background 0.15s ease, color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.1)'
                e.currentTarget.style.color = '#fff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = 'rgba(255,255,255,0.85)'
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* File input - always rendered so upload works in edit mode too */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={(event) => {
          const files = event.currentTarget.files
          if (files && files.length > 0) {
            addFiles(Array.from(files))
          }
          event.currentTarget.value = ''
        }}
      />

      {isBoxHovering && !isBoxActive && !isInvisible && !openReactionPickerKey && replyButtonPos && createPortal(
        <>
          {/* Invisible bridge between box and button to prevent hover loss */}
          <div
            onMouseEnter={handleBoxMouseEnter}
            onMouseLeave={handleBoxMouseLeave}
            style={{
              position: 'absolute',
              top: replyButtonPos.top - 4,
              left: replyButtonPos.left,
              width: 80,
              height: 5,
              background: 'transparent',
              zIndex: isModal ? 10002 : 60,
            }}
          />
          <button
            type="button"
            onMouseDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
            }}
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              setIsBoxHovering(false)
              setReplyButtonPos(null)
              expandBox()
            }}
            onMouseEnter={(e) => {
              handleBoxMouseEnter()
              e.currentTarget.style.color = '#2C2F2E'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#888'
            }}
            style={{
              position: 'absolute',
              top: replyButtonPos.top,
              left: replyButtonPos.left,
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 10,
              fontWeight: 500,
              color: '#888',
              background: 'transparent',
              border: 'none',
              borderRadius: 0,
              padding: 0,
              cursor: 'pointer',
              zIndex: isModal ? 10003 : 61,
              transition: 'color 0.15s ease',
            }}
          >
            <svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
              <path d="M3 10h10a5 5 0 0 1 5 5v6" />
              <path d="M7 6l-4 4 4 4" />
            </svg>
            <span style={{ lineHeight: 1 }}>Replies</span>
          </button>
        </>,
        document.body
      )}

      {/* === PORTALED DROPDOWNS (to containerRef for overflow + scroll-with-page) === */}

      {/* Main Menu Portal */}
      {isMainMenuOpen && editingCommentIndex !== 0 && mainMenuPos && containerRef.current && createPortal(
        <div
          data-main-menu
          data-no-activate
          onMouseEnter={() => setIsMainMenuOpen(true)}
          onMouseLeave={() => setIsMainMenuOpen(false)}
          style={{
            position: 'absolute',
            top: mainMenuPos.top,
            right: mainMenuPos.right,
          }}
        >
          {/* Bridge - invisible area connecting action bar to menu */}
          <div
            style={{
              position: 'absolute',
              top: -10.5,
              left: 0,
              right: 0,
              height: 10.5,
              background: 'transparent',
              zIndex: 101,
            }}
          />
          <div
            style={{
              background: '#fff',
              border: '1px solid #e0e0e0',
              borderRadius: 6,
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              padding: 2,
              width: 'max-content',
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setEditingCommentIndex(0)
                setValue(comments[0]?.text ?? '')
                clearAllFiles()
                setEditingExistingAttachments(getEntryAttachments(comments[0]))
                setIsMainMenuOpen(false)
                expandBox()
              }}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                padding: '2px 6px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 10,
                color: '#2C2F2E',
                cursor: 'pointer',
                borderRadius: 6,
                textAlign: 'left',
                fontFamily: 'Satoshi, Inter Variable, system-ui',
              }}
              onMouseEnter={(ev) => (ev.currentTarget.style.background = '#f2f2f2')}
              onMouseLeave={(ev) => (ev.currentTarget.style.background = 'transparent')}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 20h4l10-10-4-4L4 16v4z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M14 6l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                // If this is the only comment (no replies), delete the entire box
                if (comments.length === 1) {
                  setIsMainMenuOpen(false)
                  onCancel()
                  return
                }
                // Otherwise just remove this comment and keep the box with replies
                const shouldRestoreFocus = document.activeElement === textareaRef.current
                setCommentsAndNotify((prev) => prev.filter((_, i) => i !== 0))
                setIsMainMenuOpen(false)
                setIsBoxHovering(false)
                setReplyButtonPos(null)
                if (shouldRestoreFocus) {
                  requestAnimationFrame(() => {
                    if (textareaRef.current) {
                      focusTextareaWithoutScroll(textareaRef.current)
                      const pos = textareaRef.current.value.length
                      textareaRef.current.setSelectionRange(pos, pos)
                    }
                  })
                }
              }}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                padding: '2px 6px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 10,
                color: '#2C2F2E',
                cursor: 'pointer',
                borderRadius: 6,
                textAlign: 'left',
                fontFamily: 'Satoshi, Inter Variable, system-ui',
              }}
              onMouseEnter={(ev) => {
                ev.currentTarget.style.background = '#fde7e7'
                ev.currentTarget.style.color = '#f15555'
              }}
              onMouseLeave={(ev) => {
                ev.currentTarget.style.background = 'transparent'
                ev.currentTarget.style.color = '#2C2F2E'
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M8 6V4h8v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l1 14h10l1-14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Delete</span>
            </button>
          </div>
        </div>,
        containerRef.current
      )}

      {/* Main Action Emoji Picker Portal */}
      {openReactionPickerKey === mainEntryKey && reactionPickerOrigin === 'action' && mainActionPickerPos && containerRef.current && createPortal(
        <div
          data-reaction-picker
          data-no-activate
          onMouseEnter={() => openReactionPicker(mainEntryKey)}
          onMouseLeave={closeReactionPickerNow}
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            ...(mainActionPickerPos.direction === 'down'
              ? { top: mainActionPickerPos.top }
              : { bottom: mainActionPickerPos.bottom }
            ),
            right: mainActionPickerPos.right,
          }}
        >
          {/* Bridge - invisible area connecting action bar to picker */}
          <div
            style={{
              position: 'absolute',
              ...(mainActionPickerPos.direction === 'down' ? { top: -7.5 } : { bottom: -7.5 }),
              left: 0,
              right: 0,
              height: 7.5,
              background: 'transparent',
              zIndex: 101,
            }}
          />
          <div
            style={{
              width: 234,
              background: '#fff',
              border: '1px solid #e0e0e0',
              borderRadius: 8,
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              padding: 6,
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 22px)',
                gap: 4,
                padding: 2,
              }}
            >
              {REACTION_EMOJIS.map((emoji) => {
                const selectedEmoji = resolveReactionEmoji(emoji)
                return (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`Reagiere mit ${getReactionEmojiLabel(selectedEmoji)}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      recordRecentReactionEmoji(selectedEmoji)
                      addReaction(mainEntryKey, selectedEmoji)
                      setOpenReactionPickerKey(null)
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      border: 'none',
                      background: 'transparent',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 14,
                      lineHeight: '14px',
                    }}
                    onMouseEnter={(ev) => {
                      ev.currentTarget.style.background = '#f2f2f2'
                      showButtonTooltip(ev, getReactionEmojiLabel(selectedEmoji))
                    }}
                    onMouseMove={(ev) => {
                      showButtonTooltip(ev, getReactionEmojiLabel(selectedEmoji))
                    }}
                    onMouseLeave={(ev) => {
                      ev.currentTarget.style.background = 'transparent'
                      hideButtonTooltip()
                    }}
                  >
                    {selectedEmoji}
                  </button>
                )
              })}
          </div>

          <div
            style={{
              marginTop: 6,
              paddingTop: 6,
              borderTop: '1px solid #e0e0e0',
            }}
          >
            <div style={{ fontSize: 10, color: '#888', whiteSpace: 'nowrap', paddingLeft: 2, marginBottom: 4 }}>Recent</div>
            <div style={{ display: 'flex', gap: 4, paddingLeft: 2, flexWrap: 'nowrap' }}>
              {recentReactionEmojis.map((emoji) => (
                <button
                  key={`recent-main-action-${emoji}`}
                  type="button"
                  aria-label={`Zuletzt verwendet: ${getReactionEmojiLabel(emoji)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    recordRecentReactionEmoji(emoji)
                    addReaction(mainEntryKey, emoji)
                    setOpenReactionPickerKey(null)
                  }}
                  style={{
                    width: 22,
                    height: 22,
                    border: 'none',
                    background: 'transparent',
                    borderRadius: 6,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    lineHeight: '14px',
                  }}
                  onMouseEnter={(ev) => {
                    ev.currentTarget.style.background = '#f2f2f2'
                  }}
                  onMouseLeave={(ev) => {
                    ev.currentTarget.style.background = 'transparent'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: 6,
              paddingTop: 6,
              borderTop: '1px solid #e0e0e0',
            }}
          >
            <div style={{ fontSize: 10, color: '#888', whiteSpace: 'nowrap', paddingLeft: 2, marginBottom: 4 }}>Skin tone</div>
            <div style={{ display: 'flex', gap: 4, paddingLeft: 2 }}>
              {EMOJI_SKIN_TONE_OPTIONS.map((tone) => (
                <button
                  key={`main-action-tone-${tone.value}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setReactionEmojiSkinTone(tone.value)
                  }}
                  aria-label={tone.label}
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    border: reactionEmojiSkinTone === tone.value ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                    background: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                  onMouseEnter={(ev) => {
                    showButtonTooltip(ev, tone.label)
                    if (reactionEmojiSkinTone !== tone.value) {
                      ev.currentTarget.style.background = '#f8f8f8'
                    }
                  }}
                  onMouseMove={(ev) => showButtonTooltip(ev, tone.label)}
                  onMouseLeave={(ev) => {
                    ev.currentTarget.style.background = '#fff'
                    hideButtonTooltip()
                  }}
                >
                  {tone.preview}
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>,
        containerRef.current
      )}

      {/* Add Reaction Emoji Picker Portal */}
      {openReactionPickerKey && reactionPickerOrigin === 'add' && addReactionPickerPos && containerRef.current && createPortal(
        <div
          data-reaction-picker
          data-no-activate
          onMouseLeave={closeReactionPickerNow}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            ...(addReactionPickerPos.direction === 'down'
              ? { top: addReactionPickerPos.top }
              : { bottom: addReactionPickerPos.bottom }
            ),
            left: (addReactionPickerPos.left ?? 117) - 117 + addPickerLeftOffset, // center the 234px picker on the button, with edge adjustment
            width: 234,
            zIndex: 100,
            opacity: 0,
            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            background: '#fff',
            border: '1px solid #e0e0e0',
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            padding: 6,
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, 22px)',
              gap: 4,
              padding: 2,
            }}
          >
            {REACTION_EMOJIS.map((emoji) => {
              const selectedEmoji = resolveReactionEmoji(emoji)
              return (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Reagiere mit ${getReactionEmojiLabel(selectedEmoji)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    recordRecentReactionEmoji(selectedEmoji)
                    if (openReactionPickerKey) {
                      addReaction(openReactionPickerKey, selectedEmoji)
                    }
                    setOpenReactionPickerKey(null)
                  }}
                  style={{
                    width: 22,
                    height: 22,
                    border: 'none',
                    background: 'transparent',
                    borderRadius: 6,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    lineHeight: '14px',
                  }}
                  onMouseEnter={(ev) => {
                    ev.currentTarget.style.background = '#f2f2f2'
                    showButtonTooltip(ev, getReactionEmojiLabel(selectedEmoji))
                  }}
                  onMouseMove={(ev) => {
                    showButtonTooltip(ev, getReactionEmojiLabel(selectedEmoji))
                  }}
                  onMouseLeave={(ev) => {
                    ev.currentTarget.style.background = 'transparent'
                    hideButtonTooltip()
                  }}
                >
                  {selectedEmoji}
                </button>
              )
            })}
          </div>

          <div
            style={{
              marginTop: 6,
              paddingTop: 6,
              borderTop: '1px solid #e0e0e0',
            }}
          >
            <div style={{ fontSize: 10, color: '#888', whiteSpace: 'nowrap', paddingLeft: 2, marginBottom: 4 }}>Recent</div>
            <div style={{ display: 'flex', gap: 4, paddingLeft: 2, flexWrap: 'nowrap' }}>
              {recentReactionEmojis.map((emoji) => (
                <button
                  key={`recent-add-${emoji}`}
                  type="button"
                  aria-label={`Zuletzt verwendet: ${getReactionEmojiLabel(emoji)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    recordRecentReactionEmoji(emoji)
                    if (openReactionPickerKey) {
                      addReaction(openReactionPickerKey, emoji)
                    }
                    setOpenReactionPickerKey(null)
                  }}
                  style={{
                    width: 22,
                    height: 22,
                    border: 'none',
                    background: 'transparent',
                    borderRadius: 6,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    lineHeight: '14px',
                  }}
                  onMouseEnter={(ev) => {
                    ev.currentTarget.style.background = '#f2f2f2'
                  }}
                  onMouseLeave={(ev) => {
                    ev.currentTarget.style.background = 'transparent'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: 6,
              paddingTop: 6,
              borderTop: '1px solid #e0e0e0',
            }}
          >
            <div style={{ fontSize: 10, color: '#888', whiteSpace: 'nowrap', paddingLeft: 2, marginBottom: 4 }}>Skin tone</div>
            <div style={{ display: 'flex', gap: 4, paddingLeft: 2 }}>
              {EMOJI_SKIN_TONE_OPTIONS.map((tone) => (
                <button
                  key={`add-tone-${tone.value}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setReactionEmojiSkinTone(tone.value)
                  }}
                  aria-label={tone.label}
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    border: reactionEmojiSkinTone === tone.value ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                    background: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                  onMouseEnter={(ev) => {
                    showButtonTooltip(ev, tone.label)
                    if (reactionEmojiSkinTone !== tone.value) {
                      ev.currentTarget.style.background = '#f8f8f8'
                    }
                  }}
                  onMouseMove={(ev) => showButtonTooltip(ev, tone.label)}
                  onMouseLeave={(ev) => {
                    ev.currentTarget.style.background = '#fff'
                    hideButtonTooltip()
                  }}
                >
                  {tone.preview}
                </button>
              ))}
            </div>
          </div>
        </div>,
        containerRef.current
      )}

      {/* Reply Menu Portal */}
      {openReplyMenuIndex !== null && replyMenuPos && containerRef.current && createPortal(
        <div
          data-reply-menu
          data-no-activate
          onMouseEnter={() => setOpenReplyMenuIndex(openReplyMenuIndex)}
          onMouseLeave={() => setOpenReplyMenuIndex(null)}
          style={{
            position: 'absolute',
            top: replyMenuPos.top,
            right: replyMenuPos.right,
            zIndex: 100,
          }}
        >
          {/* Bridge - invisible area connecting action bar to menu */}
          <div
            style={{
              position: 'absolute',
              top: -10.5,
              left: 0,
              right: 0,
              height: 10.5,
              background: 'transparent',
              zIndex: 101,
            }}
          />
          <div
            style={{
              background: '#fff',
              border: '1px solid #e0e0e0',
              borderRadius: 6,
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              padding: 2,
              width: 'max-content',
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            }}
          >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              const globalIndex = openReplyMenuIndex + 1
              setEditingCommentIndex(globalIndex)
              setValue(comments[globalIndex]?.text ?? '')
              clearAllFiles()
              setEditingExistingAttachments(getEntryAttachments(comments[globalIndex]))
              setOpenReplyMenuIndex(null)
              expandBox()
            }}
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              padding: '2px 6px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 10,
              color: '#2C2F2E',
              cursor: 'pointer',
              borderRadius: 6,
              textAlign: 'left',
              fontFamily: 'Satoshi, Inter Variable, system-ui',
            }}
            onMouseEnter={(ev) => (ev.currentTarget.style.background = '#f2f2f2')}
            onMouseLeave={(ev) => (ev.currentTarget.style.background = 'transparent')}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 20h4l10-10-4-4L4 16v4z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M14 6l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              const globalIndex = openReplyMenuIndex + 1
              const shouldRestoreFocus = document.activeElement === textareaRef.current
              setCommentsAndNotify((prev) => prev.filter((_, i) => i !== globalIndex))
              setOpenReplyMenuIndex(null)
              setIsBoxHovering(false)
              setReplyButtonPos(null)
              if (shouldRestoreFocus) {
                requestAnimationFrame(() => {
                  if (textareaRef.current) {
                    focusTextareaWithoutScroll(textareaRef.current)
                    const pos = textareaRef.current.value.length
                    textareaRef.current.setSelectionRange(pos, pos)
                  }
                })
              }
            }}
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              padding: '2px 6px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 10,
              color: '#2C2F2E',
              cursor: 'pointer',
              borderRadius: 6,
              textAlign: 'left',
              fontFamily: 'Satoshi, Inter Variable, system-ui',
            }}
            onMouseEnter={(ev) => {
              ev.currentTarget.style.background = '#fde7e7'
              ev.currentTarget.style.color = '#f15555'
            }}
            onMouseLeave={(ev) => {
              ev.currentTarget.style.background = 'transparent'
              ev.currentTarget.style.color = '#2C2F2E'
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M8 6V4h8v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M6 6l1 14h10l1-14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Delete</span>
          </button>
          </div>
        </div>,
        containerRef.current
      )}

      {/* Reply Action Emoji Picker Portal */}
      {openReactionPickerKey?.startsWith('reply-') && reactionPickerOrigin === 'action' && replyActionPickerPos && containerRef.current && createPortal(
        <div
          data-reaction-picker
          data-no-activate
          onMouseEnter={() => {
            if (openReactionPickerKey) openReactionPicker(openReactionPickerKey)
          }}
          onMouseLeave={closeReactionPickerNow}
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            ...(replyActionPickerPos.direction === 'down'
              ? { top: replyActionPickerPos.top }
              : { bottom: replyActionPickerPos.bottom }
            ),
            right: replyActionPickerPos.right,
          }}
        >
          {/* Bridge - invisible area connecting action bar to picker */}
          <div
            style={{
              position: 'absolute',
              ...(replyActionPickerPos.direction === 'down' ? { top: -7.5 } : { bottom: -7.5 }),
              left: 0,
              right: 0,
              height: 7.5,
              background: 'transparent',
              zIndex: 101,
            }}
          />
          <div
            style={{
              width: 234,
              background: '#fff',
              border: '1px solid #e0e0e0',
              borderRadius: 8,
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              padding: 6,
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 22px)',
                gap: 4,
                padding: 2,
              }}
            >
              {REACTION_EMOJIS.map((emoji) => {
                const selectedEmoji = resolveReactionEmoji(emoji)
                return (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`Reagiere mit ${getReactionEmojiLabel(selectedEmoji)}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      recordRecentReactionEmoji(selectedEmoji)
                      if (openReactionPickerKey) {
                        addReaction(openReactionPickerKey, selectedEmoji)
                      }
                      setOpenReactionPickerKey(null)
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      border: 'none',
                      background: 'transparent',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 14,
                      lineHeight: '14px',
                    }}
                    onMouseEnter={(ev) => {
                      ev.currentTarget.style.background = '#f2f2f2'
                      showButtonTooltip(ev, getReactionEmojiLabel(selectedEmoji))
                    }}
                    onMouseMove={(ev) => {
                      showButtonTooltip(ev, getReactionEmojiLabel(selectedEmoji))
                    }}
                    onMouseLeave={(ev) => {
                      ev.currentTarget.style.background = 'transparent'
                      hideButtonTooltip()
                    }}
                  >
                    {selectedEmoji}
                  </button>
                )
              })}
            </div>

            <div
              style={{
                marginTop: 6,
                paddingTop: 6,
                borderTop: '1px solid #e0e0e0',
              }}
            >
              <div style={{ fontSize: 10, color: '#888', whiteSpace: 'nowrap', paddingLeft: 2, marginBottom: 4 }}>Recent</div>
              <div style={{ display: 'flex', gap: 4, paddingLeft: 2, flexWrap: 'nowrap' }}>
                {recentReactionEmojis.map((emoji) => (
                  <button
                    key={`recent-reply-action-${emoji}`}
                    type="button"
                    aria-label={`Zuletzt verwendet: ${getReactionEmojiLabel(emoji)}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      recordRecentReactionEmoji(emoji)
                      if (openReactionPickerKey) {
                        addReaction(openReactionPickerKey, emoji)
                      }
                      setOpenReactionPickerKey(null)
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      border: 'none',
                      background: 'transparent',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 14,
                      lineHeight: '14px',
                    }}
                    onMouseEnter={(ev) => {
                      ev.currentTarget.style.background = '#f2f2f2'
                    }}
                    onMouseLeave={(ev) => {
                      ev.currentTarget.style.background = 'transparent'
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                marginTop: 6,
                paddingTop: 6,
                borderTop: '1px solid #e0e0e0',
              }}
            >
              <div style={{ fontSize: 10, color: '#888', whiteSpace: 'nowrap', paddingLeft: 2, marginBottom: 4 }}>Skin tone</div>
              <div style={{ display: 'flex', gap: 4, paddingLeft: 2 }}>
                {EMOJI_SKIN_TONE_OPTIONS.map((tone) => (
                  <button
                    key={`reply-action-tone-${tone.value}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setReactionEmojiSkinTone(tone.value)
                    }}
                    aria-label={tone.label}
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 6,
                      border: reactionEmojiSkinTone === tone.value ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                      background: '#fff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                    onMouseEnter={(ev) => {
                      showButtonTooltip(ev, tone.label)
                      if (reactionEmojiSkinTone !== tone.value) {
                        ev.currentTarget.style.background = '#f8f8f8'
                      }
                    }}
                    onMouseMove={(ev) => showButtonTooltip(ev, tone.label)}
                    onMouseLeave={(ev) => {
                      ev.currentTarget.style.background = '#fff'
                      hideButtonTooltip()
                    }}
                  >
                    {tone.preview}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>,
        containerRef.current
      )}

      {/* Character limit toast */}
      {charLimitToast && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#2C2F2E',
            color: '#fff',
            fontSize: 11,
            fontFamily: 'Satoshi, Inter Variable, system-ui',
            fontWeight: 400,
            padding: '8px 12px',
            borderRadius: 6,
            zIndex: 100000,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            animation: 'toastFadeIn 2.5s ease forwards',
          }}
        >
          {charLimitToast}
        </div>
      )}

      {/* Button tooltips */}
      {buttonTooltip && createPortal(
        <div
          style={{
            position: 'fixed',
            left: buttonTooltip.x,
            top: buttonTooltip.y,
            transform: 'translate(-50%, -100%)',
            background: '#2C2F2E',
            color: '#fff',
            fontSize: 11,
            fontFamily: 'Satoshi, Inter Variable, system-ui',
            fontWeight: 400,
            padding: '6px 10px',
            borderRadius: 6,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            zIndex: 2147483640,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {buttonTooltip.text}
        </div>,
        document.body
      )}

      </div>
    </div>
  )
}
