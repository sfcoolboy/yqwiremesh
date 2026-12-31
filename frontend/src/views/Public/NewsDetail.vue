<template>
  <div class="yq-main news-detail-page">
    <PublicHeader />

    <section v-if="showDetailHero" class="news-detail-banner">
      <img :src="detailImage" alt="" />
    </section>

    <nav class="news-path-bar" aria-label="Breadcrumb">
      <div class="yq-container">
        <ol class="news-path-list">
          <li><RouterLink to="/">{{ s('global.breadcrumb.home', 'Home') }}</RouterLink></li>
          <li><RouterLink to="/news">{{ s('global.header.nav.news', 'News') }}</RouterLink></li>
          <li v-if="news && news.category">
            <RouterLink :to="{ path: '/news', query: { category: news.category } }">{{ news.category }}</RouterLink>
          </li>
          <li v-if="news" class="is-current"><span aria-current="page">{{ news.title }}</span></li>
        </ol>
      </div>
    </nav>

    <section class="news-detail-warp">
      <div class="yq-container news-detail-main" :class="{ 'is-single': !showDetailPopular }">
        <div class="news-detail-left">
          <h1 v-if="!news" class="fallback-title">{{ s('newsDetail.title', 'News') }}</h1>
          <div v-if="!news" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
          <article v-else class="news-entry">
            <h1 class="news-entry-title">{{ news.title }}</h1>
            <div class="news-meta">
              <span v-if="news.category" class="news-meta-cat">{{ news.category }}</span>
              <time v-if="news.publishDate">{{ formatDate(news.publishDate) }}</time>
              <span v-if="news.source">{{ news.source }}</span>
              <span v-if="news.author">{{ news.author }}</span>
            </div>
            <div class="entry-body" v-html="safeContent" />
          </article>
        </div>

        <aside v-if="showDetailPopular" class="news-detail-right">
          <div class="news-post-title">{{ popularTitle }}</div>
          <ul class="news-post-aside">
            <li v-for="n in popular" :key="n.id" class="news-post-item">
              <RouterLink :to="`/news/${n.slug}`">
                <h2>{{ n.category || popularBarLabel }}</h2>
                <div class="item-img">
                  <img v-if="n.coverImageUrl && !failedImages[n.coverImageUrl]" :src="n.coverImageUrl" :alt="n.title" loading="lazy" @error="markImageError(n.coverImageUrl)" />
                  <span v-else class="item-img-placeholder" aria-hidden="true" />
                </div>
                <div class="item-info">
                  <p>{{ n.title }}</p>
                </div>
              </RouterLink>
            </li>
            <li v-if="!popular.length" class="news-post-empty">{{ popularEmptyText }}</li>
          </ul>
        </aside>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { sanitizeHtml } from '../../utils/sanitize'
import { newsArticle } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { NEWS_PAGE_DEFAULTS } from '../../composables/newsPageConfig'
import { api } from '../../api'

const route = useRoute()

