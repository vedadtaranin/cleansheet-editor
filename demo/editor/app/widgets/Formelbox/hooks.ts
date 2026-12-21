import { useEffect } from 'react'

export const useAutoResizeTextarea = (
  ref: React.RefObject<HTMLTextAreaElement>,
  value: string
) => {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(36, el.scrollHeight)}px`
  }, [ref, value])
}
