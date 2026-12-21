import { memo, useCallback, type CSSProperties, type ReactNode } from 'react'

interface FormatButtonProps {
  isActive: boolean
  onClick: () => void
  onDropdownClose: () => void
  icon: ReactNode
  extraStyles?: CSSProperties
  tooltipLabel?: string
  onTooltipShow?: (target: HTMLElement, text: string) => void
  onTooltipHide?: () => void
}

const FormatButton = memo(function FormatButton({
  isActive,
  onClick,
  onDropdownClose,
  icon,
  extraStyles = {},
  tooltipLabel,
  onTooltipShow,
  onTooltipHide,
}: FormatButtonProps) {
  const handleMouseEnter = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.06)'
    onDropdownClose()
    if (tooltipLabel && onTooltipShow) {
      onTooltipShow(e.currentTarget, tooltipLabel)
    }
  }, [onDropdownClose, onTooltipShow, tooltipLabel])

  const handleMouseLeave = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.background = isActive ? 'rgba(0, 0, 0, 0.06)' : 'transparent'
    onTooltipHide?.()
  }, [isActive, onTooltipHide])

  // Prevent focus from leaving the editor - this stops toolbar from shifting
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  return (
    <button
      aria-label={tooltipLabel}
      aria-pressed={isActive}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      onMouseDown={handleMouseDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        width: 24,
        height: 24,
        border: 'none',
        background: isActive ? 'rgba(0, 0, 0, 0.06)' : 'transparent',
        borderRadius: 6,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.15s ease',
        color: '#2C2F2E',
        ...extraStyles,
      }}
    >
      {icon}
    </button>
  )
})

export default FormatButton
