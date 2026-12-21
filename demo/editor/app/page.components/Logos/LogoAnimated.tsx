import { useEffect, useState, useRef } from "react"

interface LogoAnimatedProps {
  size?: number
  color?: string
  durationMs?: number
  onAnimationComplete?: () => void
  onMount?: () => void
  animateOnLoad?: boolean
  stayCollapsed?: boolean
  triggerCollapse?: boolean
  disableHover?: boolean
}

// Helper to create a path with selective corner rounding
function createSquarePath(
  x: number,
  y: number,
  size: number,
  radius: number,
  corners: { tl?: boolean; tr?: boolean; bl?: boolean; br?: boolean }
): string {
  const r = radius
  const { tl, tr, bl, br } = corners

  return [
    `M ${x + (tl ? r : 0)} ${y}`,
    `H ${x + size - (tr ? r : 0)}`,
    tr ? `Q ${x + size} ${y} ${x + size} ${y + r}` : '',
    `V ${y + size - (br ? r : 0)}`,
    br ? `Q ${x + size} ${y + size} ${x + size - r} ${y + size}` : '',
    `H ${x + (bl ? r : 0)}`,
    bl ? `Q ${x} ${y + size} ${x} ${y + size - r}` : '',
    `V ${y + (tl ? r : 0)}`,
    tl ? `Q ${x} ${y} ${x + r} ${y}` : '',
    'Z'
  ].filter(Boolean).join(' ')
}

export default function LogoAnimated({
  size = 120,
  color = "#2C2F2E",
  durationMs = 240,
  onAnimationComplete,
  onMount,
  animateOnLoad = false,
  stayCollapsed = false,
  triggerCollapse = false,
  disableHover = false
}: LogoAnimatedProps) {
  // Simple state: true = collapsed (C shape), false = expanded (with gap)
  const [isCollapsed, setIsCollapsed] = useState(animateOnLoad)
  const prevTriggerRef = useRef(triggerCollapse)
  const prevStayCollapsedRef = useRef(stayCollapsed)

  // Calculate grid dimensions
  const isTiny = size <= 24

  // For tiny sizes (e.g. 14px in inline loaders), snap to whole pixels to avoid subpixel blur.
  const padding = isTiny ? Math.max(1, Math.round(size * 0.1)) : size * 0.1
  const innerSize = size - padding * 2
  const gap = isTiny ? 1 : innerSize * 0.06
  const squareSize = isTiny ? Math.floor((innerSize - gap * 2) / 3) : (innerSize - gap * 2) / 3
  const cornerRadius = squareSize * 0.45 // Radius for outer corners

  // Animation duration
  const duration = durationMs

  // Notify parent that the client-only component has mounted.
  useEffect(() => {
    onMount?.()
  }, [onMount])

  // Handle initial expand on load
  useEffect(() => {
    if (animateOnLoad && !stayCollapsed && isCollapsed) {
      const timer = setTimeout(() => {
        setIsCollapsed(false)
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [animateOnLoad, stayCollapsed])

  // Handle triggerCollapse prop changes (false -> true = collapse)
  useEffect(() => {
    if (triggerCollapse && !prevTriggerRef.current && !isCollapsed) {
      setIsCollapsed(true)
      onAnimationComplete?.()
    }
    prevTriggerRef.current = triggerCollapse
  }, [triggerCollapse])

  // Handle stayCollapsed prop changes (true -> false = expand)
  useEffect(() => {
    if (prevStayCollapsedRef.current && !stayCollapsed && isCollapsed) {
      setIsCollapsed(false)
    }
    prevStayCollapsedRef.current = stayCollapsed
  }, [stayCollapsed])

  const handleMouseEnter = () => {
    if (disableHover) return
    if (!isCollapsed) {
      setIsCollapsed(true)
      onAnimationComplete?.()
    }
  }

  const handleMouseLeave = () => {
    if (disableHover) return
    if (isCollapsed && !stayCollapsed) {
      setIsCollapsed(false)
    }
  }

  const handleClick = () => {
    if (isCollapsed) {
      setIsCollapsed(false)
    }
  }

  // Square positions
  const getSquarePos = (row: number, col: number) => {
    const x = padding + col * (squareSize + gap)
    const y = padding + row * (squareSize + gap)
    return { x, y }
  }

  // When collapsed: close gaps (move toward center) and center square moves right
  const getTransform = (row: number, col: number, isCenter: boolean) => {
    if (!isCollapsed) {
      // Expanded state - original positions with slight rotation on center
      return isCenter ? 'rotate(-4.2deg)' : 'translate(0, 0)'
    }

    if (isCenter) {
      // Center square moves right to fill the gap
      return `translate(${squareSize - 1}px, 0)`
    }

    // Outer squares close the gaps
    // col 0 -> move right, col 1 -> stay, col 2 -> move left
    // row 0 -> move down, row 1 -> stay, row 2 -> move up
    const moveX = (1 - col) * (gap + 1)
    const moveY = (1 - row) * (gap + 1)
    return `translate(${moveX}px, ${moveY}px)`
  }

  const transitionStyle = {
    transition: `transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`,
  }

  // All 8 squares (3x3 grid minus position 1,2 which is the gap in the C)
  const squares = [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 0, col: 2 },
    { row: 1, col: 0 },
    { row: 1, col: 1, isCenter: true },
    // row 1, col 2 is the gap
    { row: 2, col: 0 },
    { row: 2, col: 1 },
    { row: 2, col: 2 },
  ]

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        overflow: 'visible',
        cursor: disableHover ? 'default' : 'pointer',
        display: 'block',
        // Helps keep transforms crisp during the breathe/collapse animation.
        transform: 'translateZ(0)',
        backfaceVisibility: 'hidden',
        WebkitFontSmoothing: 'antialiased',
      }}
      pointerEvents={disableHover ? 'none' : undefined}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <rect width={size} height={size} fill="transparent" />

      {squares.map(({ row, col, isCenter }) => {
        const { x, y } = getSquarePos(row, col)
        const centerX = x + squareSize / 2
        const centerY = y + squareSize / 2

        // Determine which corners to round (only outer corners of the logo)
        const corners = {
          tl: row === 0 && col === 0,
          tr: row === 0 && col === 2,
          bl: row === 2 && col === 0,
          br: row === 2 && col === 2,
        }
        const hasRoundedCorner = corners.tl || corners.tr || corners.bl || corners.br

        if (hasRoundedCorner) {
          return (
            <path
              key={`${row}-${col}`}
              d={createSquarePath(x, y, squareSize, cornerRadius, corners)}
              fill={color}
              style={{
                ...transitionStyle,
                transformOrigin: `${centerX}px ${centerY}px`,
                transform: getTransform(row, col, !!isCenter),
              }}
            />
          )
        }

        return (
          <rect
            key={`${row}-${col}`}
            x={x}
            y={y}
            width={squareSize}
            height={squareSize}
            fill={color}
            style={{
              ...transitionStyle,
              transformOrigin: `${centerX}px ${centerY}px`,
              transform: getTransform(row, col, !!isCenter),
            }}
          />
        )
      })}
    </svg>
  )
}
