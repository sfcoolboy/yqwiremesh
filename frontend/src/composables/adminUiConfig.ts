import { computed, reactive, ref } from 'vue'
import { api } from '../api'
import { ADMIN_MENUS } from '../utils/auth'

export interface AdminBrand {
  railLogo: string
  brandName: string
  brandSub: string
  loginLogo: string
  favicon: string
}

export interface AdminMenuGroup {
  id: string
  label: string
  order: number
}

export interface AdminMenuItemConfig {
  label: string
  group: string
  order: number
}

export interface AdminMenuConfig {
  groups: AdminMenuGroup[]
  items: Record<string, AdminMenuItemConfig>
}

export const DEFAULT_ADMIN_BRAND: AdminBrand = {
  railLogo: '',
  brandName: '源钧泉',
  brandSub: '管理后台 v1.0',
  loginLogo: '',
  favicon: '/favicon.svg',
}

export const DEFAULT_GROUP_ORDER = ['overview', 'operations', 'pages', 'resources', 'system'] as const

export const DEFAULT_GROUP_LABELS: Record<string, string> = {
  overview: '概览',
  operations: '运营',
  pages: '页面',
  resources: '资源',
  system: '系统',
}

const DEFAULT_ITEM_GROUP: Record<string, string> = {
  '/admin/dashboard': 'overview',
  '/admin/inquiries': 'operations',
  '/admin/categories': 'operations',
  '/admin/products': 'operations',
  '/admin/news': 'operations',
  '/admin/content/home': 'pages',
  '/admin/page-config/about': 'pages',
  '/admin/page-config/contact': 'pages',
  '/admin/page-config/news': 'pages',
  '/admin/page-config/company': 'pages',
  '/admin/faq': 'pages',
  '/admin/navigation': 'pages',
  '/admin/image-manager': 'resources',
  '/admin/docs': 'resources',
  '/admin/system': 'system',
  '/admin/users': 'system',
  '/admin/roles': 'system',
  '/admin/email-settings': 'system',
  '/admin/audit-logs': 'system',
}

export function defaultMenuConfig(): AdminMenuConfig {
  const groups: AdminMenuGroup[] = DEFAULT_GROUP_ORDER.map((id, index) => ({
    id,
    label: DEFAULT_GROUP_LABELS[id],
    order: index + 1,
  }))
  const items: Record<string, AdminMenuItemConfig> = {}
  let currentGroup = ''
  let groupOrder = 0
  for (const menu of ADMIN_MENUS) {
    const group = DEFAULT_ITEM_GROUP[menu.path] || 'system'
    if (group !== currentGroup) {
      currentGroup = group
      groupOrder = 0
    }
    groupOrder += 1
    items[menu.path] = { label: menu.label, group, order: groupOrder }
  }
  return { groups, items }
}

export function normalizeMenuConfig(saved: unknown): AdminMenuConfig {
  const defaults = defaultMenuConfig()
  if (!saved || typeof saved !== 'object') return defaults
  const record = saved as Record<string, unknown>
  const rawGroups = Array.isArray(record.groups) ? record.groups : []
  const groups: AdminMenuGroup[] = []
  const seen = new Set<string>()
  for (const entry of rawGroups) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Record<string, unknown>
    const id = String(item.id || '').trim()
    const label = String(item.label || '').trim()
    if (!/^[a-z0-9_-]{1,32}$/.test(id) || seen.has(id) || !label || label.length > 20) continue
    seen.add(id)
    const order = Number(item.order)
    groups.push({ id, label, order: Number.isFinite(order) && order >= 0 ? Math.min(9999, Math.floor(order)) : groups.length + 1 })
  }
  if (!groups.length) return defaults
  if (!groups.some((g) => g.id === 'system')) groups.push({ id: 'system', label: '系统', order: groups.length + 1 })
  const rawItems = record.items && typeof record.items === 'object' ? record.items as Record<string, unknown> : {}
  const items: Record<string, AdminMenuItemConfig> = {}
  const knownPaths = new Set(ADMIN_MENUS.map((m) => m.path))
  for (const menu of ADMIN_MENUS) {
    const def = defaults.items[menu.path]
    const savedItem = rawItems[menu.path]
    if (!knownPaths.has(menu.path)) continue
    if (savedItem && typeof savedItem === 'object') {
      const obj = savedItem as Record<string, unknown>
      const label = String(obj.label || '').trim()
      const rawGroup = String(obj.group || '').trim()
      const group = seen.has(rawGroup) ? rawGroup : def.group
      const order = Number(obj.order)
      items[menu.path] = {
        label: label && label.length <= 20 ? label : def.label,
        group,
        order: Number.isFinite(order) && order >= 0 ? Math.min(9999, Math.floor(order)) : def.order,
      }
    } else {
      items[menu.path] = { ...def }
    }
  }
  return { groups, items }
}

export const adminBrand = reactive<AdminBrand>({ ...DEFAULT_ADMIN_BRAND })
export const adminMenuConfig = ref<AdminMenuConfig>(defaultMenuConfig())
export const adminUiLoaded = ref(false)

export function applyFavicon(href: string): void {
  if (typeof document === 'undefined') return
  const url = (href || '').trim() || DEFAULT_ADMIN_BRAND.favicon
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  if (link.getAttribute('href') !== url) link.setAttribute('href', url)
}

export function applyBrand(brand: Partial<AdminBrand> | null | undefined): void {
  const next = { ...DEFAULT_ADMIN_BRAND, ...(brand || {}) }
  adminBrand.railLogo = next.railLogo || ''
  adminBrand.brandName = next.brandName || DEFAULT_ADMIN_BRAND.brandName
  adminBrand.brandSub = next.brandSub || DEFAULT_ADMIN_BRAND.brandSub
  adminBrand.loginLogo = next.loginLogo || ''
  adminBrand.favicon = next.favicon || DEFAULT_ADMIN_BRAND.favicon
  applyFavicon(adminBrand.favicon)
}

export async function loadAdminBranding(): Promise<AdminBrand> {
  try {
    const data = await api.adminUi.branding()
    applyBrand(data as Partial<AdminBrand>)
  } catch {
    applyBrand(DEFAULT_ADMIN_BRAND)
  }
  return { ...adminBrand }
}

export async function loadAdminMenuConfig(): Promise<AdminMenuConfig> {
  try {
    const data = await api.adminUi.menuConfig()
    adminMenuConfig.value = normalizeMenuConfig(data)
  } catch {
    adminMenuConfig.value = defaultMenuConfig()
  }
  adminUiLoaded.value = true
  return adminMenuConfig.value
}

export async function loadAdminUiConfig(): Promise<void> {
  await Promise.all([loadAdminBranding(), loadAdminMenuConfig()])
}

export function sortedGroups(config: AdminMenuConfig): AdminMenuGroup[] {
  return [...config.groups].sort((a, b) => Number(a.order || 0) - Number(b.order || 0) || a.id.localeCompare(b.id))
}

export function loginLogoSrc(): string {
  return adminBrand.loginLogo || adminBrand.railLogo || ''
}

export const adminBrandComputed = computed(() => adminBrand)
