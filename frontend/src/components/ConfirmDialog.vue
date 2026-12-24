<template>
  <div v-if="props.visible" class="a-modal-overlay" @click.self="emit('cancel')">
    <div class="a-modal" style="max-width: 420px" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div class="a-modal-head">
        <h3 id="confirm-title" class="a-modal-title">{{ props.title }}</h3>
      </div>
      <div class="a-modal-body">
        <p class="confirm-message">{{ props.message }}</p>
      </div>
      <div class="a-modal-foot">
        <button ref="cancelBtn" type="button" class="a-btn a-btn-secondary" @click="emit('cancel')">{{ props.cancelText }}</button>
        <button type="button" class="a-btn a-btn-danger" :disabled="props.loading" @click="emit('confirm')">
          {{ props.loading ? '处理中…' : props.confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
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

const emit = defineEmits<{ confirm: []; cancel: [] }>()
const cancelBtn = ref<HTMLButtonElement | null>(null)
let previousActive: HTMLElement | null = null

watch(
  () => props.visible,
  async (visible) => {
    if (visible) {
      previousActive = document.activeElement instanceof HTMLElement ? document.activeElement : null
      await nextTick()
      cancelBtn.value?.focus()
    } else {
      previousActive?.focus()
      previousActive = null
    }
  },
)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.visible) {
    event.preventDefault()
    emit('cancel')
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.confirm-message { font-size: 13px; line-height: 1.7; color: var(--ink-muted); }
</style>