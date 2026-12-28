export interface ProductDetailData {
  product: any
  category: any
  categoryParams: any[]
  allProducts: any[]
  relatedNews: any[]
  settings?: Record<string, string>
}

export interface ProductPreviewDraft {
  product: Record<string, any>
}

export const PRODUCT_PREVIEW_STORAGE_PREFIX = 'yq_product_preview_v1:'

export function createProductPreviewToken(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}

export function saveProductPreviewDraft(draft: ProductPreviewDraft): string {
  const token = createProductPreviewToken()
  sessionStorage.setItem(PRODUCT_PREVIEW_STORAGE_PREFIX + token, JSON.stringify(draft))
  return token
}

export function readProductPreviewDraft(token: string): ProductPreviewDraft | null {
  if (!token || typeof sessionStorage === 'undefined') return null
  const raw = sessionStorage.getItem(PRODUCT_PREVIEW_STORAGE_PREFIX + token)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.product || typeof parsed.product !== 'object') return null
    return parsed as ProductPreviewDraft
  } catch {
    return null
  }
}

export function clearProductPreviewDraft(token?: string): void {
  if (typeof sessionStorage === 'undefined') return
  if (token) {
    sessionStorage.removeItem(PRODUCT_PREVIEW_STORAGE_PREFIX + token)
    return
  }
  const keys: string[] = []
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i)
    if (key && key.startsWith(PRODUCT_PREVIEW_STORAGE_PREFIX)) keys.push(key)
  }
  keys.forEach((key) => sessionStorage.removeItem(key))
}
