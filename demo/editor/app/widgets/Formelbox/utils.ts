import katex from 'katex'

export const renderFormulaToHtml = (formula: string) => {
  const input = formula?.trim() || ''
  if (!input) {
    return { html: '', error: null }
  }
  try {
    const html = katex.renderToString(input, {
      throwOnError: false,
      displayMode: false,
      strict: 'ignore',
    })
    return { html, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid formula'
    return { html: '', error: message }
  }
}
