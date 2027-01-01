export type CopyFieldType = 'text' | 'textarea'

export interface CopyField {
  key: string
  label: string
  type?: CopyFieldType
  default: string
  placeholder?: string
  rows?: number
}

export interface CopyCard {
  title: string
  desc?: string
  fields: CopyField[]
}

export interface CopyPanelConfig {
  seo?: CopyField[]
  cards: CopyCard[]
}

export const COPY_UNUSED_KEYS = new Set<string>([
  'global.header.nav.contact',
  'global.footer.desc',
  'global.floating.cta',
  'global.inquiry.desc',
  'global.inquiry.product.ph',
  'global.inquiry.phone.ph',
  'global.inquiry.whatsapp.ph',
  'global.inquiry.wechat.ph',
  'home.hero.primaryCta',
  'home.hero.secondaryCta',
  'home.featured.title',
  'home.news.subtitle',
  'company.markets',
  'products.view',
  'products.hero.kicker',
  'products.categories.title',
  'news.hero.kicker',
  'factory.hero.kicker',
  'about.hero.kicker',
  'productCategory.kicker',
  'productCategory.specs.title',
  'productCategory.explore.title',
  'productCategory.factory.link',
  'productCategory.about.link',
  'productDetail.back',
  'about.form.product',
  'about.form.product.placeholder',
])

const f = (key: string, label: string, def: string, type: CopyFieldType = 'text', placeholder = '', rows = 2): CopyField =>
  ({ key, label, default: def, type, placeholder, rows })

export const visibleCopyFields = (card: CopyCard): CopyField[] =>
  card.fields.filter((field) => !COPY_UNUSED_KEYS.has(field.key))

export function visibleCardFields(cards: CopyCard[]): CopyCard[] {
  return cards
    .map((card) => ({ ...card, fields: visibleCopyFields(card) }))
    .filter((card) => card.fields.length > 0)
}

export function copyDefaults(fields: CopyField[]): Record<string, string> {
  const result: Record<string, string> = {}
  for (const field of fields) result[field.key] = field.default
  return result
}

export function allConfigFields(config: CopyPanelConfig): CopyField[] {
  const result: CopyField[] = []
  if (config.seo) result.push(...config.seo)
  for (const card of config.cards) result.push(...card.fields)
  return result
}

export const GLOBAL_COPY_CARDS: CopyCard[] = [
  {
    title: 'Header 文案',
    fields: [
      f('global.header.nav.home', '导航：首页', 'Home'),
      f('global.header.nav.products', '导航：产品', 'Products'),
      f('global.header.nav.factory', '导航：工厂', 'Factory'),
      f('global.header.nav.news', '导航：新闻', 'News'),
      f('global.header.nav.about', '导航：关于', 'About'),
      f('global.header.nav.contact', '导航：联系', 'Contact'),
      f('global.header.menu', '抽屉菜单标题', 'Menu'),
      f('global.header.leaveMessage', '页头/悬浮按钮', 'Leave Your Message'),
    ],
  },
  {
    title: 'Footer 文案',
    fields: [
      f('global.footer.desc', '公司简介', 'Professional metal grating and wire mesh manufacturer since 2005.', 'textarea', '', 2),
      f('global.footer.products.title', 'Products 栏目标题', 'Products'),
      f('global.footer.company.title', 'Company 栏目标题', 'Company'),
      f('global.footer.services.title', 'Services 栏目标题', 'Services'),
      f('global.footer.services.quality', 'Services：Quality Control', 'Quality Control'),
      f('global.footer.services.oem', 'Services：OEM / ODM', 'OEM / ODM Support'),
      f('global.footer.services.cert', 'Services：Certifications', 'Certifications'),
      f('global.footer.services.contact', 'Services：Contact Us', 'Contact Us'),
      f('global.footer.contact.title', 'Contact 栏目标题', 'Contact'),
      f('global.footer.tel', '电话前缀', 'Tel'),
      f('global.footer.emailLabel', '邮箱前缀', 'Email'),
      f('global.footer.email', 'Email', 'sales@yqwiremesh.com'),
      f('global.footer.allProducts', '页脚-全部产品', 'All Products'),
      f('global.footer.copyright', '版权后缀', 'All rights reserved.'),
    ],
  },
  {
    title: '通用 / 悬浮询单',
    desc: '悬浮按钮、询单弹窗与通用标签文案。',
    fields: [
      f('global.breadcrumb.home', '面包屑首页', 'Home'),
      f('global.loading', '加载中提示', 'Loading...'),
      f('global.more', '产品卡-MORE', 'MORE'),
      f('global.readMore', '新闻卡-阅读更多', 'Read more'),
      f('global.backToTop', '返回顶部', 'Back to top'),
      f('global.floating.cta', '悬浮按钮文字', 'Leave Your Message'),
      f('global.inquiry.title', '询单弹窗标题', 'Leave Your Message'),
      f('global.inquiry.desc', '询单弹窗说明', 'Tell us your requirements and we will reply within 24 hours.', 'textarea'),
      f('global.inquiry.name.ph', '占位-姓名', 'Your name *'),
      f('global.inquiry.company.ph', '占位-公司', 'Company'),
      f('global.inquiry.email.ph', '占位-邮箱', 'Email *'),
      f('global.inquiry.product.ph', '占位-意向产品', 'Product of interest'),
      f('global.inquiry.message.ph', '占位-询单内容', 'Specifications, quantity, standard, lead time *'),
      f('global.inquiry.submit', '提交按钮', 'Submit'),
      f('global.inquiry.sending', '提交中', 'Sending...'),
      f('global.inquiry.success', '提交成功', 'Thank you! We will contact you shortly.'),
      f('global.inquiry.error', '提交失败', 'Failed to submit. Please try again.'),
    ],
  },
]

