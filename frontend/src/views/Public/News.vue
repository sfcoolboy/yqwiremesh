<template>
  <div class="yq-main news-page">
    <PublicHeader />

    <section v-if="showHero" class="news-hero" :style="{ backgroundImage: `url(${heroImage})` }">
      <div class="news-hero-overlay" />
      <div class="yq-container news-hero-inner">
        <span class="news-hero-kicker">{{ s('global.header.nav.news', 'News') }}</span>
        <h1 class="news-hero-title">{{ heroTitle }}</h1>
        <p class="news-hero-desc">{{ heroDesc }}</p>
        <form class="news-hero-search" role="search" @submit.prevent="submitSearch">
          <input
            v-model="keywordInput"
            type="search"
            :placeholder="searchPlaceholder"
            :aria-label="searchPlaceholder"
          />
          <button type="submit">{{ searchButtonLabel }}</button>
        </form>
      </div>
    </section>
    <h1 v-else class="news-sr-only">{{ heroTitle }}</h1>

    <section v-if="showFilter" class="news-filter-bar">
      <div class="yq-container news-filter-inner">
        <div class="news-filter-left">
          <select v-model="categoryInput" class="news-select" aria-label="News category">
            <option value="">{{ filterAllLabel }}</option>
            <option v-for="c in newsCategories" :key="c.id" :value="c.nameEn">{{ c.nameEn }}</option>
          </select>
        </div>
        <button type="button" class="news-submit" @click="submitFilter">{{ submitLabel }}</button>
      </div>
    </section>

    <section v-if="showRecent || showPopular" class="news-post-warp" :class="{ 'is-single': !showRecent || !showPopular }">
      <div class="yq-container news-post-main">
        <div v-if="showRecent" class="news-post-left">
          <div class="news-post-title">{{ recentTitle }}</div>
          <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
          <template v-else>
            <ul v-if="pagedNews.length" class="news-post-list">
              <li v-for="n in pagedNews" :key="n.id" class="news-post-slide">
                <RouterLink :to="`/news/${n.slug}`">
                  <div class="item-img">
                    <img v-if="n.coverImageUrl && !failedImages[n.coverImageUrl]" :src="n.coverImageUrl" :alt="n.title" loading="lazy" @error="markImageError(n.coverImageUrl)" />
                    <span v-else class="item-img-placeholder" aria-hidden="true" />
                  </div>
                  <div class="item-info">
                    <time>{{ formatDate(n.publishDate) }}</time>
                    <h2>{{ n.title }}</h2>
                    <p v-if="n.summary">{{ n.summary }}</p>
                    <span class="learn-more">{{ s('global.readMore', 'Learn more') }}<em aria-hidden="true">▸</em></span>
                  </div>
                </RouterLink>
              </li>
            </ul>
            <div v-else class="yq-empty">{{ emptyText }}</div>
          </template>
        </div>

        <aside v-if="showPopular" class="news-post-right">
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
      <div v-if="showRecent" class="yq-container news-pagination-wrap">
        <PublicPagination v-if="!loading && filtered.length" variant="news" :page="page" :pages="pages" @change="goPage" />
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import PublicPagination from '../../components/PublicPagination.vue'
import { useSsrData } from '../../composables/useSsrData'
import { NEWS_PAGE_DEFAULTS } from '../../composables/newsPageConfig'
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
  {},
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
  [],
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
  [],
)

const route = useRoute()
const router = useRouter()
const s = (key: string, fallback: string) => settings.value[key] || fallback
const sp = (key: keyof typeof NEWS_PAGE_DEFAULTS) => s(key, NEWS_PAGE_DEFAULTS[key])
const visible = (key: string) => settings.value[key] !== 'false'
const showHero = computed(() => visible('news.page.hero.visible'))
const showFilter = computed(() => visible('news.page.filter.visible'))
const showRecent = computed(() => visible('news.page.recent.visible'))
const showPopular = computed(() => visible('news.page.popular.visible'))

const heroImage = computed(() => sp('news.page.hero.image'))
const heroTitle = computed(() => sp('news.page.hero.title'))
const heroDesc = computed(() => sp('news.page.hero.desc'))
const searchPlaceholder = computed(() => sp('news.page.search.placeholder'))
const searchButtonLabel = computed(() => sp('news.page.search.buttonLabel'))
const recentTitle = computed(() => sp('news.page.recent.title'))
const popularTitle = computed(() => sp('news.page.popular.title'))
const filterAllLabel = computed(() => sp('news.page.filter.allLabel'))
const submitLabel = computed(() => sp('news.page.filter.submitLabel'))
const emptyText = computed(() => sp('news.page.empty'))
const popularEmptyText = computed(() => sp('news.page.popular.empty'))
const popularBarLabel = 'News | YQ Wire Mesh'

const failedImages = ref<Record<string, boolean>>({})
function markImageError(url: string): void {
  if (url) failedImages.value[url] = true
}

