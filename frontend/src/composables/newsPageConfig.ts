export interface NewsPageField {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'textarea' | 'url'
  rows?: number
  hint?: string
}

export interface NewsPageGroup {
  key: string
  title: string
  desc?: string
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
  'seo.news.title': 'News & Insights | Industry Updates - YQ Wire Mesh',
  'seo.news.description':
    'Latest company news, industry trends, and exhibition highlights from Anping Yuanquan Metals.',
}

export const NEWS_PAGE_GROUPS: NewsPageGroup[] = [
  {
    key: 'hero',
    title: '列表页头图与搜索区',
    desc: '列表页顶部全宽头图区：背景图 + 标题/描述 + 搜索区；前台实测桌面显示高约 471px、移动端约 240px，全宽铺满裁切。',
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
    key: 'detail',
    title: '详情页头图',
    desc: '详情页顶部全宽头图只显示图片，不叠加文字；前台实测桌面显示高 300px、移动端 240px，全宽铺满裁切。',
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
    key: 'list',
    title: '列表栏目与筛选文案',
    desc: 'Recent Posts / Popular Posts 标题、左侧筛选默认项（News）与右侧 Submit 按钮文字。',
    fields: [
      { key: 'news.page.recent.title', label: 'Recent Posts 标题', placeholder: 'Recent Posts' },
      { key: 'news.page.popular.title', label: 'Popular Posts 标题', placeholder: 'Popular Posts' },
      { key: 'news.page.filter.allLabel', label: '筛选默认项（全部新闻）', placeholder: 'News' },
      { key: 'news.page.filter.submitLabel', label: '筛选提交按钮文字', placeholder: 'Submit' },
    ],
  },
  {
    key: 'empty',
    title: '空状态与 SEO',
    desc: '无新闻/无热点提示，以及 News 列表页 SEO 标题与描述。',
    fields: [
      { key: 'news.page.empty', label: '列表空状态文案', placeholder: 'No news articles found.' },
      { key: 'news.page.popular.empty', label: '热点空状态文案', placeholder: 'No posts yet.' },
      { key: 'seo.news.title', label: 'SEO 标题', placeholder: NEWS_PAGE_DEFAULTS['seo.news.title'] },
      { key: 'seo.news.description', label: 'SEO 描述', type: 'textarea', rows: 3, placeholder: NEWS_PAGE_DEFAULTS['seo.news.description'] },
    ],
  },
]

export const NEWS_PAGE_EDITABLE_KEYS: string[] = NEWS_PAGE_GROUPS.flatMap((group) => group.fields.map((field) => field.key))

export function newsPageDefaults(): Record<string, string> {
  return { ...NEWS_PAGE_DEFAULTS }
}
