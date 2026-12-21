import DOMPurify from 'dompurify'

const purifier = DOMPurify as unknown as { sanitize?: (html: string) => string }

/**
 * DOMPurify works in the browser but is only a factory in Node. During SSR we
 * keep admin-authored HTML and apply a conservative fallback to avoid crashing
 * the prerender; the browser hydrates with the full DOMPurify sanitizer.
 */
export function sanitizeHtml(html: string | null | undefined): string {
  const value = html || ''
  if (!value) return ''
  if (typeof purifier.sanitize === 'function') {
    return purifier.sanitize(value)
  }
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed)[\s\S]*?<\/\1>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
}
