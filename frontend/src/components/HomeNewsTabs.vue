<template>
  <div v-if="tabs.length" class="home-news-tabs">
    <div class="tabs-stage" :class="`count-${activeTab.images.length}`">
      <RouterLink
        v-for="(image, index) in activeTab.images"
        :key="image.url + index"
        :to="`/news/${activeTab.slug}`"
        class="news-image"
        :aria-label="`${activeTab.title} - image ${index + 1}`"
      >
        <img :src="image.url" :alt="image.alt || activeTab.title" :loading="index === 0 ? 'eager' : 'lazy'" />
      </RouterLink>
    </div>

    <div class="tab-list" role="tablist" aria-label="Featured news">
      <button
        v-for="(tab, index) in tabs"
        :key="tab.newsId"
        class="tab-button"
        :class="{ active: index === activeIndex }"
        role="tab"
        :aria-selected="index === activeIndex"
        @click="activeIndex = index"
      >
        {{ tab.title }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

interface HomeNewsImage {
  url: string
  alt?: string
}

interface HomeNewsTab {
  newsId: number
  title: string
  slug: string
  images: HomeNewsImage[]
}

const props = defineProps<{
  tabs: HomeNewsTab[]
}>()

const activeIndex = ref(0)

watch(
  () => props.tabs,
  () => {
    activeIndex.value = 0
  }
)

const activeTab = computed<HomeNewsTab>(() => {
  const list = props.tabs
  if (!list.length) {
    return { newsId: 0, title: '', slug: '', images: [] }
  }
  return list[Math.min(activeIndex.value, list.length - 1)]
})
</script>

<style scoped>
.home-news-tabs { width: 100%; }
.tabs-stage { display: grid; gap: 20px; align-items: stretch; }
.tabs-stage.count-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.tabs-stage.count-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.news-image { display: block; width: 100%; overflow: hidden; background: #eef1f4; }
.news-image img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .45s ease; }
.news-image:hover img { transform: scale(1.04); }
.tabs-stage.count-4 .news-image { aspect-ratio: 3 / 4; }
.tabs-stage.count-3 .news-image { aspect-ratio: 587 / 580; }
.tab-list { display: flex; align-items: stretch; margin-top: 0; background: rgba(0, 40, 86, .55); }
.tab-button { flex: 1 1 0; min-width: 0; border: 0; border-right: 1px solid rgba(255, 255, 255, .36); background: rgba(255, 255, 255, .18); color: #fff; padding: 16px 16px; font-size: 16px; line-height: 1.35; cursor: pointer; font-family: inherit; min-height: 82px; transition: background .25s ease, color .25s ease; }
.tab-button:last-child { border-right: 0; }
.tab-button.active { background: #fff; color: #00a2e9; font-weight: 600; }
.tab-button:hover:not(.active) { background: rgba(255, 255, 255, .3); }
@media (max-width: 1100px) {
  .tabs-stage { gap: 16px; }
  .tab-button { font-size: 14px; padding: 12px 8px; min-height: 68px; }
}
@media (max-width: 768px) {
  .tabs-stage.count-3, .tabs-stage.count-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .news-image { aspect-ratio: 3 / 4 !important; }
  .tabs-stage.count-3 .news-image:last-child { grid-column: 1 / -1; width: calc(50% - 6px); justify-self: center; }
  .tab-list { flex-wrap: wrap; background: transparent; gap: 6px; margin-top: 12px; }
  .tab-button { flex: 1 1 calc(50% - 3px); min-height: 54px; font-size: 13px; padding: 8px; background: rgba(0, 40, 86, .72); }
  .tab-button.active { flex-grow: 1; }
}
</style>

