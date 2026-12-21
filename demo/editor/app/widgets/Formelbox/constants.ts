export const FORMELBOX_COLORS = {
  background: 'linear-gradient(135deg, #fafafa 0%, #f4f6f8 100%)',
  border: '#e0e0e0',
  borderHover: '#5c5e60',
  borderSelected: '#2C2F2E', // Selection border color
  text: '#2C2F2E',
  subtleText: '#666',
  previewBg: '#ffffff',
  previewBorder: 'rgba(0,0,0,0.08)',
  error: '#ef4444',
  errorBg: 'rgba(239, 68, 68, 0.12)',
}

export const FORMELBOX_DIMENSIONS = {
  borderRadius: 8,
  hoverRadius: 2,
  padding: 14,
  previewPadding: 10,
  minPreviewHeight: 46,
}

// Background color palette (soft pastels matching design system)
export const FORMELBOX_PASTEL_COLORS = [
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

// Tooltip labels for pastel colors
export const FORMELBOX_COLOR_LABELS: Record<string, string> = {
  '#ffffff': 'White',
  '#FFF0F0': 'Rose',
  '#FFF4E6': 'Peach',
  '#FFFAE6': 'Yellow',
  '#F0F9EE': 'Mint',
  '#EEF9F9': 'Cyan',
  '#F0F0FF': 'Lavender',
  '#F9F0FF': 'Purple',
  '#FFF0F9': 'Pink',
}

// Preset background themes
export const FORMELBOX_BG_PRESETS: { id: string; css: string; animation?: string; label: string }[] = [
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
