/**
 * FileManager Widget Types
 */

export type FileItem = {
  id: string
  name: string
  type: 'file'
  mimeType: string
  size: number // in bytes
  url?: string // Local object URL
  thumbnailUrl?: string
  parentId: string | null // null = root
  position?: { x: number; y: number } // Free position in parent
  order?: number // Manual sort order (lower = first)
  tags?: TagType[] // Assigned tags
  color?: FolderColor // Item color (same as folders)
  createdAt: string
  updatedAt: string
}

// Verfügbare Ordner-Colors (matching NUMBER_COLORS from Countdown)
export type FolderColor = 'black' | 'blue' | 'green' | 'yellow' | 'peach' | 'purple' | 'pink' | 'red'

// Verfügbare Tags für Files/Ordner
export type TagType = 'ausstehend' | 'in-bearbeitung' | 'fertig'

export type Tag = {
  type: TagType
  addedAt: string
}

export type FolderItem = {
  id: string
  name: string
  type: 'folder'
  color?: FolderColor // Ordner-Color (default: yellow)
  parentId: string | null // null = root
  position?: { x: number; y: number } // Free position in parent
  order?: number // Manual sort order (lower = first)
  tags?: TagType[] // Assigned tags
  createdAt: string
  updatedAt: string
}

export type FileSystemItem = FileItem | FolderItem

export type FileManagerConfig = {
  title: string
  maxStorageBytes: number // default 50GB = 53687091200
  gridSize: 'small' | 'medium' | 'large'
  allowedMimeTypes?: string[] // undefined = all types allowed
}

export type UploadProgress = {
  fileId: string
  fileName: string
  progress: number // 0-100
  status: 'uploading' | 'completed' | 'error'
  error?: string
}

export type DragState = {
  isDragging: boolean
  draggedItems: string[] // IDs of items being dragged
  dropTargetId: string | null // folder ID or null for root
}

export type SelectionState = {
  selectedIds: Set<string>
  lastSelectedId: string | null
}

export type ContextMenuState = {
  show: boolean
  x: number
  y: number
  targetId: string | null // null = clicked on empty space
  targetType: 'file' | 'folder' | 'empty' | null
  initialScrollTop?: number // scroll position when menu was opened
}

// Lasso selection state
export type LassoState = {
  isActive: boolean
  startX: number
  startY: number
  currentX: number
  currentY: number
}

// Item drag state for repositioning
export type ItemDragState = {
  isDragging: boolean
  draggedIds: string[]
  startX: number
  startY: number
  startScrollTop?: number // scroll position when drag started
  offsetX: number
  offsetY: number
}
