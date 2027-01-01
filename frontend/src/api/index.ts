const BASE = '/api'
// 构建期 SSR 预渲染在 Node 环境取数，fetch 需要绝对地址；浏览器运行时用相对 /api。
// 可通过 .env 的 VITE_SSR_API_BASE 覆盖，默认指向线上后端。
const SSR_API_BASE = import.meta.env.VITE_SSR_API_BASE || 'https://www.yqwiremesh.com/api'
const tokenKey = 'yqmetals_token'
const userKey = 'yqmetals_user'
const roleKey = 'yqmetals_role'
export const MAX_IMAGE_UPLOAD_SIZE = 3 * 1024 * 1024
export const IMAGE_SIZE_LIMIT_MESSAGE = '图片太大，请控制在3MB以内上传'

function hasStorage(): boolean {
  return typeof localStorage !== 'undefined'
}

export const getToken = (): string | null =>
  hasStorage() ? localStorage.getItem(tokenKey) : null
export const setToken = (token: string): void => {
  if (hasStorage()) localStorage.setItem(tokenKey, token)
}
export const clearToken = (): void => {
  if (hasStorage()) localStorage.removeItem(tokenKey)
}

function resolveBase(): string {
  return typeof window === 'undefined' ? SSR_API_BASE : BASE
}

function redirectToLogin(): void {
  clearToken()
  if (hasStorage()) {
    localStorage.removeItem(userKey)
    localStorage.removeItem(roleKey)
  }
  if (typeof window !== 'undefined' && window.location.pathname !== '/admin/login') {
    window.location.replace('/admin/login?expired=1')
  }
}

function errorMessage(text: string, fallback: string): string {
  if (!text) return fallback
  try {
    const payload = JSON.parse(text)
    return payload.message || payload.error || fallback
  } catch {
    return text
  }
}

