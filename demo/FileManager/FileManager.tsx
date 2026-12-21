import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import JSZip from 'jszip'
import FloatingButtons from './FloatingButtons'
import {
  FileSystemItem,
  FileItem,
  FolderItem,
  FolderColor,
  TagType,
  FileManagerConfig,
  UploadProgress,
  ContextMenuState,
  LassoState,
  ItemDragState,
} from './types'
import {
  COLORS,
  TYPOGRAPHY,
  SPACING,
  GRID_SIZES,
  DEFAULT_CONFIG,
  formatBytes,
  getFileIcon,
  isImageFile,
  isVideoFile,
  isAudioFile,
  isTextFile,
  Z_INDEX,
  FOLDER_COLORS,
  TAGS,
} from './constants'

// Background color palette (soft pastels matching design system)
// Background color palette (soft pastels matching design system)
const BG_COLORS = [
  '#ffffff',
  '#FFF0F0',
  '#FFF4E6',
  '#FFFAE6',
  '#F0F9EE',
  '#EEF9F9',
  '#F0F0FF',
  '#F9F0FF',
  '#FFF0F9',
]

// Preset background themes
const BG_PRESETS: { id: string; css: string; animation?: string; label: string }[] = [
  // Default clean gradient
  { id: 'default', label: 'Default', css: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)' },
  // Themed patterns (abstract, minimalist)
  { id: 'sunset', label: 'Sunset', css: 'linear-gradient(to top, rgba(255, 200, 150, 0.25) 0%, rgba(255, 180, 140, 0.15) 30%, rgba(255, 220, 200, 0.08) 60%, transparent 100%), linear-gradient(to top, #fef6f0 0%, #fdfbf9 100%)' },
  { id: 'ocean', label: 'Ocean', css: 'linear-gradient(to top, rgba(150, 200, 220, 0.25) 0%, rgba(170, 210, 230, 0.15) 30%, rgba(190, 220, 240, 0.08) 60%, transparent 100%), linear-gradient(to bottom, #f8fbfd 0%, #eef5f8 100%)' },
  { id: 'forest', label: 'Forest', css: 'linear-gradient(to top, rgba(140, 180, 140, 0.22) 0%, rgba(150, 190, 150, 0.12) 35%, rgba(170, 200, 170, 0.06) 65%, transparent 100%), linear-gradient(to top, #f4f8f4 0%, #fafcfa 100%)' },
  { id: 'midnight', label: 'Midnight', css: 'radial-gradient(circle at 20% 20%, rgba(100, 100, 140, 0.08) 0%, transparent 30%), radial-gradient(circle at 80% 30%, rgba(90, 90, 130, 0.06) 0%, transparent 25%), radial-gradient(circle at 50% 70%, rgba(110, 110, 150, 0.05) 0%, transparent 35%), linear-gradient(135deg, #f0f0f5 0%, #e8e8f0 100%)' },
  // Animated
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
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      // Center the effect: 0 when widget is in middle of viewport
      const centerY = rect.top + rect.height / 2
      const progress = (viewportHeight / 2 - centerY) / viewportHeight
      setScrollProgress(progress)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Each orb has scroll-based movement - higher values for more visible parallax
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

// === SETTINGS BACKGROUND PREVIEW DROPZONE ===
interface SettingsBgDropzoneProps {
  settingsBgImage: string | null
  settingsBgPosition: { x: number; y: number }
  settingsBgZoom: number
  onImageDrop: (dataUrl: string) => void
  onPositionChange: (pos: { x: number; y: number }) => void
  onZoomChange: (zoom: number) => void
  onImageDelete: () => void
  onClickUpload: () => void
}

function SettingsBgDropzone({
  settingsBgImage,
  settingsBgPosition,
  settingsBgZoom,
  onImageDrop,
  onPositionChange,
  onZoomChange,
  onImageDelete,
  onClickUpload,
}: SettingsBgDropzoneProps) {
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const dropzoneRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // RAF-based smooth dragging refs
  const rafRef = useRef<number | null>(null)
  const currentPosRef = useRef({ x: settingsBgPosition.x, y: settingsBgPosition.y })
  const lastMouseRef = useRef({ x: 0, y: 0 })
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0, posX: 50, posY: 50 })

  // Sync position ref with props when not dragging
  useEffect(() => {
    if (!isDraggingRef.current) {
      currentPosRef.current = { x: settingsBgPosition.x, y: settingsBgPosition.y }
    }
  }, [settingsBgPosition.x, settingsBgPosition.y])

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

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!settingsBgImage) return
    e.preventDefault()
    isDraggingRef.current = true
    setIsDraggingImage(true)
    dragStartRef.current = { x: e.clientX, y: e.clientY, posX: settingsBgPosition.x, posY: settingsBgPosition.y }
    lastMouseRef.current = { x: e.clientX, y: e.clientY }
  }

  const handleMouseUp = () => setIsDraggingImage(false)

  return (
    <div
      ref={dropzoneRef}
      className="filemanager-dropzone"
      onDragOver={e=>{e.preventDefault();e.currentTarget.dataset.dragging="true"}}
      onDragLeave={e=>delete e.currentTarget.dataset.dragging}
      onDrop={e=>{
        e.preventDefault()
        e.stopPropagation()
        delete e.currentTarget.dataset.dragging
        const file=e.dataTransfer.files[0]
        if(!file?.type.startsWith("image/"))return
        const reader=new FileReader()
        reader.onload=()=>{if(typeof reader.result==="string")onImageDrop(reader.result)}
        reader.readAsDataURL(file)
      }}
      onClick={!settingsBgImage ? () => fileInputRef.current?.click() : undefined}
      onMouseDown={settingsBgImage ? handleMouseDown : undefined}
      onMouseUp={settingsBgImage ? handleMouseUp : undefined}
      onMouseLeave={settingsBgImage ? handleMouseUp : undefined}
      style={{
        flex: 1,
        height: settingsBgImage ? 80 : 50,
        background: settingsBgImage
          ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${settingsBgImage})`
          : BG_PRESETS[0].css,
        backgroundSize: settingsBgImage ? `${settingsBgZoom}%` : undefined,
        backgroundPosition: settingsBgImage ? `${settingsBgPosition.x}% ${settingsBgPosition.y}%` : undefined,
        backgroundRepeat: 'no-repeat',
        borderRadius: 8,
        cursor: settingsBgImage ? (isDraggingImage ? 'grabbing' : 'grab') : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        transition: 'height 0.15s ease',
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
      {!settingsBgImage && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: TYPOGRAPHY.fontSize.sm }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span style={{ color: 'rgba(0,0,0,0.5)' }}>Upload or drag an image</span>
        </div>
      )}
      {settingsBgImage && (
        <>
          {/* Zoom Controls */}
          <div style={{ position: 'absolute', top: 6, right: 6, display: 'flex', gap: 4 }}>
            <button
              onClick={(e) => { e.stopPropagation(); onZoomChange(Math.max(50, settingsBgZoom - 10)) }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: 20,
                height: 20,
                border: '1px solid #2C2F2E',
                background: '#fff',
                borderRadius: 5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f5f5f5'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fff'
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/>
                <path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/>
                <path d="M8 11h6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onZoomChange(Math.min(200, settingsBgZoom + 10)) }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: 20,
                height: 20,
                border: '1px solid #2C2F2E',
                background: '#fff',
                borderRadius: 5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f5f5f5'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fff'
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/>
                <path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/>
                <path d="M8 11h6M11 8v6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onImageDelete() }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: 20,
                height: 20,
                border: '1px solid #2C2F2E',
                background: '#fff',
                borderRadius: 5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#ffebeb'
                const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null
                if (svg) svg.setAttribute('stroke', '#ef4444')
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fff'
                const svg = e.currentTarget.querySelector('svg path') as SVGPathElement | null
                if (svg) svg.setAttribute('stroke', '#2C2F2E')
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6l12 12" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
          {/* Drag hint */}
          <div style={{
            position: 'absolute',
            bottom: 4,
            left: 8,
            fontSize: 9,
            color: 'rgba(0,0,0,0.5)',
            pointerEvents: 'none',
          }}>
            Drag to reposition
          </div>
        </>
      )}
    </div>
  )
}

// === ICONS ===

const FolderIcon = React.memo(({ size = 56, color = COLORS.folderIcon, itemCount = 0 }: { size?: number; color?: string; itemCount?: number }) => (
  <div style={{ position: 'relative', width: size, height: size }}>
    <svg width={size} height={size} viewBox="0 4 24 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Folder shadow for depth */}
      <path
        d="M3.5 7.5C3.5 6.39543 4.39543 5.5 5.5 5.5H9.58579C9.851 5.5 10.1054 5.60536 10.2929 5.79289L12 7.5H19C20.1046 7.5 21 8.39543 21 9.5V17.5C21 18.6046 20.1046 19.5 19 19.5H5.5C4.39543 19.5 3.5 18.6046 3.5 17.5V7.5Z"
        fill="rgba(0,0,0,0.1)"
      />
      <path
        d="M3 7C3 5.89543 3.89543 5 5 5H9.58579C9.851 5 10.1054 5.10536 10.2929 5.29289L12 7H19C20.1046 7 21 7.89543 21 9V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V7Z"
        fill={color}
      />
      {/* Folder highlight for 3D effect */}
      <path
        d="M3 7C3 5.89543 3.89543 5 5 5H9.58579C9.851 5 10.1054 5.10536 10.2929 5.29289L11 6H19C20.1046 6 21 6.89543 21 8V8H3V7Z"
        fill="rgba(255,255,255,0.3)"
      />
    </svg>
    {/* Item count badge */}
    {itemCount > 0 && (
      <div style={{
        position: 'absolute',
        bottom: size * 0.05,
        right: size * 0.05,
        minWidth: Math.max(size * 0.28, 14),
        height: Math.max(size * 0.28, 14),
        padding: `0 ${Math.max(size * 0.07, 3)}px`,
        background: 'rgba(0,0,0,0.6)',
        borderRadius: Math.max(size * 0.14, 7),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.max(size * 0.2, 9),
        fontWeight: 600,
        color: '#fff',
        fontFamily: TYPOGRAPHY.fontFamily,
        boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
      }}>
        {itemCount > 99 ? '99+' : itemCount}
      </div>
    )}
  </div>
))

const FileIcon = React.memo(({ size = 56, emoji }: { size?: number; emoji: string }) => (
  <div style={{
    width: size,
    height: size,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: size * 0.72,
    background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
    borderRadius: 8,
    border: `1px solid ${COLORS.borderDefault}`,
  }}>
    {emoji}
  </div>
))

const PlusIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

const GridViewIcon = ({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
)

const ListViewIcon = ({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <circle cx="4" cy="6" r="1" fill={color} />
    <circle cx="4" cy="12" r="1" fill={color} />
    <circle cx="4" cy="18" r="1" fill={color} />
  </svg>
)

const PreviewIcon = ({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <line x1="15" y1="3" x2="15" y2="21" />
  </svg>
)

const CloseIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

// Tag dots component - shows small colored dots for tags
const TagDots = ({ tags }: { tags?: TagType[] }) => {
  if (!tags || tags.length === 0) return null
  return (
    <div style={{
      display: 'flex',
      gap: 3,
      justifyContent: 'center',
      marginTop: 2,
    }}>
      {tags.slice(0, 3).map((tag) => (
        <div
          key={tag}
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            backgroundColor: TAGS[tag]?.color || COLORS.mutedText,
          }}
        />
      ))}
      {tags.length > 3 && (
        <span style={{ fontSize: 8, color: COLORS.mutedText }}>+{tags.length - 3}</span>
      )}
    </div>
  )
}

// Tag chips for list view - shows full tag labels
const TagChips = ({ tags }: { tags?: TagType[] }) => {
  if (!tags || tags.length === 0) return null
  return (
    <div style={{
      display: 'flex',
      gap: 4,
      flexWrap: 'wrap',
    }}>
      {tags.map((tag) => (
        <span
          key={tag}
          style={{
            fontSize: 9,
            padding: '1px 5px',
            borderRadius: 4,
            backgroundColor: TAGS[tag]?.bgColor || COLORS.surface,
            color: TAGS[tag]?.color || COLORS.mutedText,
            fontWeight: TYPOGRAPHY.fontWeight.medium,
            whiteSpace: 'nowrap',
          }}
        >
          {TAGS[tag]?.label || tag}
        </span>
      ))}
    </div>
  )
}

// === MAIN COMPONENT ===

type FileManagerProps = {
  id: string
  createLocalUrl: (file: File) => string
  items?: FileSystemItem[]
  config?: Partial<FileManagerConfig>
  onChange?: (items: FileSystemItem[]) => void
  selected?: boolean
  onDelete?: () => void
  onDuplicateWidget?: () => void
  onCutWidget?: () => void
  onDeleteWidget?: () => void
  onDragStart?: React.DragEventHandler
  onDragMouseDown?: () => void
  onCommentWidget?: () => void
  hideTopButtons?: boolean
  commentHoverLock?: boolean
  allowExternalTextSelectionDuringDrag?: boolean
  initialState?: FileManagerPersistedState | null
  onStateChange?: (state: FileManagerPersistedState) => void
}

export type FileManagerPersistedState = {
  items: FileSystemItem[]
  config: FileManagerConfig
  viewMode: 'grid' | 'list'
  showPreview: boolean
  sortBy: 'name' | 'date' | 'size' | 'type' | 'color' | 'tag'
  sortDirection: 'asc' | 'desc'
  bgColor: string
  bgPresetId: string | null
  bgImage: string | null
  bgPosition: { x: number; y: number }
  bgZoom: number
}

type WidgetTooltipState = {
  text: string
  anchorElement: HTMLElement
  gap: number
}

export default function FileManager({
  id,createLocalUrl,
  items: initialItems = [],
  config: initialConfig = {},
  onChange,
  selected = false,
  onDelete,
  onDuplicateWidget,
  onCutWidget,
  onDeleteWidget,
  onDragStart,
  onDragMouseDown,
  onCommentWidget,
  hideTopButtons = false,
  commentHoverLock = false,
  allowExternalTextSelectionDuringDrag = false,
  initialState = null,
  onStateChange,
}: FileManagerProps) {
  // === STATE ===
  const [mounted, setMounted] = useState(false)
  const [items, setItems] = useState<FileSystemItem[]>(initialState?.items ?? initialItems)
  const [config, setConfig] = useState<FileManagerConfig>({
    ...DEFAULT_CONFIG,
    ...initialConfig,
    ...(initialState?.config ?? {}),
  })
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null) // null = root
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null) // For Shift+Click range selection
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [isHovering, setIsHovering] = useState(false)
  const [isButtonHovered, setIsButtonHovered] = useState(false)
  const [isFloatingHoverActive, setIsFloatingHoverActive] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [dragPreviewFiles, setDragPreviewFiles] = useState<string[]>([]) // Filenames for drag preview
  const [uploads, setUploads] = useState<UploadProgress[]>([])
  const [contextMenu, setContextMenu] = useState<ContextMenuState & { initialScrollY?: number }>({ show: false, x: 0, y: 0, targetId: null, targetType: null })
  const [colorPickerFolderId, setColorPickerFolderId] = useState<string | null>(null)
  const [tagPickerItemId, setTagPickerItemId] = useState<string | null>(null)
  const [showTagSubMenu, setShowTagSubMenu] = useState(false)

  // Lasso selection state
  const [lasso, setLasso] = useState<LassoState>({ isActive: false, startX: 0, startY: 0, currentX: 0, currentY: 0 })
  const lassoStartRef = useRef({ x: 0, y: 0 }) // Ref for synchronous access to start position
  const LASSO_TOP_OFFSET = 13
  const LASSO_BOTTOM_OFFSET = 18

  // Item drag state for repositioning
  const [itemDrag, setItemDrag] = useState<ItemDragState>({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
  const itemDragRef = useRef(itemDrag) // Ref for synchronous access in callbacks
  itemDragRef.current = itemDrag

  // Offset from grab point to item center (to simulate grabbing in the middle)
  const [grabToCenterOffset, setGrabToCenterOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })

  // Drag target slot is now ref-only (prevDragTargetSlotRef) - no re-render during drag

  // Current drag offset is managed via CSS vars for smoother dragging

  // Snapping animation state (item just dropped, animate to final position)
  const [snapAnimatingIds, setSnapAnimatingIds] = useState<Set<string>>(new Set())

  // Snap animation: stores the DROP position (absolute x, y) for smooth animation
  // After reorder, we calculate offset from new grid position to this drop position
  const [snapDropPosition, setSnapDropPosition] = useState<Record<string, { x: number; y: number }>>({})

  // Recently dropped items (to disable transition temporarily in list view)
  const [recentlyDroppedIds, setRecentlyDroppedIds] = useState<Set<string>>(new Set())

  // View mode: grid or list
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(initialState?.viewMode ?? 'grid')

  // Preview panel
  const [showPreview, setShowPreview] = useState(initialState?.showPreview ?? false)

  // Folder transition animation
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [transitionDirection, setTransitionDirection] = useState<'in' | 'out'>('in')
  const [transitionPhase, setTransitionPhase] = useState<'exit' | 'enter'>('exit')

  // Search
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchFocused, setIsSearchFocused] = useState(false)

  // Double-click detection via native click count on mousedown (dblclick event is consumed by
  // ProseMirror before it can reach React handlers, so we detect it in handleItemDragStart)
  const lastItemClickRef = useRef<{ itemId: string; time: number } | null>(null)

  // Sorting
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size' | 'type' | 'color' | 'tag'>(initialState?.sortBy ?? 'date')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(initialState?.sortDirection ?? 'asc')
  const [showSortDropdown, setShowSortDropdown] = useState(false)

  // Thumbnails (PDF first-page renders)
  const [pdfThumbnails, setPdfThumbnails] = useState<Record<string, string>>({})
  const pdfThumbInFlightRef = useRef<Set<string>>(new Set())

  // Clipboard (copy/cut)
  const [clipboardIds, setClipboardIds] = useState<string[]>([])
  const [clipboardIsCut, setClipboardIsCut] = useState(false)

  // Deleting items animation
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())

  // Storage error toast
  const [storageErrorToast, setStorageErrorToast] = useState<string | null>(null)
  const [widgetTooltip, setWidgetTooltip] = useState<WidgetTooltipState | null>(null)
  const [widgetTooltipPosition, setWidgetTooltipPosition] = useState<{ left: number; top: number } | null>(null)

  // Full preview modal
  const [fullPreviewFile, setFullPreviewFile] = useState<FileItem | null>(null)

  // Drop target refs (ref-only during drag to avoid re-renders)
  const prevDropTargetFolderIdRef = useRef<string | null>(null)
  const prevDragTargetSlotRef = useRef<{ index: number; type: 'folder' | 'file' } | null>(null)

  // Pending click item - for Windows-style behavior: click on multi-selected item should deselect others on mouseUp (if no drag)
  const [pendingClickItemId, setPendingClickItemId] = useState<string | null>(null)

  // Breadcrumb dropdown for collapsed middle folders
  const [showBreadcrumbDropdown, setShowBreadcrumbDropdown] = useState(false)

  // Container width for dynamic grid columns
  const [containerWidth, setContainerWidth] = useState(600)
  // Widget width for header control sizing (keeps header icons stable when preview panel toggles)
  const [headerWidth, setHeaderWidth] = useState(600)

  // === SETTINGS MODAL STATE ===
  const [showSettings, setShowSettings] = useState(false)
  const [isSettingsHovering, setIsSettingsHovering] = useState(false)
  const [settingsTitle, setSettingsTitle] = useState(config.title)
  const [settingsStorageGB, setSettingsStorageGB] = useState(Math.round(config.maxStorageBytes / (1024 * 1024 * 1024)))
  const [settingsDefaultView, setSettingsDefaultView] = useState<'grid' | 'list'>(viewMode)
  const [settingsPreviewDefault, setSettingsPreviewDefault] = useState(showPreview)

  // Background customization - SAVED state (applied to widget)
  const [bgColor, setBgColor] = useState(initialState?.bgColor ?? 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)') // Default gradient
  const [bgPresetId, setBgPresetId] = useState<string | null>(initialState?.bgPresetId ?? 'default') // Track which preset is active (for animations)
  const [bgImage, setBgImage] = useState<string | null>(initialState?.bgImage ?? null)
  const [bgPosition, setBgPosition] = useState(initialState?.bgPosition ?? { x: 50, y: 50 })
  const [bgZoom, setBgZoom] = useState(initialState?.bgZoom ?? 100)

  // Background customization - DRAFT state (only in settings modal, applied on save)
  const [settingsBgColor, setSettingsBgColor] = useState(initialState?.bgColor ?? 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)')
  const [settingsBgPresetId, setSettingsBgPresetId] = useState<string | null>(initialState?.bgPresetId ?? 'default')
  const [settingsBgImage, setSettingsBgImage] = useState<string | null>(initialState?.bgImage ?? null)
  const [settingsBgPosition, setSettingsBgPosition] = useState(initialState?.bgPosition ?? { x: 50, y: 50 })
  const [settingsBgZoom, setSettingsBgZoom] = useState(initialState?.bgZoom ?? 100)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  const [suppressGhostBorderVisual, setSuppressGhostBorderVisual] = useState(false)
  const [isGhostFadeOutActive, setIsGhostFadeOutActive] = useState(false)
  const [isLocalGhostSessionActive, setIsLocalGhostSessionActive] = useState(false)
  const [isExternalFileDragging, setIsExternalFileDragging] = useState(false)
  const [suppressHoverAfterDeselect, setSuppressHoverAfterDeselect] = useState(false)
  const dragGhostSessionActiveRef = useRef(false)
  const ghostFadeStartedForSessionRef = useRef(false)
  const ghostFadeOutTimerRef = useRef<number | null>(null)
  const ghostInstanceTokenRef = useRef(`fm-ghost-${Math.random().toString(36).slice(2)}`)
  const prevSelectedForHoverRef = useRef(false)
  const hoverRetentionStateRef = useRef({ isHovering: false, commentHoverLock: false, hasActiveFloatingHover: false })
  const suppressHoverAfterDeselectTimerRef = useRef<number | null>(null)
  const bgInputRef = useRef<HTMLInputElement>(null)

  // Stable callbacks for SettingsBgDropzone (prevent re-registration of dropzone listeners)
  const handleSettingsBgImageDrop = useCallback((dataUrl: string) => {
    setSettingsBgImage(dataUrl)
    setSettingsBgPosition({ x: 50, y: 50 })
    setSettingsBgZoom(120)
  }, [])

  const handleSettingsBgImageDelete = useCallback(() => {
    setSettingsBgImage(null)
    setSettingsBgPosition({ x: 50, y: 50 })
    setSettingsBgZoom(100)
  }, [])

  const handleSettingsBgClickUpload = useCallback(() => {
    const now = Date.now()
    ;(window as any).__csSuppressWidgetSelectionUntil = now + 1500
    ;(window as any).__csSuppressToolbarAfterFileManagerDragUntil = now + 1500
    bgInputRef.current?.click()
  }, [])

  // Undo/Redo stacks (using refs to avoid re-renders on history changes)
  const undoStackRef = useRef<FileSystemItem[][]>([])
  const redoStackRef = useRef<FileSystemItem[][]>([])
  const MAX_HISTORY = 50

  const widgetRef = useRef<HTMLDivElement>(null)
  const widgetTooltipRef = useRef<HTMLDivElement>(null)
  const newFolderLabelRef = useRef<HTMLSpanElement>(null)
  const uploadLabelRef = useRef<HTMLSpanElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const searchInputContainerRef = useRef<HTMLDivElement>(null)
  const suppressTextSelectionUntilRef = useRef<number>(0)

  const hideWidgetTooltip = useCallback(() => {
    setWidgetTooltip(null)
    setWidgetTooltipPosition(null)
  }, [])

  const suppressEditorToolbarFromWidgetInteraction = useCallback((durationMs = 1200) => {
    const now = Date.now()
    ;(window as any).__csSuppressWidgetSelectionUntil = now + durationMs
    ;(window as any).__csSuppressToolbarAfterFileManagerDragUntil = now + durationMs
  }, [])

  const showWidgetTooltip = useCallback((anchorElement: HTMLElement, text: string, gap = 3) => {
    setWidgetTooltip({ text, anchorElement, gap })
  }, [])

  const showOverflowOnlyTooltip = useCallback((anchorElement: HTMLElement, labelElement: HTMLSpanElement | null, text: string) => {
    if (!labelElement) return
    const isTruncated = labelElement.scrollWidth > labelElement.clientWidth + 1
    if (isTruncated) {
      showWidgetTooltip(anchorElement, text)
    } else {
      hideWidgetTooltip()
    }
  }, [hideWidgetTooltip, showWidgetTooltip])

  useEffect(() => {
    const wrapper = widgetRef.current
    if (!wrapper) return

    const handleWidgetMouseDownCapture = (event: MouseEvent) => {
      const targetElement = event.target as HTMLElement | null
      const shouldSuppressSelection = !!targetElement?.closest(
        'input, textarea, select, button, a, [role="button"], [contenteditable="true"], [data-item-id], [data-drag-handle]'
      )

      if (shouldSuppressSelection) {
        suppressEditorToolbarFromWidgetInteraction(1200)
        suppressTextSelectionUntilRef.current = Date.now() + 1200
      }

      if (!isSearchFocused) return
      const target = event.target as Node | null
      if (!target) return
      if (searchInputContainerRef.current?.contains(target)) return

      searchInputRef.current?.blur()
      setIsSearchFocused(false)
      hideWidgetTooltip()
    }

    wrapper.addEventListener('mousedown', handleWidgetMouseDownCapture, true)
    return () => {
      wrapper.removeEventListener('mousedown', handleWidgetMouseDownCapture, true)
    }
  }, [isSearchFocused, hideWidgetTooltip, suppressEditorToolbarFromWidgetInteraction])

  useEffect(() => {
    const handleSelectStartCapture = (event: Event) => {
      if (allowExternalTextSelectionDuringDrag) return
      if (Date.now() > suppressTextSelectionUntilRef.current || !widgetRef.current?.contains(event.target as Node)) return
      const target = event.target as HTMLElement | null
      if (!target) return
      const isTextInputTarget = !!target.closest('input, textarea')
      if (!isTextInputTarget) {
        event.preventDefault()
      }
    }

    document.addEventListener('selectstart', handleSelectStartCapture, true)
    return () => {
      document.removeEventListener('selectstart', handleSelectStartCapture, true)
    }
  }, [allowExternalTextSelectionDuringDrag])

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

  useEffect(() => {
    const win = window as Window & { __csFileManagerGhostOwners?: Record<string, string> }
    if (!win.__csFileManagerGhostOwners) {
      win.__csFileManagerGhostOwners = {}
    }
    win.__csFileManagerGhostOwners[id] = ghostInstanceTokenRef.current

    const isGhostEventOwner = () => win.__csFileManagerGhostOwners?.[id] === ghostInstanceTokenRef.current

    const startGhostFadeOutWindow = (reason: string) => {
      if (ghostFadeStartedForSessionRef.current) {
        return
      }
      ;(window as any).__csSuppressFileManagerHoverUntil = Date.now() + 320
      ghostFadeStartedForSessionRef.current = true
      setSuppressGhostBorderVisual(true)
      setIsGhostFadeOutActive(true)
      if (ghostFadeOutTimerRef.current != null) {
        window.clearTimeout(ghostFadeOutTimerRef.current)
      }
      ghostFadeOutTimerRef.current = window.setTimeout(() => {
        ghostFadeOutTimerRef.current = null
        setIsGhostFadeOutActive(false)
      }, 170)
    }

    const isEventFromThisWidget = (event?: Event) => {
      const target = event?.target as Node | null
      if (!target) return false
      const host = widgetRef.current
      if (!host) return false
      return host.contains(target)
    }

    const handleDragStart = (event?: DragEvent) => {
      if (!isEventFromThisWidget(event)) return
      if (!isGhostEventOwner()) return
      ;(window as any).__csSuppressFileManagerHoverUntil = Date.now() + 320
      dragGhostSessionActiveRef.current = true
      setIsLocalGhostSessionActive(true)
      ghostFadeStartedForSessionRef.current = false
      if (ghostFadeOutTimerRef.current != null) {
        window.clearTimeout(ghostFadeOutTimerRef.current)
        ghostFadeOutTimerRef.current = null
      }
      setIsGhostFadeOutActive(false)
      setSuppressGhostBorderVisual(false)
    }

    const handleDragRelease = (event?: DragEvent) => {
      if (!isGhostEventOwner()) return
      if (!dragGhostSessionActiveRef.current) return
      ;(window as any).__csSuppressFileManagerHoverUntil = Date.now() + 320
      dragGhostSessionActiveRef.current = false
      setIsLocalGhostSessionActive(false)
      startGhostFadeOutWindow(event?.type ?? 'release')
    }

    const handleDragHoverLockChange = (event: Event) => {
      if (!isGhostEventOwner()) return
      const detail = (event as CustomEvent<{ locked?: boolean; unlockAt?: number }>).detail
      if (!detail) return
      const unlockAt = Number(detail.unlockAt ?? 0)
      if (!dragGhostSessionActiveRef.current) {
        return
      }
      if (unlockAt > Date.now()) {
        startGhostFadeOutWindow('hover-lock-release')
      }
    }

    window.addEventListener('dragstart', handleDragStart, true)
    window.addEventListener('drop', handleDragRelease, true)
    window.addEventListener('dragend', handleDragRelease, true)
    window.addEventListener('cs-drag-hover-lock-change', handleDragHoverLockChange)

    return () => {
      window.removeEventListener('dragstart', handleDragStart, true)
      window.removeEventListener('drop', handleDragRelease, true)
      window.removeEventListener('dragend', handleDragRelease, true)
      window.removeEventListener('cs-drag-hover-lock-change', handleDragHoverLockChange)
      if (win.__csFileManagerGhostOwners?.[id] === ghostInstanceTokenRef.current) {
        delete win.__csFileManagerGhostOwners[id]
      }
      if (ghostFadeOutTimerRef.current != null) {
        window.clearTimeout(ghostFadeOutTimerRef.current)
        ghostFadeOutTimerRef.current = null
      }
    }
  }, [id])

  // Track widget width for header controls (independent from desktop/preview pane width)
  useEffect(() => {
    const container = widgetRef.current
    if (!container) return

    const updateWidth = () => {
      setHeaderWidth(container.clientWidth)
    }

    updateWidth()

    const observer = new ResizeObserver(updateWidth)
    observer.observe(container)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const handleFileDragEnter = (event: DragEvent) => {
      if (!event.dataTransfer?.types?.includes('Files')) return
      setIsExternalFileDragging(true)
      ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1500
    }

    const handleFileDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types?.includes('Files')) return
      setIsExternalFileDragging(true)
      ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1500
    }

    const handleFileDragEnd = () => {
      setIsExternalFileDragging(false)
      ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 250
    }

    window.addEventListener('dragenter', handleFileDragEnter, true)
    window.addEventListener('dragover', handleFileDragOver, true)
    window.addEventListener('drop', handleFileDragEnd, true)
    window.addEventListener('dragend', handleFileDragEnd, true)

    return () => {
      window.removeEventListener('dragenter', handleFileDragEnter, true)
      window.removeEventListener('dragover', handleFileDragOver, true)
      window.removeEventListener('drop', handleFileDragEnd, true)
      window.removeEventListener('dragend', handleFileDragEnd, true)
    }
  }, [])

  useEffect(() => {
    if (!widgetTooltip || !mounted) {
      setWidgetTooltipPosition(null)
      return
    }

    const updateTooltipPosition = () => {
      const tooltipElement = widgetTooltipRef.current
      const anchorElement = widgetTooltip.anchorElement
      if (!tooltipElement || !anchorElement) return

      const anchorRect = anchorElement.getBoundingClientRect()
      const tooltipRect = tooltipElement.getBoundingClientRect()
      const viewportPadding = 8

      let left = anchorRect.left + (anchorRect.width - tooltipRect.width) / 2
      left = Math.max(viewportPadding, Math.min(left, window.innerWidth - tooltipRect.width - viewportPadding))

      let top = anchorRect.top - tooltipRect.height - widgetTooltip.gap
      top = Math.max(viewportPadding, top)

      setWidgetTooltipPosition((previous) => {
        if (previous && previous.left === left && previous.top === top) {
          return previous
        }
        return { left, top }
      })
    }

    const animationFrameId = window.requestAnimationFrame(updateTooltipPosition)
    window.addEventListener('resize', updateTooltipPosition)
    window.addEventListener('scroll', updateTooltipPosition, true)

    return () => {
      window.cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', updateTooltipPosition)
      window.removeEventListener('scroll', updateTooltipPosition, true)
    }
  }, [mounted, widgetTooltip])

  // Extend hover zone to left margin (so user can reach drag handle)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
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
      const wrapper = widgetRef.current?.closest('.filemanager-wrapper') as HTMLElement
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
    if (isGlobalDragHoverLocked) {
      setIsHovering(false)
      return
    }
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return
    if (commentHoverLock) {
      setIsHovering(true)
      return
    }

    const wrapper = widgetRef.current?.closest('.filemanager-wrapper') as HTMLElement | null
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

  const desktopRef = useRef<HTMLDivElement>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)
  const contextMenuAnchorRef = useRef<{ x: number; y: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const editInputRef = useRef<HTMLInputElement>(null)
  const lassoScrollRef = useRef<{ interval: ReturnType<typeof setInterval> | null; speed: number; direction: 'up' | 'down' | null }>({
    interval: null,
    speed: 0,
    direction: null
  })
  const itemDragScrollRef = useRef<{ interval: ReturnType<typeof setInterval> | null; speed: number; direction: 'up' | 'down' | null }>({
    interval: null,
    speed: 0,
    direction: null
  })
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const scrollbarUpdateRafRef = useRef<number | null>(null)
  const scrollbarOverlayRef = useRef<HTMLDivElement | null>(null)
  const scrollbarThumbRef = useRef<HTMLDivElement | null>(null)
  const lassoRectRef = useRef<HTMLDivElement | null>(null)
  const lassoCurrentRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const dragDropTargetRafRef = useRef<number | null>(null)
  const pendingDropTargetRef = useRef<{ x: number; y: number } | null>(null)
  const dragOffsetRafRef = useRef<number | null>(null)
  const pendingDragOffsetRef = useRef<{ x: number; y: number } | null>(null)
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const lassoSelectionRafRef = useRef<number | null>(null)
  const pendingLassoSelectionRef = useRef<{ x: number; y: number; contentInsetTop: number } | null>(null)

  // === DOM-BASED DRAG VISUALS (zero React re-renders during drag) ===
  const gridDropIndicatorRef = useRef<HTMLDivElement | null>(null)
  const listDropIndicatorRef = useRef<HTMLDivElement | null>(null)
  const prevHighlightedFolderElRef = useRef<HTMLElement | null>(null)
  const viewModeRef = useRef(viewMode)
  viewModeRef.current = viewMode
  const sortedItemsRef = useRef<FileSystemItem[]>([])
  // sortedItemsRef updated inline below sortedItems computation

  const updateLassoRectVisual = useCallback((currentX: number, currentY: number) => {
    const lassoRectEl = lassoRectRef.current
    if (!lassoRectEl) return

    const startX = lassoStartRef.current.x
    const startY = lassoStartRef.current.y
    const desktop = desktopRef.current
    if (viewModeRef.current === 'list' && desktop) {
      const leftInset = SPACING.lg
      const rightInset = SPACING.lg + 4
      lassoRectEl.style.left = `${desktop.scrollLeft + leftInset}px`
      lassoRectEl.style.top = `${Math.min(startY, currentY)}px`
      lassoRectEl.style.width = `${Math.max(0, desktop.clientWidth - leftInset - rightInset)}px`
      lassoRectEl.style.height = `${Math.abs(currentY - startY)}px`
      return
    }

    lassoRectEl.style.left = `${Math.min(startX, currentX)}px`
    lassoRectEl.style.top = `${Math.min(startY, currentY)}px`
    lassoRectEl.style.width = `${Math.abs(currentX - startX)}px`
    lassoRectEl.style.height = `${Math.abs(currentY - startY)}px`
  }, [])

  const LASSO_LEFT_EDGE_INSET_PX = 0
  const LASSO_RIGHT_EDGE_INSET_PX = 0

  const clampLassoXToDesktop = useCallback((clientX: number) => {
    const desktop = desktopRef.current
    if (!desktop) return clientX

    const desktopRect = desktop.getBoundingClientRect()

    const widgetRect = widgetRef.current?.getBoundingClientRect()
    const relativeX = clientX - desktopRect.left
    const minViewportXRaw = widgetRect ? widgetRect.left + LASSO_LEFT_EDGE_INSET_PX : desktopRect.left + LASSO_LEFT_EDGE_INSET_PX
    const minViewportX = Math.round(minViewportXRaw)
    const minRelativeX = minViewportX - desktopRect.left
    const maxRelativeX = Math.max(minRelativeX, desktop.clientWidth - 1 - LASSO_RIGHT_EDGE_INSET_PX)
    const clampedRelativeX = Math.max(minRelativeX, Math.min(relativeX, maxRelativeX))
    const clampedX = desktop.scrollLeft + clampedRelativeX

    return clampedX
  }, [LASSO_LEFT_EDGE_INSET_PX, LASSO_RIGHT_EDGE_INSET_PX])

  const scheduleDropTargetUpdate = useCallback((clientX: number, clientY: number) => {
    pendingDropTargetRef.current = { x: clientX, y: clientY }
    if (dragDropTargetRafRef.current !== null) return
    dragDropTargetRafRef.current = requestAnimationFrame(() => {
      dragDropTargetRafRef.current = null
      const pending = pendingDropTargetRef.current
      if (!pending) return
      updateDropTargetsRef.current?.(pending.x, pending.y)
    })
  }, [])

  const applyDragCssOffset = useCallback((x: number, y: number) => {
    dragOffsetRef.current = { x, y }
    const host = widgetRef.current
    if (!host) return
    host.style.setProperty('--fm-drag-x', `${x}px`)
    host.style.setProperty('--fm-drag-y', `${y}px`)
  }, [])

  const scheduleDragOffsetUpdate = useCallback((x: number, y: number) => {
    pendingDragOffsetRef.current = { x, y }
    if (dragOffsetRafRef.current !== null) return
    dragOffsetRafRef.current = requestAnimationFrame(() => {
      dragOffsetRafRef.current = null
      const pending = pendingDragOffsetRef.current
      if (!pending) return
      applyDragCssOffset(pending.x, pending.y)
    })
  }, [applyDragCssOffset])

  // === DOM-BASED DRAG VISUALS ===
  // All visual feedback (item shifts, indicators, folder highlight) is done via direct DOM
  // manipulation to avoid React re-renders during drag. This makes DnD smooth even with many items.

  const applyDragVisualsToDOM = useCallback(() => {
    const desktop = desktopRef.current
    if (!desktop) return

    const slot = prevDragTargetSlotRef.current
    const folderId = prevDropTargetFolderIdRef.current
    const drag = itemDragRef.current
    const isGrid = viewModeRef.current === 'grid'

    // === FOLDER HIGHLIGHT ===
    const prevEl = prevHighlightedFolderElRef.current
    if (prevEl) {
      prevEl.style.background = ''
      prevEl.style.border = ''
      prevEl.style.boxShadow = ''
      prevEl.style.zIndex = ''
      prevHighlightedFolderElRef.current = null
    }
    if (folderId) {
      const folderEl = desktop.querySelector(`[data-item-id="${folderId}"]`) as HTMLElement | null
      if (folderEl) {
        folderEl.style.background = COLORS.dropZoneActive
        folderEl.style.border = `2px solid ${COLORS.dropZoneBorder}`
        folderEl.style.boxShadow = '0 8px 24px rgba(44, 47, 46, 0.2)'
        folderEl.style.zIndex = '10'
        prevHighlightedFolderElRef.current = folderEl
      }
    }

    // === GRID VIEW: INDICATOR + ITEM SHIFTS ===
    if (isGrid) {
      const indicatorEl = gridDropIndicatorRef.current
      const { cellWidth, cellHeight, columns, offsetX } = gridLayoutRef.current
      const sorted = sortedItemsRef.current

      if (drag.isDragging && slot && !folderId && sorted.length > 0) {
        // Compute drag shift data
        const draggedIndices = drag.draggedIds
          .map(id => sorted.findIndex(i => i.id === id))
          .filter(idx => idx !== -1)
          .sort((a, b) => a - b)

        if (draggedIndices.length > 0) {
          const draggedIdSet = new Set(drag.draggedIds)
          const firstDraggedIndex = draggedIndices[0]
          const lastDraggedIndex = draggedIndices[draggedIndices.length - 1]
          const dragCount = draggedIndices.length
          const draggedItemsBeforeTarget = draggedIndices.filter(idx => idx < slot.index).length
          const effectiveTarget = slot.index - draggedItemsBeforeTarget

          // Position indicator (skip if would be a no-op)
          const isNoOp = effectiveTarget === firstDraggedIndex ||
            (slot.index >= firstDraggedIndex && slot.index <= lastDraggedIndex + 1)

          if (indicatorEl) {
            if (isNoOp) {
              indicatorEl.style.display = 'none'
            } else {
              let visualIdx = slot.index
              if (slot.index > firstDraggedIndex) {
                visualIdx = slot.index - draggedIndices.length
              }
              indicatorEl.style.display = 'block'
              indicatorEl.style.left = `${offsetX + (visualIdx % columns) * cellWidth}px`
              indicatorEl.style.top = `${Math.floor(visualIdx / columns) * cellHeight}px`
            }
          }

          // Shift non-dragged item positions
          // Pre-compute cumulative "dragged items before index i"
          const draggedBeforeArr = new Array(sorted.length).fill(0)
          let count = 0
          for (let i = 0; i < sorted.length; i++) {
            draggedBeforeArr[i] = count
            if (draggedIdSet.has(sorted[i].id)) count++
          }

          const itemEls = desktop.querySelectorAll('[data-item-index]')
          itemEls.forEach(el => {
            const htmlEl = el as HTMLElement
            const idx = parseInt(htmlEl.getAttribute('data-item-index') || '0', 10)
            const itemId = htmlEl.getAttribute('data-item-id') || ''
            if (draggedIdSet.has(itemId)) return // Don't shift dragged items

            let vIdx = idx
            if (effectiveTarget !== firstDraggedIndex) {
              const draggedBefore = draggedBeforeArr[idx]
              const idxWithout = idx - draggedBefore
              if (effectiveTarget <= idxWithout) {
                vIdx = idx + dragCount - draggedBefore
              } else {
                vIdx = idxWithout
              }
            }

            htmlEl.style.left = `${offsetX + (vIdx % columns) * cellWidth}px`
            htmlEl.style.top = `${Math.floor(vIdx / columns) * cellHeight}px`
          })
        } else {
          if (indicatorEl) indicatorEl.style.display = 'none'
        }
      } else {
        // No active drag slot → hide indicator, reset positions
        if (indicatorEl) indicatorEl.style.display = 'none'
        // Reset shifted items to static positions
        const sorted = sortedItemsRef.current
        const { cellWidth, cellHeight, columns, offsetX } = gridLayoutRef.current
        const itemEls = desktop.querySelectorAll('[data-item-index]')
        itemEls.forEach(el => {
          const htmlEl = el as HTMLElement
          const idx = parseInt(htmlEl.getAttribute('data-item-index') || '0', 10)
          htmlEl.style.left = `${offsetX + (idx % columns) * cellWidth}px`
          htmlEl.style.top = `${Math.floor(idx / columns) * cellHeight}px`
        })
      }
    }

    // === LIST VIEW: PLACEHOLDER + ITEM SHIFTS ===
    if (!isGrid) {
      const indicatorEl = listDropIndicatorRef.current
      if (indicatorEl) {
        if (drag.isDragging && slot && !folderId) {
          // Position placeholder at the correct row (measured from DOM for accuracy)
          const listContainer = desktop.querySelector('[data-list-items]') as HTMLElement | null
          if (listContainer) {
            const rowEls = Array.from(listContainer.querySelectorAll('[data-list-row-index]')) as HTMLElement[]
            const items = Array.from(listContainer.querySelectorAll('[data-item-id]')) as HTMLElement[]

            // Hide placeholder when insertion would be a no-op
            const sorted = sortedItemsRef.current
            const draggedIndices = drag.draggedIds
              .map(id => sorted.findIndex(i => i.id === id))
              .filter(idx => idx !== -1)
              .sort((a, b) => a - b)

            if (draggedIndices.length === 0) {
              indicatorEl.style.display = 'none'
              items.forEach(el => {
                const itemId = el.getAttribute('data-item-id') || ''
                if (!drag.draggedIds.includes(itemId)) {
                  el.style.transform = ''
                }
              })
              return
            }

            const firstDraggedIndex = draggedIndices[0]
            const lastDraggedIndex = draggedIndices[draggedIndices.length - 1]
            const dragCount = draggedIndices.length
            const draggedIdSet = new Set(drag.draggedIds)
            const draggedItemsBeforeTarget = draggedIndices.filter(idx => idx < slot.index).length
            const effectiveTarget = slot.index - draggedItemsBeforeTarget
            const isNoOp = effectiveTarget === firstDraggedIndex ||
              (slot.index >= firstDraggedIndex && slot.index <= lastDraggedIndex + 1)

            if (isNoOp) {
              indicatorEl.style.display = 'none'
              items.forEach(el => {
                const itemId = el.getAttribute('data-item-id') || ''
                if (!draggedIdSet.has(itemId)) {
                  el.style.transform = ''
                }
              })
              return
            }

            // Shift non-dragged list rows to create actual visual space (same logic as grid view)
            // Use stable row offsets (wrapper flow positions) to avoid jitter from transformed rect measurements.
            const containerRect = listContainer.getBoundingClientRect()
            const tops = rowEls.length === items.length
              ? rowEls.map(row => row.offsetTop)
              : items.map(el => el.getBoundingClientRect().top - containerRect.top)
            const draggedBeforeArr = new Array(sorted.length).fill(0)
            let count = 0
            for (let i = 0; i < sorted.length; i++) {
              draggedBeforeArr[i] = count
              if (draggedIdSet.has(sorted[i].id)) count++
            }

            items.forEach((el, idx) => {
              const itemId = el.getAttribute('data-item-id') || ''
              if (draggedIdSet.has(itemId)) return

              let visualIdx = idx
              if (effectiveTarget !== firstDraggedIndex) {
                const draggedBefore = draggedBeforeArr[idx]
                const idxWithoutDragged = idx - draggedBefore
                if (effectiveTarget <= idxWithoutDragged) {
                  visualIdx = idx + dragCount - draggedBefore
                } else {
                  visualIdx = idxWithoutDragged
                }
              }

              if (visualIdx >= 0 && visualIdx < tops.length) {
                const deltaY = tops[visualIdx] - tops[idx]
                el.style.transform = Math.abs(deltaY) > 0.5 ? `translateY(${deltaY}px)` : ''
              } else {
                el.style.transform = ''
              }
            })

            // Placeholder position should match visual insert index (not raw slot index)
            let visualInsertIndex = slot.index
            if (slot.index > firstDraggedIndex) {
              visualInsertIndex = slot.index - draggedIndices.length
            }
            visualInsertIndex = Math.max(0, Math.min(items.length, visualInsertIndex))

            if (visualInsertIndex < items.length) {
              const targetItem = items[visualInsertIndex]
              const itemRect = targetItem.getBoundingClientRect()
              indicatorEl.style.display = 'block'
              indicatorEl.style.top = `${tops[visualInsertIndex]}px`
              indicatorEl.style.height = `${Math.max(28, itemRect.height)}px`
            } else if (items.length > 0) {
              // After last item
              const lastItem = items[items.length - 1]
              const lastRect = lastItem.getBoundingClientRect()
              const rowHeight = Math.max(28, lastRect.height)
              indicatorEl.style.display = 'block'
              const lastTop = tops[tops.length - 1] ?? 0
              indicatorEl.style.top = `${lastTop + rowHeight + 1}px`
              indicatorEl.style.height = `${rowHeight}px`
            } else {
              indicatorEl.style.display = 'none'
            }
          } else {
            indicatorEl.style.display = 'none'
          }
        } else {
          indicatorEl.style.display = 'none'
          const listContainer = desktop.querySelector('[data-list-items]') as HTMLElement | null
          if (listContainer) {
            const items = listContainer.querySelectorAll('[data-item-id]')
            const draggedIdSet = new Set(drag.draggedIds)
            items.forEach(el => {
              const htmlEl = el as HTMLElement
              const itemId = htmlEl.getAttribute('data-item-id') || ''
              if (!drag.isDragging || !draggedIdSet.has(itemId)) {
                htmlEl.style.transform = ''
              }
            })
          }
        }
      }
    }
  }, [])

  const clearDragVisualsFromDOM = useCallback(() => {
    // Clear folder highlight
    if (prevHighlightedFolderElRef.current) {
      prevHighlightedFolderElRef.current.style.background = ''
      prevHighlightedFolderElRef.current.style.border = ''
      prevHighlightedFolderElRef.current.style.boxShadow = ''
      prevHighlightedFolderElRef.current.style.zIndex = ''
      prevHighlightedFolderElRef.current = null
    }
    // Hide indicators
    if (gridDropIndicatorRef.current) gridDropIndicatorRef.current.style.display = 'none'
    if (listDropIndicatorRef.current) listDropIndicatorRef.current.style.display = 'none'

    // Reset grid item positions to static (disable transitions first to avoid animation)
    const desktop = desktopRef.current
    if (desktop) {
      const itemEls = desktop.querySelectorAll('[data-item-index]')
      itemEls.forEach(el => {
        const htmlEl = el as HTMLElement
        htmlEl.style.transition = 'none'
      })
      // Force reflow so transition:none takes effect
      desktop.offsetHeight // eslint-disable-line @typescript-eslint/no-unused-expressions
      const sorted = sortedItemsRef.current
      const { cellWidth, cellHeight, columns, offsetX } = gridLayoutRef.current
      itemEls.forEach(el => {
        const htmlEl = el as HTMLElement
        const idx = parseInt(htmlEl.getAttribute('data-item-index') || '0', 10)
        htmlEl.style.left = `${offsetX + (idx % columns) * cellWidth}px`
        htmlEl.style.top = `${Math.floor(idx / columns) * cellHeight}px`
      })
      // Re-enable transitions after a frame
      requestAnimationFrame(() => {
        itemEls.forEach(el => {
          (el as HTMLElement).style.transition = ''
        })
      })

      // Reset any list view row shifts
      const listContainer = desktop.querySelector('[data-list-items]') as HTMLElement | null
      if (listContainer) {
        const listItems = listContainer.querySelectorAll('[data-item-id]')
        listItems.forEach(el => {
          (el as HTMLElement).style.transform = ''
        })
      }
    }
  }, [])

  const clearPageCursor = useCallback(() => {
    const activeElement = document.activeElement as HTMLElement | null
    if (activeElement?.closest('.tiptap-editor, [contenteditable="true"]')) {
      activeElement.blur()
    }

    const selection = window.getSelection()
    if (selection && selection.rangeCount > 0) {
      selection.removeAllRanges()
    }
  }, [])

  const logDoubleClickDebug = useCallback((_stage: string, _extra?: Record<string, unknown>) => {
    // legacy no-op: keep call sites stable while old dblclick debug logging is removed
  }, [])

  const updateDesktopScrollbar = useCallback(() => {
    const el = desktopRef.current
    if (!el) return
    const overlayEl = scrollbarOverlayRef.current
    const thumbEl = scrollbarThumbRef.current
    if (!overlayEl || !thumbEl) return

    const { scrollTop, scrollHeight, clientHeight } = el
    const computedStyle = window.getComputedStyle(el)
    const trackInsetTop = Math.max(0, (Number.parseFloat(computedStyle.paddingTop) || 0) - 10)
    const trackInsetBottom = Math.max(0, (Number.parseFloat(computedStyle.paddingBottom) || 0) - 10)
    const trackNudgeTop = 1
    const trackNudgeBottom = 8
    const trackTop = Math.max(0, el.offsetTop + trackInsetTop - trackNudgeTop)
    const trackHeight = Math.max(0, clientHeight - trackInsetTop - trackInsetBottom + trackNudgeTop + trackNudgeBottom)
    const hasOverflow = scrollHeight > clientHeight + 1

    if (!hasOverflow || trackHeight <= 0) {
      overlayEl.style.display = 'none'
      return
    }

    const minThumbHeight = 18
    const thumbHeight = Math.max(minThumbHeight, (clientHeight / scrollHeight) * trackHeight)
    const maxThumbTop = Math.max(0, trackHeight - thumbHeight)
    const scrollRange = Math.max(0, scrollHeight - clientHeight)
    const clampedScrollTop = Math.max(0, Math.min(scrollTop, scrollRange))
    const scrollProgress = scrollRange === 0 ? 0 : clampedScrollTop / scrollRange
    const thumbTop = Math.max(0, Math.min(maxThumbTop, scrollProgress * maxThumbTop))

    overlayEl.style.display = 'block'
    overlayEl.style.top = `${trackTop}px`
    overlayEl.style.height = `${trackHeight}px`
    thumbEl.style.height = `${thumbHeight}px`
    thumbEl.style.transform = `translateY(${thumbTop}px)`
  }, [])

  // === COMPUTED ===
  // Keep icon/cell sizing stable when preview panel toggles by using full widget width
  // instead of desktop pane width (which shrinks/expands with preview).
  const responsiveScaleSourceWidth = headerWidth || containerWidth
  const responsiveScale = responsiveScaleSourceWidth <= 420 ? 0.78 : responsiveScaleSourceWidth <= 560 ? 0.88 : 1
  const baseGridSize = GRID_SIZES[config.gridSize]
  const gridSize = useMemo(() => {
    if (responsiveScale >= 1) return baseGridSize
    return {
      ...baseGridSize,
      cellWidth: Math.max(88, Math.round(baseGridSize.cellWidth * responsiveScale)),
      cellHeight: Math.max(94, Math.round(baseGridSize.cellHeight * responsiveScale)),
      iconSize: Math.max(26, Math.round(baseGridSize.iconSize * responsiveScale)),
      fontSize: Math.max(10, Math.round(baseGridSize.fontSize * responsiveScale)),
    }
  }, [baseGridSize, responsiveScale])
  const headerResponsiveWidth = headerWidth || containerWidth
  const compactHeader = headerResponsiveWidth <= 510
  const iconActions = headerResponsiveWidth <= 375
  const listColumnsTemplate = containerWidth <= 420 ? '1fr 58px 72px' : containerWidth <= 520 ? '1fr 72px 92px' : '1fr 100px 140px'
  const headerControlHeight = headerResponsiveWidth <= 520 ? 20 : 22
  const compactButtonSize = headerResponsiveWidth <= 520 ? { width: 20, height: headerControlHeight, icon: 9 } : { width: 22, height: headerControlHeight, icon: 10 }
  const actionButtonIconSize = headerResponsiveWidth <= 520 ? 9 : 10
  const actionButtonFontSize = headerResponsiveWidth <= 520 ? 9 : 10
  const actionButtonMaxWidth = headerResponsiveWidth <= 420 ? 78 : headerResponsiveWidth <= 520 ? 94 : 124
  const searchInputBaseWidth = containerWidth <= 420 ? 70 : containerWidth <= 520 ? 82 : 100

  // Grid gaps - horizontal and vertical spacing between cells
  const GRID_GAP_H = SPACING.md // 8px horizontal
  const GRID_GAP_V = 0 // No vertical gap between rows

  // Dynamic columns based on container width
  const gridColumns = Math.max(1, Math.floor(containerWidth / (gridSize.cellWidth + GRID_GAP_H)))

  // Calculate horizontal offset to center the grid (floor to avoid subpixel shifts)
  const gridTotalWidth = gridColumns * (gridSize.cellWidth + GRID_GAP_H) - GRID_GAP_H
  const gridOffsetX = Math.floor(Math.max(0, (containerWidth - gridTotalWidth - SPACING.lg * 2) / 2))

  // Stable refs for grid layout params (used by DOM-based drag visuals)
  const gridLayoutRef = useRef({ cellWidth: 0, cellHeight: 0, columns: 0, offsetX: 0 })
  gridLayoutRef.current = {
    cellWidth: gridSize.cellWidth + SPACING.md,
    cellHeight: gridSize.cellHeight + GRID_GAP_V,
    columns: gridColumns,
    offsetX: gridOffsetX,
  }

  // Get items in current folder
  const currentItems = items.filter(item => item.parentId === currentFolderId)

  // Helper to get the path string for an item (for search results)
  const getItemPathString = (item: FileSystemItem): string => {
    const pathParts: string[] = []
    let parentId = item.parentId
    while (parentId) {
      const parent = items.find(i => i.id === parentId) as FolderItem | undefined
      if (parent) {
        pathParts.unshift(parent.name)
        parentId = parent.parentId
      } else {
        break
      }
    }
    return pathParts.length > 0 ? pathParts.join(' / ') : ''
  }

  // Pre-computed items-by-id map for O(1) lookups (avoids O(n) items.find inside hot paths)
  const itemsById = useMemo(() => {
    const map = new Map<string, FileSystemItem>()
    for (const item of items) {
      map.set(item.id, item)
    }
    return map
  }, [items])

  // Filter by search query - search ALL items recursively when query exists
  const filteredItems = searchQuery.trim()
    ? items.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : currentItems

  // Sort function - uses manual order if set, otherwise falls back to sortBy
  const sortItems = <T extends FileSystemItem>(itemsToSort: T[]): T[] => {
    return [...itemsToSort].sort((a, b) => {
      // If both have manual order, use that first
      if (a.order !== undefined && b.order !== undefined) {
        return a.order - b.order
      }
      // If only one has order, it comes first
      if (a.order !== undefined) return -1
      if (b.order !== undefined) return 1

      // Fall back to sortBy
      let comparison = 0

      // Define color order for sorting (folders only)
      const colorOrder = ['black', 'blue', 'green', 'yellow', 'peach', 'purple', 'pink', 'red']
      // Define tag order for sorting
      const tagOrder = ['ausstehend', 'in-bearbeitung', 'fertig']

      switch (sortBy) {
        case 'name':
          // Use natural sort so "Folder (2)" comes before "Folder (10)"
          comparison = a.name.localeCompare(b.name, 'de', { numeric: true, sensitivity: 'base' })
          break
        case 'date':
          // asc = oldest first (earliest date), desc = newest first (latest date)
          comparison = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
          break
        case 'size':
          const sizeA = a.type === 'file' ? (a as FileItem).size : 0
          const sizeB = b.type === 'file' ? (b as FileItem).size : 0
          comparison = sizeB - sizeA
          break
        case 'type':
          if (a.type === 'file' && b.type === 'file') {
            comparison = (a as FileItem).mimeType.localeCompare((b as FileItem).mimeType)
          }
          break
        case 'color':
          // Sort by color - items with color first, then by color order
          // Items without color go to the end
          const getColorIndex = (item: FileSystemItem) => {
            const itemColor = item.type === 'folder'
              ? (item as FolderItem).color
              : (item as FileItem).color
            if (!itemColor) return colorOrder.length + 1 // No color = last
            return colorOrder.indexOf(itemColor)
          }
          comparison = getColorIndex(a) - getColorIndex(b)
          break
        case 'tag':
          // Sort by first tag, items without tags go to the end
          const getTagIndex = (item: FileSystemItem) => {
            const tags = item.tags || []
            if (tags.length === 0) return tagOrder.length + 1
            // Find the lowest index tag
            const indices = tags.map(t => tagOrder.indexOf(t)).filter(i => i >= 0)
            return indices.length > 0 ? Math.min(...indices) : tagOrder.length
          }
          comparison = getTagIndex(a) - getTagIndex(b)
          break
      }

      return sortDirection === 'asc' ? comparison : -comparison
    })
  }

  // Sort all items together (folders and files mixed based on sort criteria)
  const sortedItems = useMemo(() => sortItems(filteredItems), [filteredItems, sortBy, sortDirection])
  sortedItemsRef.current = sortedItems

  // Also keep separate lists for backwards compatibility with some code paths
  const folders = sortedItems.filter(item => item.type === 'folder') as FolderItem[]
  const files = sortedItems.filter(item => item.type === 'file') as FileItem[]

  const applyLassoSelection = useCallback((x: number, y: number, contentInsetTop: number) => {
    if (viewMode === 'list') {
      const desktop = desktopRef.current
      if (!desktop) return

      const lassoTop = Math.min(lassoStartRef.current.y, y)
      const lassoBottom = Math.max(lassoStartRef.current.y, y)
      const containerRect = desktop.getBoundingClientRect()
      const scrollTop = desktop.scrollTop || 0
      const newSelected = new Set<string>()

      sortedItems.forEach((item) => {
        const itemEl = desktop.querySelector(`[data-item-id="${item.id}"]`) as HTMLElement | null
        if (!itemEl) return

        const itemRect = itemEl.getBoundingClientRect()
        const itemTop = itemRect.top - containerRect.top + scrollTop
        const itemBottom = itemRect.bottom - containerRect.top + scrollTop

        if (lassoBottom > itemTop && lassoTop < itemBottom) {
          newSelected.add(item.id)
        }
      })

      setSelectedIds(prev => {
        if (prev.size === newSelected.size) {
          let unchanged = true
          prev.forEach(id => {
            if (!newSelected.has(id)) unchanged = false
          })
          if (unchanged) return prev
        }
        return newSelected
      })
      return
    }

    const DESKTOP_PADDING_TOP = contentInsetTop
    const DESKTOP_PADDING_LEFT = SPACING.lg
    const lassoLeft = Math.min(lassoStartRef.current.x, x) - DESKTOP_PADDING_LEFT
    const lassoRight = Math.max(lassoStartRef.current.x, x) - DESKTOP_PADDING_LEFT
    const lassoTop = Math.min(lassoStartRef.current.y, y) - DESKTOP_PADDING_TOP
    const lassoBottom = Math.max(lassoStartRef.current.y, y) - DESKTOP_PADDING_TOP

    const newSelected = new Set<string>()

    sortedItems.forEach((item, index) => {
      const pos = item.position || {
        x: gridOffsetX + (index % gridColumns) * (gridSize.cellWidth + SPACING.md),
        y: Math.floor(index / gridColumns) * (gridSize.cellHeight + GRID_GAP_V)
      }

      const itemLeft = pos.x
      const itemRight = pos.x + gridSize.cellWidth
      const itemTop = pos.y
      const itemBottom = pos.y + gridSize.cellHeight

      if (itemRight > lassoLeft && itemLeft < lassoRight &&
          itemBottom > lassoTop && itemTop < lassoBottom) {
        newSelected.add(item.id)
      }
    })

    setSelectedIds(prev => {
      if (prev.size === newSelected.size) {
        let unchanged = true
        prev.forEach(id => {
          if (!newSelected.has(id)) unchanged = false
        })
        if (unchanged) return prev
      }
      return newSelected
    })
  }, [sortedItems, gridOffsetX, gridColumns, gridSize, viewMode])

  const scheduleLassoSelectionUpdate = useCallback((x: number, y: number, contentInsetTop: number) => {
    pendingLassoSelectionRef.current = { x, y, contentInsetTop }
    if (lassoSelectionRafRef.current !== null) return
    lassoSelectionRafRef.current = requestAnimationFrame(() => {
      lassoSelectionRafRef.current = null
      const pending = pendingLassoSelectionRef.current
      if (!pending) return
      applyLassoSelection(pending.x, pending.y, pending.contentInsetTop)
    })
  }, [applyLassoSelection])

  // Calculate required height for grid container (all items together)
  const gridTotalRows = Math.ceil(sortedItems.length / gridColumns)
  const gridRequiredHeight = gridTotalRows * (gridSize.cellHeight + GRID_GAP_V)

  const isPdfFile = (mimeType: string) => mimeType === 'application/pdf'

  const createPdfThumbnail = useCallback(async (url: string, targetPx: number) => {
    const pdfjsLib: any = await import('pdfjs-dist/legacy/build/pdf.mjs')
    pdfjsLib.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
    const loadingTask = pdfjsLib.getDocument({ url })
    const pdf = await loadingTask.promise
    const page = await pdf.getPage(1)

    const baseViewport = page.getViewport({ scale: 1 })
    const scale = ((targetPx || 56) * 2) / baseViewport.width
    const viewport = page.getViewport({ scale })

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No canvas context')

    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    await page.render({ canvasContext: ctx, viewport }).promise
    const dataUrl = canvas.toDataURL('image/png')

    try { page.cleanup?.() } catch {}
    try { pdf.cleanup?.() } catch {}
    return dataUrl
  }, [])

  // Prevent background scroll when settings modal is open
  useEffect(() => {
    if (showSettings) {
      const originalOverflow = document.body.style.overflow
      const originalPaddingRight = document.body.style.paddingRight
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

      document.body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`
        document.documentElement.style.setProperty('--scrollbar-compensation', `${scrollbarWidth}px`)
      }

      return () => {
        document.body.style.overflow = originalOverflow
        document.body.style.paddingRight = originalPaddingRight
        document.documentElement.style.setProperty('--scrollbar-compensation', '0px')
      }
    }
  }, [showSettings])

  // ESC key to close settings modal
  useEffect(() => {
    if (!showSettings) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSettings(false)
        setIsHovering(false)
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        // Don't close if focus is on an input or textarea
        const target = e.target as HTMLElement
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
        setShowSettings(false)
        setIsHovering(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showSettings])

  // Clear selection when clicking outside widget
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      // Don't clear if clicking inside the widget
      if (widgetRef.current?.contains(e.target as Node) || contextMenuRef.current?.contains(e.target as Node)) return
      // Don't clear if there's no selection
      if (selectedIds.size === 0) return
      // Clear selection
      setSelectedIds(new Set())
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [selectedIds.size])

  // Track container width for dynamic grid columns
  useEffect(() => {
    const container = desktopRef.current
    if (!container) return

    const updateWidth = () => {
      setContainerWidth(container.clientWidth)
    }

    updateWidth() // Initial measurement

    const observer = new ResizeObserver(updateWidth)
    observer.observe(container)

    return () => observer.disconnect()
  }, [])

  // Generate missing PDF thumbnails for current folder
  useEffect(() => {
    const pdfFiles = files.filter(f => isPdfFile(f.mimeType) && !!f.url && !f.thumbnailUrl)
    if (pdfFiles.length === 0) return

    let cancelled = false
    pdfFiles.forEach((f) => {
      if (pdfThumbnails[f.id]) return
      if (pdfThumbInFlightRef.current.has(f.id)) return
      if (!f.url) return

      pdfThumbInFlightRef.current.add(f.id)
      createPdfThumbnail(f.url, gridSize.iconSize)
        .then((dataUrl) => {
          if (cancelled) return
          setPdfThumbnails(prev => (prev[f.id] ? prev : { ...prev, [f.id]: dataUrl }))
        })
        .catch(() => {})
        .finally(() => {
          pdfThumbInFlightRef.current.delete(f.id)
        })
    })

    return () => {
      cancelled = true
    }
  }, [files, pdfThumbnails, createPdfThumbnail, gridSize.iconSize])

  // Highlight matching text in search results
  const highlightMatch = (text: string, query: string) => {
    if (!query.trim()) return text
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    const parts = text.split(regex)
    return parts.map((part, i) =>
      regex.test(part) ? (
        <span key={i} style={{ background: '#EDE026', borderRadius: 2, padding: '0 1px' }}>{part}</span>
      ) : part
    )
  }

  // Calculate total storage used
  const totalStorageUsed = items
    .filter(item => item.type === 'file')
    .reduce((acc, item) => acc + (item as FileItem).size, 0)


  // Breadcrumb path
  const getBreadcrumbPath = (): FolderItem[] => {
    const path: FolderItem[] = []
    let folderId = currentFolderId
    while (folderId) {
      const folder = items.find(item => item.id === folderId) as FolderItem | undefined
      if (folder) {
        path.unshift(folder)
        folderId = folder.parentId
      } else {
        break
      }
    }
    return path
  }

  const breadcrumbPath = getBreadcrumbPath()

  // === UNDO/REDO ===

  // Save current state to undo stack
  const saveToHistory = useCallback(() => {
    undoStackRef.current.push([...items])
    if (undoStackRef.current.length > MAX_HISTORY) {
      undoStackRef.current.shift()
    }
    // Clear redo stack when new action is performed
    redoStackRef.current = []
  }, [items])

  // Undo last action
  const undo = useCallback(() => {
    if (undoStackRef.current.length === 0) return

    const previousState = undoStackRef.current.pop()!
    redoStackRef.current.push([...items])
    setItems(previousState)
    onChange?.(previousState)
  }, [items, onChange])

  // Redo last undone action
  const redo = useCallback(() => {
    if (redoStackRef.current.length === 0) return

    const nextState = redoStackRef.current.pop()!
    undoStackRef.current.push([...items])
    setItems(nextState)
    onChange?.(nextState)
  }, [items, onChange])

  // === HANDLERS ===

  // Helper: Get unique name by appending (1), (2), etc. if name already exists
  const getUniqueName = useCallback((baseName: string, parentId: string | null, excludeId?: string): string => {
    // Get all items in the same folder (excluding the item being renamed)
    const siblings = items.filter(item =>
      item.parentId === parentId && item.id !== excludeId
    )
    const siblingNames = new Set(siblings.map(item => item.name.toLowerCase()))

    // If name is unique, return as-is
    if (!siblingNames.has(baseName.toLowerCase())) {
      return baseName
    }

    // Extract base name and extension for files
    const lastDotIndex = baseName.lastIndexOf('.')
    const hasExtension = lastDotIndex > 0
    const nameWithoutExt = hasExtension ? baseName.slice(0, lastDotIndex) : baseName
    const extension = hasExtension ? baseName.slice(lastDotIndex) : ''

    // Check if name already ends with (n) pattern
    const existingNumberMatch = nameWithoutExt.match(/^(.+?)\s*\((\d+)\)$/)
    const cleanBaseName = existingNumberMatch ? existingNumberMatch[1] : nameWithoutExt

    // Find the next available number
    let counter = 1
    let newName = `${cleanBaseName} (${counter})${extension}`
    while (siblingNames.has(newName.toLowerCase())) {
      counter++
      newName = `${cleanBaseName} (${counter})${extension}`
    }

    return newName
  }, [items])

  // Create new folder
  const createFolder = useCallback(() => {
    saveToHistory() // Save state before mutation
    const uniqueName = getUniqueName('New folder', currentFolderId)
    const newFolder: FolderItem = {
      id: `folder-${Date.now()}`,
      name: uniqueName,
      type: 'folder',
      parentId: currentFolderId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const newItems = [...items, newFolder]
    setItems(newItems)
    onChange?.(newItems)
    setSelectedIds(new Set([newFolder.id]))
    setLastSelectedId(newFolder.id)
    setEditingId(null)
    setEditingName('')
  }, [items, currentFolderId, onChange, saveToHistory, getUniqueName])

  // Delete item with fly-out animation
  const deleteItem = useCallback((itemId: string) => {
    // Get all IDs to delete (including descendants)
    const getDescendantIds = (parentId: string): string[] => {
      const children = items.filter(item => item.parentId === parentId)
      return children.flatMap(child => [child.id, ...getDescendantIds(child.id)])
    }
    const idsToDelete = new Set([itemId, ...getDescendantIds(itemId)])

    // Start fly-out animation
    setDeletingIds(prev => new Set([...prev, ...idsToDelete]))

    // After animation completes, actually delete
    setTimeout(() => {
      saveToHistory() // Save state before mutation
      setItems(prevItems => {
        const newItems = prevItems.filter(item => !idsToDelete.has(item.id))
        onChange?.(newItems)
        return newItems
      })

      // Clear from selectedIds and deletingIds
      setSelectedIds(prev => {
        const next = new Set(prev)
        idsToDelete.forEach(id => next.delete(id))
        return next
      })
      setDeletingIds(prev => {
        const next = new Set(prev)
        idsToDelete.forEach(id => next.delete(id))
        return next
      })
    }, 300) // Match animation duration
  }, [items, onChange, saveToHistory])

  // Rename item
  const startRename = useCallback((itemId: string) => {
    const item = items.find(i => i.id === itemId)
    if (item) {
      setEditingId(itemId)
      setEditingName(item.name)
    }
  }, [items])

  const confirmRename = useCallback(() => {
    if (!editingId || !editingName.trim()) {
      setEditingId(null)
      return
    }

    // Get the item being renamed to find its parentId
    const itemBeingRenamed = items.find(item => item.id === editingId)
    if (!itemBeingRenamed) {
      setEditingId(null)
      return
    }

    // Get unique name (exclude current item from duplicate check)
    const cleanName = editingName.trim().replace(/[\\/]/g, '_')
    if (cleanName === '.' || cleanName === '..') { setEditingId(null); return }
    const uniqueName = getUniqueName(cleanName, itemBeingRenamed.parentId, editingId)

    saveToHistory() // Save state before mutation
    const newItems = items.map(item =>
      item.id === editingId
        ? { ...item, name: uniqueName }
        : item
    )
    setItems(newItems)
    onChange?.(newItems)
    setEditingId(null)
    setEditingName('')
  }, [editingId, editingName, items, onChange, saveToHistory, getUniqueName])

  // Download file
  const downloadFile = useCallback((fileId: string) => {
    const file = items.find(item => item.id === fileId && item.type === 'file') as FileItem | undefined
    if (!file?.url) return

    // Create a temporary link and trigger download
    const link = document.createElement('a')
    link.href = file.url
    link.download = file.name
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }, [items])

  // Download folder as ZIP
  const downloadFolder = useCallback(async (folderId: string) => {
    const folder = items.find(item => item.id === folderId && item.type === 'folder') as FolderItem | undefined
    if (!folder) return

    const zip = new JSZip()

    // Recursively add files to zip with folder structure
    const addFilesToZip = async (parentId: string, zipFolder: JSZip, basePath: string = '') => {
      const childItems = items.filter(item => item.parentId === parentId)

      for (const item of childItems) {
        if (item.type === 'file') {
          const file = item as FileItem
          if (file.url) {
            try {
              // Read the local blob for this folder archive.
              const response = await fetch(file.url)
              const blob = await response.blob()
              // Add to zip with relative path
              zipFolder.file(file.name, blob)
            } catch (error) { throw error }
          }
        } else if (item.type === 'folder') {
          // Create subfolder in zip and recurse
          const subFolder = zipFolder.folder(item.name)
          if (subFolder) {
            await addFilesToZip(item.id, subFolder, basePath + item.name + '/')
          }
        }
      }
    }

    // Start adding files from the folder
    try {
      await addFilesToZip(folderId, zip)
      const blob = await zip.generateAsync({ type: 'blob' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${folder.name}.zip`
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    } catch {
      setStorageErrorToast("Could not export this folder. Check the files and try again.")
      setTimeout(()=>setStorageErrorToast(null),3500)
    }
  }, [items])

  // Open folder with animation
  const openFolder = useCallback((folderId: string) => {
    // Phase 1: Exit animation (slide left + fade out)
    setTransitionDirection('in')
    setTransitionPhase('exit')
    setIsTransitioning(true)

    // Phase 2: Change folder and start enter animation
    setTimeout(() => {
      setCurrentFolderId(folderId)
      setSelectedIds(new Set())
      setTransitionPhase('enter')

      // Phase 3: End transition
      setTimeout(() => {
        setIsTransitioning(false)
      }, 120)
    }, 100)
  }, [])

  useEffect(() => {
    const handleForcedItemDoubleClick = (event: Event) => {
      const detail = (event as CustomEvent<{ widgetId?: string; itemId?: string }>).detail
      if (!detail || detail.widgetId !== id || !detail.itemId) return

      const item = items.find(i => i.id === detail.itemId)
      logDoubleClickDebug('forced-item-dblclick', {
        widgetId: detail.widgetId,
        itemId: detail.itemId,
        itemType: item?.type ?? null,
      })
      if (!item) return

      suppressEditorToolbarFromWidgetInteraction(900)
      suppressTextSelectionUntilRef.current = Date.now() + 900
      const selection = window.getSelection?.()
      if (selection && selection.rangeCount > 0) {
        selection.removeAllRanges()
      }

      if (item.type === 'folder') {
        setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
        openFolder(item.id)
      } else {
        downloadFile(item.id)
      }
      clearPageCursor()
      requestAnimationFrame(() => clearPageCursor())
    }

    window.addEventListener('cs:filemanager-item-dblclick', handleForcedItemDoubleClick as EventListener)
    return () => {
      window.removeEventListener('cs:filemanager-item-dblclick', handleForcedItemDoubleClick as EventListener)
    }
  }, [id, items, openFolder, downloadFile, clearPageCursor, logDoubleClickDebug, suppressEditorToolbarFromWidgetInteraction])

  // Navigate to folder in breadcrumb with animation (going back)
  const navigateToFolder = useCallback((folderId: string | null) => {
    // Skip animation if already at target folder
    if (currentFolderId === folderId) return

    // Phase 1: Exit animation (slide right + fade out)
    setTransitionDirection('out')
    setTransitionPhase('exit')
    setIsTransitioning(true)

    // Phase 2: Change folder and start enter animation
    setTimeout(() => {
      setCurrentFolderId(folderId)
      setSelectedIds(new Set())
      setTransitionPhase('enter')

      // Phase 3: End transition
      setTimeout(() => {
        setIsTransitioning(false)
      }, 120)
    }, 100)
  }, [currentFolderId])

  // Select item
  const selectItem = useCallback((itemId: string, event: React.MouseEvent) => {
    if (event.ctrlKey || event.metaKey) {
      // Toggle selection
      setSelectedIds(prev => {
        const next = new Set(prev)
        if (next.has(itemId)) {
          next.delete(itemId)
        } else {
          next.add(itemId)
        }
        return next
      })
    } else {
      // Single select
      setSelectedIds(new Set([itemId]))
    }
  }, [])

  // === LASSO SELECTION ===
  const handleLassoStart = useCallback((e: React.MouseEvent) => {
    // Only start lasso if clicking on empty space (not on an item)
    if ((e.target as HTMLElement).closest('[data-item-id]')) return
    if (e.button !== 0) return // Only left click

    const rect = desktopRef.current?.getBoundingClientRect()
    if (!rect || !desktopRef.current) return

    const widgetRect = widgetRef.current?.getBoundingClientRect()
    const minViewportXRaw = widgetRect ? widgetRect.left + LASSO_LEFT_EDGE_INSET_PX : rect.left + LASSO_LEFT_EDGE_INSET_PX
    const minViewportX = Math.round(minViewportXRaw)
    const minX = desktopRef.current.scrollLeft + (minViewportX - rect.left)
    const maxX = desktopRef.current.scrollLeft + Math.max(minX, desktopRef.current.clientWidth - 1 - LASSO_RIGHT_EDGE_INSET_PX)

    const computedStyle = window.getComputedStyle(desktopRef.current)
    const contentInsetTop = Math.max(0, (Number.parseFloat(computedStyle.paddingTop) || 56) - LASSO_TOP_OFFSET)
    const contentInsetBottom = Math.max(0, (Number.parseFloat(computedStyle.paddingBottom) || 56) - LASSO_BOTTOM_OFFSET)

    const x = clampLassoXToDesktop(e.clientX)
    const rawY = e.clientY - rect.top + (desktopRef.current?.scrollTop || 0)
    const minY = (desktopRef.current?.scrollTop || 0) + contentInsetTop
    const maxY = (desktopRef.current?.scrollTop || 0) + desktopRef.current.clientHeight - contentInsetBottom
    const y = Math.max(minY, Math.min(rawY, maxY))

    lassoStartRef.current = { x, y } // Store in ref for synchronous access
    lassoCurrentRef.current = { x, y }
    setLasso({ isActive: true, startX: x, startY: y, currentX: x, currentY: y })
    requestAnimationFrame(() => updateLassoRectVisual(x, y))
    setSelectedIds(new Set()) // Clear selection when starting lasso
  }, [updateLassoRectVisual, clampLassoXToDesktop, LASSO_LEFT_EDGE_INSET_PX, LASSO_RIGHT_EDGE_INSET_PX])

  const handleLassoMove = useCallback((e: React.MouseEvent) => {
    if (!lasso.isActive) return

    const rect = desktopRef.current?.getBoundingClientRect()
    if (!rect || !desktopRef.current) return

    const x = clampLassoXToDesktop(e.clientX)
    const y = e.clientY - rect.top + (desktopRef.current?.scrollTop || 0)

    // === AUTO-SCROLL when near edges ===
    const SCROLL_ZONE = 40 // px from edge to trigger scroll
    const MAX_SCROLL_SPEED = 15 // max px per frame
    const mouseY = e.clientY - rect.top // relative to container viewport

    let scrollDirection: 'up' | 'down' | null = null
    let scrollSpeed = 0

    if (mouseY < SCROLL_ZONE && desktopRef.current.scrollTop > 0) {
      // Near top edge - scroll up
      scrollDirection = 'up'
      scrollSpeed = Math.round(MAX_SCROLL_SPEED * (1 - mouseY / SCROLL_ZONE))
    } else if (mouseY > rect.height - SCROLL_ZONE) {
      // Near bottom edge - scroll down
      const maxScroll = desktopRef.current.scrollHeight - desktopRef.current.clientHeight
      if (desktopRef.current.scrollTop < maxScroll) {
        scrollDirection = 'down'
        scrollSpeed = Math.round(MAX_SCROLL_SPEED * (1 - (rect.height - mouseY) / SCROLL_ZONE))
      }
    }

    // Start/stop/update auto-scroll
    if (scrollDirection && scrollSpeed > 0) {
      if (!lassoScrollRef.current.interval || lassoScrollRef.current.direction !== scrollDirection) {
        // Clear existing interval
        if (lassoScrollRef.current.interval) {
          clearInterval(lassoScrollRef.current.interval)
        }
        // Start new scroll interval
        lassoScrollRef.current.direction = scrollDirection
        lassoScrollRef.current.speed = scrollSpeed
        lassoScrollRef.current.interval = setInterval(() => {
          if (desktopRef.current) {
            const delta = lassoScrollRef.current.direction === 'up' ? -lassoScrollRef.current.speed : lassoScrollRef.current.speed
            desktopRef.current.scrollTop += delta
          }
        }, 16) // ~60fps
      } else {
        // Update speed
        lassoScrollRef.current.speed = scrollSpeed
      }
    } else {
      // Stop scrolling
      if (lassoScrollRef.current.interval) {
        clearInterval(lassoScrollRef.current.interval)
        lassoScrollRef.current.interval = null
        lassoScrollRef.current.direction = null
      }
    }

    // Calculate lasso bounds using current lasso state
    // Find items that intersect with lasso
    const newSelected = new Set<string>()

    // Lasso bounds in container coordinates (with scroll offset already included)
    const lassoLeft = Math.min(lassoStartRef.current.x, x)
    const lassoRight = Math.max(lassoStartRef.current.x, x)
    const lassoTop = Math.min(lassoStartRef.current.y, y)
    const lassoBottom = Math.max(lassoStartRef.current.y, y)

    if (viewMode === 'list') {
      // List view: get item positions from DOM and check vertical overlap
      const containerRect = desktopRef.current?.getBoundingClientRect()
      const scrollTop = desktopRef.current?.scrollTop || 0

      if (containerRect) {
        sortedItems.forEach((item) => {
          const itemEl = desktopRef.current?.querySelector(`[data-item-id="${item.id}"]`) as HTMLElement
          if (itemEl) {
            const itemRect = itemEl.getBoundingClientRect()

            // Convert item screen coords to container coords (same as lasso coords)
            const itemTop = itemRect.top - containerRect.top + scrollTop
            const itemBottom = itemRect.bottom - containerRect.top + scrollTop

            const overlaps = lassoBottom > itemTop && lassoTop < itemBottom

            // Vertical overlap check only (ignore horizontal for list view)
            if (overlaps) {
              newSelected.add(item.id)
            }
          }
        })
      }
    } else {
      // Grid view: use calculated positions
      const lassoLeft = Math.min(lassoStartRef.current.x, x)
      const lassoRight = Math.max(lassoStartRef.current.x, x)
      const lassoTop = Math.min(lassoStartRef.current.y, y)
      const lassoBottom = Math.max(lassoStartRef.current.y, y)

      const DESKTOP_PADDING_TOP = 52
      const DESKTOP_PADDING_LEFT = SPACING.lg
      const gridLassoLeft = lassoLeft - DESKTOP_PADDING_LEFT
      const gridLassoRight = lassoRight - DESKTOP_PADDING_LEFT
      const gridLassoTop = lassoTop - DESKTOP_PADDING_TOP
      const gridLassoBottom = lassoBottom - DESKTOP_PADDING_TOP

      sortedItems.forEach((item, index) => {
        const pos = item.position || {
          x: gridOffsetX + (index % gridColumns) * (gridSize.cellWidth + SPACING.md),
          y: Math.floor(index / gridColumns) * (gridSize.cellHeight + GRID_GAP_V)
        }

        const itemLeft = pos.x
        const itemRight = pos.x + gridSize.cellWidth
        const itemTop = pos.y
        const itemBottom = pos.y + gridSize.cellHeight

        if (itemRight > gridLassoLeft && itemLeft < gridLassoRight &&
            itemBottom > gridLassoTop && itemTop < gridLassoBottom) {
          newSelected.add(item.id)
        }
      })
    }

    setSelectedIds(newSelected)
    setLasso(prev => ({ ...prev, currentX: x, currentY: y }))
  }, [lasso.isActive, sortedItems, gridSize, gridColumns, gridOffsetX, viewMode, clampLassoXToDesktop])

  const handleLassoEnd = useCallback(() => {
    ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1200
    ;(window as any).__csSuppressToolbarAfterFileManagerDragUntil = Date.now() + 900
    clearPageCursor()
    requestAnimationFrame(() => clearPageCursor())

    // Stop auto-scroll
    if (lassoScrollRef.current.interval) {
      clearInterval(lassoScrollRef.current.interval)
      lassoScrollRef.current.interval = null
      lassoScrollRef.current.direction = null
    }
    lassoCurrentRef.current = { x: 0, y: 0 }
    setLasso({ isActive: false, startX: 0, startY: 0, currentX: 0, currentY: 0 })
  }, [clearPageCursor])

  // === ITEM DRAG (repositioning) ===

  // Helper to get item position (considering default grid position)
  const getItemPosition = useCallback((itemId: string) => {
    const item = items.find(i => i.id === itemId)
    if (!item) return { x: 0, y: 0 }
    if (item.position) return item.position

    // Calculate default position based on index in sortedItems (all items together)
    const currentItemsInFolder = sortItems(items.filter(i => i.parentId === currentFolderId))
    const index = currentItemsInFolder.findIndex(i => i.id === itemId)

    return {
      x: (index % gridColumns) * (gridSize.cellWidth + SPACING.md),
      y: Math.floor(index / gridColumns) * (gridSize.cellHeight + GRID_GAP_V)
    }
  }, [items, currentFolderId, gridSize, gridColumns])

  const handleItemDragStart = useCallback((e: React.MouseEvent, itemId: string) => {
    if (e.button !== 0) return // Only left click
    e.preventDefault()
    e.stopPropagation()

    // Double-click detection: use native click count from MouseEvent detail.
    // 1 = first click, 2 = second click (double-click), 3 = triple-click, etc.
    const nativeClickCount = (e.nativeEvent as MouseEvent).detail ?? 0
    const reactClickCount = e.detail ?? 0
    const clickCount = Math.max(nativeClickCount, reactClickCount, 1)
    const now = Date.now()
    const lastClick = lastItemClickRef.current
    const isRapidSameItemSecondClick = !!(lastClick && lastClick.itemId === itemId && now - lastClick.time <= 450)
    const isDoubleClick = clickCount >= 2 || isRapidSameItemSecondClick
    lastItemClickRef.current = isDoubleClick ? null : { itemId, time: now }
    logDoubleClickDebug('handleItemDragStart', {
      itemId,
      isDoubleClick,
      clickCount,
      nativeClickCount,
      reactClickCount,
      eventType: e.type,
      eventButton: e.button,
      eventButtons: e.buttons,
      eventTimeStamp: Number.isFinite(e.timeStamp) ? Math.round(e.timeStamp) : null,
      isRapidSameItemSecondClick,
      lastClickAge: lastClick ? now - lastClick.time : null,
      lastClickId: lastClick?.itemId ?? null,
    })

    if (isDoubleClick) {
      suppressEditorToolbarFromWidgetInteraction(900)
      suppressTextSelectionUntilRef.current = Date.now() + 900
      const selection = window.getSelection?.()
      if (selection && selection.rangeCount > 0) {
        selection.removeAllRanges()
      }

      const item = items.find(i => i.id === itemId)
      if (item?.type === 'folder') {
        setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
        openFolder(itemId)
      } else if (item) {
        downloadFile(itemId)
      }
      clearPageCursor()
      requestAnimationFrame(() => clearPageCursor())
      return
    }

    // If editing, confirm rename and don't start drag
    if (editingId) {
      confirmRename()
      return
    }

    // === SELECTION LOGIC (Windows-style) ===
    let newSelectedIds: Set<string>
    let draggedIds: string[]

    if (e.shiftKey && lastSelectedId) {
      // Shift+Click: Select range from last selected to clicked item
      const currentItemsInFolder = sortedItems
      const lastIndex = currentItemsInFolder.findIndex(i => i.id === lastSelectedId)
      const currentIndex = currentItemsInFolder.findIndex(i => i.id === itemId)

      if (lastIndex !== -1 && currentIndex !== -1) {
        const startIndex = Math.min(lastIndex, currentIndex)
        const endIndex = Math.max(lastIndex, currentIndex)
        const rangeIds = currentItemsInFolder.slice(startIndex, endIndex + 1).map(i => i.id)

        // If Ctrl is also held, add to existing selection
        if (e.ctrlKey || e.metaKey) {
          newSelectedIds = new Set([...selectedIds, ...rangeIds])
        } else {
          newSelectedIds = new Set(rangeIds)
        }
      } else {
        newSelectedIds = new Set([itemId])
      }
      draggedIds = Array.from(newSelectedIds)
      setSelectedIds(newSelectedIds)
    } else if (e.ctrlKey || e.metaKey) {
      // Ctrl+Click: Toggle individual item
      newSelectedIds = new Set(selectedIds)
      if (newSelectedIds.has(itemId)) {
        newSelectedIds.delete(itemId)
      } else {
        newSelectedIds.add(itemId)
      }
      draggedIds = Array.from(newSelectedIds)
      setSelectedIds(newSelectedIds)
      setLastSelectedId(itemId) // Update anchor for Shift+Click
    } else {
      // Normal click
      if (!selectedIds.has(itemId)) {
        // Item not selected - select only this one
        draggedIds = [itemId]
        setSelectedIds(new Set([itemId]))
        setLastSelectedId(itemId)
        setPendingClickItemId(null)
      } else if (selectedIds.size === 1) {
        // Item already selected alone - just keep it selected (rename via F2 or context menu)
        draggedIds = [itemId]
        setPendingClickItemId(null)
      } else {
        // Item is part of multi-selection - keep all selected items for dragging
        // But mark this item as pending: if no drag occurs, select only this item on mouseUp
        draggedIds = Array.from(selectedIds)
        setPendingClickItemId(itemId)
      }
    }

    // Calculate offset from grab point to item center
    // This allows us to simulate "grabbing in the middle" regardless of where user clicks
    const rect = desktopRef.current?.getBoundingClientRect()
    if (rect) {
      if (viewMode === 'grid') {
        const DESKTOP_PADDING_TOP = 52
        const DESKTOP_PADDING_LEFT = SPACING.lg
        const cellWidth = gridSize.cellWidth + SPACING.md
        const cellHeight = gridSize.cellHeight + GRID_GAP_V

        // Find item's position in grid
        const currentItemsInFolder = sortedItems
        const index = currentItemsInFolder.findIndex(i => i.id === itemId)
        if (index !== -1) {
          // Calculate item center position (in container coordinates)
          const itemCenterX = DESKTOP_PADDING_LEFT + gridOffsetX + (index % gridColumns) * cellWidth + gridSize.cellWidth / 2
          const itemCenterY = DESKTOP_PADDING_TOP + Math.floor(index / gridColumns) * cellHeight + gridSize.cellHeight / 2

          // Mouse position relative to container
          const mouseX = e.clientX - rect.left + (desktopRef.current?.scrollLeft || 0)
          const mouseY = e.clientY - rect.top + (desktopRef.current?.scrollTop || 0)

          // Offset from mouse to item center
          setGrabToCenterOffset({
            x: itemCenterX - mouseX,
            y: itemCenterY - mouseY
          })
        }
      } else {
        // List view: no grab offset needed - cursor directly determines insertion point
        setGrabToCenterOffset({ x: 0, y: 0 })
      }
    }

    const newDragState = {
      isDragging: false, // Don't start dragging yet - wait for actual movement
      draggedIds,
      startX: e.clientX,
      startY: e.clientY,
      startScrollTop: desktopRef.current?.scrollTop || 0,
      offsetX: 0,
      offsetY: 0,
    }
    // Update ref immediately for synchronous access in move handler
    itemDragRef.current = newDragState
    setItemDrag(newDragState)
    applyDragCssOffset(0, 0)
  }, [selectedIds, gridSize, gridColumns, gridOffsetX, sortedItems, viewMode, editingId, confirmRename, lastSelectedId, applyDragCssOffset, items, openFolder, downloadFile, clearPageCursor, logDoubleClickDebug])

  // Helper function to calculate drop targets based on mouse position
  const updateDropTargetsRef = useRef<((clientX: number, clientY: number) => void) | null>(null)
  const updateDropTargets = useCallback((clientX: number, clientY: number) => {
    const drag = itemDragRef.current
    if (!drag.isDragging || drag.draggedIds.length === 0) return

    const rect = desktopRef.current?.getBoundingClientRect()
    if (!rect) return

    const cellWidth = gridSize.cellWidth + SPACING.md
    const cellHeight = gridSize.cellHeight + GRID_GAP_V
    const allItemsInFolder = sortedItems

    const DESKTOP_PADDING_TOP = 52
    const DESKTOP_PADDING_LEFT = SPACING.lg
    const currentScrollTop = desktopRef.current?.scrollTop || 0

    // Mouse position for drop TARGET calculation and HOVER detection
    // Use currentScrollTop for accurate positioning during auto-scroll
    const actualMouseX = clientX - rect.left + (desktopRef.current?.scrollLeft || 0) - DESKTOP_PADDING_LEFT
    const baseMouseY = clientY - rect.top + currentScrollTop - DESKTOP_PADDING_TOP

    // Apply grab offset for target slot calculation
    const mouseX = viewMode === 'grid' ? actualMouseX + grabToCenterOffset.x : actualMouseX
    const mouseY = baseMouseY + grabToCenterOffset.y

    // For folder hover detection, use position without grab offset
    const hoverMouseY = baseMouseY

    // Helper to check if any dragged item is a folder that would cause circular reference
    const wouldCauseCircularRef = (targetFolderId: string): boolean => {
      const isDescendant = (parentId: string, ancestorId: string): boolean => {
        const parent = itemsById.get(parentId)
        if (!parent) return false
        if (parent.parentId === ancestorId) return true
        if (parent.parentId) return isDescendant(parent.parentId, ancestorId)
        return false
      }

      return drag.draggedIds.some(draggedId => {
        const draggedItem = itemsById.get(draggedId)
        if (draggedItem?.type === 'folder') {
          return isDescendant(targetFolderId, draggedId)
        }
        return false
      })
    }

    // Find hovered folder for drop-into
    let hoveredFolderId: string | null = null

    if (viewMode === 'list') {
      // Use fixed row height - DOM measurement was unreliable during drag
      // Row = 6px padding top + ~24px content + 6px padding bottom + 1px gap = ~37px
      const LIST_ROW_HEIGHT = 37
      const LIST_HEADER_HEIGHT = 32

      // For folder hover detection, use raw cursor position (without grabToCenterOffset)
      // This ensures the folder highlights when cursor is actually over it
      const rawListY = (clientY - rect.top + currentScrollTop - DESKTOP_PADDING_TOP) - LIST_HEADER_HEIGHT
      const hoveredIndex = Math.floor(rawListY / LIST_ROW_HEIGHT)

      if (hoveredIndex >= 0 && hoveredIndex < allItemsInFolder.length) {
        const hoveredItem = allItemsInFolder[hoveredIndex]
        if (hoveredItem.type === 'folder' && !drag.draggedIds.includes(hoveredItem.id)) {
          const posInRow = (rawListY % LIST_ROW_HEIGHT) / LIST_ROW_HEIGHT
          // Wider range (0.15 to 0.85) makes it easier to hit the folder drop zone
          if (posInRow > 0.15 && posInRow < 0.85) {
            if (!wouldCauseCircularRef(hoveredItem.id)) {
              hoveredFolderId = hoveredItem.id
            }
          }
        }
      }
    } else {
      // Grid view - compute hovered cell directly from mouse position (O(1) instead of O(n))
      const col = Math.floor((mouseX - gridOffsetX) / cellWidth)
      const row = Math.floor(mouseY / cellHeight)
      if (col >= 0 && col < gridColumns && row >= 0) {
        const idx = row * gridColumns + col
        if (idx >= 0 && idx < allItemsInFolder.length) {
          const item = allItemsInFolder[idx]
          if (item.type === 'folder' && !drag.draggedIds.includes(item.id)) {
            const itemX = gridOffsetX + (idx % gridColumns) * cellWidth
            const itemY = row * cellHeight
            const dropZoneMargin = gridSize.cellWidth * 0.25
            const verticalMargin = gridSize.cellHeight * 0.25
            if (mouseX >= itemX + dropZoneMargin && mouseX <= itemX + gridSize.cellWidth - dropZoneMargin &&
                mouseY >= itemY + verticalMargin && mouseY <= itemY + gridSize.cellHeight - verticalMargin) {
              if (!wouldCauseCircularRef(item.id)) {
                hoveredFolderId = item.id
              }
            }
          }
        }
      }
    }

    const folderChanged = hoveredFolderId !== prevDropTargetFolderIdRef.current
    if (folderChanged) {
      prevDropTargetFolderIdRef.current = hoveredFolderId
    }

    // === Calculate target slot for visual feedback ===
    // Works for both single and multi-drag
    let slotChanged = false
    if (drag.draggedIds.length >= 1) {
      // For type, use the first dragged item's type
      const firstDraggedItem = itemsById.get(drag.draggedIds[0])
      if (firstDraggedItem) {
        if (hoveredFolderId) {
          if (prevDragTargetSlotRef.current !== null) {
            prevDragTargetSlotRef.current = null
            slotChanged = true
          }
        } else if (viewMode === 'list') {
          // List view: use DOM-measured row positions for accuracy
          const listContainer = desktopRef.current?.querySelector('[data-list-items]') as HTMLElement | null
          const listItems = listContainer?.querySelectorAll('[data-item-id]')
          let targetIndex = 0
          if (listItems && listItems.length > 0) {
            const listContainerRect = listContainer!.getBoundingClientRect()
            // Find the insertion point based on actual element mid-points
            for (let i = 0; i < listItems.length; i++) {
              const itemRect = listItems[i].getBoundingClientRect()
              const itemMidY = itemRect.top + itemRect.height / 2
              if (clientY < itemMidY) {
                targetIndex = i
                break
              }
              targetIndex = i + 1
            }
            targetIndex = Math.max(0, Math.min(allItemsInFolder.length, targetIndex))
          }

          const newSlot = { index: targetIndex, type: firstDraggedItem.type as 'folder' | 'file' }
          if (!prevDragTargetSlotRef.current || prevDragTargetSlotRef.current.index !== newSlot.index || prevDragTargetSlotRef.current.type !== newSlot.type) {
            prevDragTargetSlotRef.current = newSlot
            slotChanged = true
          }
        } else {
          const cellX = (mouseX - gridOffsetX) / cellWidth
          const cellY = mouseY / cellHeight

          const col = Math.floor(cellX)
          const row = Math.floor(Math.max(0, cellY))

          const isRightHalf = (cellX - col) > 0.4

          let targetIndex = row * gridColumns + col
          if (isRightHalf) {
            targetIndex += 1
          }

          targetIndex = Math.max(0, targetIndex)
          const clampedIndex = Math.min(allItemsInFolder.length, targetIndex)

          const newSlot = { index: clampedIndex, type: firstDraggedItem.type as 'folder' | 'file' }
          if (!prevDragTargetSlotRef.current || prevDragTargetSlotRef.current.index !== newSlot.index || prevDragTargetSlotRef.current.type !== newSlot.type) {
            prevDragTargetSlotRef.current = newSlot
            slotChanged = true
          }
        }
      }
    } else if (hoveredFolderId) {
      // Multi-drag over folder - clear slot indicator
      if (prevDragTargetSlotRef.current !== null) {
        prevDragTargetSlotRef.current = null
        slotChanged = true
      }
    }

    // Update DOM visuals directly (no React re-render)
    if (slotChanged || folderChanged) {
      applyDragVisualsToDOM()
    }
  }, [itemsById, gridSize, gridColumns, gridOffsetX, sortedItems, grabToCenterOffset, viewMode, applyDragVisualsToDOM])

  // Keep ref updated with latest updateDropTargets function
  useEffect(() => {
    updateDropTargetsRef.current = updateDropTargets
  }, [updateDropTargets])

  const handleItemDragMove = useCallback((e: React.MouseEvent) => {
    const drag = itemDragRef.current
    if (drag.draggedIds.length === 0) return

    // Track mouse position for global drag handler / auto-scroll loop.
    // Heavy drag computations run in the document-level handler.
    lastMousePosRef.current = { x: e.clientX, y: e.clientY }
  }, [])

  const handleItemDragEnd = useCallback(() => {
    const endedRealDrag = !!itemDragRef.current.isDragging
    if (endedRealDrag) {
      ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1200
      ;(window as any).__csSuppressToolbarAfterFileManagerDragUntil = Date.now() + 900
      clearPageCursor()
      requestAnimationFrame(() => clearPageCursor())
    }

    // Read drop targets from refs (not React state - avoids stale closures)
    const finalDropTargetFolderId = prevDropTargetFolderIdRef.current
    const finalDragTargetSlot = prevDragTargetSlotRef.current

    // Clear DOM visuals immediately
    clearDragVisualsFromDOM()

    // Reset drop target refs
    prevDropTargetFolderIdRef.current = null
    prevDragTargetSlotRef.current = null

    // Clear auto-scroll interval
    if (itemDragScrollRef.current.interval) {
      clearInterval(itemDragScrollRef.current.interval)
      itemDragScrollRef.current.interval = null
      itemDragScrollRef.current.direction = null
      itemDragScrollRef.current.speed = 0
    }

    // Handle click without drag (pending click for deselection)
    if (!itemDrag.isDragging && pendingClickItemId) {
      // Just a click on multi-selected item - select only this item
      setSelectedIds(new Set([pendingClickItemId]))
      setLastSelectedId(pendingClickItemId)
      setPendingClickItemId(null)
      applyDragCssOffset(0, 0)
      setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
      return
    }

    // If not dragging and no pending click, just reset
    if (!itemDrag.isDragging) {
      setPendingClickItemId(null)
      setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
      return
    }

    setPendingClickItemId(null)

    // Check if dropped on a folder
    if (finalDropTargetFolderId) {
      // Check if trying to drop a folder into its own descendant (circular reference)
      const isDescendantOf = (parentId: string, ancestorId: string): boolean => {
        const parent = items.find(i => i.id === parentId)
        if (!parent) return false
        if (parent.parentId === ancestorId) return true
        if (parent.parentId) return isDescendantOf(parent.parentId, ancestorId)
        return false
      }

      const hasCircularRef = itemDrag.draggedIds.some(draggedId => {
        const item = items.find(i => i.id === draggedId)
        if (item?.type !== 'folder') return false
        return draggedId === finalDropTargetFolderId || isDescendantOf(finalDropTargetFolderId, draggedId)
      })

      if (hasCircularRef) {
        // Can't drop folder into itself or its descendants
        applyDragCssOffset(0, 0)
        setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
        return
      }

      // Move dragged items to the target folder
      saveToHistory()
      setItems(prev => {
        // Track names already in target folder and new names being moved there
        const existingNames = new Set(
          prev.filter(i => i.parentId === finalDropTargetFolderId).map(i => i.name.toLowerCase())
        )

        // Helper to get unique name in target folder
        const getUniqueNameInTarget = (baseName: string): string => {
          if (!existingNames.has(baseName.toLowerCase())) {
            existingNames.add(baseName.toLowerCase())
            return baseName
          }

          const lastDotIndex = baseName.lastIndexOf('.')
          const hasExtension = lastDotIndex > 0
          const nameWithoutExt = hasExtension ? baseName.slice(0, lastDotIndex) : baseName
          const extension = hasExtension ? baseName.slice(lastDotIndex) : ''

          const existingNumberMatch = nameWithoutExt.match(/^(.+?)\s*\((\d+)\)$/)
          const cleanBaseName = existingNumberMatch ? existingNumberMatch[1] : nameWithoutExt

          let counter = 1
          let newName = `${cleanBaseName} (${counter})${extension}`
          while (existingNames.has(newName.toLowerCase())) {
            counter++
            newName = `${cleanBaseName} (${counter})${extension}`
          }
          existingNames.add(newName.toLowerCase())
          return newName
        }

        const newItems = prev.map(item => {
          if (itemDrag.draggedIds.includes(item.id)) {
            // Don't allow dropping a folder into itself
            if (item.id === finalDropTargetFolderId) return item
            const uniqueName = getUniqueNameInTarget(item.name)
            return { ...item, name: uniqueName, parentId: finalDropTargetFolderId, position: undefined, updatedAt: new Date().toISOString() }
          }
          return item
        })
        onChange?.(newItems)
        return newItems
      })
      applyDragCssOffset(0, 0)
      setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
      setSelectedIds(new Set())
      return
    }

    // === GRID SNAPPING ===
    // Snap dragged items to nearest grid slots and reorder accordingly
    const draggedIds = [...itemDrag.draggedIds]
    saveToHistory()
    setItems(prev => {
      const updated = [...prev]

      // For drag with finalDragTargetSlot (single or multi), reorder items
      if (finalDragTargetSlot && itemDrag.draggedIds.length >= 1) {
        const draggedIdsList = itemDrag.draggedIds

        // Get all items in current folder, sorted properly (folders and files together)
        const allItemsInFolder = updated
          .filter(i => i.parentId === currentFolderId)
          .sort((a, b) => {
            if (a.order !== undefined && b.order !== undefined) return a.order - b.order
            if (a.order !== undefined) return -1
            if (b.order !== undefined) return 1
            // Use same sort logic as sortItems
            let comparison = 0
            switch (sortBy) {
              case 'name':
                comparison = a.name.localeCompare(b.name, 'de', { numeric: true, sensitivity: 'base' })
                break
              case 'date':
                comparison = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
                break
              case 'size':
                const sizeA = a.type === 'file' ? (a as FileItem).size : 0
                const sizeB = b.type === 'file' ? (b as FileItem).size : 0
                comparison = sizeB - sizeA
                break
              case 'type':
                if (a.type === 'file' && b.type === 'file') {
                  comparison = (a as FileItem).mimeType.localeCompare((b as FileItem).mimeType)
                }
                break
            }
            return sortDirection === 'asc' ? comparison : -comparison
          })

        // Find indices of all dragged items (in their current sorted order)
        const draggedIndices = draggedIdsList
          .map(id => allItemsInFolder.findIndex(i => i.id === id))
          .filter(idx => idx !== -1)
          .sort((a, b) => a - b) // Sort ascending to maintain relative order

        if (draggedIndices.length > 0) {
          // Get the first dragged item's current index (for calculating target adjustment)
          const firstDraggedIndex = draggedIndices[0]

          // finalDragTargetSlot.index is an INSERT position (0 to length)
          // Adjust target based on how many dragged items are before the target position
          let targetIndex = finalDragTargetSlot.index
          const draggedItemsBeforeTarget = draggedIndices.filter(idx => idx < targetIndex).length
          targetIndex = targetIndex - draggedItemsBeforeTarget
          targetIndex = Math.max(0, Math.min(allItemsInFolder.length - draggedIdsList.length, targetIndex))

          // Remove all dragged items from their current positions (in reverse order to maintain indices)
          const reordered = [...allItemsInFolder]
          const draggedItems: typeof allItemsInFolder = []
          for (let i = draggedIndices.length - 1; i >= 0; i--) {
            const [removed] = reordered.splice(draggedIndices[i], 1)
            draggedItems.unshift(removed) // Add to front to maintain order
          }

          // Insert all dragged items at the target position
          reordered.splice(targetIndex, 0, ...draggedItems)

          // Update order on all items in this folder
          reordered.forEach((item, idx) => {
            const itemInUpdated = updated.find(i => i.id === item.id)
            if (itemInUpdated) {
              itemInUpdated.order = idx
              itemInUpdated.position = undefined
            }
          })
        }
      }

      // Clear all positions to reset to grid layout
      updated.forEach(item => {
        if (itemDrag.draggedIds.includes(item.id)) {
          item.position = undefined
        }
      })

      onChange?.(updated)
      return updated
    })

    // Note: Snap animation disabled - caused visual glitches when items shift during reorder
    // Items now appear immediately at their new position (same as list view behavior)

    // Mark items as recently dropped to disable transition temporarily
    // This prevents the "jump then animate" glitch when items reorder
    if (draggedIds.length > 0) {
      setRecentlyDroppedIds(new Set(draggedIds))
      // Clear after a frame to allow DOM to update without transition
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setRecentlyDroppedIds(new Set())
        })
      })
    }

    // Clear drag state immediately
    applyDragCssOffset(0, 0)
    setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
  }, [itemDrag, items, onChange, saveToHistory, currentFolderId, gridSize, gridColumns, gridOffsetX, pendingClickItemId, viewMode, applyDragCssOffset, clearPageCursor, clearDragVisualsFromDOM, sortBy, sortDirection])

  // Global mouse move handler for smoother lasso selection
  // Track mouse position for smooth lasso scroll
  const lassoMouseRef = useRef<{ x: number; y: number; hasPointer: boolean }>({ x: 0, y: 0, hasPointer: false })
  const lassoInitialScrollHeight = useRef<number>(0)

  // Smooth scroll animation loop for lasso
  useEffect(() => {
    if (!lasso.isActive) {
      lassoScrollRef.current.direction = null
      lassoScrollRef.current.speed = 0
      lassoInitialScrollHeight.current = 0
      lassoMouseRef.current = { x: 0, y: 0, hasPointer: false }
      return
    }

    // Capture scroll height when lasso starts (before lasso expands the container)
    if (desktopRef.current && lassoInitialScrollHeight.current === 0) {
      lassoInitialScrollHeight.current = desktopRef.current.scrollHeight
    }

    let animationId: number

    const scrollLoop = () => {
      if (desktopRef.current) {
        const { scrollTop, clientHeight } = desktopRef.current
        // Use initial scroll height to prevent scrolling beyond original content
        const maxScroll = Math.max(0, lassoInitialScrollHeight.current - clientHeight)

        // Check bounds before scrolling
        if (lassoScrollRef.current.speed > 0 && lassoScrollRef.current.direction === 'up' && scrollTop > 0) {
          desktopRef.current.scrollTop = Math.max(0, scrollTop - lassoScrollRef.current.speed)
        } else if (lassoScrollRef.current.speed > 0 && lassoScrollRef.current.direction === 'down' && scrollTop < maxScroll) {
          desktopRef.current.scrollTop = Math.min(maxScroll, scrollTop + lassoScrollRef.current.speed)
        }

        const shouldProjectFromPointer = lassoScrollRef.current.speed > 0 && lassoMouseRef.current.hasPointer
        if (shouldProjectFromPointer) {
          const rect = desktopRef.current.getBoundingClientRect()
          const computedStyle = window.getComputedStyle(desktopRef.current)
          const contentInsetTop = Math.max(0, (Number.parseFloat(computedStyle.paddingTop) || 56) - LASSO_TOP_OFFSET)
          const contentInsetBottom = Math.max(0, (Number.parseFloat(computedStyle.paddingBottom) || 56) - LASSO_BOTTOM_OFFSET)

          const x = clampLassoXToDesktop(lassoMouseRef.current.x)
          const rawY = lassoMouseRef.current.y - rect.top + (desktopRef.current?.scrollTop || 0)
          const minY = (desktopRef.current?.scrollTop || 0) + contentInsetTop
          const maxY = (desktopRef.current?.scrollTop || 0) + desktopRef.current.clientHeight - contentInsetBottom
          const y = Math.max(minY, Math.min(rawY, maxY))

          lassoCurrentRef.current = { x, y }
          updateLassoRectVisual(x, y)
          scheduleLassoSelectionUpdate(x, y, contentInsetTop)
        }
      }
      animationId = requestAnimationFrame(scrollLoop)
    }

    animationId = requestAnimationFrame(scrollLoop)

    return () => {
      cancelAnimationFrame(animationId)
    }
  }, [lasso.isActive, scheduleLassoSelectionUpdate, updateLassoRectVisual, clampLassoXToDesktop])

  useEffect(() => {
    if (!lasso.isActive) return

    const handleGlobalPointerMove = (e: MouseEvent | PointerEvent, source: 'pointermove' | 'mousemove') => {
      const rect = desktopRef.current?.getBoundingClientRect()
      const widgetRect = widgetRef.current?.getBoundingClientRect()
      if (!rect || !desktopRef.current || !widgetRect) return

      lassoMouseRef.current = { x: e.clientX, y: e.clientY, hasPointer: true }

      const computedStyle = window.getComputedStyle(desktopRef.current)
      const contentInsetTop = Math.max(0, (Number.parseFloat(computedStyle.paddingTop) || 56) - LASSO_TOP_OFFSET)
      const contentInsetBottom = Math.max(0, (Number.parseFloat(computedStyle.paddingBottom) || 56) - LASSO_BOTTOM_OFFSET)

      const x = clampLassoXToDesktop(e.clientX)
      const rawY = e.clientY - rect.top + (desktopRef.current?.scrollTop || 0)
      const minY = (desktopRef.current?.scrollTop || 0) + contentInsetTop
      const maxY = (desktopRef.current?.scrollTop || 0) + desktopRef.current.clientHeight - contentInsetBottom
      const y = Math.max(minY, Math.min(rawY, maxY))
      lassoCurrentRef.current = { x, y }
      updateLassoRectVisual(x, y)

      // === AUTO-SCROLL when near widget edges ===
      const SCROLL_ZONE = 60 // px from widget edge to trigger scroll
      const MAX_SCROLL_SPEED = 8 // max px per frame (reduced for smoothness)
      const mouseYInWidget = e.clientY - widgetRect.top

      // Update scroll direction and speed (used by animation loop)
      if (mouseYInWidget < SCROLL_ZONE && desktopRef.current.scrollTop > 0) {
        lassoScrollRef.current.direction = 'up'
        lassoScrollRef.current.speed = Math.max(2, Math.round(MAX_SCROLL_SPEED * (1 - Math.max(0, mouseYInWidget) / SCROLL_ZONE)))
      } else if (mouseYInWidget > widgetRect.height - SCROLL_ZONE) {
        const maxScroll = desktopRef.current.scrollHeight - desktopRef.current.clientHeight
        if (desktopRef.current.scrollTop < maxScroll) {
          lassoScrollRef.current.direction = 'down'
          const distFromBottom = widgetRect.height - mouseYInWidget
          lassoScrollRef.current.speed = Math.max(2, Math.round(MAX_SCROLL_SPEED * (1 - Math.max(0, distFromBottom) / SCROLL_ZONE)))
        } else {
          lassoScrollRef.current.speed = 0
        }
      } else {
        lassoScrollRef.current.speed = 0
      }

      scheduleLassoSelectionUpdate(x, y, contentInsetTop)
    }

    const usePointerMove = typeof window !== 'undefined' && 'PointerEvent' in window
    const mouseMoveListener = (e: MouseEvent) => handleGlobalPointerMove(e, 'mousemove')
    const pointerMoveListener = (e: PointerEvent) => handleGlobalPointerMove(e, 'pointermove')
    if (usePointerMove) {
      window.addEventListener('pointermove', pointerMoveListener, true)
    } else {
      window.addEventListener('mousemove', mouseMoveListener, true)
    }

    return () => {
      if (usePointerMove) {
        window.removeEventListener('pointermove', pointerMoveListener, true)
      } else {
        window.removeEventListener('mousemove', mouseMoveListener, true)
      }
      lassoMouseRef.current.hasPointer = false
      if (lassoSelectionRafRef.current !== null) {
        cancelAnimationFrame(lassoSelectionRafRef.current)
        lassoSelectionRafRef.current = null
      }
      pendingLassoSelectionRef.current = null
      // Clean up auto-scroll on unmount
      if (lassoScrollRef.current.interval) {
        clearInterval(lassoScrollRef.current.interval)
        lassoScrollRef.current.interval = null
      }
    }
  }, [lasso.isActive, scheduleLassoSelectionUpdate, updateLassoRectVisual, clampLassoXToDesktop])

  useEffect(() => {
    const el = desktopRef.current
    if (!el) return

    const scheduleScrollbarUpdate = () => {
      if (scrollbarUpdateRafRef.current !== null) return
      scrollbarUpdateRafRef.current = window.requestAnimationFrame(() => {
        scrollbarUpdateRafRef.current = null
        updateDesktopScrollbar()
      })
    }

    const handleScroll = () => scheduleScrollbarUpdate()
    const handleResize = () => scheduleScrollbarUpdate()

    updateDesktopScrollbar()
    el.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleResize)

    const resizeObserver = new ResizeObserver(() => {
      scheduleScrollbarUpdate()
    })
    resizeObserver.observe(el)

    return () => {
      if (scrollbarUpdateRafRef.current !== null) {
        window.cancelAnimationFrame(scrollbarUpdateRafRef.current)
        scrollbarUpdateRafRef.current = null
      }
      el.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleResize)
      resizeObserver.disconnect()
    }
  }, [updateDesktopScrollbar, currentFolderId, viewMode, containerWidth, isDragOver, sortedItems.length, uploads.length, searchQuery])

  // Global mouse up handler for lasso and drag
  useEffect(() => {
    const handleMouseUp = () => {
      if (lasso.isActive) handleLassoEnd()
      // Handle both active drag and pending drag (draggedIds set but isDragging false)
      if (itemDrag.isDragging || itemDrag.draggedIds.length > 0) handleItemDragEnd()
    }
    document.addEventListener('mouseup', handleMouseUp)
    return () => document.removeEventListener('mouseup', handleMouseUp)
  }, [lasso.isActive, itemDrag.isDragging, itemDrag.draggedIds.length, handleLassoEnd, handleItemDragEnd])

  // Global mouse move handler for item drag (allows dragging outside widget)
  // Note: We use a ref-based check instead of state dependencies to avoid cleanup/re-register cycles
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      const drag = itemDragRef.current
      if (drag.draggedIds.length === 0) return

      // Calculate movement from start position
      const deltaX = e.clientX - drag.startX
      const deltaY = e.clientY - drag.startY

      // Check if we've moved enough to start actual dragging (threshold: 4px)
      const DRAG_THRESHOLD = 4
      const hasMoved = Math.abs(deltaX) > DRAG_THRESHOLD || Math.abs(deltaY) > DRAG_THRESHOLD

      if (!drag.isDragging && !hasMoved) return

      // Start actual dragging if we've moved enough
      if (!drag.isDragging && hasMoved) {
        const newDragState = { ...drag, isDragging: true }
        itemDragRef.current = newDragState
        setItemDrag(newDragState)
        setPendingClickItemId(null)
      }

      if (!itemDragRef.current.isDragging) return

      // Calculate scroll delta since drag started
      const currentScrollTop = desktopRef.current?.scrollTop || 0
      const scrollDelta = currentScrollTop - (drag.startScrollTop || 0)

      // Update drag offset - account for scroll delta so item stays under cursor
      scheduleDragOffsetUpdate(deltaX, deltaY + scrollDelta)

      // Update last mouse position for auto-scroll
      lastMousePosRef.current = { x: e.clientX, y: e.clientY }

      // Auto-scroll when near edges
      const rect = desktopRef.current?.getBoundingClientRect()
      if (rect) {
        const SCROLL_ZONE = 60
        const MAX_SCROLL_SPEED = 15
        const mouseYInContainer = e.clientY - rect.top

        let scrollDirection: 'up' | 'down' | null = null
        let scrollSpeed = 0

        if (mouseYInContainer < SCROLL_ZONE) {
          // Near or above top edge - scroll up
          scrollDirection = 'up'
          // Speed increases as mouse gets closer to (or above) the edge
          const distanceFromEdge = Math.max(0, mouseYInContainer)
          scrollSpeed = Math.max(2, Math.round(MAX_SCROLL_SPEED * (1 - distanceFromEdge / SCROLL_ZONE)))
        } else if (mouseYInContainer > rect.height - SCROLL_ZONE) {
          // Near or below bottom edge - scroll down
          scrollDirection = 'down'
          const distanceFromEdge = Math.max(0, rect.height - mouseYInContainer)
          scrollSpeed = Math.max(2, Math.round(MAX_SCROLL_SPEED * (1 - distanceFromEdge / SCROLL_ZONE)))
        }

        const scrollRef = itemDragScrollRef.current

        if (scrollDirection && scrollSpeed > 0) {
          // Update direction and speed for the interval callback to use
          scrollRef.direction = scrollDirection
          scrollRef.speed = scrollSpeed

          // Start interval if not already running
          if (!scrollRef.interval) {
            scrollRef.interval = setInterval(() => {
              if (!desktopRef.current) return
              if (!scrollRef.direction || scrollRef.speed === 0) return

              const scrollDeltaFrame = scrollRef.direction === 'up' ? -scrollRef.speed : scrollRef.speed
              const oldScrollTop = desktopRef.current.scrollTop
              desktopRef.current.scrollTop += scrollDeltaFrame

              // Only update drag offset if scroll actually changed
              if (desktopRef.current.scrollTop !== oldScrollTop) {
                const currentDrag = itemDragRef.current
                if (currentDrag.isDragging) {
                  const newScrollTop = desktopRef.current.scrollTop
                  const totalScrollDelta = newScrollTop - (currentDrag.startScrollTop || 0)
                  const dx = lastMousePosRef.current.x - currentDrag.startX
                  const dy = lastMousePosRef.current.y - currentDrag.startY
                  scheduleDragOffsetUpdate(dx, dy + totalScrollDelta)
                  scheduleDropTargetUpdate(lastMousePosRef.current.x, lastMousePosRef.current.y)
                }
              }
            }, 16)
          }
        } else {
          // Stop scrolling
          if (scrollRef.interval) {
            clearInterval(scrollRef.interval)
            scrollRef.interval = null
          }
        }

        // Always update drop targets (the function handles bounds checking internally)
        scheduleDropTargetUpdate(e.clientX, e.clientY)
      }
    }

    document.addEventListener('mousemove', handleGlobalMouseMove)
    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove)
      // Clean up auto-scroll on unmount
      if (itemDragScrollRef.current.interval) {
        clearInterval(itemDragScrollRef.current.interval)
        itemDragScrollRef.current.interval = null
        itemDragScrollRef.current.direction = null
        itemDragScrollRef.current.speed = 0
      }
      if (dragDropTargetRafRef.current !== null) {
        cancelAnimationFrame(dragDropTargetRafRef.current)
        dragDropTargetRafRef.current = null
      }
      pendingDropTargetRef.current = null
      if (dragOffsetRafRef.current !== null) {
        cancelAnimationFrame(dragOffsetRafRef.current)
        dragOffsetRafRef.current = null
      }
      pendingDragOffsetRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Empty deps - handler uses refs for current state

  // Core file processing logic - used by both React drop and RAF drop
  const processDroppedFiles = useCallback(async (droppedFiles: File[]) => {
    if (droppedFiles.length === 0) return
    suppressEditorToolbarFromWidgetInteraction(1600)

    const totalSize = droppedFiles.reduce((acc, file) => acc + file.size, 0)
    // Check widget-local storage limit
    if (totalStorageUsed + totalSize > config.maxStorageBytes) {
      const available = config.maxStorageBytes - totalStorageUsed
      const message = `Not enough space. Available ${formatBytes(Math.max(0, available))} of ${formatBytes(config.maxStorageBytes)}`
      setStorageErrorToast(message)
      setTimeout(() => setStorageErrorToast(null), 3500)
      return
    }

    // Track names used in this batch to avoid duplicates within the same drop
    const usedNamesInBatch = new Set<string>()

    // Process each file
    for (const file of droppedFiles) {
      const fileId = `file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

      // Add upload progress
      setUploads(prev => [...prev, {
        fileId,
        fileName: file.name,
        progress: 0,
        status: 'uploading',
      }])

      const url = createLocalUrl(file)

      // Create thumbnail for images
      let thumbnailUrl: string | undefined
      if (isImageFile(file.type)) {
        thumbnailUrl = url // Use same URL for now
      }

      // Simulate progress
      for (let i = 0; i <= 100; i += 20) {
        await new Promise(resolve => setTimeout(resolve, 50))
        setUploads(prev => prev.map(u =>
          u.fileId === fileId ? { ...u, progress: i } : u
        ))
      }

      // Get unique name for this file
      let uniqueName = getUniqueName(file.name, currentFolderId)
      // Also check against names used in this batch
      while (usedNamesInBatch.has(uniqueName.toLowerCase())) {
        // If batch already has this name, get next number
        const lastDotIndex = uniqueName.lastIndexOf('.')
        const hasExtension = lastDotIndex > 0
        const nameWithoutExt = hasExtension ? uniqueName.slice(0, lastDotIndex) : uniqueName
        const extension = hasExtension ? uniqueName.slice(lastDotIndex) : ''
        const existingNumberMatch = nameWithoutExt.match(/^(.+?)\s*\((\d+)\)$/)
        const cleanBaseName = existingNumberMatch ? existingNumberMatch[1] : nameWithoutExt
        const currentNum = existingNumberMatch ? parseInt(existingNumberMatch[2]) : 0
        uniqueName = `${cleanBaseName} (${currentNum + 1})${extension}`
      }
      usedNamesInBatch.add(uniqueName.toLowerCase())

      // Create file item
      const newFile: FileItem = {
        id: fileId,
        name: uniqueName,
        type: 'file',
        mimeType: file.type,
        size: file.size,
        url,
        thumbnailUrl,
        parentId: currentFolderId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      setItems(prev => {
        const newItems = [...prev, newFile]
        onChange?.(newItems)
        return newItems
      })

      // Mark upload complete
      setUploads(prev => prev.map(u =>
        u.fileId === fileId ? { ...u, status: 'completed' } : u
      ))

      // Remove from uploads after delay
      setTimeout(() => {
        setUploads(prev => prev.filter(u => u.fileId !== fileId))
      }, 2000)
    }
  }, [currentFolderId, totalStorageUsed, config.maxStorageBytes, onChange, getUniqueName, suppressEditorToolbarFromWidgetInteraction])

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    setIsExternalFileDragging(false)
    suppressEditorToolbarFromWidgetInteraction(1600)
    setDragPreviewFiles([])

    const droppedFiles = Array.from(e.dataTransfer.files)
    processDroppedFiles(droppedFiles)
  }, [processDroppedFiles, suppressEditorToolbarFromWidgetInteraction])

  // Handle drag over
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.types.includes('Files')) {
      setIsExternalFileDragging(true)
      setIsDragOver(true)
      ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1500
      // Get file types for preview with friendly names
      const fileTypes: string[] = []
      for (let i = 0; i < Math.min(e.dataTransfer.items.length, 5); i++) {
        const item = e.dataTransfer.items[i]
        if (item.kind === 'file') {
          const mimeType = item.type.toLowerCase()
          let friendlyType = 'File'

          if (mimeType.startsWith('image/')) {
            friendlyType = 'Image'
          } else if (mimeType.startsWith('video/')) {
            friendlyType = 'Video'
          } else if (mimeType.startsWith('audio/')) {
            friendlyType = 'Audio'
          } else if (mimeType.startsWith('text/')) {
            friendlyType = 'Text'
          } else if (mimeType === 'application/pdf') {
            friendlyType = 'PDF'
          } else if (mimeType.includes('zip') || mimeType.includes('compressed') || mimeType.includes('archive')) {
            friendlyType = 'Archive'
          } else if (mimeType.includes('word') || mimeType.includes('document')) {
            friendlyType = 'Document'
          } else if (mimeType.includes('sheet') || mimeType.includes('excel')) {
            friendlyType = 'Spreadsheet'
          } else if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) {
            friendlyType = 'Presentation'
          }

          fileTypes.push(friendlyType)
        }
      }
      if (fileTypes.length > 0 && dragPreviewFiles.length === 0) {
        setDragPreviewFiles(fileTypes)
      }
    }
  }, [dragPreviewFiles.length])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    // Only set to false if leaving the desktop area entirely
    // Check if relatedTarget is still inside the desktop area
    if (!desktopRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragOver(false)
      setDragPreviewFiles([])
      ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 400
    }
  }, [])

  // Set item color (works for both files and folders, does NOT change updatedAt)
  const setItemColor = useCallback((itemId: string, color: FolderColor) => {
    saveToHistory() // Save state before mutation
    setItems(prevItems => {
      const newItems = prevItems.map(item =>
        item.id === itemId
          ? { ...item, color }
          : item
      )
      onChange?.(newItems)
      return newItems
    })
    setColorPickerFolderId(null)
  }, [onChange, saveToHistory])

  // Toggle tag on item (add if not present, remove if present) - does NOT change updatedAt
  const toggleTag = useCallback((itemId: string, tag: TagType) => {
    saveToHistory()
    setItems(prevItems => {
      const newItems = prevItems.map(item => {
        if (item.id !== itemId) return item
        const currentTags = item.tags || []
        const hasTag = currentTags.includes(tag)
        const newTags = hasTag
          ? currentTags.filter(t => t !== tag)
          : [...currentTags, tag]
        return { ...item, tags: newTags }
      })
      onChange?.(newItems)
      return newItems
    })
    setTagPickerItemId(null)
  }, [onChange, saveToHistory])

  // Remove all tags from item
  const clearTags = useCallback((itemId: string) => {
    saveToHistory()
    setItems(prevItems => {
      const newItems = prevItems.map(item =>
        item.id === itemId
          ? { ...item, tags: [], updatedAt: new Date().toISOString() }
          : item
      )
      onChange?.(newItems)
      return newItems
    })
  }, [onChange, saveToHistory])

  const suppressToolbarAfterClipboardAction = useCallback(() => {
    ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1200
    ;(window as any).__csSuppressToolbarAfterFileManagerDragUntil = Date.now() + 900
  }, [])

  // Copy selected items to clipboard
  const copyItems = useCallback(() => {
    if (selectedIds.size === 0) return
    suppressToolbarAfterClipboardAction()
    setClipboardIds(Array.from(selectedIds))
    setClipboardIsCut(false)
  }, [selectedIds, suppressToolbarAfterClipboardAction])

  // Cut selected items to clipboard
  const cutItems = useCallback(() => {
    if (selectedIds.size === 0) return
    suppressToolbarAfterClipboardAction()
    setClipboardIds(Array.from(selectedIds))
    setClipboardIsCut(true)
  }, [selectedIds, suppressToolbarAfterClipboardAction])

  // Paste items from clipboard
  const pasteItems = useCallback(() => {
    if (clipboardIds.length === 0) return
    suppressToolbarAfterClipboardAction()

    // Determine target folder: if a single folder is selected, paste into it
    // Otherwise, paste into current folder (Windows Explorer behavior)
    let targetFolderId = currentFolderId
    if (selectedIds.size === 1) {
      const selectedId = Array.from(selectedIds)[0]
      const selectedItem = items.find(i => i.id === selectedId)
      if (selectedItem?.type === 'folder') {
        // Don't paste a folder into itself or its descendants
        const isDescendant = (parentId: string | null, checkId: string): boolean => {
          if (parentId === checkId) return true
          const parent = items.find(i => i.id === parentId)
          if (!parent?.parentId) return false
          return isDescendant(parent.parentId, checkId)
        }

        // Check if any clipboard item is the selected folder or an ancestor of it
        const canPaste = !clipboardIds.some(clipId => {
          if (clipId === selectedId) return true // Can't paste folder into itself
          return isDescendant(selectedId, clipId) // Can't paste ancestor into descendant
        })

        if (canPaste) {
          targetFolderId = selectedId
        }
      }
    }

    // Helper function to generate unique copy name with number
    const generateCopyName = (originalName: string, existingNames: string[]): string => {
      // Handle file extension
      const lastDotIndex = originalName.lastIndexOf('.')
      const hasExtension = lastDotIndex > 0
      const nameWithoutExt = hasExtension ? originalName.slice(0, lastDotIndex) : originalName
      const extension = hasExtension ? originalName.slice(lastDotIndex) : ''

      // Check if name already has (n) suffix
      const numberMatch = nameWithoutExt.match(/^(.+?)\s*\((\d+)\)$/)
      const baseName = numberMatch ? numberMatch[1] : nameWithoutExt

      // Convert existingNames to lowercase Set for case-insensitive comparison
      const existingNamesLower = new Set(existingNames.map(n => n.toLowerCase()))

      // First try original name
      if (!existingNamesLower.has(originalName.toLowerCase())) {
        return originalName
      }

      // Find the next available number
      let counter = 1
      let newName: string

      do {
        newName = `${baseName} (${counter})${extension}`
        counter++
      } while (existingNamesLower.has(newName.toLowerCase()))

      return newName
    }

    // Helper function to deep copy an item and its children
    const deepCopyItem = (itemId: string, newParentId: string | null, allItems: FileSystemItem[], existingNames: string[]): { items: FileSystemItem[], names: string[] } => {
      const item = allItems.find(i => i.id === itemId)
      if (!item) return { items: [], names: existingNames }

      const newId = `${item.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      const now = new Date().toISOString()
      const newName = clipboardIsCut ? item.name : generateCopyName(item.name, existingNames)
      const updatedNames = [...existingNames, newName]

      const baseCopy = {
        id: newId,
        parentId: newParentId,
        name: newName,
        createdAt: now,
        updatedAt: now,
        tags: item.tags,
        position: item.position,
      }

      if (item.type === 'folder') {
        const newFolder: FolderItem = {
          ...baseCopy,
          type: 'folder' as const,
          color: item.color,
        }
        // Find all children of this folder and deep copy them
        const children = allItems.filter(i => i.parentId === itemId)
        let childNames = updatedNames
        const copiedChildren: FileSystemItem[] = []
        children.forEach(child => {
          const result = deepCopyItem(child.id, newId, allItems, childNames)
          copiedChildren.push(...result.items)
          childNames = result.names
        })
        return { items: [newFolder, ...copiedChildren], names: childNames }
      } else {
        const newFile: FileItem = {
          ...baseCopy,
          type: 'file' as const,
          mimeType: item.mimeType,
          size: item.size,
          url: item.url,
          thumbnailUrl: item.thumbnailUrl,
        }
        return { items: [newFile], names: updatedNames }
      }
    }

    saveToHistory()

    setItems(prevItems => {
      if (clipboardIsCut) {
        // Move items: update parentId and ensure unique names in target folder
        const existingNames = new Set(
          prevItems.filter(i => i.parentId === targetFolderId).map(i => i.name.toLowerCase())
        )

        // Helper to get unique name in target folder
        const getUniqueNameInTarget = (baseName: string): string => {
          if (!existingNames.has(baseName.toLowerCase())) {
            existingNames.add(baseName.toLowerCase())
            return baseName
          }

          const lastDotIndex = baseName.lastIndexOf('.')
          const hasExtension = lastDotIndex > 0
          const nameWithoutExt = hasExtension ? baseName.slice(0, lastDotIndex) : baseName
          const extension = hasExtension ? baseName.slice(lastDotIndex) : ''

          const existingNumberMatch = nameWithoutExt.match(/^(.+?)\s*\((\d+)\)$/)
          const cleanBaseName = existingNumberMatch ? existingNumberMatch[1] : nameWithoutExt

          let counter = 1
          let newName = `${cleanBaseName} (${counter})${extension}`
          while (existingNames.has(newName.toLowerCase())) {
            counter++
            newName = `${cleanBaseName} (${counter})${extension}`
          }
          existingNames.add(newName.toLowerCase())
          return newName
        }

        const newItems = prevItems.map(item => {
          if (clipboardIds.includes(item.id)) {
            const uniqueName = getUniqueNameInTarget(item.name)
            return { ...item, name: uniqueName, parentId: targetFolderId, updatedAt: new Date().toISOString() }
          }
          return item
        })
        setClipboardIds([]) // Clear clipboard after cut-paste
        setClipboardIsCut(false)
        onChange?.(newItems)
        return newItems
      } else {
        // Copy items: create duplicates with unique names
        const existingNames = prevItems.filter(i => i.parentId === targetFolderId).map(i => i.name)
        let allNames = existingNames
        const copiedItems: FileSystemItem[] = []
        clipboardIds.forEach(id => {
          const result = deepCopyItem(id, targetFolderId, prevItems, allNames)
          copiedItems.push(...result.items)
          allNames = result.names
        })
        const newItems = [...prevItems, ...copiedItems]
        onChange?.(newItems)
        return newItems
      }
    })
  }, [clipboardIds, clipboardIsCut, currentFolderId, selectedIds, items, saveToHistory, onChange, suppressToolbarAfterClipboardAction])

  // Context menu
  const estimateContextMenuHeight = useCallback((itemType: 'file' | 'folder' | 'empty', itemId: string | null) => {
    if (itemType === 'empty') {
      const hasClipboard = clipboardIds.length > 0
      const baseHeight = hasClipboard ? 320 : 292
      return Math.min(baseHeight, window.innerHeight - 16)
    }

    const isSingleRightClickTarget = !!(itemId && !selectedIds.has(itemId))
    const effectiveSelectionCount = isSingleRightClickTarget ? 1 : Math.max(1, selectedIds.size)
    const showRename = effectiveSelectionCount === 1
    const showSelectedCountLabel = selectedIds.size > 1

    let height = 290
    if (showRename) height += 36
    if (showSelectedCountLabel) height += 34

    return Math.min(height, window.innerHeight - 16)
  }, [clipboardIds.length, selectedIds])

  const handleContextMenu = useCallback((e: React.MouseEvent, itemId: string | null, itemType: 'file' | 'folder' | 'empty') => {
    e.preventDefault()

    // If right-clicking on an item that's not already selected, select only that item
    if (itemId && itemType !== 'empty' && !selectedIds.has(itemId)) {
      setSelectedIds(new Set([itemId]))
    }

    const viewportPadding = 8
    const menuWidth = 140
    const estimatedMenuHeight = estimateContextMenuHeight(itemType, itemId)
    const clampedX = Math.max(viewportPadding, Math.min(e.clientX, window.innerWidth - menuWidth - viewportPadding))
    const clampedY = Math.max(viewportPadding, Math.min(e.clientY, window.innerHeight - estimatedMenuHeight - viewportPadding))

    setContextMenu({
      show: true,
      x: clampedX,
      y: clampedY,
      targetId: itemId,
      targetType: itemType,
      initialScrollY: window.scrollY,
    })
  }, [selectedIds, estimateContextMenuHeight])

  // Close context menu on click outside
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!contextMenu.show) return
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (contextMenuRef.current?.contains(target)) return
      setContextMenu(prev => ({ ...prev, show: false }))
    }
    document.addEventListener('mousedown', handler, true)
    return () => {
      document.removeEventListener('mousedown', handler, true)
    }
  }, [contextMenu.show])

  // Close sort dropdown on click outside
  useEffect(() => {
    if (!showSortDropdown) return
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('[data-sort-dropdown]')) {
        setShowSortDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler, true)
    return () => document.removeEventListener('mousedown', handler, true)
  }, [showSortDropdown])

  // Close breadcrumb dropdown on click outside
  useEffect(() => {
    if (!showBreadcrumbDropdown) return
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('[data-breadcrumb-dropdown]')) {
        setShowBreadcrumbDropdown(false)
      }
    }
    setTimeout(() => document.addEventListener('click', handler), 0)
    return () => document.removeEventListener('click', handler)
  }, [showBreadcrumbDropdown])

  // Focus edit input when editing
  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus()
      editInputRef.current.select()
    }
  }, [editingId])

  useEffect(() => {
    if (!editingId) return

    const handlePointerDownOutsideRename = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (editInputRef.current?.contains(target)) return
      confirmRename()
    }

    document.addEventListener('mousedown', handlePointerDownOutsideRename, true)
    return () => document.removeEventListener('mousedown', handlePointerDownOutsideRename, true)
  }, [editingId, confirmRename])

  // Only the last interacted manager owns document-level shortcuts.
  const activeManager = useRef(false)
  useEffect(() => {
    const track = (event: Event) => {
      activeManager.current = !!(widgetRef.current?.contains(event.target as Node) || contextMenuRef.current?.contains(event.target as Node))
    }
    document.addEventListener('pointerdown',track,true)
    document.addEventListener('focusin',track,true)
    return () => {
      document.removeEventListener('pointerdown',track,true)
      document.removeEventListener('focusin',track,true)
    }
  },[])
  // Handle keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!activeManager.current) return
      // Skip if we're editing or typing in search
      if (editingId) {
        if (e.key === 'Enter') {
          confirmRename()
        } else if (e.key === 'Escape') {
          setEditingId(null)
        }
        return
      }

      const activeElement = document.activeElement as HTMLElement
      const activeId = activeElement?.id || ''
      const isFileManagerTextInput = activeId === 'filemanager-search-input' || activeId === 'filemanager-rename-input' || activeId === 'filemanager-nested-rename-input'

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.size > 0 && !isFileManagerTextInput) {
        e.preventDefault()
        selectedIds.forEach(id => deleteItem(id))
        return
      }

      // Skip keyboard shortcuts if typing in input, textarea, or contentEditable
      if (activeElement?.tagName === 'INPUT' || activeElement?.tagName === 'TEXTAREA' || activeElement?.isContentEditable) {
        return
      }

      // Also skip if focus is inside a contentEditable element
      if (!widgetRef.current?.contains(activeElement) && activeElement?.closest('[contenteditable="true"]')) {
        return
      }

      // Undo/Redo shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
        return
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        redo()
        return
      }

      // Select all items
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault()
        e.stopPropagation()
        const allIds = [...folders, ...files].map(item => item.id)
        setSelectedIds(new Set(allIds))
        return
      }

      // Copy/Cut/Paste shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        e.preventDefault()
        copyItems()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'x') {
        e.preventDefault()
        cutItems()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        e.preventDefault()
        pasteItems()
        return
      }

      if (e.key === 'F2' && selectedIds.size === 1) {
        startRename(Array.from(selectedIds)[0])
      }

      // Escape to deselect all and clear clipboard cut
      if (e.key === 'Escape') {
        setSelectedIds(new Set())
        if (clipboardIsCut) {
          setClipboardIds([])
          setClipboardIsCut(false)
        }
      }

      // Arrow key navigation
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()

        // All items in current view (folders first, then files)
        const allItems = [...folders, ...files]
        if (allItems.length === 0) return

        // Get currently selected item index
        const currentId = selectedIds.size === 1 ? Array.from(selectedIds)[0] : null
        const currentIndex = currentId ? allItems.findIndex(item => item.id === currentId) : -1

        // Calculate grid columns (6 items per row in grid view)
        const cols = viewMode === 'grid' ? 6 : 1

        let newIndex = currentIndex

        if (e.key === 'ArrowRight') {
          newIndex = currentIndex < allItems.length - 1 ? currentIndex + 1 : 0
        } else if (e.key === 'ArrowLeft') {
          newIndex = currentIndex > 0 ? currentIndex - 1 : allItems.length - 1
        } else if (e.key === 'ArrowDown') {
          if (viewMode === 'grid') {
            newIndex = currentIndex + cols < allItems.length ? currentIndex + cols : currentIndex
          } else {
            newIndex = currentIndex < allItems.length - 1 ? currentIndex + 1 : 0
          }
        } else if (e.key === 'ArrowUp') {
          if (viewMode === 'grid') {
            newIndex = currentIndex - cols >= 0 ? currentIndex - cols : currentIndex
          } else {
            newIndex = currentIndex > 0 ? currentIndex - 1 : allItems.length - 1
          }
        }

        // If no selection yet, start from first item
        if (currentIndex === -1) {
          newIndex = 0
        }

        // Select the new item
        if (newIndex >= 0 && newIndex < allItems.length) {
          const newItem = allItems[newIndex]
          if (e.shiftKey) {
            // Extend selection
            setSelectedIds(prev => new Set([...prev, newItem.id]))
          } else {
            // Single selection
            setSelectedIds(new Set([newItem.id]))
          }
        }
      }

      // Enter to open folder
      if (e.key === 'Enter' && selectedIds.size === 1) {
        const selectedId = Array.from(selectedIds)[0]
        const selectedItem = [...folders, ...files].find(item => item.id === selectedId)
        if (selectedItem?.type === 'folder') {
          openFolder(selectedId)
        } else if (selectedItem?.type === 'file') {
          const file = selectedItem as FileItem
          if (file.url) downloadFile(file.id)
        }
      }

      // Backspace to go back
      if (e.key === 'Backspace' && currentFolderId !== null) {
        e.preventDefault()
        navigateToFolder(breadcrumbPath.length > 1 ? breadcrumbPath[breadcrumbPath.length - 2].id : null)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [editingId, selectedIds, confirmRename, deleteItem, startRename, folders, files, viewMode, openFolder, navigateToFolder, currentFolderId, breadcrumbPath, undo, redo, copyItems, cutItems, pasteItems])

  useEffect(() => {
    if (!onStateChange) return
    onStateChange({
      items,
      config,
      viewMode,
      showPreview,
      sortBy,
      sortDirection,
      bgColor,
      bgPresetId,
      bgImage,
      bgPosition,
      bgZoom,
    })
  }, [onStateChange, items, config, viewMode, showPreview, sortBy, sortDirection, bgColor, bgPresetId, bgImage, bgPosition, bgZoom])

  // === COPY WIDGET HANDLER ===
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
    onDelete?.()
  }

  const handleDeleteWidget = () => {
    if (onDeleteWidget) {
      onDeleteWidget()
      return
    }
    onDelete?.()
  }

  const handleQuickDesignColor = useCallback((color: string) => {
    setBgColor(color)
    setBgPresetId('')
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)

    setSettingsBgColor(color)
    setSettingsBgPresetId('')
    setSettingsBgImage(null)
    setSettingsBgPosition({ x: 50, y: 50 })
    setSettingsBgZoom(100)
  }, [])

  const handleQuickDesignPreset = useCallback((presetId: string) => {
    const preset = BG_PRESETS.find((p) => p.id === presetId)
    if (!preset) return

    setBgColor(preset.css)
    setBgPresetId(preset.id)
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)

    setSettingsBgColor(preset.css)
    setSettingsBgPresetId(preset.id)
    setSettingsBgImage(null)
    setSettingsBgPosition({ x: 50, y: 50 })
    setSettingsBgZoom(100)
  }, [])

  const handleQuickDesignImage = useCallback((dataUrl: string) => {
    setBgImage(dataUrl)
    setBgColor('#ffffff')
    setBgPresetId('')
    setBgPosition({ x: 50, y: 0 })
    setBgZoom(140)

    setSettingsBgImage(dataUrl)
    setSettingsBgColor('#ffffff')
    setSettingsBgPresetId('')
    setSettingsBgPosition({ x: 50, y: 0 })
    setSettingsBgZoom(140)
  }, [])

  const handleQuickDesignImagePosition = useCallback((position: { x: number; y: number }) => {
    setBgPosition(position)
    setSettingsBgPosition(position)
  }, [])

  const handleQuickDesignImageZoom = useCallback((zoom: number) => {
    setBgZoom(zoom)
    setSettingsBgZoom(zoom)
  }, [])

  const handleQuickDesignImageDelete = useCallback(() => {
    const defaultPreset = BG_PRESETS[0]
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)
    setBgColor(defaultPreset.css)
    setBgPresetId(defaultPreset.id)

    setSettingsBgImage(null)
    setSettingsBgPosition({ x: 50, y: 50 })
    setSettingsBgZoom(100)
    setSettingsBgColor(defaultPreset.css)
    setSettingsBgPresetId(defaultPreset.id)
  }, [])

  const isWidgetHoverSuppressed = typeof window !== 'undefined' && (window as any).__csSuppressWidgetHoverUntil > Date.now()
  const isBlockingDropdownHovered = typeof document !== 'undefined' && !!document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover')
  const suppressFloatingUiFromSelectionDrag =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.csPrimaryPointerDown === 'true' &&
    !showSettings
  const effectiveHover = !suppressFloatingUiFromSelectionDrag && !suppressHoverAfterDeselect && !isGhostFadeOutActive && !isGlobalDragHoverLocked && !isExternalFileDragging && !isWidgetHoverSuppressed && !isBlockingDropdownHovered && (commentHoverLock || isHovering)
  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const hasActiveFloatingHover = isButtonHovered || isFloatingHoverActive
  const suppressHoverFromGlobalSelectionReleaseRaw = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressFileManagerHoverUntil ?? 0)
  const suppressHoverFromGlobalSelectionRelease = suppressHoverFromGlobalSelectionReleaseRaw && !hasActiveFloatingHover
  const rawSelectionHighlight = selected && !isGlobalDragHoverLocked && !isExternalFileDragging && !isDragOver && !suppressSelectionHighlight

  // Stabilize selection highlight: absorb transient false→true bounces within a single
  // animation frame so that CSS opacity never briefly drops to 0.
  const [selectionHighlightActive, setSelectionHighlightActive] = useState(false)
  const selectionHighlightRafRef = useRef<number | null>(null)
  useEffect(() => {
    if (rawSelectionHighlight) {
      if (selectionHighlightRafRef.current != null) {
        cancelAnimationFrame(selectionHighlightRafRef.current)
        selectionHighlightRafRef.current = null
      }
      setSelectionHighlightActive(true)
    } else {
      if (suppressSelectionHighlight) {
        if (selectionHighlightRafRef.current != null) {
          cancelAnimationFrame(selectionHighlightRafRef.current)
          selectionHighlightRafRef.current = null
        }
        setSelectionHighlightActive(false)
        return
      }
      if (selectionHighlightRafRef.current != null) return
      selectionHighlightRafRef.current = requestAnimationFrame(() => {
        selectionHighlightRafRef.current = null
        setSelectionHighlightActive(false)
      })
    }
    return () => {
      if (selectionHighlightRafRef.current != null) {
        cancelAnimationFrame(selectionHighlightRafRef.current)
        selectionHighlightRafRef.current = null
      }
    }
  }, [rawSelectionHighlight, suppressSelectionHighlight])

  const ghostBorderActive = isLocalGhostSessionActive && isGlobalDragHoverLocked && !suppressGhostBorderVisual
  const effectiveHoverVisible = effectiveHover && !suppressHoverFromGlobalSelectionRelease
  const floatingIconHoverActive = !suppressHoverAfterDeselect && !isGhostFadeOutActive && !isGlobalDragHoverLocked && !isExternalFileDragging && !suppressHoverFromGlobalSelectionRelease && hasActiveFloatingHover && effectiveHover
  const surfaceOverlayActive = effectiveHoverVisible || ghostBorderActive || isGhostFadeOutActive
  const unifiedBorderActive = selectionHighlightActive || ghostBorderActive || isGhostFadeOutActive || floatingIconHoverActive
  hoverRetentionStateRef.current = { isHovering, commentHoverLock, hasActiveFloatingHover }

  // Clean up stale floating hover when widget hover disappears
  // (handles race where floating icons unmount before onMouseLeave fires)
  useEffect(() => {
    if (!effectiveHover && hasActiveFloatingHover) {
      setIsButtonHovered(false)
      setIsFloatingHoverActive(false)
    }
  }, [effectiveHover, hasActiveFloatingHover])

  useEffect(() => {
    if (!unifiedBorderActive) return
    const frame = widgetRef.current?.querySelector('[data-filemanager-frame="true"]') as HTMLElement | null
    if (!frame) return
    const overlays = frame.querySelectorAll('[data-cs-widget-hover-outline="true"]')
    overlays.forEach((overlay) => overlay.remove())
  }, [unifiedBorderActive])

  useEffect(() => {
    const wasSelected = prevSelectedForHoverRef.current

    if (selected) {
      if (suppressHoverAfterDeselectTimerRef.current != null) {
        window.clearTimeout(suppressHoverAfterDeselectTimerRef.current)
        suppressHoverAfterDeselectTimerRef.current = null
      }
      if (suppressHoverAfterDeselect) {
        setSuppressHoverAfterDeselect(false)
      }
      prevSelectedForHoverRef.current = true
      return
    }

    if (wasSelected) {
      if (suppressHoverAfterDeselectTimerRef.current != null) {
        window.clearTimeout(suppressHoverAfterDeselectTimerRef.current)
      }
      const hoverRetentionState = hoverRetentionStateRef.current
      if (hoverRetentionState.isHovering || hoverRetentionState.commentHoverLock || hoverRetentionState.hasActiveFloatingHover) {
        setSuppressHoverAfterDeselect(false)
        prevSelectedForHoverRef.current = false
        return
      }
      setSuppressHoverAfterDeselect(true)
      suppressHoverAfterDeselectTimerRef.current = window.setTimeout(() => {
        suppressHoverAfterDeselectTimerRef.current = null
        setSuppressHoverAfterDeselect(false)
      }, 170)
    }

    prevSelectedForHoverRef.current = false
  }, [selected, suppressHoverAfterDeselect])

  useEffect(() => {
    return () => {
      if (suppressHoverAfterDeselectTimerRef.current != null) {
        window.clearTimeout(suppressHoverAfterDeselectTimerRef.current)
      }
    }
  }, [])

  // === PRE-COMPUTED VALUES FOR RENDER ===
  // Pre-compute child count per folder (avoids O(n²) items.filter inside render loop)
  const childCountMap = useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of items) {
      if (item.parentId) {
        map[item.parentId] = (map[item.parentId] || 0) + 1
      }
    }
    return map
  }, [items])

  // === RENDER ===
  return (
    <div
      className="filemanager-wrapper" role="group" aria-label="File manager"
      style={{ width: '100%' }}
    >
      <div
        ref={widgetRef}
        style={{
          position: 'relative',
          width: '100%',
          fontFamily: TYPOGRAPHY.fontFamily,
        }}
      >
      <FloatingButtons
        isHovering={effectiveHoverVisible}
        isWidgetSelected={true}
        isButtonHovered={isButtonHovered}
        setIsButtonHovered={setIsButtonHovered}
        onFloatingHoverChange={setIsFloatingHoverActive}
        onEdit={() => {
          // Initialize settings state from current config
          setSettingsTitle(config.title)
          setSettingsStorageGB(Math.round(config.maxStorageBytes / (1024 * 1024 * 1024)))
          setSettingsDefaultView(viewMode)
          setSettingsPreviewDefault(showPreview)
          // Initialize background draft from saved values
          setSettingsBgColor(bgColor)
          setSettingsBgPresetId(bgPresetId)
          setSettingsBgImage(bgImage)
          setSettingsBgPosition(bgPosition)
          setSettingsBgZoom(bgZoom)
          setShowSettings(true)
        }}
        onCopyWidget={handleCopyWidget}
        onCutWidget={handleCutWidget}
        onCommentWidget={onCommentWidget}
        onDelete={handleDeleteWidget}
        widgetRef={widgetRef}
        editLabel="Edit widget"
        copyLabel="Duplicate widget"
        deleteLabel="Delete widget"
        dragLabel="Move widget"
        menuTitle="File manager"
        menuIcon="fileManager"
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

      {/* Main Widget Container */}
      <div
        data-filemanager-frame="true"
        style={{
          position: 'relative',
          marginTop: hideTopButtons ? 0 : SPACING.lg,
          overflow: 'visible',
          borderRadius: 8,
        }}
      >
      <div
        data-filemanager-border="selection"
        style={{
          position: 'absolute',
          top: -1.5,
          left: -1.5,
          right: -1.5,
          bottom: -1.5,
          boxShadow: 'inset 0 0 0 2px #5c5e60',
          borderRadius: 'inherit',
          pointerEvents: 'none',
          zIndex: 15,
          opacity: unifiedBorderActive ? 1 : 0,
          transition: 'none',
        }}
      />

      <div
        data-filemanager-main="true"
        style={{
          zIndex: 1,
          backgroundImage: bgImage
            ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`
            : (bgColor?.startsWith('linear-gradient') || bgColor?.startsWith('radial-gradient'))
              ? bgColor
              : undefined,
          backgroundColor: (bgPresetId === 'lava' || bgPresetId === 'breathe')
            ? 'transparent'
            : (bgColor && !bgColor.startsWith('linear-gradient') && !bgColor.startsWith('radial-gradient'))
              ? bgColor
              : undefined,
          backgroundSize: bgImage
            ? `${bgZoom}%`
            : bgPresetId === 'shimmer'
              ? '300% 100%'
              : bgPresetId === 'drift'
                ? '400% 400%'
                : 'cover',
          backgroundClip: 'padding-box',
          backgroundPosition: bgImage ? `${bgPosition.x}% ${bgPosition.y}%` : undefined,
          backgroundRepeat: 'no-repeat',
          animation: !bgImage && bgPresetId ? BG_PRESETS.find(p => p.id === bgPresetId)?.animation : undefined,
          border: '1px solid rgba(0,0,0,0.18)',
          borderRadius: 8,
          boxShadow: surfaceOverlayActive
            ? 'inset 0 0 0 9999px rgba(0,0,0,0.06), inset 0 0 8px rgba(0,0,0,0.04)'
            : 'inset 0 0 8px rgba(0,0,0,0.04)',
          transition: 'border-color 0.15s ease',
          boxSizing: 'border-box',
          overflow: 'hidden',
          fontFamily: TYPOGRAPHY.fontFamily,
          minWidth: 60,
          height: 270,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          userSelect: 'none',
          WebkitUserSelect: 'none',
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
        onMouseDownCapture={(e) => {
          const target = e.target as HTMLElement
          const isTextInputTarget = !!target.closest('input, textarea')

          if (!isTextInputTarget) {
            e.preventDefault()
            clearPageCursor()
            desktopRef.current?.focus({ preventScroll: true })
          }

        }}
        onDoubleClickCapture={(e) => {
          const target = e.target as HTMLElement
          const isTextInputTarget = !!target.closest('input, textarea')
          if (!isTextInputTarget) {
            e.preventDefault()
            clearPageCursor()
          }
        }}
        onDragEnter={(e) => {
          if (!e.dataTransfer?.types?.includes('Files')) return
          ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1400
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer?.types?.includes('Files')) return
          ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 1400
        }}
      >
        {/* Animated Backgrounds */}
        {bgPresetId === 'lava' && !bgImage && <LavaLampBg />}
        {bgPresetId === 'breathe' && !bgImage && <FloatingOrbsBg />}

        {/* Header - Glassmorphism (floating over content) */}
        <div style={{
          padding: compactHeader ? '8px' : '10px 14px',
          flexDirection: compactHeader ? 'column' : 'row',
          borderBottom: '1px solid rgba(255,255,255,0.3)',
          background: 'radial-gradient(220px 140px at 50% 50%, rgba(255, 255, 255, 0.40) 0%, rgba(255, 255, 255, 0.18) 32%, rgba(255, 255, 255, 0.0) 62%), rgba(255, 255, 255, 0.52)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: containerWidth <= 520 ? 6 : SPACING.md,
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          boxShadow: 'inset 0 4px 6px -4px rgba(0,0,0,0.04), inset 4px 0 6px -4px rgba(0,0,0,0.04), inset -4px 0 6px -4px rgba(0,0,0,0.04), 0 1px 3px rgba(0,0,0,0.05)',
        }}>
          {/* Breadcrumb Navigation */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: SPACING.xs,
            fontSize: TYPOGRAPHY.fontSize.sm,
            minWidth: 0,
            flex: 1,
            width: compactHeader ? '100%' : undefined,
            maxWidth: compactHeader ? '100%' : 400,
          }}>
            <button
              onClick={() => navigateToFolder(null)}
              style={{
                background: 'none',
                border: 'none',
                padding: '2px 6px',
                borderRadius: 4,
                cursor: 'pointer',
                color: currentFolderId ? COLORS.secondaryText : COLORS.primaryText,
                fontWeight: 600,
                fontFamily: 'inherit',
                fontSize: 10,
                lineHeight: 1,
                marginLeft: -4,
                transition: 'background 0.15s ease',
                flexShrink: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = COLORS.hover
                showWidgetTooltip(e.currentTarget, 'Go to root folder')
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                hideWidgetTooltip()
              }}
              onFocus={(e) => showWidgetTooltip(e.currentTarget, 'Go to root folder')}
              onBlur={hideWidgetTooltip}
            >
              Files
            </button>
            {/* Collapsed breadcrumb with dropdown for middle folders */}
            {breadcrumbPath.length > 2 && (
              <>
                <span style={{ color: COLORS.mutedText, flexShrink: 0 }}>/</span>
                <div style={{ position: 'relative' }}>
                  <button
                    onClick={() => setShowBreadcrumbDropdown(!showBreadcrumbDropdown)}
                    data-breadcrumb-dropdown
                    style={{
                      background: showBreadcrumbDropdown ? COLORS.hover : 'none',
                      border: 'none',
                      padding: '2px 6px',
                      borderRadius: 4,
                      cursor: 'pointer',
                      color: COLORS.secondaryText,
                      fontFamily: 'inherit',
                      fontSize: 10,
                      lineHeight: 1,
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = COLORS.hover
                      showWidgetTooltip(e.currentTarget, 'Show folder history')
                    }}
                    onMouseLeave={(e) => {
                      if (!showBreadcrumbDropdown) e.currentTarget.style.background = 'transparent'
                      hideWidgetTooltip()
                    }}
                    onFocus={(e) => showWidgetTooltip(e.currentTarget, 'Show folder history')}
                    onBlur={hideWidgetTooltip}
                  >
                    ...
                  </button>
                  {/* Dropdown with middle folders */}
                  {showBreadcrumbDropdown && (
                    <div
                      data-breadcrumb-dropdown
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        marginTop: 4,
                        background: COLORS.white,
                        border: `1px solid ${COLORS.borderDefault}`,
                        borderRadius: 8,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        zIndex: Z_INDEX.contextMenu,
                        minWidth: 120,
                        maxWidth: 200,
                        opacity: 0,
                        transform: 'scale(0.96)',
                        animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                      }}
                    >
                      {breadcrumbPath.slice(0, -1).map((folder, idx) => (
                        <button
                          key={folder.id}
                          onClick={() => {
                            navigateToFolder(folder.id)
                            setShowBreadcrumbDropdown(false)
                          }}
                          style={{
                            display: 'block',
                            width: '100%',
                            padding: `${SPACING.sm}px ${SPACING.md}px`,
                            background: 'none',
                            border: 'none',
                            textAlign: 'left',
                            cursor: 'pointer',
                            color: COLORS.primaryText,
                            fontSize: TYPOGRAPHY.fontSize.sm,
                            fontFamily: 'inherit',
                            borderRadius: idx === 0 ? '6px 6px 0 0' : idx === breadcrumbPath.length - 2 ? '0 0 6px 6px' : 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                        >
                          {folder.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
            {/* Show first folder if only 1-2 in path */}
            {breadcrumbPath.length > 0 && breadcrumbPath.length <= 2 && breadcrumbPath.slice(0, -1).map((folder) => (
              <React.Fragment key={folder.id}>
                <span style={{ color: COLORS.mutedText, flexShrink: 0 }}>/</span>
                <button
                  onClick={() => navigateToFolder(folder.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '2px 6px',
                    borderRadius: 4,
                    cursor: 'pointer',
                    color: COLORS.secondaryText,
                    fontWeight: TYPOGRAPHY.fontWeight.normal,
                    fontFamily: 'inherit',
                    fontSize: 10,
                    lineHeight: 1,
                    transition: 'background 0.15s ease',
                    maxWidth: 120,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flexShrink: 1,
                    minWidth: 0,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = COLORS.hover
                    showWidgetTooltip(e.currentTarget, `Open ${folder.name}`)
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent'
                    hideWidgetTooltip()
                  }}
                  onFocus={(e) => showWidgetTooltip(e.currentTarget, `Open ${folder.name}`)}
                  onBlur={hideWidgetTooltip}
                >
                  {folder.name}
                </button>
              </React.Fragment>
            ))}
            {/* Current folder (last in path) */}
            {breadcrumbPath.length > 0 && (
              <>
                <span style={{ color: COLORS.mutedText, flexShrink: 0 }}>/</span>
                <span
                  style={{
                    padding: '2px 6px',
                    color: COLORS.primaryText,
                    fontWeight: TYPOGRAPHY.fontWeight.semibold,
                    fontFamily: 'inherit',
                    fontSize: 10,
                    lineHeight: 1,
                    maxWidth: 150,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flexShrink: 1,
                    minWidth: 0,
                  }}
                >
                  {breadcrumbPath[breadcrumbPath.length - 1].name}
                </span>
              </>
            )}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: compactHeader ? 4 : SPACING.sm, minWidth: 0, flexShrink: 1, width:compactHeader?'100%':undefined, justifyContent:'space-between' }}>
            {/* View Mode Toggle */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              background: COLORS.surface,
              borderRadius: 4,
              gap: 2,
            }}>
              <button
                aria-label="Grid view" onClick={() => setViewMode('grid')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: compactButtonSize.width,
                  height: compactButtonSize.height,
                  background: viewMode === 'grid' ? COLORS.white : 'transparent',
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  color: viewMode === 'grid' ? COLORS.primaryText : COLORS.mutedText,
                  transition: 'all 0.15s ease',
                  boxShadow: viewMode === 'grid' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                }}
                onMouseEnter={(e) => showWidgetTooltip(e.currentTarget, 'Grid view')}
                onMouseLeave={hideWidgetTooltip}
                onFocus={(e) => showWidgetTooltip(e.currentTarget, 'Grid view')}
                onBlur={hideWidgetTooltip}
              >
                <GridViewIcon size={compactButtonSize.icon} />
              </button>
              <button
                aria-label="List view" onClick={() => setViewMode('list')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: compactButtonSize.width,
                  height: compactButtonSize.height,
                  background: viewMode === 'list' ? COLORS.white : 'transparent',
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  color: viewMode === 'list' ? COLORS.primaryText : COLORS.mutedText,
                  transition: 'all 0.15s ease',
                  boxShadow: viewMode === 'list' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                }}
                onMouseEnter={(e) => showWidgetTooltip(e.currentTarget, 'List view')}
                onMouseLeave={hideWidgetTooltip}
                onFocus={(e) => showWidgetTooltip(e.currentTarget, 'List view')}
                onBlur={hideWidgetTooltip}
              >
                <ListViewIcon size={compactButtonSize.icon} />
              </button>
            </div>

            {/* Search Input */}
            <div ref={searchInputContainerRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                id="filemanager-search-input"
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                style={{
                  width: searchInputBaseWidth,
                  height: headerControlHeight,
                  padding: '0 6px',
                  paddingLeft: 20,
                  border: `1px solid ${isSearchFocused ? COLORS.borderActive : COLORS.borderDefault}`,
                  borderRadius: 4,
                  fontSize: 10,
                  lineHeight: 1,
                  fontFamily: 'inherit',
                  outline: 'none',
                  background: COLORS.white,
                  boxSizing: 'border-box',
                  transition: 'border-color 0.15s ease',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = COLORS.borderActive
                  setIsSearchFocused(true)
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = COLORS.borderDefault
                  setIsSearchFocused(false)
                }}
              />
              {/* Search Icon */}
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke={COLORS.mutedText}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  position: 'absolute',
                  left: 6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  pointerEvents: 'none',
                }}
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              {/* Clear button */}
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('')
                    setIsSearchFocused(false)
                    searchInputRef.current?.blur()
                    hideWidgetTooltip()
                  }}
                  style={{
                    position: 'absolute',
                    right: 4,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 16,
                    height: 16,
                    border: 'none',
                    background: COLORS.surface,
                    borderRadius: '50%',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                  }}
                  onMouseEnter={(e) => showWidgetTooltip(e.currentTarget, 'Clear search')}
                  onMouseLeave={hideWidgetTooltip}
                  onFocus={(e) => showWidgetTooltip(e.currentTarget, 'Clear search')}
                  onBlur={hideWidgetTooltip}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={COLORS.mutedText} strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {/* Sort Dropdown */}
            <div style={{ position: 'relative' }} data-sort-dropdown>
              <button
                onClick={() => setShowSortDropdown(!showSortDropdown)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  height: headerControlHeight,
                  boxSizing: 'border-box',
                  gap: 2,
                  padding: '0 5px',
                  background: showSortDropdown ? COLORS.selected : 'transparent',
                  border: `1px solid ${showSortDropdown ? COLORS.selectedBorder : COLORS.borderDefault}`,
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 9,
                  lineHeight: 1,
                  fontFamily: 'inherit',
                  color: COLORS.primaryText,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  showWidgetTooltip(e.currentTarget, 'Sort')
                  if (!showSortDropdown) e.currentTarget.style.background = COLORS.hover
                }}
                onMouseLeave={(e) => {
                  if (!showSortDropdown) e.currentTarget.style.background = 'transparent'
                  hideWidgetTooltip()
                }}
                onFocus={(e) => showWidgetTooltip(e.currentTarget, 'Sort')}
                onBlur={hideWidgetTooltip}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M3 6h18M6 12h12M9 18h6" />
                </svg>
                <span>
                  {sortBy === 'name' ? 'Name' : sortBy === 'date' ? 'Date' : sortBy === 'size' ? 'Size' : sortBy === 'type' ? 'Type' : 'Tag'}
                </span>
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d={sortDirection === 'asc' ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'} />
                </svg>
              </button>

              {showSortDropdown && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    right: 0,
                    background: COLORS.white,
                    border: `1px solid ${COLORS.borderDefault}`,
                    borderRadius: 8,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    padding: 4,
                    zIndex: Z_INDEX.contextMenu,
                    minWidth: 118,
                    animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                    opacity: 0,
                    transform: 'scale(0.96)',
                  }}
                >
                  {[
                    { key: 'date', label: 'Date' },
                    { key: 'name', label: 'Name' },
                    { key: 'size', label: 'Size' },
                    { key: 'type', label: 'Type' },
                    { key: 'tag', label: 'Tag' },
                  ].map((option) => (
                    <button
                      key={option.key}
                      onClick={() => {
                        if (sortBy === option.key) {
                          setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')
                        } else {
                          setSortBy(option.key as typeof sortBy)
                          setSortDirection('asc')
                        }
                        setShowSortDropdown(false)
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '2px 6px',
                        background: sortBy === option.key ? COLORS.selected : 'transparent',
                        border: 'none',
                        borderRadius: 4,
                        fontSize: 10,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                        color: COLORS.primaryText,
                        transition: 'background 0.1s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (sortBy !== option.key) e.currentTarget.style.background = COLORS.hover
                      }}
                      onMouseLeave={(e) => {
                        if (sortBy !== option.key) e.currentTarget.style.background = 'transparent'
                      }}
                    >
                      <span>{option.label}</span>
                      {sortBy === option.key && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <path d={sortDirection === 'asc' ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'} />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Preview Panel Toggle */}
            <button
              aria-label={showPreview?"Hide preview":"Show preview"} onClick={() => setShowPreview(!showPreview)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: compactButtonSize.width,
                height: compactButtonSize.height,
                background: showPreview ? COLORS.selected : 'transparent',
                border: `1px solid ${showPreview ? COLORS.selectedBorder : COLORS.borderDefault}`,
                borderRadius: 4,
                cursor: 'pointer',
                color: showPreview ? COLORS.primaryText : COLORS.mutedText,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                showWidgetTooltip(e.currentTarget, showPreview ? 'Hide preview' : 'Show preview')
                if (!showPreview) e.currentTarget.style.background = COLORS.hover
              }}
              onMouseLeave={(e) => {
                if (!showPreview) e.currentTarget.style.background = 'transparent'
                hideWidgetTooltip()
              }}
              onFocus={(e) => showWidgetTooltip(e.currentTarget, showPreview ? 'Hide preview' : 'Show preview')}
              onBlur={hideWidgetTooltip}
            >
              <PreviewIcon size={compactButtonSize.icon} />
            </button>

            <button
              aria-label="New folder" onClick={createFolder}
              style={{
                display: 'flex',
                alignItems: 'center',
                height: headerControlHeight,
                boxSizing: 'border-box',
                gap: SPACING.xs,
                padding: '0 6px',
                minWidth: 0,
                maxWidth: actionButtonMaxWidth,
                flexShrink: 1,
                background: COLORS.white,
                color: COLORS.primaryText,
                border: `1px solid ${COLORS.borderDefault}`,
                borderRadius: 6,
                fontSize: actionButtonFontSize,
                lineHeight: 1,
                fontFamily: 'inherit',
                fontWeight: TYPOGRAPHY.fontWeight.normal,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = COLORS.borderHover
                e.currentTarget.style.background = COLORS.hover
                showOverflowOnlyTooltip(e.currentTarget, newFolderLabelRef.current, 'New folder')
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = COLORS.borderDefault
                e.currentTarget.style.background = COLORS.white
                hideWidgetTooltip()
              }}
              onFocus={(e) => showOverflowOnlyTooltip(e.currentTarget, newFolderLabelRef.current, 'New folder')}
              onBlur={hideWidgetTooltip}
            >
              <PlusIcon size={actionButtonIconSize} />
              <span ref={newFolderLabelRef} style={{display:iconActions?"none":undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>New folder</span>
            </button>
            <button
              aria-label="Add files" onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'flex',
                alignItems: 'center',
                height: headerControlHeight,
                boxSizing: 'border-box',
                gap: SPACING.xs,
                padding: '0 6px',
                minWidth: 0,
                maxWidth: actionButtonMaxWidth,
                flexShrink: 1,
                background: COLORS.buttonPrimary,
                color: COLORS.white,
                border: '1px solid transparent',
                borderRadius: 6,
                fontSize: actionButtonFontSize,
                lineHeight: 1,
                fontFamily: 'inherit',
                fontWeight: TYPOGRAPHY.fontWeight.normal,
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = COLORS.buttonPrimaryHover
                showOverflowOnlyTooltip(e.currentTarget, uploadLabelRef.current, 'Add files')
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = COLORS.buttonPrimary
                hideWidgetTooltip()
              }}
              onFocus={(e) => showOverflowOnlyTooltip(e.currentTarget, uploadLabelRef.current, 'Add files')}
              onBlur={hideWidgetTooltip}
            >
              <svg width={actionButtonIconSize} height={actionButtonIconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span ref={uploadLabelRef} style={{display:iconActions?"none":undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Add files</span>
            </button>


          </div>
        </div>

        {/* Content Wrapper - Desktop + Preview side by side */}
        <div style={{
          display: 'flex',
          flex: 1,
          minHeight: 0, // Important for flex children to scroll
        }}>
          {/* Desktop Area Wrapper - contains border and scroll area */}
          <div
            className="filemanager-desktop-dropzone"
            style={{
              flex: 1,
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              transition: 'background 0.15s ease',
            }}
          >
            {isDragOver && (
              <div
                style={{
                  position: 'absolute',
                  top: compactHeader ? 57 : 41.5,
                  right: 0,
                  bottom: 38.3,
                  left: 0,
                  border: `1px dashed ${COLORS.borderActive}`,
                  borderRadius: 6,
                  pointerEvents: 'none',
                  zIndex: 12,
                }}
              />
            )}

            {/* Desktop Area - Scrollable with Lasso & Drag support */}
            <div
              ref={desktopRef}
              tabIndex={-1}
              className="filemanager-scroll-area"
              style={{
                flex: 1,
                paddingTop: compactHeader ? 70 : 56, // Space below header
                paddingBottom: 56, // Space above footer
                paddingLeft: SPACING.lg,
                paddingRight: SPACING.lg + 4,
                marginRight: -4,
                background: 'transparent',
                transition: 'background 0.15s ease',
                position: 'relative',
                overflowY: 'auto', // Show scrollbar only when needed
                overflowX: lasso.isActive ? 'visible' : 'hidden',
                overscrollBehaviorY: 'contain',
                cursor: lasso.isActive ? 'crosshair' : itemDrag.isDragging ? 'grabbing' : 'default',
                userSelect: 'none',
                scrollbarGutter: 'stable',
              }}
              onDropCapture={handleDrop}
              onDragOverCapture={handleDragOver}
              onDragLeave={handleDragLeave}
              onContextMenu={(e) => handleContextMenu(e, null, 'empty')}
              onClickCapture={(e) => {
                const target = e.target as HTMLElement
                if (target.closest('[data-item-id]')) {
                  e.stopPropagation()
                }
              }}
              onDoubleClickCapture={(e) => {
                const target = e.target as HTMLElement
                if (target.closest('[data-item-id]')) {
                  logDoubleClickDebug('desktop-doubleclick-capture-item', {
                    targetTag: target.tagName,
                    targetClass: target.className,
                  })
                  e.preventDefault()
                  e.stopPropagation()
                }
              }}
              onDoubleClick={(e) => {
                logDoubleClickDebug('desktop-doubleclick', {
                  targetTag: (e.target as HTMLElement).tagName,
                  targetClass: (e.target as HTMLElement).className,
                })
                e.stopPropagation()
                ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                clearPageCursor()
              }}
              onMouseDown={handleLassoStart}
              onMouseMove={(e) => {
                handleItemDragMove(e)
              }}
              onMouseUp={() => {
                if (lasso.isActive) handleLassoEnd()
                handleItemDragEnd()
              }}
              onMouseLeave={() => {
                // Keep drag active outside widget; drop must only happen on mouseup.
              }}
            >
              {itemDrag.isDragging && !isDragOver && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    bottom: 0,
                    left: 0,
                    background: 'rgba(255,255,255,0.34)',
                    pointerEvents: 'none',
                    zIndex: 3,
                    transition: 'opacity 0.15s ease',
                  }}
                />
              )}

              {isDragOver && (
                <div style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                  zIndex: Z_INDEX.itemDragging,
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 12px',
                    borderRadius: 999,
                    border: `1px solid ${COLORS.borderDefault}`,
                    background: 'rgba(255,255,255,0.78)',
                    backdropFilter: 'blur(10px) saturate(160%)',
                    WebkitBackdropFilter: 'blur(10px) saturate(160%)',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                    maxWidth: 300,
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <span style={{ fontSize: TYPOGRAPHY.fontSize.sm, fontWeight: TYPOGRAPHY.fontWeight.medium, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {dragPreviewFiles.length > 0
                        ? `${dragPreviewFiles.length} ${dragPreviewFiles.length === 1 ? 'File' : 'Files'} to add`
                        : 'Drop files here'}
                    </span>
                  </div>
                </div>
              )}

          {/* Lasso Selection Rectangle */}
          {lasso.isActive && (
            <div
              data-lasso-rect
              ref={lassoRectRef}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 0,
                height: 0,
                background: 'rgba(108, 155, 207, 0.15)',
                border: '1px solid rgba(108, 155, 207, 0.6)',
                borderRadius: 2,
                pointerEvents: 'none',
                zIndex: 2,
              }}
            />
          )}

          {/* Items Container - Grid or List View */}
          {folders.length === 0 && files.length === 0 ? (
            // === EMPTY STATE ===
            <>
            <div style={{
              position: 'absolute',
              top: compactHeader ? 70 : 56,
              right: SPACING.lg,
              bottom: 56,
              left: SPACING.lg,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: isDragOver ? 0 : 1, // Hide when dragging files over
              paddingTop: 0,
              transition: 'opacity 0.15s ease',
              pointerEvents: 'none',
              zIndex: 1,
            }}>
              <div style={{
                width: 54,
                height: 54,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 44,
                lineHeight: 1,
              }}>📁</div>
              <div style={{
                fontSize: 12,
                fontFamily: TYPOGRAPHY.fontFamily,
                color: bgPresetId === 'lava' ? '#2C2F2E' : COLORS.secondaryText,
                textAlign: 'center',
                lineHeight: 1.4,
                maxWidth: 280,
              }}>
                {searchQuery ? (
                  <>No results for "{searchQuery}"</>
                ) : (
                  <>
                    <div>This folder is empty</div>
                    <div style={{ fontSize: 10, color: bgPresetId === 'lava' ? '#555' : '#aaa', marginTop: 6, lineHeight: 1.4 }}>
                      Drag files here or click "Add files"
                    </div>
                  </>
                )}
              </div>
            </div>

            </>
          ) : viewMode === 'grid' ? (
            // === GRID VIEW ===
            <div style={{
              position: 'relative',
              minHeight: gridRequiredHeight > 0 ? gridRequiredHeight : undefined,
              opacity: isDragOver ? 0.3 : (isTransitioning && transitionPhase === 'exit') ? 0 : 1,
              transform: isTransitioning
                ? transitionPhase === 'exit'
                  ? `translateX(${transitionDirection === 'in' ? '-16px' : '16px'})`  // Exit: slide in direction
                  : `translateX(${transitionDirection === 'in' ? '16px' : '-16px'})`  // Enter: start from opposite
                : 'translateX(0)',
              transition: transitionPhase === 'enter'
                ? 'opacity 0.12s ease-out, transform 0.12s ease-out'
                : 'opacity 0.1s ease-out, transform 0.1s ease-out',
            }}>
              {/* Drop position indicator (persistent, shown/hidden via DOM) */}
              <div
                ref={gridDropIndicatorRef}
                style={{
                  display: 'none',
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: gridSize.cellWidth,
                  height: gridSize.cellHeight,
                  borderRadius: 8,
                  border: `2px dashed ${COLORS.borderActive}`,
                  background: COLORS.hover,
                  pointerEvents: 'none',
                  transition: 'left 0.15s cubic-bezier(0.4, 0, 0.2, 1), top 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
                  zIndex: 100,
                }}
              />

              {/* All items (folders and files together) */}
              {sortedItems.map((item, index) => {
                const drag = itemDragRef.current
                // Only consider item as "dragged" if actual dragging has started (not just mousedown)
                const isDragged = drag.isDragging && drag.draggedIds.includes(item.id)

                // Items always render at their static index position
                // Visual shifts during drag are handled by direct DOM manipulation (applyDragVisualsToDOM)
                const gridPos = {
                  x: gridOffsetX + (index % gridColumns) * (gridSize.cellWidth + SPACING.md),
                  y: Math.floor(index / gridColumns) * (gridSize.cellHeight + GRID_GAP_V)
                }

                // Calculate transform for dragged item or snap animation
                const snapOffset = snapDropPosition[item.id]
                let itemTransform = ''

                // Multi-drag stack effect: secondary items stack behind the first dragged item
                const draggedIdsList = drag.draggedIds
                const draggedIndexInSelection = draggedIdsList.indexOf(item.id)
                const isMultiDrag = draggedIdsList.length > 1

                if (isDragged) {
                  if (isMultiDrag && draggedIndexInSelection > 0) {
                    // Secondary dragged items: stack behind with horizontal offset only
                    // Max 3 visible in stack, rest hidden
                    if (draggedIndexInSelection < 3) {
                      const stackOffsetX = draggedIndexInSelection * 8 // 8px horizontal offset per item
                      itemTransform = `translate(calc(var(--fm-drag-x, 0px) + ${stackOffsetX}px), var(--fm-drag-y, 0px))`
                    } else {
                      // Hide items beyond 3rd in stack
                      itemTransform = 'translate(var(--fm-drag-x, 0px), var(--fm-drag-y, 0px)) scale(0)'
                    }
                  } else {
                    // Primary dragged item (or single drag)
                    itemTransform = 'translate(var(--fm-drag-x, 0px), var(--fm-drag-y, 0px))'
                  }
                } else if (snapOffset) {
                  // Snap animation: start at offset position, will animate to translate(0,0)
                  itemTransform = `translate(${snapOffset.x}px, ${snapOffset.y}px)`
                }

                const isFolder = item.type === 'folder'
                const folder = isFolder ? item as FolderItem : null
                const file = !isFolder ? item as FileItem : null

                // Z-index for stacked items: primary on top, secondary below
                // Folder drop-target highlight is handled via DOM (applyDragVisualsToDOM)
                const dragZIndex = isDragged
                  ? (isMultiDrag ? 100 - draggedIndexInSelection : 100)
                  : deletingIds.has(item.id) ? 50
                  : 1

                // Should animate? During drag shift, or snap animation after drop
                const shouldAnimate = (!isDragged && drag.isDragging) || snapAnimatingIds.has(item.id)

                return (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    data-item-index={index}
                    onContextMenu={(e) => { e.stopPropagation(); handleContextMenu(e, item.id, item.type) }}
                    style={{
                      position: 'absolute',
                      left: gridPos.x,
                      top: gridPos.y,
                      transform: itemTransform,
                      width: gridSize.cellWidth,
                      padding: SPACING.sm,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: SPACING.xs,
                      borderRadius: 8,
                      cursor: itemDrag.isDragging && itemDrag.draggedIds.includes(item.id) ? 'grabbing' : 'grab',
                      background: selectedIds.has(item.id)
                        ? COLORS.selected
                        : 'transparent',
                      border: isDragged
                        ? `2px solid ${selectedIds.has(item.id) ? COLORS.selectedBorder : COLORS.widgetBorder}`
                        : `2px solid ${selectedIds.has(item.id) ? COLORS.selectedBorder : 'transparent'}`,
                      boxSizing: 'border-box',
                      transition: shouldAnimate
                        ? 'left 0.25s cubic-bezier(0.4, 0, 0.2, 1), top 0.25s cubic-bezier(0.4, 0, 0.2, 1), transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s ease'
                        : (isDragged || deletingIds.has(item.id) || recentlyDroppedIds.has(item.id))
                          ? 'none'
                          : 'transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                      willChange: isDragged ? 'transform' : 'auto',
                      zIndex: dragZIndex,
                      boxShadow: isDragged
                        ? (isMultiDrag && draggedIndexInSelection === 0
                            ? `inset 0 0 0 1px ${selectedIds.has(item.id) ? COLORS.selectedBorder : COLORS.widgetBorder}, 0 16px 32px rgba(0,0,0,0.25)`
                            : `inset 0 0 0 1px ${selectedIds.has(item.id) ? COLORS.selectedBorder : COLORS.widgetBorder}, 0 12px 28px rgba(0,0,0,0.2)`)
                        : snapAnimatingIds.has(item.id)
                          ? '0 4px 12px rgba(0,0,0,0.15)'
                          : 'none',
                      animation: deletingIds.has(item.id) ? 'deleteFlyOut 300ms ease-out forwards' : 'none',
                      pointerEvents: lasso.isActive || deletingIds.has(item.id) || (isDragged && !isFolder) ? 'none' : 'auto',
                      opacity: isDragged
                        ? (isMultiDrag && draggedIndexInSelection >= 3 ? 0 : 0.95 - draggedIndexInSelection * 0.05)
                        : (clipboardIsCut && clipboardIds.includes(item.id)) ? 0.5 : 1,
                    }}
                    onMouseDown={(e) => {
                      handleItemDragStart(e, item.id)
                    }}
                    onDoubleClick={(e) => {
                      logDoubleClickDebug('grid-item-doubleclick', {
                        itemId: item.id,
                        itemType: item.type,
                      })
                      e.preventDefault()
                      e.stopPropagation()
                      ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                      if (isFolder) {
                        setItemDrag({ isDragging: false, draggedIds: [], startX: 0, startY: 0, offsetX: 0, offsetY: 0 })
                        openFolder(item.id)
                      } else {
                        downloadFile(item.id)
                      }
                      clearPageCursor()
                      requestAnimationFrame(() => clearPageCursor())
                    }}
                    onMouseEnter={(e) => {
                      // Hover effect for non-selected items when not dragging
                      if (!selectedIds.has(item.id) && !itemDrag.isDragging) {
                        e.currentTarget.style.background = COLORS.hover
                      }
                    }}
                    onMouseLeave={(e) => {
                      // Remove hover effect
                      if (!selectedIds.has(item.id) && !itemDrag.isDragging) {
                        e.currentTarget.style.background = 'transparent'
                      }
                    }}
                  >
                  {/* Multi-drag count badge */}
                  {isDragged && isMultiDrag && draggedIndexInSelection === 0 && (
                    <div style={{
                      position: 'absolute',
                      top: -8,
                      right: -8,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: COLORS.buttonPrimary,
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                      zIndex: 110,
                    }}>
                      {draggedIdsList.length}
                    </div>
                  )}
                  {/* Tag badge - top left */}
                  {item.tags && item.tags.length > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: SPACING.xs,
                      left: SPACING.xs,
                      display: 'flex',
                      gap: 2,
                      zIndex: 5,
                    }}>
                      {item.tags.slice(0, 2).map((tag) => (
                        <div
                          key={tag}
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            backgroundColor: TAGS[tag]?.color || COLORS.mutedText,
                            boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                          }}
                        />
                      ))}
                      {item.tags.length > 2 && (
                        <span style={{
                          fontSize: 7,
                          color: COLORS.secondaryText,
                          fontWeight: 600,
                          lineHeight: 1,
                        }}>+{item.tags.length - 2}</span>
                      )}
                    </div>
                  )}
                  {/* Icon: Folder or File */}
                  {isFolder ? (
                    <FolderIcon size={gridSize.iconSize} color={folder?.color ? FOLDER_COLORS[folder.color as keyof typeof FOLDER_COLORS] : COLORS.folderIcon} itemCount={childCountMap[item.id] || 0} />
                  ) : (
                    (() => {
                      const imageSrc = file && isImageFile(file.mimeType) ? (file.thumbnailUrl || file.url) : undefined
                      const pdfSrc = file && isPdfFile(file.mimeType) ? (file.thumbnailUrl || pdfThumbnails[file.id]) : undefined
                      const thumbSrc = imageSrc || pdfSrc
                      const fileIconSize = Math.round(gridSize.iconSize * 0.85) // Slightly smaller than folder icons
                      const fileIconMargin = gridSize.iconSize - fileIconSize // Push down to align names

                      if (!thumbSrc) return <div style={{ marginTop: fileIconMargin }}><FileIcon size={fileIconSize} emoji={file ? getFileIcon(file.mimeType) : '📄'} /></div>

                      return (
                        <div style={{
                          width: fileIconSize,
                          height: fileIconSize,
                          borderRadius: 8,
                          overflow: 'hidden',
                          border: `1px solid ${COLORS.borderDefault}`,
                          background: COLORS.white,
                          marginTop: fileIconMargin,
                        }}>
                          <img
                            src={thumbSrc}
                            alt={item.name}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: file && isPdfFile(file.mimeType) ? 'contain' : 'cover',
                            }}
                          />
                        </div>
                      )
                    })()
                  )}
                  {/* Name input or label */}
                  {editingId === item.id ? (
                    <input
                      aria-label="Rename item" id="filemanager-rename-input"
                      ref={editInputRef}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      onBlur={confirmRename}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      style={{
                        width: '100%',
                        fontSize: gridSize.fontSize,
                        fontFamily: TYPOGRAPHY.fontFamily,
                        textAlign: 'center',
                        border: `1px solid ${COLORS.borderActive}`,
                        borderRadius: 4,
                        padding: '2px 4px',
                        outline: 'none',
                      }}
                    />
                  ) : (
                    <>
                      <span style={{
                        fontSize: gridSize.fontSize,
                        fontFamily: TYPOGRAPHY.fontFamily,
                        color: COLORS.primaryText,
                        textAlign: 'center',
                        width: '100%',
                        display: 'block',
                        whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis',
                        lineHeight: 1.2,
                        overflow: 'hidden',
                        fontWeight: TYPOGRAPHY.fontWeight.medium,
                      }}>
                        {highlightMatch(item.name, searchQuery)}
                      </span>
                      {/* Show path when searching and item is not in current folder */}
                      {searchQuery.trim() && item.parentId !== currentFolderId && (
                        <span style={{
                          fontSize: 9,
                          fontFamily: TYPOGRAPHY.fontFamily,
                          color: COLORS.mutedText,
                          textAlign: 'center',
                          width: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 2,
                        }}>
                          {getItemPathString(item) || 'Root folder'}
                        </span>
                      )}
                    </>
                  )}
                </div>
                )
              })}
            </div>
          ) : (
            // === LIST VIEW ===
            <div
              data-list-items
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                position: 'relative',
                opacity: isDragOver ? 0.3 : (isTransitioning && transitionPhase === 'exit') ? 0 : 1,
                transform: isTransitioning
                  ? transitionPhase === 'exit'
                    ? `translateX(${transitionDirection === 'in' ? '-16px' : '16px'})`  // Exit: slide in direction
                    : `translateX(${transitionDirection === 'in' ? '16px' : '-16px'})`  // Enter: start from opposite
                  : 'translateX(0)',
                transition: transitionPhase === 'enter'
                  ? 'opacity 0.12s ease-out, transform 0.12s ease-out'
                  : 'opacity 0.1s ease-out, transform 0.1s ease-out',
              }}
              onMouseMove={(e) => {
                handleItemDragMove(e)
              }}
              onMouseUp={() => {
                if (lasso.isActive) handleLassoEnd()
                handleItemDragEnd()
              }}
              onMouseLeave={() => {
                // Keep lasso active on leave; global mouseUp handles end
              }}
            >
              {/* List Header */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: listColumnsTemplate,
                gap: SPACING.md,
                padding: `${SPACING.sm}px ${SPACING.md}px`,
                borderBottom: `1px solid ${COLORS.borderDefault}`,
                fontSize: TYPOGRAPHY.fontSize.xs,
                fontWeight: TYPOGRAPHY.fontWeight.medium,
                color: COLORS.mutedText,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}>
                <span>Name</span>
                <span style={{ textAlign: 'right' }}>Size</span>
                <span style={{ textAlign: 'right' }}>Modified</span>
              </div>

              {/* Persistent list drop indicator (shown/hidden via DOM) */}
              <div
                ref={listDropIndicatorRef}
                style={{
                  display: 'none',
                  position: 'absolute',
                  left: SPACING.md,
                  right: SPACING.md,
                  top: 0,
                  height: 32,
                  border: `2px dashed ${COLORS.borderActive}`,
                  background: COLORS.hover,
                  borderRadius: 8,
                  zIndex: 10,
                  pointerEvents: 'none',
                  transition: 'top 0.15s cubic-bezier(0.4, 0, 0.2, 1), height 0.15s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.12s ease',
                }}
              />

              {/* All items (folders and files together, sorted) */}
              {sortedItems.map((item, index) => {
                const isFolder = item.type === 'folder'
                const folder = isFolder ? item as FolderItem : null
                const file = !isFolder ? item as FileItem : null
                const isDragged = itemDrag.isDragging && itemDrag.draggedIds.includes(item.id)

                // Multi-drag stack effect for list view
                const draggedIdsList = itemDrag.draggedIds
                const draggedIndexInSelection = draggedIdsList.indexOf(item.id)
                const isMultiDrag = draggedIdsList.length > 1

                // Calculate transform for list view items during drag
                // All dragged items move together, staying in their relative positions
                let listItemTransform = 'none'
                let listItemOpacity = 1
                let listItemZIndex = 1

                if (isDragged) {
                  // All dragged items move together with the same offset
                  listItemTransform = 'translate(var(--fm-drag-x, 0px), var(--fm-drag-y, 0px))'
                  listItemOpacity = 0.9
                  listItemZIndex = 100

                  // Hide items beyond the 3rd in multi-drag
                  if (isMultiDrag && draggedIndexInSelection >= 3) {
                    listItemOpacity = 0
                    listItemZIndex = 90
                  }
                } else if (clipboardIsCut && clipboardIds.includes(item.id)) {
                  listItemOpacity = 0.5
                }

                return (
                  <div key={item.id} data-list-row-index={index} style={{ position: 'relative' }}>
                    {/* Multi-drag count badge for list view - moves with drag */}
                    {isDragged && isMultiDrag && draggedIndexInSelection === 0 && (
                      <div style={{
                        position: 'absolute',
                        top: -6,
                        right: SPACING.md,
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: COLORS.buttonPrimary,
                        color: '#fff',
                        fontSize: 11,
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                        zIndex: 110,
                        transform: 'translate(var(--fm-drag-x, 0px), var(--fm-drag-y, 0px))',
                      }}>
                        {draggedIdsList.length}
                      </div>
                    )}

                    <div
                      data-item-id={item.id}
                      onMouseDown={(e) => handleItemDragStart(e, item.id)}
                      onDoubleClick={(e) => {
                        logDoubleClickDebug('list-item-doubleclick', {
                          itemId: item.id,
                          itemType: item.type,
                        })
                        e.preventDefault()
                        e.stopPropagation()
                        ;(e.nativeEvent as Event).stopImmediatePropagation?.()
                        if (isFolder) {
                          openFolder(item.id)
                        } else {
                          downloadFile(item.id)
                        }
                        clearPageCursor()
                        requestAnimationFrame(() => clearPageCursor())
                      }}
                      onContextMenu={(e) => { e.stopPropagation(); handleContextMenu(e, item.id, item.type) }}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: listColumnsTemplate,
                        gap: SPACING.md,
                        padding: `${SPACING.sm}px ${SPACING.md}px`,
                        alignItems: 'center',
                        cursor: isDragged ? 'grabbing' : 'grab',
                        background: selectedIds.has(item.id)
                          ? COLORS.selected
                          : 'transparent',
                        borderRadius: 6,
                        border: isDragged
                          ? `2px solid ${selectedIds.has(item.id) ? COLORS.selectedBorder : COLORS.widgetBorder}`
                          : `2px solid ${selectedIds.has(item.id) ? COLORS.selectedBorder : 'transparent'}`,
                        boxSizing: 'border-box',
                        transition: isDragged || deletingIds.has(item.id) || recentlyDroppedIds.has(item.id)
                          ? 'none'
                          : 'transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease',
                        willChange: isDragged ? 'transform' : 'auto',
                        transform: listItemTransform,
                        opacity: listItemOpacity,
                        animation: deletingIds.has(item.id) ? 'deleteFlyOut 300ms ease-out forwards' : 'none',
                        pointerEvents: lasso.isActive || deletingIds.has(item.id) ? 'none' : 'auto',
                        zIndex: isDragged ? 180 : listItemZIndex,
                        position: isDragged ? 'relative' : 'static',
                        boxShadow: isDragged
                          ? (isMultiDrag && draggedIndexInSelection === 0
                              ? `inset 0 0 0 1px ${selectedIds.has(item.id) ? COLORS.selectedBorder : COLORS.widgetBorder}, 0 8px 20px rgba(0,0,0,0.2)`
                              : `inset 0 0 0 1px ${selectedIds.has(item.id) ? COLORS.selectedBorder : COLORS.widgetBorder}, 0 4px 12px rgba(0,0,0,0.15)`)
                          : 'none',
                      }}
                      onMouseEnter={(e) => {
                        // Hover effect for non-selected, non-dragging items
                        // Folder drop-target highlight is handled via DOM (applyDragVisualsToDOM)
                        if (!selectedIds.has(item.id) && !itemDrag.isDragging) {
                          e.currentTarget.style.background = COLORS.hover
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!selectedIds.has(item.id) && !itemDrag.isDragging) {
                          e.currentTarget.style.background = 'transparent'
                        }
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: SPACING.sm, minWidth: 0 }}>
                        {isFolder && folder ? (
                          <FolderIcon size={16} color={folder.color ? FOLDER_COLORS[folder.color] : COLORS.folderIcon} itemCount={childCountMap[folder.id] || 0} />
                        ) : file ? (
                          (() => {
                            const imageSrc = isImageFile(file.mimeType) ? (file.thumbnailUrl || file.url) : undefined
                            const pdfSrc = isPdfFile(file.mimeType) ? (file.thumbnailUrl || pdfThumbnails[file.id]) : undefined
                            const thumbSrc = imageSrc || pdfSrc

                            if (!thumbSrc) {
                              return (
                                <div style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 2,
                                  border: `1px solid ${COLORS.borderDefault}`,
                                  background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                                  flexShrink: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: 10,
                                  lineHeight: 1,
                                }}>
                                  {getFileIcon(file.mimeType)}
                                </div>
                              )
                            }

                            return (
                              <div style={{
                                width: 14,
                                height: 14,
                                borderRadius: 2,
                                overflow: 'hidden',
                                border: `1px solid ${COLORS.borderDefault}`,
                                flexShrink: 0,
                                background: COLORS.white,
                              }}>
                                <img
                                  src={thumbSrc}
                                  alt={file.name}
                                  style={{
                                    width: '100%',
                                    height: '100%',
                                    objectFit: isPdfFile(file.mimeType) ? 'contain' : 'cover',
                                  }}
                                />
                              </div>
                            )
                          })()
                        ) : null}
                        {editingId === item.id ? (
                          <input
                            aria-label="Rename item" id="filemanager-nested-rename-input"
                            ref={editInputRef}
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onFocus={(e) => e.currentTarget.select()}
                            onBlur={confirmRename}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            style={{
                              flex: 1,
                              fontSize: TYPOGRAPHY.fontSize.sm,
                              fontFamily: TYPOGRAPHY.fontFamily,
                              border: `1px solid ${COLORS.borderActive}`,
                              borderRadius: 4,
                              padding: '2px 6px',
                              outline: 'none',
                            }}
                          />
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
                            <span style={{
                              fontSize: TYPOGRAPHY.fontSize.sm,
                              fontFamily: TYPOGRAPHY.fontFamily,
                              color: COLORS.primaryText,
                              fontWeight: TYPOGRAPHY.fontWeight.medium,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}>
                              {highlightMatch(item.name, searchQuery)}
                            </span>
                            {/* Show path when searching and item is not in current folder */}
                            {searchQuery.trim() && item.parentId !== currentFolderId && (
                              <span style={{
                                fontSize: 9,
                                fontFamily: TYPOGRAPHY.fontFamily,
                                color: COLORS.mutedText,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}>
                                {getItemPathString(item) || 'Root folder'}
                              </span>
                            )}
                          </div>
                        )}
                        <TagChips tags={item.tags} />
                      </div>
                      <span style={{
                        fontSize: TYPOGRAPHY.fontSize.xs,
                        color: isFolder ? COLORS.mutedText : COLORS.secondaryText,
                        textAlign: 'right',
                      }}>
                        {isFolder ? '—' : formatBytes((file as FileItem).size)}
                      </span>
                      <span style={{
                        fontSize: TYPOGRAPHY.fontSize.xs,
                        color: COLORS.secondaryText,
                        textAlign: 'right',
                      }}>
                        {new Date(item.updatedAt).toLocaleDateString('en-US', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                      </span>
                    </div>
                  </div>
                )
              })}

              {/* Drop indicator at the end is now handled by the persistent listDropIndicatorRef */}

              {/* Empty state */}
              {sortedItems.length === 0 && (
                <div style={{
                  padding: `${SPACING.xl}px ${SPACING.lg}px`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  textAlign: 'center',
                  color: COLORS.mutedText,
                  fontSize: TYPOGRAPHY.fontSize.sm,
                }}>
                  <div style={{
                    width: 40,
                    height: 40,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 30,
                    lineHeight: 1,
                  }}>📁</div>
                  <div>No files or folders</div>
                </div>
              )}
            </div>
          )}

            </div>

          <div
            ref={scrollbarOverlayRef}
            style={{
              position: 'absolute',
              top: 0,
              height: 0,
              right: 1,
              width: 3,
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 13,
              display: 'none',
            }}
          >
            <div
              ref={scrollbarThumbRef}
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: 3,
                height: 0,
                borderRadius: 2,
                background: 'rgba(0, 0, 0, 0.15)',
                transform: 'translateY(0px)',
                willChange: 'transform,height',
              }}
            />
          </div>
          </div>

        {/* Preview Panel - Right Sidebar */}
        {showPreview && (
          <div style={{
            width: 140,
            minWidth: 140,
            borderLeft: `1px solid ${COLORS.borderDefault}`,
            background: 'rgba(255, 255, 255, 0.5)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative',
          }}>
            {/* Inner content with safe area for header/footer */}
            <div style={{
              position: 'absolute',
              top: compactHeader ? 63 : 48, // Below header
              bottom: 36, // Above footer
              left: 0,
              right: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}>
            {/* Preview Content */}
            {(() => {
              // Get first selected file for preview
              const selectedFile = Array.from(selectedIds)
                .map(id => items.find(i => i.id === id))
                .find(item => item?.type === 'file') as FileItem | undefined

              const selectedFolder = Array.from(selectedIds)
                .map(id => items.find(i => i.id === id))
                .find(item => item?.type === 'folder') as FolderItem | undefined

              if (selectedFile) {
                const canPreview = isImageFile(selectedFile.mimeType) || selectedFile.mimeType === 'application/pdf'

                return (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    padding: SPACING.md,
                  }}>
                    {/* Scrollable area: Preview + Info */}
                    <div style={{
                      flex: 1,
                      overflowY: 'auto',
                      overflowX: 'hidden',
                      minHeight: 0,
                    }}>
                      {/* Preview Area */}
                      <div
                        style={{
                          height: 60,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          background: COLORS.surface,
                          borderRadius: 8,
                          marginBottom: SPACING.sm,
                          overflow: 'hidden',
                        }}
                      >
                      {/* Image Preview */}
                      {isImageFile(selectedFile.mimeType) && (selectedFile.thumbnailUrl || selectedFile.url) ? (
                        <div
                          style={{
                            position: 'relative',
                            height: '100%',
                            cursor: 'pointer',
                          }}
                          onClick={() => setFullPreviewFile(selectedFile)}
                          onMouseEnter={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '1'
                          }}
                          onMouseLeave={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '0'
                          }}
                        >
                          <img
                            src={selectedFile.thumbnailUrl || selectedFile.url}
                            alt={selectedFile.name}
                            style={{
                              height: '100%',
                              objectFit: 'contain',
                              borderRadius: 4,
                            }}
                          />
                          <div
                            data-expand-btn
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'rgba(0,0,0,0.4)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0,
                              transition: 'opacity 0.15s ease',
                              borderRadius: 4,
                            }}
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="11" cy="11" r="8" />
                              <line x1="21" y1="21" x2="16.65" y2="16.65" />
                              <line x1="11" y1="8" x2="11" y2="14" />
                              <line x1="8" y1="11" x2="14" y2="11" />
                            </svg>
                          </div>
                        </div>
                      ) : /* PDF Preview */
                      selectedFile.mimeType === 'application/pdf' && selectedFile.url ? (
                        <div
                          style={{
                            position: 'relative',
                            width: '100%',
                            height: '100%',
                            cursor: 'pointer',
                          }}
                          onClick={() => setFullPreviewFile(selectedFile)}
                          onMouseEnter={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '1'
                          }}
                          onMouseLeave={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '0'
                          }}
                        >
                          <iframe
                            src={`${selectedFile.url}#toolbar=0&navpanes=0&scrollbar=0`}
                            style={{
                              width: '100%',
                              height: '100%',
                              border: 'none',
                              borderRadius: 4,
                              pointerEvents: 'none',
                            }}
                          />
                          <div
                            data-expand-btn
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'rgba(0,0,0,0.4)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0,
                              transition: 'opacity 0.15s ease',
                              borderRadius: 4,
                            }}
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="11" cy="11" r="8" />
                              <line x1="21" y1="21" x2="16.65" y2="16.65" />
                              <line x1="11" y1="8" x2="11" y2="14" />
                              <line x1="8" y1="11" x2="14" y2="11" />
                            </svg>
                          </div>
                        </div>
                      ) : /* Video Preview */
                      isVideoFile(selectedFile.mimeType) && selectedFile.url ? (
                        <div
                          style={{
                            position: 'relative',
                            height: '100%',
                            cursor: 'pointer',
                          }}
                          onClick={() => setFullPreviewFile(selectedFile)}
                          onMouseEnter={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '1'
                          }}
                          onMouseLeave={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '0'
                          }}
                        >
                          <video
                            src={selectedFile.url}
                            style={{
                              height: '100%',
                              borderRadius: 4,
                              pointerEvents: 'none',
                            }}
                          />
                          <div
                            data-expand-btn
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'rgba(0,0,0,0.4)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0,
                              transition: 'opacity 0.15s ease',
                              borderRadius: 4,
                            }}
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="11" cy="11" r="8" />
                              <line x1="21" y1="21" x2="16.65" y2="16.65" />
                              <line x1="11" y1="8" x2="11" y2="14" />
                              <line x1="8" y1="11" x2="14" y2="11" />
                            </svg>
                          </div>
                        </div>
                      ) : /* Audio Preview */
                      isAudioFile(selectedFile.mimeType) && selectedFile.url ? (
                        <div
                          style={{
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            height: '100%',
                            aspectRatio: '1',
                            cursor: 'pointer',
                          }}
                          onClick={() => setFullPreviewFile(selectedFile)}
                          onMouseEnter={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '1'
                          }}
                          onMouseLeave={(e) => {
                            const overlay = e.currentTarget.querySelector('[data-expand-btn]') as HTMLElement
                            if (overlay) overlay.style.opacity = '0'
                          }}
                        >
                          <span style={{ fontSize: 36 }}>🎵</span>
                          <div
                            data-expand-btn
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'rgba(0,0,0,0.4)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0,
                              transition: 'opacity 0.15s ease',
                              borderRadius: 4,
                            }}
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="11" cy="11" r="8" />
                              <line x1="21" y1="21" x2="16.65" y2="16.65" />
                              <line x1="11" y1="8" x2="11" y2="14" />
                              <line x1="8" y1="11" x2="14" y2="11" />
                            </svg>
                          </div>
                        </div>
                      ) : /* Text preview */
                      isTextFile(selectedFile.mimeType) && selectedFile.url ? (
                        <iframe
                          sandbox="" title="Text preview" src={selectedFile.url}
                          style={{
                            width: '100%',
                            height: '100%',
                            border: 'none',
                            borderRadius: 4,
                            background: '#fff',
                          }}
                        />
                      ) : (
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: SPACING.xs,
                          padding: SPACING.md,
                        }}>
                          <span style={{ fontSize: 32 }}>{getFileIcon(selectedFile.mimeType)}</span>
                          <span style={{
                            fontSize: TYPOGRAPHY.fontSize.xs,
                            color: COLORS.mutedText,
                            textAlign: 'center',
                          }}>
                            No preview
                          </span>
                        </div>
                      )}
                    </div>

                    {/* File Info */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: SPACING.xs,
                    }}>
                      <div style={{
                        fontSize: TYPOGRAPHY.fontSize.sm,
                        fontWeight: TYPOGRAPHY.fontWeight.medium,
                        color: COLORS.primaryText,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {selectedFile.name}
                      </div>
                      <div style={{
                        fontSize: TYPOGRAPHY.fontSize.xs,
                        color: COLORS.secondaryText,
                      }}>
                        {formatBytes(selectedFile.size)}
                      </div>
                      <div style={{
                        fontSize: TYPOGRAPHY.fontSize.xs,
                        color: COLORS.mutedText,
                      }}>
                        {new Date(selectedFile.updatedAt).toLocaleDateString('en-US', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    </div> {/* End scrollable area */}

                    {/* Download Button - Fixed at bottom */}
                    <button
                      onClick={() => downloadFile(selectedFile.id)}
                      style={{
                        width: '100%',
                        marginTop: SPACING.sm,
                        padding: `4px 10px`,
                        minHeight: 24,
                        background: COLORS.buttonPrimary,
                        color: '#fff',
                        border: 'none',
                        borderRadius: 6,
                        fontSize: 10,
                        lineHeight: 1,
                        fontWeight: TYPOGRAPHY.fontWeight.normal,
                        fontFamily: TYPOGRAPHY.fontFamily,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: SPACING.xs,
                        transition: 'background 0.15s ease',
                        flexShrink: 0,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = COLORS.buttonPrimaryHover}
                      onMouseLeave={(e) => e.currentTarget.style.background = COLORS.buttonPrimary}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Download
                    </button>
                  </div>
                )
              }

              if (selectedFolder) {
                // Count items in folder
                const folderItems = items.filter(i => i.parentId === selectedFolder.id)
                const folderSize = folderItems
                  .filter(i => i.type === 'file')
                  .reduce((acc, f) => acc + (f as FileItem).size, 0)

                return (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    padding: SPACING.md,
                  }}>
                    {/* Scrollable area: Preview + Info */}
                    <div style={{
                      flex: 1,
                      overflowY: 'auto',
                      overflowX: 'hidden',
                      minHeight: 0,
                    }}>
                      {/* Folder Preview */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                      justifyContent: 'flex-start',
                      background: COLORS.surface,
                      borderRadius: 8,
                      marginBottom: SPACING.sm,
                      padding: SPACING.md,
                    }}>
                      <FolderIcon size={40} color={selectedFolder.color ? FOLDER_COLORS[selectedFolder.color] : COLORS.folderIcon} itemCount={items.filter(item => item.parentId === selectedFolder.id).length} />
                    </div>

                    {/* Folder Info */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: SPACING.xs,
                    }}>
                      <div style={{
                        fontSize: TYPOGRAPHY.fontSize.sm,
                        fontWeight: TYPOGRAPHY.fontWeight.medium,
                        color: COLORS.primaryText,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {selectedFolder.name}
                      </div>
                      <div style={{
                        fontSize: TYPOGRAPHY.fontSize.xs,
                        color: COLORS.secondaryText,
                      }}>
                        {folderItems.length} {folderItems.length === 1 ? 'item' : 'items'}
                      </div>
                      {folderSize > 0 && (
                        <div style={{
                          fontSize: TYPOGRAPHY.fontSize.xs,
                          color: COLORS.secondaryText,
                        }}>
                          {formatBytes(folderSize)}
                        </div>
                      )}
                      <div style={{
                        fontSize: TYPOGRAPHY.fontSize.xs,
                        color: COLORS.mutedText,
                      }}>
                        {new Date(selectedFolder.updatedAt).toLocaleDateString('en-US', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    </div> {/* End scrollable area */}

                    {/* Open Folder Button - Fixed at bottom */}
                    <button
                      onClick={() => downloadFolder(selectedFolder.id)}
                      style={{
                        width: '100%',
                        marginTop: SPACING.sm,
                        padding: `4px 10px`,
                        minHeight: 24,
                        background: COLORS.buttonPrimary,
                        color: '#fff',
                        border: 'none',
                        borderRadius: 6,
                        fontSize: 10,
                        lineHeight: 1,
                        fontWeight: TYPOGRAPHY.fontWeight.normal,
                        fontFamily: TYPOGRAPHY.fontFamily,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: SPACING.xs,
                        transition: 'background 0.15s ease',
                        flexShrink: 0,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = COLORS.buttonPrimaryHover}
                      onMouseLeave={(e) => e.currentTarget.style.background = COLORS.buttonPrimary}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Download
                    </button>
                  </div>
                )
              }

              // No selection
              return (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: SPACING.lg,
                  textAlign: 'center',
                }}>
                  <span style={{ fontSize: 28, marginBottom: SPACING.sm, opacity: 0.5 }}>📁</span>
                  <span style={{
                    fontSize: TYPOGRAPHY.fontSize.xs,
                    color: COLORS.mutedText,
                  }}>
                    Select a file to preview
                  </span>
                </div>
              )
            })()}
            </div> {/* End inner preview content */}
          </div>
        )}
        </div> {/* End Content Wrapper */}

        {/* Footer - Storage Bar (floating over content) */}
        <div style={{
          padding: `${SPACING.sm}px ${SPACING.lg}px`,
          borderTop: '1px solid rgba(255,255,255,0.3)',
          background: 'radial-gradient(220px 140px at 50% 50%, rgba(255, 255, 255, 0.40) 0%, rgba(255, 255, 255, 0.18) 32%, rgba(255, 255, 255, 0.0) 62%), rgba(255, 255, 255, 0.52)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          display: 'flex',
          alignItems: 'center',
          gap: SPACING.lg,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          boxShadow: 'inset 0 -4px 6px -4px rgba(0,0,0,0.04), inset 4px 0 6px -4px rgba(0,0,0,0.04), inset -4px 0 6px -4px rgba(0,0,0,0.04), 0 -1px 3px rgba(0,0,0,0.05)',
        }}>
          <span style={{
            flex: 1,
            fontSize: TYPOGRAPHY.fontSize.xs,
            color: COLORS.secondaryText,
            whiteSpace: 'nowrap',
          }}>
            {formatBytes(totalStorageUsed)} · Local to this tab
          </span>


          {/* Footer Download Button */}
          {(() => {
            const hasSelection = selectedIds.size > 0
            const isDisabled = !hasSelection
            const downloadTooltipText = isDisabled ? 'Select a file or folder' : 'Download selection'

            return (
              <div style={{ position: 'relative' }}>
                <button aria-label={downloadTooltipText}
                  onClick={() => {
                    if (isDisabled) return
                    // Download all selected items
                    const selectedItems = Array.from(selectedIds)
                      .map(id => items.find(i => i.id === id))
                      .filter(Boolean)
                    // Download files directly
                    selectedItems.filter(item => item?.type === 'file').forEach(file => file && downloadFile(file.id))
                    // For folders, download all files inside recursively
                    selectedItems.filter(item => item?.type === 'folder').forEach(folder => {
                      if (folder) downloadFolder(folder.id)
                    })
                  }}
                  onMouseEnter={(e) => {
                    showWidgetTooltip(e.currentTarget, downloadTooltipText)
                    if (!isDisabled) e.currentTarget.style.background = COLORS.buttonPrimaryHover
                  }}
                  onMouseLeave={(e) => {
                    if (!isDisabled) e.currentTarget.style.background = COLORS.buttonPrimary
                    hideWidgetTooltip()
                  }}
                  onFocus={(e) => showWidgetTooltip(e.currentTarget, downloadTooltipText)}
                  onBlur={hideWidgetTooltip}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 26,
                    height: 22,
                    boxSizing: 'border-box',
                    gap: SPACING.xs,
                    padding: 0,
                    background: isDisabled ? 'transparent' : COLORS.buttonPrimary,
                    color: isDisabled ? COLORS.disabledText : COLORS.white,
                    border: isDisabled ? `1px solid ${COLORS.borderDefault}` : '1px solid transparent',
                    borderRadius: 6,
                    fontSize: TYPOGRAPHY.fontSize.xs,
                    fontFamily: 'inherit',
                    fontWeight: TYPOGRAPHY.fontWeight.normal,
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                    transition: 'all 0.15s ease',
                    opacity: isDisabled ? 0.6 : 1,
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                </button>
              </div>
            )
          })()}
        </div>

        {mounted && widgetTooltip && createPortal(
          <div
            ref={widgetTooltipRef}
            style={{
              position: 'fixed',
              left: widgetTooltipPosition?.left ?? -9999,
              top: widgetTooltipPosition?.top ?? -9999,
              padding: '6px 8px',
              background: COLORS.primaryText,
              color: COLORS.white,
              borderRadius: 6,
              fontSize: TYPOGRAPHY.fontSize.sm,
              fontFamily: TYPOGRAPHY.fontFamily,
              lineHeight: 1,
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
              zIndex: 100000,
              pointerEvents: 'none',
              visibility: widgetTooltipPosition ? 'visible' : 'hidden',
            }}
          >
            {widgetTooltip.text}
          </div>,
          document.body
        )}

        {/* In-widget Upload Progress */}
        {(() => {
          const activeUploads = uploads.filter((upload) => upload.status === 'uploading')
          if (activeUploads.length === 0) return null

          return (
            <div
              style={{
                position: 'absolute',
                top: 64,
                right: SPACING.lg,
                width: 220,
                maxWidth: 'calc(100% - 24px)',
                background: 'rgba(255,255,255,0.86)',
                border: `1px solid ${COLORS.borderDefault}`,
                borderRadius: 8,
                backdropFilter: 'blur(12px) saturate(170%)',
                WebkitBackdropFilter: 'blur(12px) saturate(170%)',
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                padding: '8px 10px',
                zIndex: 14,
                opacity: 0,
                transform: 'scale(0.96)',
                animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                pointerEvents: 'none',
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginBottom: 6,
                color: COLORS.primaryText,
              }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <span style={{ fontSize: TYPOGRAPHY.fontSize.sm, fontWeight: TYPOGRAPHY.fontWeight.medium }}>
                  {activeUploads.length === 1 ? 'Adding file' : `${activeUploads.length} files being added`}
                </span>
              </div>

              {activeUploads.slice(0, 2).map((upload) => (
                <div key={upload.fileId} style={{ marginTop: 4 }}>
                  <div style={{
                    fontSize: TYPOGRAPHY.fontSize.xs,
                    color: COLORS.secondaryText,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginBottom: 4,
                  }}>
                    {upload.fileName}
                  </div>
                  <div style={{
                    height: 3,
                    background: COLORS.storageBarBg,
                    borderRadius: 999,
                    overflow: 'hidden',
                  }}>
                    <div style={{
                      height: '100%',
                      width: `${upload.progress}%`,
                      background: COLORS.storageBarFill,
                      transition: 'width 0.12s ease',
                    }} />
                  </div>
                </div>
              ))}
            </div>
          )
        })()}
      </div>

      </div>
      {/* Context Menu - rendered via Portal to document.body to avoid transform containment issues */}
      {mounted && contextMenu.show && createPortal(
        (
            <div
              data-context-menu
              ref={contextMenuRef}
              style={{
                position: 'fixed',
                top: contextMenu.y,
                left: contextMenu.x,
            background: COLORS.white,
            border: `1px solid ${COLORS.borderDefault}`,
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            padding: SPACING.xs,
            zIndex: 100002,
            width: 140,
            fontFamily: TYPOGRAPHY.fontFamily,
          }}
        >
          {contextMenu.targetType === 'empty' ? (
            <>
              {/* Paste - only if clipboard has items */}
              {clipboardIds.length > 0 && (
                <button
                  onClick={() => { pasteItems(); setContextMenu(prev => ({ ...prev, show: false })) }}
                  style={{
                    width: '100%',
                    padding: `${SPACING.sm}px ${SPACING.md}px`,
                    background: 'none',
                    border: 'none',
                    borderRadius: 6,
                    textAlign: 'left',
                    fontSize: TYPOGRAPHY.fontSize.sm,
                    fontFamily: TYPOGRAPHY.fontFamily,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: SPACING.sm,
                    color: COLORS.primaryText,
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <rect x="9" y="9" width="13" height="13" rx="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  Paste ({clipboardIds.length})
                </button>
              )}
              <button
                onClick={() => { createFolder(); setContextMenu(prev => ({ ...prev, show: false })) }}
                style={{
                  width: '100%',
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  background: 'none',
                  border: 'none',
                  borderRadius: 6,
                  textAlign: 'left',
                  fontSize: TYPOGRAPHY.fontSize.sm,
                  fontFamily: TYPOGRAPHY.fontFamily,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: SPACING.sm,
                  color: COLORS.primaryText,
                  transition: 'background 0.1s ease',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                <PlusIcon size={12} />
                New folder
              </button>
              <button
                onClick={() => {
                  suppressEditorToolbarFromWidgetInteraction(1500)
                  fileInputRef.current?.click()
                  setContextMenu(prev => ({ ...prev, show: false }))
                }}
                style={{
                  width: '100%',
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  background: 'none',
                  border: 'none',
                  borderRadius: 6,
                  textAlign: 'left',
                  fontSize: TYPOGRAPHY.fontSize.sm,
                  fontFamily: TYPOGRAPHY.fontFamily,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: SPACING.sm,
                  color: COLORS.primaryText,
                  transition: 'background 0.1s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                Add files
              </button>

              {/* Divider */}
              <div style={{ height: 1, background: COLORS.borderDefault, margin: `${SPACING.xs}px 0` }} />

              {/* Sort options */}
              <div style={{ padding: `${SPACING.xs}px ${SPACING.md}px`, fontSize: TYPOGRAPHY.fontSize.xs, color: COLORS.secondaryText }}>
                Sort by
              </div>
              {[
                { key: 'date', label: 'Date' },
                { key: 'name', label: 'Name' },
                { key: 'size', label: 'Size' },
                { key: 'type', label: 'Type' },
                { key: 'tag', label: 'Tag' },
              ].map(opt => (
                <button
                  key={opt.key}
                  onClick={() => {
                    setSortBy(opt.key as typeof sortBy)
                    setContextMenu(prev => ({ ...prev, show: false }))
                  }}
                  style={{
                    width: '100%',
                    padding: `${SPACING.xs}px ${SPACING.md}px`,
                    background: sortBy === opt.key ? COLORS.hover : 'none',
                    border: 'none',
                    borderRadius: 4,
                    textAlign: 'left',
                    fontSize: TYPOGRAPHY.fontSize.xs,
                    fontFamily: TYPOGRAPHY.fontFamily,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: SPACING.sm,
                    color: COLORS.primaryText,
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                  onMouseLeave={(e) => { if (sortBy !== opt.key) e.currentTarget.style.background = 'transparent' }}
                >
                  {sortBy === opt.key && (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                  <span style={{ marginLeft: sortBy === opt.key ? 0 : 18 }}>{opt.label}</span>
                </button>
              ))}
            </>
          ) : (
            <>
              {/* Show count if multiple selected */}
              {selectedIds.size > 1 && (
                <div style={{
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  fontSize: TYPOGRAPHY.fontSize.xs,
                  color: COLORS.secondaryText,
                  borderBottom: `1px solid ${COLORS.borderDefault}`,
                  marginBottom: SPACING.xs,
                }}>
                  {selectedIds.size} items selected
                </div>
              )}

              {/* Download - CTA at top */}
              <button
                onClick={() => {
                  // Download all selected items (files directly, folders recursively)
                  const selectedItems = Array.from(selectedIds)
                    .map(id => items.find(i => i.id === id))
                    .filter(Boolean)
                  // Download files
                  selectedItems.filter(item => item?.type === 'file').forEach(file => file && downloadFile(file.id))
                  // For folders, download all files inside recursively
                  selectedItems.filter(item => item?.type === 'folder').forEach(folder => {
                    if (folder) downloadFolder(folder.id)
                  })
                  setContextMenu(prev => ({ ...prev, show: false }))
                }}
                style={{
                  width: '100%',
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  background: COLORS.buttonPrimary,
                  border: 'none',
                  borderRadius: 6,
                  textAlign: 'left',
                  fontSize: TYPOGRAPHY.fontSize.sm,
                  fontFamily: TYPOGRAPHY.fontFamily,
                  fontWeight: TYPOGRAPHY.fontWeight.medium,
                  cursor: 'pointer',
                  color: COLORS.white,
                  transition: 'background 0.1s ease',
                  marginBottom: SPACING.xs,
                  display: 'flex',
                  alignItems: 'center',
                  gap: SPACING.sm,
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.buttonPrimaryHover}
                onMouseLeave={(e) => e.currentTarget.style.background = COLORS.buttonPrimary}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Download
                </span>
              </button>

              {/* Rename - only for single selection */}
              {selectedIds.size === 1 && (
                <button
                  onClick={() => { startRename(contextMenu.targetId!); setContextMenu(prev => ({ ...prev, show: false })) }}
                  style={{
                    width: '100%',
                    padding: `${SPACING.sm}px ${SPACING.md}px`,
                    background: 'none',
                    border: 'none',
                    borderRadius: 6,
                    textAlign: 'left',
                    fontSize: TYPOGRAPHY.fontSize.sm,
                    fontFamily: TYPOGRAPHY.fontFamily,
                    cursor: 'pointer',
                    color: COLORS.primaryText,
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  Rename
                </button>
              )}

              {/* Copy */}
              <button
                onClick={() => { copyItems(); setContextMenu(prev => ({ ...prev, show: false })) }}
                style={{
                  width: '100%',
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  background: 'none',
                  border: 'none',
                  borderRadius: 6,
                  textAlign: 'left',
                  fontSize: TYPOGRAPHY.fontSize.sm,
                  fontFamily: TYPOGRAPHY.fontFamily,
                  cursor: 'pointer',
                  color: COLORS.primaryText,
                  transition: 'background 0.1s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                Copy
              </button>

              {/* Cut */}
              <button
                onClick={() => { cutItems(); setContextMenu(prev => ({ ...prev, show: false })) }}
                style={{
                  width: '100%',
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  background: 'none',
                  border: 'none',
                  borderRadius: 6,
                  textAlign: 'left',
                  fontSize: TYPOGRAPHY.fontSize.sm,
                  fontFamily: TYPOGRAPHY.fontFamily,
                  cursor: 'pointer',
                  color: COLORS.primaryText,
                  transition: 'background 0.1s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.hover}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                Cut
              </button>

              {/* Tag picker trigger - opens sub-dropdown */}
              <div style={{ position: 'relative' }} data-tag-trigger>
                <button
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = COLORS.hover
                    setShowTagSubMenu(true)
                  }}
                  onMouseLeave={(e) => {
                    const button = e.currentTarget
                    // Delay to check if user moves to sub-dropdown or bridge
                    setTimeout(() => {
                      const subDropdown = document.querySelector('[data-tag-submenu]')
                      const bridge = document.querySelector('[data-tag-bridge]')
                      // Check if button is still hovered
                      if (button.matches(':hover')) {
                        button.style.background = COLORS.hover
                        return
                      }
                      // Keep hover effect if sub-dropdown or bridge is hovered
                      if (subDropdown?.matches(':hover') || bridge?.matches(':hover')) {
                        button.style.background = COLORS.hover
                      } else {
                        button.style.background = 'transparent'
                        setShowTagSubMenu(false)
                      }
                    }, 50)
                  }}
                  style={{
                    width: '100%',
                    padding: `${SPACING.sm}px ${SPACING.md}px`,
                    background: showTagSubMenu ? COLORS.hover : 'none',
                    border: 'none',
                    borderRadius: 6,
                    textAlign: 'left',
                    fontSize: TYPOGRAPHY.fontSize.sm,
                    fontFamily: TYPOGRAPHY.fontFamily,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: SPACING.sm,
                    color: COLORS.primaryText,
                    transition: 'background 0.1s ease',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: SPACING.sm }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                      <line x1="7" y1="7" x2="7.01" y2="7" />
                    </svg>
                    Tags
                  </span>
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#b7b7b7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      transform: showTagSubMenu ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.15s ease',
                    }}
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>

                {/* Bridge between trigger and sub-dropdown */}
                {showTagSubMenu && (
                  <div
                    data-tag-bridge
                    style={{
                      position: 'absolute',
                      left: '100%',
                      top: 0,
                      width: 8,
                      height: '100%',
                      zIndex: 100002,
                    }}
                    onMouseEnter={() => setShowTagSubMenu(true)}
                  />
                )}

                {/* Tag Sub-Dropdown */}
                {showTagSubMenu && (
                  <div
                    data-tag-submenu
                    style={{
                      position: 'absolute',
                      left: 'calc(100% + 8px)',
                      top: -4,
                      background: COLORS.white,
                      border: `1px solid ${COLORS.borderDefault}`,
                      borderRadius: 8,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      padding: SPACING.xs,
                      minWidth: 120,
                      zIndex: 100003,
                      animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
                      opacity: 0,
                      transform: 'scale(0.96)',
                    }}
                    onMouseEnter={() => setShowTagSubMenu(true)}
                    onMouseLeave={() => {
                      // Delay to check if user moves back to trigger, bridge, or main menu
                      setTimeout(() => {
                        const trigger = document.querySelector('[data-tag-trigger]')
                        const bridge = document.querySelector('[data-tag-bridge]')
                        const mainMenu = document.querySelector('[data-context-menu]')

                        // Check if hovering back to trigger or bridge
                        if (trigger?.matches(':hover') || bridge?.matches(':hover')) {
                          // Keep submenu open
                          return
                        }

                        // Close submenu
                        setShowTagSubMenu(false)

                        // If not hovering main menu either, close everything
                        if (!mainMenu?.matches(':hover')) {
                          setContextMenu(prev => ({ ...prev, show: false }))
                        }
                      }, 50)
                    }}
                  >
                    {(Object.entries(TAGS) as [TagType, typeof TAGS[TagType]][]).map(([tagKey, tagInfo]) => {
                      // Get target item(s) to check if tag is applied
                      let targetIds: string[] = []
                      if (contextMenu.targetId && !selectedIds.has(contextMenu.targetId)) {
                        targetIds = [contextMenu.targetId]
                      } else {
                        targetIds = Array.from(selectedIds)
                      }

                      // Check if all targets have this tag
                      const allHaveTag = targetIds.every(id => {
                        const item = items.find(i => i.id === id)
                        return item?.tags?.includes(tagKey)
                      })

                      return (
                        <button
                          key={tagKey}
                          onClick={() => {
                            targetIds.forEach(id => toggleTag(id, tagKey))
                            setShowTagSubMenu(false)
                            setContextMenu(prev => ({ ...prev, show: false }))
                          }}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: SPACING.sm,
                            padding: `${SPACING.xs}px ${SPACING.sm}px`,
                            background: allHaveTag ? tagInfo.bgColor : 'transparent',
                            border: 'none',
                            borderRadius: 4,
                            fontSize: TYPOGRAPHY.fontSize.xs,
                            fontFamily: TYPOGRAPHY.fontFamily,
                            cursor: 'pointer',
                            color: allHaveTag ? tagInfo.color : COLORS.primaryText,
                            transition: 'background 0.1s ease',
                            textAlign: 'left',
                          }}
                          onMouseEnter={(e) => {
                            if (!allHaveTag) e.currentTarget.style.background = COLORS.hover
                          }}
                          onMouseLeave={(e) => {
                            if (!allHaveTag) e.currentTarget.style.background = 'transparent'
                          }}
                        >
                          <span style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: tagInfo.color,
                            flexShrink: 0,
                          }} />
                          <span style={{ flex: 1 }}>{tagInfo.label}</span>
                          {allHaveTag && <span style={{ fontSize: 10 }}>✓</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  const idsToDelete = contextMenu.targetId && !selectedIds.has(contextMenu.targetId)
                    ? [contextMenu.targetId]
                    : Array.from(selectedIds)
                  idsToDelete.forEach(id => deleteItem(id))
                  setContextMenu(prev => ({ ...prev, show: false }))
                }}
                style={{
                  width: '100%',
                  padding: `${SPACING.sm}px ${SPACING.md}px`,
                  background: 'none',
                  border: 'none',
                  borderRadius: 6,
                  textAlign: 'left',
                  fontSize: TYPOGRAPHY.fontSize.sm,
                  fontFamily: TYPOGRAPHY.fontFamily,
                  cursor: 'pointer',
                  color: COLORS.error,
                  transition: 'background 0.1s ease',
                  marginTop: SPACING.xs,
                  borderTop: `1px solid ${COLORS.borderDefault}`,
                  paddingTop: SPACING.md,
                  display: 'flex',
                  alignItems: 'center',
                  gap: SPACING.sm,
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.errorBg}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                Delete
              </button>
            </>
          )}
            </div>
        ),
        document.body
      )}

      {/* Hidden file input */}
      <input
        id="filemanager-file-upload-input"
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files) {
            suppressEditorToolbarFromWidgetInteraction(1800)
            void processDroppedFiles(Array.from(e.target.files))
            e.target.value = ""
          }
        }}
      />

      {/* Storage Error Toast */}
      {storageErrorToast && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: '50%',
            transform: 'translateX(-50%)',
            background: COLORS.primaryText,
            color: '#fff',
            padding: '8px 12px',
            borderRadius: 6,
            fontSize: 11,
            fontFamily: TYPOGRAPHY.fontFamily,
            fontWeight: 400,
            zIndex: 100000,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'toastFadeIn 3.5s ease forwards',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {storageErrorToast}
        </div>
      )}

      {/* Full Preview Modal */}
      {fullPreviewFile && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 100001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: 0,
            animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
          }}
          onClick={() => setFullPreviewFile(null)}
        >
          {/* Close Button */}
          <button
            onClick={() => setFullPreviewFile(null)}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              width: 40,
              height: 40,
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {/* File Name */}
          <div style={{
            position: 'absolute',
            top: 16,
            left: 16,
            color: '#fff',
            fontSize: TYPOGRAPHY.fontSize.sm,
            fontFamily: TYPOGRAPHY.fontFamily,
            fontWeight: TYPOGRAPHY.fontWeight.medium,
            maxWidth: 'calc(100% - 80px)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {fullPreviewFile.name}
          </div>

          {/* Preview Content */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '90vw',
              maxHeight: '85vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isImageFile(fullPreviewFile.mimeType) && fullPreviewFile.url ? (
              <img
                src={fullPreviewFile.url}
                alt={fullPreviewFile.name}
                style={{
                  maxWidth: '90vw',
                  maxHeight: '85vh',
                  objectFit: 'contain',
                  borderRadius: 8,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                }}
              />
            ) : fullPreviewFile.mimeType === 'application/pdf' && fullPreviewFile.url ? (
              <iframe
                src={fullPreviewFile.url}
                style={{
                  width: '80vw',
                  height: '85vh',
                  border: 'none',
                  borderRadius: 8,
                  background: '#fff',
                }}
              />
            ) : isVideoFile(fullPreviewFile.mimeType) && fullPreviewFile.url ? (
              <video
                src={fullPreviewFile.url}
                controls
                autoPlay
                style={{
                  maxWidth: '90vw',
                  maxHeight: '85vh',
                  borderRadius: 8,
                }}
              />
            ) : isAudioFile(fullPreviewFile.mimeType) && fullPreviewFile.url ? (
              <div style={{
                background: '#fff',
                padding: 32,
                borderRadius: 16,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
              }}>
                <span style={{ fontSize: 64 }}>🎵</span>
                <audio
                  src={fullPreviewFile.url}
                  controls
                  autoPlay
                  style={{ width: 300 }}
                />
              </div>
            ) : (
              <div style={{
                background: '#fff',
                padding: 32,
                borderRadius: 16,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}>
                <span style={{ fontSize: 64 }}>{getFileIcon(fullPreviewFile.mimeType)}</span>
                <span style={{ color: COLORS.mutedText }}>Preview unavailable</span>
              </div>
            )}
          </div>

          {/* Download Button */}
          <button
            onClick={(e) => {
              e.stopPropagation()
              downloadFile(fullPreviewFile.id)
            }}
            style={{
              position: 'absolute',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '10px 20px',
              background: COLORS.buttonPrimary,
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              fontSize: TYPOGRAPHY.fontSize.sm,
              fontFamily: TYPOGRAPHY.fontFamily,
              fontWeight: TYPOGRAPHY.fontWeight.medium,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = COLORS.buttonPrimaryHover}
            onMouseLeave={(e) => e.currentTarget.style.background = COLORS.buttonPrimary}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download
          </button>
        </div>
      )}

      {/* === SETTINGS MODAL === */}
      {showSettings && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowSettings(false)
              setIsHovering(false)
            }
          }}
        >
          <div
            style={{ position: 'relative', width: '100%', maxWidth: 500 }}
            onMouseEnter={() => setIsSettingsHovering(true)}
            onMouseLeave={() => setIsSettingsHovering(false)}
          >
            {/* Invisible bridge for hover continuity between modal and close button */}
            <div
              style={{
                position: 'absolute',
                top: -40,
                right: -6,
                width: 40,
                height: 46,
                zIndex: 1000,
              }}
            />
            {/* Close button - outside the modal box, only visible on hover */}
            <button
              aria-label="Close settings"
              onClick={() => { setShowSettings(false); setIsHovering(false) }}
              style={{
                position: 'absolute',
                top: -32,
                right: 0,
                width: 26,
                height: 26,
                border: `1px solid ${COLORS.borderDefault}`,
                background: 'radial-gradient(220px 140px at 50% 50%, rgba(255, 255, 255, 0.40) 0%, rgba(255, 255, 255, 0.18) 32%, rgba(255, 255, 255, 0.0) 62%), rgba(255, 255, 255, 0.52)',
                backdropFilter: 'blur(10px)',
                borderRadius: 6,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'border-color 0.15s ease, border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.1s ease',
                zIndex: 1001,
                opacity: isSettingsHovering ? 1 : 0,
                pointerEvents: isSettingsHovering ? 'auto' : 'none',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = COLORS.borderHover
                e.currentTarget.style.borderRadius = '2px'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = COLORS.borderDefault
                e.currentTarget.style.borderRadius = '6px'
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6l12 12" stroke={COLORS.primaryText} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            {/* Modal Content */}
            <div
              style={{
                background: '#fff',
                borderRadius: 12,
                width: '100%',
                maxWidth: 500,
                maxHeight: '90vh',
                overflow: 'auto',
                boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
                opacity: 0,
                transform: 'scale(0.96)',
                animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>

                {/* Storage Limit Slider */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ fontSize: TYPOGRAPHY.fontSize.base, fontWeight: TYPOGRAPHY.fontWeight.medium, color: COLORS.secondaryText }}>
                      Storage limit
                    </label>
                    <span style={{
                      fontSize: TYPOGRAPHY.fontSize.md,
                      fontWeight: TYPOGRAPHY.fontWeight.semibold,
                      color: COLORS.primaryText,
                      background: COLORS.surface,
                      padding: '4px 10px',
                      borderRadius: 6,
                    }}>
                      {settingsStorageGB} GB
                    </span>
                  </div>
                  <div style={{ position: 'relative', width: '100%', height: 32, display: 'flex', alignItems: 'center' }}>
                    <input
                      id="filemanager-settings-storage-slider"
                      type="range"
                      min={1}
                      max={50}
                      value={settingsStorageGB}
                      onChange={(e) => setSettingsStorageGB(parseInt(e.target.value))}
                      style={{
                        width: '100%',
                        height: 6,
                        appearance: 'none',
                        background: `linear-gradient(to right, ${COLORS.primaryText} 0%, ${COLORS.primaryText} ${((settingsStorageGB - 1) / 49) * 100}%, ${COLORS.borderDefault} ${((settingsStorageGB - 1) / 49) * 100}%, ${COLORS.borderDefault} 100%)`,
                        borderRadius: 3,
                        cursor: 'pointer',
                        outline: 'none',
                      }}
                    />
                    {/* Tick marks */}
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      display: 'flex',
                      justifyContent: 'space-between',
                      paddingTop: 4,
                      pointerEvents: 'none',
                    }}>
                      {[1, 10, 20, 30, 40, 50].map(val => (
                        <span key={val} style={{ fontSize: 9, color: COLORS.mutedText }}>{val}</span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Toggles Row */}
                <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                  {/* Default View Toggle */}
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: 12,
                    background: COLORS.surface,
                    borderRadius: 8,
                  }}>
                    <label style={{ fontSize: TYPOGRAPHY.fontSize.sm, fontWeight: TYPOGRAPHY.fontWeight.medium, color: COLORS.secondaryText }}>
                      Default view
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => setSettingsDefaultView('grid')}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          fontSize: TYPOGRAPHY.fontSize.sm,
                          fontFamily: TYPOGRAPHY.fontFamily,
                          fontWeight: TYPOGRAPHY.fontWeight.normal,
                          background: settingsDefaultView === 'grid' ? COLORS.primaryText : '#fff',
                          color: settingsDefaultView === 'grid' ? '#fff' : COLORS.primaryText,
                          border: settingsDefaultView === 'grid' ? 'none' : `1px solid ${COLORS.borderDefault}`,
                          borderRadius: 6,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => { if (settingsDefaultView !== 'grid') e.currentTarget.style.borderColor = COLORS.borderHover }}
                        onMouseLeave={(e) => { if (settingsDefaultView !== 'grid') e.currentTarget.style.borderColor = COLORS.borderDefault }}
                      >
                        <GridViewIcon size={12} color={settingsDefaultView === 'grid' ? '#fff' : COLORS.primaryText} />
                        Grid
                      </button>
                      <button
                        onClick={() => setSettingsDefaultView('list')}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          fontSize: TYPOGRAPHY.fontSize.sm,
                          fontFamily: TYPOGRAPHY.fontFamily,
                          fontWeight: TYPOGRAPHY.fontWeight.normal,
                          background: settingsDefaultView === 'list' ? COLORS.primaryText : '#fff',
                          color: settingsDefaultView === 'list' ? '#fff' : COLORS.primaryText,
                          border: settingsDefaultView === 'list' ? 'none' : `1px solid ${COLORS.borderDefault}`,
                          borderRadius: 6,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => { if (settingsDefaultView !== 'list') e.currentTarget.style.borderColor = COLORS.borderHover }}
                        onMouseLeave={(e) => { if (settingsDefaultView !== 'list') e.currentTarget.style.borderColor = COLORS.borderDefault }}
                      >
                        <ListViewIcon size={12} color={settingsDefaultView === 'list' ? '#fff' : COLORS.primaryText} />
                        List
                      </button>
                    </div>
                  </div>

                  {/* Preview Panel Toggle */}
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: 12,
                    background: COLORS.surface,
                    borderRadius: 8,
                  }}>
                    <label style={{ fontSize: TYPOGRAPHY.fontSize.sm, fontWeight: TYPOGRAPHY.fontWeight.medium, color: COLORS.secondaryText }}>
                      Preview panel
                    </label>
                    <div
                      onClick={() => setSettingsPreviewDefault(!settingsPreviewDefault)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      <span style={{ fontSize: TYPOGRAPHY.fontSize.sm, color: settingsPreviewDefault ? COLORS.primaryText : COLORS.mutedText }}>
                        {settingsPreviewDefault ? 'Enabled' : 'Disabled'}
                      </span>
                      {/* Toggle Switch */}
                      <div style={{
                        width: 40,
                        height: 22,
                        borderRadius: 11,
                        background: settingsPreviewDefault ? COLORS.primaryText : COLORS.borderDefault,
                        position: 'relative',
                        transition: 'background 0.2s ease',
                      }}>
                        <div style={{
                          position: 'absolute',
                          top: 2,
                          left: settingsPreviewDefault ? 20 : 2,
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          background: '#fff',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                          transition: 'left 0.2s ease',
                        }} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Background Section */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                  <label style={{ fontSize: TYPOGRAPHY.fontSize.base, fontWeight: TYPOGRAPHY.fontWeight.medium, color: COLORS.secondaryText }}>
                    Background
                  </label>

                  {/* Color Palette */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: TYPOGRAPHY.fontSize.sm, color: COLORS.mutedText, minWidth: 45 }}>Color</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {BG_COLORS.map((color) => {
                        const isSelected = !settingsBgImage && settingsBgColor === color && !settingsBgPresetId
                        return (
                          <button
                            key={color}
                            onClick={() => { setSettingsBgColor(color); setSettingsBgImage(null); setSettingsBgPresetId(null) }}
                            style={{
                              width: 24,
                              height: 24,
                              background: color,
                              border: isSelected ? `2px solid ${COLORS.primaryText}` : `1px solid ${COLORS.borderDefault}`,
                              borderRadius: isSelected ? 2 : '50%',
                              cursor: 'pointer',
                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderRadius = '2px' }}
                            onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.borderRadius = '50%' }}
                          />
                        )
                      })}
                    </div>
                  </div>

                  {/* Preset Gradients */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: TYPOGRAPHY.fontSize.sm, color: COLORS.mutedText, minWidth: 45 }}>Presets</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {BG_PRESETS.map((preset) => {
                        const isSelected = settingsBgPresetId === preset.id && !settingsBgImage
                        const isAnimated = !!preset.animation
                        return (
                          <button
                            key={preset.id}
                            onClick={() => { setSettingsBgColor(preset.css); setSettingsBgPresetId(preset.id); setSettingsBgImage(null) }}
                            style={{
                              width: 24,
                              height: 24,
                              background: preset.id === 'lava' ? 'radial-gradient(circle at 30% 30%, rgba(180, 140, 220, 0.7) 0%, transparent 50%), radial-gradient(circle at 70% 70%, rgba(140, 190, 240, 0.7) 0%, transparent 50%), #f5f6fa' : preset.id === 'breathe' ? 'radial-gradient(circle at 50% 50%, rgba(160, 200, 240, 0.6) 0%, transparent 50%), radial-gradient(circle at 30% 70%, rgba(200, 170, 230, 0.5) 0%, transparent 40%), #f0f4f8' : preset.css,
                              backgroundSize: preset.id === 'shimmer' ? '200% 100%' : preset.id === 'drift' ? '400% 400%' : preset.id === 'breathe' ? '100% 100%' : undefined,
                              animation: preset.id === 'breathe' ? 'breathePulsePreview 3s ease-in-out infinite' : preset.id === 'drift' ? 'driftMovePreview 2s ease-in-out infinite' : preset.id === 'lava' ? undefined : preset.animation,
                              border: isSelected ? `2px solid ${COLORS.primaryText}` : `1px solid ${COLORS.borderDefault}`,
                              borderRadius: isSelected ? 2 : '50%',
                              cursor: 'pointer',
                              transition: 'border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                              overflow: 'hidden',
                              position: 'relative',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderRadius = '2px' }}
                            onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.borderRadius = '50%' }}
                          >
                            {/* Play indicator for animated presets */}
                            {isAnimated && (
                              <div style={{
                                position: 'absolute',
                                bottom: 1,
                                right: 1,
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
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Image Upload / Preview */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <span style={{ fontSize: TYPOGRAPHY.fontSize.sm, color: COLORS.mutedText, minWidth: 45, paddingTop: 8 }}>Image</span>
                    <SettingsBgDropzone
                      settingsBgImage={settingsBgImage}
                      settingsBgPosition={settingsBgPosition}
                      settingsBgZoom={settingsBgZoom}
                      onImageDrop={handleSettingsBgImageDrop}
                      onPositionChange={setSettingsBgPosition}
                      onZoomChange={setSettingsBgZoom}
                      onImageDelete={handleSettingsBgImageDelete}
                      onClickUpload={handleSettingsBgClickUpload}
                    />
                    <input
                      id="filemanager-settings-bg-upload-input"
                      ref={bgInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        suppressEditorToolbarFromWidgetInteraction(1500)
                        const file = e.target.files?.[0]
                        if (file) {
                          const reader = new FileReader()
                          reader.onload = (event) => {
                            setSettingsBgImage(event.target?.result as string)
                            setSettingsBgPosition({ x: 50, y: 50 })
                            setSettingsBgZoom(120)
                          }
                          reader.readAsDataURL(file)
                        }
                        if (bgInputRef.current) bgInputRef.current.value = ''
                      }}
                      style={{ display: 'none' }}
                    />
                  </div>
                </div>

                {/* Confirm Button */}
                <button
                  onClick={() => {
                    // Apply settings
                    setConfig(prev => ({
                      ...prev,
                      maxStorageBytes: settingsStorageGB * 1024 * 1024 * 1024,
                    }))
                    setViewMode(settingsDefaultView)
                    setShowPreview(settingsPreviewDefault)
                    // Apply background settings
                    setBgColor(settingsBgColor)
                    setBgPresetId(settingsBgPresetId)
                    setBgImage(settingsBgImage)
                    setBgPosition(settingsBgPosition)
                    setBgZoom(settingsBgZoom)
                    setShowSettings(false)
                    setIsHovering(false)
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    fontSize: TYPOGRAPHY.fontSize.md,
                    fontWeight: TYPOGRAPHY.fontWeight.normal,
                    fontFamily: TYPOGRAPHY.fontFamily,
                    color: '#fff',
                    background: COLORS.buttonPrimary,
                    border: 'none',
                    borderRadius: 8,
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                    marginTop: 4,
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = COLORS.buttonPrimaryHover}
                  onMouseLeave={(e) => e.currentTarget.style.background = COLORS.buttonPrimary}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
    </div>
  )
}