const { data: settings } = useSsrData<Record<string, string>>(
  'newsDetail.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: news } = useSsrData<any>(
  'newsDetail',
  async () => {
    try {
      return await api.news.get(route.params.newsSlug as string)
    } catch {
      return null
    }
  },
  null
)
const { data: allNews } = useSsrData<any[]>(
  'newsDetail.all',
  async () => {
    try {
      return await api.news.list()
    } catch {
      return []
    }
  },
  []
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const sp = (key: keyof typeof NEWS_PAGE_DEFAULTS) => s(key, NEWS_PAGE_DEFAULTS[key])
const safeContent = computed(() => sanitizeHtml(news.value?.content))
const failedImages = ref<Record<string, boolean>>({})
function markImageError(url: string): void {
  if (url) failedImages.value[url] = true
}

const heroImage = computed(() => sp('news.page.hero.image'))
const detailImage = computed(() => {
  const custom = (settings.value['news.page.detail.image'] || '').trim()
  return custom || heroImage.value
})
const showDetailHero = computed(() => settings.value['news.page.detail.hero.visible'] !== 'false')
const showDetailPopular = computed(() => settings.value['news.page.detail.popular.visible'] !== 'false')
const popularTitle = computed(() => sp('news.page.popular.title'))
const popularEmptyText = computed(() => sp('news.page.popular.empty'))
const popularBarLabel = 'News | YQ Wire Mesh'

const popular = computed(() =>
  [...allNews.value]
    .filter((n: any) => n.isHot === true || n.hot === true)
    .sort((a: any, b: any) => {
      const diff = Number(a.hotSort || 0) - Number(b.hotSort || 0)
      if (diff !== 0) return diff
      return new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()
    })
    .slice(0, 3),
)

watch(
  () => route.params.newsSlug,
  async (slug, previous) => {
    if (!slug || slug === previous) return
    try {
      news.value = await api.news.get(String(slug))
    } catch {
      news.value = null
    }
  }
)

onMounted(async () => {
  try {
    settings.value = await api.settings.publicGet()
  } catch {
    return
  }
})

function formatDate(d: string) {
  if (!d) return ''
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

useHead({
  script: () =>
    news.value
      ? [
          {
            type: 'application/ld+json',
            innerHTML: JSON.stringify(newsArticle(news.value)),
          },
        ]
      : [],
})
</script>

<style scoped>
.news-detail-page { background: #fff; overflow-x: clip; }
.news-detail-page .yq-container { padding-left: 0; padding-right: 0; }

.news-detail-banner { width: 100%; height: 300px; overflow: hidden; background: #eef3f7; }
.news-detail-banner img { display: block; width: 100%; height: 100%; object-fit: cover; }

.news-path-bar { background: #efefef; padding: 11px 0; }
.news-path-list { margin: 0; padding: 0; list-style: none; font-size: 0; }
.news-path-list li { display: inline; letter-spacing: 0; }
.news-path-list li,
.news-path-list li a,
.news-path-list li span { color: #ff9055; font-size: 18px; line-height: 38px; text-decoration: none; }
.news-path-list li:first-child,
.news-path-list li:first-child a { color: #202020; }
.news-path-list li + li::before { position: relative; margin: 0 5px; content: '>'; vertical-align: baseline; font-size: 18px; line-height: 38px; color: #ff9055; }
.news-path-list li a:hover { text-decoration: underline; }

.news-detail-warp { background: #fff; }
.news-detail-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  padding-top: 60px;
  padding-bottom: 100px;
}
.news-detail-left { width: 58%; min-width: 0; }
.news-detail-right { width: 37%; min-width: 0; }
.news-detail-main.is-single .news-detail-left { width: 100%; }
.fallback-title { font-size: 24px; font-weight: 600; color: #202020; }

.news-entry { padding: 15px 0; color: #666; min-width: 0; }
.news-entry-title {
  margin: 0 0 10px;
  font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif;
  font-size: 24px;
  line-height: 1.35;
  font-weight: 600;
  color: #ff9055;
  text-align: center;
}
.news-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px 14px;
  margin-bottom: 18px;
  font-size: 15px;
  line-height: 1.6;
  color: #797979;
  text-align: center;
}
.news-meta-cat { color: #202020; }
.entry-body { color: #666; }
.entry-body :deep(p) { margin: 0; padding: 8px 0; font-size: 16px; line-height: 1.8; }
.entry-body :deep(a) { color: #0030FF; }
.entry-body :deep(table) { margin-bottom: 20px; width: 100%; border-collapse: collapse; border-spacing: 0; }
.entry-body :deep(th),
.entry-body :deep(td) { padding: 0 15px; height: 30px; border: 1px solid #ccc; background: #fbfbfb; color: #666; text-align: left; font-size: 12px; line-height: 1.5; }
.entry-body :deep(th) { background: #eee; font-size: 12px; }
.entry-body :deep(td p),
.entry-body :deep(th p) { margin: 0; padding: 5px; color: #666; font-size: 12px; line-height: 1.3; }
.entry-body :deep(img) { max-width: 100%; height: auto; }
.entry-body :deep(h2) { font-size: 24px; line-height: 1.35; margin: 18px 0 8px; color: #333; }
.entry-body :deep(h3) { font-size: 18px; line-height: 1.4; margin: 14px 0 6px; color: #333; }
.entry-body :deep(ul),
.entry-body :deep(ol) { margin: 8px 0; padding-left: 24px; }
.entry-body :deep(li) { padding: 4px 0; font-size: 16px; line-height: 1.8; }
.entry-body :deep(blockquote) { margin: 12px 0; padding: 8px 16px; border-left: 3px solid #ff9055; background: #f7f7f7; color: #666; }

.news-post-title {
  font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif;
  font-size: 37px;
  line-height: 1.5;
  font-weight: 600;
  color: #202020;
  margin-bottom: 20px;
}
.news-post-aside {
  margin: 0;
  padding: 20px;
  background: #f1f1f1;
  list-style: none;
}
.news-post-item + .news-post-item { margin-top: 21px; }
.news-post-item > a { display: block; position: relative; text-decoration: none; }
.news-post-item h2 {
  margin: 0;
  padding: 2px 5px;
  font-size: 18px;
  line-height: 1.5;
  font-weight: 400;
  color: #fff;
  text-align: center;
  background: #0198eb;
}
.news-post-item .item-img {
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: #fff;
}
.news-post-item .item-img img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .35s;
}
.news-post-item > a:hover .item-img img { transform: scale(1.1); }
.item-img-placeholder { display: block; width: 100%; height: 100%; background: linear-gradient(135deg, #dbe7f1, #b9d2e6); }
.news-post-item .item-info {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 8px 7%;
  box-sizing: border-box;
  z-index: 9;
  background: rgba(0, 17, 37, .67);
}
.news-post-item .item-info p {
  margin: 0;
  font-size: 18px;
  line-height: 1.35;
  color: #ff9055;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.news-post-empty { color: #888; font-size: 14px; }

@media (max-width: 900px) {
  .news-detail-main { flex-direction: column; padding-top: 60px; padding-bottom: 100px; }
  .news-detail-left, .news-detail-right { width: 100%; }
  .news-detail-right { margin-top: 50px; }
  .news-post-title { font-size: 28px; }
  .news-post-aside { padding: 10px; }
  .news-post-item .item-info { padding: 6px 4%; }
  .news-post-item .item-info p { font-size: 16px; }
}
@media (max-width: 650px) {
  .news-detail-banner { height: 240px; }
  .news-path-list li,
  .news-path-list li a,
  .news-path-list li span,
  .news-path-list li + li::before { font-size: 12px; }
  .news-path-list li { padding-left: 5px; }
  .news-path-list li + li::before { margin-right: 5px; }
  .news-detail-main { padding-top: 40px; padding-bottom: 60px; }
  .news-detail-right { margin-top: 40px; }
  .news-entry-title { font-size: 20px; }
  .news-meta { font-size: 13px; gap: 4px 10px; }
}
</style>
