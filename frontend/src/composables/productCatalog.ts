export interface CatalogCategory {
  id: number
  nameEn?: string
  name?: string
  slug: string
  parentId?: number | null
  navGroupId?: number | null
  children?: CatalogCategory[] | null
}

export interface CatalogGroup {
  id: number
  label: string
  slug: string
  note: string
  categories: CatalogCategory[]
}

export function buildCatalogGroups(navigation: any[], categories: CatalogCategory[]): CatalogGroup[] {
  const roots = (categories || []).filter((category) => category.parentId == null)
  const groups = (navigation || [])
    .filter((item) => item.itemType === 'GROUP')
    .map((item) => ({
      id: Number(item.id),
      label: String(item.label || ''),
      slug: String(item.groupSlug || ''),
      note: String(item.panelNote || ''),
      categories: roots.filter((category) => Number(category.navGroupId) === Number(item.id)),
    }))
  if (groups.length) return groups
  if (!roots.length) return []
  return [{ id: 0, label: 'Product Classification', slug: 'products', note: '', categories: roots }]
}

export function categoryName(category: CatalogCategory): string {
  return category.nameEn || category.name || category.slug
}

export function categoryIds(categories: CatalogCategory[]): number[] {
  const result: number[] = []
  const walk = (list: CatalogCategory[]) => {
    for (const item of list) {
      result.push(Number(item.id))
      if (item.children?.length) walk(item.children)
    }
  }
  walk(categories || [])
  return result
}

export function findCategory(categories: CatalogCategory[], slug: string): CatalogCategory | null {
  for (const item of categories || []) {
    if (item.slug === slug) return item
    const child = findCategory(item.children || [], slug)
    if (child) return child
  }
  return null
}