const PAGE_SIZE = 12
const categoryInput = ref(typeof route.query.category === 'string' ? route.query.category : '')
const appliedCategory = ref(categoryInput.value)
const keywordInput = ref(typeof route.query.q === 'string' ? route.query.q : '')
const appliedKeyword = ref(keywordInput.value)
const page = ref(Math.max(1, Number(route.query.page) || 1))

const sortedNews = computed(() =>
  [...allNews.value].sort((a: any, b: any) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()),
)

const filtered = computed(() => {
  let list = sortedNews.value
  if (appliedCategory.value) list = list.filter((n: any) => n.category === appliedCategory.value)
  const kw = appliedKeyword.value.trim().toLowerCase()
  if (kw) {
    list = list.filter(
      (n: any) =>
        String(n.title || '').toLowerCase().includes(kw) ||
        String(n.summary || '').toLowerCase().includes(kw),
    )
  }
  return list
})

const popular = computed(() =>
  sortedNews.value
    .filter((n: any) => n.isHot === true || n.hot === true)
    .sort((a: any, b: any) => {
      const diff = Number(a.hotSort || 0) - Number(b.hotSort || 0)
      if (diff !== 0) return diff
      return new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()
    })
    .slice(0, 3),
)

const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const pagedNews = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filtered.value.slice(start, start + PAGE_SIZE)
})

function syncUrl(): void {
  const query: Record<string, string> = {}
  if (appliedCategory.value) query.category = appliedCategory.value
  if (appliedKeyword.value.trim()) query.q = appliedKeyword.value.trim()
  if (page.value > 1) query.page = String(page.value)
  router.replace({ path: '/news', query }).catch(() => {})
}

function submitFilter(): void {
  appliedCategory.value = categoryInput.value
  appliedKeyword.value = keywordInput.value
  page.value = 1
  syncUrl()
}

function submitSearch(): void {
  appliedCategory.value = categoryInput.value
  appliedKeyword.value = keywordInput.value
  page.value = 1
  syncUrl()
}

