<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="news?.title || s('newsDetail.title', 'News')"
      :crumbs="crumbs"
      :show-title="false"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band">
      <h1 v-if="!news" class="fallback-title">{{ s('newsDetail.title', 'News') }}</h1>
      <div v-if="!news" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <div v-else class="detail-layout">
        <article class="article">
          <div v-if="news.coverImageUrl" class="cover">
            <img :src="news.coverImageUrl" :alt="news.title" />
          </div>
          <h1>{{ news.title }}</h1>
          <div class="meta">
            <span>{{ formatDate(news.publishDate) }}</span>
            <span v-if="news.category"> · {{ news.category }}</span>
            <span v-if="news.author"> · {{ s('newsDetail.authorPrefix', 'By') }} {{ news.author }}</span>
            <span v-if="news.source"> · {{ s('newsDetail.sourcePrefix', 'Source:') }} {{ news.source }}</span>
          </div>
          <div class="body yq-prose" v-html="safeContent" />
          <RouterLink to="/news" class="back">{{ s('newsDetail.back', '← Back to News') }}</RouterLink>
        </article>

        <aside class="side">
          <div class="yq-side-card">
            <h3>{{ s('news.search.title', 'Search') }}</h3>
            <form class="yq-search" @submit.prevent="doSearch">
              <input v-model="keyword" type="search" :placeholder="s('news.search.placeholder', 'Search news...')" />
              <button type="submit" :aria-label="s('news.search.title', 'Search')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
              </button>
            </form>
          </div>
          <div class="yq-side-card">
            <h3>{{ s('news.popular.title', 'Popular Posts') }}</h3>
            <ul class="yq-side-list">
              <li v-for="n in popular" :key="n.id">
                <RouterLink :to="`/news/${n.slug}`">{{ n.title }}</RouterLink>
                <span class="yq-side-date">{{ formatDate(n.publishDate) }}</span>
              </li>
              <li v-if="!popular.length">{{ s('news.popular.empty', 'No posts yet.') }}</li>
            </ul>
          </div>
        </aside>
      </div>

      <section v-if="news && related.length" class="related">
        <div class="yq-section-head">
          <h2>{{ s('newsDetail.related', 'Related News') }}</h2>
          <RouterLink to="/news" class="yq-more">{{ s('news.hero.title', 'News & Insights') }} ›</RouterLink>
        </div>
        <div class="yq-grid-3">
          <RouterLink v-for="n in related" :key="n.id" :to="`/news/${n.slug}`" class="related-card">
            <div class="rc-thumb">
              <img v-if="n.coverImageUrl" :src="n.coverImageUrl" :alt="n.title" loading="lazy" />
            </div>
            <span class="rc-date">{{ formatDate(n.publishDate) }}</span>
            <h3>{{ n.title }}</h3>
          </RouterLink>
        </div>
      </section>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import { sanitizeHtml } from '../../utils/sanitize'
import { newsArticle } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const route = useRoute()
const router = useRouter()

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
const safeContent = computed(() => sanitizeHtml(news.value?.content))
const keyword = ref('')

const crumbs = computed(() => [
  { label: s('global.breadcrumb.home', 'Home'), to: '/' },
  { label: s('news.hero.title', 'News & Insights'), to: '/news' },
  { label: news.value?.title || s('newsDetail.title', 'News') },
])

const popular = computed(() =>
  [...allNews.value]
    .filter((n: any) => n.slug !== news.value?.slug)
    .sort((a: any, b: any) => (b.viewCount || 0) - (a.viewCount || 0))
    .slice(0, 5)
)
const related = computed(() =>
  allNews.value
    .filter((n: any) => n.slug !== news.value?.slug)
    .slice(0, 3)
)

function doSearch() {
  router.push({ path: '/news', query: keyword.value ? { q: keyword.value } : {} })
}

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

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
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
.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: 32px; align-items: start; }
.fallback-title { font-size: 24px; font-weight: 700; }
.article { min-width: 0; }
.cover { aspect-ratio: 16 / 9; overflow: hidden; background: var(--color-bg-card); margin-bottom: 20px; }
.cover img { width: 100%; height: 100%; object-fit: cover; }
.article h1 { font-size: 24px; font-weight: 400; line-height: 1.35; color: var(--color-accent); margin-bottom: 10px; }
.meta { font-size: 13px; color: var(--color-text-muted); margin-bottom: 20px; }
.body :deep(img) { max-width: 100%; height: auto; }
.back { display: inline-block; margin-top: 28px; font-size: 14px; color: var(--color-primary); }
.side { position: sticky; top: 130px; }
.related { margin-top: 48px; padding-top: 32px; border-top: 1px solid var(--color-border); }
.related-card { display: block; }
.rc-thumb { aspect-ratio: 16 / 10; background: var(--color-bg-card); overflow: hidden; }
.rc-thumb img { width: 100%; height: 100%; object-fit: cover; }
.rc-date { display: block; font-size: 12px; color: var(--color-text-muted); margin: 8px 0 4px; }
.related-card h3 { font-size: 16px; font-weight: 400; line-height: 1.4; color: var(--color-text-heading); }
@media (max-width: 900px) {
  .detail-layout { grid-template-columns: 1fr; }
  .side { position: static; }
}
</style>

