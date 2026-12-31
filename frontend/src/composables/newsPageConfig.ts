export interface NewsPageField {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'textarea' | 'url'
  rows?: number
  hint?: string
}

export interface NewsVisibleSwitch {
  key: string
  label: string
}

export interface NewsPageGroup {
  key: string
  title: string
  desc?: string
  visibleSwitches?: NewsVisibleSwitch[]
  fields: NewsPageField[]
}

export const NEWS_DEFAULT_HERO_IMAGE = '/images/about/about-banner.jpg'
export const NEWS_DEFAULT_DETAIL_IMAGE = ''

export const NEWS_PAGE_DEFAULTS: Record<string, string> = {
  'news.page.hero.image': NEWS_DEFAULT_HERO_IMAGE,
  'news.page.detail.image': NEWS_DEFAULT_DETAIL_IMAGE,
  'news.page.hero.title': 'News & Insights',
  'news.page.hero.desc': 'Company updates, industry trends, and exhibition highlights.',
  'news.page.search.placeholder': 'Search news...',
  'news.page.search.buttonLabel': 'Search',
  'news.page.recent.title': 'Recent Posts',
  'news.page.popular.title': 'Popular Posts',
  'news.page.filter.allLabel': 'News',
  'news.page.filter.submitLabel': 'Submit',
  'news.page.empty': 'No news articles found.',
  'news.page.popular.empty': 'No posts yet.',
  'news.page.hero.visible': 'true',
  'news.page.filter.visible': 'true',
  'news.page.recent.visible': 'true',
  'news.page.popular.visible': 'true',
  'news.page.detail.hero.visible': 'true',
  'news.page.detail.popular.visible': 'true',
  'seo.news.title': 'News & Insights | Industry Updates - YQ Wire Mesh',
  'seo.news.description':
    'Latest company news, industry trends, and exhibition highlights from Anping Yuanquan Metals.',
}

export const NEWS_PAGE_GROUPS: NewsPageGroup[] = [
  {
    key: 'hero',
    title: '列表页头图与搜索区',
    desc: '列表页顶部全宽头图区：背景图 + 标题/描述 + 搜索区；前台实测桌面显示高约 471px、移动端约 240px，全宽铺满裁切。关闭「前台显示」后整块隐藏（页面保留视觉隐藏 H1 供 SEO/无障碍使用）。',
    visibleSwitches: [{ key: 'news.page.hero.visible', label: '前台显示' }],
    fields: [
      {
        key: 'news.page.hero.image',
        label: '列表页头图',
        type: 'url',
        placeholder: NEWS_DEFAULT_HERO_IMAGE,
        hint: '建议 1920×630 以上横向图；全宽铺满裁切（桌面高约 471px、移动端约 240px），标题/描述/搜索框叠加在图上，主体请居中、避免被裁切。留空使用默认图。',
      },
      { key: 'news.page.hero.title', label: '头图标题', placeholder: 'News & Insights' },
      { key: 'news.page.hero.desc', label: '头图描述', type: 'textarea', rows: 2, placeholder: NEWS_PAGE_DEFAULTS['news.page.hero.desc'] },
      { key: 'news.page.search.placeholder', label: '搜索框占位文字', placeholder: 'Search news...' },
      { key: 'news.page.search.buttonLabel', label: '搜索按钮文字', placeholder: 'Search' },
    ],
  },
  {
    key: 'filter',
    title: '筛选区',
    desc: '列表页筛选行：左侧类目下拉（News + 全部新闻类目）与右侧 Submit 按钮；头图区搜索框不受此开关影响。',
    visibleSwitches: [{ key: 'news.page.filter.visible', label: '前台显示' }],
    fields: [
      { key: 'news.page.filter.allLabel', label: '筛选默认项（全部新闻）', placeholder: 'News' },
      { key: 'news.page.filter.submitLabel', label: '筛选提交按钮文字', placeholder: 'Submit' },
    ],
  },
  {
    key: 'recent',
    title: 'Recent Posts 列表',
    desc: '列表左栏新闻卡片与分页；关闭后若 Popular Posts 仍显示则单栏铺满；两者都关闭时内容主区隐藏。',
    visibleSwitches: [{ key: 'news.page.recent.visible', label: '前台显示' }],
    fields: [
      { key: 'news.page.recent.title', label: 'Recent Posts 标题', placeholder: 'Recent Posts' },
    ],
  },
  {
    key: 'popular',
    title: 'Popular Posts',
    desc: '热点新闻栏（最多 3 条，按热点排序升序、同值按发布时间倒序）；列表页右栏与详情页右栏可分别开关，栏目标题与空状态文案共用。',
    visibleSwitches: [
      { key: 'news.page.popular.visible', label: '列表页显示' },
      { key: 'news.page.detail.popular.visible', label: '详情页显示' },
    ],
    fields: [
      { key: 'news.page.popular.title', label: 'Popular Posts 标题', placeholder: 'Popular Posts' },
      { key: 'news.page.popular.empty', label: '热点空状态文案', placeholder: 'No posts yet.' },
    ],
  },
  {
    key: 'detail',
    title: '详情页头图',
    desc: '详情页顶部全宽头图只显示图片，不叠加文字；前台实测桌面显示高 300px、移动端 240px，全宽铺满裁切。关闭后隐藏头图，面包屑与正文仍显示。',
    visibleSwitches: [{ key: 'news.page.detail.hero.visible', label: '前台显示' }],
    fields: [
      {
        key: 'news.page.detail.image',
        label: '详情页头图',
        type: 'url',
        placeholder: '留空 = 复用列表页头图',
        hint: '建议 1920×360 以上横向图；全宽铺满裁切（桌面高 300px、移动端 240px），主体居中。留空或恢复默认时复用列表页头图。',
      },
    ],
  },
  {
    key: 'empty',
    title: '空状态与 SEO',
    desc: '无新闻提示，以及 News 列表页 SEO 标题与描述。',
    fields: [
      { key: 'news.page.empty', label: '列表空状态文案', placeholder: 'No news articles found.' },
      { key: 'seo.news.title', label: 'SEO 标题', placeholder: NEWS_PAGE_DEFAULTS['seo.news.title'] },
      { key: 'seo.news.description', label: 'SEO 描述', type: 'textarea', rows: 3, placeholder: NEWS_PAGE_DEFAULTS['seo.news.description'] },
    ],
  },
]

export const NEWS_PAGE_EDITABLE_KEYS: string[] = NEWS_PAGE_GROUPS.flatMap((group) => [
  ...(group.visibleSwitches || []).map((item) => item.key),
  ...group.fields.map((field) => field.key),
])

export function newsPageDefaults(): Record<string, string> {
  return { ...NEWS_PAGE_DEFAULTS }
}
