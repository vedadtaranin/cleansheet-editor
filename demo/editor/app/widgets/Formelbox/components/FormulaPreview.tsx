import React, { useMemo } from 'react'
import { FORMELBOX_COLORS, FORMELBOX_DIMENSIONS } from '../constants'
import { renderFormulaToHtml } from '../utils'

interface FormulaPreviewProps {
  formula: string
  minimal?: boolean
}

export default function FormulaPreview({ formula, minimal = false }: FormulaPreviewProps) {
  const { html, error } = useMemo(() => renderFormulaToHtml(formula), [formula])

  if (minimal) {
    // Minimal mode - just the rendered formula, no wrapper box
    if (error) {
      return (
        <div
          style={{
            color: FORMELBOX_COLORS.error,
            fontSize: 11,
          }}
        >
          {error}
        </div>
      )
    }
    if (html) {
      return (
        <div
          style={{
            padding: '4px 0',
            display: 'inline-block',
            width: 'max-content',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )
    }
    // Empty state - no placeholder, but reserve space for KaTeX line height
    return <div style={{ height: 40 }} />
  }

  return (
    <div
      style={{
        width: '100%',
        minHeight: FORMELBOX_DIMENSIONS.minPreviewHeight,
        padding: FORMELBOX_DIMENSIONS.previewPadding,
        background: FORMELBOX_COLORS.previewBg,
        border: `1px solid ${FORMELBOX_COLORS.previewBorder}`,
        borderRadius: 8,
        color: FORMELBOX_COLORS.text,
        fontSize: 13,
        lineHeight: 1.4,
      }}
    >
      {error ? (
        <div
          style={{
            color: FORMELBOX_COLORS.error,
            background: FORMELBOX_COLORS.errorBg,
            padding: '6px 8px',
            borderRadius: 6,
            fontSize: 11,
          }}
        >
          {error}
        </div>
      ) : html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div style={{ color: FORMELBOX_COLORS.subtleText, fontSize: 11 }}>
          Vorschau erscheint hier…
        </div>
      )}
    </div>
  )
}
