<template>
  <nav class="product-pager" aria-label="Product pagination">
    <button type="button" class="pg-num" :class="{ active: 1 === page }" @click="emit('change', 1)">1</button>
    <button
      v-for="p in middlePages"
      :key="p"
      type="button"
      class="pg-num"
      :class="{ active: p === page }"
      @click="emit('change', p)"
    >{{ p }}</button>
    <button type="button" class="pg-text" :disabled="page >= pages" @click="emit('change', page + 1)">Next &gt;</button>
    <button type="button" class="pg-text" :disabled="page >= pages" @click="emit('change', pages)">&gt;&gt;</button>
    <span class="pg-info">Page {{ page }} / {{ pages }}</span>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ page: number; pages: number }>()
const emit = defineEmits<{ (e: 'change', page: number): void }>()

const middlePages = computed<number[]>(() => {
  const total = props.pages
  if (total <= 6) {
    return Array.from({ length: Math.max(0, total - 1) }, (_, index) => index + 2)
  }
  let start = Math.max(2, props.page - 2)
  let end = start + 4
  if (end >= total) {
    end = total - 1
    start = Math.max(2, end - 4)
  }
  const result: number[] = []
  for (let current = start; current <= end; current += 1) result.push(current)
  return result
})
</script>

<style scoped>
.product-pager { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 0; margin: 50px 0 30px; }
.product-pager button { min-width: 33px; height: 33px; padding: 0 8px; margin-left: 8px; border: 1px solid #cccccc; border-radius: 0; background: #fff; color: #333; font-size: 14px; line-height: 31px; cursor: pointer; }
.product-pager button:hover:not(:disabled) { border-color: var(--color-accent); color: var(--color-accent); }
.product-pager button.active { border-color: var(--color-accent); background: var(--color-accent); color: #fff; }
.product-pager button:disabled { opacity: .4; cursor: not-allowed; }
.pg-text { font-size: 14px; }
.pg-info { margin-left: 8px; color: var(--color-text-muted); font-size: 14px; }
@media (max-width: 560px) {
  .product-pager { gap: 2px; }
  .product-pager button { margin-left: 2px; border-radius: 2px; }
  .pg-info { flex-basis: 100%; text-align: center; margin-left: 0; }
}
</style>
