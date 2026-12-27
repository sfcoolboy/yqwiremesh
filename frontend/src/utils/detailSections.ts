export interface ProcessStep {
  imageUrl: string
  title: string
  description?: string
}

export interface PackingItem {
  imageUrl: string
  title: string
  description?: string
}

export interface InstallationFaq {
  question: string
  answer: string
}

export const PROCESS_MAX = 6
export const PACKING_MAX = 6
export const INSTALLATION_MAX = 10

function parseArray<T>(raw: string | null | undefined): T[] {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

export function parseProcessSteps(raw: string | null | undefined): ProcessStep[] {
  return parseArray<ProcessStep>(raw)
    .filter((item) => item && typeof item.imageUrl === 'string' && item.imageUrl.trim())
    .map((item) => ({
      imageUrl: item.imageUrl.trim(),
      title: typeof item.title === 'string' ? item.title.trim() : '',
      description: typeof item.description === 'string' ? item.description.trim() : '',
    }))
    .slice(0, PROCESS_MAX)
}

export function parsePackingItems(raw: string | null | undefined): PackingItem[] {
  return parseArray<PackingItem>(raw)
    .filter((item) => item && typeof item.imageUrl === 'string' && item.imageUrl.trim())
    .map((item) => ({
      imageUrl: item.imageUrl.trim(),
      title: typeof item.title === 'string' ? item.title.trim() : '',
      description: typeof item.description === 'string' ? item.description.trim() : '',
    }))
    .slice(0, PACKING_MAX)
}

export function parseInstallationFaqs(raw: string | null | undefined): InstallationFaq[] {
  return parseArray<InstallationFaq>(raw)
    .filter((item) => item && typeof item.question === 'string' && item.question.trim())
    .map((item) => ({
      question: item.question.trim(),
      answer: typeof item.answer === 'string' ? item.answer.trim() : '',
    }))
    .slice(0, INSTALLATION_MAX)
}
