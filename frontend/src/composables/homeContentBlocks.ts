export interface HomeField {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'textarea' | 'number' | 'boolean' | 'color' | 'weight' | 'italic'
  rows?: number
  hint?: string
  defaultColor?: string
}

export interface HomeFieldGroup {
  title?: string
  desc?: string
  fields: HomeField[]
}

export interface HomeImageBlock {
  type: string
  page?: string
  min: number
  max: number
  hint: string
  captionLabel?: string
  titleLabel?: string
  subtitleLabel?: string
  linkLabel?: string
}

export interface HomeBlock {
  key: string
  label: string
  intro: string
  visibleKey?: string
  groups: HomeFieldGroup[]
  styleGroups?: HomeFieldGroup[]
  images?: HomeImageBlock
  newsLink?: boolean
  factoryPick?: boolean
}

const f = (key: string, label: string, type: HomeField['type'] = 'text', placeholder = '', rows = 2, hint = ''): HomeField =>
  ({ key, label, type, placeholder, rows, hint })

/** 图上文字样式：字号 / 颜色 / 粗细（可选斜体）；留空表示保持前台默认 */
const styleGroup = (prefix: string, label: string, size: string, color: string, defaultWeight = '400', withItalic = false): HomeFieldGroup => ({
  title: label,
  fields: [
    { key: `${prefix}Size`, label: '字号（px，留空默认）', type: 'number', placeholder: size, hint: '10–72' },
    { key: `${prefix}Color`, label: '颜色（颜色块或直接输入色号，留空默认）', type: 'color', defaultColor: color, placeholder: color },
    {
      key: `${prefix}Weight`,
      label: '粗细',
      type: 'weight',
      placeholder: defaultWeight,
      hint: `默认 ${defaultWeight}；可选 400 / 500 / 700`,
    },
    ...(withItalic
      ? [{ key: `${prefix}Italic`, label: '斜体', type: 'italic' as const, placeholder: 'normal', hint: '默认正体；可选 normal / italic' }]
      : []),
  ],
})

export const HOME_VISIBLE_KEYS = {
  hero: 'home.block.hero.visible',
  stats: 'home.block.stats.visible',
  featured: 'home.block.featured.visible',
  applications: 'home.block.applications.visible',
  about: 'home.block.about.visible',
  news: 'home.block.news.visible',
  factory: 'home.block.factory.visible',
  partners: 'home.block.partners.visible',
} as const

