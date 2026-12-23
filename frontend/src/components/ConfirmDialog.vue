<template>
  <div v-if="visible" class="a-modal-overlay" @click.self="$emit('cancel')">
    <div class="a-modal" style="max-width: 420px" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div class="a-modal-head">
        <h3 id="confirm-title" class="a-modal-title">{{ title }}</h3>
      </div>
      <div class="a-modal-body">
        <p class="confirm-message">{{ message }}</p>
      </div>
      <div class="a-modal-foot">
        <button type="button" class="a-btn a-btn-secondary" @click="$emit('cancel')">{{ cancelText }}</button>
        <button type="button" class="a-btn a-btn-danger" :disabled="loading" @click="$emit('confirm')">
          {{ loading ? '处理中…' : confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  visible: boolean
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  loading?: boolean
}>(), {
  title: '确认删除',
  confirmText: '确定删除',
  cancelText: '取消',
  loading: false,
})

defineEmits<{ confirm: []; cancel: [] }>()
</script>

<style scoped>
.confirm-message { font-size: 13px; line-height: 1.7; color: var(--ink-muted); }
</style>
