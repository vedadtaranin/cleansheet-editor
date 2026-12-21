import React from 'react'

export type FormelboxProps = {
  value?: string
  onChange?: (value: string) => void
  showControls?: boolean
  initialEditing?: boolean
  widgetRef?: React.RefObject<HTMLDivElement | null>
  isHovering?: boolean
  setIsHovering?: (value: boolean) => void
  isButtonHovered?: boolean
  setIsButtonHovered?: (value: boolean) => void
  onDelete?: () => void
  onCopyWidget?: () => void
  onDuplicateWidget?: () => void
  onCutWidget?: () => void
  onCommentWidget?: () => void
  onEditingClose?: (closePoint?: { x: number; y: number } | null) => void
  commentId?: string | null
  onDragStart?: (e: React.DragEvent) => void
  onDragMouseDown?: () => void
  editLabel?: string
  deleteLabel?: string
  copyLabel?: string
  dragLabel?: string
  selected?: boolean // Whether the widget is part of a text selection
  portalTarget?: HTMLElement | null // Element to portal dropdown into (for sticky scroll)
  // Design options
  bgColor?: string
  bgPresetId?: string
  bgImage?: string | null
  bgZoom?: number
  bgPosition?: { x: number; y: number }
  onBgColorChange?: (color: string) => void
  onBgPresetChange?: (presetId: string, css: string) => void
  onBgImageChange?: (imageDataUrl: string | null) => void
  onBgZoomChange?: (zoom: number) => void
  onBgPositionChange?: (position: { x: number; y: number }) => void
}
