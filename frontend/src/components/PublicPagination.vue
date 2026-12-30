<template>
  <nav v-if="pages > 1" class="yq-pagination" :class="{ 'is-news': variant === 'news' }" aria-label="Pagination">
    <button class="pg-arrow" :disabled="page <= 1" aria-label="Previous page" @click="$emit('change', page - 1)">‹</button>
    <button
      v-for="p in visiblePages"
      :key="p"
      class="pg-num"
      :class="{ active: p === page }"
      :aria-current="p === page ? 'page' : undefined"
      @click="$emit('change', p)"
    >{{ p }}</button>
    <button class="pg-arrow" :disabled="page >= pages" aria-label="Next page" @click="$emit('change', page + 1)">›</button>
    <span v-if="variant === 'news'" class="pg-info">Page {{ page }} / {{ pages }}</span>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  page: number
  pages: number
  variant?: 'default' | 'news'
}>()

defineEmits<{
  change: [page: number]
}>()

const visiblePages = computed<number[]>(() => {
  const total = props.pages
  const current = props.page
  const span = 5
  let start = Math.max(1, current - Math.floor(span / 2))
  const end = Math.min(total, start + span - 1)
  start = Math.max(1, end - span + 1)
  const list: number[] = []
  for (let i = start; i <= end; i += 1) list.push(i)
  return list
})
</script>

<style scoped>
.yq-pagination { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 36px 0 8px; }
.yq-pagination button { min-width: 34px; height: 34px; padding: 0 8px; border: 1px solid var(--color-border); background: #fff; color: var(--color-text); font-size: 14px; line-height: 1; cursor: pointer; border-radius: 0; transition: border-color 0.15s, color 0.15s; }
.yq-pagination button:hover:not(:disabled) { border-color: var(--color-accent); color: var(--color-accent); }
.yq-pagination button:disabled { opacity: 0.45; cursor: not-allowed; }
.yq-pagination .pg-num.active { background: var(--color-accent); border-color: var(--color-accent); color: #fff; }
.yq-pagination .pg-arrow { font-size: 18px; }

.yq-pagination.is-news { gap: 0; margin: 50px 0 0; }
.yq-pagination.is-news button,
.yq-pagination.is-news .pg-info {
  display: inline-block;
  min-width: 33px;
  height: 33px;
  padding: 0 8px;
  margin-left: 8px;
  box-sizing: border-box;
  border: 1px solid #ccc;
  background: transparent;
  color: #333;
  font-size: 14px;
  line-height: 31px;
  font-weight: 400;
  text-align: center;
  border-radius: 0;
  transition: all .3s ease;
}
.yq-pagination.is-news button:hover:not(:disabled) { border-color: #ff9055; color: #ff9055; }
.yq-pagination.is-news button:disabled { opacity: .45; }
.yq-pagination.is-news .pg-num.active { background: #ff9055; border-color: #ff9055; color: #fff; }
.yq-pagination.is-news .pg-arrow { font-size: 16px; line-height: 29px; }
.yq-pagination.is-news .pg-info { cursor: default; width: auto; white-space: nowrap; }
@media (max-width: 650px) {
  .yq-pagination.is-news { flex-wrap: wrap; row-gap: 8px; }
  .yq-pagination.is-news button,
  .yq-pagination.is-news .pg-info { margin-left: 6px; min-width: 30px; height: 30px; line-height: 28px; font-size: 12px; padding: 0 6px; }
}
</style>
