import {requestWritingHelp} from './provider'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useSingleWordSuggestions } from './useSingleWordSuggestions'
import AiScrollArea from './AiScrollArea'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'

const AI_MARKDOWN_SCHEMA = {
  ...defaultSchema,
  tagNames: Array.from(
    new Set([
      ...(defaultSchema.tagNames || []),
      'u',
      'del',
      'h2',
      'h3',
      'h4',
      'ul',
      'ol',
      'li',
      'strong',
      'em',
      'code',
      'p',
    ])
  ),
  attributes: {
    ...(defaultSchema.attributes || {}),
    u: [],
    del: [],
  },
}

import LogoAnimated from '../../../Logos/LogoAnimated'
const AI_HOVER_LOCK_SOURCE = 'ai-inline-box'

const SUGGESTION_PROMPTS: Array<{ label: string; description: string; text: string }> = [
  {
    label: 'Einfach erklären',
    description: 'Kurze, verständliche Erklärung in 1–2 Sätzen.',
    text: 'Erkläre das Wort einfach und kurz (1–2 Sätze).',
  },
  {
    label: 'Beispielsatz',
    description: 'Ein natürlicher Satz im passenden Kontext.',
    text: 'Gib einen natürlichen Beispielsatz mit dem Wort.',
  },
  {
    label: 'Nuance',
    description: 'Abgrenzung, typische Verwendung, Stolperfallen.',
    text: 'Welche Nuance hat das Wort hier? Gib 2–3 kurze Hinweise.',
  },
  {
    label: 'Gegenteil',
    description: 'Passende Antonyme im gleichen Kontext.',
    text: 'Nenne passende Gegenteile (Antonyme) zum Wort im gegebenen Kontext. Kurz, ohne Erklärungen.',
  },
]

export interface SingleWordInlineBoxProps {
  isOpen: boolean
  word: string
  contextBefore?: string
  contextAfter?: string
  anchor: { top: number; left: number; width: number } | null
  portalTarget?: HTMLElement | null
  onClose: (keepSelection?: boolean) => void
  onReplace?: (text: string) => boolean
  onUiPointerDown?: () => void
  selectionKind?: 'single' | 'multi'
}

