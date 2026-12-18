<template>
  <div>
    <PublicHeader />
    <div class="container section" v-if="news">
      <RouterLink to="/news" class="back">{{ s("newsDetail.back", "← Back to News") }}</RouterLink>
      <article class="article">
        <h1>{{ news.title }}</h1>
        <div class="meta">
          <span class="cat">{{ news.category }}</span>
          <span>{{ formatDate(news.publishDate) }}</span>
          <span v-if="news.author" class="author">{{ s("newsDetail.authorPrefix", "By") }} {{ news.author }}</span>
        <span v-if="news.source" class="source">{{ s("newsDetail.sourcePrefix", "Source:") }} {{ news.source }}</span>
        </div>
        <div
          class="cover yq-zoom-bg"
          v-if="news.coverImageUrl"
          :style="{ '--yq-zoom-image': `url(${news.coverImageUrl})` }"
        ></div>
        <div class="body" v-html="news.content" />
      </article>
    </div>
    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { newsArticle } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'

const { data: settings } = useSsrData<Record<string, string>>("newsDetail.settings", async () => await api.settings.publicGet(), {})
const s = (k: string, fallback: string) => settings.value[k] || fallback
import { api } from '../../api'

const route = useRoute()

const { data: news } = useSsrData<any>(
  "newsDetail",
  async () => {
    try {
      return await api.news.get(route.params.newsSlug as string)
    } catch {
      return null
    }
  },
  null
)

// 数据驱动的结构化数据：SSR/CSR 下统一由 unhead 注入，新闻数据就绪后才产出。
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

function formatDate(d: string) { return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) }
</script>

<style scoped>
.section { padding: 32px 24px 72px; max-width: 800px; margin: 0 auto; box-sizing: border-box; }
.back { display: inline-block; color: var(--yq-red); text-decoration: none; font-size: 14px; margin-bottom: 16px; }
.article h1 { font-size: 28px; margin-bottom: 8px; line-height: 1.3; }
.meta { display: flex; gap: 16px; font-size: 13px; color: #888; margin-bottom: 24px; }
.cat { color: var(--yq-red); font-weight: 600; }
.author, .source { color: #888; }
.author { margin-right: 12px; }
.cover { height: 320px; background: var(--yq-gray-200); background-size: cover; background-position: center; border-radius: 6px; margin-bottom: 24px; }
.body { font-size: 15px; line-height: 1.8; color: #333; }
.body :deep(h2) { font-size: 20px; margin: 24px 0 12px; }
.body :deep(img) { max-width: 100%; border-radius: 4px; transform: scale(1); transition: transform 0.8s cubic-bezier(0.42, 0, 0.58, 1); }
.body :deep(img:hover) { transform: scale(1.2); }
@media (prefers-reduced-motion: reduce) {
  .body :deep(img) { transition: transform 0.8s cubic-bezier(0.42, 0, 0.58, 1) !important; }
  .body :deep(img:hover) { transform: scale(1.2); }
}
</style>
