import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react'
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import FloatingButtons from '../../../../app/widgets/FloatingButtons'
import { AllSelection, NodeSelection, TextSelection } from '@tiptap/pm/state'

// === LANGUAGE MAPPING ===
// Maps our language IDs to react-syntax-highlighter/Prism language names
// See: https://github.com/react-syntax-highlighter/react-syntax-highlighter/blob/master/AVAILABLE_LANGUAGES_PRISM.MD
const LANG_MAP: Record<string, string> = {
  'abap': 'abap',
  'agda': 'agda',
  'arduino': 'arduino',
  'ascii-art': 'text',
  'assembly': 'nasm',
  'bash': 'bash',
  'basic': 'basic',
  'bnf': 'bnf',
  'c': 'c',
  'cpp': 'cpp',
  'clojure': 'clojure',
  'coffeescript': 'coffeescript',
  'css': 'css',
  'dart': 'dart',
  'dhall': 'dhall',
  'diff': 'diff',
  'docker': 'docker',
  'ebnf': 'ebnf',
  'elixir': 'elixir',
  'elm': 'elm',
  'erlang': 'erlang',
  'fsharp': 'fsharp',
  'flow': 'flow',
  'fortran': 'fortran',
  'gherkin': 'gherkin',
  'glsl': 'glsl',
  'go': 'go',
  'graphql': 'graphql',
  'groovy': 'groovy',
  'haskell': 'haskell',
  'hcl': 'hcl',
  'html': 'markup',
  'idris': 'idris',
  'java': 'java',
  'javascript': 'javascript',
  'json': 'json',
  'julia': 'julia',
  'kotlin': 'kotlin',
  'latex': 'latex',
  'less': 'less',
  'lisp': 'lisp',
  'livescript': 'livescript',
  'llvm': 'llvm',
  'lua': 'lua',
  'makefile': 'makefile',
  'markdown': 'markdown',
  'markup': 'markup',
  'mathematica': 'mathematica',
  'matlab': 'matlab',
  'mermaid': 'text',
  'nix': 'nix',
  'objectivec': 'objectivec',
  'ocaml': 'ocaml',
  'pascal': 'pascal',
  'perl': 'perl',
  'php': 'php',
  'plaintext': 'text',
  'powershell': 'powershell',
  'prolog': 'prolog',
  'protobuf': 'protobuf',
  'purescript': 'purescript',
  'python': 'python',
  'r': 'r',
  'racket': 'scheme',
  'reason': 'reason',
  'rocq': 'coq',
  'ruby': 'ruby',
  'rust': 'rust',
  'sass': 'sass',
  'scala': 'scala',
  'scheme': 'scheme',
  'scss': 'scss',
  'shell': 'bash',
  'smalltalk': 'smalltalk',
  'solidity': 'solidity',
  'sql': 'sql',
  'swift': 'swift',
  'toml': 'toml',
  'typescript': 'typescript',
  'vbnet': 'vbnet',
  'verilog': 'verilog',
  'vhdl': 'vhdl',
  'visualbasic': 'vbnet',
  'wasm': 'wasm',
  'xml': 'markup',
  'yaml': 'yaml',
}

// === TYPES ===
interface LanguageOption {
  id: string
  label: string
  aliases?: string[]
}

const LANGUAGES: LanguageOption[] = [
  { id: 'abap', label: 'ABAP' },
  { id: 'agda', label: 'Agda' },
  { id: 'arduino', label: 'Arduino' },
  { id: 'ascii-art', label: 'ASCII-Art' },
  { id: 'assembly', label: 'Assembly', aliases: ['asm'] },
  { id: 'bash', label: 'Bash', aliases: ['shell', 'sh'] },
  { id: 'basic', label: 'Basic' },
  { id: 'bnf', label: 'BNF' },
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++', aliases: ['cplusplus'] },
  { id: 'clojure', label: 'Clojure', aliases: ['clj'] },
  { id: 'coffeescript', label: 'CoffeeScript', aliases: ['coffee'] },
  { id: 'css', label: 'CSS' },
  { id: 'dart', label: 'Dart' },
  { id: 'dhall', label: 'Dhall' },
  { id: 'diff', label: 'Diff' },
  { id: 'docker', label: 'Docker', aliases: ['dockerfile'] },
  { id: 'ebnf', label: 'EBNF' },
  { id: 'elixir', label: 'Elixir', aliases: ['ex'] },
  { id: 'elm', label: 'Elm' },
  { id: 'erlang', label: 'Erlang', aliases: ['erl'] },
  { id: 'fsharp', label: 'F#', aliases: ['fs'] },
  { id: 'flow', label: 'Flow' },
  { id: 'fortran', label: 'Fortran' },
  { id: 'gherkin', label: 'Gherkin', aliases: ['cucumber'] },
  { id: 'glsl', label: 'GLSL' },
  { id: 'go', label: 'Go', aliases: ['golang'] },
  { id: 'graphql', label: 'GraphQL', aliases: ['gql'] },
  { id: 'groovy', label: 'Groovy' },
  { id: 'haskell', label: 'Haskell', aliases: ['hs'] },
  { id: 'hcl', label: 'HCL', aliases: ['terraform'] },
  { id: 'html', label: 'HTML' },
  { id: 'idris', label: 'Idris' },
  { id: 'java', label: 'Java' },
  { id: 'javascript', label: 'JavaScript', aliases: ['js'] },
  { id: 'json', label: 'JSON' },
  { id: 'julia', label: 'Julia', aliases: ['jl'] },
  { id: 'kotlin', label: 'Kotlin', aliases: ['kt'] },
  { id: 'latex', label: 'LaTeX', aliases: ['tex'] },
  { id: 'less', label: 'Less' },
  { id: 'lisp', label: 'Lisp' },
  { id: 'livescript', label: 'LiveScript', aliases: ['ls'] },
  { id: 'llvm', label: 'LLVM IR', aliases: ['llvm-ir'] },
  { id: 'lua', label: 'Lua' },
  { id: 'makefile', label: 'Makefile', aliases: ['make'] },
  { id: 'markdown', label: 'Markdown', aliases: ['md'] },
  { id: 'markup', label: 'Markup' },
  { id: 'mathematica', label: 'Mathematica', aliases: ['wolfram'] },
  { id: 'matlab', label: 'Matlab' },
  { id: 'mermaid', label: 'Mermaid' },
  { id: 'nix', label: 'Nix' },
  { id: 'objectivec', label: 'Objective-C', aliases: ['objc'] },
  { id: 'ocaml', label: 'OCaml', aliases: ['ml'] },
  { id: 'pascal', label: 'Pascal' },
  { id: 'perl', label: 'Perl', aliases: ['pl'] },
  { id: 'php', label: 'PHP' },
  { id: 'plaintext', label: 'Plain Text', aliases: ['text', 'txt'] },
  { id: 'powershell', label: 'PowerShell', aliases: ['ps1'] },
  { id: 'prolog', label: 'Prolog' },
  { id: 'protobuf', label: 'Protobuf', aliases: ['proto'] },
  { id: 'purescript', label: 'PureScript', aliases: ['purs'] },
  { id: 'python', label: 'Python', aliases: ['py'] },
  { id: 'r', label: 'R' },
  { id: 'racket', label: 'Racket', aliases: ['rkt'] },
  { id: 'reason', label: 'Reason', aliases: ['re'] },
  { id: 'rocq', label: 'Rocq', aliases: ['coq'] },
  { id: 'ruby', label: 'Ruby', aliases: ['rb'] },
  { id: 'rust', label: 'Rust', aliases: ['rs'] },
  { id: 'sass', label: 'Sass' },
  { id: 'scala', label: 'Scala' },
  { id: 'scheme', label: 'Scheme', aliases: ['scm'] },
  { id: 'scss', label: 'SCSS' },
  { id: 'shell', label: 'Shell' },
  { id: 'smalltalk', label: 'Smalltalk', aliases: ['st'] },
  { id: 'solidity', label: 'Solidity', aliases: ['sol'] },
  { id: 'sql', label: 'SQL' },
  { id: 'swift', label: 'Swift' },
  { id: 'toml', label: 'TOML' },
  { id: 'typescript', label: 'TypeScript', aliases: ['ts'] },
  { id: 'vbnet', label: 'VB.Net', aliases: ['vb'] },
  { id: 'verilog', label: 'Verilog', aliases: ['v'] },
  { id: 'vhdl', label: 'VHDL' },
  { id: 'visualbasic', label: 'Visual Basic', aliases: ['vba'] },
  { id: 'wasm', label: 'WebAssembly', aliases: ['webassembly', 'wat'] },
  { id: 'xml', label: 'XML' },
  { id: 'yaml', label: 'YAML', aliases: ['yml'] },
]

// Background colors like CopyBox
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

// Preset background themes (same as CopyBox/FileManager)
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

// Floating Orbs Background Component with scroll parallax effect
const FloatingOrbsBg = () => {
  const [scrollProgress, setScrollProgress] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      const centerY = rect.top + rect.height / 2
      const progress = (viewportHeight / 2 - centerY) / viewportHeight
      setScrollProgress(progress)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const orbs = [
    { size: 25, color: 'rgba(160, 200, 240, 0.5)', animation: 'floatOrb1', top: '10%', left: '5%', scrollPath: { x: [0, 40, -40], y: [0, -35, 35] } },
    { size: 20, color: 'rgba(200, 170, 230, 0.45)', animation: 'floatOrb2', top: '30%', left: '80%', scrollPath: { x: [0, -35, 35], y: [0, 30, -30] } },
    { size: 30, color: 'rgba(170, 220, 200, 0.5)', animation: 'floatOrb3', top: '60%', left: '15%', scrollPath: { x: [0, -30, 30], y: [0, 40, -40] } },
    { size: 22, color: 'rgba(230, 190, 210, 0.5)', animation: 'floatOrb4', top: '20%', left: '50%', scrollPath: { x: [0, 35, -35], y: [0, -40, 40] } },
    { size: 28, color: 'rgba(180, 200, 250, 0.45)', animation: 'floatOrb5', top: '70%', left: '70%', scrollPath: { x: [0, -40, 40], y: [0, 35, -35] } },
    { size: 18, color: 'rgba(210, 180, 240, 0.5)', animation: 'floatOrb6', top: '45%', left: '35%', scrollPath: { x: [0, 30, -30], y: [0, -30, 30] } },
  ]

  const getScrollOffset = (path: { x: number[], y: number[] }) => {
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
                filter: 'blur(8px)',
                animation: `${orb.animation} 20s ease-in-out infinite`,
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
      width: '60%',
      height: '80%',
      top: '-20%',
      left: '-10%',
      background: 'rgba(160, 100, 220, 0.7)',
      borderRadius: '60% 40% 50% 50% / 50% 60% 40% 50%',
      filter: 'blur(20px)',
      animation: 'lavaBlob1 15s ease-in-out infinite',
    }} />
    <div style={{
      position: 'absolute',
      width: '55%',
      height: '75%',
      top: '20%',
      right: '-15%',
      background: 'rgba(60, 150, 240, 0.7)',
      borderRadius: '50% 60% 40% 50% / 40% 50% 60% 50%',
      filter: 'blur(20px)',
      animation: 'lavaBlob2 12s ease-in-out infinite',
    }} />
    <div style={{
      position: 'absolute',
      width: '50%',
      height: '70%',
      bottom: '-25%',
      left: '25%',
      background: 'rgba(240, 110, 150, 0.65)',
      borderRadius: '40% 50% 60% 50% / 60% 40% 50% 50%',
      filter: 'blur(20px)',
      animation: 'lavaBlob3 18s ease-in-out infinite',
    }} />
  </div>
)

// === PREVIEW DROPZONE ===
interface PreviewDropzoneProps {
  draftBgImage: string | null
  draftBgColor: string
  draftBgPresetId: string
  draftBgPosition: { x: number; y: number }
  draftBgZoom: number
  onImageDrop: (dataUrl: string) => void
  onPositionChange: (pos: { x: number; y: number }) => void
  onZoomChange: (zoom: number) => void
  onImageDelete: () => void
}

// Global dropzone tracking
let activeDropzoneEl: HTMLDivElement | null = null
let isOver = false
let lastMouseX = 0
let lastMouseY = 0
let isDragging = false
let rafId: number | null = null

// RAF polling loop
function pollDropzone() {
  if (!isDragging || !activeDropzoneEl) {
    rafId = null
    return
  }

  const rect = activeDropzoneEl.getBoundingClientRect()
  const inside = lastMouseX >= rect.left && lastMouseX <= rect.right &&
                 lastMouseY >= rect.top && lastMouseY <= rect.bottom

  if (inside !== isOver) {
    isOver = inside
    activeDropzoneEl.style.borderColor = inside ? '#2C2F2E' : '#d0d0d0'
  }

  rafId = requestAnimationFrame(pollDropzone)
}

if (typeof window !== 'undefined') {
  window.addEventListener('dragover', (e) => {
    lastMouseX = e.clientX
    lastMouseY = e.clientY
    e.preventDefault()
  }, true)

  window.addEventListener('dragenter', () => {
    if (!isDragging) {
      isDragging = true
      if (!rafId) rafId = requestAnimationFrame(pollDropzone)
    }
  }, true)

  window.addEventListener('dragend', () => {
    isDragging = false
    if (activeDropzoneEl) activeDropzoneEl.style.borderColor = '#d0d0d0'
    isOver = false
  }, true)

  window.addEventListener('drop', () => {
    isDragging = false
    isOver = false
  }, true)

  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null) {
      isDragging = false
      isOver = false
      if (activeDropzoneEl) activeDropzoneEl.style.borderColor = '#d0d0d0'
    }
  }, true)
}

