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
}

export interface AdminMenuItem {
  path: string
  label: string
  permission: string
  icon: string
  children?: AdminSubMenu[]
}

export const ADMIN_MENUS: AdminMenuItem[] = [
  { path: '/admin/dashboard', label: '数据看板', permission: 'dashboard.view', icon: '/icons/01_dashboard.svg' },
  { path: '/admin/inquiries', label: '询单管理', permission: 'inquiry.view', icon: '/icons/02_inquiry.svg' },
  { path: '/admin/categories', label: '类目管理', permission: 'category.view', icon: '/icons/03_category.svg' },
  { path: '/admin/navigation', label: '导航管理', permission: 'navigation.view', icon: '/icons/03_category.svg' },
  { path: '/admin/faq', label: 'FAQ 管理', permission: 'faq.view', icon: '/icons/05_news.svg' },
  { path: '/admin/pages', label: '页面管理', permission: 'page.view', icon: '/icons/07_documents.svg' },
  { path: '/admin/products', label: '产品管理', permission: 'product.view', icon: '/icons/04_product.svg' },
  { path: '/admin/news', label: '新闻管理', permission: 'news.view', icon: '/icons/05_news.svg' },
  { path: '/admin/home-news', label: '展会管理', permission: 'home.news.view', icon: '/icons/05_news.svg' },
  { path: '/admin/image-manager', label: '图片管理', permission: 'image.view', icon: '/icons/06_image.svg' },
  { path: '/admin/docs', label: '资料库', permission: 'docs.view', icon: '/icons/07_documents.svg' },
  { path: '/admin/users', label: '用户管理', permission: 'user.view', icon: '/icons/08_users.svg' },
  { path: '/admin/roles', label: '角色权限设置', permission: 'role.view', icon: '/icons/09_authority.svg' },
  {
    path: '/admin/content',
    label: '页面内容管理',
    permission: 'settings.view',
    icon: '/icons/10_settings.svg',
    children: [
      { path: '/admin/content/home', label: '首页内容' },
      { path: '/admin/settings', label: '其他页面文案' },
    ],
  },
  { path: '/admin/email-settings', label: '邮件通知', permission: 'email.view', icon: '/icons/11_email.svg' },
  { path: '/admin/audit-logs', label: '系统日志', permission: 'audit.view', icon: '/icons/12_logs.svg' },
]

export function firstAllowedPath(): string {
  const menu = ADMIN_MENUS.find((item) => hasPermission(item.permission))
  if (!menu) return '/admin/login'
  if (menu.children && menu.children.length) return menu.children[0].path
  return menu.path
}


