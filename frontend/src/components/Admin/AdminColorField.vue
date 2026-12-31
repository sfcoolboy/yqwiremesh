<template>
  <div class="color-field" :class="{ 'is-compact': compact, 'is-disabled': disabled }">
    <ElColorPicker
      :model-value="pickerValue"
      color-format="hex"
      :predefine="PREDEFINE_COLORS"
      :disabled="disabled"
      :size="compact ? 'small' : 'default'"
      @update:model-value="onPick"
    />
    <input
      v-if="!compact"
      class="a-input color-hex-input"
      type="text"
      :value="text"
      :placeholder="defaultColor || '#RRGGBB'"
      :disabled="disabled"
      maxlength="9"
      aria-label="颜色色号"
      @input="onTextInput"
      @blur="commitText"
      @keydown.enter.prevent="commitText"
    />
    <button
      v-if="!compact && showReset && !disabled"
      type="button"
      class="a-btn a-btn-text color-reset"
      @click="reset"
    >恢复默认</button>
    <small v-if="error" class="color-error" role="alert">{{ error }}</small>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElColorPicker } from 'element-plus'

const props = withDefaults(defineProps<{
  modelValue: string
  defaultColor?: string
  disabled?: boolean
  compact?: boolean
  showReset?: boolean
}>(), { defaultColor: '', disabled: false, compact: false, showReset: true })

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const PREDEFINE_COLORS = [
  '#FFFFFF', '#000000', '#202020', '#666666', '#898989', '#F1F1F1',
  '#FF9055', '#FF6600', '#0198EB', '#00A2E9', '#236DE9', '#36A9E1',
  '#112233', '#0A3F75',
]

const text = ref(props.modelValue || '')
const error = ref('')

watch(() => props.modelValue, (value) => {
  text.value = value || ''
  error.value = ''
})

function normalizeHex(raw: string): string | null {
  let value = raw.trim()
  if (value === '') return ''
  if (!value.startsWith('#')) value = '#' + value
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    value = '#' + value[1] + value[1] + value[2] + value[2] + value[3] + value[3]
  }
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value.toUpperCase()
  return null
}

const pickerValue = computed(() => {
  const value = normalizeHex(props.modelValue || '')
  if (value && value !== '') return value
  const fallback = normalizeHex(props.defaultColor || '')
  return fallback && fallback !== '' ? fallback : '#000000'
})

function onPick(value: string | null | undefined): void {
  if (value === null || value === undefined || value === '') {
    emit('update:modelValue', '')
    error.value = ''
    return
  }
  const normalized = normalizeHex(String(value))
  if (normalized === null) return
  emit('update:modelValue', normalized)
  error.value = ''
}

function onTextInput(event: Event): void {
  text.value = (event.target as HTMLInputElement).value
  error.value = ''
}

function commitText(): void {
  const normalized = normalizeHex(text.value)
  if (normalized === null) {
    error.value = '请输入 #RRGGBB 或 #RGB 色号，如 #FFFFFF'
    return
  }
  error.value = ''
  emit('update:modelValue', normalized)
  text.value = normalized
}

function reset(): void {
  error.value = ''
  text.value = ''
  emit('update:modelValue', '')
}
</script>

<style scoped>
.color-field { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 8px; position: relative; }
.color-field.is-disabled { opacity: .55; cursor: not-allowed; }
.color-field :deep(.el-color-picker__trigger) { width: 30px; height: 30px; padding: 3px; border-color: var(--line-strong, #d9dfe6); border-radius: var(--r-xs, 6px); }
.color-field :deep(.el-color-picker__color) { border-color: rgba(0, 0, 0, .12); border-radius: calc(var(--r-xs, 6px) - 2px); }
.color-hex-input { width: 104px; height: 30px; font-family: var(--mono, monospace); font-size: 12.5px; text-transform: uppercase; }
.color-hex-input::placeholder { text-transform: none; }
.color-reset { height: 30px; padding: 0 4px; }
.color-error { flex-basis: 100%; color: var(--red, #d9534f); font-size: 12px; line-height: 1.4; }
.is-compact { gap: 4px; }
.is-compact .color-error { position: absolute; top: 100%; left: 0; white-space: nowrap; }
</style>