function PreviewDropzone({
  draftBgImage,
  draftBgColor,
  draftBgPresetId,
  draftBgPosition,
  draftBgZoom,
  onImageDrop,
  onPositionChange,
  onZoomChange,
  onImageDelete,
}: PreviewDropzoneProps) {
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const onImageDropRef = useRef(onImageDrop)
  const dropzoneElRef = useRef<HTMLDivElement | null>(null)

  // RAF-based smooth dragging refs
  const rafRef = useRef<number | null>(null)
  const currentPosRef = useRef({ x: draftBgPosition.x, y: draftBgPosition.y })
  const lastMouseRef = useRef({ x: 0, y: 0 })
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0, posX: 50, posY: 50 })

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
      if (!isDraggingRef.current || !dropzoneElRef.current) {
        rafRef.current = null
        return
      }
      const deltaX = (lastMouseRef.current.x - dragStartRef.current.x) * -0.2
      const deltaY = (lastMouseRef.current.y - dragStartRef.current.y) * -0.2
      const newX = Math.max(0, Math.min(100, dragStartRef.current.posX + deltaX))
      const newY = Math.max(0, Math.min(100, dragStartRef.current.posY + deltaY))
      currentPosRef.current = { x: newX, y: newY }
      dropzoneElRef.current.style.backgroundPosition = `${newX}% ${newY}%`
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

  useEffect(() => {
    const el = dropzoneElRef.current
    if (!el) return

    activeDropzoneEl = el

    return () => {
      if (activeDropzoneEl === el) {
        activeDropzoneEl = null
        isOver = false
      }
    }
  }, [])

  const dropzoneRefCallback = useCallback((el: HTMLDivElement | null) => {
    dropzoneElRef.current = el
    if (!el) return

    const handleDragOver = (e: DragEvent) => { e.preventDefault() }
    const handleDrop = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      el.style.borderColor = '#d0d0d0'
      const file = e.dataTransfer?.files?.[0]
      if (file?.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onload = (ev) => onImageDropRef.current(ev.target?.result as string)
        reader.readAsDataURL(file)
      }
    }

    el.addEventListener('dragover', handleDragOver)
    el.addEventListener('drop', handleDrop)
    return () => {
      el.removeEventListener('dragover', handleDragOver)
      el.removeEventListener('drop', handleDrop)
    }
  }, [])

  const bgStyle = useMemo(() => ({
    backgroundImage: draftBgImage
      ? `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${draftBgImage})`
      : (!draftBgImage && draftBgPresetId ? draftBgColor : 'none'),
    backgroundColor: !draftBgImage && !draftBgPresetId ? draftBgColor : undefined,
    backgroundSize: draftBgImage
      ? `${draftBgZoom}%`
      : draftBgPresetId === 'shimmer'
        ? '300% 100%'
        : draftBgPresetId === 'drift'
          ? '400% 400%'
          : 'cover',
    backgroundPosition: draftBgImage ? `${draftBgPosition.x}% ${draftBgPosition.y}%` : 'center',
    backgroundRepeat: 'no-repeat' as const,
    animation: !draftBgImage && draftBgPresetId ? BG_PRESETS.find(p => p.id === draftBgPresetId)?.animation : undefined,
  }), [draftBgImage, draftBgColor, draftBgPresetId, draftBgPosition.x, draftBgPosition.y, draftBgZoom])

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            const reader = new FileReader()
            reader.onload = (event) => {
              onImageDrop(event.target?.result as string)
            }
            reader.readAsDataURL(file)
          }
          e.target.value = ''
        }}
      />
      <div
        ref={dropzoneRefCallback}
        onClick={() => !draftBgImage && fileInputRef.current?.click()}
        onMouseDown={draftBgImage ? (e) => {
          e.preventDefault()
          isDraggingRef.current = true
          setIsDraggingImage(true)
          dragStartRef.current = { x: e.clientX, y: e.clientY, posX: draftBgPosition.x, posY: draftBgPosition.y }
          lastMouseRef.current = { x: e.clientX, y: e.clientY }
        } : undefined}
        onMouseUp={() => setIsDraggingImage(false)}
        onMouseLeave={() => setIsDraggingImage(false)}
        style={{
          position: 'relative',
          width: '100%',
          height: draftBgImage ? 80 : 50,
          ...bgStyle,
          border: '1px dashed #d0d0d0',
          borderRadius: 8,
          cursor: draftBgImage ? (isDraggingImage ? 'grabbing' : 'grab') : 'pointer',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'height 0.15s ease',
        }}
      >
        {/* Animated Backgrounds for Preview */}
        {draftBgPresetId === 'lava' && !draftBgImage && <LavaLampBg />}
        {draftBgPresetId === 'breathe' && !draftBgImage && <FloatingOrbsBg />}

        {!draftBgImage && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: '#888',
            pointerEvents: 'none',
            fontSize: 11,
            fontFamily: 'Satoshi, Inter Variable, system-ui',
            zIndex: 1,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span>Upload or drop an image</span>
          </div>
        )}
        {draftBgImage && (
          <>
            {/* Zoom Controls */}
            <div style={{ position: 'absolute', top: 6, right: 6, display: 'flex', gap: 4 }}>
              <button
                onClick={(e) => { e.stopPropagation(); onZoomChange(Math.max(50, draftBgZoom - 10)) }}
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
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#fff' }}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/><path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/><path d="M8 11h6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/></svg>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onZoomChange(Math.min(200, draftBgZoom + 10)) }}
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
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#fff' }}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="#2C2F2E" strokeWidth="2"/><path d="M21 21l-4.35-4.35" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/><path d="M8 11h6M11 8v6" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round"/></svg>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onImageDelete()
                }}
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
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

const DEFAULT_CONFIG = {
  language: 'javascript',
  code: '',
  bgColor: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)',
  bgPresetId: 'default',
  bgImage: null as string | null,
  bgPositionX: 50,
  bgPositionY: 50,
  bgZoom: 100,
}

// === CODEBOX COMPONENT ===
interface CodeBoxComponentProps {
  deleteNode: () => void
  attrs: {
    language: string
    code: string
    bgColor: string
    bgPresetId: string
    bgImage: string | null
    bgPositionX: number
    bgPositionY: number
    bgZoom: number
    commentId?: string | null
  }
  updateAttributes: (attrs: Record<string, unknown>) => void
  editor: NodeViewProps['editor']
  getPos: NodeViewProps['getPos']
  node: NodeViewProps['node']
  selected: boolean
}

