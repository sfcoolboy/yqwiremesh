export interface AboutField {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'textarea' | 'url'
  rows?: number
  hint?: string
}

export interface AboutFieldGroup {
  key: 'banner' | 'counter' | 'vision' | 'brand' | 'strength' | 'capabilities' | 'certifications'
  title: string
  desc?: string
  visibleKey?: string
  fields: AboutField[]
}

export interface AboutCounterItem {
  value: string
  suffix: string
  label: string
}

export interface AboutVisionItem {
  title: string
  desc: string
}

export interface AboutStrengthItem {
  image: string
  title: string
}

export interface AboutLogoItem {
  image: string
}

export interface AboutVisionImageItem {
  image: string
}

export const ABOUT_HERO_IMAGE = '/images/about/about-banner.jpg'
export const ABOUT_VISION_IMAGE = '/images/about/about-vision.svg'
export const ABOUT_BRAND_IMAGE = '/images/about/about-brand.svg'
export const ABOUT_STRENGTH_IMAGE = '/images/about/about-strength.jpg'
export const ABOUT_CAPABILITIES_IMAGE = '/images/about/about-capabilities.svg'
export const ABOUT_CERTS_IMAGE = '/images/about/about-certifications.svg'
export const ABOUT_DEFAULT_LOGO = '/images/about/logo-iso.svg'

export const ABOUT_DEFAULT_STRENGTH_IMAGES = [
  '/images/about/factory-workshop-1.jpg',
  '/images/about/factory-welding.jpg',
  '/images/about/factory-warehouse.jpg',
  '/images/about/factory-workshop-2.jpg',
]
export const ABOUT_DEFAULT_VISION_IMAGES = [
  '/images/about/factory-workshop-1.jpg',
  '/images/about/factory-welding.jpg',
  '/images/about/factory-warehouse.jpg',
  '/images/about/factory-workshop-2.jpg',
]

export const ABOUT_MAX_COUNTER_ITEMS = 4
export const ABOUT_MAX_VISION_ITEMS = 2
export const ABOUT_MAX_VISION_IMAGES = 4
export const ABOUT_MAX_STRENGTH_ITEMS = 4
export const ABOUT_MAX_CAPABILITIES_ITEMS = 12
export const ABOUT_MAX_CERT_ITEMS = 8
export const ABOUT_MAX_LOGOS = 8

export const ABOUT_COUNTER_KEY = 'about.page.counter.items'
export const ABOUT_VISION_KEY = 'about.page.vision.items'
export const ABOUT_VISION_IMAGES_KEY = 'about.page.vision.images'
export const ABOUT_STRENGTH_KEY = 'about.page.strength.items'
export const ABOUT_CAPABILITIES_KEY = 'about.page.capabilities.items'
export const ABOUT_CERT_ITEMS_KEY = 'about.page.certifications.items'
export const ABOUT_LOGOS_KEY = 'about.page.certifications.logos'

export const ABOUT_VISIBLE_KEYS = {
  hero: 'about.page.hero.visible',
  counter: 'about.page.counter.visible',
  vision: 'about.page.vision.visible',
  brand: 'about.page.brand.visible',
  strength: 'about.page.strength.visible',
  capabilities: 'about.page.capabilities.visible',
  certifications: 'about.page.certifications.visible',
} as const

export const ABOUT_VISIBILITY_DEFAULTS: Record<string, string> = {
  'about.page.hero.visible': 'true',
  'about.page.counter.visible': 'true',
  'about.page.vision.visible': 'true',
  'about.page.brand.visible': 'true',
  'about.page.strength.visible': 'true',
  'about.page.capabilities.visible': 'true',
  'about.page.certifications.visible': 'true',
}

export const DEFAULT_COUNTER_ITEMS: AboutCounterItem[] = [
  { value: '2005', suffix: '', label: 'Established in Anping, Hebei' },
  { value: '20,000', suffix: '㎡', label: 'Manufacturing Facility' },
  { value: '50', suffix: '+', label: 'Countries Served' },
  { value: 'ISO', suffix: '', label: 'Certified Quality System' },
]

export const DEFAULT_VISION_ITEMS: AboutVisionItem[] = [
  {
    title: 'Vision',
    desc: 'To be the most trusted partner for steel grating and wire mesh solutions in the global market.',
  },
  {
    title: 'Mission',
    desc: 'To deliver reliable, compliant and cost-effective metal products through disciplined manufacturing, responsive service and continuous improvement.',
  },
]