export const HOME_BLOCKS: HomeBlock[] = [
  {
    key: 'header',
    label: 'Header 与询单占位',
    intro: '全站通用：前台 Header 品牌文字、Header 按钮与询单表单占位（Contact 表单与悬浮询单共用）。品牌文字支持字号/颜色/粗细/斜体样式。',
    groups: [
      {
        title: 'Header 文案与询单占位',
        fields: [
          f('global.header.brandText', '品牌文字', 'text', 'YQ Wire Mesh'),
          f('global.header.cta', 'Header 按钮文字', 'text', 'Contact Us'),
          f('global.header.ctaUrl', 'Header 按钮链接', 'text', '/contact'),
          f('global.inquiry.contact.ph', '询单占位（Phone / WhatsApp / WeChat）', 'text', 'Phone / WhatsApp / WeChat (Very important)'),
        ],
      },
    ],
    styleGroups: [
      styleGroup('global.header.brandText', '品牌文字样式', '22', '#00A2E9', '700', true),
    ],
  },
  {
    key: 'hero',
    label: '首屏',
    visibleKey: HOME_VISIBLE_KEYS.hero,
    intro: '首页最上方轮播区。图片不配时自动使用「其他页面文案 → 页面单图」里的首页大图。关闭「前台显示」后整个首屏区块隐藏，页面保留视觉隐藏 H1。',
    groups: [
      {
        title: '轮播文案',
        fields: [
          f('home.hero.kicker', '上方小字', 'text', 'EST. 2005 · ANPING, CHINA'),
          f('hero.title', '主标题', 'text', 'Professional Metal Grating & Wire Mesh Solutions'),
          f('hero.subtitle', '副标题', 'textarea', 'Trusted by builders and contractors worldwide since 2005.'),
          f('home.hero.primaryCta', '主按钮文字', 'text', 'Explore Products'),
          f('home.hero.secondaryCta', '次按钮文字', 'text', 'Request a Quote'),
          f('home.hero.autoplaySeconds', '自动播放秒数', 'number', '5', 2, '填 0 表示不自动播放'),
        ],
      },
    ],
    styleGroups: [
      styleGroup('home.hero.kicker', '上方小字样式', '12', '#8ed8ff'),
      styleGroup('home.hero.title', '主标题样式', '48', '#ffffff', '700'),
      styleGroup('home.hero.subtitle', '副标题样式', '18', '#ffffff'),
    ],
    images: {
      type: 'home-slide',
      min: 0,
      max: 6,
      hint: '建议 1920×640（宽屏 3:1），铺满裁切；窄屏两侧裁切，主体请居中。一张都没配时，使用页面单图里的首页大图。',
      titleLabel: '标题（可留空，使用上方主标题）',
      subtitleLabel: '副标题（可留空）',
      linkLabel: '点击跳转链接',
    },
  },
  {
    key: 'stats',
    label: '数据统计',
    visibleKey: HOME_VISIBLE_KEYS.stats,
    intro: '首页标题下方的 4 个统计数字。',
    groups: [
      {
        title: '4 项统计',
        fields: [
          f('home.stats.years', '第 1 项数值', 'text', '19+'),
          f('home.stats.years_label', '第 1 项说明', 'text', 'Years of Experience'),
          f('home.stats.area', '第 2 项数值', 'text', '12h'),
          f('home.stats.area_label', '第 2 项说明', 'text', 'Response Time'),
          f('home.stats.countries', '第 3 项数值', 'text', '150+'),
          f('home.stats.countries_label', '第 3 项说明', 'text', 'Export Countries'),
          f('home.stats.cert', '第 4 项数值', 'text', '50GW'),
          f('home.stats.cert_label', '第 4 项说明', 'text', 'Annual Capacity'),
        ],
      },
    ],
  },
  {
    key: 'featured',
    label: '产品推荐',
    visibleKey: HOME_VISIBLE_KEYS.featured,
    intro: '首页并列的 3 张产品卡，每张图配标题、副标题和跳转链接。',
    groups: [
      {
        fields: [
          f('home.featured.title', '区块标题', 'text', 'Featured Solutions'),
          f('home.featured.button', '按钮文字', 'text', 'Learn More'),
        ],
      },
    ],
    styleGroups: [
      styleGroup('home.featured.title', '卡片标题样式', '26', '#000000', '500'),
      styleGroup('home.featured.subtitle', '卡片副标题样式', '21', '#000000'),
      styleGroup('home.featured.button', '按钮文字样式', '21', '#ffffff'),
    ],
    images: {
      type: 'home-featured',
      min: 3,
      max: 3,
      hint: '建议 1250×1000（5:4），满宽 3 列，铺满裁切；固定 3 张。标题、副标题、跳转在图片编辑里填。',
      titleLabel: '卡片标题',
      subtitleLabel: '卡片副标题',
      linkLabel: '点击跳转链接',
    },
  },
  {
    key: 'applications',
    label: '行业应用',
    visibleKey: HOME_VISIBLE_KEYS.applications,
    intro: '首页 5 张行业应用卡片，每张图对应一组标题和说明；前台满宽 5 列（≤768 横滑）。',
    groups: [
      { fields: [f('home.applications.title', '区块标题', 'text', 'Industry Applications'), f('home.applications.subtitle', '区块副标题', 'textarea', '')] },
      { title: '应用 1', fields: [f('home.applications.1.title', '标题', 'text', 'Construction & Infrastructure'), f('home.applications.1.desc', '说明', 'textarea', '')] },
      { title: '应用 2', fields: [f('home.applications.2.title', '标题', 'text', 'Industrial Platforms'), f('home.applications.2.desc', '说明', 'textarea', '')] },
      { title: '应用 3', fields: [f('home.applications.3.title', '标题', 'text', 'Fencing & Security'), f('home.applications.3.desc', '说明', 'textarea', '')] },
      { title: '应用 4', fields: [f('home.applications.4.title', '标题', 'text', 'Energy & Utility'), f('home.applications.4.desc', '说明', 'textarea', '')] },
      { title: '应用 5', fields: [f('home.applications.5.title', '标题', 'text', 'Transport & Municipal'), f('home.applications.5.desc', '说明', 'textarea', '')] },
      {
        title: '图片渐变遮罩',
        fields: [
          f('home.applications.overlayStartColor', '顶部起始颜色', 'color', '#ffffff'),
          f('home.applications.overlayStartOpacity', '顶部起始不透明度（%）', 'number', '0'),
          f('home.applications.overlayEndColor', '底部结束颜色', 'color', '#e8e8e8'),
          f('home.applications.overlayEndOpacity', '底部结束不透明度（%）', 'number', '100'),
          f('home.applications.overlayHeight', '渐变高度（%）', 'number', '30'),
        ],
      },
    ],
    styleGroups: [
      styleGroup('home.applications.cardTitle', '卡片标题样式', '20', '#36A9E1', '500'),
    ],
    images: {
      type: 'home-application',
      min: 5,
      max: 5,
      hint: '建议 540×768（竖图，比例 268:381），铺满裁切；首页固定 5 张，第 6 张不会显示。横图会大幅裁切，请上传竖图。卡片标题在下方文字区填写。',
      titleLabel: '卡片标题（可选）',
    },
  },
  {
    key: 'about',
    label: 'About 区',
    visibleKey: HOME_VISIBLE_KEYS.about,
    intro: '首页深色 About 区块，图片为整块背景。',
    groups: [
      {
        fields: [
          f('home.about.kicker', '上方小字', 'text', 'About Us'),
          f('home.about.title', '主标题', 'text', 'Protecting Every Energy Connection'),
          f('home.about.p1', '正文第一段', 'textarea', 'Based in Anping County, Hebei — the hometown of wire mesh in China — we produce steel grating and galvanized steel wire for construction and industrial projects worldwide.'),
          f('home.about.p2', '正文第二段（可选）', 'textarea', ''),
          f('home.about.tags', '分类文字（英文逗号分隔，前台用 · 连接）', 'text', 'Steel Grating, Galvanized Wire, OEM / ODM'),
          f('home.about.link', '按钮链接', 'text', '/about'),
          f('home.about.cta', '按钮文字', 'text', 'Explore YQ →'),
        ],
      },
    ],
    styleGroups: [
      styleGroup('home.about.kicker', '上方小字样式', '64', '#36A9E1'),
      styleGroup('home.about.title', '主标题样式', '24', '#36A9E1'),
      styleGroup('home.about.body', '正文样式', '21', '#333333'),
      styleGroup('home.about.tags', '分类文字样式', '21', '#00A0E9', '700'),
      styleGroup('home.about.button', '按钮文字样式', '21', '#ffffff', '600'),
    ],
    images: {
      type: 'home-img',
      page: 'about',
      min: 1,
      max: 1,
      hint: '建议 1600×1200（4:3），整块背景铺满裁切（宽屏上下轻微裁切）；左侧有白色文字遮罩，主体请靠右。',
    },
  },
  {
    key: 'news',
    label: '新闻与展会',
    visibleKey: HOME_VISIBLE_KEYS.news,
    intro: '首页展会与新闻区文案；前台顺序为：展会区 → 工厂展示 → News & Insights → 合作伙伴。展位新闻与图片在下方「首页展会配置」维护。',
    newsLink: true,
    groups: [
      {
        title: '展会区文案',
        fields: [
          f('home.exhibitions.title', '展会区标题', 'text', 'Exhibitions'),
          f('home.exhibitions.empty', '无展会时的提示', 'text', 'Exhibition updates are being prepared. Please check back soon.'),
        ],
      },
      {
        title: '新闻区',
        fields: [
          f('home.news.title', '新闻区标题', 'text', 'News & Insights'),
          f('home.news.empty', '无新闻时的提示', 'text', 'News is being updated. Please check back soon.'),
        ],
      },
    ],
  },
  {
    key: 'factory',
    label: '工厂展示',
    visibleKey: HOME_VISIBLE_KEYS.factory,
    intro: '首页工厂展示取下方「首页工厂展示图片」中勾选“首页展示”的前 4 张；图片上传/编辑/删除引用在此维护；前台满宽 4 列，位于展会区之后、News & Insights 之前。Company Environment 页面图片请在「Company页配置」按类目维护。',
    factoryPick: true,
    groups: [
      {
        fields: [
          f('home.factory.title', '区块标题', 'text', 'Factory Display'),
          f('home.factory.cta', '按钮文字', 'text', 'More Display'),
        ],
      },
    ],
    styleGroups: [
      styleGroup('home.factory.caption', '图片说明文字样式', '20', '#ffffff'),
    ],
  },
  {
    key: 'partners',
    label: '合作伙伴',
    visibleKey: HOME_VISIBLE_KEYS.partners,
    intro: '首页合作伙伴 Logo 墙，最多 15 个；前台位于 News & Insights 之后、页脚之前。',
    groups: [{ fields: [f('home.partners.title', '区块标题', 'text', 'Our Partners')] }],
    images: {
      type: 'home-partner',
      min: 0,
      max: 15,
      hint: '透明 PNG/WebP，建议高度 ≥58px（前台按最大高度 58px 等比缩放，宽度自适应）。',
      titleLabel: '名称（无图时显示）',
      linkLabel: '点击跳转链接',
    },
  },
  {
    key: 'subscribe',
    label: '订阅与社交',
    intro: '全站底部订阅条与社交图标。',
    groups: [
      {
        title: '订阅条',
        fields: [
          f('home.subscribe.title', '订阅标题', 'text', 'Subscribe to Our Newsletter'),
          f('home.subscribe.subtitle', '订阅副标题', 'textarea', ''),
          f('home.subscribe.ctaText', '按钮文字', 'text', 'Contact Us'),
          f('home.subscribe.ctaUrl', '按钮链接', 'text', '/contact'),
        ],
      },
      { title: 'Facebook', fields: [f('home.social.facebook.enabled', '启用', 'boolean'), f('home.social.facebook.url', '链接', 'text', 'https://www.facebook.com/')] },
      { title: 'TikTok', fields: [f('home.social.tiktok.enabled', '启用', 'boolean'), f('home.social.tiktok.url', '链接', 'text', 'https://www.tiktok.com/')] },
      { title: 'YouTube', fields: [f('home.social.youtube.enabled', '启用', 'boolean'), f('home.social.youtube.url', '链接', 'text', 'https://www.youtube.com/')] },
      { title: 'X', fields: [f('home.social.x.enabled', '启用', 'boolean'), f('home.social.x.url', '链接', 'text', '')] },
      { title: 'Instagram', fields: [f('home.social.instagram.enabled', '启用', 'boolean'), f('home.social.instagram.url', '链接', 'text', '')] },
      { title: 'LinkedIn', fields: [f('home.social.linkedin.enabled', '启用', 'boolean'), f('home.social.linkedin.url', '链接', 'text', '')] },
    ],
  },
]