export default function SingleWordInlineBox({
  isOpen,
  word,
  contextBefore,
  contextAfter,
  anchor,
  portalTarget,
  onClose,
  onReplace,
  onUiPointerDown,
  selectionKind,
}: SingleWordInlineBoxProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const chatInputRef = useRef<HTMLTextAreaElement>(null)

  type ChatMessage =
    | { id: string; kind: 'user'; text: string; agentMode?: boolean }
    | {
        id: string
        kind: 'assistant'
        reasoning: string
        answer: string
        hint?: string | null
        error: string | null
        isStreaming: boolean
        isReasoningCollapsed: boolean
        isAnswerPhase: boolean
        hasStartedReceiving: boolean
        workingLabel: string
        agentMode?: boolean
      }

  const makeId = () => `${Date.now()}_${Math.random().toString(16).slice(2)}`

  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null)

  const [copyToastTick, setCopyToastTick] = useState(0)
  const [copiedAssistantId, setCopiedAssistantId] = useState<string | null>(null)
  const copyToastTimerRef = useRef<number | null>(null)

  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false)
  const [isAgenticMode, setIsAgenticMode] = useState(false)

  const [chatInput, setChatInput] = useState('')
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [isChatLoading, setIsChatLoading] = useState(false)

  const [chatInputToast, setChatInputToast] = useState<string | null>(null)
  const chatInputToastTimerRef = useRef<number | null>(null)
  const [hoverTooltipText, setHoverTooltipText] = useState<string | null>(null)
  const [hoverTooltipPosition, setHoverTooltipPosition] = useState<{ left: number; top: number } | null>(null)
  const [hoverTooltipAnchorTick, setHoverTooltipAnchorTick] = useState(0)
  const hoverTooltipRef = useRef<HTMLDivElement | null>(null)
  const hoverTooltipAnchorRef = useRef<HTMLElement | null>(null)

  const [chatSummary, setChatSummary] = useState('')
  const [chatSummaryTurnCount, setChatSummaryTurnCount] = useState(0)
  const lastCompletedAssistantIdRef = useRef<string | null>(null)

  const scrollBodyRef = useRef<HTMLDivElement>(null)
  const chatAbortRef = useRef<AbortController | null>(null)

  const kind: 'single' | 'multi' = selectionKind === 'multi' ? 'multi' : 'single'

  const {
    isLoading,
    definition,
    synonyms,
    improvementSuggestions,
    errorMessage,
    selectedSynonym,
    setSelectedSynonym,
    abort: abortSuggestions,
  } = useSingleWordSuggestions(word, {
    isOpen,
    contextBefore,
    contextAfter,
    kind,
  })

  const stableDefinition = useMemo(() => String(definition || '').trim(), [definition])

  const [thinkingLine, setThinkingLine] = useState('')
  const [isThinkingLineShimmer, setIsThinkingLineShimmer] = useState(false)
  const [typedDefinition, setTypedDefinition] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const definitionTypingTimerRef = useRef<number | null>(null)

  const [loadingLogoStayCollapsed, setLoadingLogoStayCollapsed] = useState(false)
  const [loadingLogoTriggerCollapse, setLoadingLogoTriggerCollapse] = useState(false)

  // Allow aborting not only the fetch stream but also the local drip timers.
  const activeChatAssistantIdRef = useRef<string | null>(null)
  const abortDripRef = useRef(false)
  const activeReasoningTimerRef = useRef<number | null>(null)
  const activeAnswerDripTimerRef = useRef<number | null>(null)
  const workingLabelTimersRef = useRef<number[]>([])

  const pinnedOriginalTextRef = useRef('')
  const pinnedCurrentTextRef = useRef('')
  const expectRewriteFromNextAssistantRef = useRef(false)

  const chatTask = kind === 'multi' ? ('multi_word_chat' as const) : ('single_word_chat' as const)

  const clearWorkingLabelTimers = useCallback(() => {
    workingLabelTimersRef.current.forEach((t) => window.clearTimeout(t))
    workingLabelTimersRef.current = []
  }, [])
  const chatSummaryTask = kind === 'multi' ? ('multi_word_chat_summary' as const) : ('single_word_chat_summary' as const)

  const suggestionLabelsForChat = useMemo(() => {
    if (kind === 'multi') {
      return (improvementSuggestions || [])
        .map((s) => String(s?.label || '').trim())
        .filter(Boolean)
        .slice(0, 10)
    }
    return synonyms
  }, [improvementSuggestions, kind, synonyms])

  const multiSuggestionMeta = useMemo(() => {
    return {
      fix_grammar: { description: 'Fehler korrigieren, sauberer Text.' },
      shorten: { description: 'Kürzer, gleiche Aussage.' },
      clarify: { description: 'Klarer und geordnet schreiben.' },
      formalize: { description: 'Sachlicher Ton, formeller.' },
      simplify: { description: 'Einfacher, gut verständlich.' },
    } satisfies Record<string, { description: string }>
  }, [])
  const abortSingleWord = useCallback(() => {
    abortSuggestions()
    if (definitionTypingTimerRef.current != null) {
      window.clearInterval(definitionTypingTimerRef.current)
      definitionTypingTimerRef.current = null
    }
    setIsTyping(false)
  }, [abortSuggestions])

  const scrollToBottom = useCallback(() => {
    const el = scrollBodyRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [])

  const ensureScrollToBottom = useCallback(() => {
    scrollToBottom()
    window.requestAnimationFrame(() => {
      scrollToBottom()
      setTimeout(scrollToBottom, 120)
    })
  }, [scrollToBottom])

  const showHoverTooltip = useCallback((text: string, target: HTMLElement) => {
    hoverTooltipAnchorRef.current = target
    setHoverTooltipAnchorTick((prev) => prev + 1)
    setHoverTooltipText(text)
  }, [])

  const hideHoverTooltip = useCallback(() => {
    hoverTooltipAnchorRef.current = null
    setHoverTooltipText(null)
    setHoverTooltipPosition(null)
  }, [])

  useEffect(() => {
    if (!hoverTooltipText) {
      setHoverTooltipPosition(null)
      return
    }

    const VIEWPORT_GAP = 6
    const TOOLTIP_GAP = 3
    let rafId = 0

    const updatePosition = () => {
      const anchor = hoverTooltipAnchorRef.current
      const tooltip = hoverTooltipRef.current
      if (!anchor || !tooltip) return

      const anchorRect = anchor.getBoundingClientRect()
      const tooltipWidth = tooltip.offsetWidth
      const tooltipHeight = tooltip.offsetHeight

      let left = anchorRect.left + anchorRect.width / 2 - tooltipWidth / 2
      let top = anchorRect.top - TOOLTIP_GAP - tooltipHeight

      left = Math.max(VIEWPORT_GAP, Math.min(left, window.innerWidth - tooltipWidth - VIEWPORT_GAP))
      top = Math.max(VIEWPORT_GAP, Math.min(top, window.innerHeight - tooltipHeight - VIEWPORT_GAP))

      setHoverTooltipPosition((prev) => {
        if (prev && prev.left === left && prev.top === top) return prev
        return { left, top }
      })
    }

    rafId = window.requestAnimationFrame(updatePosition)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [hoverTooltipText, hoverTooltipAnchorTick])

  const showRating = useMemo(() => !isLoading && !errorMessage && Boolean(stableDefinition), [isLoading, errorMessage, stableDefinition])
  const lastAssistantMessageId = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      const m = chatMessages[i]
      if (m.kind === 'assistant') return m.id
    }
    return null
  }, [chatMessages])
  const hasChatAnswer = Boolean(lastAssistantMessageId)

  // For multi-word selections we allow follow-up chat even while the preview text is being typed.
  const isSingleWordPreparing = kind === 'multi' ? isLoading : isLoading || isTyping
  const [selectedImprovementId, setSelectedImprovementId] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setThinkingLine('')
    setTypedDefinition('')
    setIsTyping(false)
    setChatInput('')
    setChatInputToast(null)
    setIsChatLoading(false)
    setChatMessages([])
    setChatSummary('')
    setChatSummaryTurnCount(0)
    lastCompletedAssistantIdRef.current = null
    setFeedback(null)
    setIsSuggestionsOpen(false)
    setIsAgenticMode(false)

    abortDripRef.current = false
    activeChatAssistantIdRef.current = null

    if (definitionTypingTimerRef.current != null) {
      window.clearInterval(definitionTypingTimerRef.current)
      definitionTypingTimerRef.current = null
    }

    if (chatInputToastTimerRef.current != null) {
      window.clearTimeout(chatInputToastTimerRef.current)
      chatInputToastTimerRef.current = null
    }

    if (copyToastTimerRef.current != null) {
      window.clearTimeout(copyToastTimerRef.current)
      copyToastTimerRef.current = null
    }
    setCopyToastTick(0)
    setCopiedAssistantId(null)
    setSelectedImprovementId(null)

    // Keep a stable copy of the original selection for multi-word flows.
    const initial = (word || '').trim()
    pinnedOriginalTextRef.current = kind === 'multi' ? initial : ''
    pinnedCurrentTextRef.current = kind === 'multi' ? initial : ''
    expectRewriteFromNextAssistantRef.current = false
  }, [isOpen, word, kind])

  const MAX_CHAT_CHARS = 3600

  const showChatInputToast = (message: string) => {
    // Anti-spam: only allow a new toast after the previous animation completed.
    if (chatInputToastTimerRef.current != null) return
    setChatInputToast(message)
    chatInputToastTimerRef.current = window.setTimeout(() => {
      setChatInputToast(null)
      chatInputToastTimerRef.current = null
    }, 2500)
  }

  const showCopiedToastFor = (assistantId: string) => {
    setCopiedAssistantId(assistantId)
    setCopyToastTick((t) => t + 1)
    if (copyToastTimerRef.current != null) {
      window.clearTimeout(copyToastTimerRef.current)
      copyToastTimerRef.current = null
    }
    copyToastTimerRef.current = window.setTimeout(() => {
      setCopiedAssistantId(null)
      copyToastTimerRef.current = null
    }, 2500)
  }

  const copyText = async (text: string) => {
    const t = String(text || '')
    if (!t.trim()) return

    try {
      await navigator.clipboard.writeText(t)
      return
    } catch {
      // Fallback for older browsers / restricted contexts.
      try {
        const el = document.createElement('textarea')
        el.value = t
        el.setAttribute('readonly', 'true')
        el.style.position = 'fixed'
        el.style.left = '-9999px'
        el.style.top = '0'
        document.body.appendChild(el)
        el.select()
        document.execCommand('copy')
        document.body.removeChild(el)
      } catch {
        // If copy fails, keep silent (no extra UX requested).
      }
    }
  }

  const applyImprovement = useCallback(
    (actionId: string, submit: (questionOverride?: string) => void) => {
      if (kind !== 'multi') return
      if (!actionId) return
      if (isSingleWordPreparing || isChatLoading) return

      const promptById: Record<string, string> = {
        fix_grammar:
          'Korrigiere Rechtschreibung & Grammatik im markierten Text. Behalte Formatierung/Absätze/Zeilenumbrüche/Listen so gut wie möglich bei. Gib nur den korrigierten Text zurück (keine Erklärung).',
        shorten:
          'Kürze den markierten Text, ohne Inhalt zu verlieren. Behalte Formatierung/Absätze/Zeilenumbrüche/Listen so gut wie möglich bei. Gib nur den finalen Text zurück (keine Erklärung).',
        clarify:
          'Formuliere den markierten Text klarer und besser strukturiert. Behalte Formatierung/Absätze/Zeilenumbrüche/Listen so gut wie möglich bei. Gib nur den finalen Text zurück (keine Erklärung).',
        formalize:
          'Formuliere den markierten Text neutraler und formeller. Behalte Formatierung/Absätze/Zeilenumbrüche/Listen so gut wie möglich bei. Gib nur den finalen Text zurück (keine Erklärung).',
        simplify:
          'Formuliere den markierten Text einfacher und leichter verständlich. Behalte Formatierung/Absätze/Zeilenumbrüche/Listen so gut wie möglich bei. Gib nur den finalen Text zurück (keine Erklärung).',
      }

      const fallbackPrompt =
        'Verbessere den markierten Text. Behalte Formatierung/Absätze/Zeilenumbrüche/Listen so gut wie möglich bei. Gib nur den finalen Text zurück (keine Erklärung).'
      const promptText = promptById[actionId] || fallbackPrompt

      setSelectedImprovementId(actionId)
      expectRewriteFromNextAssistantRef.current = true
      submit(promptText)
    },
    [kind, isSingleWordPreparing, isChatLoading]
  )

  useEffect(() => {
    if (!isOpen) return
    window.requestAnimationFrame(() => {
      const el = chatInputRef.current
      if (!el) return
      el.scrollTop = el.scrollHeight
    })
  }, [chatInput, isOpen])

  const applyAbortToAssistant = (assistantId: string | null) => {
    if (!assistantId) return
    setChatMessages((prev) => {
      const idx = prev.findIndex((m) => m.kind === 'assistant' && m.id === assistantId)
      if (idx === -1) return prev
      const msg = prev[idx] as Extract<ChatMessage, { kind: 'assistant' }>
      const hasAnyText = Boolean((msg.reasoning || '').trim()) || Boolean((msg.answer || '').trim())

      // If we abort before any visible Denkprozess/Antwort exists, remove the placeholder assistant message.
      if (!hasAnyText) {
        return prev.filter((m) => !(m.kind === 'assistant' && m.id === assistantId))
      }

      return prev.map((m) => {
        if (m.kind !== 'assistant' || m.id !== assistantId) return m
        return { ...m, isStreaming: false, isReasoningCollapsed: true, isAnswerPhase: true }
      })
    })
  }

  // Close the suggestions dropdown on outside click.
  useEffect(() => {
    if (!isOpen) return
    if (!isSuggestionsOpen) return

    const onDownCapture = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (!t) return

      // Keep it open when interacting with the dropdown itself.
      if (t.closest('[data-ai-inline-suggestions]')) return

      // Close when clicking anywhere else inside the AI box OR outside.
      if (t.closest('[data-ai-inline-box]')) {
        setIsSuggestionsOpen(false)
        return
      }

      setIsSuggestionsOpen(false)
    }

    // Capture phase so it still runs even though the AI box stops bubbling.
    document.addEventListener('mousedown', onDownCapture, true)
    return () => document.removeEventListener('mousedown', onDownCapture, true)
  }, [isOpen, isSuggestionsOpen])

  const buildChatHistoryForApi = (opts: {
    messages: ChatMessage[]
    maxItems: number
  }) => {
    const raw: { role: 'user' | 'assistant'; content: string }[] = []
    for (const m of opts.messages) {
      if (m.kind === 'user') {
        const t = (m.text || '').trim()
        if (t) raw.push({ role: 'user', content: t })
        continue
      }

      const t = (m.answer || '').trim()
      if (t) raw.push({ role: 'assistant', content: t })
    }

    return raw.slice(Math.max(0, raw.length - opts.maxItems))
  }

  const countTurns = (messages: ChatMessage[]) => messages.filter((m) => m.kind === 'user').length

  const maybeRefreshSummary = async (messages: ChatMessage[]) => {
    const turns = countTurns(messages)
    if (turns < 4) return
    // Refresh every 4 turns to keep token usage stable.
    if (turns - chatSummaryTurnCount < 4) return

    const historyForSummary = buildChatHistoryForApi({ messages, maxItems: 12 })
    if (!historyForSummary.length && !chatSummary.trim()) return

    try {
      const res = await requestWritingHelp({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: chatSummaryTask,
          text: word,
          agentMode: kind === 'multi' ? isAgenticMode : false,
          pinnedText: kind === 'multi' ? pinnedOriginalTextRef.current || word : null,
          currentText: kind === 'multi' ? pinnedCurrentTextRef.current || null : null,
          contextBefore,
          contextAfter,
          definition: stableDefinition || null,
          synonyms: suggestionLabelsForChat,
          chatSummary: chatSummary || null,
          chatHistory: historyForSummary,
        }),
      })

      if (!res.ok) return
      const data = await res.json().catch(() => null)

      const truncHint = typeof data?.hint === 'string' ? data.hint.trim() : ''
      const hint = truncHint ? truncHint : null
      const nextSummary = String(data?.summary || '').trim()
      if (!nextSummary) return
      setChatSummary(nextSummary)
      setChatSummaryTurnCount(turns)
    } catch {
      // silent
    }
  }

  // Background summary refresh after a chat completion.
  useEffect(() => {
    if (!isOpen) return
    if (!chatMessages.length) return

    const lastAssistant = [...chatMessages].reverse().find((m) => m.kind === 'assistant') as
      | Extract<ChatMessage, { kind: 'assistant' }>
      | undefined

    if (!lastAssistant) return
    if (lastAssistant.isStreaming) return
    if (lastAssistant.error) return
    if (!String(lastAssistant.answer || '').trim()) return

    if (lastCompletedAssistantIdRef.current === lastAssistant.id) return
    lastCompletedAssistantIdRef.current = lastAssistant.id

    if (kind === 'multi' && expectRewriteFromNextAssistantRef.current) {
      const next = String(lastAssistant.answer || '').trim()
      if (next) pinnedCurrentTextRef.current = next
      expectRewriteFromNextAssistantRef.current = false
    }

    void maybeRefreshSummary(chatMessages)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, chatMessages])

  // When opening the inline AI UI, move focus into the chat input immediately.
  // This reliably blurs the editor so the blue native selection highlight doesn't show
  // underneath the gray selection overlay.
  useEffect(() => {
    if (!isOpen) return
    window.requestAnimationFrame(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(chatInputRef.current as any)?.focus?.({ preventScroll: true })
      } catch {
        chatInputRef.current?.focus()
      }
    })
  }, [isOpen, word])

  const submitChat = async (questionOverride?: string) => {
    // While AI is working (send button is Stop), do not allow sending another message.
    if (isChatLoading) return

    // Single-word: block follow-ups while we are still computing definition/synonyms.
    // Multi-word: allow follow-ups even while the preview (summary/suggestions) is still loading.
    if (kind === 'single' && isSingleWordPreparing) return

    const q = (questionOverride ?? chatInput).trim()
    if (!q) return

    // New question => new answer => reset feedback state.
    setFeedback(null)

    // Messenger-style: clear the input immediately once the message is sent.
    setChatInput('')

    const userId = makeId()
    const assistantId = makeId()
    const maxHistoryItems = chatSummary.trim() ? 4 : 8 // summary + last 2 turns, else last 4 turns
    const chatHistoryForApi = buildChatHistoryForApi({ messages: chatMessages, maxItems: maxHistoryItems })

    clearWorkingLabelTimers()
    const workingSteps =
      kind === 'multi'
        ? ['Kontext erfassen…', 'Thema bestimmen...', 'Anfrage verstehen…', 'Kernaussage extrahieren...', 'Denke nach…']
        : ['Kontext erfassen…', 'Anfrage verstehen…', 'Denke nach…']
    const workingLabel = workingSteps[0]

    const agentModeForMessage = kind === 'multi' && isAgenticMode

    setChatMessages((prev) => [
      ...prev,
      { id: userId, kind: 'user', text: q, agentMode: agentModeForMessage },
      {
        id: assistantId,
        kind: 'assistant',
        reasoning: '',
        answer: '',
        error: null,
        isStreaming: true,
        isReasoningCollapsed: false,
        isAnswerPhase: false,
        // Show the classic header right away; actual thinking text still streams in later.
        hasStartedReceiving: true,
        workingLabel,
        agentMode: agentModeForMessage,
      },
    ])

    const scheduleWorkingStep = (step: string, delayMs: number) => {
      const id = window.setTimeout(() => {
        setChatMessages((prev) =>
          prev.map((m) => {
            if (m.kind !== 'assistant' || m.id !== assistantId || !m.isStreaming) return m
            return { ...m, workingLabel: step }
          })
        )
      }, delayMs)
      workingLabelTimersRef.current.push(id)
    }

    scheduleWorkingStep(workingSteps[1], 500)
    scheduleWorkingStep(workingSteps[2], 1000)
    if (workingSteps[3]) scheduleWorkingStep(workingSteps[3], 1500)
    if (workingSteps[4]) scheduleWorkingStep(workingSteps[4], 2000)

    scrollToBottom()

    setIsChatLoading(true)

    const aborter = new AbortController()
    chatAbortRef.current?.abort()
    chatAbortRef.current = aborter

    // Client-side timeout so a hung request doesn't look like "nothing happens" forever.
    let didTimeout = false
    const timeoutId = window.setTimeout(() => {
      didTimeout = true
      aborter.abort()
    }, kind === 'multi' && isAgenticMode ? 180_000 : 75_000)

    activeChatAssistantIdRef.current = assistantId

    // Reset/track abort + clear any leftover timers from a previous run.
    abortDripRef.current = false
    if (activeReasoningTimerRef.current != null) {
      window.clearInterval(activeReasoningTimerRef.current)
      activeReasoningTimerRef.current = null
    }
    if (activeAnswerDripTimerRef.current != null) {
      window.clearInterval(activeAnswerDripTimerRef.current)
      activeAnswerDripTimerRef.current = null
    }

    // Track what we actually received from the stream so we can decide whether to retry.
    let localAnswerText = ''
    let localReasoningText = ''

    // Timers must be cleared on abort/error; keep them in outer scope (catch/finally can access).
    let reasoningTimer: number | null = null
    let answerDripTimer: number | null = null

    try {
      const res = await requestWritingHelp({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: aborter.signal,
        body: JSON.stringify({
          task: chatTask,
          text: word,
          question: q,
          agentMode: kind === 'multi' ? isAgenticMode : false,
          contextBefore,
          contextAfter,
          // Provide the current result as context so the model can answer better.
          definition: stableDefinition || null,
          synonyms: suggestionLabelsForChat,
          pinnedText: kind === 'multi' ? pinnedOriginalTextRef.current || word : null,
          currentText: kind === 'multi' ? pinnedCurrentTextRef.current || null : null,
          // Memory: summary + sliding-window chat history (token-capped).
          chatSummary: chatSummary || null,
          chatHistory: chatHistoryForApi,
        }),
      })

      const raw = await res.text().catch(() => '')
      let data: any = null
      if (raw) {
        try {
          data = JSON.parse(raw)
        } catch {
          data = { raw }
        }
      }

      if (!res.ok) {
        const msg = String(data?.message || data?.error || 'chat_failed')
        throw new Error(msg)
      }
      const truncHint = typeof data?.hint === 'string' ? data.hint.trim() : ''
      const hint = truncHint ? truncHint : null

      const setAssistant = (patch: Partial<Extract<ChatMessage, { kind: 'assistant' }>>) => {
        setChatMessages((prev) =>
          prev.map((m) => {
            if (m.kind !== 'assistant' || m.id !== assistantId) return m
            return { ...m, ...patch }
          })
        )
      }

      if (hint) {
        setAssistant({ hint })
      }

      const appendReasoning = (text: string) => {
        if (!text) return
        if (abortDripRef.current) return
        localReasoningText += text
        setChatMessages((prev) =>
          prev.map((m) => {
            if (m.kind !== 'assistant' || m.id !== assistantId) return m
            return { ...m, reasoning: (m.reasoning || '') + text }
          })
        )
        scrollToBottom()
      }

      // Slow “thinking” reveal: buffer reasoning text and drip it out.
      let pendingReasoning = ''
      let pendingAnswer = ''
      let holdAnswerUntilReasoningDone = false
      let answerDripActive = false
      let sawDone = false

      const maybeFinalizeUi = () => {
        if (!sawDone) return
        if (pendingReasoning) return
        if (reasoningTimer != null) return
        if (holdAnswerUntilReasoningDone) return
        if (pendingAnswer) return
        if (answerDripTimer != null) return
        if (answerDripActive) return

        setAssistant({ isStreaming: false })
        setIsChatLoading(false)
        activeChatAssistantIdRef.current = null
        clearWorkingLabelTimers()

        // Ensure the newly-rendered controls (copy/thumbs) are fully visible.
        ensureScrollToBottom()
      }

      const startAnswerDrip = () => {
        if (answerDripTimer != null) return
        answerDripActive = true
        const chunkSize = 9
        const tickMs = 38
        answerDripTimer = window.setInterval(() => {
          if (abortDripRef.current) {
            if (answerDripTimer != null) {
              window.clearInterval(answerDripTimer)
              answerDripTimer = null
            }
            activeAnswerDripTimerRef.current = null
            answerDripActive = false
            return
          }

          if (!pendingAnswer) {
            if (answerDripTimer != null) {
              window.clearInterval(answerDripTimer)
              answerDripTimer = null
            }
            activeAnswerDripTimerRef.current = null
            answerDripActive = false
            maybeFinalizeUi()
            return
          }

          const chunk = pendingAnswer.slice(0, chunkSize)
          pendingAnswer = pendingAnswer.slice(chunkSize)
          appendAnswer(chunk)

          if (!pendingAnswer) {
            if (answerDripTimer != null) {
              window.clearInterval(answerDripTimer)
              answerDripTimer = null
            }
            activeAnswerDripTimerRef.current = null
            answerDripActive = false
            maybeFinalizeUi()
          }
        }, tickMs)

        activeAnswerDripTimerRef.current = answerDripTimer
      }

      const maybeReleaseAnswer = () => {
        if (!holdAnswerUntilReasoningDone) return
        if (pendingReasoning) return
        if (reasoningTimer != null) return

        holdAnswerUntilReasoningDone = false

        // Collapse first, then start showing the answer.
        setAssistant({ isReasoningCollapsed: true, isAnswerPhase: true })

        // Defensive: if the model repeated the thinking text at the start of the answer,
        // drop that prefix so it doesn't look like two responses got mixed.
        const r = localReasoningText.trim()
        if (r && pendingAnswer.trimStart().startsWith(r)) {
          pendingAnswer = pendingAnswer.trimStart().slice(r.length).trimStart()
        }

        // Start dripping the buffered answer (and keep queuing any new deltas into pendingAnswer
        // until the drip finishes) so it still feels word-by-word.
        startAnswerDrip()
      }

      const startReasoningDrip = () => {
        if (reasoningTimer != null) return
        const chunkSize = 10
        const tickMs = 55
        reasoningTimer = window.setInterval(() => {
          if (abortDripRef.current) {
            if (reasoningTimer != null) {
              window.clearInterval(reasoningTimer)
              reasoningTimer = null
            }
            activeReasoningTimerRef.current = null
            return
          }

          if (!pendingReasoning) return
          const chunk = pendingReasoning.slice(0, chunkSize)
          pendingReasoning = pendingReasoning.slice(chunkSize)
          appendReasoning(chunk)
          if (!pendingReasoning && reasoningTimer != null) {
            window.clearInterval(reasoningTimer)
            reasoningTimer = null
            activeReasoningTimerRef.current = null
            maybeReleaseAnswer()
            maybeFinalizeUi()
          }
        }, tickMs)

        activeReasoningTimerRef.current = reasoningTimer
      }

      const enqueueReasoning = (text: string) => {
        if (!text) return

        // Defensive: occasionally the model restarts and repeats the same paragraph.
        // If we already have a substantial reasoning block and the incoming chunk
        // begins exactly like the start of the existing reasoning, ignore it.
        const existing = localReasoningText.trimStart()
        const incomingStart = text.trimStart().slice(0, 48)
        const existingStart = existing.slice(0, 48)
        if (existing.length > 160 && incomingStart && incomingStart === existingStart) {
          return
        }

        pendingReasoning += text
        startReasoningDrip()
      }

      const appendAnswer = (text: string) => {
        if (!text) return
        if (abortDripRef.current) return
        localAnswerText += text
        setChatMessages((prev) =>
          prev.map((m) => {
            if (m.kind !== 'assistant' || m.id !== assistantId) return m
            return { ...m, answer: (m.answer || '') + text }
          })
        )
        scrollToBottom()
      }

      const thinkingText = typeof data?.thinking === 'string' ? data.thinking : ''
      let answerText = typeof data?.answer === 'string' ? data.answer : ''

      // Defensive: if parsing produced an unexpected shape (or upstream returned text),
      // avoid ending up with an empty assistant bubble.
      if (!thinkingText.trim() && !String(answerText || '').trim()) {
        const fallbackRaw = typeof data?.raw === 'string' ? data.raw : raw
        const rawText = String(fallbackRaw || '').trim()
        if (rawText) {
          answerText = rawText
        }
      }

      if (!thinkingText.trim() && !String(answerText || '').trim()) {
        throw new Error('empty_response')
      }

      // We got a response payload; switch away from “Arbeitet...” immediately.
      setAssistant({ hasStartedReceiving: true })

      // Fake streaming: drip thinking first (if present), then collapse and drip the answer.
      if (thinkingText.trim()) {
        holdAnswerUntilReasoningDone = true
        enqueueReasoning(thinkingText.trim() + '\n')
      } else {
        // No thinking provided: go straight to answer phase.
        setAssistant({ isReasoningCollapsed: true, isAnswerPhase: true })
      }

      if (answerText.trim()) {
        pendingAnswer += answerText.trim()
      }

      sawDone = true

      if (!holdAnswerUntilReasoningDone) {
        startAnswerDrip()
      }

      maybeReleaseAnswer()
      maybeFinalizeUi()
    } catch (e: any) {
      if (reasoningTimer != null) {
        window.clearInterval(reasoningTimer)
        reasoningTimer = null
      }
      if (answerDripTimer != null) {
        window.clearInterval(answerDripTimer)
        answerDripTimer = null
      }

      if (e?.name === 'AbortError') {
        if (didTimeout) {
          setChatMessages((prev) =>
            prev.map((m) => {
              if (m.kind !== 'assistant' || m.id !== assistantId) return m
              return { ...m, error: 'Zeitüberschreitung. Bitte erneut versuchen.', isStreaming: false }
            })
          )
          setIsChatLoading(false)
          activeChatAssistantIdRef.current = null
          return
        }

        applyAbortToAssistant(assistantId)
        setIsChatLoading(false)
        activeChatAssistantIdRef.current = null
        return
      }
      const msg = String(e?.message || 'chat_failed')
      setChatMessages((prev) =>
        prev.map((m) => {
          if (m.kind !== 'assistant' || m.id !== assistantId) return m
          return { ...m, error: msg, isStreaming: false }
        })
      )
      setIsChatLoading(false)
    } finally {
      window.clearTimeout(timeoutId)
      chatAbortRef.current = null
      clearWorkingLabelTimers()
    }
  }

  const normalizeAgentBullets = (text: string) => {
    const input = String(text || '').trim()
    if (!input) return input
    const lines = input
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]{2,}\n/g, '\n')
      .split('\n')
    const out: string[] = []
    let section: 'kurzfazit' | 'optionen' | null = null

    const isHeading = (line: string) => /^##\s+/i.test(line.trim())

    for (const line of lines) {
      const t = line.trim()
      if (isHeading(t)) {
        out.push(line)
        const lower = t.toLowerCase()
        if (lower.includes('kurzfazit')) section = 'kurzfazit'
        else if (lower.includes('optionen')) section = 'optionen'
        else section = null
        continue
      }

      if (!t) {
        out.push('')
        continue
      }

      if (section) {
        if (/^[-*]\s+/.test(t) || /^\d+\.\s+/.test(t)) {
          out.push(line)
        } else {
          out.push(`- ${t}`)
        }
        continue
      }

      out.push(line)
    }

    return out.join('\n').trim()
  }

  const abortChat = () => {
    abortDripRef.current = true
    chatAbortRef.current?.abort()
    chatAbortRef.current = null
    setIsChatLoading(false)
    clearWorkingLabelTimers()

    if (activeReasoningTimerRef.current != null) {
      window.clearInterval(activeReasoningTimerRef.current)
      activeReasoningTimerRef.current = null
    }
    if (activeAnswerDripTimerRef.current != null) {
      window.clearInterval(activeAnswerDripTimerRef.current)
      activeAnswerDripTimerRef.current = null
    }

    const resolvedId = activeChatAssistantIdRef.current
    if (resolvedId) {
      applyAbortToAssistant(resolvedId)
    } else {
      const lastAssistantId = [...chatMessages].reverse().find((m) => m.kind === 'assistant')?.id ?? null
      applyAbortToAssistant(lastAssistantId)
    }

    activeChatAssistantIdRef.current = null
  }

  // Close on Escape.
  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()

      // If something is in-flight, stop it before closing.
      if (isSingleWordPreparing || isChatLoading) {
        abortSingleWord()
        abortChat()
      }

      setIsSuggestionsOpen(false)
      onClose(true) // Keep selection on Escape
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [isOpen, isSingleWordPreparing, isChatLoading, abortSingleWord, abortChat, onClose])

  // Allow Ctrl/Cmd+C for selections inside the AI box.
  useEffect(() => {
    if (!isOpen) return

    const onCopyShortcut = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key.toLowerCase() !== 'c') return

      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) return

      const anchor = selection.anchorNode
      const focus = selection.focusNode
      const box = boxRef.current
      if (!box || !anchor || !focus) return
      if (!box.contains(anchor) || !box.contains(focus)) return

      const text = selection.toString().trim()
      if (!text) return

      e.preventDefault()
      e.stopPropagation()
      void copyText(text)
    }

    window.addEventListener('keydown', onCopyShortcut, true)
    return () => window.removeEventListener('keydown', onCopyShortcut, true)
  }, [isOpen, copyText])

  const isAnyAiLoading = isSingleWordPreparing || isChatLoading

  // Keep latest messages visible.
  useEffect(() => {
    if (!isOpen) return
    if (chatMessages.length === 0) return
    scrollToBottom()
  }, [isOpen, chatMessages.length])

  useEffect(() => {
    if (!isOpen) return
    if (!isLoading) {
      setThinkingLine('')
      setIsThinkingLineShimmer(false)
      return
    }

    const steps =
      kind === 'multi'
        ? ['Kontext lesen…', 'Thema bestimmen…', 'Klarheit prüfen…', 'Kernaussage extrahieren…', 'Zusammenfassung erstellen…']
        : ['Kontext lesen…', 'Bedeutung prüfen…', 'Stil erkennen…', 'Synonyme sammeln…', 'Vorschläge erstellen…']

    setThinkingLine(steps[0])
    setIsThinkingLineShimmer(false)

    const timers: number[] = []
    for (let i = 1; i < steps.length; i += 1) {
      timers.push(
        window.setTimeout(() => {
          setThinkingLine(steps[i])
          setIsThinkingLineShimmer(i === steps.length - 1)
        }, i * 500)
      )
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [isOpen, isLoading, kind])

  // Breathing logo while thinking/working.
  useEffect(() => {
    if (!isOpen) return

    if (!isAnyAiLoading) {
      setLoadingLogoTriggerCollapse(false)
      setLoadingLogoStayCollapsed(false)
      return
    }

    let cycleTimeout: number | null = null
    let intervalId: number | null = null

    const runCycle = () => {
      setLoadingLogoStayCollapsed(true)
      setLoadingLogoTriggerCollapse(false)
      cycleTimeout = window.setTimeout(() => {
        setLoadingLogoTriggerCollapse(true)
        window.setTimeout(() => setLoadingLogoTriggerCollapse(false), 60)
        window.setTimeout(() => setLoadingLogoStayCollapsed(false), 700)
      }, 60)
    }

    runCycle()
    intervalId = window.setInterval(runCycle, 1600)

    return () => {
      if (cycleTimeout != null) window.clearTimeout(cycleTimeout)
      if (intervalId != null) window.clearInterval(intervalId)
    }
  }, [isOpen, isAnyAiLoading])

  useEffect(() => {
    if (!isOpen) return
    if (isLoading) return

    const text = stableDefinition
    if (!text) return

    setIsTyping(true)
    setTypedDefinition('')

    const target = text

    // Word-by-word (faster) instead of character-by-character.
    const words = target.split(/\s+/).filter(Boolean)
    if (words.length <= 1) {
      setTypedDefinition(target)
      setIsTyping(false)
      return
    }

    let shown = 0
    const stepMs = 55
    const wordsPerTick = words.length >= 18 ? 2 : 1

    if (definitionTypingTimerRef.current != null) {
      window.clearInterval(definitionTypingTimerRef.current)
      definitionTypingTimerRef.current = null
    }

    const id = window.setInterval(() => {
      shown = Math.min(words.length, shown + wordsPerTick)
      setTypedDefinition(words.slice(0, shown).join(' '))
      if (shown >= words.length) {
        window.clearInterval(id)
        if (definitionTypingTimerRef.current === id) {
          definitionTypingTimerRef.current = null
        }
        setIsTyping(false)
      }
    }, stepMs)

    definitionTypingTimerRef.current = id

    return () => {
      window.clearInterval(id)
      if (definitionTypingTimerRef.current === id) {
        definitionTypingTimerRef.current = null
      }
    }
  }, [isOpen, isLoading, stableDefinition])

  const setAiHoverLock = useCallback((active: boolean) => {
    if (typeof window === 'undefined') return
    window.dispatchEvent(new CustomEvent('cs-ai-hover-lock-change', {
      detail: { source: AI_HOVER_LOCK_SOURCE, active }
    }))
  }, [])

  useEffect(() => {
    if (!isOpen) {
      setAiHoverLock(false)
      return
    }

    return () => {
      setAiHoverLock(false)
    }
  }, [isOpen, setAiHoverLock])

  if (!isOpen) return null
  if (!anchor) return null
  if (!portalTarget) return null

  const BOX_Y_NUDGE_PX = 6
  const BOX_X_NUDGE_PX = 1
  const boxTop = Math.max(0, anchor.top - BOX_Y_NUDGE_PX)
  const boxWidth = anchor.width + 1

  return createPortal(
    <div
      ref={boxRef}
      data-ai-inline-box
      onMouseEnter={() => {
        setAiHoverLock(true)
      }}
      onMouseLeave={() => {
        setAiHoverLock(false)
      }}
      onMouseDownCapture={(e) => {
        // Keep editor selection visible while interacting with the box.
        // BUT: allow normal focus/typing for form controls inside the box.
        const t = e.target as HTMLElement | null
        const tag = t?.tagName
        const isFormEl =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'BUTTON' ||
          Boolean(t?.closest('[data-ai-inline-allow-focus]')) ||
          Boolean(t?.closest('[data-ai-inline-allow-interaction]'))

        // Always mark UI interaction so the toolbar doesn't reopen.
        // Only preventDefault when it's NOT a form element.
        onUiPointerDown?.()
        if (!isFormEl) {
          e.preventDefault()
        }
      }}
      onMouseDown={(e) => {
        e.stopPropagation()
      }}
      style={{
        // Lag-free scroll sync: render inside the editor wrapper and use wrapper-relative coords.
        position: 'absolute',
        left: anchor.left,
        top: boxTop,
        width: boxWidth,
        transform: BOX_X_NUDGE_PX ? `translateX(-${BOX_X_NUDGE_PX}px)` : undefined,
        zIndex: 10000,
        padding: 0,
        pointerEvents: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          fontFamily: 'Satoshi, Inter Variable, system-ui',
          fontSize: 14,
          border: '1px solid #e0e0e0',
          borderRadius: 10,
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(18px) saturate(180%)',
          WebkitBackdropFilter: 'blur(18px) saturate(180%)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          overflow: 'visible',
          position: 'relative',
          minHeight: 120,
          maxHeight: 300,
          display: 'flex',
          flexDirection: 'column',
          opacity: 0,
          // Keep the left edge perfectly aligned while revealing.
          transformOrigin: 'left center',
          transform: 'scale(0.96)',
          animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
        }}
      >

        {/* Info icon + tooltip (hide once chat starts) */}
        {chatMessages.length === 0 && (
          <div
            data-ai-inline-allow-interaction
            style={{
              position: 'absolute',
              top: 8,
              // Align horizontally with the send button (which sits inside a padded footer).
              // Send button is 24px wide; this keeps the centers aligned after sizing down.
              right: 13.5,
              zIndex: 2,
            }}
          >
            <button
              type="button"
              aria-label="Info"
              className="flex h-[22px] w-[22px] items-center justify-center rounded-full border border-[#e0e0e0] bg-[rgba(44,47,46,0.06)] p-0 text-[#2C2F2E] backdrop-blur-[10px] transition-[background-color,border-color,color] duration-150 ease-[cubic-bezier(0.4,0.2,0.2,1)] hover:border-[#2C2F2E] hover:bg-[#2C2F2E] hover:text-white focus:border-[#2C2F2E] focus:bg-[#2C2F2E] focus:text-white"
              style={{ cursor: 'default' }}
              onMouseEnter={(e) => {
                showHoverTooltip('Wort-Erklärung: kurze KI-Antworten. Für Zusammenfassen, Umschreiben oder Agent bitte Sätze oder Paragraphen markieren.', e.currentTarget)
              }}
              onMouseLeave={() => {
                hideHoverTooltip()
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: 'block' }}>
                <path
                  d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path d="M12 10.5v6.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="12" cy="7.35" r="1.1" fill="currentColor" />
              </svg>
            </button>

          </div>
        )}

        {/* First line: thinking/loader (single line, replaces itself) */}
        {isLoading && (
          <div
            style={{
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              padding: '0 12px',
            }}
          >
            <div
              style={{
                fontSize: 14,
                color: '#b7b7b7',
                lineHeight: '18px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                flex: 1,
                minWidth: 0,
              }}
            >
              {isThinkingLineShimmer ? (
                <span className="ai-inline-arbeitet-shine">{thinkingLine}</span>
              ) : (
                thinkingLine
              )}
            </div>
          </div>
        )}

        {/* Scrollable body (definition + synonyms + chat answer) */}
        <AiScrollArea
          style={{ flex: '1 1 auto', minHeight: 0 }}
          scrollerRef={scrollBodyRef}
          scrollerProps={{ 'data-ai-inline-allow-interaction': true }}
        >
          {/* Definition */}
          {!isLoading && (stableDefinition || errorMessage) && (
            <div style={{ padding: '10px 12px 8px 12px', position: 'relative' }}>
              <div
                style={{
                  fontSize: 14,
                  color: '#2C2F2E',
                  lineHeight: '20px',
                  // Reserve space for the top-right info icon so long definitions never run under it.
                  paddingRight: 42,
                  wordBreak: 'break-word',
                }}
              >
                <span>
                  {errorMessage || typedDefinition}
                  {null}
                </span>
              </div>
            </div>
          )}

          {/* Synonyms (single-word only). Multi-word suggestions live in the dropdown near the chat input. */}
          {!isLoading && !errorMessage && Boolean(stableDefinition) && kind !== 'multi' && (
            <div style={{ padding: '0 12px 2px 12px', position: 'relative' }}>
              <div style={{ marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#666',
                      flex: '0 0 auto',
                      lineHeight: '16px',
                    }}
                  >
                    Synonyme
                  </div>
                  <div style={{ fontSize: 11, color: '#888', lineHeight: '16px' }}>(Klicken zum Ersetzen)</div>
                </div>

                {synonyms.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {synonyms.slice(0, 7).map((s) => {
                      const selected = selectedSynonym === s
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setSelectedSynonym(s)
                            if (!onReplace) return
                            const ok = onReplace(s)
                            if (!ok) return
                            // replaceAiSelection already closes the inline box and updates selection.
                          }}
                          style={{
                            fontSize: 13,
                            lineHeight: '16px',
                            padding: '4px 10px',
                            borderRadius: 999,
                            border: selected ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                            background: selected ? 'rgba(44,47,46,0.06)' : 'rgba(255,255,255,0.9)',
                            color: '#2C2F2E',
                            cursor: 'pointer',
                            boxShadow: selected ? '0 2px 6px rgba(0,0,0,0.12)' : 'none',
                            transition: 'background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                            flex: '0 0 auto',
                          }}
                          onMouseEnter={(e) => {
                            if (selected) return
                            e.currentTarget.style.borderColor = '#b7b7b7'
                            e.currentTarget.style.background = 'rgba(44,47,46,0.04)'
                          }}
                          onMouseLeave={(e) => {
                            if (selected) return
                            e.currentTarget.style.borderColor = '#e0e0e0'
                            e.currentTarget.style.background = 'rgba(255,255,255,0.9)'
                          }}
                        >
                          {s}
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: '#888', lineHeight: '16px' }}>Keine Synonyme gefunden</div>
                )}
              </div>
            </div>
          )}

          {/* Chat transcript (single + multi) */}
          {chatMessages.length > 0 && (
            <div
              style={{
                padding: kind === 'multi' ? '0 12px 10px 12px' : '0 12px 2px 12px',
                marginTop: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {chatMessages.map((m) => {
                if (m.kind === 'user') {
                  return (
                    <div key={m.id} style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <div
                        style={{
                          maxWidth: '92%',
                          padding: '7px 9px',
                          borderRadius: 12,
                          background: '#2C2F2E',
                          color: '#fff',
                          fontSize: 14,
                          lineHeight: '18px',
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {m.text}
                      </div>
                    </div>
                  )
                }

                return (
                  <div key={m.id} style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div
                      style={{
                        maxWidth: '92%',
                        padding: '2px 0px',
                        borderRadius: 0,
                        border: 'none',
                        background: 'transparent',
                        fontSize: 14,
                        color: '#2C2F2E',
                        lineHeight: '18px',
                        position: 'relative',
                      }}
                    >
                      {/* Process box (collapsible steps) */}
                      {(() => {
                        const headerColor = '#b7b7b7'
                        const hasReasoning = (m.reasoning || '').trim().length > 0
                        const answerPhase = Boolean(m.isAnswerPhase)
                        const started = Boolean(m.hasStartedReceiving)
                        const title = answerPhase
                          ? 'Denkprozess'
                          : m.workingLabel || (started || hasReasoning ? 'Denke nach...' : 'Arbeitet...')

                        // Sequential UX: keep it expanded until answerPhase begins.
                        const isCollapsed = answerPhase ? m.isReasoningCollapsed : false
                        const caret = answerPhase ? (isCollapsed ? '▸' : '▾') : ''

                        return (
                          <div style={{ border: 'none', background: 'transparent', padding: 0 }}>
                            <button
                              type="button"
                              onClick={() => {
                                if (!answerPhase) return
                                setChatMessages((prev) =>
                                  prev.map((mm) => {
                                    if (mm.kind !== 'assistant' || mm.id !== m.id) return mm
                                    return { ...mm, isReasoningCollapsed: !mm.isReasoningCollapsed }
                                  })
                                )
                              }}
                              style={{
                                width: '100%',
                                border: 'none',
                                background: 'transparent',
                                padding: 0,
                                cursor: answerPhase ? 'pointer' : 'default',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-start',
                                gap: 10,
                                fontSize: 14,
                                color: headerColor,
                                lineHeight: '16px',
                                textAlign: 'left',
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ width: 14, color: headerColor }}>{caret}</span>
                                {title === 'Denke nach…' || title === 'Denke nach...' ? (
                                  <span className="ai-inline-arbeitet-shine" style={{ fontWeight: 500 }}>
                                    {title}
                                  </span>
                                ) : (
                                  <span style={{ fontWeight: 500 }}>{title}</span>
                                )}
                              </span>
                            </button>

                            {!isCollapsed && (
                              <div
                                style={{
                                  marginTop: 6,
                                  paddingLeft: 22,
                                  fontSize: 14,
                                  color: '#666',
                                  lineHeight: '18px',
                                  whiteSpace: 'pre-wrap',
                                }}
                              >
                                {m.isStreaming && !hasReasoning ? null : hasReasoning ? m.reasoning : 'Kein Denkprozess geliefert.'}
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      {/* Answer (no border box) */}
                      <div style={{ marginTop: 16 }}>
                        {m.error ? (
                          <span style={{ fontSize: 14, color: '#666', lineHeight: '16px' }}>{m.error}</span>
                        ) : (
                          <>
                            <div style={{ fontSize: 14, color: '#2C2F2E', lineHeight: '18px' }}>
                              {m.kind === 'assistant' && m.agentMode ? (
                                <ReactMarkdown
                                  disallowedElements={['a', 'img', 'pre', 'blockquote', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td']}
                                  unwrapDisallowed
                                  remarkPlugins={[remarkGfm]}
                                  rehypePlugins={[[rehypeRaw], [rehypeSanitize, AI_MARKDOWN_SCHEMA]]}
                                  components={{
                                    h2: ({ children }) => (
                                      <h2 style={{ margin: '2px 0 8px 0', fontSize: 15, fontWeight: 600 }}>{children}</h2>
                                    ),
                                    h3: ({ children }) => (
                                      <h3 style={{ margin: '2px 0 6px 0', fontSize: 14, fontWeight: 600 }}>{children}</h3>
                                    ),
                                    h4: ({ children }) => (
                                      <h4 style={{ margin: '2px 0 6px 0', fontSize: 13, fontWeight: 600 }}>{children}</h4>
                                    ),
                                    p: ({ children }) => (
                                      <p style={{ margin: '0 0 10px 0', whiteSpace: 'pre-wrap' }}>{children}</p>
                                    ),
                                    ul: ({ children }) => (
                                      <ul
                                        style={{
                                          margin: '0 0 10px 0',
                                          paddingLeft: 18,
                                          listStyleType: 'disc',
                                          listStylePosition: 'outside',
                                        }}
                                      >
                                        {children}
                                      </ul>
                                    ),
                                    ol: ({ children }) => (
                                      <ol
                                        style={{
                                          margin: '0 0 10px 0',
                                          paddingLeft: 18,
                                          listStyleType: 'decimal',
                                          listStylePosition: 'outside',
                                        }}
                                      >
                                        {children}
                                      </ol>
                                    ),
                                    li: ({ children }) => <li style={{ marginTop: 4 }}>{children}</li>,
                                    strong: ({ children }) => <strong style={{ fontWeight: 600 }}>{children}</strong>,
                                    em: ({ children }) => <em style={{ fontStyle: 'italic' }}>{children}</em>,
                                    del: ({ children }) => <del style={{ textDecoration: 'line-through' }}>{children}</del>,
                                    u: ({ children }) => <u>{children}</u>,
                                    code: ({ children }) => <code style={{ fontSize: 13 }}>{children}</code>,
                                  }}
                                >
                                  {normalizeAgentBullets(String(m.answer || ''))}
                                </ReactMarkdown>
                              ) : (
                                <ReactMarkdown
                                  skipHtml
                                  disallowedElements={['a', 'img', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td']}
                                  unwrapDisallowed
                                  components={{
                                    p: ({ children }) => (
                                      <p style={{ margin: '0 0 10px 0', whiteSpace: 'pre-wrap' }}>{children}</p>
                                    ),
                                    ul: ({ children }) => (
                                      <ul
                                        style={{
                                          margin: '0 0 10px 0',
                                          paddingLeft: 18,
                                          listStyleType: 'disc',
                                          listStylePosition: 'outside',
                                        }}
                                      >
                                        {children}
                                      </ul>
                                    ),
                                    ol: ({ children }) => (
                                      <ol
                                        style={{
                                          margin: '0 0 10px 0',
                                          paddingLeft: 18,
                                          listStyleType: 'decimal',
                                          listStylePosition: 'outside',
                                        }}
                                      >
                                        {children}
                                      </ol>
                                    ),
                                    li: ({ children }) => <li style={{ marginTop: 4 }}>{children}</li>,
                                    strong: ({ children }) => <strong style={{ fontWeight: 600 }}>{children}</strong>,
                                    em: ({ children }) => <em style={{ fontStyle: 'italic' }}>{children}</em>,
                                    code: ({ children }) => <code style={{ fontSize: 13 }}>{children}</code>,
                                  }}
                                >
                                  {String(m.answer || '')}
                                </ReactMarkdown>
                              )}
                            </div>
                            {!m.isStreaming && !m.error && m.hint ? (
                              <div style={{ marginTop: 8, fontSize: 11, color: '#666', lineHeight: '14px' }}>{m.hint}</div>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </AiScrollArea>

        {/* Initial rating buttons (when no chat answer yet - outside scroll area) */}
        {showRating && !hasChatAnswer && (
          <div
            style={{
              padding: '4px 12px 8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              position: 'relative',
            }}
          >
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                aria-label="Hilfreich"
                onClick={() => setFeedback((prev) => (prev === 'up' ? null : 'up'))}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  border: feedback === 'up' ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                  background: feedback === 'up' ? 'rgba(44,47,46,0.06)' : 'rgba(255,255,255,0.8)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: '0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (feedback === 'up') return
                  e.currentTarget.style.borderColor = '#b7b7b7'
                  showHoverTooltip('Hilfreich', e.currentTarget)
                }}
                onMouseLeave={(e) => {
                  if (feedback === 'up') return
                  e.currentTarget.style.borderColor = '#e0e0e0'
                  hideHoverTooltip()
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h10a3 3 0 0 0 3-3v-7a3 3 0 0 0-3-3h-3Z"
                    stroke="#2C2F2E"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M7 22H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h3"
                    stroke="#2C2F2E"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                aria-label="Nicht hilfreich"
                onClick={() => setFeedback((prev) => (prev === 'down' ? null : 'down'))}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  border: feedback === 'down' ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                  background: feedback === 'down' ? 'rgba(44,47,46,0.06)' : 'rgba(255,255,255,0.8)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: '0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (feedback === 'down') return
                  e.currentTarget.style.borderColor = '#b7b7b7'
                  showHoverTooltip('Nicht hilfreich', e.currentTarget)
                }}
                onMouseLeave={(e) => {
                  if (feedback === 'down') return
                  e.currentTarget.style.borderColor = '#e0e0e0'
                  hideHoverTooltip()
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M10 15v4a3 3 0 0 0 3 3l4-9V2H7a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h3Z"
                    stroke="#2C2F2E"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M17 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3"
                    stroke="#2C2F2E"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Rating + copy buttons for chat answers (outside scroll area so tooltips aren't clipped) */}
        {(() => {
          const lastAssistant = [...chatMessages].reverse().find((m) => m.kind === 'assistant') as
            | Extract<ChatMessage, { kind: 'assistant' }>
            | undefined
          if (!lastAssistant) return null
          if (lastAssistant.isStreaming) return null
          if (lastAssistant.error) return null
          if (!(lastAssistant.answer || '').trim()) return null

          return (
            <div
              style={{
                padding: '4px 12px 8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                position: 'relative',
              }}
            >
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-label="Copy"
                  onClick={() => {
                    copyText(lastAssistant.answer)
                    showCopiedToastFor(lastAssistant.id)
                  }}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    border: '1px solid #e0e0e0',
                    background: 'rgba(255,255,255,0.8)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: '0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#b7b7b7'
                    showHoverTooltip('Copy', e.currentTarget)
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e0e0e0'
                    hideHoverTooltip()
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 9h10v12H9V9Z" stroke="#2C2F2E" strokeWidth="2" strokeLinejoin="round" />
                    <path
                      d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"
                      stroke="#2C2F2E"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-label="Hilfreich"
                  onClick={() => setFeedback((prev) => (prev === 'up' ? null : 'up'))}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    border: feedback === 'up' ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                    background: feedback === 'up' ? 'rgba(44,47,46,0.06)' : 'rgba(255,255,255,0.8)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: '0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (feedback === 'up') return
                    e.currentTarget.style.borderColor = '#b7b7b7'
                    showHoverTooltip('Hilfreich', e.currentTarget)
                  }}
                  onMouseLeave={(e) => {
                    if (feedback === 'up') return
                    e.currentTarget.style.borderColor = '#e0e0e0'
                    hideHoverTooltip()
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h10a3 3 0 0 0 3-3v-7a3 3 0 0 0-3-3h-3Z"
                      stroke="#2C2F2E"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M7 22H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h3"
                      stroke="#2C2F2E"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-label="Nicht hilfreich"
                  onClick={() => setFeedback((prev) => (prev === 'down' ? null : 'down'))}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    border: feedback === 'down' ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                    background: feedback === 'down' ? 'rgba(44,47,46,0.06)' : 'rgba(255,255,255,0.8)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: '0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (feedback === 'down') return
                    e.currentTarget.style.borderColor = '#b7b7b7'
                    showHoverTooltip('Nicht hilfreich', e.currentTarget)
                  }}
                  onMouseLeave={(e) => {
                    if (feedback === 'down') return
                    e.currentTarget.style.borderColor = '#e0e0e0'
                    hideHoverTooltip()
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M10 15v4a3 3 0 0 0 3 3l4-9V2H7a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h3Z"
                      stroke="#2C2F2E"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M17 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3"
                      stroke="#2C2F2E"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              {/* Copy toast */}
              {copiedAssistantId === lastAssistant.id && copyToastTick ? (
                <div
                  key={copyToastTick}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: -24,
                    transform: 'translateX(-50%) scale(0.92)',
                    background: '#2C2F2E',
                    color: '#fff',
                    fontSize: 11,
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    fontWeight: 400,
                    padding: '8px 12px',
                    borderRadius: 6,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                    zIndex: 100000,
                    pointerEvents: 'none',
                    whiteSpace: 'nowrap',
                    animation: 'toastFadeIn 2.5s ease forwards',
                  }}
                >
                  Copied
                </div>
              ) : null}
            </div>
          )
        })()}

        {/* Chat footer (borderless, modern) */}
        <div
          data-ai-inline-allow-interaction
          style={{
            padding: '6px 12px',
            background: 'rgba(255,255,255,0.55)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            borderTop: 'none',
            borderBottomLeftRadius: 10,
            borderBottomRightRadius: 10,
            position: 'relative',
          }}
        >
          {chatInputToast && (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: -30,
                transform: 'translateX(-50%)',
                background: '#2C2F2E',
                color: '#fff',
                fontSize: 11,
                padding: '8px 12px',
                borderRadius: 6,
                zIndex: 100000,
                whiteSpace: 'nowrap',
                opacity: 0,
                transformOrigin: 'center',
                animation: 'toastFadeIn 2.5s ease forwards',
              }}
            >
              {chatInputToast}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <textarea
              data-ai-inline-allow-focus
              className="thin-scrollbar ai-scroll-area"
              ref={chatInputRef}
              value={chatInput}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              onChange={(e) => {
                const nextRaw = e.target.value

                if (nextRaw.length > MAX_CHAT_CHARS) {
                  const clamped = nextRaw.slice(0, MAX_CHAT_CHARS)
                  if (clamped !== chatInput) setChatInput(clamped)
                  showChatInputToast('Maximal 3600 Zeichen möglich.')
                  return
                }

                setChatInput(nextRaw)
              }}
              onKeyDown={(e) => {
                // Hard char cap feedback should still fire even if the controlled value can't grow.
                if (
                  e.key.length === 1 &&
                  !e.ctrlKey &&
                  !e.metaKey &&
                  !e.altKey &&
                  chatInput.length >= MAX_CHAT_CHARS
                ) {
                  e.preventDefault()
                  showChatInputToast('Maximal 3600 Zeichen möglich.')
                  return
                }
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (isAnyAiLoading) return
                  submitChat()
                }
              }}
              placeholder="Frag die clean-KI..."
              style={{
                flex: 1,
                height: 29,
                padding: '4px 0',
                border: 'none',
                background: 'transparent',
                fontSize: 14,
                color: '#2C2F2E',
                outline: 'none',
                resize: 'none',
                overflowY: 'auto',
                lineHeight: '18px',
              }}
            />

            {showRating && (
              <div
                data-ai-inline-suggestions
                style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}
              >
                {kind === 'multi' && (
                  <div
                    data-ai-inline-allow-interaction
                    style={{ display: 'flex', alignItems: 'center', gap: 6, marginRight: 2, position: 'relative' }}
                  >
                    <button
                      type="button"
                      aria-pressed={isAgenticMode}
                      onClick={() => setIsAgenticMode((v) => !v)}
                      style={{
                        height: 22,
                        padding: '0 8px',
                        borderRadius: 999,
                        border: isAgenticMode ? '1px solid #2C2F2E' : '1px solid #e0e0e0',
                        background: isAgenticMode ? '#2C2F2E' : 'rgba(255,255,255,0.8)',
                        color: isAgenticMode ? '#fff' : '#2C2F2E',
                        backdropFilter: isAgenticMode ? undefined : 'blur(10px)',
                        WebkitBackdropFilter: isAgenticMode ? undefined : 'blur(10px)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11,
                        fontWeight: 500,
                        transition: '0.15s ease',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={(e) => {
                        if (!isAgenticMode) e.currentTarget.style.borderColor = '#b7b7b7'
                        showHoverTooltip('Agenten-Modus: Unsere stärkste KI. Klare Struktur, hilfreiche Erkenntnisse und fertige Formulierungen für deine Konzepte.', e.currentTarget)
                      }}
                      onMouseLeave={(e) => {
                        if (!isAgenticMode) e.currentTarget.style.borderColor = '#e0e0e0'
                        hideHoverTooltip()
                      }}
                    >
                      Agenten-Modus
                    </button>
                  </div>
                )}
                {/* Suggestions dropdown */}
                <button
                  type="button"
                  onClick={() => setIsSuggestionsOpen((v) => !v)}
                  style={{
                    height: 22,
                    padding: '0 7px',
                    borderRadius: 999,
                    border: '1px solid #e0e0e0',
                    background: 'rgba(255,255,255,0.8)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 11,
                    color: '#2C2F2E',
                    transition: '0.15s ease',
                    whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#b7b7b7'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e0e0e0'
                  }}
                >
                  <span style={{ fontWeight: 500 }}>Vorschläge</span>
                  <span style={{ color: '#666', width: 9, textAlign: 'center' }}>{isSuggestionsOpen ? '▴' : '▾'}</span>
                </button>

                {isSuggestionsOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      bottom: 'calc(100% + 3px)',
                      width: 360,
                      border: '1px solid #e0e0e0',
                      borderRadius: 8,
                      background: '#fff',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                      padding: 8,
                      zIndex: 200,
                      opacity: 0,
                      transform: 'scale(0.96)',
                      transformOrigin: 'right bottom',
                      animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                    }}
                  >
                    {kind === 'multi' ? (
                      improvementSuggestions.length ? (
                        improvementSuggestions.map((sug) => {
                          const disabled = isAnyAiLoading
                          const selected = selectedImprovementId === sug.id
                          const meta = (multiSuggestionMeta as Record<string, { description: string }>)[
                            String(sug.id)
                          ]
                          return (
                            <button
                              key={sug.id}
                              type="button"
                              disabled={disabled}
                              onClick={() => {
                                setIsSuggestionsOpen(false)
                                applyImprovement(sug.id, submitChat)
                                window.requestAnimationFrame(() => {
                                  try {
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    ;(chatInputRef.current as any)?.focus?.({ preventScroll: true })
                                  } catch {
                                    chatInputRef.current?.focus()
                                  }
                                })
                              }}
                              style={{
                                width: '100%',
                                textAlign: 'left',
                                border: 'none',
                                background: selected ? 'rgba(44,47,46,0.06)' : 'transparent',
                                padding: '6px 8px',
                                borderRadius: 6,
                                cursor: disabled ? 'not-allowed' : 'pointer',
                                opacity: disabled ? 0.6 : 1,
                                fontSize: 11,
                                color: '#2C2F2E',
                                transition: 'background 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                if (selected) return
                                if (disabled) return
                                e.currentTarget.style.background = '#f2f2f2'
                              }}
                              onMouseLeave={(e) => {
                                if (selected) return
                                e.currentTarget.style.background = selected ? 'rgba(44,47,46,0.06)' : 'transparent'
                              }}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
                                  <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                                    {String(sug.label || '').trim() === 'Rechtschreibung & Grammatik' ? 'Korrektheit' : sug.label}
                                  </span>
                                </div>
                                <div style={{ fontSize: 10, color: '#666', lineHeight: '14px' }}>
                                  {meta?.description || ''}
                                </div>
                              </div>
                            </button>
                          )
                        })
                      ) : (
                        <div style={{ padding: '6px 8px', fontSize: 11, color: '#666' }}>Keine Vorschläge gefunden</div>
                      )
                    ) : (
                      SUGGESTION_PROMPTS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setIsSuggestionsOpen(false)
                            submitChat(p.text)
                            window.requestAnimationFrame(() => {
                              try {
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                ;(chatInputRef.current as any)?.focus?.({ preventScroll: true })
                              } catch {
                                chatInputRef.current?.focus()
                              }
                            })
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            border: 'none',
                            background: 'transparent',
                            padding: '5px 8px',
                            borderRadius: 6,
                            cursor: 'pointer',
                            fontSize: 11,
                            color: '#2C2F2E',
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = '#f2f2f2'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent'
                          }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
                              <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{p.label}</span>
                            </div>
                            <div style={{ fontSize: 10, color: '#666', lineHeight: '14px' }}>{p.description}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            <div
              style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onMouseEnter={(e) => {
                const target = e.currentTarget as HTMLElement
                showHoverTooltip(isAnyAiLoading ? 'Stopp' : 'Send', target)
              }}
              onMouseLeave={() => {
                hideHoverTooltip()
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (isAnyAiLoading) {
                    abortSingleWord()
                    abortChat()
                    return
                  }
                  submitChat()
                }}
                disabled={!isAnyAiLoading && !chatInput.trim()}
                aria-label={isAnyAiLoading ? 'Stopp' : 'Send'}
                style={{
                  width: 24,
                  height: 24,
                  padding: 0,
                  border: 'none',
                  background: !isAnyAiLoading && !chatInput.trim() ? '#f2f2f2' : '#2C2F2E',
                  color: !isAnyAiLoading && !chatInput.trim() ? '#b7b7b7' : '#fff',
                  cursor: !isAnyAiLoading && !chatInput.trim() ? 'not-allowed' : 'pointer',
                  borderRadius: 999,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isAnyAiLoading && !chatInput.trim()) return
                  e.currentTarget.style.background = '#1a1c1b'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = !isAnyAiLoading && !chatInput.trim() ? '#f2f2f2' : '#2C2F2E'
                }}
              >
                {/* Crossfade send <-> stop inside the same circle */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isAnyAiLoading ? 0 : 1,
                    transform: isAnyAiLoading ? 'scale(0.92)' : 'scale(1)',
                    transition: 'opacity 140ms cubic-bezier(0.4,0.2,0.2,1), transform 140ms cubic-bezier(0.4,0.2,0.2,1)',
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 19V6"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M7 11L12 6L17 11"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isAnyAiLoading ? 1 : 0,
                    transform: isAnyAiLoading
                      ? 'translateX(0.9px) translateY(0.4px) scale(1)'
                      : 'translateX(0.9px) translateY(0.4px) scale(0.92)',
                    transition: 'opacity 140ms cubic-bezier(0.4,0.2,0.2,1), transform 140ms cubic-bezier(0.4,0.2,0.2,1)',
                  }}
                >
                  <LogoAnimated
                    size={14.2}
                    color="currentColor"
                    durationMs={650}
                    disableHover
                    stayCollapsed={loadingLogoStayCollapsed}
                    triggerCollapse={loadingLogoTriggerCollapse}
                  />
                </div>
              </button>

            </div>
          </div>
        </div>

        {hoverTooltipText && typeof document !== 'undefined' && createPortal(
          <div
            ref={hoverTooltipRef}
            style={{
              position: 'fixed',
              left: hoverTooltipPosition?.left ?? -9999,
              top: hoverTooltipPosition?.top ?? -9999,
              visibility: hoverTooltipPosition ? 'visible' : 'hidden',
              maxWidth: 300,
              background: '#2C2F2E',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 6,
              padding: '6px 8px',
              fontSize: 11,
              lineHeight: '14px',
              color: '#fff',
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
              whiteSpace: 'normal',
              zIndex: 100000,
              pointerEvents: 'none',
            }}
          >
            {hoverTooltipText}
          </div>,
          document.body
        )}
      </div>
    </div>,
    portalTarget
  )
}
