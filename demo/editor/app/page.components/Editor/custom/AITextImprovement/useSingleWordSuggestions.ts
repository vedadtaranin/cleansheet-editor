import {requestWritingHelp} from './provider'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type SingleWordResult = {
  definition: string
  synonyms: string[]
}

type MultiWordSuggestion = {
  id: 'fix_grammar' | 'shorten' | 'clarify' | 'formalize' | 'simplify'
  label: string
  prompt?: string
}

function isSingleWord(text: string) {
  const t = (text || '').trim()
  if (!t) return false
  if (t.includes('\n')) return false
  return !/\s/.test(t)
}

function isMultiWord(text: string) {
  const t = (text || '').trim()
  if (!t) return false
  const tokens = t.split(/\s+/).filter(Boolean)
  return tokens.length >= 2
}

function normalizeSynonyms(list: unknown, originalWord: string, opts: { allowSpaces: boolean }): string[] {
  const arr = Array.isArray(list) ? list : []
  const seen = new Set<string>()
  const out: string[] = []

  const shouldCapitalize = !opts.allowSpaces && /^\p{Lu}/u.test((originalWord || '').trim())

  for (const item of arr) {
    const raw = typeof item === 'string' ? item : ''
    let s = raw.trim()
    if (!s) continue
    if (!opts.allowSpaces && /\s/.test(s)) continue
    // For multi-word, allow spaces but avoid newlines.
    if (opts.allowSpaces && s.includes('\n')) continue
    if (s.toLowerCase() === originalWord.toLowerCase()) continue

    // If the selected word is capitalized (German noun), preserve that casing for synonyms.
    // The model sometimes returns lowercased synonyms; UI expects noun casing.
    if (shouldCapitalize && /^\p{Ll}/u.test(s)) {
      s = s.slice(0, 1).toUpperCase() + s.slice(1)
    }

    const key = s.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(s)
    if (out.length >= 7) break
  }

  return out
}

export type UseSingleWordSuggestionsState = {
  isSingleWord: boolean
  isLoading: boolean
  definition: string
  synonyms: string[]
  improvementSuggestions: MultiWordSuggestion[]
  errorMessage: string
  selectedSynonym: string | null
  setSelectedSynonym: (next: string | null | ((prev: string | null) => string | null)) => void
  refresh: () => Promise<void>
  abort: () => void
}

