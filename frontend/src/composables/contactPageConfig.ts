export interface ContactField {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'textarea' | 'url'
  rows?: number
  hint?: string
  default: string
}

export interface ContactFieldGroup {
  title: string
  desc?: string
  visibleKey?: string
  fields: ContactField[]
}

export const CONTACT_VISIBLE_KEYS = {
  banner: 'contact.banner.visible',
  direct: 'contact.direct.visible',
  form: 'contact.form.visible',
  protecting: 'contact.protecting.visible',
} as const

export const CONTACT_VISIBILITY_DEFAULTS: Record<string, string> = {
  'contact.banner.visible': 'true',
  'contact.direct.visible': 'true',
  'contact.form.visible': 'true',
  'contact.protecting.visible': 'true',
}

export interface ContactProtectingItem {
  icon: string
  title: string
  desc: string
}

export const CONTACT_PROTECTING_KEY = 'contact.protecting.items'
export const CONTACT_MAX_PROTECTING_ITEMS = 8

export const DEFAULT_PROTECTING_ICONS = [
  '/icons/contact-support.svg',
  '/icons/contact-quality.svg',
  '/icons/contact-delivery.svg',
  '/icons/contact-warranty.svg',
]

export const DEFAULT_PROTECTING_ITEMS: ContactProtectingItem[] = [
  {
    icon: DEFAULT_PROTECTING_ICONS[0],
    title: 'Application Support',
    desc: 'Practical guidance for selecting the right grating, wire and finish for your project.',
  },
  {
    icon: DEFAULT_PROTECTING_ICONS[1],
    title: 'Certified Quality',
    desc: 'Production and inspection aligned with international standards and project requirements.',
  },
  {
    icon: DEFAULT_PROTECTING_ICONS[2],
    title: 'Reliable Delivery',
    desc: 'Clear production schedules and export packing that keep your project on track.',
  },
  {
    icon: DEFAULT_PROTECTING_ICONS[3],
    title: 'Warranty Assurance',
    desc: 'Responsive after-sales support and traceable quality documentation.',
  },
]

export const CONTACT_GROUPS: ContactFieldGroup[] = [
  {
    title: '首屏 Banner',
    visibleKey: CONTACT_VISIBLE_KEYS.banner,
    desc: '首屏高度、遮罩、文字位置、按钮与底部数据排版按竞品固定；这里只维护文字、图片与链接。底部数据复用「首页配置 › 数据统计」。关闭「前台显示」仅隐藏 Banner 图，面包屑始终显示、H1 保留（视觉隐藏）。',
    fields: [
      {
        key: 'contact.hero.title',
        label: '主标题',
        placeholder: 'Contact Us',
        hint: '桌面端 66px 粗体白色；建议 2 行内',
        default: 'Contact Us',
      },
      {
        key: 'contact.hero.desc',
        label: '副标题',
        type: 'textarea',
        rows: 2,
        placeholder: 'Contact our global team for sales, samples and technical support.',
        default: 'Contact our global team for sales, samples and technical support.',
      },
      {
        key: 'contact.banner.image',
        label: '首屏背景图 URL',
        type: 'url',
        hint: '建议 1920×760 横图，铺满裁切并叠加左侧深蓝遮罩；可点右侧上传，留空使用默认工厂图。',
        default: '',
      },
      {
        key: 'contact.banner.primaryLabel',
        label: '主按钮文字',
        placeholder: 'Start A Conversation',
        default: 'Start A Conversation',
      },
      {
        key: 'contact.banner.primaryHref',
        label: '主按钮链接',
        placeholder: '#contact-form',
        hint: '默认锚定到本页询单表单；也可填写 /products 或 https:// 外部链接。',
        default: '#contact-form',
      },
      {
        key: 'contact.banner.mailLabel',
        label: '邮箱按钮文字（可选）',
        placeholder: '留空显示配置邮箱',
        hint: '留空时直接显示公司联系邮箱；点击始终为 mailto 该邮箱。',
        default: '',
      },
    ],
  },
  {
    title: 'Direct Contact 左栏',
    visibleKey: CONTACT_VISIBLE_KEYS.direct,
    fields: [
      {
        key: 'contact.direct.subtitle',
        label: '小标题',
        placeholder: 'Direct Contact',
        default: 'Direct Contact',
      },
      {
        key: 'contact.direct.title',
        label: '主标题',
        placeholder: "We're ready when you are.",
        default: "We're ready when you are.",
      },
      {
        key: 'contact.intro',
        label: '介绍文字',
        type: 'textarea',
        rows: 2,
        placeholder: 'Tell us what you are building. Our team replies within 24 hours.',
        default: 'Tell us what you are building. Our team replies within 24 hours.',
      },
      {
        key: 'contact.factory.title',
        label: '工厂区标题',
        placeholder: 'Visit Our Factory In China',
        default: 'Visit Our Factory In China',
      },
    ],
  },
  {
    title: 'Project Inquiry 右栏',
    visibleKey: CONTACT_VISIBLE_KEYS.form,
    desc: '表单字段、校验与提交入库逻辑保持现有不变；页面样式按竞品两列下划线输入框呈现；联系渠道合并为一个字段（Phone / WhatsApp / WeChat），国家/地区为与 Leave Your Message 同源的下拉。',
    fields: [
      {
        key: 'contact.form.subtitle',
        label: '小标题',
        placeholder: 'Project Inquiry',
        default: 'Project Inquiry',
      },
      {
        key: 'contact.form.title',
        label: '主标题',
        placeholder: "Tell us what you're building.",
        default: "Tell us what you're building.",
      },
      {
        key: 'contact.form.desc',
        label: '介绍文字',
        type: 'textarea',
        rows: 2,
        placeholder: 'Share a few details and our team will get back to you within 24 hours.',
        default: 'Share a few details and our team will get back to you within 24 hours.',
      },
    ],
  },
  {
    title: '询单表单：国家/地区',
    desc: 'Contact 表单与悬浮询单共用的国家/地区下拉：占位提示 + 可选国家/地区标签列表（多个标签自动换行、全部展开；拖动排序、双击文字重命名、点标签右上角 × 移除）；选项列表留空时使用内置默认 43 项，最多 200 项、单项不超过 60 字符。',
    fields: [
      {
        key: 'global.inquiry.country.ph',
        label: '国家/地区占位提示',
        placeholder: 'Country (optional)',
        hint: '下拉第一项（值为空）的提示文字，Contact 表单与悬浮询单共用；最多 100 字符。',
        default: 'Country (optional)',
      },
      {
        key: 'global.inquiry.country.options',
        label: '国家/地区选项（多个标签自动换行，拖动排序，双击文字重命名，点右上角 × 移除）',
        type: 'textarea',
        rows: 2,
        placeholder: 'Australia\nBangladesh\n...',
        hint: '全部标签直接展开显示；全部移除后保存时使用内置默认 43 项；新增/修改后需点「保存 Contact 页配置」。',
        default: '',
      },
    ],
  },
  {
    title: 'Protecting 保障区',
    visibleKey: CONTACT_VISIBLE_KEYS.protecting,
    desc: '全宽渐变背景、四列卡片、编号与图标翻转样式按竞品固定；条目支持增删、排序与图标上传（最多 8 条）。',
    fields: [
      {
        key: 'contact.protecting.title',
        label: '区块标题',
        placeholder: 'Protecting Every Energy Connection.',
        default: 'Protecting Every Energy Connection.',
      },
    ],
  },
  {
    title: 'Contact SEO',
    fields: [
      {
        key: 'seo.contact.title',
        label: 'SEO 标题',
        placeholder: 'Contact Us | Anping Yuanquan Metals',
        default: 'Contact Us | Anping Yuanquan Metals',
      },
      {
        key: 'seo.contact.description',
        label: 'SEO 描述',
        type: 'textarea',
        rows: 3,
        placeholder: 'Contact YQ Wire Mesh for steel grating, galvanized steel wire and custom metal solutions. Our team replies within 24 hours.',
        default: 'Contact YQ Wire Mesh for steel grating, galvanized steel wire and custom metal solutions. Our team replies within 24 hours.',
      },
    ],
  },
]