function fileNameFromDisposition(value: string | null, fallback: string): string {
  if (!value) return fallback
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(value)
  if (encoded && encoded[1]) {
    try {
      return decodeURIComponent(encoded[1].trim())
    } catch {
      return encoded[1].trim()
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(value)
  return plain && plain[1] ? plain[1].trim() : fallback
}

async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', 'Bearer ' + token)

  let response: Response
  try {
    response = await fetch(resolveBase() + path, { ...options, headers })
  } catch {
    throw new Error('连接失败')
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    if (response.status === 401) {
      redirectToLogin()
    }
    throw new Error(errorMessage(text, 'HTTP ' + response.status))
  }
  if (response.status === 204) return undefined as T

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

const CONVERTIBLE_IMAGE = /\.(webp|gif|bmp|avif|tiff?)$/i

/** 浏览器端把 WebP/GIF/BMP 等后端 ImageIO 不支持的格式统一转成 JPG，避免上传报错。 */
async function normalizeImageForUpload(file: File): Promise<File> {
  const needsConvert =
    file.type === 'image/webp' ||
    file.type === 'image/gif' ||
    file.type === 'image/bmp' ||
    CONVERTIBLE_IMAGE.test(file.name)
  if (!needsConvert || typeof document === 'undefined') return file
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    if (!context) return file
    context.fillStyle = '#FFFFFF'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (!blob) return file
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  } catch {
    return file
  }
}
export const api = {
  auth: {
    login: (data: any) =>
      request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request('/auth/me'),
  },
  upload: {
    image: async (inputFile: File, module?: string): Promise<any> => {
      const file = await normalizeImageForUpload(inputFile)
      if (file.size > MAX_IMAGE_UPLOAD_SIZE) {
        throw new Error(IMAGE_SIZE_LIMIT_MESSAGE)
      }
      const form = new FormData()
      form.append('file', file)
      if (module) form.append('module', module)
      const token = getToken()

      let response: Response
      try {
        response = await fetch(BASE + '/admin/uploads/image', {
          method: 'POST',
          headers: token ? { Authorization: 'Bearer ' + token } : {},
          body: form,
        })
      } catch {
        throw new Error('连接失败')
      }

      if (!response.ok) {
        const text = await response.text().catch(() => '')
        if (response.status === 401) {
          redirectToLogin()
          return new Promise<never>(() => {})
        }
        if (response.status === 413) {
          throw new Error(IMAGE_SIZE_LIMIT_MESSAGE)
        }
        throw new Error(errorMessage(text, '上传失败 HTTP ' + response.status))
      }
      return response.json()
    },
    imageByUrl: (url: string, module?: string) =>
      request('/admin/uploads/image-by-url', {
        method: 'POST',
        body: JSON.stringify({ url, ...(module ? { module } : {}) }),
      }),
  },
  inquiries: {
    publicSubmit: (data: any) =>
      request('/inquiries/public/submit', { method: 'POST', body: JSON.stringify(data) }),
    getAll: (params: {
      page?: number
      size?: number
      keyword?: string
      country?: string
      status?: string
    }) => {
      const query = new URLSearchParams()
      if (params.page) query.set('page', String(params.page))
      if (params.size) query.set('size', String(params.size))
      if (params.keyword) query.set('keyword', params.keyword)
      if (params.country) query.set('country', params.country)
      if (params.status) query.set('status', params.status)
      return request('/inquiries?' + query.toString())
    },
    getMine: () => request('/inquiries/mine'),
    assignableUsers: () => request('/inquiries/assignable-users'),
    countries: () => request('/inquiries/countries'),
    sourceStats: () => request('/inquiries/stats/source'),
    assign: (id: number, assigneeId: number) =>
      request('/inquiries/' + id + '/assign', {
        method: 'PUT',
        body: JSON.stringify({ assigneeId }),
      }),
    stats: (year: number) => request('/inquiries/stats?year=' + year),
    currentMonthStats: (year: number, month: number) =>
      request('/inquiries/stats/current-month?year=' + year + '&month=' + month),
    availableYears: () => request('/inquiries/stats/years'),
  },
  visits: {
    log: (data: any) =>
      request('/visits/log', { method: 'POST', body: JSON.stringify(data) }),
  },
  stats: {
    visits: (params: { period?: string; year?: number; month?: number }) => {
      const query = new URLSearchParams()
      if (params.period) query.set('period', params.period)
      if (params.year) query.set('year', String(params.year))
      if (params.month) query.set('month', String(params.month))
      return request('/stats/visits?' + query.toString())
    },
    seoQueries: (limit?: number) =>
      request('/stats/seo-queries?limit=' + (limit ?? 20)),
    referrers: (days = 30) => request('/stats/referrers?days=' + days),
  },
  categories: {
    tree: () => request('/categories/tree'),
    adminList: (type: string) => request('/categories/admin/list/' + type),
    forFactory: () => request('/factory-images/for-factory'),
    children: (parentId: number) => request('/categories/' + parentId + '/children'),
    create: (data: any) =>
      request('/categories', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/categories/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/categories/' + id, { method: 'DELETE' }),
    listByType: (type: string) => request('/categories/list/' + type),
    getBySlug: (slug: string) => request('/categories/slug/' + slug),
    detailConfig: (id: number) => request('/admin/categories/' + id + '/detail-config'),
    saveDetailConfig: (id: number, data: any) =>
      request('/admin/categories/' + id + '/detail-config', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    params: {
      listAll: () => request('/params'),
      create: (data: any) =>
        request('/params', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number, data: any) =>
        request('/params/' + id, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: number) => request('/params/' + id, { method: 'DELETE' }),
      toggle: (id: number) => request('/params/' + id + '/toggle', { method: 'PUT' }),
      getAssignedCategories: (paramId: number) =>
        request('/params/categories/list?paramId=' + paramId),
    },
  },
  products: {
    list: () => request('/products'),
    adminList: () => request('/products/admin/list'),
    byCategory: (categoryId: number) => request('/products/category/' + categoryId),
    get: (idOrSlug: string) => request('/products/' + idOrSlug),
    relatedNews: (slug: string) => request('/products/' + slug + '/related-news'),
    create: (data: any) =>
      request('/products', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/products/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/products/' + id, { method: 'DELETE' }),
  },
  news: {
    list: () => request('/news'),
    adminList: () => request('/news/admin/list'),
    byCategory: (category: string) => request('/news/category/' + category),
    get: (idOrSlug: string) => request('/news/' + idOrSlug),
    create: (data: any) =>
      request('/news', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/news/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/news/' + id, { method: 'DELETE' }),
  },
  users: {
    list: () => request('/admin/users'),
    roleOptions: () => request('/admin/users/role-options'),
    create: (data: any) =>
      request('/admin/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/admin/users/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/admin/users/' + id, { method: 'DELETE' }),
    resetPassword: (id: number, password: string) =>
      request('/admin/users/' + id + '/password', {
        method: 'PUT',
        body: JSON.stringify({ password }),
      }),
  },
  roles: {
    list: () => request('/admin/roles'),
    permissions: () => request('/admin/roles/permissions'),
    modules: () => request('/admin/roles/modules'),
    create: (data: any) =>
      request('/admin/roles', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/admin/roles/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/admin/roles/' + id, { method: 'DELETE' }),
  },
  pages: {
    publicList: () => request('/public/pages'),
    publicGet: (slug: string) => request('/public/pages/' + encodeURIComponent(slug)),
    adminList: () => request('/admin/pages'),
    create: (data: any) => request('/admin/pages', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => request('/admin/pages/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/admin/pages/' + id, { method: 'DELETE' }),
  },  faq: {
    publicTree: () => request('/public/faq'),
    categories: () => request('/admin/faq/categories'),
    createCategory: (data: any) =>
      request('/admin/faq/categories', { method: 'POST', body: JSON.stringify(data) }),
    updateCategory: (id: number, data: any) =>
      request('/admin/faq/categories/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    deleteCategory: (id: number) => request('/admin/faq/categories/' + id, { method: 'DELETE' }),
    items: (categoryId?: number) =>
      request('/admin/faq/items' + (categoryId ? '?categoryId=' + categoryId : '')),
    createItem: (data: any) =>
      request('/admin/faq/items', { method: 'POST', body: JSON.stringify(data) }),
    updateItem: (id: number, data: any) =>
      request('/admin/faq/items/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    deleteItem: (id: number) => request('/admin/faq/items/' + id, { method: 'DELETE' }),
    pageContent: () => request('/admin/faq/page-content'),
    savePageContent: (data: Record<string, string>) =>
      request('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify(data) }),
  },
  navigation: {
    tree: () => request('/public/navigation'),
    group: (slug: string) => request('/public/nav-groups/' + encodeURIComponent(slug)),
    adminList: () => request('/admin/navigation'),
    create: (data: any) =>
      request('/admin/navigation', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/admin/navigation/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request('/admin/navigation/' + id, { method: 'DELETE' }),
    groups: {
      publicList: () => request('/public/nav-groups'),
      list: () => request('/admin/nav-groups'),
      create: (data: any) =>
        request('/admin/nav-groups', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number, data: any) =>
        request('/admin/nav-groups/' + id, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: number) => request('/admin/nav-groups/' + id, { method: 'DELETE' }),
    },
  },
  settings: {
    get: () => request('/admin/settings'),
    save: (data: any) =>
      request('/admin/settings', { method: 'PUT', body: JSON.stringify(data) }),
    publicGet: () => request('/settings/public?ts=' + Date.now(), { cache: 'no-store' }),
  },
  adminUi: {
    branding: () => request('/admin-branding?ts=' + Date.now(), { cache: 'no-store' }),
    menuConfig: () => request('/admin/menu-config?ts=' + Date.now(), { cache: 'no-store' }),
    getSystemSettings: () => request('/admin/system-settings'),
    saveBrand: (data: Record<string, string>) =>
      request('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify(data) }),
    saveMenu: (data: Record<string, unknown>) =>
      request('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify(data) }),
  },
  companyPage: {
    publicGet: () => request('/company-page?ts=' + Date.now(), { cache: 'no-store' }),
    adminGet: () => request('/admin/company-page'),
    getConfig: () => request('/admin/page-content/company'),
    saveConfig: (data: Record<string, string>) =>
      request('/admin/page-content/company', { method: 'PUT', body: JSON.stringify(data) }),
    saveHero: (imageUrl: string) =>
      request('/admin/company-page/hero', { method: 'PUT', body: JSON.stringify({ imageUrl }) }),
    createImage: (data: Record<string, unknown>) =>
      request('/admin/company-page/images', { method: 'POST', body: JSON.stringify(data) }),
    updateImage: (id: number, data: Record<string, unknown>) =>
      request('/admin/company-page/images/' + id, { method: 'PUT', body: JSON.stringify(data) }),
    deleteImage: (id: number) =>
      request('/admin/company-page/images/' + id, { method: 'DELETE' }),
  },
  pageContent: {
    getHomeBlock: (block: string) => request('/admin/page-content/home/' + block),
    saveHomeBlock: (block: string, data: Record<string, string>) =>
      request('/admin/page-content/home/' + block, { method: 'PUT', body: JSON.stringify(data) }),
      getContact: () => request('/admin/page-content/contact'),
      saveContact: (data: Record<string, string>) =>
        request('/admin/page-content/contact', { method: 'PUT', body: JSON.stringify(data) }),
      getAbout: () => request('/admin/page-content/about'),
      saveAbout: (data: Record<string, string>) =>
        request('/admin/page-content/about', { method: 'PUT', body: JSON.stringify(data) }),
      getNewsPage: () => request('/admin/page-content/news'),
      saveNewsPage: (data: Record<string, string>) =>
        request('/admin/page-content/news', { method: 'PUT', body: JSON.stringify(data) }),
  },
  emailSettings: {
    get: () => request('/admin/email-settings'),
    save: (data: any) =>
      request('/admin/email-settings', { method: 'PUT', body: JSON.stringify(data) }),
  },
  auditLogs: {
    list: (params: {
      page?: number
      size?: number
      username?: string
      action?: string
    }) => {
      const query = new URLSearchParams()
      if (params.page) query.set('page', String(params.page))
      if (params.size) query.set('size', String(params.size))
      if (params.username) query.set('username', params.username)
      if (params.action) query.set('action', params.action)
      return request('/admin/audit-logs?' + query.toString())
    },
  },
  homeNews: {
    adminList: () => request('/admin/home-news'),
    save: (data: any) =>
      request('/admin/home-news', { method: 'PUT', body: JSON.stringify(data) }),
    publicList: () => request('/public/home-news'),
  },
  factoryImages: {
    forFactory: () => request('/factory-images/for-factory'),
    forHome: () => request('/factory-images/for-home'),
    list: () => request('/factory-images'),
    adminList: () => request('/admin/factory-images'),
    listByType: (type: string) => request('/factory-images?type=' + type),
    create: (data: any) =>
      request('/admin/factory-images', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) =>
      request('/admin/factory-images/' + id, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: number) =>
      request('/admin/factory-images/' + id, { method: 'DELETE' }),
    allImages: () => request('/admin/factory-images/all'),
    deleteUnused: (url: string) =>
      request('/admin/uploads/unused?url=' + encodeURIComponent(url), {
        method: 'DELETE',
      }),
    renameImage: (filename: string, name: string) =>
      request('/admin/uploads/name', {
        method: 'PUT',
        body: JSON.stringify({ filename, name }),
      }),
    cleanupUnused: (olderThanHours: number, dryRun: boolean) =>
      request('/admin/uploads/unused/batch', {
        method: 'POST',
        body: JSON.stringify({ olderThanHours, dryRun }),
      }),
    trashList: () => request('/admin/uploads/trash'),
    restoreTrash: (batchId: string) =>
      request('/admin/uploads/trash/restore', {
        method: 'POST',
        body: JSON.stringify({ batchId }),
      }),
  },
  watermark: {
    getConfig: () => request('/admin/watermark/config'),
    saveGlobal: (data: any) =>
      request('/admin/watermark/config/global', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    saveModule: (moduleCode: string, data: any) =>
      request('/admin/watermark/config/' + moduleCode, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    regenStatus: () => request('/admin/watermark/regenerate/status'),
    regenerate: () =>
      request('/admin/watermark/regenerate', { method: 'POST' }),
    setModuleEnabled: (moduleCode: string, enabled: boolean) =>
      request('/admin/watermark/config/' + moduleCode + '/enabled', {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      }),
  },
  docs: {
    list: (params: { page?: number; size?: number; keyword?: string }) => {
      const query = new URLSearchParams()
      if (params.page) query.set('page', String(params.page))
      if (params.size) query.set('size', String(params.size))
      if (params.keyword) query.set('keyword', params.keyword)
      return request('/admin/docs?' + query.toString())
    },
    get: (id: number) => request('/admin/docs/' + id),
    create: (data: {
      fileName: string
      content: string
      images: Array<{ originalPath: string; url: string }>
    }) => request('/admin/docs', { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: number) => request('/admin/docs/' + id, { method: 'DELETE' }),
    download: async (id: number): Promise<{ blob: Blob; fileName: string }> => {
      const token = getToken()
      let response: Response
      try {
        response = await fetch(BASE + '/admin/docs/' + id + '/download', {
          method: 'GET',
          headers: token ? { Authorization: 'Bearer ' + token } : {},
        })
      } catch {
        throw new Error('连接失败')
      }
      if (!response.ok) {
        const text = await response.text().catch(() => '')
        if (response.status === 401) {
          redirectToLogin()
          return new Promise<never>(() => {})
        }
        if (response.status === 403) throw new Error('无权限下载资料')
        if (response.status === 404) throw new Error('资料不存在或已删除')
        if (response.status === 409) throw new Error(errorMessage(text, '资料关联图片缺失，无法下载'))
        throw new Error(errorMessage(text, '下载失败 HTTP ' + response.status))
      }
      const blob = await response.blob()
      return {
        blob,
        fileName: fileNameFromDisposition(response.headers.get('Content-Disposition'), 'document.md'),
      }
    },
  },
  rebuild: {
    latest: () => request('/admin/rebuild/latest'),
    trigger: (reason?: string) =>
      request('/admin/rebuild', { method: 'POST', body: JSON.stringify({ reason }) }),
  },
  pageHeroes: {
    getAll: () => request('/page-heroes'),
    getByPage: (page: string) => request('/page-heroes/' + page),
  },
  homeImages: {
    list: () => request('/home-images'),
    adminList: () => request('/home-images/admin'),
  },
}