export function useSingleWordSuggestions(
  originalText: string,
  opts?: {
    isOpen?: boolean
    onErrorMessage?: (message: string) => void
    contextBefore?: string
    contextAfter?: string
    kind?: 'single' | 'multi'
  }
): UseSingleWordSuggestionsState {
  const isOpen = opts?.isOpen ?? true
  const onErrorMessage = opts?.onErrorMessage
  const kind = opts?.kind ?? 'single'
  const contextBefore = useMemo(() => (opts?.contextBefore || '').trim(), [opts?.contextBefore])
  const contextAfter = useMemo(() => (opts?.contextAfter || '').trim(), [opts?.contextAfter])

  const isSingle = useMemo(() => isSingleWord(originalText), [originalText])
  const isMulti = useMemo(() => isMultiWord(originalText), [originalText])
  const isSupportedSelection = kind === 'single' ? isSingle : isMulti
  const word = useMemo(() => (originalText || '').trim(), [originalText])

  const [isLoading, setIsLoading] = useState(false)
  const [definition, setDefinition] = useState('')
  const [synonyms, setSynonyms] = useState<string[]>([])
  const [improvementSuggestions, setImprovementSuggestions] = useState<MultiWordSuggestion[]>([])
  const [errorMessage, setErrorMessage] = useState('')
  const [selectedSynonym, setSelectedSynonym] = useState<string | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const isLoadingRef = useRef(false)
  const lastFetchedKeyRef = useRef<string | null>(null)
  const onErrorMessageRef = useRef<typeof onErrorMessage>(onErrorMessage)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    onErrorMessageRef.current = onErrorMessage
  }, [onErrorMessage])

  const fetchKey = useMemo(() => {
    if (!word) return ''
    const before = contextBefore ? `|b:${contextBefore}` : ''
    const after = contextAfter ? `|a:${contextAfter}` : ''
    return `${word}${before}${after}`
  }, [word, contextBefore, contextAfter])

  const refresh = useCallback(async () => {
    if (!isOpen) return
    if (!isSupportedSelection) return
    if (!word) return
    if (isLoadingRef.current) return
    // Prevent re-fetching the same word
    if (lastFetchedKeyRef.current === fetchKey) return

    const aborter = new AbortController()
    abortRef.current?.abort()
    abortRef.current = aborter

    isLoadingRef.current = true
    lastFetchedKeyRef.current = fetchKey
    setIsLoading(true)
    setDefinition('')
    setSynonyms([])
    setImprovementSuggestions([])
    setErrorMessage('')
    setSelectedSynonym(null)

    try {
      const resp = await requestWritingHelp({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: aborter.signal,
        body: JSON.stringify({
          task: kind === 'multi' ? 'multi_word' : 'single_word',
          text: word,
          contextBefore,
          contextAfter,
          uiLocale: typeof navigator !== 'undefined' ? navigator.language : undefined,
        }),
      })

      const raw = await resp.text().catch(() => '')
      let data: any = null
      if (raw) {
        try {
          data = JSON.parse(raw)
        } catch {
          data = { raw }
        }
      }
      if (!resp.ok) {
        const msg = String(data?.message || data?.error || 'Fehler beim Laden.')
        setErrorMessage(msg)
        onErrorMessageRef.current?.(msg)
        return
      }

      if (kind === 'multi') {
        const summary = typeof data?.summary === 'string' ? data.summary.trim() : ''
        const raw = Array.isArray(data?.suggestions) ? data.suggestions : []
        const allowed = new Set(['fix_grammar', 'shorten', 'clarify', 'formalize', 'simplify'])
        const suggestions = raw
          .map((x: any) => {
            const id = typeof x?.id === 'string' ? x.id.trim() : ''
            const label = typeof x?.label === 'string' ? x.label.trim() : ''
            const prompt = typeof x?.prompt === 'string' ? x.prompt.trim() : ''
            if (!id || !allowed.has(id)) return null
            if (!label) return null
            return { id, label, prompt: prompt || undefined } as MultiWordSuggestion
          })
          .filter(Boolean) as MultiWordSuggestion[]

        if (!summary && suggestions.length === 0) {
          const msg = 'Keine Vorschläge erhalten.'
          setErrorMessage(msg)
          onErrorMessageRef.current?.(msg)
          return
        }

        setDefinition(summary)
        setSynonyms([])
        setImprovementSuggestions(suggestions)
      } else {
        const def = typeof data?.definition === 'string' ? data.definition.trim() : ''
        const syns = normalizeSynonyms(data?.synonyms, word, { allowSpaces: false })

        if (!def && syns.length === 0) {
          const msg = 'Keine Alternativen erhalten.'
          setErrorMessage(msg)
          onErrorMessageRef.current?.(msg)
          return
        }

        setDefinition(def)
        setSynonyms(syns)
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') return
      const msg = String(e?.message ?? 'Serverfehler.')
      setErrorMessage(msg)
      onErrorMessageRef.current?.(msg)
    } finally {
      isLoadingRef.current = false
      setIsLoading(false)
    }
  }, [contextAfter, contextBefore, fetchKey, isOpen, isSupportedSelection, kind, word])


  const abort = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    isLoadingRef.current = false
    lastFetchedKeyRef.current = null
    setIsLoading(false)
  }, [])

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (justOpened) lastFetchedKeyRef.current = null
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    if (!isSupportedSelection) return
    refresh()
  }, [fetchKey, isOpen, isSupportedSelection, refresh])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  return {
    isSingleWord: isSingle,
    isLoading,
    definition,
    synonyms,
    improvementSuggestions,
    errorMessage,
    selectedSynonym,
    setSelectedSynonym,
    refresh,
    abort,
  }
}