export const DEFAULT_STRENGTH_ITEMS: AboutStrengthItem[] = [
  { image: ABOUT_DEFAULT_STRENGTH_IMAGES[0], title: 'CNC Cutting' },
  { image: ABOUT_DEFAULT_STRENGTH_IMAGES[1], title: 'Automated Welding' },
  { image: ABOUT_DEFAULT_STRENGTH_IMAGES[2], title: 'Hot-Dip Galvanizing' },
  { image: ABOUT_DEFAULT_STRENGTH_IMAGES[3], title: 'Quality Inspection' },
]

export const DEFAULT_CAPABILITIES_ITEMS: string[] = [
  'Raw Material Inspection',
  'CNC Cutting Accuracy',
  'Weld Quality Control',
  'Dimensional Inspection',
  'Coating Thickness Check',
  'Load & Deflection Testing',
  'Hot-Dip Galvanizing Inspection',
  'Pre-Shipment Inspection',
  'Export Packing Check',
  'Traceable Quality Records',
]

export const DEFAULT_CERT_ITEMS: string[] = [
  'ISO Certified Quality Management',
  'Batch Inspection & Test Reports',
  'Hot-Dip Galvanizing Standard Compliance',
  'OEM / ODM Custom Manufacturing',
]

export const DEFAULT_LOGOS: AboutLogoItem[] = [{ image: ABOUT_DEFAULT_LOGO }]

export const ABOUT_DEFAULTS: Record<string, string> = {
  ...ABOUT_VISIBILITY_DEFAULTS,
  'about.page.hero.image': ABOUT_HERO_IMAGE,
  'about.page.hero.title': 'About YQ Wire Mesh',
  'about.page.breadcrumb.label': 'About Us',
  'about.page.counter.image': '/images/about/about-counter.jpg',
  'about.page.counter.title': 'About YQ Wire Mesh',
  'about.page.counter.subtitle': 'Steel grating & wire mesh manufacturer since 2005',
  'about.page.vision.image': ABOUT_VISION_IMAGE,
  'about.page.vision.title': 'Vision & Mission',
  'about.page.brand.image': ABOUT_BRAND_IMAGE,
  'about.page.brand.title': 'Trusted by Customers Worldwide',
  'about.page.brand.desc':
    "Anping Yuanquan Metals Int'l Co., Ltd. has been manufacturing steel grating and galvanized steel wire in Anping, Hebei — China's \"Hometown of Wire Mesh\" — since 2005. Our 20,000 m² facility combines CNC cutting, automated welding and hot-dip galvanizing to serve customers in more than 50 countries.",
  'about.page.strength.image': ABOUT_STRENGTH_IMAGE,
  'about.page.strength.title': 'Manufacturing Strength',
  'about.page.strength.desc':
    'CNC cutting, automated welding and hot-dip galvanizing under one roof, with in-house quality control on every batch.',
  'about.page.capabilities.image': ABOUT_CAPABILITIES_IMAGE,
  'about.page.capabilities.title': 'Manufacturing & Quality Capabilities',
  'about.page.capabilities.desc':
    'Equipped with advanced production equipment, inspection instruments and in-house quality control to meet international project standards.',
  'about.page.certifications.image': ABOUT_CERTS_IMAGE,
  'about.page.certifications.title': 'Certifications & Standards',
  'seo.about.title': 'About Us | YQ Wire Mesh - Steel Grating Manufacturer Since 2005',
  'seo.about.description':
    "Learn about Anping Yuanquan Metals Int'l Co., Ltd. - a professional steel grating and wire mesh manufacturer and exporter based in Anping, China.",
}

