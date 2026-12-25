import DOMPurify from 'dompurify'

const purifier = DOMPurify as unknown as { sanitize?: (html: string) => string }

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGB_COLOR = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i
const PX_VALUE = /^(\d{1,4})px$/
const PERCENT_VALUE = /^\d{1,3}(?:\.\d+)?%$/
const ALIGN_VALUE = /^(left|right|center|justify)$/

function clampPx(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

function cleanStyleValue(prop: string, raw: string): string {
  const value = raw.trim()
  if (!value || /[<>"'\\]/.test(value)) return ''
  if (prop === 'color' || prop === 'background-color') {
    return HEX_COLOR.test(value) || RGB_COLOR.test(value) ? value : ''
  }
  if (prop === 'font-size') {
    const match = value.match(PX_VALUE)
    if (!match) return ''
    return `${clampPx(Number(match[1]), 10, 72)}px`
  }
  if (prop === 'text-align') {
    return ALIGN_VALUE.test(value) ? value : ''
  }
  if (prop === 'width' || prop === 'height') {
    const px = value.match(PX_VALUE)
    if (px) return `${clampPx(Number(px[1]), 8, 4000)}px`
    return PERCENT_VALUE.test(value) ? value : ''
  }
  return ''
}

const ALLOWED_STYLE_PROPS = new Set([
  'color',
  'background-color',
  'font-size',
  'text-align',
  'width',
  'height'
])

export function filterInlineStyles(html: string): string {
  return html.replace(/\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi, (_match, _quoted, doubleQuoted, singleQuoted) => {
    const raw = (doubleQuoted ?? singleQuoted ?? '') as string
    const kept: string[] = []
    for (const declaration of raw.split(';')) {
      const index = declaration.indexOf(':')
      if (index <= 0) continue
      const prop = declaration.slice(0, index).trim().toLowerCase()
      if (!ALLOWED_STYLE_PROPS.has(prop)) continue
      const value = cleanStyleValue(prop, declaration.slice(index + 1))
      if (value) kept.push(`${prop}: ${value}`)
    }
    return kept.length ? ` style="${kept.join('; ')}"` : ''
  })
}

/**
 * DOMPurify works in the browser but is only a factory in Node. During SSR we
 * keep admin-authored HTML and apply a conservative fallback to avoid crashing
 * the prerender; the browser hydrates with the full DOMPurify sanitizer.
 * Both paths run the same inline-style whitelist so prerendered HTML matches
 * the hydrated output.
 */
export function sanitizeHtml(html: string | null | undefined): string {
  const value = html || ''
  if (!value) return ''
  if (typeof purifier.sanitize === 'function') {
    return filterInlineStyles(purifier.sanitize(value))
  }
  const fallback = value
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed)[\s\S]*?<\/\1>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
  return filterInlineStyles(fallback)
}