export const COMPANY_COPY_CARDS: CopyCard[] = [
  {
    title: '公司与联系信息',
    desc: '全站统一联系信息（Header/Footer/Contact/悬浮询单/结构化数据共用）。',
    fields: [
      f('company.email', '联系邮箱', 'sales@yqwiremesh.com'),
      f('company.phone', '联系电话', ''),
      f('company.hours', '营业时间', 'Mon-Sun 9:00-18:00'),
      f('company.address', '公司地址', 'No. 229, Chengnan Industrial Park, Anping County, Hebei, China'),
      f('company.markets', '主要市场', ''),
    ],
  },
  {
    title: '公司信息（GEO）',
    desc: '影响结构化数据与 AI 引用。',
    fields: [
      f('company.name', '公司法定名称', "Anping Yuanquan Metals Int'l Co., Ltd."),
      f('company.trading.name', '品牌/简称', 'YQ Wire Mesh'),
      f('company.certifications', '认证（逗号分隔）', ''),
      f('company.annual.capacity', '年产能', ''),
      f('company.factory.area', '工厂面积', ''),
      f('company.products', '主营产品', '', 'textarea', '', 2),
    ],
  },
]

export const HOME_SEO_FIELDS: CopyField[] = [
  f('seo.home.title', 'SEO 标题', "Anping Yuanquan Metals Int'l Co., Ltd. | Steel Grating & Galvanized Wire"),
  f('seo.home.description', 'SEO 描述', 'China-based manufacturer and exporter of steel grating and galvanized steel wire. Serving customers worldwide since 2005. ISO-certified quality, OEM/ODM support.', 'textarea', '', 3),
]

export const PRODUCT_COPY_CONFIG: CopyPanelConfig = {
  seo: [
    f('seo.products.title', 'SEO 标题', 'Products | Steel Grating & Wire Mesh - YQ Wire Mesh'),
    f('seo.products.description', 'SEO 描述', 'Browse our full product range: steel grating and galvanized steel wire. Custom sizes and specifications available.', 'textarea', '', 3),
  ],
  cards: [
    {
      title: '产品列表页',
      desc: '产品卡固定为 3 列、1:1 白底、16px 灰色标题、橙色 MORE；样式不提供可编辑项，避免前后台两套来源。',
      fields: [
        f('products.hero.kicker', '页面徽章', 'Product Range'),
        f('products.hero.title', '页面标题', 'Products'),
        f('products.hero.desc', '页面介绍', 'Explore our full range of metal grating and wire mesh solutions.', 'textarea'),
        f('products.categories.title', 'Categories 标题', 'Categories'),
        f('products.subcategories.title', 'Subcategories 标题', 'Subcategories'),
        f('products.empty', '空状态', 'No products listed yet. Contact us for details.'),
        f('products.all', '全部分类标签', 'All Products'),
        f('products.view', '卡片链接文字', 'View details →'),
      ],
    },
    {
      title: '分类页与详情页',
      fields: [
        f('productCategory.kicker', '分类页徽章', 'Product Category'),
        f('productCategory.specs.title', 'Specifications 标题', 'Specifications'),
        f('productCategory.explore.title', 'Explore 标题', 'Explore'),
        f('productCategory.factory.link', 'Factory 链接文字', 'Our Factory'),
        f('productCategory.about.link', 'About 链接文字', 'About YQ Wire Mesh'),
        f('productCategory.empty', '分类空状态', 'No products listed in this category yet. Contact us for available specifications and quotes.', 'textarea'),
        f('productCategory.notFound.title', '未找到标题', 'Category not found'),
        f('productCategory.notFound.desc', '未找到描述', 'The requested product category is not available.', 'textarea'),
        f('productCategory.notFound.back', '未找到返回按钮', 'Back to Products'),
        f('productDetail.title', '详情页兜底标题', 'Product'),
        f('productDetail.back', '详情页返回文字', '← Back to Products'),
        f('productDetail.specs.title', '详情页规格标题', 'Product Specifications'),
        f('productDetail.overview', '详情页正文标题', 'Product Overview'),
        f('productDetail.quote', '详情页询价按钮', 'Request a Quote'),
        f('productDetail.category', '详情页分类标签', 'Category'),
        f('productDetail.model', '详情页产品编码标签', 'Product'),
        f('productDetail.related', '相关产品标题', 'Related Products'),
        f('productDetail.group.structure', '规格分组：结构尺寸', 'Structure & Dimensions'),
        f('productDetail.group.material', '规格分组：材质表面', 'Material & Finish'),
        f('productDetail.group.performance', '规格分组：性能', 'Performance'),
        f('productDetail.group.packing', '规格分组：包装交付', 'Packaging & Delivery'),
        f('productDetail.group.other', '规格分组：其他', 'Other Specifications'),
      ],
    },
  ],
}