const CodeBoxComponent: React.FC<CodeBoxComponentProps> = ({
  deleteNode,
  attrs,
  updateAttributes,
  editor,
  getPos,
  node,
  selected,
}) => {
  // === STATE ===
  const [code, setCodeLocal] = useState(attrs.code || '')
  const [isHovering, setIsHovering] = useState(false)
  const [, setIsFocused] = useState(false)
  const [copyToast, setCopyToast] = useState<{ x: number; y: number } | null>(null)
  const [isCopyInProgress, setIsCopyInProgress] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const [disabledTooltip, setDisabledTooltip] = useState<{ x: number; y: number } | null>(null)
  const [isButtonHovered, setIsButtonHovered] = useState(false)
  const [isCommentHovering, setIsCommentHovering] = useState(false)
  const [isCommentActive, setIsCommentActive] = useState(false)
  const [isGlobalDragHoverLocked, setIsGlobalDragHoverLocked] = useState(false)
  const [isExternalMouseDragActive, setIsExternalMouseDragActive] = useState(false)
  const [selectionPreviewActive, setSelectionPreviewActive] = useState(false)
  const [lineOffsets, setLineOffsets] = useState<{top: number, height: number}[]>([])

  // Language dropdown in main view
  const [languageDropdownOpen, setLanguageDropdownOpen] = useState(false)
  const [languageSearch, setLanguageSearch] = useState('')
  const [isAtBottom, setIsAtBottom] = useState(false)

  // Edit modal for background - actual states
  const [isEditing, setIsEditing] = useState(false)
  const [isModalHovering, setIsModalHovering] = useState(false)
  const [bgColor, setBgColor] = useState(attrs.bgColor)
  const [bgPresetId, setBgPresetId] = useState<string>(attrs.bgPresetId ?? 'default')
  const [bgImage, setBgImage] = useState<string | null>(attrs.bgImage)
  const [bgPosition, setBgPosition] = useState({ x: attrs.bgPositionX ?? 50, y: attrs.bgPositionY ?? 50 })
  const [bgZoom, setBgZoom] = useState(attrs.bgZoom ?? 100)

  // Draft states for background (shown in edit modal until confirmed)
  const [draftBgColor, setDraftBgColor] = useState(attrs.bgColor)
  const [draftBgPresetId, setDraftBgPresetId] = useState<string>(attrs.bgPresetId ?? 'default')
  const [draftBgImage, setDraftBgImage] = useState<string | null>(attrs.bgImage)
  const [draftBgPosition, setDraftBgPosition] = useState({ x: attrs.bgPositionX ?? 50, y: attrs.bgPositionY ?? 50 })
  const [draftBgZoom, setDraftBgZoom] = useState(attrs.bgZoom ?? 100)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const widgetRef = useRef<HTMLDivElement>(null)
  const innerBoxRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isFocusedRef = useRef(false)
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const languageScrollbarOverlayRef = useRef<HTMLDivElement>(null)
  const languageScrollbarThumbRef = useRef<HTMLDivElement>(null)
  const languageScrollbarRafRef = useRef<number | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const codeAreaRef = useRef<HTMLDivElement>(null)
  const codeboxScrollbarOverlayRef = useRef<HTMLDivElement>(null)
  const codeboxScrollbarThumbRef = useRef<HTMLDivElement>(null)
  const codeboxScrollbarRafRef = useRef<number | null>(null)
  const allSelectionVisualLatchRef = useRef(false)
  const lastTextSelectionRef = useRef<import('@tiptap/pm/state').Selection | null>(null)

  // Track last text selection so we can restore it after menu actions
  useEffect(() => {
    if (!editor) return
    const handler = () => {
      const sel = editor.state.selection
      if (sel instanceof TextSelection) {
        lastTextSelectionRef.current = sel
      }
    }
    handler()
    editor.on('selectionUpdate', handler)
    return () => { editor.off('selectionUpdate', handler) }
  }, [editor])
  const pendingNodeSelectionPosRef = useRef<number | null>(null)
  const pendingSelectionGestureRef = useRef<{ rect: DOMRect; startY: number; selected: boolean } | null>(null)
  const lastGesturePointerYRef = useRef<number | null>(null)
  const syntaxRef = useRef<HTMLDivElement>(null)
  const internalPointerInteractionUntilRef = useRef(0)
  const clearSelectionTimerRef = useRef<number | null>(null)
  const suppressEditorCaretTimerRef = useRef<number | null>(null)
  const debugInstanceIdRef = useRef(`cb-${Math.random().toString(16).slice(2, 8)}`)
  const dragHandleMouseDownIntentRef = useRef(false)
  const initialSelectionSuppressUntilRef = useRef<number>(Date.now() + 450)

  const getCurrentNodePos = () => {
    if (typeof getPos !== 'function') return null
    try {
      const pos = getPos()
      return typeof pos === 'number' ? pos : null
    } catch {
      return null
    }
  }

  const isActiveNodeViewInstance = () => {
    const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
    if (!wrapper) return false
    if (!wrapper.isConnected) return false
    const pos = getCurrentNodePos()
    return typeof pos === 'number'
  }

  const summarizeEventTarget = (target: EventTarget | null) => {
    const element = target as HTMLElement | null
    if (!element || typeof element.closest !== 'function') {
      return {
        tag: null,
        id: null,
        className: null,
      }
    }
    return {
      tag: element.tagName,
      id: element.id || null,
      className: element.className || null,
    }
  }

  const logSelectionDebug = useCallback((_stage: string, _extra?: Record<string, unknown>) => {
  }, [])

  const clearBrowserTextSelection = () => {
    const selection = window.getSelection?.()
    if (selection && selection.rangeCount > 0) {
      selection.removeAllRanges()
    }
  }

  const temporarilyBlockTextSelection = (durationMs = 650) => {
    const root = document.documentElement
    const prevUserSelect = root.style.userSelect
    const prevWebkitUserSelect = (root.style as any).webkitUserSelect
    root.style.userSelect = 'none'
    ;(root.style as any).webkitUserSelect = 'none'
    if (clearSelectionTimerRef.current !== null) {
      window.clearTimeout(clearSelectionTimerRef.current)
      clearSelectionTimerRef.current = null
    }
    clearSelectionTimerRef.current = window.setTimeout(() => {
      root.style.userSelect = prevUserSelect
      ;(root.style as any).webkitUserSelect = prevWebkitUserSelect
      clearSelectionTimerRef.current = null
    }, durationMs)
  }

  const suppressEditorCaret = (reason: string) => {
    const runSuppressionPulse = () => {
      try {
        editor?.commands.blur()
      } catch {
        // ignore blur errors
      }
      clearBrowserTextSelection()
    }

    runSuppressionPulse()
    requestAnimationFrame(runSuppressionPulse)
    if (suppressEditorCaretTimerRef.current !== null) {
      window.clearTimeout(suppressEditorCaretTimerRef.current)
      suppressEditorCaretTimerRef.current = null
    }
    suppressEditorCaretTimerRef.current = window.setTimeout(() => {
      runSuppressionPulse()
      suppressEditorCaretTimerRef.current = null
    }, 60)
  }

  const suppressSelectionHighlight = typeof window !== 'undefined' && Date.now() < ((window as any).__csSuppressWidgetSelectionUntil ?? 0)
  const isAllDocSelection = editor?.state.selection instanceof AllSelection
  if (!isAllDocSelection) {
    allSelectionVisualLatchRef.current = false
  } else if (selected) {
    allSelectionVisualLatchRef.current = true
  }
  const allSelectionVisualActive = isAllDocSelection && (selected || allSelectionVisualLatchRef.current)
  const effectiveSelectedForVisuals = selected || allSelectionVisualActive
  const suppressInitialSelection = Date.now() < initialSelectionSuppressUntilRef.current
  const isVisuallySelected = ((effectiveSelectedForVisuals && !suppressSelectionHighlight) || selectionPreviewActive) && !suppressInitialSelection

  useEffect(() => {
    if (!editor || !selected) return
    if (Date.now() >= initialSelectionSuppressUntilRef.current) return

    const currentPos = getCurrentNodePos()
    if (typeof currentPos !== 'number') return
    const selection = editor.state.selection
    if (!(selection instanceof NodeSelection)) return
    if (selection.from !== currentPos) return

    const nextPos = Math.min(editor.state.doc.content.size, currentPos + node.nodeSize)
    editor.chain().focus().setTextSelection(nextPos).run()
  }, [editor, selected, node, getPos])

  // Cleanup timer refs on unmount
  useEffect(() => {
    return () => {
      if (clearSelectionTimerRef.current !== null) {
        window.clearTimeout(clearSelectionTimerRef.current)
      }
      if (suppressEditorCaretTimerRef.current !== null) {
        window.clearTimeout(suppressEditorCaretTimerRef.current)
      }
    }
  }, [])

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
    const DRAG_SELECT_THRESHOLD_PX = 4
    const EDGE_TRIGGER_PX = 6
    const OPPOSITE_SIDE_RATIO = 0.35
    let externalDragStartY: number | null = null
    let externalDragStartedInsideThisWidget = false
    let externalDragStartedOnInteractive = false
    let externalDragPointerDown = false
    let isPointerOverWidgetDuringExternalDrag = false
    let externalDragTouchedWidget = false
    let lastPointerX = 0
    let lastPointerY = 0
    let lastExternalSelectionLen = 0
    let lastExternalSelectionDropLoggedAt = 0
    let lastShieldMoveLogAt = 0
    let lastLeakSignature = ''

    const summarizeNodeEndpoint = (node: Node | null) => {
      if (!node) return null
      const element = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement) as HTMLElement | null
      if (!element) return null
      const cls = String(element.className || '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .join('.')
      return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${cls ? `.${cls}` : ''}`
    }

    const getWidgetRectSnapshot = () => {
      const rect = getWidgetRect()
      if (!rect) return null
      return {
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        top: Math.round(rect.top),
        bottom: Math.round(rect.bottom),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      }
    }

    const getShieldSnapshot = () => {
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      const main = wrapper?.querySelector('[data-codebox-main]') as HTMLElement | null
      const textarea = textareaRef.current
      return {
        wrapperShield: wrapper?.dataset.externalDragShield ?? null,
        mainShield: main?.dataset.externalDragShield ?? null,
        wrapperUserSelect: wrapper ? window.getComputedStyle(wrapper).userSelect : null,
        mainUserSelect: main ? window.getComputedStyle(main).userSelect : null,
        textareaUserSelect: textarea ? window.getComputedStyle(textarea).userSelect : null,
        textareaPointerEvents: textarea ? window.getComputedStyle(textarea).pointerEvents : null,
        textareaSelectionStart: textarea?.selectionStart ?? null,
        textareaSelectionEnd: textarea?.selectionEnd ?? null,
        textareaFocused: typeof document !== 'undefined' ? document.activeElement === textarea : null,
      }
    }

    const getSelectionSnapshot = () => {
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      const selection = window.getSelection?.()
      if (!selection) {
        return {
          hasSelectionObject: false,
          rangeCount: 0,
          isCollapsed: true,
          textLength: 0,
          textSample: '',
          anchorInside: false,
          focusInside: false,
          intersectsWrapperRange: false,
        }
      }

      const anchorInside = isTargetInsideThisWidget(selection.anchorNode)
      const focusInside = isTargetInsideThisWidget(selection.focusNode)
      let intersectsWrapperRange = false
      if (wrapper && selection.rangeCount > 0) {
        for (let i = 0; i < selection.rangeCount; i++) {
          const range = selection.getRangeAt(i)
          try {
            if (range.intersectsNode(wrapper)) {
              intersectsWrapperRange = true
              break
            }
          } catch {
            // ignore intersectsNode errors
          }
        }
      }

      const text = selection.toString() || ''
      return {
        hasSelectionObject: true,
        rangeCount: selection.rangeCount,
        isCollapsed: selection.isCollapsed,
        textLength: text.length,
        textSample: text.slice(0, 80),
        anchorInside,
        focusInside,
        intersectsWrapperRange,
        anchorEndpoint: summarizeNodeEndpoint(selection.anchorNode),
        focusEndpoint: summarizeNodeEndpoint(selection.focusNode),
      }
    }

    const getCompactSelection = () => {
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      const selection = window.getSelection?.()
      if (!selection) {
        return {
          hasSelection: false,
          textLen: 0,
          intersectsWrapper: false,
          anchorInside: false,
          focusInside: false,
        }
      }

      const text = selection.toString() || ''
      const anchorInside = isTargetInsideThisWidget(selection.anchorNode)
      const focusInside = isTargetInsideThisWidget(selection.focusNode)
      let intersectsWrapper = false
      if (wrapper && selection.rangeCount > 0) {
        try {
          intersectsWrapper = selection.getRangeAt(0).intersectsNode(wrapper)
        } catch {
          intersectsWrapper = false
        }
      }

      return {
        hasSelection: !selection.isCollapsed,
        textLen: text.length,
        intersectsWrapper,
        anchorInside,
        focusInside,
      }
    }

    const applyExternalDragTextShield = (active: boolean) => {
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      const main = wrapper?.querySelector('[data-codebox-main]') as HTMLElement | null
      if (wrapper) {
        if (active) {
          wrapper.dataset.externalDragShield = 'true'
        } else {
          delete wrapper.dataset.externalDragShield
        }
      }
      if (main) {
        if (active) {
          main.dataset.externalDragShield = 'true'
        } else {
          delete main.dataset.externalDragShield
        }
      }
      const targets: Array<HTMLElement | null> = [
        main,
        codeAreaRef.current,
        syntaxRef.current,
        textareaRef.current,
      ]

      for (const element of targets) {
        if (!element) continue
        if (active) {
          element.style.setProperty('user-select', 'none', 'important')
          element.style.setProperty('-webkit-user-select', 'none', 'important')
        } else {
          element.style.removeProperty('user-select')
          element.style.removeProperty('-webkit-user-select')
        }
      }

      if (textareaRef.current) {
        if (active) {
          textareaRef.current.style.setProperty('pointer-events', 'none', 'important')
        } else {
          textareaRef.current.style.removeProperty('pointer-events')
        }
      }

      logSelectionDebug(active ? 'shield-enabled' : 'shield-disabled', {
        ...getShieldSnapshot(),
      })
    }

    const isTargetInsideThisWidget = (target: EventTarget | null) => {
      const targetNode = target as Node | null
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      if (!targetNode || !wrapper) return false
      return wrapper.contains(targetNode)
    }

    const getWidgetRect = () => {
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      if (!wrapper) return null
      const codeboxMain = wrapper.querySelector('[data-codebox-main]') as HTMLElement | null
      const host = (codeboxMain ?? wrapper) as HTMLElement
      return host.getBoundingClientRect()
    }

    const isBlockDragSessionActive = () => {
      if (typeof document === 'undefined') return false
      const lockFlag = document.documentElement?.dataset?.csDragHoverLock === 'true'
      const unlockAt = Number(document.documentElement?.dataset?.csDragHoverUnlockAt ?? '0')
      if (lockFlag) return true
      if (Number.isFinite(unlockAt) && unlockAt > Date.now()) return true
      if (document.querySelector('[data-block-dragging], .is-dragging-block, [data-manual-drag-ghost="true"]')) return true
      return false
    }

    const hasActiveTextSelection = () => {
      const selection = window.getSelection?.()
      if (!selection) return false
      if (selection.isCollapsed) return false
      return selection.toString().trim().length > 0
    }

    const clearGesture = () => {
      if (externalDragPointerDown || isExternalMouseDragActive) {
        logSelectionDebug('clear-gesture', {
          externalDragStartY,
          externalDragStartedInsideThisWidget,
          externalDragStartedOnInteractive,
        })
      }
      pendingSelectionGestureRef.current = null
      pendingNodeSelectionPosRef.current = null
      lastGesturePointerYRef.current = null
      externalDragStartY = null
      externalDragStartedInsideThisWidget = false
      externalDragStartedOnInteractive = false
      externalDragPointerDown = false
      isPointerOverWidgetDuringExternalDrag = false
      externalDragTouchedWidget = false
      applyExternalDragTextShield(false)
      setSelectionPreviewActive(false)
      setIsExternalMouseDragActive(false)
    }

    const trackExternalDragOverWidget = (event: MouseEvent | PointerEvent) => {
      if (!externalDragPointerDown || externalDragStartedInsideThisWidget || externalDragStartedOnInteractive) {
        if (isPointerOverWidgetDuringExternalDrag) {
          isPointerOverWidgetDuringExternalDrag = false
          logSelectionDebug('external-drag-leave-widget', {
            reason: 'not-an-external-drag-anymore',
            externalDragTouchedWidget,
          })
        }
        return
      }
      const rect = getWidgetRect()
      if (!rect) return
      const isOverWidget =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom

      if (isOverWidget === isPointerOverWidgetDuringExternalDrag) return
      isPointerOverWidgetDuringExternalDrag = isOverWidget
      if (isOverWidget && !externalDragTouchedWidget) {
        externalDragTouchedWidget = true
        applyExternalDragTextShield(true)
      }
      if (externalDragPointerDown && !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive) {
        logSelectionDebug(isOverWidget ? 'trace:enter-widget-while-mousedown' : 'trace:leave-widget-while-mousedown', {
          pointer: { x: event.clientX, y: event.clientY },
          ...getCompactSelection(),
          shield: getShieldSnapshot(),
        })
      }
      logSelectionDebug(isOverWidget ? 'external-drag-enter-widget' : 'external-drag-leave-widget', {
        x: event.clientX,
        y: event.clientY,
        externalDragStartY,
        externalDragTouchedWidget,
        ...getShieldSnapshot(),
        ...getSelectionSnapshot(),
      })
    }

    const deactivatePreview = () => {
      pendingNodeSelectionPosRef.current = null
      if (pendingSelectionGestureRef.current) pendingSelectionGestureRef.current.selected = false
      setSelectionPreviewActive(false)
    }

    const maybeSelectFromGesture = (clientY: number) => {
      const gesture = pendingSelectionGestureRef.current
      if (!gesture) return
      if (typeof getPos !== 'function') return

      const movedDistance = Math.abs(clientY - gesture.startY)
      const draggingUp = clientY < gesture.startY
      const draggingDown = clientY > gesture.startY
      const reachedViewportTop = clientY <= EDGE_TRIGGER_PX
      const reachedViewportBottom = clientY >= window.innerHeight - EDGE_TRIGGER_PX
      const reachedTopEdge = clientY <= gesture.rect.top + EDGE_TRIGGER_PX || (draggingUp && reachedViewportTop)
      const reachedBottomEdge = clientY >= gesture.rect.bottom - EDGE_TRIGGER_PX || (draggingDown && reachedViewportBottom)
      const oppositeTopZoneY = gesture.rect.top + gesture.rect.height * OPPOSITE_SIDE_RATIO
      const oppositeBottomZoneY = gesture.rect.bottom - gesture.rect.height * OPPOSITE_SIDE_RATIO
      const reachedOppositeTopZone = clientY <= oppositeTopZoneY
      const reachedOppositeBottomZone = clientY >= oppositeBottomZoneY
      const reachedDirectionalTarget = draggingUp
        ? (reachedTopEdge || reachedOppositeTopZone)
        : draggingDown
          ? (reachedBottomEdge || reachedOppositeBottomZone)
          : false
      const shouldSelect = movedDistance >= DRAG_SELECT_THRESHOLD_PX && reachedDirectionalTarget

      if (!shouldSelect) {
        pendingNodeSelectionPosRef.current = null
        setSelectionPreviewActive(false)
        return
      }

      const pos = getPos()
      if (typeof pos !== 'number') return

      gesture.selected = true
      pendingNodeSelectionPosRef.current = pos
      setSelectionPreviewActive(true)
    }

    const maybeSelectFromExternalDrag = (event: MouseEvent | PointerEvent) => {
      if (externalDragStartedOnInteractive) {
        deactivatePreview()
        return
      }
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
      if (suppressUntil > Date.now()) {
        deactivatePreview()
        return
      }

      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      if (externalDragStartY == null) return
      if (externalDragStartedInsideThisWidget) return
      if (typeof getPos !== 'function') return

      const rect = getWidgetRect()
      if (!rect) return

      const clientX = event.clientX
      const clientY = event.clientY
      const movedDistance = Math.abs(clientY - externalDragStartY)
      if (movedDistance < DRAG_SELECT_THRESHOLD_PX) {
        deactivatePreview()
        return
      }

      const withinHorizontalRange = clientX >= 0 && clientX <= rect.right
      if (!withinHorizontalRange) {
        deactivatePreview()
        return
      }

      const draggingUp = clientY < externalDragStartY
      const draggingDown = clientY > externalDragStartY

      const startedAboveWidget = externalDragStartY < rect.top
      const startedBelowWidget = externalDragStartY > rect.bottom
      if (startedAboveWidget && clientY < rect.top) {
        deactivatePreview()
        return
      }
      if (startedBelowWidget && clientY > rect.bottom) {
        deactivatePreview()
        return
      }

      const reachedViewportTop = clientY <= EDGE_TRIGGER_PX
      const reachedViewportBottom = clientY >= window.innerHeight - EDGE_TRIGGER_PX
      const reachedTopEdge = clientY <= rect.top + EDGE_TRIGGER_PX || (draggingUp && reachedViewportTop)
      const reachedBottomEdge = clientY >= rect.bottom - EDGE_TRIGGER_PX || (draggingDown && reachedViewportBottom)
      const oppositeTopZoneY = rect.top + rect.height * OPPOSITE_SIDE_RATIO
      const oppositeBottomZoneY = rect.bottom - rect.height * OPPOSITE_SIDE_RATIO
      const reachedOppositeTopZone = clientY <= oppositeTopZoneY
      const reachedOppositeBottomZone = clientY >= oppositeBottomZoneY
      const reachedDirectionalTarget = draggingUp
        ? (reachedTopEdge || reachedOppositeTopZone)
        : draggingDown
          ? (reachedBottomEdge || reachedOppositeBottomZone)
          : false
      if (!reachedDirectionalTarget) {
        deactivatePreview()
        return
      }

      const pos = getPos()
      if (typeof pos !== 'number') return

      pendingSelectionGestureRef.current = {
        rect,
        startY: externalDragStartY,
        selected: true,
      }
      pendingNodeSelectionPosRef.current = pos
      setSelectionPreviewActive(true)
    }

    const handleMouseMove = (event: MouseEvent) => {
      if (!isActiveNodeViewInstance()) return
      lastPointerX = event.clientX
      lastPointerY = event.clientY
      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      lastGesturePointerYRef.current = event.clientY
      trackExternalDragOverWidget(event)

      if (externalDragPointerDown && !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive) {
        const rect = getWidgetRect()
        const isOverWidget = !!(rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom)
        if (isOverWidget) {
          const selectionSnapshot = getSelectionSnapshot()
          const now = Date.now()
          const shouldLog = now - lastShieldMoveLogAt > 120 || selectionSnapshot.intersectsWrapperRange
          if (shouldLog) {
            lastShieldMoveLogAt = now
            logSelectionDebug('external-drag-shield-active-on-move', {
              x: event.clientX,
              y: event.clientY,
              ...getShieldSnapshot(),
              ...selectionSnapshot,
            })
          }
        }
      }

      if (!externalDragPointerDown) {
        return
      }
      if (externalDragStartedOnInteractive) {
        deactivatePreview()
        return
      }
      if (externalDragStartedInsideThisWidget) {
        maybeSelectFromGesture(event.clientY)
      } else {
        maybeSelectFromExternalDrag(event)
      }
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!isActiveNodeViewInstance()) return
      lastPointerX = event.clientX
      lastPointerY = event.clientY
      if (isBlockDragSessionActive()) {
        setSelectionPreviewActive(false)
        clearGesture()
        return
      }
      lastGesturePointerYRef.current = event.clientY
      trackExternalDragOverWidget(event)

      if (externalDragPointerDown && !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive) {
        const rect = getWidgetRect()
        const isOverWidget = !!(rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom)
        if (isOverWidget) {
          const selectionSnapshot = getSelectionSnapshot()
          const now = Date.now()
          const shouldLog = now - lastShieldMoveLogAt > 120 || selectionSnapshot.intersectsWrapperRange
          if (shouldLog) {
            lastShieldMoveLogAt = now
            logSelectionDebug('external-drag-shield-active-on-pointermove', {
              x: event.clientX,
              y: event.clientY,
              ...getShieldSnapshot(),
              ...selectionSnapshot,
            })
          }
        }
      }

      if (!externalDragPointerDown) {
        return
      }
      if (externalDragStartedOnInteractive) {
        deactivatePreview()
        return
      }
      if (externalDragStartedInsideThisWidget) {
        maybeSelectFromGesture(event.clientY)
      } else {
        maybeSelectFromExternalDrag(event)
      }
    }

    const handleMouseDownCapture = (event: MouseEvent) => {
      if (!isActiveNodeViewInstance()) return
      if (event.button !== 0) return
      if (isBlockDragSessionActive()) return

      const target = event.target as HTMLElement | null
      const currentWrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      const startedInsideThisWidget = !!(target && currentWrapper && currentWrapper.contains(target))
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
      if (!startedInsideThisWidget && suppressUntil > Date.now()) {
        clearGesture()
        return
      }

      const isInteractive = !!target?.closest('button, input, textarea, select, option, [role="button"], [data-language-dropdown], [data-drag-handle], a')

      externalDragStartY = event.clientY
      externalDragPointerDown = true
      externalDragStartedOnInteractive = startedInsideThisWidget && isInteractive
      externalDragStartedInsideThisWidget = startedInsideThisWidget && !isInteractive
      lastExternalSelectionLen = getCompactSelection().textLen
      lastExternalSelectionDropLoggedAt = 0

      if (!startedInsideThisWidget) {
        externalDragTouchedWidget = true
        applyExternalDragTextShield(true)
        logSelectionDebug('trace:external-mousedown-start', {
          pointer: { x: event.clientX, y: event.clientY },
          ...getCompactSelection(),
          shield: getShieldSnapshot(),
        })
      }

      logSelectionDebug('mousedown-capture', {
        x: event.clientX,
        y: event.clientY,
        startedInsideThisWidget,
        isInteractive,
        suppressUntil,
        target: summarizeEventTarget(event.target),
      })

      if (!startedInsideThisWidget) setIsExternalMouseDragActive(true)

      if (!externalDragStartedInsideThisWidget) {
        deactivatePreview()
        return
      }

      const rect = getWidgetRect()
      if (!rect) return

      pendingSelectionGestureRef.current = { rect, startY: event.clientY, selected: false }
      pendingNodeSelectionPosRef.current = null
      lastGesturePointerYRef.current = event.clientY
      setSelectionPreviewActive(false)
    }

    const commitPendingSelection = (event?: MouseEvent | PointerEvent) => {
      if (!isActiveNodeViewInstance()) return
      externalDragPointerDown = false
      setIsExternalMouseDragActive(false)
      // Always clean up the shield immediately on mouseup, regardless of which
      // code path runs below. Without this, a simple click on the PM editor
      // (no drag, no pending selection) would leave the shield's
      // data-external-drag-shield attribute + pointer-events:none on the textarea
      // stuck forever (clearGesture only runs on certain branches).
      applyExternalDragTextShield(false)
      const compactSelection = getCompactSelection()
      logSelectionDebug('trace:external-drag-end', {
        eventType: event?.type ?? null,
        pointer: {
          x: typeof event?.clientX === 'number' ? event.clientX : lastPointerX,
          y: typeof event?.clientY === 'number' ? event.clientY : lastPointerY,
        },
        ...compactSelection,
        shield: getShieldSnapshot(),
      })
      logSelectionDebug('commit-pending-selection', {
        hasEvent: !!event,
        eventType: event?.type ?? null,
        pendingNodeSelectionPos: pendingNodeSelectionPosRef.current,
        externalDragStartedInsideThisWidget,
        externalDragStartedOnInteractive,
      })
      if (externalDragStartedOnInteractive) {
        clearGesture()
        return
      }
      const fallbackY = lastGesturePointerYRef.current
      const eventY = typeof event?.clientY === 'number' ? event.clientY : null
      const finalY = eventY ?? fallbackY
      if (typeof finalY === 'number') {
        maybeSelectFromGesture(finalY)
      }

      const pendingPos = pendingNodeSelectionPosRef.current
      pendingNodeSelectionPosRef.current = null
      if (typeof pendingPos !== 'number') return
      if (!editor) return
      if (hasActiveTextSelection()) {
        setSelectionPreviewActive(true)
        pendingSelectionGestureRef.current = null
        lastGesturePointerYRef.current = null
        return
      }
      setSelectionPreviewActive(false)
      editor.chain().focus().setNodeSelection(pendingPos).run()
      clearGesture()
    }

    window.addEventListener('mousemove', handleMouseMove, true)
    window.addEventListener('pointermove', handlePointerMove, true)
    window.addEventListener('mousedown', handleMouseDownCapture, true)
    window.addEventListener('mouseup', commitPendingSelection, true)
    window.addEventListener('pointerup', commitPendingSelection, true)
    window.addEventListener('dragstart', commitPendingSelection, true)

    const handleSelectStartCapture = (event: Event) => {
      if (!isActiveNodeViewInstance()) return

      const target = event.target as HTMLElement | null
      const isInsideWrapper = !!(target && isTargetInsideThisWidget(target))
      if (!isInsideWrapper) return

      // Block during external drag crossing over this widget
      const isExternalDragActive = externalDragPointerDown && !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive

      // Block when global suppression is active (internal mousedown)
      const suppressUntil = Number((window as any).__csSuppressWidgetSelectionUntil ?? 0)
      const isGlobalSuppressed = suppressUntil > Date.now()

      if (!isExternalDragActive && !isGlobalSuppressed) {
        logSelectionDebug('selectstart-allowed', {
          reason: 'not-suppressed',
          isExternalDragActive,
          isGlobalSuppressed,
          target: summarizeEventTarget(event.target),
        })
        return
      }

      // Exception: external drag selection that enters the widget must continue
      // so outside text selection is not truncated at widget boundary.
      if (isExternalDragActive) {
        logSelectionDebug('selectstart-allowed', {
          reason: 'external-drag-exception',
          isExternalDragActive,
          isGlobalSuppressed,
          target: summarizeEventTarget(event.target),
        })
        return
      }

      // Allow selectstart inside true form inputs ONLY when NOT during external drag
      const isFormInput = !!target?.closest?.('input, textarea')
      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
      const nearestEditable = target?.closest?.('[contenteditable="true"]') as HTMLElement | null
      const isInternalContentEditable = !!(nearestEditable && wrapper?.contains(nearestEditable))
      if (isFormInput || isInternalContentEditable) {
        logSelectionDebug('selectstart-allowed', {
          reason: 'internal-input',
          isExternalDragActive,
          isGlobalSuppressed,
          target: summarizeEventTarget(event.target),
        })
        return
      }

      logSelectionDebug('selectstart-blocked', {
        isExternalDragActive,
        isGlobalSuppressed,
        target: summarizeEventTarget(event.target),
      })
      event.preventDefault()
      event.stopPropagation()
      ;(event as any).stopImmediatePropagation?.()
    }

    const handleSelectionChange = () => {
      if (!isActiveNodeViewInstance()) return
      if (!externalDragPointerDown) return
      const selectionSnapshot = getSelectionSnapshot()
      if (!selectionSnapshot.hasSelectionObject) return
      if (selectionSnapshot.isCollapsed && !selectionSnapshot.intersectsWrapperRange) return

      const isExternalDragContext = !externalDragStartedInsideThisWidget && !externalDragStartedOnInteractive
      const compactSelection = getCompactSelection()

      if (isExternalDragContext) {
        const now = Date.now()
        const dropped = compactSelection.textLen + 2 < lastExternalSelectionLen
        const intersectsWidget = compactSelection.intersectsWrapper || compactSelection.anchorInside || compactSelection.focusInside
        if ((dropped || intersectsWidget) && now - lastExternalSelectionDropLoggedAt > 120) {
          lastExternalSelectionDropLoggedAt = now
          logSelectionDebug('trace:external-selection-anomaly', {
            pointer: { x: lastPointerX, y: lastPointerY },
            prevTextLen: lastExternalSelectionLen,
            nextTextLen: compactSelection.textLen,
            dropped,
            intersectsWidget,
            ...compactSelection,
            shield: getShieldSnapshot(),
          })
        }
        lastExternalSelectionLen = compactSelection.textLen
      }

      const shieldSnapshot = getShieldSnapshot()
      const shieldActive = shieldSnapshot.wrapperShield === 'true' || shieldSnapshot.mainShield === 'true'
      const leakReason = !shieldActive
        ? 'before-shield'
        : (selectionSnapshot.intersectsWrapperRange ? 'while-shield-intersects-wrapper' : 'while-shield-anchor-focus-inside')
      const leakSignature = `${selectionSnapshot.intersectsWrapperRange}-${selectionSnapshot.anchorInside}-${selectionSnapshot.focusInside}-${shieldActive}-${selectionSnapshot.textLength}`
      if (selectionSnapshot.intersectsWrapperRange || selectionSnapshot.anchorInside || selectionSnapshot.focusInside) {
        if (leakSignature !== lastLeakSignature) {
          lastLeakSignature = leakSignature
          logSelectionDebug('LEAK-selection-in-widget-during-external-drag', {
            reason: leakReason,
            pointer: { x: lastPointerX, y: lastPointerY },
            widgetRect: getWidgetRectSnapshot(),
            externalDragStartY,
            externalDragStartedInsideThisWidget,
            externalDragStartedOnInteractive,
            isPointerOverWidgetDuringExternalDrag,
            shieldActive,
            ...shieldSnapshot,
            ...selectionSnapshot,
          })
        }

      }

      logSelectionDebug('selectionchange-during-drag', {
        ...selectionSnapshot,
        ...shieldSnapshot,
        shieldActive,
        pointer: { x: lastPointerX, y: lastPointerY },
        widgetRect: getWidgetRectSnapshot(),
        externalDragStartY,
        externalDragStartedInsideThisWidget,
        externalDragStartedOnInteractive,
      })
    }

    const handleTextareaSelect = () => {
      if (!isActiveNodeViewInstance()) return
      if (!externalDragPointerDown) return
      logSelectionDebug('textarea-select-event-during-drag', {
        ...getShieldSnapshot(),
        ...getSelectionSnapshot(),
        externalDragStartedInsideThisWidget,
        externalDragStartedOnInteractive,
      })
    }

    document.addEventListener('selectstart', handleSelectStartCapture, true)
    document.addEventListener('selectionchange', handleSelectionChange, true)
    textareaRef.current?.addEventListener('select', handleTextareaSelect)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove, true)
      window.removeEventListener('pointermove', handlePointerMove, true)
      window.removeEventListener('mousedown', handleMouseDownCapture, true)
      window.removeEventListener('mouseup', commitPendingSelection, true)
      window.removeEventListener('pointerup', commitPendingSelection, true)
      window.removeEventListener('dragstart', commitPendingSelection, true)
      document.removeEventListener('selectstart', handleSelectStartCapture, true)
      document.removeEventListener('selectionchange', handleSelectionChange, true)
      textareaRef.current?.removeEventListener('select', handleTextareaSelect)
      applyExternalDragTextShield(false)
      pendingNodeSelectionPosRef.current = null
      pendingSelectionGestureRef.current = null
      lastGesturePointerYRef.current = null
    }
  }, [editor, getPos, logSelectionDebug])

  useEffect(() => {
    if (!selected || !selectionPreviewActive) return
    setSelectionPreviewActive(false)
  }, [selected, selectionPreviewActive])

  useEffect(() => {
    if (!attrs.commentId) {
      setIsCommentHovering(false)
      setIsCommentActive(false)
      return
    }

    const handleCommentHover = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isHovering: boolean }>).detail
      if (detail.id === attrs.commentId) {
        setIsCommentHovering(detail.isHovering)
      }
    }

    const handleCommentActive = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string; isActive: boolean }>).detail
      if (detail.id === attrs.commentId) {
        setIsCommentActive(detail.isActive)
      }
    }

    window.addEventListener('cs:comment-hover', handleCommentHover)
    window.addEventListener('cs:comment-active', handleCommentActive)
    return () => {
      window.removeEventListener('cs:comment-hover', handleCommentHover)
      window.removeEventListener('cs:comment-active', handleCommentActive)
    }
  }, [attrs.commentId])

  // setCode updates both local state and TipTap attrs
  const setCode = (newCode: string) => {
    setCodeLocal(newCode)
    updateAttributes({ code: newCode })
  }

  const showCopyToast = () => {
    if (widgetRef.current) {
      setIsCopyInProgress(true)
      const rect = widgetRef.current.getBoundingClientRect()
      setCopyToast({ x: rect.left + rect.width / 2, y: rect.top - 3 })
      setTimeout(() => {
        setCopyToast(null)
        setIsCopyInProgress(false)
      }, 2500)
    }
  }

  const handleCopy = async () => {
    if (!code.trim() || isCopyInProgress) return

    try {
      await navigator.clipboard.writeText(code)
      showCopyToast()
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = code
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      showCopyToast()
    }
  }

  const getCurrentWidgetAttrs = useCallback(() => ({
    ...attrs,
    code: code ?? '',
    language: attrs.language ?? 'javascript',
    bgColor: bgColor ?? attrs.bgColor ?? '#ffffff',
    bgPresetId: bgPresetId ?? attrs.bgPresetId ?? 'default',
    bgImage: bgImage ?? attrs.bgImage ?? null,
    bgPositionX: bgPosition.x,
    bgPositionY: bgPosition.y,
    bgZoom: bgZoom,
    commentId: null,
  }), [attrs, bgColor, bgImage, bgPosition.x, bgPosition.y, bgPresetId, bgZoom, code])

  const handleCopyWidget = async () => {
    const widgetData = {
      type: 'codeBox',
      attrs: getCurrentWidgetAttrs(),
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(widgetData))
    } catch {
    }
  }

  const handleDuplicateWidget = useCallback(() => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const { state, view } = editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection

    const insertPos = pos + node.nodeSize
    const nextAttrs = getCurrentWidgetAttrs()

    const nodeType = state.schema.nodes.codeBox
    if (!nodeType) return
    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.insert(insertPos, nodeType.create(nextAttrs))
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
      if (previousSelection instanceof TextSelection) {
        mappedTextSelection = {
          anchor: tr.mapping.map(previousSelection.anchor),
          head: tr.mapping.map(previousSelection.head),
        }
      }
    } catch {
      const targetPos = Math.max(0, Math.min(pos, tr.doc.content.size))
      tr = tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1))
      mappedTextSelection = {
        anchor: tr.selection.anchor,
        head: tr.selection.head,
      }
    }
    view.dispatch(tr)

    requestAnimationFrame(() => {
      if (!editor?.view) return
      editor.view.focus()
      if (!mappedTextSelection) return
      const docSize = editor.view.state.doc.content.size
      const anchor = Math.max(0, Math.min(mappedTextSelection.anchor, docSize))
      const head = Math.max(0, Math.min(mappedTextSelection.head, docSize))
      const currentSel = editor.view.state.selection
      const sameSelection =
        currentSel instanceof TextSelection &&
        currentSel.anchor === anchor &&
        currentSel.head === head
      if (!sameSelection) {
        const fixTr = editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, anchor, head))
        editor.view.dispatch(fixTr)
      }
    })
  }, [editor, getPos, getCurrentWidgetAttrs, node.nodeSize])

  const handleCutWidget = async () => {
    await handleCopyWidget()
    handleDeleteWidget()
  }

  const handleCommentWidget = () => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const commentId = attrs.commentId ?? `c-${Date.now()}-${Math.random().toString(16).slice(2)}`
    if (!attrs.commentId) {
      updateAttributes({ commentId })
    }
    window.dispatchEvent(
      new CustomEvent('cs:comment-widget', {
        detail: {
          id: commentId,
          from: pos,
          to: pos + node.nodeSize,
          label: 'Codebox',
        },
      })
    )
  }

  const handleDeleteWidget = () => {
    if (!editor) return
    if (typeof getPos !== 'function') return
    const pos = getPos()
    if (typeof pos !== 'number') return
    const { state, view } = editor
    const previousSelection = lastTextSelectionRef.current ?? state.selection

    const commentId = attrs.commentId
    if (commentId) {
      window.dispatchEvent(new CustomEvent('cs:comment-widget-delete', { detail: { id: String(commentId) } }))
    }

    let mappedTextSelection: { anchor: number; head: number } | null = null
    let tr = state.tr.deleteRange(pos, pos + node.nodeSize)
    try {
      tr = tr.setSelection(previousSelection.map(tr.doc, tr.mapping))
      if (previousSelection instanceof TextSelection) {
        mappedTextSelection = {
          anchor: tr.mapping.map(previousSelection.anchor),
          head: tr.mapping.map(previousSelection.head),
        }
      }
    } catch {
      const targetPos = Math.max(0, Math.min(pos, tr.doc.content.size))
      tr = tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1))
      mappedTextSelection = {
        anchor: tr.selection.anchor,
        head: tr.selection.head,
      }
    }
    view.dispatch(tr)

    requestAnimationFrame(() => {
      if (!editor?.view) return
      editor.view.focus()
      if (!mappedTextSelection) return
      const docSize = editor.view.state.doc.content.size
      const anchor = Math.max(0, Math.min(mappedTextSelection.anchor, docSize))
      const head = Math.max(0, Math.min(mappedTextSelection.head, docSize))
      const currentSel = editor.view.state.selection
      const sameSelection =
        currentSel instanceof TextSelection &&
        currentSel.anchor === anchor &&
        currentSel.head === head
      if (!sameSelection) {
        const fixTr = editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, anchor, head))
        editor.view.dispatch(fixTr)
      }
    })
  }

  const handleQuickDesignColor = useCallback((color: string) => {
    setBgColor(color)
    setBgPresetId('')
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)

    setDraftBgColor(color)
    setDraftBgPresetId('')
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)

    updateAttributes({
      bgColor: color,
      bgPresetId: '',
      bgImage: null,
      bgPositionX: 50,
      bgPositionY: 50,
      bgZoom: 100,
    })
  }, [updateAttributes])

  const handleQuickDesignPreset = useCallback((presetId: string) => {
    const preset = BG_PRESETS.find((entry) => entry.id === presetId)
    if (!preset) return

    setBgColor(preset.css)
    setBgPresetId(preset.id)
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)

    setDraftBgColor(preset.css)
    setDraftBgPresetId(preset.id)
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)

    updateAttributes({
      bgColor: preset.css,
      bgPresetId: preset.id,
      bgImage: null,
      bgPositionX: 50,
      bgPositionY: 50,
      bgZoom: 100,
    })
  }, [updateAttributes])

  const handleQuickDesignImage = useCallback((dataUrl: string) => {
    setBgImage(dataUrl)
    setBgColor('#ffffff')
    setBgPresetId('')
    setBgPosition({ x: 50, y: 0 })
    setBgZoom(140)

    setDraftBgImage(dataUrl)
    setDraftBgColor('#ffffff')
    setDraftBgPresetId('')
    setDraftBgPosition({ x: 50, y: 0 })
    setDraftBgZoom(140)

    updateAttributes({
      bgImage: dataUrl,
      bgColor: '#ffffff',
      bgPresetId: '',
      bgPositionX: 50,
      bgPositionY: 0,
      bgZoom: 140,
    })
  }, [updateAttributes])

  const handleQuickDesignImagePosition = useCallback((position: { x: number; y: number }) => {
    setBgPosition(position)
    setDraftBgPosition(position)
    updateAttributes({
      bgPositionX: position.x,
      bgPositionY: position.y,
    })
  }, [updateAttributes])

  const handleQuickDesignImageZoom = useCallback((zoom: number) => {
    setBgZoom(zoom)
    setDraftBgZoom(zoom)
    updateAttributes({ bgZoom: zoom })
  }, [updateAttributes])

  const handleQuickDesignImageDelete = useCallback(() => {
    const defaultPreset = BG_PRESETS[0]
    setBgImage(null)
    setBgPosition({ x: 50, y: 50 })
    setBgZoom(100)
    setBgColor(defaultPreset.css)
    setBgPresetId(defaultPreset.id)

    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
    setDraftBgColor(defaultPreset.css)
    setDraftBgPresetId(defaultPreset.id)

    updateAttributes({
      bgImage: null,
      bgPositionX: 50,
      bgPositionY: 50,
      bgZoom: 100,
      bgColor: defaultPreset.css,
      bgPresetId: defaultPreset.id,
    })
  }, [updateAttributes])

  const handleWrapperDragStart: React.DragEventHandler<HTMLDivElement> = (e) => {
    const target = e.target as HTMLElement
    const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
    const lastHandleAt = Number(document.documentElement.dataset.csLastDragHandleAt ?? '0')
    const hadRecentHandleIntent = Number.isFinite(lastHandleAt) && Date.now() - lastHandleAt <= 900
    if (!isDragHandle && !hadRecentHandleIntent) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
  }

  const handleWidgetDragStart: React.DragEventHandler = (e) => {
    dragHandleMouseDownIntentRef.current = false
    e.stopPropagation()
  }

  useEffect(() => {
    const clearSelectionAfterHandleClick = () => {
      if (!dragHandleMouseDownIntentRef.current) return
      dragHandleMouseDownIntentRef.current = false
      if (!editor || typeof getPos !== 'function') return
      const pos = getPos()
      if (typeof pos !== 'number') return
      const selection = editor.state.selection
      if (selection instanceof NodeSelection && selection.from === pos) {
        editor.chain().focus().setTextSelection(pos + node.nodeSize).run()
      }
    }

    window.addEventListener('mouseup', clearSelectionAfterHandleClick, true)
    window.addEventListener('pointerup', clearSelectionAfterHandleClick, true)
    window.addEventListener('dragend', clearSelectionAfterHandleClick, true)
    window.addEventListener('drop', clearSelectionAfterHandleClick, true)

    return () => {
      window.removeEventListener('mouseup', clearSelectionAfterHandleClick, true)
      window.removeEventListener('pointerup', clearSelectionAfterHandleClick, true)
      window.removeEventListener('dragend', clearSelectionAfterHandleClick, true)
      window.removeEventListener('drop', clearSelectionAfterHandleClick, true)
    }
  }, [editor, getPos, node.nodeSize])

  // Cleanup blur timeout on unmount
  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
      }
      // Reset toolbar state when CodeBox is deleted
      window.dispatchEvent(new CustomEvent('codebox-focus', { detail: { focused: false } }))
    }
  }, [])

  // Listen for auto-focus event from toolbar (no longer needed for initial focus, but kept for re-focus scenarios)
  useEffect(() => {
    const handleAutoFocus = (event: Event) => {
      const detail = (event as CustomEvent<{ pos?: number }>).detail
      if (typeof detail?.pos === 'number') {
        const currentPos = getCurrentNodePos()
        if (currentPos !== detail.pos) return
      }
      if (textareaRef.current) {
        textareaRef.current.focus()
        const codeLength = textareaRef.current.value.length
        textareaRef.current.setSelectionRange(codeLength, codeLength)
        const currentPos = getCurrentNodePos()
        if (typeof currentPos === 'number' && (window as any).__csPendingCodeboxAutoFocusPos === currentPos) {
          delete (window as any).__csPendingCodeboxAutoFocusPos
        }
      }
    }

    window.addEventListener('codebox-auto-focus', handleAutoFocus)
    return () => window.removeEventListener('codebox-auto-focus', handleAutoFocus)
  }, [getCurrentNodePos])

  useEffect(() => {
    const pendingPos = (window as any).__csPendingCodeboxAutoFocusPos
    if (typeof pendingPos !== 'number') return
    const currentPos = getCurrentNodePos()
    if (typeof currentPos !== 'number' || pendingPos !== currentPos) return

    const tryFocus = () => {
      if (!textareaRef.current) return false
      textareaRef.current.focus()
      const codeLength = textareaRef.current.value.length
      textareaRef.current.setSelectionRange(codeLength, codeLength)
      delete (window as any).__csPendingCodeboxAutoFocusPos
      return true
    }

    if (tryFocus()) return
    // Retry with increasing delays to handle React mount timing
    const t1 = window.setTimeout(() => { if (!tryFocus()) { /* noop – t2 will retry */ } }, 50)
    const t2 = window.setTimeout(() => { tryFocus() }, 120)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Stop native mousedown propagation for textarea/input clicks only, so
  // ProseMirror's bubble-phase handler can't steal DOM focus from the CodeBox
  // textarea. React's synthetic stopPropagation doesn't prevent native bubbling
  // to PM. This is intentionally targeted (textarea/input only) — other clicks
  // (container, buttons) are handled by the React onMouseDown handlers.
  useEffect(() => {
    const el = widgetRef.current
    if (!el) return
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      const isTextInput = target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || !!target.closest('textarea, input')
      if (isTextInput) {
        e.stopPropagation()
      }
    }
    el.addEventListener('mousedown', handler, false)
    return () => el.removeEventListener('mousedown', handler, false)
  }, [])

  // Listen for toolbar interactions to keep focus state
  useEffect(() => {
    const handleKeepFocus = () => {
      // Cancel any pending blur timeout when toolbar dropdown is opened
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current)
        blurTimeoutRef.current = null
      }
    }

    window.addEventListener('codebox-keep-focus', handleKeepFocus)
    return () => window.removeEventListener('codebox-keep-focus', handleKeepFocus)
  }, [])

  // Extend hover zone to left margin (so user can reach drag handle)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      ;(window as unknown as { _lastMouseX?: number })._lastMouseX = e.clientX
      ;(window as unknown as { _lastMouseY?: number })._lastMouseY = e.clientY

      const target = e.target as HTMLElement | null
      const isOverOwnLanguageDropdown = !!target?.closest?.('[data-language-dropdown]') && !!(widgetRef.current && target && widgetRef.current.contains(target))
      const isOverAnyDropdown =
        !!target?.closest?.('[data-paragraph-dropdown], [data-copybox-dropdown], [data-toc-dropdown], [data-formelbox-dropdown], [data-language-dropdown], [data-sort-dropdown], [data-breadcrumb-dropdown]') ||
        !!document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover')
      if (isOverAnyDropdown && !isOverOwnLanguageDropdown) {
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

      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement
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
  }, [isGlobalDragHoverLocked])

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

      const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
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
  }, [isGlobalDragHoverLocked])

  useEffect(() => {
    if (isGlobalDragHoverLocked) {
      setIsHovering(false)
      return
    }
    if ((window as any).__csSuppressWidgetHoverUntil > Date.now()) return

    const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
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
    const isOverOwnLanguageDropdown = !!hoveredEl?.closest?.('[data-language-dropdown]') && !!(widgetRef.current && hoveredEl && widgetRef.current.contains(hoveredEl))
    const isOverAnyDropdown =
      !!hoveredEl?.closest?.('[data-paragraph-dropdown], [data-copybox-dropdown], [data-toc-dropdown], [data-formelbox-dropdown], [data-language-dropdown], [data-sort-dropdown], [data-breadcrumb-dropdown]') ||
      !!document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover')
    if (isOverAnyDropdown && !isOverOwnLanguageDropdown) {
      setIsHovering(false)
      return
    }

    const rect = wrapper.getBoundingClientRect()
    const isInMarginZone = mouseX >= 0 && mouseX < rect.left && mouseY >= rect.top && mouseY <= rect.bottom
    const isInsideWidget = mouseX >= rect.left && mouseX <= rect.right && mouseY >= rect.top && mouseY <= rect.bottom
    setIsHovering(isInMarginZone || isInsideWidget)
  }, [isGlobalDragHoverLocked])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = '60px'
      const scrollHeight = textareaRef.current.scrollHeight
      if (scrollHeight > 60) {
        textareaRef.current.style.height = `${scrollHeight}px`
      }
    }
  }, [code])

  // Measure actual line positions from rendered SyntaxHighlighter DOM
  useEffect(() => {
    const wrapper = syntaxRef.current
    if (!wrapper) return

    let rafA: number | null = null

    const scheduleMeasure = () => {
      if (rafA !== null) cancelAnimationFrame(rafA)
      rafA = requestAnimationFrame(measure)
    }

    const measure = () => {
      const codeEl = wrapper.querySelector('code')
      const logicalLineCount = Math.max(1, (code || '').split('\n').length)

      const computed = textareaRef.current ? window.getComputedStyle(textareaRef.current) : null
      const parsedLineHeight = computed?.lineHeight ? parseFloat(computed.lineHeight) : NaN
      const fallbackLineHeight = Number.isFinite(parsedLineHeight) && parsedLineHeight > 0 ? parsedLineHeight : 18

      if (!codeEl) {
        const next = Array.from({ length: logicalLineCount }, (_, i) => ({
          top: i * fallbackLineHeight,
          height: fallbackLineHeight,
        }))
        setLineOffsets(prev => {
          if (prev.length === next.length && prev.every((p, i) =>
            Math.abs(p.top - next[i].top) < 0.5 && Math.abs(p.height - next[i].height) < 0.5
          )) return prev
          return next
        })
        return
      }

      const wrapperRect = wrapper.getBoundingClientRect()
      const children = Array.from(codeEl.children) as HTMLElement[]

      let next = children.map(span => {
        const rect = span.getBoundingClientRect()
        return {
          top: rect.top - wrapperRect.top,
          height: Math.max(rect.height, fallbackLineHeight),
        }
      })

      if (!next.length) {
        next = [{ top: 0, height: fallbackLineHeight }]
      }

      if (next.length < logicalLineCount) {
        const last = next[next.length - 1]
        let top = last.top + last.height
        for (let i = next.length; i < logicalLineCount; i++) {
          next.push({ top, height: fallbackLineHeight })
          top += fallbackLineHeight
        }
      } else if (next.length > logicalLineCount) {
        next = next.slice(0, logicalLineCount)
      }

      setLineOffsets(prev => {
        if (prev.length === next.length && prev.every((p, i) =>
          Math.abs(p.top - next[i].top) < 0.5 && Math.abs(p.height - next[i].height) < 0.5
        )) return prev
        return next
      })
    }

    scheduleMeasure()

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => scheduleMeasure())
      resizeObserver.observe(wrapper)
    }

    let mutationObserver: MutationObserver | null = null
    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => scheduleMeasure())
      mutationObserver.observe(wrapper, {
        childList: true,
        subtree: true,
        characterData: true,
      })
    }

    return () => {
      if (rafA !== null) cancelAnimationFrame(rafA)
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
    }
  }, [code])

  // Initial resize on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      if (textareaRef.current && code) {
        textareaRef.current.style.height = '60px'
        const scrollHeight = textareaRef.current.scrollHeight
        if (scrollHeight > 60) {
          textareaRef.current.style.height = `${scrollHeight}px`
        }
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  // Robust Ctrl/Cmd+A handling while CodeBox textarea is focused.
  // Captures before editor-level handlers so select-all stays local to the widget.
  useEffect(() => {
    const handleWindowKeyDownCapture = (event: KeyboardEvent) => {
      const isSelectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a'
      if (!isSelectAll) return
      if (!isFocusedRef.current) return
      const textarea = textareaRef.current
      if (!textarea) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation?.()

      requestAnimationFrame(() => {
        textarea.focus()
        textarea.select()
      })
    }

    window.addEventListener('keydown', handleWindowKeyDownCapture, true)
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDownCapture, true)
    }
  }, [])

  // Escape key handler
  useEffect(() => {
    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (languageDropdownOpen) {
          setLanguageDropdownOpen(false)
          setLanguageSearch('')
        } else if (isEditing) {
          handleCloseEdit()
        }
      }
    }

    document.addEventListener('keydown', handleEscapeKey)
    return () => {
      document.removeEventListener('keydown', handleEscapeKey)
    }
  }, [isEditing, languageDropdownOpen])

  // Close language dropdown on outside click
  useEffect(() => {
    if (!languageDropdownOpen) return
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      // Close if click is outside dropdown container (data attribute)
      if (!target.closest('[data-language-dropdown]')) {
        setLanguageDropdownOpen(false)
        setLanguageSearch('')
      }
    }
    // Use capture phase to ensure we get the event before stopPropagation
    document.addEventListener('mousedown', handleClick, true)
    return () => document.removeEventListener('mousedown', handleClick, true)
  }, [languageDropdownOpen])

  // Focus search input when dropdown opens
  useEffect(() => {
    if (languageDropdownOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [languageDropdownOpen])

  // Handle scroll fade for language dropdown
  const handleScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current
      setIsAtBottom(scrollTop + clientHeight >= scrollHeight - 5)
    }
  }, [])

  const updateLanguageDropdownScrollbar = useCallback(() => {
    const scroller = scrollRef.current
    const overlay = languageScrollbarOverlayRef.current
    const thumb = languageScrollbarThumbRef.current
    if (!scroller || !overlay || !thumb) return

    const { scrollTop, scrollHeight, clientHeight } = scroller
    const hasOverflow = scrollHeight > clientHeight + 1

    if (!hasOverflow) {
      overlay.style.display = 'none'
      return
    }

    overlay.style.display = 'block'
    overlay.style.height = `${clientHeight}px`

    const thumbHeight = Math.max(18, (clientHeight * clientHeight) / scrollHeight)
    const maxThumbTop = Math.max(0, clientHeight - thumbHeight)
    const maxScrollTop = Math.max(1, scrollHeight - clientHeight)
    const thumbTop = (scrollTop / maxScrollTop) * maxThumbTop

    thumb.style.height = `${thumbHeight}px`
    thumb.style.transform = `translateY(${thumbTop}px)`
  }, [])

  useEffect(() => {
    if (!languageDropdownOpen) return
    const scroller = scrollRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (languageScrollbarRafRef.current !== null) return
      languageScrollbarRafRef.current = window.requestAnimationFrame(() => {
        languageScrollbarRafRef.current = null
        updateLanguageDropdownScrollbar()
      })
    }

    const onScroll = () => {
      handleScroll()
      scheduleUpdate()
    }
    const onResize = () => scheduleUpdate()

    scroller.addEventListener('scroll', onScroll)
    window.addEventListener('resize', onResize)

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleUpdate()
      })
      resizeObserver.observe(scroller)
    }

    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      resizeObserver?.disconnect()
      if (languageScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(languageScrollbarRafRef.current)
        languageScrollbarRafRef.current = null
      }
    }
  }, [languageDropdownOpen, languageSearch, handleScroll, updateLanguageDropdownScrollbar])

  const updateCodeboxScrollbar = useCallback(() => {
    const scroller = scrollContainerRef.current
    const overlay = codeboxScrollbarOverlayRef.current
    const thumb = codeboxScrollbarThumbRef.current
    if (!scroller || !overlay || !thumb) return

    const { scrollTop, scrollHeight, clientHeight } = scroller
    const hasOverflow = scrollHeight > clientHeight + 1

    if (!hasOverflow) {
      overlay.style.display = 'none'
      return
    }

    overlay.style.display = 'block'
    overlay.style.height = `${clientHeight}px`

    const thumbHeight = Math.max(18, (clientHeight * clientHeight) / scrollHeight)
    const maxThumbTop = Math.max(0, clientHeight - thumbHeight)
    const maxScrollTop = Math.max(1, scrollHeight - clientHeight)
    const thumbTop = (scrollTop / maxScrollTop) * maxThumbTop

    thumb.style.height = `${thumbHeight}px`
    thumb.style.transform = `translateY(${thumbTop}px)`
  }, [])

  useEffect(() => {
    const scroller = scrollContainerRef.current
    if (!scroller) return

    const scheduleUpdate = () => {
      if (codeboxScrollbarRafRef.current !== null) return
      codeboxScrollbarRafRef.current = window.requestAnimationFrame(() => {
        codeboxScrollbarRafRef.current = null
        updateCodeboxScrollbar()
      })
    }

    const onScroll = () => scheduleUpdate()
    const onResize = () => scheduleUpdate()

    scroller.addEventListener('scroll', onScroll)
    window.addEventListener('resize', onResize)

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleUpdate()
      })
      resizeObserver.observe(scroller)
    }

    scheduleUpdate()

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      resizeObserver?.disconnect()
      if (codeboxScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(codeboxScrollbarRafRef.current)
        codeboxScrollbarRafRef.current = null
      }
    }
  }, [updateCodeboxScrollbar, code])

  // Handle image upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const result = event.target?.result as string
      setDraftBgImage(result)
      setDraftBgPosition({ x: 50, y: 50 })
      setDraftBgZoom(120)
    }
    reader.readAsDataURL(file)
    e.target.value = '' // Reset input
  }

  // Stable callbacks for PreviewDropzone
  const handleDropzoneImageDrop = useCallback((dataUrl: string) => {
    setDraftBgImage(dataUrl)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(120)
  }, [])

  const handleDropzoneImageDelete = useCallback(() => {
    setDraftBgImage(null)
    setDraftBgPosition({ x: 50, y: 50 })
    setDraftBgZoom(100)
  }, [])

  const handleCloseEdit = () => {
    // Apply all draft states to actual states
    setBgColor(draftBgColor)
    setBgPresetId(draftBgPresetId)
    setBgImage(draftBgImage)
    setBgPosition(draftBgPosition)
    setBgZoom(draftBgZoom)
    setIsEditing(false)
    setIsHovering(false)

    // Persist to TipTap node attributes
    updateAttributes({
      bgColor: draftBgColor,
      bgPresetId: draftBgPresetId,
      bgImage: draftBgImage,
      bgPositionX: draftBgPosition.x,
      bgPositionY: draftBgPosition.y,
      bgZoom: draftBgZoom,
    })
  }

  const handleLanguageChange = (langId: string) => {
    updateAttributes({ language: langId })
    setLanguageDropdownOpen(false)
    setLanguageSearch('')
  }

  const selectedLanguage = LANGUAGES.find(l => l.id === attrs.language) || LANGUAGES[0]

  const filteredLanguages = LANGUAGES.filter(lang => {
    const searchLower = languageSearch.toLowerCase()
    if (lang.label.toLowerCase().includes(searchLower)) return true
    if (lang.id.toLowerCase().includes(searchLower)) return true
    if (lang.aliases?.some(a => a.toLowerCase().includes(searchLower))) return true
    return false
  })

  // Background style - supports image, preset, or solid color
  const getBgStyle = () => {
    if (bgImage) {
      return {
        backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), url(${bgImage})`,
        backgroundSize: `${bgZoom}%`,
        backgroundPosition: `${bgPosition.x}% ${bgPosition.y}%`,
        backgroundRepeat: 'no-repeat' as const,
      }
    }
    if (bgPresetId) {
      const preset = BG_PRESETS.find(p => p.id === bgPresetId)
      if (preset) {
        const isGradientPreset = preset.css.startsWith('linear-gradient') || preset.css.startsWith('radial-gradient')
        return {
          backgroundImage: isGradientPreset ? preset.css : undefined,
          backgroundColor: isGradientPreset ? undefined : preset.css,
          backgroundSize: bgPresetId === 'shimmer' ? '300% 100%' : bgPresetId === 'drift' ? '400% 400%' : 'cover',
          animation: preset.animation,
        }
      }
    }
    return bgColor.startsWith('linear-gradient')
      ? { backgroundImage: bgColor }
      : { backgroundColor: bgColor }
  }

  const bgStyle = getBgStyle()
  const isCommentDrivenHover = isCommentHovering || isCommentActive
  const isBlockingDropdownHovered = (() => {
    if (typeof document === 'undefined') return false
    const hoveredDropdown = document.querySelector('[data-paragraph-dropdown]:hover, [data-copybox-dropdown]:hover, [data-toc-dropdown]:hover, [data-formelbox-dropdown]:hover, [data-language-dropdown]:hover, [data-sort-dropdown]:hover, [data-breadcrumb-dropdown]:hover') as HTMLElement | null
    if (!hoveredDropdown) return false
    const isOwnLanguageDropdown = hoveredDropdown.matches('[data-language-dropdown]') && !!(widgetRef.current && widgetRef.current.contains(hoveredDropdown))
    return !isOwnLanguageDropdown
  })()
  const suppressHoverFromPrimarySelectionDrag = typeof document !== 'undefined' && document.documentElement.dataset.csPrimaryPointerDown === 'true'
  const effectiveHover = !suppressHoverFromPrimarySelectionDrag && !isGlobalDragHoverLocked && !isBlockingDropdownHovered && (isHovering || isCommentDrivenHover)

  return (
    <NodeViewWrapper
      className={`codebox-wrapper${isVisuallySelected ? ' codebox-selected' : ''}`}
      contentEditable={false}
      data-comment-anchor-id={attrs.commentId ?? undefined}
      data-selected={isVisuallySelected ? 'true' : undefined}
      style={{ width: '100%' }}
      onMouseDownCapture={(e: React.MouseEvent) => {
        const target = e.target as HTMLElement
        const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
        const isInsideWrapper = !!(wrapper && wrapper.contains(target))
        const isDragHandle = target.hasAttribute?.('data-drag-handle') || !!target.closest?.('[data-drag-handle]')
        const isFormInput = !!target.closest('input, textarea, button, select')
        const nearestEditable = target.closest('[contenteditable="true"]') as HTMLElement | null
        const isInternalContentEditable = !!(nearestEditable && wrapper?.contains(nearestEditable))
        const isInsideEditorArea = !!target.closest('[data-codebox-editor="true"]')
        const isTextInputTarget = isFormInput || isInternalContentEditable
        if (!isInsideWrapper || isDragHandle) return
        if (isTextInputTarget || isInsideEditorArea) return

        internalPointerInteractionUntilRef.current = Date.now() + 3200
        ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 3200
        e.preventDefault()
        e.stopPropagation()
        ;(e.nativeEvent as Event).stopImmediatePropagation?.()
        clearBrowserTextSelection()
        temporarilyBlockTextSelection(700)
      }}
      onDoubleClickCapture={(e: React.MouseEvent) => {
        const target = e.target as HTMLElement
        const wrapper = widgetRef.current?.closest('.codebox-wrapper') as HTMLElement | null
        const isInsideWrapper = !!(wrapper && wrapper.contains(target))
        if (!isInsideWrapper) return
        ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 3200
        e.preventDefault()
        e.stopPropagation()
        ;(e.nativeEvent as Event).stopImmediatePropagation?.()
        clearBrowserTextSelection()
        temporarilyBlockTextSelection(900)
        suppressEditorCaret('nodeview-capture-doubleclick')
      }}
    >
      <div
        ref={widgetRef}
        onDragStart={handleWrapperDragStart}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          const target = e.target as HTMLElement
          const isDragHandle = target.hasAttribute?.('data-drag-handle') || target.closest?.('[data-drag-handle]')
          if (isDragHandle) return
          const isTextInputTarget = !!target.closest('input, textarea, button, select, [contenteditable="true"]')
          const isInsideEditorArea = !!target.closest('[data-codebox-editor="true"]')
          if (isTextInputTarget || isInsideEditorArea) return
          if (e.button !== 0) {
            e.stopPropagation()
            return
          }
          clearBrowserTextSelection()
          temporarilyBlockTextSelection(700)
          e.preventDefault()
          e.stopPropagation()
        }}
        onDoubleClick={(e) => {
          internalPointerInteractionUntilRef.current = Date.now() + 3200
          ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 3200
          e.preventDefault()
          e.stopPropagation()
          ;(e.nativeEvent as Event).stopImmediatePropagation?.()
          clearBrowserTextSelection()
          temporarilyBlockTextSelection(1000)
          suppressEditorCaret('codebox-internal-doubleclick')
        }}
        style={{
          width: '100%',
          position: 'relative',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          ...(isExternalMouseDragActive ? { pointerEvents: 'none' as const } : {}),
        }}
      >
        <FloatingButtons
          isHovering={effectiveHover}
          isWidgetSelected={isVisuallySelected}
          isButtonHovered={isButtonHovered}
          setIsButtonHovered={setIsButtonHovered}
          onEdit={() => {
            setDraftBgColor(attrs.bgColor)
            setIsEditing(true)
          }}
          onCopyWidget={handleDuplicateWidget}
          onCommentWidget={handleCommentWidget}
          onDelete={handleDeleteWidget}
          widgetRef={widgetRef}
          editLabel="Customize code block"
          deleteLabel="Delete code block"
          dragLabel="Move code block"
          menuTitle="CodeBox"
          menuIcon="codeBox"
          showEdit={false}
          showCopy={false}
          showDelete={false}
          onCutWidget={handleCutWidget}
          onDesignColorSelect={handleQuickDesignColor}
          onDesignPresetSelect={handleQuickDesignPreset}
          onDesignImageSelect={handleQuickDesignImage}
          designImagePreview={bgImage}
          designImagePosition={bgPosition}
          designImageZoom={bgZoom}
          onDesignImagePositionChange={handleQuickDesignImagePosition}
          onDesignImageZoomChange={handleQuickDesignImageZoom}
          onDesignImageDelete={handleQuickDesignImageDelete}
          onDragStart={handleWidgetDragStart}
          onDragMouseDown={() => {
            dragHandleMouseDownIntentRef.current = true
            ;(window as any).__csSuppressWidgetSelectionUntil = Date.now() + 700
          }}
        />

        {attrs.commentId && (
          <div
            className="shared-widget-comment-line"
            style={{
              position: 'absolute',
              top: 0,
              right: -10,
              width: 3,
              height: '100%',
              background: '#FDE68A',
              borderRadius: 2,
              pointerEvents: 'none',
              transition: 'background 0.15s ease',
              zIndex: 3,
            }}
          />
        )}

        {/* Copy Toast */}
        {copyToast && typeof document !== 'undefined' &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                left: copyToast.x,
                top: copyToast.y,
                transform: 'translate(-50%, -100%) scale(0.92)',
                background: '#2C2F2E',
                color: '#fff',
                fontSize: 11,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: 400,
                padding: '8px 12px',
                borderRadius: 6,
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                zIndex: 100001,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                opacity: 0,
                animation: 'fadeScaleIcons 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              }}
            >
              Copied
            </div>,
            document.body
          )}

        {/* Main Widget Container - overflow:visible so dropdown can escape */}
        <div
          data-codebox-main
          draggable={false}
          onDragStart={(e) => {
            const target = e.target as HTMLElement
            if (!target.closest('[data-drag-handle]')) {
              e.preventDefault()
              e.stopPropagation()
            }
          }}
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            minWidth: 60,
            userSelect: 'none',
            WebkitUserSelect: 'none',
            overflow: 'visible', // Dropdown can escape!
          }}
        >
          {/* Content Clipper - handles borderRadius clipping for content only */}
          <div
            style={{
              display: 'flex',
              ...bgStyle,
              border: 'none',
              borderRadius: 0,
              overflow: 'hidden', // Clips content, not dropdown
              transition: 'border-color 0.15s ease',
            }}
          >
            <div
              className="codebox-selection-border"
              style={{
                position: 'absolute',
                inset: 0,
                boxShadow: 'inset 0 0 0 2px #5c5e60',
                borderRadius: 0,
                pointerEvents: 'none',
                zIndex: 2,
                opacity: suppressInitialSelection ? 0 : undefined,
              }}
            />

            {/* Inner glow overlay */}
            <div style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 0,
              boxShadow: effectiveHover
                ? 'inset 0 0 0 9999px rgba(0,0,0,0.06), inset 0 0 8px rgba(0,0,0,0.04)'
                : 'inset 0 0 8px rgba(0,0,0,0.04)',
              pointerEvents: 'none',
              zIndex: 100,
            }} />

            {/* Animated Backgrounds */}
            {bgPresetId === 'lava' && !bgImage && <LavaLampBg />}
            {bgPresetId === 'breathe' && !bgImage && <FloatingOrbsBg />}

            {/* Content Area */}
            <div
              data-codebox-content="true"
              style={{
                flex: 1,
                maxHeight: 180,
                minHeight: 0,
                position: 'relative',
                zIndex: 1,
              }}
            >
            <div
              ref={scrollContainerRef}
              className="codebox-scroll-area"
              style={{
                height: '100%',
                paddingBottom: 0,
                paddingRight: 4,
                marginRight: -4,
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                overflowX: 'hidden',
                overflowY: 'auto',
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onDragStart={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
            >
            {/* Sticky Header - Language Badge & Copy Button */}
            <div style={{
              position: 'sticky',
              left: 0,
              top: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px 6px 10px',
              marginBottom: 8,
              background: bgImage ? 'rgba(248, 248, 248, 0.94)' : '#f5f5f5',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              borderBottom: '1px solid rgba(44, 47, 46, 0.08)',
              zIndex: 10
            }}>
              <div data-language-dropdown style={{ position: 'relative', zIndex: 20 }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setLanguageDropdownOpen(!languageDropdownOpen)
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '0 8px',
                    height: 22,
                    background: 'rgba(44, 47, 46, 0.08)',
                    border: '1px solid transparent',
                    borderRadius: 4,
                    fontSize: 10,
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                  fontWeight: 500,
                  color: '#666',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s ease, background 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#b7b7b7'
                  e.currentTarget.style.background = 'rgba(44, 47, 46, 0.12)'
                }}
                onMouseLeave={(e) => {
                  if (!languageDropdownOpen) {
                    e.currentTarget.style.borderColor = 'transparent'
                    e.currentTarget.style.background = 'rgba(44, 47, 46, 0.08)'
                  }
                }}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                  <path d="M8 8l-4 4 4 4M16 8l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {selectedLanguage.label}
                <svg width="8" height="8" viewBox="0 0 10 10" fill="none" style={{ marginLeft: 2 }}>
                  <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>

              </div>

              {/* Copy Button - CTA Style */}
              <div
                style={{ position: 'relative' }}
                onMouseEnter={(e) => {
                  if (!code.trim()) {
                    const rect = e.currentTarget.getBoundingClientRect()
                    setDisabledTooltip({ x: rect.left + rect.width / 2, y: rect.bottom + 8 })
                  }
                }}
                onMouseLeave={() => {
                  setDisabledTooltip(null)
                  setIsPressed(false)
                }}
              >
                <button
                  onClick={handleCopy}
                  disabled={!code.trim()}
                  aria-label="Copy"
                  onMouseEnter={(e) => {
                    if (code.trim()) {
                      e.currentTarget.style.background = '#1a1c1b'
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#2C2F2E'
                  }}
                  onMouseDown={() => code.trim() && setIsPressed(true)}
                  onMouseUp={() => setIsPressed(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: '0 8px',
                    height: 22,
                    background: '#2C2F2E',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 4,
                    fontSize: 10,
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    fontWeight: 500,
                    cursor: code.trim() ? 'pointer' : 'not-allowed',
                    opacity: code.trim() ? 1 : 0.4,
                    transform: isPressed ? 'scale(0.96)' : 'scale(1)',
                    transformOrigin: 'center',
                    transition: 'opacity 0.15s ease, transform 0.1s ease, background 0.15s ease',
                  }}
                >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                  <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
                Copy
                </button>
              </div>
            </div>

            {/* Code editor container with syntax highlighting */}
            <div data-codebox-editor="true" style={{ position: 'relative', minHeight: 60, display: 'flex', padding: '0 10px 0 3.5px' }}>
              {/* Line numbers – positioned from actual SyntaxHighlighter DOM */}
              <div style={{
                position: 'relative',
                pointerEvents: 'none',
                userSelect: 'none',
                fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', Monaco, Consolas, monospace",
                fontSize: 12,
                lineHeight: '18px',
                color: '#b7b7b7',
                textAlign: 'right',
                paddingRight: 12,
                minWidth: 28,
                flexShrink: 0,
              }}>
                {lineOffsets.length > 0 ? lineOffsets.map((offset, i) => (
                  <div
                    key={i}
                    style={{
                      position: 'absolute',
                      top: offset.top,
                      right: 12,
                      height: offset.height,
                      lineHeight: `${offset.height}px`,
                    }}
                  >
                    {i + 1}
                  </div>
                )) : (
                  <div style={{ height: 18, lineHeight: '18px' }}>1</div>
                )}
              </div>

              {/* Code area */}
              <div ref={codeAreaRef} style={{ flex: 1, minWidth: 0, position: 'relative' }}>
                {/* Syntax highlighted code (visible) */}
                <div ref={syntaxRef} style={{
                  pointerEvents: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', Monaco, Consolas, monospace",
                  fontSize: 12,
                  lineHeight: '18px',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflowWrap: 'break-word',
                }}>
                  {code ? (
                    <SyntaxHighlighter
                      language={LANG_MAP[attrs.language] || 'text'}
                      style={oneLight}
                      wrapLongLines={true}
                      wrapLines={true}
                      lineProps={{ style: { display: 'block', minHeight: '18px' } }}
                      customStyle={{
                        margin: 0,
                        padding: '0 0 10px 0',
                        background: 'transparent',
                        overflowX: 'hidden',
                        overflowY: 'visible',
                        border: 'none',
                        boxShadow: 'none',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        overflowWrap: 'break-word',
                      }}
                      codeTagProps={{
                        style: {
                          display: 'block',
                          fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', Monaco, Consolas, monospace",
                          fontSize: 12,
                          lineHeight: '18px',
                          border: 'none',
                          boxShadow: 'none',
                          outline: 'none',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          overflowWrap: 'break-word',
                        }
                      }}
                    >
                      {code}
                    </SyntaxHighlighter>
                  ) : null}
                </div>

                {/* Invisible textarea overlay for editing */}
                <textarea
                  ref={textareaRef}
                  draggable={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDownCapture={(e) => {
                    const isSelectAll = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a'
                    if (!isSelectAll) return
                    e.preventDefault()
                    e.stopPropagation()
                    ;(e.nativeEvent as KeyboardEvent).stopImmediatePropagation?.()
                    const textarea = e.currentTarget
                    requestAnimationFrame(() => textarea.select())
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onMouseUp={(e) => e.stopPropagation()}
                  onDragStart={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                  }}
                  onFocus={() => {
                    if (blurTimeoutRef.current) {
                      clearTimeout(blurTimeoutRef.current)
                      blurTimeoutRef.current = null
                    }
                    setIsFocused(true)
                    isFocusedRef.current = true
                    window.dispatchEvent(new CustomEvent('codebox-focus', { detail: { focused: true } }))
                  }}
                  onBlur={() => {
                    blurTimeoutRef.current = setTimeout(() => {
                      setIsFocused(false)
                      isFocusedRef.current = false
                      window.dispatchEvent(new CustomEvent('codebox-focus', { detail: { focused: false } }))
                    }, 50) // Reduced for faster toolbar re-activation
                  }}
                  onKeyDown={(e) => {
                    // Ctrl/Cmd+A: select all text within this textarea, not the whole editor
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
                      e.preventDefault()
                      e.stopPropagation()
                      ;(e.nativeEvent as KeyboardEvent).stopImmediatePropagation?.()
                      const textarea = e.currentTarget
                      requestAnimationFrame(() => textarea.select())
                      return
                    }
                    if (e.key === 'Tab') {
                      e.preventDefault()
                      const textarea = e.currentTarget
                      const start = textarea.selectionStart
                      const end = textarea.selectionEnd
                      const newCode = code.substring(0, start) + '  ' + code.substring(end)
                      setCode(newCode)
                      requestAnimationFrame(() => {
                        textarea.selectionStart = textarea.selectionEnd = start + 2
                      })
                    }
                    if (e.key === 'Enter') {
                      // Optimistic immediate line-number update so the next number appears without visible lag.
                      const textarea = e.currentTarget
                      const scroller = scrollContainerRef.current
                      const wasNearBottom = !!scroller && (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 36)
                      const start = textarea.selectionStart
                      const end = textarea.selectionEnd
                      const nextCode = code.substring(0, start) + '\n' + code.substring(end)
                      const nextLineCount = Math.max(1, nextCode.split('\n').length)
                      setLineOffsets(prev => {
                        if (!prev.length) {
                          return Array.from({ length: nextLineCount }, (_, i) => ({ top: i * 18, height: 18 }))
                        }
                        if (nextLineCount === prev.length) return prev
                        if (nextLineCount < prev.length) return prev.slice(0, nextLineCount)
                        const last = prev[prev.length - 1]
                        let top = last.top + last.height
                        const appended = Array.from({ length: nextLineCount - prev.length }, () => {
                          const row = { top, height: last.height || 18 }
                          top += row.height
                          return row
                        })
                        return [...prev, ...appended]
                      })

                      requestAnimationFrame(() => {
                        if (scroller) {
                          scroller.scrollLeft = 0
                          if (wasNearBottom) {
                            scroller.scrollTop = scroller.scrollHeight
                            requestAnimationFrame(() => {
                              scroller.scrollTop = scroller.scrollHeight
                            })
                          }
                        }
                      })
                    }
                  }}
                  spellCheck={false}
                  wrap="soft"
                  autoCorrect="off"
                  autoCapitalize="off"
                  placeholder=""
                  className="codebox-textarea"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    resize: 'none',
                    border: 'none',
                    background: 'transparent',
                    fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', Monaco, Consolas, monospace",
                    fontSize: 12,
                    fontWeight: 400,
                    lineHeight: '18px',
                    color: 'transparent',
                    caretColor: '#2C2F2E',
                    outline: 'none',
                    padding: '0 0 10px 0',
                    margin: 0,
                    overflow: 'hidden',
                    tabSize: 2,
                    userSelect: isExternalMouseDragActive ? 'none' : 'text',
                    WebkitUserSelect: isExternalMouseDragActive ? 'none' : 'text',
                    pointerEvents: isExternalMouseDragActive ? 'none' : 'auto',
                    cursor: isExternalMouseDragActive ? 'default' : 'text',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    overflowWrap: 'break-word',
                  }}
                />
              </div>
            </div>

            {/* Persistent bottom breathing room (also when scrollbar is visible) */}
            <div style={{ height: 10, flexShrink: 0 }} />

            </div>

            <div
              ref={codeboxScrollbarOverlayRef}
              style={{
                position: 'absolute',
                top: 0,
                right: 3,
                width: 3,
                height: 0,
                overflow: 'hidden',
                pointerEvents: 'none',
                zIndex: 13,
                display: 'none',
              }}
            >
              <div
                ref={codeboxScrollbarThumbRef}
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
        </div>{/* Close Content Clipper */}

          {/* Language Dropdown - OUTSIDE Content Clipper, in Main Container with overflow:visible */}
          {languageDropdownOpen && (
            <div
              data-language-dropdown
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                top: 34, // 8px padding + 22px button + 4px gap
                left: 10,
                width: 146,
                background: '#fff',
                border: '1px solid #e0e0e0',
                borderRadius: 8,
                overflow: 'hidden',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                zIndex: 100001,
                opacity: 0,
                transform: 'scale(0.96)',
                animation: 'fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards',
              }}
            >
              {/* Search Input */}
              <div style={{ padding: '6px 6px 4px 6px' }}>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={languageSearch}
                  onChange={(e) => setLanguageSearch(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  placeholder="Search..."
                  style={{
                    width: '100%',
                    padding: '3px 8px',
                    border: '1px solid #e0e0e0',
                    borderRadius: 6,
                    fontSize: 11,
                    lineHeight: '14px',
                    fontFamily: 'Satoshi, Inter Variable, system-ui',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                  onFocus={(e) => e.currentTarget.style.borderColor = '#2C2F2E'}
                  onBlur={(e) => e.currentTarget.style.borderColor = '#e0e0e0'}
                />
              </div>

              {/* Language List */}
              <div style={{ position: 'relative' }}>
                <div
                  style={{
                    width: 'calc(100% + 8px)',
                    marginRight: -8,
                  }}
                >
                <div
                  className="codebox-language-dropdown-scroll-area"
                  ref={scrollRef}
                  style={{
                    width: 'calc(100% + 4px)',
                    marginRight: -4,
                    paddingRight: 4,
                    maxHeight: 138,
                    overflowY: 'auto',
                    padding: '2px 0 4px 0',
                  }}
                >
                  {filteredLanguages.map((lang, index) => (
                    <button
                      key={lang.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleLanguageChange(lang.id)
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      style={{
                        width: '100%',
                        minHeight: 20,
                        padding: '2px 8px',
                        background: lang.id === attrs.language ? 'rgba(44, 47, 46, 0.08)' : 'transparent',
                        border: 'none',
                        boxSizing: 'border-box',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        textAlign: 'left',
                        fontSize: 11,
                        lineHeight: '14px',
                        fontFamily: 'Satoshi, Inter Variable, system-ui',
                        color: '#2C2F2E',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                        borderRadius: index === 0 ? '6px 6px 0 0' : index === filteredLanguages.length - 1 ? '0 0 6px 6px' : 0,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = lang.id === attrs.language ? 'rgba(44, 47, 46, 0.08)' : '#f2f2f2'}
                      onMouseLeave={(e) => e.currentTarget.style.background = lang.id === attrs.language ? 'rgba(44, 47, 46, 0.08)' : 'transparent'}
                    >
                      <span>{lang.label}</span>
                      {lang.id === attrs.language ? (
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
                          <path d="M2 5.2L4.1 7.3L8 3.5" stroke="#2C2F2E" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <span style={{ width: 10, height: 10, flexShrink: 0 }} />
                      )}
                    </button>
                  ))}
                  {filteredLanguages.length === 0 && (
                    <div style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontSize: 11,
                      color: '#888',
                    }}>
                      No languages found
                    </div>
                  )}
                </div>
                </div>

                <div
                  ref={languageScrollbarOverlayRef}
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 1,
                    width: 3,
                    height: 0,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                    zIndex: 13,
                    display: 'none',
                  }}
                >
                  <div
                    ref={languageScrollbarThumbRef}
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

                {/* Scroll Fade Indicator */}
                <div
                  style={{
                    position: 'sticky',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: 18,
                    marginTop: -18,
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
        </div>{/* Close Main Widget Container */}

        {/* Disabled tooltip */}
        {disabledTooltip && typeof document !== 'undefined' &&
          createPortal(
            <div
              style={{
                position: 'fixed',
                left: disabledTooltip.x,
                top: disabledTooltip.y,
                transform: 'translate(-50%, 0)',
                background: '#2C2F2E',
                color: '#fff',
                fontSize: 11,
                fontFamily: 'Satoshi, Inter Variable, system-ui',
                fontWeight: 400,
                padding: '6px 10px',
                borderRadius: 6,
                boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                zIndex: 100000,
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
              }}
            >
              Enter code to copy
            </div>,
            document.body
          )
        }

        {/* Edit Mode Modal - Background Colors like CopyBox */}
        {isEditing && typeof document !== 'undefined' && createPortal(
          <div
            tabIndex={-1}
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
                handleCloseEdit()
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                const target = e.target as HTMLElement
                if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
                handleCloseEdit()
              }
            }}
          >
            <div
              style={{ position: 'relative', width: '100%', maxWidth: 500 }}
              onMouseEnter={() => setIsModalHovering(true)}
              onMouseLeave={() => setIsModalHovering(false)}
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
                aria-label="Close editor"
                onClick={handleCloseEdit}
                style={{
                  position: 'absolute',
                  top: -32,
                  right: 0,
                  width: 26,
                  height: 26,
                  border: '1px solid #e0e0e0',
                  background: 'rgba(255, 255, 255, 0.8)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  borderRadius: 6,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'border-color 0.15s ease, border-radius 0.6s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.15s ease',
                  padding: 0,
                  zIndex: 1001,
                  opacity: isModalHovering ? 1 : 0,
                  pointerEvents: isModalHovering ? 'auto' : 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#b7b7b7'
                  e.currentTarget.style.borderRadius = '2px'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#e0e0e0'
                  e.currentTarget.style.borderRadius = '6px'
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18 6L6 18M6 6l12 12" stroke="#2C2F2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>

              <div
                ref={innerBoxRef}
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
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '16px' }}>
                  {/* Preview - with drag-and-drop image upload */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 500, color: '#666', fontFamily: 'Satoshi, Inter Variable, system-ui' }}>
                      Preview
                    </label>
                    <PreviewDropzone
                      draftBgImage={draftBgImage}
                      draftBgColor={draftBgColor}
                      draftBgPresetId={draftBgPresetId}
                      draftBgPosition={draftBgPosition}
                      draftBgZoom={draftBgZoom}
                      onImageDrop={handleDropzoneImageDrop}
                      onPositionChange={setDraftBgPosition}
                      onZoomChange={setDraftBgZoom}
                      onImageDelete={handleDropzoneImageDelete}
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                    />
                  </div>

                  {/* Colors - horizontal layout like CopyBox */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui', minWidth: 45 }}>Color</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {BG_COLORS.map((color) => {
                        const isSelected = draftBgColor === color && !draftBgPresetId && !draftBgImage
                        return (
                          <button
                            key={color}
                            title={color}
                            onClick={() => {
                              setDraftBgColor(color)
                              setDraftBgPresetId('')
                              setDraftBgImage(null)
                            }}
                            style={{
                              width: 24,
                              height: 24,
                              background: color,
                              border: isSelected ? '2px solid #2C2F2E' : '1px solid #e0e0e0',
                              borderRadius: isSelected ? '2px' : '50%',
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

                  {/* Presets - horizontal layout like CopyBox */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: '#888', fontFamily: 'Satoshi, Inter Variable, system-ui', minWidth: 45 }}>Presets</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {BG_PRESETS.map((preset) => {
                        const isSelected = draftBgPresetId === preset.id && !draftBgImage
                        const isAnimated = !!preset.animation
                        return (
                          <button
                            key={preset.id}
                            title={preset.label}
                            onClick={() => {
                              setDraftBgColor(preset.css)
                              setDraftBgPresetId(preset.id)
                              setDraftBgImage(null)
                            }}
                            style={{
                              width: 24,
                              height: 24,
                              background: preset.id === 'lava' ? 'radial-gradient(circle at 30% 30%, rgba(180, 140, 220, 0.7) 0%, transparent 50%), radial-gradient(circle at 70% 70%, rgba(140, 190, 240, 0.7) 0%, transparent 50%), #f5f6fa' : preset.id === 'breathe' ? 'radial-gradient(circle at 50% 50%, rgba(160, 200, 240, 0.6) 0%, transparent 50%), radial-gradient(circle at 30% 70%, rgba(200, 170, 230, 0.5) 0%, transparent 40%), #f0f4f8' : preset.css,
                              backgroundSize: preset.id === 'shimmer' ? '200% 100%' : preset.id === 'drift' ? '400% 400%' : preset.id === 'breathe' ? '100% 100%' : undefined,
                              animation: preset.id === 'breathe' ? 'breathePulsePreview 3s ease-in-out infinite' : preset.id === 'drift' ? 'driftMovePreview 2s ease-in-out infinite' : preset.id === 'shimmer' ? 'shimmerMove 5s ease-in-out infinite' : preset.id === 'lava' ? undefined : preset.animation,
                              border: isSelected ? '2px solid #2C2F2E' : '1px solid #e0e0e0',
                              borderRadius: isSelected ? '2px' : '50%',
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

                  {/* Apply Button */}
                  <button
                    onClick={handleCloseEdit}
                    style={{
                      padding: '10px 16px',
                      fontSize: 13,
                      fontWeight: 500,
                      fontFamily: 'Satoshi, Inter Variable, system-ui',
                      color: '#fff',
                      background: '#2C2F2E',
                      border: 'none',
                      borderRadius: 8,
                      cursor: 'pointer',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#1a1c1b')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '#2C2F2E')}
                  >
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </NodeViewWrapper>
  )
}

// === TIPTAP NODE EXTENSION ===
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    codeBox: {
      insertCodeBox: (attrs?: { code?: string }) => ReturnType
    }
  }
}

// Wrapper component to pass props from NodeViewProps
function CodeBoxNodeView(props: NodeViewProps) {
  const attrs = props.node.attrs as {
    language: string
    code: string
    bgColor: string
    bgPresetId: string
    bgImage: string | null
    bgPositionX: number
    bgPositionY: number
    bgZoom: number
    commentId?: string | null
  }
  return (
    <CodeBoxComponent
      deleteNode={props.deleteNode}
      attrs={attrs}
      updateAttributes={props.updateAttributes}
      editor={props.editor}
      getPos={props.getPos}
      node={props.node}
      selected={props.selected}
    />
  )
}

export const CodeBoxNode = TiptapNode.create({
  name: 'codeBox',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      language: {
        default: DEFAULT_CONFIG.language,
      },
      code: {
        default: DEFAULT_CONFIG.code,
      },
      bgColor: {
        default: DEFAULT_CONFIG.bgColor,
      },
      bgPresetId: {
        default: DEFAULT_CONFIG.bgPresetId,
      },
      bgImage: {
        default: DEFAULT_CONFIG.bgImage,
      },
      bgPositionX: {
        default: DEFAULT_CONFIG.bgPositionX,
      },
      bgPositionY: {
        default: DEFAULT_CONFIG.bgPositionY,
      },
      bgZoom: {
        default: DEFAULT_CONFIG.bgZoom,
      },
      commentId: {
        default: null,
        renderHTML: (attributes) => (attributes.commentId ? { 'data-comment-anchor-id': attributes.commentId } : {}),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-codebox]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-codebox': 'true' })]
  },

  addCommands() {
    return {
      insertCodeBox:
        (attrs?: { code?: string }) =>
        ({ chain }) => {
          return chain()
            .insertContent({ type: this.name, attrs: { code: attrs?.code ?? '' } })
            .run()
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(CodeBoxNodeView)
  },
})