export const ABOUT_GROUPS: AboutFieldGroup[] = [
  {
    key: 'banner',
    title: '首屏 Banner 与 SEO',
    visibleKey: ABOUT_VISIBLE_KEYS.hero,
    desc: 'Banner 高 300px，面包屑高 60px 且始终显示（不参与开关）；标题作为页面唯一 H1 视觉隐藏，不影响 SEO。「前台显示」关闭仅隐藏 Banner 图，面包屑与 H1 保留。',
    fields: [
      {
        key: 'about.page.hero.image',
        label: 'Banner 背景图',
        type: 'url',
        placeholder: ABOUT_HERO_IMAGE,
        hint: '建议 1920×300 以上的横向图；前台铺满裁切。留空使用默认图。',
      },
      {
        key: 'about.page.hero.title',
        label: '页面 H1（视觉隐藏）',
        placeholder: 'About YQ Wire Mesh',
        hint: '用于 SEO 与无障碍的页面唯一 H1；前台不显示文字。',
      },
      {
        key: 'about.page.breadcrumb.label',
        label: '面包屑当前项',
        placeholder: 'About Us',
      },
      {
        key: 'seo.about.title',
        label: 'SEO 标题',
        placeholder: ABOUT_DEFAULTS['seo.about.title'],
      },
      {
        key: 'seo.about.description',
        label: 'SEO 描述',
        type: 'textarea',
        rows: 3,
        placeholder: ABOUT_DEFAULTS['seo.about.description'],
      },
    ],
  },
  {
    key: 'counter',
    title: '数据概览（Counter）',
    visibleKey: ABOUT_VISIBLE_KEYS.counter,
    desc: '整节 521px、右侧内容块宽 720px；标题橙色 42px，数值胶囊白字橙底 32px，最多 4 条。',
    fields: [
      { key: 'about.page.counter.image', label: '区块背景图', type: 'url', placeholder: ABOUT_DEFAULTS['about.page.counter.image'] },
      { key: 'about.page.counter.title', label: '区块标题', placeholder: ABOUT_DEFAULTS['about.page.counter.title'] },
      { key: 'about.page.counter.subtitle', label: '副标题', placeholder: ABOUT_DEFAULTS['about.page.counter.subtitle'] },
    ],
  },
  {
    key: 'vision',
    title: 'Vision & Mission',
    visibleKey: ABOUT_VISIBLE_KEYS.vision,
    desc: '背景为深蓝遮罩+深蓝底色（背景图仍可替换，白字清晰）；桌面左侧 2×2 共 4 张圆角图（约 1.1:1、圆角 18px），右侧标题与 2 张卡片（固定最多 2 张）；移动端图片 2×2 在上、文字在下。新增 4 张圆角图：上传或填写 URL，最多 4 张，建议 800×720 左右图片。',
    fields: [
      { key: 'about.page.vision.image', label: '区块背景图', type: 'url', placeholder: ABOUT_DEFAULTS['about.page.vision.image'] },
      { key: 'about.page.vision.title', label: '区块标题', placeholder: ABOUT_DEFAULTS['about.page.vision.title'] },
    ],
  },
  {
    key: 'brand',
    title: '公司介绍（Brand）',
    visibleKey: ABOUT_VISIBLE_KEYS.brand,
    desc: '整节 688px、上下留白 220px；内容左对齐宽 580px，移动端带深色半透明底板。',
    fields: [
      { key: 'about.page.brand.image', label: '区块背景图', type: 'url', placeholder: ABOUT_DEFAULTS['about.page.brand.image'] },
      { key: 'about.page.brand.title', label: '区块标题', placeholder: ABOUT_DEFAULTS['about.page.brand.title'] },
      { key: 'about.page.brand.desc', label: '正文', type: 'textarea', rows: 5, placeholder: ABOUT_DEFAULTS['about.page.brand.desc'] },
    ],
  },
  {
    key: 'strength',
    title: 'Manufacturing Strength',
    visibleKey: ABOUT_VISIBLE_KEYS.strength,
    desc: '整节 651px、桌面 4 列卡片（图约 1.08:1，标题居中，鼠标悬停图片放大到 1.08 倍），移动端单卡横向滑动；最多 4 张。',
    fields: [
      { key: 'about.page.strength.image', label: '区块背景图', type: 'url', placeholder: ABOUT_DEFAULTS['about.page.strength.image'] },
      { key: 'about.page.strength.title', label: '区块标题', placeholder: ABOUT_DEFAULTS['about.page.strength.title'] },
      { key: 'about.page.strength.desc', label: '区块描述', type: 'textarea', rows: 2, placeholder: ABOUT_DEFAULTS['about.page.strength.desc'] },
    ],
  },
  {
    key: 'capabilities',
    title: 'Capabilities',
    visibleKey: ABOUT_VISIBLE_KEYS.capabilities,
    desc: '整节 723px、内容最大 760px；桌面两列（每列 365px）条目自动加 > 前缀，移动端单列；最多 12 条。',
    fields: [
      { key: 'about.page.capabilities.image', label: '区块背景图', type: 'url', placeholder: ABOUT_DEFAULTS['about.page.capabilities.image'] },
      { key: 'about.page.capabilities.title', label: '区块标题', placeholder: ABOUT_DEFAULTS['about.page.capabilities.title'] },
      { key: 'about.page.capabilities.desc', label: '底部描述', type: 'textarea', rows: 3, placeholder: ABOUT_DEFAULTS['about.page.capabilities.desc'] },
    ],
  },
  {
    key: 'certifications',
    title: 'Certifications & Standards',
    visibleKey: ABOUT_VISIBLE_KEYS.certifications,
    desc: '整节 753px、浅灰背景；左侧图片 576×553、右侧标题/成就/Logo 网格（桌面每行 5 个 95×95，移动端 56×56）；成就最多 8 条，Logo 最多 8 个。默认不虚构未持有认证，可上传真实 Logo 替换。',
    fields: [
      { key: 'about.page.certifications.image', label: '左侧图片', type: 'url', placeholder: ABOUT_DEFAULTS['about.page.certifications.image'] },
      { key: 'about.page.certifications.title', label: '区块标题', placeholder: ABOUT_DEFAULTS['about.page.certifications.title'] },
    ],
  },
]

