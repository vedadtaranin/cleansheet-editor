import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import { useDropzone } from 'react-dropzone'
import { PASTEL_COLORS, NUMBER_COLORS } from '../../../lib/palettes'
import FloatingButtons from '../FloatingButtons'

export type CountdownPersistedState = {
  targetDateIso: string | null
  dateInput: string
  dateMode: 'date' | 'duration'
  durationDays: string
  durationHours: string
  durationMinutes: string
  displayStyle: string
  numberColor: string
  bgColor: string
  bgPresetId: string
  bgImage: string | null
  bgPosition: { x: number; y: number }
  bgZoom: number
  title: string
  showTitle: boolean
}

interface CountdownProps {
  onDragStart?: React.DragEventHandler
  onDragMouseDown?: () => void
  onCommentWidget?: () => void
  onDuplicateWidget?: () => void
  onCutWidget?: () => void
  onDeleteWidget?: () => void
  hideTopButtons?: boolean
  commentHoverLock?: boolean
  selected?: boolean
  initialState?: CountdownPersistedState | null
  onStateChange?: (state: CountdownPersistedState) => void
}

// Preset background themes (same as FileManager)
const BG_PRESETS: { id: string; css: string; animation?: string; label: string }[] = [
  { id: 'default', label: 'Default', css: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)' },
  { id: 'sunset', label: 'Sunset', css: 'linear-gradient(to top, rgba(255, 200, 150, 0.25) 0%, rgba(255, 180, 140, 0.15) 30%, rgba(255, 220, 200, 0.08) 60%, transparent 100%), linear-gradient(to top, #fef6f0 0%, #fdfbf9 100%)' },
  { id: 'ocean', label: 'Ocean', css: 'linear-gradient(to top, rgba(150, 200, 220, 0.25) 0%, rgba(170, 210, 230, 0.15) 30%, rgba(190, 220, 240, 0.08) 60%, transparent 100%), linear-gradient(to bottom, #f8fbfd 0%, #eef5f8 100%)' },
  { id: 'forest', label: 'Forest', css: 'linear-gradient(to top, rgba(140, 180, 140, 0.22) 0%, rgba(150, 190, 150, 0.12) 35%, rgba(170, 200, 170, 0.06) 65%, transparent 100%), linear-gradient(to top, #f4f8f4 0%, #fafcfa 100%)' },
  { id: 'midnight', label: 'Midnight', css: 'radial-gradient(circle at 20% 20%, rgba(100, 100, 140, 0.08) 0%, transparent 30%), radial-gradient(circle at 80% 30%, rgba(90, 90, 130, 0.06) 0%, transparent 25%), radial-gradient(circle at 50% 70%, rgba(110, 110, 150, 0.05) 0%, transparent 35%), linear-gradient(135deg, #f0f0f5 0%, #e8e8f0 100%)' },
  { id: 'lava', label: 'Lava', css: '#f5f6fa', animation: 'lava' },
  { id: 'shimmer', label: 'Shimmer', css: 'linear-gradient(105deg, #f7f8fa 0%, #f7f8fa 45%, rgba(255,255,255,0.7) 50%, #f7f8fa 55%, #f7f8fa 100%)', animation: 'shimmerMove 5s ease-in-out infinite' },
  { id: 'breathe', label: 'Orbs', css: '#f7f9fc', animation: 'breathe' },
  { id: 'drift', label: 'Drift', css: 'linear-gradient(45deg, rgba(220, 235, 250, 0.5) 0%, rgba(245, 230, 250, 0.5) 25%, rgba(230, 250, 240, 0.5) 50%, rgba(250, 240, 230, 0.5) 75%, rgba(220, 235, 250, 0.5) 100%)', animation: 'driftMove 6s ease-in-out infinite' },
]