function goPage(target: number): void {
  if (target < 1 || target > pages.value) return
  page.value = target
  syncUrl()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(() => route.query, (q) => {
  if (route.path !== '/news') return
  const cat = typeof q.category === 'string' ? q.category : ''
  const kw = typeof q.q === 'string' ? q.q : ''
  if (cat !== appliedCategory.value || kw !== appliedKeyword.value) {
    categoryInput.value = cat
    appliedCategory.value = cat
    keywordInput.value = kw
    appliedKeyword.value = kw
    page.value = 1
  }
})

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
  const yy = String(dt.getFullYear()).slice(-2)
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

useHead({
  title: () => s('seo.news.title', NEWS_PAGE_DEFAULTS['seo.news.title']),
  meta: () => [{ name: 'description', content: s('seo.news.description', NEWS_PAGE_DEFAULTS['seo.news.description']) }],
})
</script>

<style scoped>
.news-page { background: #fff; overflow-x: clip; }
.news-page .yq-container { padding-left: 0; padding-right: 0; }

.news-hero {
  position: relative;
  min-height: 471px;
  background-color: #0a3f75;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  color: #fff;
}
.news-hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(4, 28, 54, .62) 0%, rgba(4, 28, 54, .52) 100%);
}
.news-hero-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  min-height: 471px;
  padding-top: 40px;
  padding-bottom: 40px;
  box-sizing: border-box;
}
.news-hero-kicker {
  font-size: 14px;
  letter-spacing: .16em;
  text-transform: uppercase;
  color: #ff9055;
  margin-bottom: 12px;
}
.news-hero-title {
  margin: 0;
  font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif;
  font-size: 42px;
  line-height: 1.2;
  font-weight: 600;
  color: #fff;
}
.news-hero-desc {
  margin: 14px 0 0;
  max-width: 720px;
  font-size: 18px;
  line-height: 1.6;
  color: rgba(255, 255, 255, .9);
}
.news-hero-search {
  display: flex;
  width: 560px;
  max-width: 100%;
  margin-top: 26px;
  background: #fff;
  border-radius: 0;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .18);
}
.news-hero-search input {
  flex: 1;
  min-width: 0;
  height: 46px;
  padding: 0 18px;
  border: 0;
  outline: none;
  font-size: 15px;
  color: #202020;
  background: transparent;
}
.news-hero-search button {
  flex: none;
  height: 46px;
  padding: 0 26px;
  border: 0;
  background: #00A2E9;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background .25s ease;
}
.news-hero-search button:hover { background: #008fd0; }

.news-filter-bar {
  border-bottom: 1px solid #e6e6e6;
  background: #fff;
}
.news-filter-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-top: 24px;
  padding-bottom: 24px;
}
.news-filter-left { flex: 1; min-width: 0; }
.news-select {
  width: 100%;
  max-width: 420px;
  height: 38px;
  padding: 0 14px;
  border: 1px solid #ccc;
  background: #fff;
  color: #333;
  font-size: 16px;
  border-radius: 0;
  outline: none;
}
.news-submit {
  flex: none;
  min-width: 96px;
  height: 38px;
  padding: 0 20px;
  border: 1px solid #00A2E9;
  background: #00A2E9;
  color: #fff;
  font-size: 16px;
  font-weight: 400;
  cursor: pointer;
  border-radius: 0;
  transition: background .25s ease, border-color .25s ease;
}
.news-submit:hover { background: #008fd0; border-color: #008fd0; }

.news-post-warp { background: #fff; }
.news-post-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  padding-top: 60px;
  padding-bottom: 100px;
}
.news-post-left { width: 58%; min-width: 0; }
.news-post-right { width: 37%; min-width: 0; }
.news-post-title {
  font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif;
  font-size: 37px;
  line-height: 1.5;
  font-weight: 600;
  color: #202020;
  margin-bottom: 20px;
}

.news-post-list { margin: 0; padding: 0; list-style: none; }
.news-post-slide + .news-post-slide { margin-top: 25px; }
.news-post-slide > a {
  display: flex;
  flex-wrap: wrap;
  border: 2px solid #e6e6e6;
  background: #fff;
  text-decoration: none;
  transition: all .3s ease-in-out;
}
.news-post-slide .item-img {
  width: 58%;
  flex: none;
  aspect-ratio: 3 / 2;
  overflow: hidden;
  background: #f1f1f1;
}
.news-post-slide .item-img img,
.news-post-item .item-img img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .35s;
}
.news-post-slide > a:hover .item-img img,
.news-post-item > a:hover .item-img img { transform: scale(1.1); }
.item-img-placeholder { display: block; width: 100%; height: 100%; background: linear-gradient(135deg, #dbe7f1, #b9d2e6); }
.news-post-slide .item-info {
  width: 42%;
  min-width: 0;
  padding: 15px 2% 42px 4%;
  position: relative;
  box-sizing: border-box;
}
.news-post-slide time {
  display: block;
  font-size: 17px;
  line-height: 1.5;
  color: #898989;
  text-align: right;
}
.news-post-slide h2 {
  margin: 12px 0 15px;
  font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif;
  font-size: 21px;
  line-height: 1.4;
  font-weight: 600;
  color: #000;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.news-post-slide p {
  margin: 0;
  font-size: 17px;
  line-height: 1.2;
  color: #898989;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.news-post-slide .learn-more {
  display: block;
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 8px 15px;
  box-sizing: border-box;
  font-size: 17px;
  line-height: 1.5;
  color: #ff9055;
  text-align: right;
}
.news-post-slide .learn-more em {
  font-style: normal;
  font-size: 12px;
  margin-left: 14px;
  vertical-align: 1px;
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

.news-pagination-wrap { padding-bottom: 40px; }

@media (max-width: 900px) {
  .news-post-main { flex-direction: column; padding-top: 60px; padding-bottom: 100px; }
  .news-post-left, .news-post-right { width: 100%; }
  .news-post-right { margin-top: 50px; }
  .news-post-slide > a { flex-direction: column; }
  .news-post-slide .item-img { width: 100%; }
  .news-post-slide .item-info { width: 100%; padding: 10px 2% 35px; }
  .news-post-slide time { font-size: 14px; }
  .news-post-slide h2 { font-size: 18px; margin: 10px 0; line-height: 1.4; }
  .news-post-slide p { font-size: 14px; }
  .news-post-slide .learn-more { font-size: 14px; padding: 6px 15px; }
  .news-post-aside { padding: 10px; }
  .news-post-item .item-info { padding: 6px 4%; }
  .news-post-item .item-info p { font-size: 16px; }
  .news-post-title { font-size: 28px; }
}
@media (max-width: 650px) {
  .news-hero { min-height: 240px; }
  .news-hero-inner { min-height: 240px; padding-top: 24px; padding-bottom: 24px; }
  .news-hero-kicker { font-size: 11px; margin-bottom: 6px; }
  .news-hero-title { font-size: 26px; }
  .news-hero-desc { font-size: 13px; margin-top: 8px; }
  .news-hero-search { margin-top: 12px; }
  .news-hero-search input, .news-hero-search button { height: 38px; font-size: 13px; }
  .news-hero-search button { padding: 0 16px; }
  .news-filter-inner { flex-direction: column; align-items: stretch; gap: 12px; padding-top: 16px; padding-bottom: 16px; }
  .news-select { max-width: none; }
  .news-submit { width: 100%; }
  .news-post-main { padding-top: 40px; padding-bottom: 60px; }
  .news-post-right { margin-top: 40px; }
}
.news-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.news-post-warp.is-single .news-post-left,
.news-post-warp.is-single .news-post-right { width: 100%; }
.news-post-warp.is-single .news-post-right { margin-top: 0; }
</style>