export const ABOUT_SIMPLE_KEYS: string[] = ABOUT_GROUPS.flatMap((group) => group.fields.map((field) => field.key))
export const ABOUT_EDITABLE_KEYS: string[] = [
  ...ABOUT_SIMPLE_KEYS,
  ...Object.values(ABOUT_VISIBLE_KEYS),
  ABOUT_COUNTER_KEY,
  ABOUT_VISION_KEY,
  ABOUT_VISION_IMAGES_KEY,
  ABOUT_STRENGTH_KEY,
  ABOUT_CAPABILITIES_KEY,
  ABOUT_CERT_ITEMS_KEY,
  ABOUT_LOGOS_KEY,
]

export function aboutDefaults(): Record<string, string> {
  const result: Record<string, string> = { ...ABOUT_DEFAULTS }
  result[ABOUT_COUNTER_KEY] = serializeCounterItems(DEFAULT_COUNTER_ITEMS)
  result[ABOUT_VISION_KEY] = serializeVisionItems(DEFAULT_VISION_ITEMS)
  result[ABOUT_VISION_IMAGES_KEY] = serializeVisionImages(defaultVisionImages())
  result[ABOUT_STRENGTH_KEY] = serializeStrengthItems(DEFAULT_STRENGTH_ITEMS)
  result[ABOUT_CAPABILITIES_KEY] = JSON.stringify(DEFAULT_CAPABILITIES_ITEMS)
  result[ABOUT_CERT_ITEMS_KEY] = JSON.stringify(DEFAULT_CERT_ITEMS)
  result[ABOUT_LOGOS_KEY] = serializeLogos(DEFAULT_LOGOS)
  return result
}

function defaultVisionImages(): AboutVisionImageItem[] {
  return ABOUT_DEFAULT_VISION_IMAGES.map((image) => ({ image }))
}

export function aboutFallbackVisionImage(index: number): string {
  return ABOUT_DEFAULT_VISION_IMAGES[index % ABOUT_DEFAULT_VISION_IMAGES.length]
}

export function parseVisionImages(raw: string | undefined | null): AboutVisionImageItem[] {
  if (!raw || !raw.trim()) return defaultVisionImages()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return defaultVisionImages()
    const items: AboutVisionImageItem[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      const image = typeof record.image === 'string' ? record.image.trim() : ''
      if (!image) continue
      items.push({ image })
      if (items.length >= ABOUT_MAX_VISION_IMAGES) break
    }
    return items.length ? items : defaultVisionImages()
  } catch {
    return defaultVisionImages()
  }
}

export function serializeVisionImages(items: AboutVisionImageItem[]): string {
  return JSON.stringify(
    items.slice(0, ABOUT_MAX_VISION_IMAGES).map((item) => ({
      image: (item.image || '').trim(),
    })),
  )
}

export function aboutFallbackStrengthImage(index: number): string {
  return ABOUT_DEFAULT_STRENGTH_IMAGES[index % ABOUT_DEFAULT_STRENGTH_IMAGES.length]
}

function cloneCounter(items: AboutCounterItem[]): AboutCounterItem[] {
  return items.map((item) => ({ ...item }))
}

function cloneVision(items: AboutVisionItem[]): AboutVisionItem[] {
  return items.map((item) => ({ ...item }))
}

function cloneStrength(items: AboutStrengthItem[]): AboutStrengthItem[] {
  return items.map((item) => ({ ...item }))
}

function cloneLogos(items: AboutLogoItem[]): AboutLogoItem[] {
  return items.map((item) => ({ ...item }))
}

export function parseCounterItems(raw: string | undefined | null): AboutCounterItem[] {
  if (!raw || !raw.trim()) return cloneCounter(DEFAULT_COUNTER_ITEMS)
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return cloneCounter(DEFAULT_COUNTER_ITEMS)
    const items: AboutCounterItem[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      const value = typeof record.value === 'string' ? record.value.trim() : ''
      const suffix = typeof record.suffix === 'string' ? record.suffix.trim() : ''
      const label = typeof record.label === 'string' ? record.label.trim() : ''
      if (!value || !label) continue
      items.push({ value, suffix, label })
      if (items.length >= ABOUT_MAX_COUNTER_ITEMS) break
    }
    return items.length ? items : cloneCounter(DEFAULT_COUNTER_ITEMS)
  } catch {
    return cloneCounter(DEFAULT_COUNTER_ITEMS)
  }
}

