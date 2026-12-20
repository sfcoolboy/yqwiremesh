<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="s('news.hero.title', 'News & Insights')"
      :desc="s('news.hero.desc', 'Company updates, industry trends, and exhibition highlights.')"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <div v-else class="news-layout">
        <div class="news-main">
          <div class="yq-tabs news-tabs">
            <button :class="{ active: filter === 'All' }" @click="setFilter('All')">{{ s('news.all', 'All') }}</button>
            <button v-for="c in newsCategories" :key="c.id" :class="{ active: filter === c.nameEn }" @click="setFilter(c.nameEn)">{{ c.nameEn }}</button>
          </div>

          <div v-if="pagedNews.length" class="news-list">
            <RouterLink v-for="n in pagedNews" :key="n.id" :to="`/news/${n.slug}`" class="yq-news-card">
              <div class="thumb">
                <img v-if="n.coverImageUrl" :src="n.coverImageUrl" :alt="n.title" loading="lazy" />
              </div>
              <div class="body">
                <span class="date">{{ formatDate(n.publishDate) }}<template v-if="n.category"> · {{ n.category }}</template></span>
                <h3 class="title">{{ n.title }}</h3>
                <p v-if="n.summary" class="excerpt">{{ n.summary }}</p>
                <span class="more">{{ s('global.readMore', 'Read more') }} ›</span>
              </div>
            </RouterLink>
          </div>
          <div v-else class="yq-empty">{{ s('news.empty', 'No news articles found.') }}</div>

          <PublicPagination v-if="filtered.length" :page="page" :pages="pages" @change="goPage" />
        </div>

        <aside class="news-side">
          <div class="yq-side-card">
            <h3>{{ s('news.search.title', 'Search') }}</h3>
            <form class="yq-search" @submit.prevent>
              <input v-model="keyword" type="search" :placeholder="s('news.search.placeholder', 'Search news...')" @input="page = 1" />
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
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import PublicPagination from '../../components/PublicPagination.vue'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const { data: settings } = useSsrData<Record<string, string>>(
  'news.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: allNews, loading } = useSsrData<any[]>(
  'news.list',
  async () => {
    try {
      return await api.news.list()
    } catch {
      return []
    }
  },
  []
)
const { data: newsCategories } = useSsrData<any[]>(
  'news.categories',
  async () => {
    try {
      return await api.categories.listByType('NEWS')
    } catch {
      return []
    }
  },
  []
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const route = useRoute()
const filter = ref('All')
const keyword = ref(typeof route.query.q === 'string' ? route.query.q : '')
const page = ref(1)
const PAGE_SIZE = 8

const popular = computed(() =>
  [...allNews.value]
    .sort((a: any, b: any) => (b.viewCount || 0) - (a.viewCount || 0))
    .slice(0, 5)
)

const filtered = computed(() => {
  let list = allNews.value
  if (filter.value !== 'All') list = list.filter((n: any) => n.category === filter.value)
  const kw = keyword.value.trim().toLowerCase()
  if (kw) {
    list = list.filter(
      (n: any) =>
        String(n.title || '').toLowerCase().includes(kw) ||
        String(n.summary || '').toLowerCase().includes(kw)
    )
  }
  return list
})
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const pagedNews = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filtered.value.slice(start, start + PAGE_SIZE)
})

function setFilter(value: string) {
  filter.value = value
  page.value = 1
}
function goPage(target: number) {
  if (target < 1 || target > pages.value) return
  page.value = target
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

useHead({
  title: () => s('seo.news.title', 'News & Insights | Industry Updates - YQ Wire Mesh'),
  meta: () => [{ name: 'description', content: s('seo.news.description', 'Latest company news, industry trends, and exhibition highlights from Anping Yuanquan Metals.') }],
})
</script>

<style scoped>
.news-layout { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: 32px; align-items: start; }
.news-main { min-width: 0; }
.news-tabs { justify-content: flex-start; margin-top: 0; }
.news-tabs button { font-size: 13px; padding: 6px 14px; }
.news-list { border-top: 1px solid var(--color-border); }
.news-side { position: sticky; top: 130px; }
@media (max-width: 900px) {
  .news-layout { grid-template-columns: 1fr; }
  .news-side { position: static; }
}
</style>
