export interface DescriptionLine {
  kind: 'text' | 'gap'
  text: string
}

export function parseDescription(raw: string | null | undefined): DescriptionLine[] {
  const value = typeof raw === 'string' ? raw.replace(/\r\n?/g, '\n') : ''
  if (!value.trim()) return []
  const lines = value.split('\n').map((line) => line.trim())
  const result: DescriptionLine[] = []
  for (const line of lines) {
    if (!line) {
      if (result.length && result[result.length - 1].kind === 'text') {
        result.push({ kind: 'gap', text: '' })
      }
      continue
    }
    result.push({ kind: 'text', text: line })
  }
  while (result.length && result[result.length - 1].kind === 'gap') result.pop()
  return result
}

export function descriptionPlainText(raw: string | null | undefined): string {
  return parseDescription(raw)
    .filter((line) => line.kind === 'text')
    .map((line) => line.text)
    .join(' ')
}

export function descriptionParagraphCount(raw: string | null | undefined): number {
  return parseDescription(raw).filter((line) => line.kind === 'text').length
}