// Floating Orbs Background Component (Orbs) with scroll parallax
const FloatingOrbsBg = () => {
  const [scrollProgress, setScrollProgress] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) {
        return
      }
      const rect = containerRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      // Center the effect: 0 when widget is in middle of viewport
      // Range roughly -1 to 1 as widget moves through viewport
      const centerY = rect.top + rect.height / 2
      const progress = (viewportHeight / 2 - centerY) / viewportHeight
      setScrollProgress(progress)
    }

    // Initial call
    handleScroll()

    // Listen to scroll events with passive flag for performance
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Each orb has scroll-based movement - values in pixels
  // Higher values for more visible parallax
  const orbs = [
    { size: 35, color: 'rgba(160, 200, 240, 0.45)', duration: 25, delay: 0, animation: 'floatOrb1', top: '8%', left: '12%', scrollPath: { x: [0, 55, -55], y: [0, -50, 50] } },
    { size: 28, color: 'rgba(200, 170, 230, 0.4)', duration: 30, delay: -5, animation: 'floatOrb2', top: '22%', left: '78%', scrollPath: { x: [0, -50, 50], y: [0, 35, -35] } },
    { size: 42, color: 'rgba(170, 220, 200, 0.42)', duration: 28, delay: -10, animation: 'floatOrb3', top: '5%', left: '45%', scrollPath: { x: [0, -35, 35], y: [0, 50, -50] } },
    { size: 25, color: 'rgba(230, 190, 210, 0.45)', duration: 32, delay: -3, animation: 'floatOrb4', top: '72%', left: '8%', scrollPath: { x: [0, 45, -45], y: [0, -55, 55] } },
    { size: 38, color: 'rgba(180, 200, 250, 0.4)', duration: 27, delay: -8, animation: 'floatOrb5', top: '15%', left: '62%', scrollPath: { x: [0, -45, 45], y: [0, 45, -45] } },
    { size: 30, color: 'rgba(210, 180, 240, 0.42)', duration: 35, delay: -12, animation: 'floatOrb6', top: '48%', left: '3%', scrollPath: { x: [0, 50, -50], y: [0, -35, 35] } },
    { size: 22, color: 'rgba(190, 230, 210, 0.45)', duration: 29, delay: -2, animation: 'floatOrb7', top: '38%', left: '32%', scrollPath: { x: [0, -30, 30], y: [0, 50, -50] } },
    { size: 45, color: 'rgba(240, 200, 180, 0.38)', duration: 33, delay: -7, animation: 'floatOrb8', top: '65%', left: '88%', scrollPath: { x: [0, -55, 55], y: [0, -45, 45] } },
    { size: 32, color: 'rgba(170, 210, 240, 0.4)', duration: 26, delay: -15, animation: 'floatOrb9', top: '88%', left: '25%', scrollPath: { x: [0, 35, -35], y: [0, -50, 50] } },
    { size: 26, color: 'rgba(220, 190, 220, 0.42)', duration: 31, delay: -4, animation: 'floatOrb10', top: '55%', left: '52%', scrollPath: { x: [0, -45, 45], y: [0, 35, -35] } },
    { size: 40, color: 'rgba(180, 220, 190, 0.38)', duration: 34, delay: -9, animation: 'floatOrb11', top: '32%', left: '92%', scrollPath: { x: [0, 30, -30], y: [0, -45, 45] } },
    { size: 33, color: 'rgba(200, 180, 230, 0.4)', duration: 28, delay: -6, animation: 'floatOrb12', top: '82%', left: '68%', scrollPath: { x: [0, -35, 35], y: [0, 45, -45] } },
    // 4 additional orbs at empty spots
    { size: 29, color: 'rgba(185, 210, 230, 0.42)', duration: 31, delay: -11, animation: 'floatOrb1', top: '26%', left: '18%', scrollPath: { x: [0, 40, -40], y: [0, -45, 45] } },
    { size: 36, color: 'rgba(215, 185, 200, 0.4)', duration: 29, delay: -14, animation: 'floatOrb3', top: '62%', left: '35%', scrollPath: { x: [0, -48, 48], y: [0, 38, -38] } },
    { size: 24, color: 'rgba(175, 215, 225, 0.44)', duration: 33, delay: -1, animation: 'floatOrb5', top: '45%', left: '72%', scrollPath: { x: [0, 42, -42], y: [0, -52, 52] } },
    { size: 31, color: 'rgba(225, 195, 185, 0.4)', duration: 27, delay: -8, animation: 'floatOrb7', top: '92%', left: '58%', scrollPath: { x: [0, -38, 38], y: [0, 48, -48] } },
    // 4 more orbs at remaining empty spots
    { size: 27, color: 'rgba(195, 220, 210, 0.42)', duration: 30, delay: -13, animation: 'floatOrb2', top: '3%', left: '85%', scrollPath: { x: [0, -42, 42], y: [0, 38, -38] } },
    { size: 34, color: 'rgba(210, 195, 225, 0.4)', duration: 28, delay: -6, animation: 'floatOrb4', top: '78%', left: '48%', scrollPath: { x: [0, 45, -45], y: [0, -40, 40] } },
    { size: 23, color: 'rgba(180, 205, 235, 0.44)', duration: 32, delay: -10, animation: 'floatOrb6', top: '35%', left: '58%', scrollPath: { x: [0, -35, 35], y: [0, 48, -48] } },
    { size: 30, color: 'rgba(220, 190, 200, 0.4)', duration: 26, delay: -3, animation: 'floatOrb8', top: '52%', left: '18%', scrollPath: { x: [0, 40, -40], y: [0, -42, 42] } },
  ]

  // Calculate position based on scroll progress - simple linear interpolation
  const getScrollOffset = (path: { x: number[], y: number[] }) => {
    // Use middle values as the base movement, scale by progress
    const x = path.x[1] * scrollProgress
    const y = path.y[1] * scrollProgress
    return { x, y }
  }

  return (
    <div ref={containerRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #f0f4f8 0%, #f7f9fc 50%, #f4f6fa 100%)' }}>
      {orbs.map((orb, i) => {
        const offset = getScrollOffset(orb.scrollPath)
        return (
          // Outer div handles scroll-based movement
          <div
            key={i}
            style={{
              position: 'absolute',
              top: orb.top,
              left: orb.left,
              width: orb.size,
              height: orb.size,
              transform: `translate(${offset.x}px, ${offset.y}px)`,
              transition: 'transform 0.15s ease-out',
            }}
          >
            {/* Inner div handles the floating animation */}
            <div
              style={{
                width: '100%',
                height: '100%',
                background: orb.color,
                borderRadius: '50%',
                filter: 'blur(12px)',
                animation: `${orb.animation} ${orb.duration}s ease-in-out ${orb.delay}s infinite`,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}

// Lava Lamp Background Component
const LavaLampBg = () => (
  <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(135deg, #ddd5e8 0%, #d5dded 50%, #e8d8e0 100%)' }}>
    <div style={{
      position: 'absolute',
      width: '70%',
      height: '70%',
      top: '-10%',
      left: '-5%',
      background: 'rgba(160, 100, 220, 0.7)',
      borderRadius: '60% 40% 50% 50% / 50% 60% 40% 50%',
      filter: 'blur(30px)',
      animation: 'lavaBlob1 15s ease-in-out infinite',
    }} />
    <div style={{
      position: 'absolute',
      width: '65%',
      height: '65%',
      top: '30%',
      right: '-10%',
      background: 'rgba(60, 150, 240, 0.7)',
      borderRadius: '50% 60% 40% 50% / 40% 50% 60% 50%',
      filter: 'blur(30px)',
      animation: 'lavaBlob2 12s ease-in-out infinite',
    }} />
    <div style={{
      position: 'absolute',
      width: '60%',
      height: '60%',
      bottom: '-15%',
      left: '20%',
      background: 'rgba(240, 110, 150, 0.65)',
      borderRadius: '40% 50% 60% 50% / 60% 40% 50% 50%',
      filter: 'blur(30px)',
      animation: 'lavaBlob3 18s ease-in-out infinite',
    }} />
  </div>
)

// === PREVIEW DROPZONE (separate component to isolate useDropzone) ===
interface CountdownPreviewDropzoneProps {
  draftBgImage: string | null
  bgColor: string
  bgPresetId: string
  draftBgPosition: { x: number; y: number }
  draftBgZoom: number
  onImageDrop: (dataUrl: string) => void
  onPositionChange: (pos: { x: number; y: number }) => void
  onZoomChange: (zoom: number) => void
  onImageDelete: () => void
  onClickUpload: () => void
  previewDays: number
  previewHours: number
  previewMinutes: number
  previewSeconds: number
  showTitle: boolean
  title: string
}

// RAF polling state for instant dropzone response
let cdActiveDropzoneEl: HTMLDivElement | null = null
let cdIsOver = false
let cdLastMouseX = 0
let cdLastMouseY = 0
let cdIsDragging = false
let cdRafId: number | null = null
let cdOnImageDropRef: React.MutableRefObject<(dataUrl: string) => void> | null = null

function cdPollDropzone() {
  if (!cdIsDragging || !cdActiveDropzoneEl) {
    cdRafId = null
    return
  }

  const rect = cdActiveDropzoneEl.getBoundingClientRect()
  const inside = cdLastMouseX >= rect.left && cdLastMouseX <= rect.right &&
                 cdLastMouseY >= rect.top && cdLastMouseY <= rect.bottom

  if (inside !== cdIsOver) {
    cdIsOver = inside
    if (inside) {
      cdActiveDropzoneEl.setAttribute('data-dragging', 'true')
    } else {
      cdActiveDropzoneEl.removeAttribute('data-dragging')
    }
  }

  cdRafId = requestAnimationFrame(cdPollDropzone)
}

if (typeof window !== 'undefined') {
  window.addEventListener('dragover', (e) => {
    cdLastMouseX = e.clientX
    cdLastMouseY = e.clientY
    if (cdActiveDropzoneEl) e.preventDefault()
  }, true)

  window.addEventListener('dragenter', () => {
    if (!cdIsDragging && cdActiveDropzoneEl) {
      cdIsDragging = true
      if (!cdRafId) cdRafId = requestAnimationFrame(cdPollDropzone)
    }
  }, true)

  window.addEventListener('drop', (e) => {
    if (cdActiveDropzoneEl && cdIsOver) {
      e.preventDefault()
      e.stopPropagation()
      const file = e.dataTransfer?.files?.[0]
      if (file && file.type.startsWith('image/') && cdOnImageDropRef) {
        const reader = new FileReader()
        reader.onload = (event) => {
          cdOnImageDropRef?.current(event.target?.result as string)
        }
        reader.readAsDataURL(file)
      }
    }
    cdIsDragging = false
    cdIsOver = false
    if (cdActiveDropzoneEl) cdActiveDropzoneEl.removeAttribute('data-dragging')
  }, true)

  window.addEventListener('dragend', () => {
    cdIsDragging = false
    cdIsOver = false
    if (cdActiveDropzoneEl) cdActiveDropzoneEl.removeAttribute('data-dragging')
  }, true)

  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null) {
      cdIsDragging = false
      cdIsOver = false
      if (cdActiveDropzoneEl) cdActiveDropzoneEl.removeAttribute('data-dragging')
    }
  }, true)
}

function CountdownPreviewDropzone({
  draftBgImage,
  bgColor,
  bgPresetId,
  draftBgPosition,
  draftBgZoom,
  onImageDrop,
  onPositionChange,
  onZoomChange,
  onImageDelete,
  onClickUpload,
  previewDays,
  previewHours,
  previewMinutes,
  previewSeconds,
  showTitle,
  title,
}: CountdownPreviewDropzoneProps) {
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const dropzoneRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const onImageDropRef = useRef(onImageDrop)

  // RAF-based smooth dragging refs
  const rafRef = useRef<number | null>(null)
  const currentPosRef = useRef({ x: draftBgPosition.x, y: draftBgPosition.y })
  const lastMouseRef = useRef({ x: 0, y: 0 })
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0, posX: 50, posY: 50 })

  // Keep callback ref up to date
  useEffect(() => {
    onImageDropRef.current = onImageDrop
  }, [onImageDrop])

  // Sync position ref with props when not dragging
  useEffect(() => {
    if (!isDraggingRef.current) {
      currentPosRef.current = { x: draftBgPosition.x, y: draftBgPosition.y }
    }
  }, [draftBgPosition.x, draftBgPosition.y])

  // RAF loop for smooth position updates + window event listeners
  useEffect(() => {
    const updatePosition = () => {
      if (!isDraggingRef.current || !dropzoneRef.current) {
        rafRef.current = null
        return
      }
      const deltaX = (lastMouseRef.current.x - dragStartRef.current.x) * -0.2
      const deltaY = (lastMouseRef.current.y - dragStartRef.current.y) * -0.2
      const newX = Math.max(0, Math.min(100, dragStartRef.current.posX + deltaX))
      const newY = Math.max(0, Math.min(100, dragStartRef.current.posY + deltaY))
      currentPosRef.current = { x: newX, y: newY }
      dropzoneRef.current.style.backgroundPosition = `${newX}% ${newY}%`
      rafRef.current = requestAnimationFrame(updatePosition)
    }

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return
      e.preventDefault()
      lastMouseRef.current = { x: e.clientX, y: e.clientY }
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(updatePosition)
      }
    }

    const handleWindowMouseUp = () => {
      if (!isDraggingRef.current) return
      isDraggingRef.current = false
      setIsDraggingImage(false)
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      onPositionChange(currentPosRef.current)
    }

    window.addEventListener('mousemove', handleWindowMouseMove)
    window.addEventListener('mouseup', handleWindowMouseUp)

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove)
      window.removeEventListener('mouseup', handleWindowMouseUp)
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [onPositionChange])

  // Register as active dropzone for RAF polling
  useEffect(() => {
    const el = dropzoneRef.current
    if (!el) return

    cdActiveDropzoneEl = el
    cdOnImageDropRef = onImageDropRef

    return () => {
      if (cdActiveDropzoneEl === el) {
        cdActiveDropzoneEl = null
        cdOnImageDropRef = null
        cdIsOver = false
      }
    }
  }, [])

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!draftBgImage) return
    e.preventDefault()
    isDraggingRef.current = true
    setIsDraggingImage(true)
    dragStartRef.current = { x: e.clientX, y: e.clientY, posX: draftBgPosition.x, posY: draftBgPosition.y }
    lastMouseRef.current = { x: e.clientX, y: e.clientY }
  }

  const handleMouseUp = () => setIsDraggingImage(false)

  return (
    <div
      ref={dropzoneRef}
      className="countdown-dropzone"
      onClick={!draftBgImage ? () => fileInputRef.current?.click() : undefined}
      onMouseDown={draftBgImage ? handleMouseDown : undefined}
      onMouseUp={draftBgImage ? handleMouseUp : undefined}
      onMouseLeave={draftBgImage ? handleMouseUp : undefined}
      style={{
        padding: "27px 20px 15px 20px",
        minHeight: 120,
        background: draftBgImage
          ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${draftBgImage})`
          : (bgPresetId === 'lava' || bgPresetId === 'breathe') ? 'transparent' : bgColor,
        backgroundSize: draftBgImage ? `${draftBgZoom}%` : bgPresetId === 'shimmer' ? '300% 100%' : bgPresetId === 'drift' ? '400% 400%' : "cover",
        backgroundPosition: draftBgImage ? `${draftBgPosition.x}% ${draftBgPosition.y}%` : undefined,
        backgroundRepeat: draftBgImage ? "repeat" : "no-repeat",
        animation: !draftBgImage && bgPresetId !== 'lava' && bgPresetId !== 'breathe' ? BG_PRESETS.find(p => p.id === bgPresetId)?.animation : undefined,
        borderRadius: 8,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        cursor: draftBgImage ? (isDraggingImage ? "grabbing" : "grab") : "pointer",
        userSelect: "none",
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file && file.type.startsWith('image/')) {
            const reader = new FileReader()
            reader.onload = (event) => {
              onImageDrop(event.target?.result as string)
            }
            reader.readAsDataURL(file)
          }
          e.target.value = ''
        }}
      />
      {/* Lava lamp background for preview */}
      {!draftBgImage && bgPresetId === 'lava' && <LavaLampBg />}
      {!draftBgImage && bgPresetId === 'breathe' && <FloatingOrbsBg />}
      {!draftBgImage && (
        <div style={{ position: "absolute", bottom: 6, left: 9, display: "flex", alignItems: "center", gap: 6, pointerEvents: "none", zIndex: 1 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" stroke="rgba(0,0,0,0.5)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span style={{ fontSize: 10, fontWeight: 500, color: "rgba(0,0,0,0.5)" }}>Upload or drop an image</span>
        </div>
      )}
      {draftBgImage && (
        <>
          <div style={{ position: "absolute", top: 8, right: 8, display: "flex", gap: 4, zIndex: 10 }}>
            <button
              onMouseDown={(e) => { e.stopPropagation(); onZoomChange(Math.max(50, draftBgZoom - 10)) }}
              style={{ width: 20, height: 20, border: "1px solid #2C2F2E", background: "#fff", borderRadius: 5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff' }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/><path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/><path d="M8 11h6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            <button
              onMouseDown={(e) => { e.stopPropagation(); onZoomChange(Math.min(200, draftBgZoom + 10)) }}
              style={{ width: 20, height: 20, border: "1px solid #2C2F2E", background: "#fff", borderRadius: 5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff' }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/><path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/><path d="M8 11h6M11 8v6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onImageDelete() }}
              style={{ width: 20, height: 20, border: "1px solid #2C2F2E", background: "#fff", borderRadius: 5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#ffebeb'; const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null; if (svg) svg.setAttribute('stroke', '#ef4444') }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null; if (svg) svg.setAttribute('stroke', '#2C2F2E') }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
          {/* Drag hint */}
          <div style={{
            position: 'absolute',
            bottom: 6,
            left: 9,
            fontSize: 9,
            color: 'rgba(0,0,0,0.5)',
            pointerEvents: 'none',
          }}>
            Drag to reposition
          </div>
        </>
      )}
      {/* Preview countdown numbers */}
      {showTitle && title && (
        <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.7)', marginBottom: 4, fontFamily: 'Satoshi, Inter Variable, system-ui', fontWeight: 500, zIndex: 1 }}>
          {title}
        </div>
      )}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', zIndex: 1 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 600, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>{String(previewDays).padStart(2, '0')}</div>
          <div style={{ fontSize: 9, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>Days</div>
        </div>
        <span style={{ fontSize: 20, color: '#2C2F2E', marginTop: -12 }}>:</span>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 600, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>{String(previewHours).padStart(2, '0')}</div>
          <div style={{ fontSize: 9, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>Hrs</div>
        </div>
        <span style={{ fontSize: 20, color: '#2C2F2E', marginTop: -12 }}>:</span>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 600, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>{String(previewMinutes).padStart(2, '0')}</div>
          <div style={{ fontSize: 9, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>Min</div>
        </div>
        <span style={{ fontSize: 20, color: '#2C2F2E', marginTop: -12 }}>:</span>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 600, color: '#2C2F2E', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>{String(previewSeconds).padStart(2, '0')}</div>
          <div style={{ fontSize: 9, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>Sec</div>
        </div>
      </div>
    </div>
  )
}

// Time dropdown component - defined outside to prevent re-creation on every render
const TimeDropdown = ({
  value,
  options,
  isOpen,
  onToggle,
  onSelect,
  placeholder = '--'
}: {
  value: string
  options: string[]
  isOpen: boolean
  onToggle: () => void
  onSelect: (val: string) => void
  placeholder?: string
}) => {
  const [isAtBottom, setIsAtBottom] = React.useState(false)
  const scrollRef = React.useRef<HTMLDivElement>(null)

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current
      setIsAtBottom(scrollTop + clientHeight >= scrollHeight - 5)
    }
  }

  React.useEffect(() => {
    if (isOpen && scrollRef.current) {
      // Check initial scroll state
      handleScroll()
    }
  }, [isOpen])

  return (
    <div style={{ position: 'relative', flex: 1 }} data-time-picker data-time-dropdown>
      <button
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); onToggle() }}
        style={{
          width: '100%',
          height: 32,
          fontSize: 12,
          fontFamily: 'Satoshi, Inter Variable, system-ui',
          fontWeight: 400,
          border: `1px solid ${isOpen ? '#2C2F2E' : '#e0e0e0'}`,
          borderRadius: 6,
          background: '#fff',
          cursor: 'pointer',
          outline: 'none',
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: value ? '#2C2F2E' : '#888',
          transition: 'border-color 0.15s ease'
        }}
        onMouseEnter={e => { if (!isOpen) e.currentTarget.style.borderColor = '#b7b7b7' }}
        onMouseLeave={e => { if (!isOpen) e.currentTarget.style.borderColor = isOpen ? '#2C2F2E' : '#e0e0e0' }}
      >
        <span>{value || placeholder}</span>
        <svg width="8" height="8" viewBox="0 0 12 12" fill="none" style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.15s ease' }}>
          <path d="M2.5 4.5L6 8L9.5 4.5" stroke="#888" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {isOpen && (
        <div
          data-time-picker
          data-time-dropdown
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            background: '#fff',
            border: '1px solid #e0e0e0',
            borderRadius: 6,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            zIndex: 100,
            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            opacity: 0,
            transform: 'scale(0.96)',
          }}
          onMouseDown={e => e.stopPropagation()}
          onClick={e => e.stopPropagation()}
        >
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            style={{
              maxHeight: 180,
              overflowY: 'auto',
            }}
          >
            {options.map(opt => (
              <div
                key={opt}
                onClick={() => { onSelect(opt) }}
                style={{
                  padding: '2px 10px',
                  fontSize: 12,
                  fontFamily: 'Satoshi, Inter Variable, system-ui',
                  cursor: 'pointer',
                  background: value === opt ? '#f5f5f5' : 'transparent',
                  color: '#2C2F2E',
                  transition: 'background 0.1s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#f5f5f5'}
                onMouseLeave={e => e.currentTarget.style.background = value === opt ? '#f5f5f5' : 'transparent'}
              >
                {opt}
              </div>
            ))}
            {/* Scroll fade indicator - sticky at bottom of scroll container */}
            <div
              style={{
                position: 'sticky',
                bottom: 0,
                left: 0,
                right: 0,
                height: 24,
                marginTop: -24,
                background: 'linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,1) 100%)',
                pointerEvents: 'none',
                borderRadius: '0 0 6px 6px',
                opacity: isAtBottom ? 0 : 1,
                transition: 'opacity 0.15s ease',
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// Hour and minute options - defined outside to prevent recreation
const HOUR_OPTIONS = Array.from({length: 24}, (_, i) => String(i).padStart(2, '0'))
const MINUTE_OPTIONS = Array.from({length: 12}, (_, i) => String(i * 5).padStart(2, '0'))

export default function Countdown({ onDragStart, onDragMouseDown, onCommentWidget, onDuplicateWidget, onCutWidget, onDeleteWidget, hideTopButtons = false, commentHoverLock = false, selected = false, initialState = null, onStateChange }: CountdownProps = {}) {
  const initialBgPosition = initialState?.bgPosition ?? { x: 50, y: 50 }
  const initialTargetDate = initialState?.targetDateIso ? new Date(initialState.targetDateIso) : null
  const safeInitialTargetDate = initialTargetDate && !Number.isNaN(initialTargetDate.getTime()) ? initialTargetDate : null

  const [days, setDays] = useState(0)
  const [hours, setHours] = useState(0)
  const [minutes, setMinutes] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [targetDate, setTargetDate] = useState<Date | null>(safeInitialTargetDate)
  const [isEditing, setIsEditing] = useState(false)
  const [dateInput, setDateInput] = useState(initialState?.dateInput ?? "")
  const [displayStyle, setDisplayStyle] = useState(initialState?.displayStyle ?? "normal")
  const [numberColor, setNumberColor] = useState(initialState?.numberColor ?? "#2C2F2E")
  const [bgColor, setBgColor] = useState(initialState?.bgColor ?? BG_PRESETS[0].css)
  const [bgPresetId, setBgPresetId] = useState<string>(initialState?.bgPresetId ?? 'default')
  const [bgImage, setBgImage] = useState<string | null>(initialState?.bgImage ?? null)
  const [bgPosition, setBgPosition] = useState(initialBgPosition)
  const [bgZoom, setBgZoom] = useState(initialState?.bgZoom ?? 100)
  // Draft states for background (only shown in edit modal until confirmed)
  const [draftBgImage, setDraftBgImage] = useState<string | null>(initialState?.bgImage ?? null)
  const [draftBgPosition, setDraftBgPosition] = useState(initialBgPosition)
  const [draftBgZoom, setDraftBgZoom] = useState(initialState?.bgZoom ?? 100)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showStylePicker, setShowStylePicker] = useState(false)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [showTimePicker, setShowTimePicker] = useState(false)
  const [openTimeDropdown, setOpenTimeDropdown] = useState<'hour' | 'minute' | null>(null)
  const [tempDate, setTempDate] = useState("")
  const [tempTime, setTempTime] = useState("")
  const [tempHour, setTempHour] = useState("")
  const [tempMinute, setTempMinute] = useState("")
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear())
  const [pickerMonth, setPickerMonth] = useState(new Date().getMonth())
  const [validationToast, setValidationToast] = useState<{ message: string } | null>(null)
  const [timeConfirmTooltip, setTimeConfirmTooltip] = useState<{ show: boolean; x: number; y: number }>({ show: false, x: 0, y: 0 })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [dateMode, setDateMode] = useState<"date" | "duration">(initialState?.dateMode ?? "date")
  const [durationDays, setDurationDays] = useState(initialState?.durationDays ?? "")
  const [durationHours, setDurationHours] = useState(initialState?.durationHours ?? "")
  const [durationMinutes, setDurationMinutes] = useState(initialState?.durationMinutes ?? "")
  const [isCompleted, setIsCompleted] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const [isButtonHovered, setIsButtonHovered] = useState(false)
  // Selection border is always mounted – controlled purely via opacity (no mount/unmount timer)
  const [pastDateTooltip, setPastDateTooltip] = useState<{day: number, x: number, y: number} | null>(null)
  const [confirmButtonTooltip, setConfirmButtonTooltip] = useState<{ show: boolean; x: number; y: number }>({ show: false, x: 0, y: 0 })
  const [closeButtonTooltip, setCloseButtonTooltip] = useState<{ show: boolean; x: number; y: number }>({ show: false, x: 0, y: 0 })
  const [editOpenSuppressUntil, setEditOpenSuppressUntil] = useState(0)
  const [title, setTitle] = useState(initialState?.title ?? "")
  const [showTitle, setShowTitle] = useState(initialState?.showTitle ?? false)
  const [previewDays, setPreviewDays] = useState(11)
  const [previewHours, setPreviewHours] = useState(11)
  const [previewMinutes, setPreviewMinutes] = useState(11)
  const [previewSeconds, setPreviewSeconds] = useState(11)
  const [countdownRowScale, setCountdownRowScale] = useState(1)

  const [durationDaysFocused, setDurationDaysFocused] = useState(false)
  const [durationHoursFocused, setDurationHoursFocused] = useState(false)
  const [durationMinutesFocused, setDurationMinutesFocused] = useState(false)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  // (selectionBorderFadeTimerRef, selectionVisualEnabled, prevSelectedRef removed – selection border is always-mounted opacity div)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const widgetRef = useRef<HTMLDivElement>(null)
  const innerBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isEditing) {
      setCountdownRowScale(1)
      return
    }

    const BASE_ROW_WIDTH = 630
    const BASE_ROW_HEIGHT = 96
    const MIN_SCALE = 0.62

    const updateScale = () => {
      const hostWidth = widgetRef.current?.clientWidth ?? BASE_ROW_WIDTH
      const hostHeight = innerBoxRef.current?.clientHeight ?? 135
      const reservedVertical = title ? 56 : 28
      const availableHeight = Math.max(40, hostHeight - reservedVertical)

      const fitByWidth = hostWidth / BASE_ROW_WIDTH
      const fitByHeight = availableHeight / BASE_ROW_HEIGHT
      const nextScale = Math.min(1, Math.max(MIN_SCALE, Math.min(fitByWidth, fitByHeight)))
      setCountdownRowScale((prev) => (Math.abs(prev - nextScale) < 0.01 ? prev : nextScale))
    }

    updateScale()

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => updateScale())
      : null

    if (resizeObserver && widgetRef.current) {
      resizeObserver.observe(widgetRef.current)
    }

    window.addEventListener('resize', updateScale)

    return () => {
      window.removeEventListener('resize', updateScale)
      resizeObserver?.disconnect()
    }
  }, [isEditing, title])

  useEffect(() => {
    if (!onStateChange) return

    onStateChange({
      targetDateIso: targetDate ? targetDate.toISOString() : null,
      dateInput,
      dateMode,
      durationDays,
      durationHours,
      durationMinutes,
      displayStyle,
      numberColor,
      bgColor,
      bgPresetId,
      bgImage,
      bgPosition,
      bgZoom,
      title,
      showTitle,
    })
  }, [
    onStateChange,
    targetDate,
    dateInput,
    dateMode,
    durationDays,
    durationHours,
    durationMinutes,
    displayStyle,
    numberColor,
    bgColor,
    bgPresetId,
    bgImage,
    bgPosition,
    bgZoom,
    title,
    showTitle,
  ])

  useEffect(() => {
    if (!isEditing || typeof document === 'undefined') return

    const previousBodyOverflow = document.body.style.overflow
    const previousHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousBodyOverflow
      document.documentElement.style.overflow = previousHtmlOverflow
    }
  }, [isEditing])

  useEffect(() => {
    if (!isEditing || typeof document === 'undefined') return

    const root = document.documentElement
    const previousDragHoverLock = root.dataset.csDragHoverLock
    const previousDragHoverUnlockAt = root.dataset.csDragHoverUnlockAt
    const previousWidgetHoverLock = root.dataset.csWidgetHoverLock
    const previousWidgetHoverOwner = root.dataset.csWidgetHoverOwner

    root.dataset.csDragHoverLock = 'true'
    root.dataset.csDragHoverUnlockAt = String(Date.now() + 60_000)
    root.dataset.csWidgetHoverLock = 'true'
    root.dataset.csWidgetHoverOwner = 'countdown-edit-modal'
    window.dispatchEvent(new CustomEvent('cs-drag-hover-lock-change'))
    window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
      detail: { locked: true, owner: 'countdown-edit-modal' },
    }))

    return () => {
      if (previousDragHoverLock == null) delete root.dataset.csDragHoverLock
      else root.dataset.csDragHoverLock = previousDragHoverLock

      if (previousDragHoverUnlockAt == null) delete root.dataset.csDragHoverUnlockAt
      else root.dataset.csDragHoverUnlockAt = previousDragHoverUnlockAt

      if (previousWidgetHoverLock == null) delete root.dataset.csWidgetHoverLock
      else root.dataset.csWidgetHoverLock = previousWidgetHoverLock

      if (previousWidgetHoverOwner == null) delete root.dataset.csWidgetHoverOwner
      else root.dataset.csWidgetHoverOwner = previousWidgetHoverOwner

      window.dispatchEvent(new CustomEvent('cs-drag-hover-lock-change'))
      window.dispatchEvent(new CustomEvent('cs-widget-hover-lock-change', {
        detail: { locked: root.dataset.csWidgetHoverLock === 'true', owner: root.dataset.csWidgetHoverOwner ?? null },
      }))
    }
  }, [isEditing])

  useEffect(() => {
    if (!isEditing || typeof window === 'undefined') return

    const handleEscClose = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setIsEditing(false)
      setIsHovering(false)
      setCloseButtonTooltip({ show: false, x: 0, y: 0 })
      setConfirmButtonTooltip({ show: false, x: 0, y: 0 })
    }

    window.addEventListener('keydown', handleEscClose, true)
    return () => {
      window.removeEventListener('keydown', handleEscClose, true)
    }
  }, [isEditing])

  useEffect(() => {
    const readDragHoverLock = () => {
      const lockFlag = document.documentElement.dataset.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement.dataset.csDragHoverUnlockAt ?? '0')
      return lockFlag || (Number.isFinite(unlockAt) && unlockAt > Date.now())
    }

    const syncLockState = () => {
      setIsGlobalDragHoverLocked(readDragHoverLock())
    }

    syncLockState()
    window.addEventListener('dragstart', syncLockState, true)
    window.addEventListener('dragend', syncLockState, true)
    window.addEventListener('drop', syncLockState, true)
    window.addEventListener('cs-drag-hover-lock-change', syncLockState)

    return () => {
      window.removeEventListener('dragstart', syncLockState, true)
      window.removeEventListener('dragend', syncLockState, true)
      window.removeEventListener('drop', syncLockState, true)
      window.removeEventListener('cs-drag-hover-lock-change', syncLockState)
    }
  }, [])

  // Extend hover zone to left margin (so user can reach drag handle)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      ;(window as unknown as { _lastMouseX?: number })._lastMouseX = e.clientX
      ;(window as unknown as { _lastMouseY?: number })._lastMouseY = e.clientY

      const target = e.target as HTMLElement | null
      const isOverAnyDropdown =
        !!target?.closest?.('[data-paragraph-dropdown], [data-copybox-dropdown], [data-toc-dropdown], [data-formelbox-dropdown], [data-language-dropdown], [data-sort-dropdown], [data-breadcrumb-dropdown]') ||
        !!document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover')
      if (isOverAnyDropdown) {
        setIsHovering(false)
        return
      }

      const suppressed = (window as any).__csSuppressWidgetHoverUntil > Date.now()
      if (suppressed) {
        setIsHovering(false)
        return
      }
      if (isGlobalDragHoverLocked) {
        setIsHovering(false)
        return
      }
      if (commentHoverLock) {
        setIsHovering(true)
        return
      }
      const wrapper = widgetRef.current?.closest('.countdown-wrapper') as HTMLElement
      if (!wrapper) return

      const rect = wrapper.getBoundingClientRect()
      const mouseX = e.clientX
      const mouseY = e.clientY

      const isInMarginZone = mouseX >= 0 && mouseX < rect.left &&
                             mouseY >= rect.top && mouseY <= rect.bottom
      const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right &&
                             mouseY >= rect.top && mouseY <= rect.bottom

      const shouldHover = isInMarginZone || isInsideWidget
      setIsHovering(shouldHover)
    }

    document.addEventListener('mousemove', handleMouseMove)
    return () => document.removeEventListener('mousemove', handleMouseMove)
  }, [commentHoverLock, isGlobalDragHoverLocked])

  useEffect(() => {
    const handlePostDragHoverSync = (event: Event) => {
      if (isGlobalDragHoverLocked) {
        setIsHovering(false)
        return
      }
      if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) {
        setIsHovering(false)
        return
      }
      if (commentHoverLock) {
        setIsHovering(true)
        return
      }

      const wrapper = widgetRef.current?.closest('.countdown-wrapper') as HTMLElement | null
      if (!wrapper) {
        setIsHovering(false)
        return
      }

      const detail = (event as CustomEvent<{ x?: number; y?: number }>).detail
      const mouseX = typeof detail?.x === 'number'
        ? detail.x
        : (window as unknown as { _lastMouseX?: number })._lastMouseX
      const mouseY = typeof detail?.y === 'number'
        ? detail.y
        : (window as unknown as { _lastMouseY?: number })._lastMouseY

      if (typeof mouseX !== 'number' || typeof mouseY !== 'number') {
        setIsHovering(false)
        return
      }

      const rect = wrapper.getBoundingClientRect()
      const isInMarginZone = mouseX >= 0 && mouseX < rect.left && mouseY >= rect.top && mouseY <= rect.bottom
      const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right && mouseY >= rect.top && mouseY <= rect.bottom
      const shouldHover = isInMarginZone || isInsideWidget
      setIsHovering(shouldHover)
    }

    window.addEventListener('cs-post-drag-hover-sync', handlePostDragHoverSync)
    return () => {
      window.removeEventListener('cs-post-drag-hover-sync', handlePostDragHoverSync)
    }
  }, [commentHoverLock, isGlobalDragHoverLocked])

  useEffect(() => {
    if (isGlobalDragHoverLocked) {
      setIsHovering(false)
      return
    }
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
    if (commentHoverLock) {
      setIsHovering(true)
      return
    }

    const wrapper = widgetRef.current?.closest('.countdown-wrapper') as HTMLElement | null
    if (!wrapper) {
      setIsHovering(false)
      return
    }

    const mouseX = (window as unknown as { _lastMouseX?: number })._lastMouseX
    const mouseY = (window as unknown as { _lastMouseY?: number })._lastMouseY
    if (typeof mouseX !== 'number' || typeof mouseY !== 'number') {
      setIsHovering(false)
      return
    }

    const hoveredEl = document.elementFromPoint(mouseX, mouseY) as HTMLElement | null
    const isOverAnyDropdown =
      !!hoveredEl?.closest?.('[data-paragraph-dropdown], [data-copybox-dropdown], [data-toc-dropdown], [data-formelbox-dropdown], [data-language-dropdown], [data-sort-dropdown], [data-breadcrumb-dropdown]') ||
      !!document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover')
    if (isOverAnyDropdown) {
      setIsHovering(false)
      return
    }

    const rect = wrapper.getBoundingClientRect()
    const isInMarginZone = mouseX >= 0 && mouseX < rect.left && mouseY >= rect.top && mouseY <= rect.bottom
    const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right && mouseY >= rect.top && mouseY <= rect.bottom
    setIsHovering(isInMarginZone || isInsideWidget)
  }, [commentHoverLock, isGlobalDragHoverLocked])

  useEffect(() => {
    const handleWidgetDesignApplied = (event: Event) => {
      const detail = (event as CustomEvent<{ widget?: string; x?: number; y?: number }>).detail
      if (detail?.widget !== 'countdown') return

      if (isGlobalDragHoverLocked) {
        setIsHovering(false)
        return
      }
      if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) {
        setIsHovering(false)
        return
      }

      if (commentHoverLock) {
        setIsHovering(true)
        return
      }

      const wrapper = widgetRef.current?.closest('.countdown-wrapper') as HTMLElement | null
      if (!wrapper) {
        setIsHovering(false)
        return
      }

      const mouseX = typeof detail?.x === 'number'
        ? detail.x
        : (window as unknown as { _lastMouseX?: number })._lastMouseX
      const mouseY = typeof detail?.y === 'number'
        ? detail.y
        : (window as unknown as { _lastMouseY?: number })._lastMouseY

      if (typeof mouseX !== 'number' || typeof mouseY !== 'number') {
        setIsHovering(false)
        return
      }

      const syncHover = () => {
        const rect = wrapper.getBoundingClientRect()
        const isInMarginZone = mouseX >= 0 && mouseX < rect.left && mouseY >= rect.top && mouseY <= rect.bottom
        const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right && mouseY >= rect.top && mouseY <= rect.bottom
        setIsHovering(isInMarginZone || isInsideWidget)
      }

      syncHover()
      requestAnimationFrame(syncHover)
    }

    window.addEventListener('cs-widget-design-applied', handleWidgetDesignApplied)
    return () => {
      window.removeEventListener('cs-widget-design-applied', handleWidgetDesignApplied)
    }
  }, [commentHoverLock, isGlobalDragHoverLocked])

  // Helper function to show validation toast
  const showValidationToast = (message: string) => {
    setValidationToast({ message })
    setTimeout(() => setValidationToast(null), 2500)
  }

  const handleEditViewFieldClick = (target: HTMLElement) => {
    if (target.closest('[data-date-picker]') || target.closest('[data-time-picker]') || target.closest('[data-time-dropdown]')) {
      return
    }

    if (showDatePicker) {
      setShowDatePicker(false)
    }

    if (showTimePicker || openTimeDropdown) {
      setShowTimePicker(false)
      setOpenTimeDropdown(null)
    }
  }

  useEffect(() => {
    if (!targetDate) return

    const updateRemaining = () => {
      const now = new Date().getTime()
      const distance = targetDate.getTime() - now

      if (distance < 0) {
        setDays(0)
        setHours(0)
        setMinutes(0)
        setSeconds(0)
        setIsCompleted(true)
        return false
      }

      const newDays = Math.floor(distance / (1000 * 60 * 60 * 24))
      const newHours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const newMinutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60))
      const newSeconds = Math.floor((distance % (1000 * 60)) / 1000)

      setDays(newDays)
      setHours(newHours)
      setMinutes(newMinutes)
      setSeconds(newSeconds)
      return true
    }

    updateRemaining()
    const interval = setInterval(() => {
      const shouldContinue = updateRemaining()
      if (!shouldContinue) {
        clearInterval(interval)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [targetDate])

  // Click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement

      if (showColorPicker && !target.closest('[data-color-picker]')) {
        setShowColorPicker(false)
      }

      if (showStylePicker && !target.closest('[data-style-picker]')) {
        setShowStylePicker(false)
      }

      if (showDatePicker && !target.closest('[data-date-picker]')) {
        setShowDatePicker(false)
      }
    }

    const handleTimePickerClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      // Don't close if clicking inside the time picker or any time dropdown
      if (showTimePicker && !target.closest('[data-time-picker]') && !target.closest('[data-time-dropdown]')) {
        setShowTimePicker(false)
        setOpenTimeDropdown(null)
      }
    }

    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // If a time dropdown is open, close it first
        if (openTimeDropdown) {
          setOpenTimeDropdown(null)
          return
        }
        // If any picker is open, close it first
        if (showColorPicker || showStylePicker || showDatePicker || showTimePicker) {
          setShowColorPicker(false)
          setShowStylePicker(false)
          setShowDatePicker(false)
          setShowTimePicker(false)
          return
        }
        // Otherwise, close the edit mode
        if (isEditing) {
          setIsEditing(false)
          setIsHovering(false)
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('mousedown', handleTimePickerClickOutside)
    document.addEventListener('keydown', handleEscapeKey)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('mousedown', handleTimePickerClickOutside)
      document.removeEventListener('keydown', handleEscapeKey)
    }
  }, [showColorPicker, showStylePicker, showDatePicker, showTimePicker, openTimeDropdown, isEditing])

  // Preview countdown timer
  useEffect(() => {
    const interval = setInterval(() => {
      setPreviewSeconds(prev => {
        if (prev > 0) return prev - 1
        setPreviewMinutes(prevMin => {
          if (prevMin > 0) return prevMin - 1
          setPreviewHours(prevHr => {
            if (prevHr > 0) return prevHr - 1
            setPreviewDays(prevDay => {
              if (prevDay > 0) return prevDay - 1
              return 0
            })
            return 23
          })
          return 59
        })
        return 59
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  const handleSetDate = () => {
    let targetTime: number

    if (dateMode === "duration") {
      // Calculate target date from duration
      const days = parseInt(durationDays) || 0
      const hours = parseInt(durationHours) || 0
      const mins = parseInt(durationMinutes) || 0

      if (days === 0 && hours === 0 && mins === 0) {
        showValidationToast("Enter a duration.")
        return
      }

      const durationMs = (days * 24 * 60 * 60 * 1000) + (hours * 60 * 60 * 1000) + (mins * 60 * 1000)
      targetTime = new Date().getTime() + durationMs
    } else {
      // Build datetime string from tempDate and tempTime
      let dateTimeString = ""

      if (tempDate) {
        const timeToUse = tempTime || new Date().toTimeString().slice(0, 5)
        dateTimeString = `${tempDate}T${timeToUse}:59`
      } else if (dateInput) {
        dateTimeString = dateInput
      }

      if (!dateTimeString) {
        showValidationToast("Choose a future date.")
        return
      }

      const date = new Date(dateTimeString)
      if (isNaN(date.getTime())) {
        showValidationToast("Invalid date.")
        return
      }

      const currentTime = new Date().getTime()
      if (date.getTime() <= currentTime) {
        showValidationToast("Choose a future date.")
        return
      }

      targetTime = date.getTime()
    }

    // Calculate initial values immediately
    const now = new Date().getTime()
    const distance = targetTime - now
    const initialDays = Math.floor(distance / (1000 * 60 * 60 * 24))
    const initialHours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
    const initialMinutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60))
    const initialSeconds = Math.floor((distance % (1000 * 60)) / 1000)

    setDays(initialDays)
    setHours(initialHours)
    setMinutes(initialMinutes)
    setSeconds(initialSeconds)
    setTargetDate(new Date(targetTime))
    setIsCompleted(false)
    // Apply draft background to actual background on confirm
    if (draftBgImage) {
      setBgImage(draftBgImage)
      setBgPosition(draftBgPosition)
      setBgZoom(draftBgZoom)
      setBgColor("#ffffff")
      setBgPresetId('')
    } else if (draftBgImage === null && bgImage !== null) {
      // If draft image was cleared (X clicked), restore default background
      setBgImage(null)
      setBgPosition({ x: 50, y: 50 })
      setBgZoom(100)
      setBgColor(BG_PRESETS[0].css)
      setBgPresetId('default')
    }
    setIsEditing(false)
    setIsHovering(false)
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    processImageFile(file)
    // Reset input so same file can be uploaded again
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = (event) => {
      setDraftBgImage(event.target?.result as string)
      // Start with image horizontally centered but aligned to the top
      setDraftBgPosition({ x: 50, y: 0 })
      setDraftBgZoom(140) // Set to 140% for better initial view
    }
    reader.readAsDataURL(file)
  }

  // Stable callbacks for CountdownPreviewDropzone (prevent re-registration of dropzone listeners)
  const handleDropzoneImageDrop = useCallback((dataUrl: string) => {
    setDraftBgImage(dataUrl)
    setDraftBgPosition({ x: 50, y: 0 })
    setDraftBgZoom(140)
  }, [])

  const handleDropzoneImageDelete = useCallback(() => {
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
  }, [])

  const handleDropzoneClickUpload = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleDelete = () => {
    if (onDeleteWidget) {
      onDeleteWidget()
      return
    }
    // Reset all state to initial values
    setTargetDate(null)
    setIsEditing(false)
    setIsHovering(false)
    setDateInput("")
    setDisplayStyle("normal")
    setNumberColor("#2C2F2E")
    setBgColor(BG_PRESETS[0].css)
    setBgPresetId('default')
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
    setShowColorPicker(false)
    setShowStylePicker(false)
    setShowDatePicker(false)
    setShowTimePicker(false)
    setTempDate("")
    setTempTime("")
    setShowDeleteConfirm(false)
    setDays(0)
    setHours(0)
    setMinutes(0)
    setSeconds(0)
    setIsCompleted(false)
  }

  const handleCopyWidget = () => {
    onDuplicateWidget?.()
  }

  const handleCutWidget = () => {
    if (onCutWidget) {
      onCutWidget()
      return
    }
    if (onDeleteWidget) {
      onDeleteWidget()
      return
    }
    handleDelete()
  }

  const handleQuickDesignColor = useCallback((color: string) => {
    setBgColor(color)
    setBgPresetId('')
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
  }, [])

  const handleQuickDesignPreset = useCallback((presetId: string) => {
    const preset = BG_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setBgColor(preset.css)
    setBgPresetId(preset.id)
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
  }, [])

  const handleQuickDesignImage = useCallback((dataUrl: string) => {
    setBgImage(dataUrl)
    setBgColor('#ffffff')
    setBgPresetId('')
    setBgPosition({ x: 50, y: 0 })
    setBgZoom(140)
    setDraftBgImage(dataUrl)
    setDraftBgPosition({ x: 50, y: 0 })
    setDraftBgZoom(140)
  }, [])

  const handleQuickDesignImagePosition = useCallback((position: { x: number; y: number }) => {
    setBgPosition(position)
    setDraftBgPosition(position)
  }, [])

  const handleQuickDesignImageZoom = useCallback((zoom: number) => {
    setBgZoom(zoom)
    setDraftBgZoom(zoom)
  }, [])

  const handleQuickDesignImageDelete = useCallback(() => {
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)
    setBgColor(BG_PRESETS[0].css)
    setBgPresetId('default')
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
  }, [])

  const openEditFromWidget = useCallback(() => {
    const suppressUntil = Date.now() + 700
    ;(window as any).__csSuppressWidgetSelectionUntil = suppressUntil
    setEditOpenSuppressUntil(suppressUntil)
    setDraftBgImage(bgImage)
    setDraftBgPosition(bgPosition)
    setDraftBgZoom(bgZoom)
    setIsEditing(true)
  }, [bgImage, bgPosition, bgZoom])

  const isBlockingDropdownHovered = typeof document !== 'undefined' && !!document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover')
  const suppressHoverFromPrimarySelectionDrag = typeof document !== 'undefined' && document.documentElement.dataset.csPrimaryPointerDown === 'true'
  const effectiveHover = !suppressHoverFromPrimarySelectionDrag && !isEditing && !isGlobalDragHoverLocked && !isBlockingDropdownHovered && (commentHoverLock || isHovering || isButtonHovered)
  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const rawSelectionHighlight = selected && !isEditing && !isGlobalDragHoverLocked && !suppressSelectionHighlight && Date.now() >= editOpenSuppressUntil
  const selectionHighlightActive = rawSelectionHighlight
  const countdownHoverFillActive = effectiveHover && !selectionHighlightActive

  return (
    <div
      className="countdown-wrapper"
      style={{ width: '100%' }}
    >
      <div ref={widgetRef} style={{ position: 'relative', width: '100%' }}>
      {/* Validation Toast */}
      {validationToast && (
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
          {validationToast.message}
        </div>
      )}

      {!isEditing && (
        <FloatingButtons
          isHovering={effectiveHover}
          isWidgetSelected={selectionHighlightActive}
          isButtonHovered={isButtonHovered}
          setIsButtonHovered={setIsButtonHovered}
          onEdit={() => {
            openEditFromWidget()
          }}
          onCopyWidget={handleCopyWidget}
          onCutWidget={handleCutWidget}
          onCommentWidget={onCommentWidget}
          onDelete={handleDelete}
          widgetRef={widgetRef}
          editLabel="Edit countdown"
          deleteLabel="Delete countdown"
          dragLabel="Move countdown"
          menuTitle="Countdown"
          menuIcon="countdown"
          onDragStart={onDragStart}
          onDragMouseDown={onDragMouseDown}
          showEdit={!hideTopButtons}
          showCopy={!hideTopButtons}
          showDelete={!hideTopButtons}
          onDesignColorSelect={handleQuickDesignColor}
          onDesignPresetSelect={handleQuickDesignPreset}
          onDesignImageSelect={handleQuickDesignImage}
          designImagePreview={bgImage}
          designImagePosition={bgPosition}
          designImageZoom={bgZoom}
          onDesignImagePositionChange={handleQuickDesignImagePosition}
          onDesignImageZoomChange={handleQuickDesignImageZoom}
          onDesignImageDelete={handleQuickDesignImageDelete}
        />
      )}

      <div
        ref={innerBoxRef}
        data-countdown-main="true"
        style={{
          width: "100%",
            maxWidth: "100%",
            minWidth: 60,
            overflow: "visible",
            padding: 0,
            backgroundImage: bgImage
                ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`
                : (bgColor?.startsWith('linear-gradient') || bgColor?.startsWith('radial-gradient')) ? bgColor : undefined,
            backgroundColor: (bgPresetId === 'lava' || bgPresetId === 'breathe')
                ? 'transparent'
                : (bgColor && !bgColor.startsWith('linear-gradient') && !bgColor.startsWith('radial-gradient')) ? bgColor : undefined,
            backgroundSize: bgImage ? `${bgZoom}%` : bgPresetId === 'shimmer' ? '300% 100%' : bgPresetId === 'drift' ? '400% 400%' : "cover",
            backgroundPosition: bgImage ? `${bgPosition.x}% ${bgPosition.y}%` : undefined,
            backgroundRepeat: "no-repeat",
            backgroundClip: 'padding-box',
            animation: !bgImage && bgPresetId !== 'lava' && bgPresetId !== 'breathe' ? BG_PRESETS.find(p => p.id === bgPresetId)?.animation : undefined,
            borderTop: '1px solid rgba(0,0,0,0.18)',
            borderBottom: '1px solid rgba(0,0,0,0.18)',
            borderLeft: 'none',
            borderRight: 'none',
            borderRadius: 0,
            boxShadow: 'inset 0 0 8px rgba(0,0,0,0.04)',
            fontFamily: "Satoshi, Inter Variable, system-ui",
            boxSizing: "border-box",
            transition: "none",
            position: "relative",
            height: "135px",
            cursor: 'pointer',
        }}
        onMouseEnter={() => {
          if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
          if (isGlobalDragHoverLocked) return
          if (commentHoverLock) return
          setIsHovering(true)
        }}
        onMouseLeave={() => {
          if (isGlobalDragHoverLocked) return
          if (commentHoverLock) return
          setIsHovering(false)
        }}
        onMouseDownCapture={() => {
          if (isEditing) return
          const suppressUntil = Date.now() + 700
          ;(window as any).__csSuppressWidgetSelectionUntil = suppressUntil
          setEditOpenSuppressUntil(suppressUntil)
        }}
        onClick={() => {
          if (isEditing) return
          openEditFromWidget()
        }}
      >
        {countdownHoverFillActive && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.06)',
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />
        )}

        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'transparent',
            boxShadow: 'inset 0 0 0 2px #5c5e60',
            borderRadius: 0,
            pointerEvents: 'none',
            zIndex: 2,
            opacity: selectionHighlightActive ? 1 : 0,
            transition: 'none',
          }}
        />

        {hideTopButtons && !isEditing && effectiveHover && (
          <div
            style={{
              position: 'absolute',
              top: 6,
              right: 15,
              fontSize: 10,
              fontWeight: 500,
              color: '#888',
              fontFamily: 'Satoshi, Inter Variable, system-ui',
              padding: 0,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              zIndex: 3,
            }}
          >
            Click to edit
          </div>
        )}

        {/* Lava lamp background for animated preset */}
        {!bgImage && bgPresetId === 'lava' && <LavaLampBg />}
        {!bgImage && bgPresetId === 'breathe' && <FloatingOrbsBg />}

      {/* View Mode - Always visible */}
      {isCompleted ? (
        <div style={{ display: "flex", flexDirection: "column", padding: "0", position: "relative", alignItems: "center", justifyContent: title ? "flex-end" : "center", paddingBottom: title ? "20px" : "0", height: "100%" }}>
          {/* Duplicate edit button removed in completion view */}
          {title && (
            <h2 style={{
              position: "absolute",
              top: "20px",
              left: "50%",
              transform: "translateX(-50%)",
              margin: 0,
              fontSize: 20,
              fontWeight: displayStyle === "minimal" ? 300 : 600,
              color: "#28A745",
              fontFamily: displayStyle === "minimal" ? "'Helvetica Neue', Arial, sans-serif" : "Satoshi, Inter Variable, system-ui",
              textAlign: "center",
              // letterSpacing removed per request
              whiteSpace: "nowrap",
            }}>
              {title}
            </h2>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <svg width="36" height="36" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="30" cy="30" r="28" fill="#28A745" stroke="#28A745" strokeWidth="2"/>
              <path d="M17 30.5L25.5 39L43 21.5" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <div style={{
              fontSize: 11,
              fontWeight: 500,
              color: "#28A745",
              fontFamily: "Satoshi, Inter Variable, system-ui",
              textAlign: "center",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}>
              Time is up!
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", padding: "0", position: "relative", alignItems: "center", justifyContent: title ? "flex-end" : "center", paddingBottom: title ? "20px" : "0", height: "100%", overflow: "hidden" }}>
          {title && (
            <h2 style={{
              position: "absolute",
              top: "20px",
              left: "50%",
              transform: "translateX(-50%)",
              margin: 0,
              fontSize: 20,
              fontWeight: displayStyle === "minimal" ? 300 : 600,
              color: isCompleted ? "#28A745" : "#000000",
              fontFamily: displayStyle === "minimal" ? "'Helvetica Neue', Arial, sans-serif" : "Satoshi, Inter Variable, system-ui",
              textAlign: "center",
              // letterSpacing removed per request
              whiteSpace: "nowrap",
            }}>
              {title}
            </h2>
          )}
          <div
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: 630,
                transform: `scale(${countdownRowScale}, ${countdownRowScale})`,
                transformOrigin: 'center center',
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: 80,
                  cursor: "pointer",
                  width: "100%",
                  alignItems: "center",
                  padding: "0 40px",
                  marginTop: title ? "0" : "8px",
                }}
              >
            {[
              { label: "Days", value: days },
              { label: "Hours", value: hours },
              { label: "Minutes", value: minutes },
              { label: "Seconds", value: seconds },
            ].map((item) => {
              const displayValue = String(item.value).padStart(2, "0")

              // Normal style
              if (displayStyle === "normal") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 36,
                        fontWeight: 700,
                        color: numberColor,
                        lineHeight: 1,
                        fontFamily: "Satoshi, Inter Variable, system-ui",
                      }}
                    >
                      {displayValue}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        fontFamily: "Satoshi, Inter Variable, system-ui",
                        lineHeight: 1,
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Minimal style
              if (displayStyle === "minimal") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 40,
                        fontWeight: 300,
                        color: numberColor,
                        fontFamily: "'Helvetica Neue', Arial, sans-serif",
                        lineHeight: 1,
                        letterSpacing: "-1px",
                      }}
                    >
                      {displayValue}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 400,
                        color: "#2C2F2E",
                        textTransform: "lowercase",
                        letterSpacing: "1px",
                        fontFamily: "Satoshi, Inter Variable, system-ui",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Flip/Fallblatt style with animation
              if (displayStyle === "flip") {
                const hasChanged = false

                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        position: "relative",
                        width: "100%",
                        height: 60,
                        perspective: "400px",
                      }}
                    >
                      {/* Top half - static */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          height: "50%",
                          background: "#2C2F2E",
                          borderRadius: "6px 6px 0 0",
                          overflow: "hidden",
                          display: "flex",
                          alignItems: "flex-end",
                          justifyContent: "center",
                          paddingBottom: 2,
                          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                        }}
                      >
                        <div style={{ fontSize: 32, fontWeight: 700, color: "#fff", fontFamily: "monospace", lineHeight: 1 }}>
                          {displayValue}
                        </div>
                      </div>

                      {/* Bottom half - static */}
                      <div
                        style={{
                          position: "absolute",
                          bottom: 0,
                          left: 0,
                          right: 0,
                          height: "50%",
                          background: "#1a1a1a",
                          borderRadius: "0 0 6px 6px",
                          overflow: "hidden",
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "center",
                          paddingTop: 2,
                          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                        }}
                      >
                        <div style={{ fontSize: 32, fontWeight: 700, color: "#fff", fontFamily: "monospace", lineHeight: 1 }}>
                          {displayValue}
                        </div>
                      </div>

                      {/* Flipping card - top half */}
                      {hasChanged && (
                        <div
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            height: "50%",
                            background: "#2C2F2E",
                            borderRadius: "6px 6px 0 0",
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "flex-end",
                            justifyContent: "center",
                            paddingBottom: 2,
                            transformOrigin: "bottom",
                            animation: "flipTop 0.6s cubic-bezier(0.4, 0.0, 0.2, 1)",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                          }}
                        >
                          <div style={{ fontSize: 32, fontWeight: 700, color: "#fff", fontFamily: "monospace", lineHeight: 1 }}>
                            {displayValue}
                          </div>
                        </div>
                      )}

                      {/* Center line */}
                      <div
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: 0,
                          right: 0,
                          height: 1,
                          background: "rgba(0,0,0,0.3)",
                          zIndex: 10,
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        fontFamily: "Satoshi, Inter Variable, system-ui",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Flip Clock style
              if (displayStyle === "flip") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        background: "linear-gradient(to bottom, #2a2a2a 0%, #2a2a2a 50%, #1a1a1a 50%, #1a1a1a 100%)",
                        borderRadius: 4,
                        padding: "12px 8px",
                        boxShadow: "0 4px 0 #0a0a0a, 0 6px 8px rgba(0,0,0,0.4)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 32,
                          fontWeight: 700,
                          color: "#ffffff",
                          fontFamily: "'Courier New', monospace",
                          textAlign: "center",
                          lineHeight: 1,
                        }}
                      >
                        {displayValue}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Material Design style
              if (displayStyle === "material") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        background: "#ffffff",
                        borderRadius: 8,
                        padding: "12px 8px",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.1), 0 4px 8px rgba(0,0,0,0.08)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 32,
                          fontWeight: 500,
                          color: "#1a73e8",
                          fontFamily: "'Helvetica Neue', Arial, sans-serif",
                          textAlign: "center",
                          lineHeight: 1,
                        }}
                      >
                        {displayValue}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // LCD Calculator style
              if (displayStyle === "lcd") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        background: "#9db4a8",
                        padding: "12px 8px",
                        borderRadius: 4,
                        border: "2px inset #8a9d92",
                        boxShadow: "inset 0 2px 4px rgba(0,0,0,0.2)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 32,
                          fontWeight: 700,
                          color: "#1e3a2e",
                          fontFamily: "'Courier New', monospace",
                          lineHeight: 1,
                          textAlign: "center",
                          textShadow: "1px 1px 0 rgba(255,255,255,0.3)",
                        }}
                      >
                        {displayValue}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Neumorphism style
              if (displayStyle === "neumorphism") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        background: "#e0e5ec",
                        padding: "12px 8px",
                        borderRadius: 16,
                        boxShadow: "8px 8px 16px rgba(163,177,198,0.6), -8px -8px 16px rgba(255,255,255,0.5)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 32,
                          fontWeight: 700,
                          color: "#2C2F2E",
                          fontFamily: "Satoshi, Inter Variable, system-ui",
                          lineHeight: 1,
                          textAlign: "center",
                        }}
                      >
                        {displayValue}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Glassmorphism style
              if (displayStyle === "glassmorphism") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        background: "rgba(255, 255, 255, 0.25)",
                        backdropFilter: "blur(10px)",
                        WebkitBackdropFilter: "blur(10px)",
                        padding: "12px 8px",
                        borderRadius: 12,
                        border: "1px solid rgba(255, 255, 255, 0.18)",
                        boxShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.37)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 32,
                          fontWeight: 600,
                          color: "#2C2F2E",
                          fontFamily: "Satoshi, Inter Variable, system-ui",
                          lineHeight: 1,
                          textAlign: "center",
                        }}
                      >
                        {displayValue}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }

              // Brutalist style
              if (displayStyle === "brutalist") {
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        background: "#000",
                        padding: "12px 8px",
                        border: "4px solid #000",
                        borderRadius: 0,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 36,
                          fontWeight: 900,
                          color: "#fff",
                          fontFamily: "'Courier New', monospace",
                          lineHeight: 1,
                          textAlign: "center",
                        }}
                      >
                        {displayValue}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        color: "#2C2F2E",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {item.label}
                    </div>
                  </div>
                )
              }


              return null
            })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Edit Mode Modal */}
    {isEditing && typeof document !== 'undefined' && createPortal(
      <div
        tabIndex={-1}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.42)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          zIndex: 1000002,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setIsEditing(false)
            setIsHovering(false)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setIsEditing(false)
            setIsHovering(false)
            setCloseButtonTooltip({ show: false, x: 0, y: 0 })
            setConfirmButtonTooltip({ show: false, x: 0, y: 0 })
            return
          }

          if (e.key === 'Enter' && !e.shiftKey) {
            // Don't close if focus is on an input or textarea
            const target = e.target as HTMLElement
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
            setIsEditing(false)
            setIsHovering(false)
          }
        }}
      >
        <div
          style={{ position: 'relative', width: '100%', maxWidth: 630 }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            ref={innerBoxRef}
            onMouseDownCapture={(e) => {
              handleEditViewFieldClick(e.target as HTMLElement)
            }}
            style={{
              background: '#fff',
              borderRadius: 12,
              border: '1px solid #e0e0e0',
              width: '100%',
              maxWidth: 630,
              maxHeight: '90vh',
              overflow: 'visible',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              opacity: 0,
              transform: 'scale(0.96)',
              animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
            }}
            onClick={(e) => e.stopPropagation()}
          >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderBottom: '1px solid #f0f0f0',
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: '#2C2F2E',
                fontFamily: 'Satoshi, Inter Variable, system-ui',
              }}
            >
              Edit countdown
            </div>
            <button
              aria-label="Close editor"
              onClick={() => { setIsEditing(false); setIsHovering(false); setCloseButtonTooltip({ show: false, x: 0, y: 0 }) }}
              style={{
                width: 26,
                height: 26,
                border: '1px solid #e0e0e0',
                background: '#fff',
                borderRadius: 6,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2C2F2E',
                transition: 'border-color 0.15s ease, background 0.15s ease, color 0.15s ease',
                padding: 0,
              }}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                setCloseButtonTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 3 })
                e.currentTarget.style.borderColor = '#ef4444'
                e.currentTarget.style.background = 'rgba(239,68,68,0.12)'
                e.currentTarget.style.color = '#ef4444'
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                setCloseButtonTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 3 })
              }}
              onMouseLeave={(e) => {
                setCloseButtonTooltip({ show: false, x: 0, y: 0 })
                e.currentTarget.style.borderColor = '#e0e0e0'
                e.currentTarget.style.background = '#fff'
                e.currentTarget.style.color = '#2C2F2E'
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "14px 16px 16px" }}>
          {/* Mode switcher */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => setDateMode('date')}
              style={{
                flex: 1,
                padding: '8px 12px',
                fontSize: 13,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: 400,
                background: dateMode === 'date' ? '#2C2F2E' : '#fff',
                color: dateMode === 'date' ? '#fff' : '#2C2F2E',
                border: dateMode === 'date' ? '1px solid #2C2F2E' : '1px solid #d0d0d0',
                borderRadius: 8,
                cursor: 'pointer',
                transition: 'background 0.15s ease, border-color 0.15s ease'
              }}
              onMouseEnter={(e) => { if (dateMode !== 'date') e.currentTarget.style.borderColor = '#b7b7b7' }}
              onMouseLeave={(e) => { if (dateMode !== 'date') e.currentTarget.style.borderColor = '#d0d0d0' }}
            >Choose date</button>
            <button
              onClick={() => setDateMode('duration')}
              style={{
                flex: 1,
                padding: '8px 12px',
                fontSize: 13,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: 400,
                background: dateMode === 'duration' ? '#2C2F2E' : '#fff',
                color: dateMode === 'duration' ? '#fff' : '#2C2F2E',
                border: dateMode === 'duration' ? '1px solid #2C2F2E' : '1px solid #d0d0d0',
                borderRadius: 8,
                cursor: 'pointer',
                transition: 'background 0.15s ease, border-color 0.15s ease'
              }}
              onMouseEnter={(e) => { if (dateMode !== 'duration') e.currentTarget.style.borderColor = '#b7b7b7' }}
              onMouseLeave={(e) => { if (dateMode !== 'duration') e.currentTarget.style.borderColor = '#d0d0d0' }}
            >Choose time</button>
          </div>

          {/* Duration Mode Inputs */}
          {dateMode === "duration" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: "#666", fontFamily: "Satoshi, Inter Variable, system-ui" }}>
                Enter duration *
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <input
                    id="countdown-duration-days-input"
                    type="number"
                    min="0"
                    placeholder={!durationDaysFocused && durationDays === "" ? "Days" : ""}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      fontSize: 13,
                      fontFamily: "Satoshi, Inter Variable, system-ui",
                      border: "1px solid #e0e0e0",
                      borderRadius: 8,
                      outline: "none",
                      boxSizing: "border-box",
                      transition: 'border-color 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#b7b7b7' }}
                    onMouseLeave={(e) => { if (document.activeElement !== e.currentTarget) e.currentTarget.style.borderColor = '#e0e0e0' }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = '#2C2F2E'; setDurationDaysFocused(true) }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = '#e0e0e0'; setDurationDaysFocused(false) }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <input
                    id="countdown-duration-hours-input"
                    type="number"
                    min="0"
                    max="23"
                    placeholder={!durationHoursFocused && durationHours === "" ? "Hours" : ""}
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      fontSize: 13,
                      fontFamily: "Satoshi, Inter Variable, system-ui",
                      border: "1px solid #e0e0e0",
                      borderRadius: 8,
                      outline: "none",
                      boxSizing: "border-box",
                      transition: 'border-color 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#b7b7b7' }}
                    onMouseLeave={(e) => { if (document.activeElement !== e.currentTarget) e.currentTarget.style.borderColor = '#e0e0e0' }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = '#2C2F2E'; setDurationHoursFocused(true) }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = '#e0e0e0'; setDurationHoursFocused(false) }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <input
                    id="countdown-duration-minutes-input"
                    type="number"
                    min="0"
                    max="59"
                    placeholder={!durationMinutesFocused && durationMinutes === "" ? "Minutes" : ""}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      fontSize: 13,
                      fontFamily: "Satoshi, Inter Variable, system-ui",
                      border: "1px solid #e0e0e0",
                      borderRadius: 8,
                      outline: "none",
                      boxSizing: "border-box",
                      transition: 'border-color 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#b7b7b7' }}
                    onMouseLeave={(e) => { if (document.activeElement !== e.currentTarget) e.currentTarget.style.borderColor = '#e0e0e0' }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = '#2C2F2E'; setDurationMinutesFocused(true) }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = '#e0e0e0'; setDurationMinutesFocused(false) }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Date Mode Inputs */}
          {dateMode === "date" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: 12, fontWeight: 500, color: "#666", fontFamily: "Satoshi, Inter Variable, system-ui" }}>
              Choose date *
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: 1, position: "relative" }} data-date-picker>
                <button
                  data-date-picker
                  onClick={() => setShowDatePicker(!showDatePicker)}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    fontSize: 13,
                    fontFamily: "Satoshi, Inter Variable, system-ui",
                    border: "1px solid " + (showDatePicker ? "#2C2F2E" : "#d0d0d0"),
                    borderRadius: 6,
                    outline: "none",
                    cursor: "pointer",
                    background: "#fff",
                    color: "#2C2F2E",
                    textAlign: "left",
                    transition: "border-color 0.15s ease",
                  }}
                  onMouseEnter={(e) => { if (!showDatePicker) e.currentTarget.style.borderColor = "#b7b7b7" }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = showDatePicker ? "#2C2F2E" : "#d0d0d0" }}
                >
                  {tempDate ? tempDate : "Pick date"}
                </button>
                {showDatePicker && (() => {
                  const daysInMonth = new Date(pickerYear, pickerMonth + 1, 0).getDate()
                  const firstDay = new Date(pickerYear, pickerMonth, 1).getDay()
                  const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1
                  const todayMid = (() => { const t = new Date(); t.setHours(0,0,0,0); return t })()

                  return (
                    <div
                      data-date-picker
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        padding: 14,
                        background: '#fff',
                        border: '1px solid #e0e0e0',
                        borderRadius: 10,
                        boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                        zIndex: 100,
                        boxSizing: 'border-box',
                        opacity: 0,
                        transform: 'scale(.96)',
                        animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                      }}
                    >
                      {/* Month/Year Header */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            const now = new Date()
                            const newMonth = pickerMonth - 1
                            const newYear = newMonth < 0 ? pickerYear - 1 : pickerYear
                            const adjustedMonth = newMonth < 0 ? 11 : newMonth
                            if (newYear > now.getFullYear() || (newYear === now.getFullYear() && adjustedMonth >= now.getMonth())) {
                              setPickerYear(newYear)
                              setPickerMonth(adjustedMonth)
                            }
                          }}
                          style={{ padding: "4px 8px", fontSize: 14, color: "#666", background: "transparent", border: "none", cursor: "pointer" }}
                        >‹</button>
                        <div style={{ fontSize: 14, fontWeight: 500, color: "#2C2F2E" }}>
                          {new Date(pickerYear, pickerMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            const newMonth = pickerMonth + 1
                            const newYear = newMonth > 11 ? pickerYear + 1 : pickerYear
                            const adjustedMonth = newMonth > 11 ? 0 : newMonth
                            setPickerYear(newYear)
                            setPickerMonth(adjustedMonth)
                          }}
                          style={{ padding: "4px 8px", fontSize: 14, color: "#666", background: "transparent", border: "none", cursor: "pointer" }}
                        >›</button>
                      </div>

                      {/* Weekday Headers */}
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
                        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(day => (
                          <div key={day} style={{ padding: "8px 4px", fontSize: 12, fontWeight: 500, color: "#888", textAlign: "center" }}>{day}</div>
                        ))}
                      </div>

                      {/* Days Grid */}
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
                        {Array.from({ length: adjustedFirstDay }).map((_, i) => (
                          <div key={`empty-${i}`} style={{ padding: "8px 4px" }} />
                        ))}
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                          const dateStr = `${pickerYear}-${String(pickerMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                          const cellDate = new Date(dateStr + 'T00:00:00')
                          const isPast = cellDate.getTime() < todayMid.getTime()
                          const isSelected = tempDate === dateStr
                          return (
                            <div
                              key={day}
                              style={{ position: 'relative' }}
                              onMouseEnter={(e) => {
                                if (isPast) {
                                  const rect = e.currentTarget.getBoundingClientRect()
                                  setPastDateTooltip({ day, x: rect.left + rect.width / 2, y: rect.top - 3 })
                                }
                              }}
                              onMouseLeave={() => {
                                if (isPast) setPastDateTooltip(null)
                              }}
                            >
                              <button
                                disabled={isPast}
                                onClick={(e) => {
                                  if (isPast) return
                                  e.stopPropagation()
                                  setTempDate(dateStr)
                                  if (tempTime) setDateInput(`${dateStr}T${tempTime}`)
                                  setShowDatePicker(false)
                                  setShowTimePicker(true)
                                }}
                                style={{
                                  width: '100%',
                                  height: 28,
                                  borderRadius: 6,
                                  border: `1px solid ${isSelected ? '#2C2F2E' : (isPast ? '#e4e4e4' : '#d0d0d0')}`,
                                  background: isSelected ? '#2C2F2E' : (isPast ? '#fafafa' : '#fff'),
                                  color: isSelected ? '#fff' : (isPast ? '#b7b7b7' : '#2C2F2E'),
                                  fontSize: 11,
                                  cursor: isPast ? 'not-allowed' : 'pointer',
                                }}
                              >{day}</button>
                              {/* Tooltip for past dates - rendered via portal */}
                              {isPast && pastDateTooltip?.day === day && createPortal(
                                <div
                                  style={{
                                    position: 'fixed',
                                    left: pastDateTooltip.x,
                                    top: pastDateTooltip.y,
                                    transform: 'translate(-50%, -100%)',
                                    background: '#2C2F2E',
                                    color: '#fff',
                                    fontSize: 10,
                                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                                    fontWeight: 400,
                                    padding: '4px 8px',
                                    borderRadius: 4,
                                    boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                                    zIndex: 1000005,
                                    whiteSpace: 'nowrap',
                                    pointerEvents: 'none',
                                  }}
                                >
                                  This date is in the past
                                </div>,
                                document.body
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })()}
              </div>
              <div style={{ flex: 1, position: "relative" }} data-time-picker>
                <button
                  data-time-picker
                  onClick={() => {
                    setShowTimePicker(!showTimePicker)
                    if (!showTimePicker) {
                      if (tempTime) {
                        const [h, m] = tempTime.split(':')
                        setTempHour(h || '')
                        setTempMinute(m || '')
                      } else {
                        setTempHour('')
                        setTempMinute('')
                      }
                      setOpenTimeDropdown(null)
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    fontSize: 13,
                    fontFamily: "Satoshi, Inter Variable, system-ui",
                    border: "1px solid " + (showTimePicker ? "#2C2F2E" : "#d0d0d0"),
                    borderRadius: 6,
                    outline: "none",
                    cursor: "pointer",
                    background: "#fff",
                    color: "#2C2F2E",
                    textAlign: "left",
                    transition: "border-color 0.15s ease",
                  }}
                  onMouseEnter={(e) => { if (!showTimePicker) e.currentTarget.style.borderColor = "#b7b7b7" }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = showTimePicker ? "#2C2F2E" : "#d0d0d0" }}
                >
                  {tempTime ? tempTime : "Pick time"}
                </button>
                {showTimePicker && (
                  <div
                    data-time-picker
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 4px)',
                      left: 0,
                      right: 0,
                      padding: 12,
                      background: '#fff',
                      border: '1px solid #e0e0e0',
                      borderRadius: 8,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      zIndex: 100,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      opacity: 0,
                      transform: 'scale(.96)',
                      animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} data-time-picker>
                      <TimeDropdown
                        value={tempHour}
                        options={HOUR_OPTIONS}
                        isOpen={openTimeDropdown === 'hour'}
                        onToggle={() => setOpenTimeDropdown(openTimeDropdown === 'hour' ? null : 'hour')}
                        onSelect={(val) => {
                          const wasMinuteEmpty = !tempMinute
                          setTempHour(val)
                          if (tempMinute) {
                            // Both values set - auto confirm
                            const newTime = `${val}:${tempMinute}`
                            setTempTime(newTime)
                            if (tempDate) setDateInput(`${tempDate}T${newTime}`)
                            setShowTimePicker(false)
                            setOpenTimeDropdown(null)
                          } else if (wasMinuteEmpty) {
                            // Minute was empty when hour was selected - auto open minute dropdown
                            setOpenTimeDropdown('minute')
                          } else {
                            setOpenTimeDropdown(null)
                          }
                        }}
                        placeholder="Hour"
                      />
                      <span style={{ fontSize: 14, color: '#888', fontWeight: 500 }}>:</span>
                      <TimeDropdown
                        value={tempMinute}
                        options={MINUTE_OPTIONS}
                        isOpen={openTimeDropdown === 'minute'}
                        onToggle={() => setOpenTimeDropdown(openTimeDropdown === 'minute' ? null : 'minute')}
                        onSelect={(val) => {
                          setTempMinute(val)
                          if (tempHour) {
                            // Both values set - auto confirm
                            const newTime = `${tempHour}:${val}`
                            setTempTime(newTime)
                            if (tempDate) setDateInput(`${tempDate}T${newTime}`)
                            setShowTimePicker(false)
                            setOpenTimeDropdown(null)
                          }
                        }}
                        placeholder="Minute"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            </div>
          )}

          {(() => {
            const isConfirmDisabled = dateMode === "date"
              ? !tempDate
              : (parseInt(durationDays) || 0) === 0 && (parseInt(durationHours) || 0) === 0 && (parseInt(durationMinutes) || 0) === 0
            return (
              <div
                style={{ position: 'relative', width: '100%' }}
                onMouseEnter={(e) => {
                  if (isConfirmDisabled) {
                    const buttonEl = e.currentTarget.querySelector('button') as HTMLButtonElement | null
                    const rect = (buttonEl ?? e.currentTarget).getBoundingClientRect()
                    setConfirmButtonTooltip({ show: true, x: rect.left + rect.width / 2, y: rect.top - 3 })
                  }
                }}
                onMouseLeave={() => setConfirmButtonTooltip({ show: false, x: 0, y: 0 })}
              >
                <button
                  type="button"
                  onMouseDown={(e) => { e.stopPropagation() }}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!isConfirmDisabled) handleSetDate()
                  }}
                  disabled={isConfirmDisabled}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    fontSize: 13,
                    fontWeight: 400,
                    fontFamily: "Satoshi, Inter Variable, system-ui",
                    color: isConfirmDisabled ? "#b7b7b7" : "#fff",
                    background: isConfirmDisabled ? "#fafafa" : "#2C2F2E",
                    border: isConfirmDisabled ? "1px solid #e4e4e4" : "1px solid #2C2F2E",
                    borderRadius: 8,
                    boxSizing: 'border-box',
                    cursor: isConfirmDisabled ? "not-allowed" : "pointer",
                    transition: "all 0.15s ease",
                    marginTop: 2,
                  }}
                  onMouseEnter={(e) => { if (!isConfirmDisabled) e.currentTarget.style.background = "#1a1c1b" }}
                  onMouseLeave={(e) => { if (!isConfirmDisabled) e.currentTarget.style.background = "#2C2F2E" }}
                >
                  Confirm
                </button>
              </div>
            )
          })()}
          </div>
        </div>
        </div>
      </div>,
      document.body
    )}

    {/* Confirm button tooltip */}
    {confirmButtonTooltip.show && typeof document !== 'undefined' && createPortal(
      <div style={{
        position: 'fixed',
        left: confirmButtonTooltip.x,
        top: confirmButtonTooltip.y,
        transform: 'translate(-50%, -100%)',
        background: '#2C2F2E',
        color: '#fff',
        fontSize: 11,
        fontFamily: 'Satoshi, Inter Variable, system-ui',
        fontWeight: 400,
        padding: '6px 10px',
        borderRadius: 6,
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        zIndex: 1000005,
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
      }}>
        {dateMode === "date" ? "Choose a date" : "Enter a duration"}
      </div>,
      document.body
    )}

    {closeButtonTooltip.show && typeof document !== 'undefined' && createPortal(
      <div style={{
        position: 'fixed',
        left: closeButtonTooltip.x,
        top: closeButtonTooltip.y,
        transform: 'translate(-50%, -100%)',
        background: '#2C2F2E',
        color: '#fff',
        fontSize: 10,
        fontFamily: 'Satoshi, Inter Variable, system-ui',
        fontWeight: 500,
        padding: '4px 8px',
        borderRadius: 4,
        boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
        zIndex: 1000005,
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
      }}>
        Close
      </div>,
      document.body
    )}
      </div>
    </div>
  )
}