export const CONTACT_EDITABLE_KEYS: string[] = [
  ...CONTACT_GROUPS.flatMap((group) => group.fields.map((field) => field.key)),
  ...Object.values(CONTACT_VISIBLE_KEYS),
]
export const CONTACT_EDITABLE_KEYS_WITH_ITEMS: string[] = [...CONTACT_EDITABLE_KEYS, CONTACT_PROTECTING_KEY]

export function contactDefaults(): Record<string, string> {
  const result: Record<string, string> = { ...CONTACT_VISIBILITY_DEFAULTS }
  for (const group of CONTACT_GROUPS) {
    for (const field of group.fields) result[field.key] = field.default
  }
  result[CONTACT_PROTECTING_KEY] = serializeProtectingItems(DEFAULT_PROTECTING_ITEMS)
  return result
}

export function parseProtectingItems(raw: string | undefined | null): ContactProtectingItem[] {
  if (!raw || !raw.trim()) return DEFAULT_PROTECTING_ITEMS.map((item) => ({ ...item }))
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return DEFAULT_PROTECTING_ITEMS.map((item) => ({ ...item }))
    const items: ContactProtectingItem[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      const title = typeof record.title === 'string' ? record.title.trim() : ''
      if (!title) continue
      const desc = typeof record.desc === 'string' ? record.desc.trim() : ''
      const icon = typeof record.icon === 'string' ? record.icon.trim() : ''
      items.push({ icon, title, desc })
      if (items.length >= CONTACT_MAX_PROTECTING_ITEMS) break
    }
    return items.length ? items : DEFAULT_PROTECTING_ITEMS.map((item) => ({ ...item }))
  } catch {
    return DEFAULT_PROTECTING_ITEMS.map((item) => ({ ...item }))
  }
}

export function serializeProtectingItems(items: ContactProtectingItem[]): string {
  return JSON.stringify(
    items.slice(0, CONTACT_MAX_PROTECTING_ITEMS).map((item) => ({
      icon: item.icon || '',
      title: (item.title || '').trim(),
      desc: (item.desc || '').trim(),
    })),
  )
}
