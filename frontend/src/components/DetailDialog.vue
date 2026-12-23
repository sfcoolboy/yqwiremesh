<template>
  <div v-if="visible" class="a-modal-overlay" @click.self="$emit('close')">
    <div class="a-modal a-modal-lg" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div class="a-modal-head">
        <h3 id="detail-title" class="a-modal-title">{{ title }}</h3>
      </div>
      <div class="a-modal-body">
        <div v-for="field in fields" :key="field.label" class="detail-row">
          <span class="detail-label">{{ field.label }}</span>
          <span class="detail-value">{{ field.value || '—' }}</span>
        </div>
        <slot />
      </div>
      <div class="a-modal-foot">
        <button type="button" class="a-btn a-btn-secondary" @click="$emit('close')">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
export interface DetailField {
  label: string
  value: string
}

withDefaults(defineProps<{
  visible: boolean
  title?: string
  fields: DetailField[]
}>(), {
  title: '详情',
})

defineEmits<{ close: [] }>()
</script>

<style scoped>
.detail-row { display: flex; gap: 16px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 13px; }
.detail-row:last-child { border-bottom: none; }
.detail-label { width: 96px; flex-shrink: 0; color: var(--ink-soft); }
.detail-value { flex: 1; color: var(--ink); word-break: break-word; white-space: pre-wrap; }
</style>
