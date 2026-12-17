<template>
  <div v-if="visible" class="detail-overlay" @click.self="$emit('close')">
    <div class="detail-dialog">
      <div class="detail-header">
        <h3>{{ title }}</h3>
      </div>
      <div class="detail-body">
        <div v-for="field in fields" :key="field.label" class="detail-row">
          <span class="detail-label">{{ field.label }}</span>
          <span class="detail-value">{{ field.value || '—' }}</span>
        </div>
        <slot />
      </div>
      <div class="detail-footer">
        <button class="btn-close" @click="$emit('close')">关闭</button>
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
.detail-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
}
.detail-dialog {
  background: #fff;
  border-radius: 4px;
  width: 520px;
  max-width: 92vw;
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}
.detail-header {
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
  padding: 14px 20px;
  flex-shrink: 0;
}
.detail-header h3 {
  font-size: 17px;
  margin: 0;
  color: var(--yq-gray-900);
}
.detail-body {
  padding: 18px 24px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}
.detail-row {
  display: flex;
  gap: 16px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f3f7;
  font-size: 13px;
}
.detail-row:last-child {
  border-bottom: none;
}
.detail-label {
  width: 96px;
  flex-shrink: 0;
  color: #7a8699;
}
.detail-value {
  flex: 1;
  color: #2b3440;
  word-break: break-word;
  white-space: pre-wrap;
}
.detail-footer {
  border-top: 1px solid #eef3ee;
  padding: 12px 20px;
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
}
.btn-close {
  background: var(--yq-gray-200);
  border: none;
  padding: 8px 20px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}
</style>
