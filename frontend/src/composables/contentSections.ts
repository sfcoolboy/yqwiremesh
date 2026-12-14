import DOMPurify from 'dompurify'
import { marked } from 'marked'

export interface ContentStandard {
  code: string
  scope: string
  market: string
}

export interface ContentFaq {
  q: string
  a: string
}

export interface ContentProofPoint {
  label: string
  value: string
}

export interface ContentSections {
  definition: string
  selectionGuide: string
  standards: ContentStandard[]
  faqs: ContentFaq[]
  proofPoints: ContentProofPoint[]
  reviewedBy: string
  reviewedAt: string
}

function text(value: unknown, max = 20000): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

function parseStandard(item: unknown): ContentStandard | null {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null
  const row = item as Record<string, unknown>
  const code = text(row.code, 120)
  if (!code) return null
  return {
    code,
    scope: text(row.scope, 500),
    market: text(row.market, 120),
  }
}

function parseFaq(item: unknown): ContentFaq | null {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null
  const row = item as Record<string, unknown>
  const q = text(row.q ?? row.question, 500)
  const a = text(row.a ?? row.answer, 4000)
  if (!q || !a) return null
  return { q, a }
}

function parseProofPoint(item: unknown): ContentProofPoint | null {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null
  const row = item as Record<string, unknown>
  const label = text(row.label, 160)
  const value = text(row.value, 500)
  if (!label || !value) return null
  return { label, value }
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/**
 * 后台保存的是固定结构 JSON 字符串。解析失败或字段为空时返回 null，
 * 页面完全跳过 GEO 区块，存量产品/类目保持原有渲染。
 */
export function parseContentSections(raw: unknown): ContentSections | null {
  let value = raw
  if (typeof value === 'string') {
    if (!value.trim()) return null
    try {
      value = JSON.parse(value)
    } catch {
      return null
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null

  const row = value as Record<string, unknown>
  const sections: ContentSections = {
    definition: text(row.definition, 2000),
    selectionGuide: text(row.selectionGuide, 30000),
    standards: asArray(row.standards).map(parseStandard).filter((item): item is ContentStandard => item !== null),
    faqs: asArray(row.faqs).map(parseFaq).filter((item): item is ContentFaq => item !== null),
    proofPoints: asArray(row.proofPoints)
      .map(parseProofPoint)
      .filter((item): item is ContentProofPoint => item !== null),
    reviewedBy: text(row.reviewedBy, 120),
    reviewedAt: text(row.reviewedAt, 20),
  }

  const hasContent =
    sections.definition ||
    sections.selectionGuide ||
    sections.standards.length ||
    sections.faqs.length ||
    sections.proofPoints.length ||
    sections.reviewedBy ||
    sections.reviewedAt
  return hasContent ? sections : null
}

export function hasContentSections(sections: ContentSections | null): boolean {
  return !!sections
}

/**
 * SSR 预渲染跑在 Node，DOMPurify 没有 window 时不可用；此时用保守的
 * 标签/属性过滤兜底，保证预渲染 HTML 不含脚本或事件处理器。浏览器端
 * 使用 DOMPurify 做完整净化。
 */
export function renderMarkdown(markdown: string): string {
  if (!markdown.trim()) return ''
  const html = marked.parse(markdown, { async: false }) as string
  if (typeof window !== 'undefined' && typeof DOMPurify.sanitize === 'function') {
    return DOMPurify.sanitize(html)
  }
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(?:"|')?\s*javascript:[^"'\s>]*/gi, '$1="#"')
}
