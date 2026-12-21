/**
 * FileManager Widget Constants
 */

// Colors following design system
export const COLORS = {
  // Primary
  primaryText: '#2C2F2E',
  secondaryText: '#888',
  mutedText: '#888',
  disabledText: '#b7b7b7',

  // Borders
  borderDefault: '#e0e0e0',
  borderHover: '#b7b7b7',
  borderActive: '#2C2F2E',
  widgetBorder: '#b7b7b7',
  widgetBorderHover: '#5c5e60',

  // Backgrounds
  white: '#fff',
  surface: '#fafafa',
  surfaceHover: '#f5f5f5',

  // File System
  folderIcon: '#FFD93D',
  folderIconHover: '#FFC800',
  fileIcon: '#6C9BCF',
  fileIconHover: '#5A8AC2',

  // States
  selected: 'rgba(44, 47, 46, 0.12)',
  selectedBorder: '#2C2F2E',
  hover: 'rgba(44, 47, 46, 0.06)',

  // Drop zone (uses design system colors)
  dropZoneActive: 'rgba(44, 47, 46, 0.08)',
  dropZoneBorder: '#2C2F2E',

  // Storage bar
  storageBarBg: '#f0f0f0',
  storageBarFill: 'linear-gradient(90deg, #85F274 0%, #6CF4FC 100%)',
  storageBarWarning: '#FFD93D',
  storageBarDanger: '#ef4444',

  // Buttons
  buttonPrimary: '#2C2F2E',
  buttonPrimaryHover: '#1a1c1b',

  // Success/Error
  success: '#28A745',
  error: '#ef4444',
  errorBg: 'rgba(239, 68, 68, 0.12)',
}

// Typography
export const TYPOGRAPHY = {
  fontFamily: 'Satoshi, Inter Variable, system-ui',
  fontSize: {
    xs: 10,
    sm: 11,
    base: 12,
    md: 13,
    lg: 14,
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
  },
}

// Spacing
export const SPACING = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
}

// Grid sizes for icons
export const GRID_SIZES = {
  small: {
    iconSize: 25,
    fontSize: 9,
    cellWidth: 64,
    cellHeight: 56,
  },
  medium: {
    iconSize: 34,
    fontSize: 10,
    cellWidth: 80,
    cellHeight: 76,
  },
  large: {
    iconSize: 45,
    fontSize: 11,
    cellWidth: 100,
    cellHeight: 96,
  },
}

// Default config
export const DEFAULT_CONFIG = {
  title: 'Your files',
  maxStorageBytes: 5368709120, // 5 GB
  gridSize: 'medium' as const,
  allowedMimeTypes: undefined, // all types
}

// File type icons mapping
export const FILE_TYPE_ICONS: Record<string, string> = {
  // Images
  'image/jpeg': '🖼️',
  'image/png': '🖼️',
  'image/gif': '🖼️',
  'image/webp': '🖼️',
  'image/svg+xml': '🖼️',

  // Documents
  'application/pdf': '📄',
  'application/msword': '📝',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '📝',
  'application/vnd.ms-excel': '📊',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '📊',
  'application/vnd.ms-powerpoint': '📽️',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '📽️',

  // Archives
  'application/zip': '📦',
  'application/x-rar-compressed': '📦',
  'application/x-7z-compressed': '📦',

  // Code
  'text/html': '💻',
  'text/css': '💻',
  'text/javascript': '💻',
  'application/json': '💻',

  // Text
  'text/plain': '📃',

  // Video
  'video/mp4': '🎬',
  'video/webm': '🎬',
  'video/quicktime': '🎬',

  // Audio
  'audio/mpeg': '🎵',
  'audio/wav': '🎵',
  'audio/ogg': '🎵',

  // Default
  'default': '📎',
}

// Ordner-Colors (matching NUMBER_COLORS from Countdown)
export const FOLDER_COLORS = {
  black: '#2C2F2E',
  blue: '#6f84fc',
  green: '#85F274',
  yellow: '#f9f100',
  peach: '#f78585',
  purple: '#cb91f7',
  pink: '#f779dc',
  red: '#f94d4d',
}

// Tag-Definitionen mit Colors und Icons
export const TAGS = {
  'ausstehend': {
    label: 'Pending',
    color: '#f94d4d',
    bgColor: 'rgba(249, 77, 77, 0.15)',
    icon: '🔴',
  },
  'in-bearbeitung': {
    label: 'In progress',
    color: '#FF9500',
    bgColor: 'rgba(255, 149, 0, 0.15)',
    icon: '🟠',
  },
  'fertig': {
    label: 'Done',
    color: '#28A745',
    bgColor: 'rgba(40, 167, 69, 0.15)',
    icon: '🟢',
  },
} as const

export type TagKey = keyof typeof TAGS

// Z-index layers
export const Z_INDEX = {
  desktop: 1,
  item: 2,
  itemDragging: 10,
  contextMenu: 100,
  dragPreview: 150,
  modal: 1000,
  toast: 10000,
}

// Animation timings
export const ANIMATION = {
  fast: '100ms',
  normal: '150ms',
  slow: '300ms',
  easing: 'cubic-bezier(0.4, 0.2, 0.2, 1)',
}

// Format bytes to human readable
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

// Get file icon based on mime type
export function getFileIcon(mimeType: string): string {
  return FILE_TYPE_ICONS[mimeType] || FILE_TYPE_ICONS['default']
}

// Check if file is an image
export function isImageFile(mimeType: string): boolean {
  return mimeType.startsWith('image/')
}

// Check if file is a video
export function isVideoFile(mimeType: string): boolean {
  return mimeType.startsWith('video/')
}

// Check if file is audio
export function isAudioFile(mimeType: string): boolean {
  return mimeType.startsWith('audio/')
}

// Check if file is text/code that can be displayed
export function isTextFile(mimeType: string): boolean {
  const textTypes = [
    'text/plain',
    'text/html',
    'text/css',
    'text/javascript',
    'application/json',
    'application/javascript',
    'application/xml',
    'text/xml',
    'text/markdown',
    'text/csv',
  ]
  return textTypes.includes(mimeType) || mimeType.startsWith('text/')
}
