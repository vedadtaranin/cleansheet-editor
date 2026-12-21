import { useEffect, useMemo, useRef, useState } from 'react'
import SingleWordInlineBox from './SingleWordInlineBox'

export interface MultiWordInlineBoxProps {
  isOpen: boolean
  text: string
  contextBefore?: string
  contextAfter?: string
  anchor: { top: number; left: number; width: number } | null
  portalTarget?: HTMLElement | null
  onClose: (keepSelection?: boolean) => void
  onReplace?: (text: string) => boolean
  onUiPointerDown?: () => void
}

export default function MultiWordInlineBox({
  isOpen,
  text,
  contextBefore,
  contextAfter,
  anchor,
  portalTarget,
  onClose,
  onReplace,
  onUiPointerDown,
}: MultiWordInlineBoxProps) {
  const selectionText = useMemo(() => (text || '').trim(), [text])

  // Pin the selection text for the lifetime of the open overlay.
  // The editor selection can change (blur/click) while the overlay is open, which would otherwise
  // change `word` and reset the chat state in the shared component.
  const wasOpenRef = useRef(false)
  const [pinnedSelectionText, setPinnedSelectionText] = useState('')

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true
      setPinnedSelectionText(selectionText)
      return
    }

    if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false
      setPinnedSelectionText('')
    }
  }, [isOpen, selectionText])

  const stableText = (pinnedSelectionText || selectionText).trim()

  // Important: use the exact same UI component so it is 1:1 identical.
  // Multi-word behavior can be implemented later behind the same shell.
  return (
    <SingleWordInlineBox
      isOpen={isOpen}
      word={stableText}
      selectionKind="multi"
      contextBefore={contextBefore}
      contextAfter={contextAfter}
      anchor={anchor}
      portalTarget={portalTarget}
      onClose={onClose}
      onReplace={onReplace}
      onUiPointerDown={onUiPointerDown}
    />
  )
}
