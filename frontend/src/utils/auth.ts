export interface AuthUser {
  id?: number
  username?: string
  displayName?: string
  role?: string
  roleId?: number
  roleName?: string
  permissions?: string[]
  dataScopes?: Record<string, string>
  superAdmin?: boolean
}

const userKey = 'yqmetals_user'
const roleKey = 'yqmetals_role'

export function getCurrentUser(): AuthUser {
  if (typeof localStorage === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem(userKey) || '{}') as AuthUser
  } catch {
    return {}
  }
}

export function saveCurrentUser(user: AuthUser): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(userKey, JSON.stringify(user))
  localStorage.setItem(roleKey, user.role || '')
}

export function clearCurrentUser(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(userKey)
  localStorage.removeItem(roleKey)
}

export function getPermissions(): string[] {
  return getCurrentUser().permissions || []
}

export function hasPermission(code: string): boolean {
  const user = getCurrentUser()
  if (user.superAdmin) return true
  return (user.permissions || []).includes(code)
}

export function hasAnyPermission(codes: string[]): boolean {
  const user = getCurrentUser()
  if (user.superAdmin) return true
  const owned = user.permissions || []
  return codes.some((code) => owned.includes(code))
}

export function getDataScope(moduleCode: string): string {
  const user = getCurrentUser()
  if (user.superAdmin) return 'ALL'
  return (user.dataScopes || {})[moduleCode] || 'NONE'
}

/** 菜单顺序即跳转优先级：无指定权限时跳到第一个可访问页面。 */
export interface AdminSubMenu {
  path: string
  label: string
  permission: string
}

export interface AdminMenuItem {
  path: string
  label: string
  permission?: string
  permissions?: string[]
  icon: string
  children?: AdminSubMenu[]
}

export const ADMIN_MENUS: AdminMenuItem[] = [
  { path: '/admin/dashboard', label: '数据看板', permission: 'dashboard.view', icon: '/icons/01_dashboard.svg' },
  { path: '/admin/inquiries', label: '询单管理', permission: 'inquiry.view', icon: '/icons/02_inquiry.svg' },
  { path: '/admin/categories', label: '类目管理', permissions: ['category.view', 'faq.view'], icon: '/icons/03_category.svg' },
  { path: '/admin/products', label: '产品管理', permission: 'product.view', icon: '/icons/04_product.svg' },
  { path: '/admin/news', label: '新闻管理', permission: 'news.view', icon: '/icons/05_news.svg' },
  { path: '/admin/content/home', label: '首页配置', permission: 'settings.view', icon: '/icons/10_settings.svg' },
  { path: '/admin/page-config/about', label: 'About页配置', permission: 'settings.view', icon: '/icons/07_documents.svg' },
  { path: '/admin/page-config/contact', label: 'Contact页配置', permission: 'settings.view', icon: '/icons/02_inquiry.svg' },
  { path: '/admin/page-config/news', label: 'News页配置', permission: 'settings.view', icon: '/icons/07_documents.svg' },
  { path: '/admin/page-config/company', label: 'Company页配置', permission: 'settings.view', icon: '/icons/07_documents.svg' },
  { path: '/admin/faq', label: 'FAQ页配置', permission: 'faq.view', icon: '/icons/02_inquiry.svg' },
  { path: '/admin/navigation', label: '导航管理', permission: 'navigation.view', icon: '/icons/03_category.svg' },
  { path: '/admin/image-manager', label: '图片管理', permission: 'image.view', icon: '/icons/06_image.svg' },
  { path: '/admin/docs', label: '资料库', permission: 'docs.view', icon: '/icons/07_documents.svg' },
  { path: '/admin/system', label: '系统设置', permissions: ['system.view', 'settings.view'], icon: '/icons/10_settings.svg' },
  { path: '/admin/users', label: '用户管理', permission: 'user.view', icon: '/icons/08_users.svg' },
  { path: '/admin/roles', label: '角色权限设置', permission: 'role.view', icon: '/icons/09_authority.svg' },
  { path: '/admin/email-settings', label: '邮件通知', permission: 'email.view', icon: '/icons/11_email.svg' },
  { path: '/admin/audit-logs', label: '系统日志', permission: 'audit.view', icon: '/icons/12_logs.svg' },
]

export function visibleChildren(item: AdminMenuItem): AdminSubMenu[] {
  return (item.children || []).filter((child) => !child.permission || hasPermission(child.permission))
}

export function canSeeMenu(item: AdminMenuItem): boolean {
  if (item.children && item.children.length) return visibleChildren(item).length > 0
  if (item.permissions && item.permissions.length) return item.permissions.some((code) => hasPermission(code))
  return Boolean(item.permission && hasPermission(item.permission))
}

export function firstAllowedPath(): string {
  const menu = ADMIN_MENUS.find((item) => canSeeMenu(item))
  if (!menu) return '/admin/login'
  const children = visibleChildren(menu)
  if (children.length) return children[0].path
  return menu.path
}


