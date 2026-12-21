<template>
  <div class="news-grid">
    <article v-for="item in items" :key="item.id" class="news-card">
      <RouterLink :to="`/news/${item.slug}`" class="thumb" :aria-label="item.title">
        <img v-if="item.cover" :src="item.cover" :alt="item.title" loading="lazy" />
        <span v-else class="thumb-empty">{{ item.title }}</span>
      </RouterLink>
      <div class="info">
        <h3><RouterLink :to="`/news/${item.slug}`">{{ item.title }}</RouterLink></h3>
        <div class="meta">
          <time>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18M8 3v4M16 3v4" />
            </svg>
            {{ item.date }}
          </time>
          <RouterLink :to="`/news/${item.slug}`" class="more">{{ learnMore }}</RouterLink>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'

export interface HomeNewsCard {
  id: number
  slug: string
  title: string
  cover: string
  date: string
}

withDefaults(defineProps<{ items: HomeNewsCard[]; learnMore?: string }>(), {
  learnMore: 'Learn More',
})
</script>

<style scoped>
.news-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px 2%; }
.news-card { display: flex; flex-direction: column; background: #fff; border: 1px solid #c7c7c7; box-shadow: 0 11px 13px rgba(0, 0, 0, .08); }
.thumb { display: block; position: relative; overflow: hidden; aspect-ratio: 16 / 9; background: #eef1f3; text-decoration: none; }
.thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .35s ease; }
.news-card:hover .thumb img { transform: scale(1.1); }
.thumb-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; font-size: 18px; color: #55606b; text-align: center; }
.info { padding: 25px 6% 55px; display: flex; flex-direction: column; flex: 1; }
.info h3 { margin: 0; font-size: 24px; line-height: 1.35; font-weight: 400; color: #000; }
.info h3 a { color: inherit; text-decoration: none; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.info h3 a:hover { color: #00a2e9; }
.meta { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: auto; padding-top: 30px; }
.meta time { display: inline-flex; align-items: center; gap: 6px; font-size: 18px; color: #b4b4b4; }
.meta time svg { width: 18px; height: 18px; }
.more { font-size: 21px; color: #36a9e1; font-weight: 600; text-decoration: none; white-space: nowrap; }
.more:hover { color: #00a2e9; }
@media (max-width: 1200px) {
  .news-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .info { padding: 20px 5% 34px; }
  .info h3 { font-size: 20px; }
  .meta time { font-size: 15px; }
  .more { font-size: 17px; }
}
@media (max-width: 720px) {
  .news-grid { grid-template-columns: 1fr; gap: 20px; }
}
</style>
