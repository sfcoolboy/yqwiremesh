<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  page: number
  pages: number
  total: number
}>()

const emit = defineEmits<{
  (e: 'prev'): void
  (e: 'next'): void
}>()

const visible = computed(() => props.pages > 1)
</script>

<template>
  <div v-if="visible" class="a-pager">
    <span class="a-pager-info">
      第 <b>{{ page }}</b> / <b>{{ pages }}</b> 页 · 共 <b>{{ total }}</b> 条
    </span>
    <div class="a-pager-ctrl">
      <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="page <= 1" @click="emit('prev')">上一页</button>
      <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="page >= pages" @click="emit('next')">下一页</button>
    </div>
  </div>
</template>
