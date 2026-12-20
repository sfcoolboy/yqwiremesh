<template>
  <nav v-if="pages > 1" class="yq-pagination" aria-label="Pagination">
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
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  page: number
  pages: number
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
</style>
