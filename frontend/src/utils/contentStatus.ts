export type ContentState = 'PUBLISHED' | 'OFFLINE' | 'DRAFT'

export interface ContentStatusLike {
  status?: string | null
  publishedAt?: string | null
}

export function contentState(item: ContentStatusLike | null | undefined): ContentState {
  if (!item) return 'DRAFT'
  if (item.status === 'PUBLISHED') return 'PUBLISHED'
  return item.publishedAt ? 'OFFLINE' : 'DRAFT'
}

export function contentStateLabel(item: ContentStatusLike | null | undefined): string {
  const state = contentState(item)
  if (state === 'PUBLISHED') return '已发布'
  if (state === 'OFFLINE') return '已下线'
  return '草稿'
}

export function contentStateTone(item: ContentStatusLike | null | undefined): 'ok' | 'info' | 'neutral' {
  const state = contentState(item)
  if (state === 'PUBLISHED') return 'ok'
  if (state === 'OFFLINE') return 'info'
  return 'neutral'
}

export function isOfflineTransition(
  item: ContentStatusLike | null | undefined,
  nextStatus: string,
): boolean {
  return !!item && item.status === 'PUBLISHED' && nextStatus !== 'PUBLISHED'
}
