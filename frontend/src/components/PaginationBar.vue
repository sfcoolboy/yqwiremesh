<template>
  <div v-if="pages > 1" class="pagination">
    <button :disabled="page <= 1" @click="$emit('prev')">上一页</button>
    <span>第 {{ page }} / {{ pages }} 页 · 共 {{ total }} 条</span>
    <button :disabled="page >= pages" @click="$emit('next')">下一页</button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  page: number
  pages: number
  total: number
}>()

defineEmits<{
  prev: []
  next: []
}>()
</script>

<style scoped>
.pagination { display: flex; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 16px; font-size: 13px; color: #666; }
.pagination button { padding: 5px 14px; border: 1px solid var(--yq-gray-200); border-radius: 4px; background: #fff; font-size: 13px; cursor: pointer; }
.pagination button:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