export function serializeCounterItems(items: AboutCounterItem[]): string {
  return JSON.stringify(
    items.slice(0, ABOUT_MAX_COUNTER_ITEMS).map((item) => ({
      value: (item.value || '').trim(),
      suffix: (item.suffix || '').trim(),
      label: (item.label || '').trim(),
    })),
  )
}

export function parseVisionItems(raw: string | undefined | null): AboutVisionItem[] {
  if (!raw || !raw.trim()) return cloneVision(DEFAULT_VISION_ITEMS)
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return cloneVision(DEFAULT_VISION_ITEMS)
    const items: AboutVisionItem[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      const title = typeof record.title === 'string' ? record.title.trim() : ''
      const desc = typeof record.desc === 'string' ? record.desc.trim() : ''
      if (!title && !desc) continue
      items.push({ title, desc })
      if (items.length >= ABOUT_MAX_VISION_ITEMS) break
    }
    return items.length ? items : cloneVision(DEFAULT_VISION_ITEMS)
  } catch {
    return cloneVision(DEFAULT_VISION_ITEMS)
  }
}

export function serializeVisionItems(items: AboutVisionItem[]): string {
  return JSON.stringify(
    items.slice(0, ABOUT_MAX_VISION_ITEMS).map((item) => ({
      title: (item.title || '').trim(),
      desc: (item.desc || '').trim(),
    })),
  )
}

export function parseStrengthItems(raw: string | undefined | null): AboutStrengthItem[] {
  if (!raw || !raw.trim()) return cloneStrength(DEFAULT_STRENGTH_ITEMS)
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return cloneStrength(DEFAULT_STRENGTH_ITEMS)
    const items: AboutStrengthItem[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      const title = typeof record.title === 'string' ? record.title.trim() : ''
      const image = typeof record.image === 'string' ? record.image.trim() : ''
      if (!title) continue
      items.push({ image, title })
      if (items.length >= ABOUT_MAX_STRENGTH_ITEMS) break
    }
    return items.length ? items : cloneStrength(DEFAULT_STRENGTH_ITEMS)
  } catch {
    return cloneStrength(DEFAULT_STRENGTH_ITEMS)
  }
}

export function serializeStrengthItems(items: AboutStrengthItem[]): string {
  return JSON.stringify(
    items.slice(0, ABOUT_MAX_STRENGTH_ITEMS).map((item) => ({
      image: (item.image || '').trim(),
      title: (item.title || '').trim(),
    })),
  )
}

function parseStringItems(raw: string | undefined | null, fallback: string[], max: number, itemMax: number): string[] {
  if (!raw || !raw.trim()) return [...fallback]
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...fallback]
    const items: string[] = []
    for (const entry of parsed) {
      if (typeof entry !== 'string') continue
      const text = entry.trim()
      if (!text) continue
      items.push(text.slice(0, itemMax))
      if (items.length >= max) break
    }
    return items.length ? items : [...fallback]
  } catch {
    return [...fallback]
  }
}

export function parseCapabilitiesItems(raw: string | undefined | null): string[] {
  return parseStringItems(raw, DEFAULT_CAPABILITIES_ITEMS, ABOUT_MAX_CAPABILITIES_ITEMS, 160)
}

export function parseCertItems(raw: string | undefined | null): string[] {
  return parseStringItems(raw, DEFAULT_CERT_ITEMS, ABOUT_MAX_CERT_ITEMS, 200)
}

export function serializeStringItems(items: string[], max: number): string {
  return JSON.stringify(items.slice(0, max).map((item) => (item || '').trim()))
}

export function parseLogos(raw: string | undefined | null): AboutLogoItem[] {
  if (!raw || !raw.trim()) return cloneLogos(DEFAULT_LOGOS)
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return cloneLogos(DEFAULT_LOGOS)
    const items: AboutLogoItem[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      const record = entry as Record<string, unknown>
      const image = typeof record.image === 'string' ? record.image.trim() : ''
      if (!image) continue
      items.push({ image })
      if (items.length >= ABOUT_MAX_LOGOS) break
    }
    return items
  } catch {
    return cloneLogos(DEFAULT_LOGOS)
  }
}

export function serializeLogos(items: AboutLogoItem[]): string {
  return JSON.stringify(
    items.slice(0, ABOUT_MAX_LOGOS).map((item) => ({
      image: (item.image || '').trim(),
    })),
  )
}
