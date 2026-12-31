<template>
  <div class="country-editor" :class="{ 'is-disabled': disabled }">
    <div class="country-tags" role="list">
      <div
        v-for="(item, index) in modelValue"
        :key="item.toLowerCase()"
        class="country-tag"
        :class="{
          dragging: dragIndex === index,
          'drop-before': dragIndex >= 0 && dropTargetIndex === index && dropSide === 'before',
          'drop-after': dragIndex >= 0 && dropTargetIndex === index && dropSide === 'after',
          editing: editingIndex === index,
        }"
        role="listitem"
        :draggable="!disabled && editingIndex !== index"
        @dragstart="onDragStart(index, $event)"
        @dragover.prevent="onDragOver(index, $event)"
        @drop.prevent="onDrop"
        @dragend="onDragEnd"
      >
        <span v-if="editingIndex !== index" class="tag-grip" aria-hidden="true" title="拖动调整顺序">⋮⋮</span>
        <template v-if="editingIndex === index">
          <input
            ref="editInputRef"
            class="tag-edit-input"
            type="text"
            :value="editingValue"
            :style="{ width: editInputWidth }"
            :maxlength="COUNTRY_MAX_LENGTH"
            aria-label="编辑国家/地区名称"
            @input="onEditInput"
            @keydown.enter.prevent="commitEdit"
            @keydown.esc.prevent="cancelEdit"
            @blur="onEditBlur"
          />
          <button
            type="button"
            class="tag-save"
            :disabled="!editValid"
            aria-label="保存国家/地区名称"
            title="保存"
            @mousedown.prevent
            @click="commitEdit"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12.5l4.6 4.6L19 7.8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </template>
        <span v-else class="tag-text" title="双击重命名" @dblclick="startEdit(index)">{{ item }}</span>
        <button
          v-if="!disabled && editingIndex !== index"
          type="button"
          class="tag-remove"
          :aria-label="'移除 ' + item"
          :title="'移除 ' + item"
          @click="remove(index)"
        >×</button>
      </div>
      <p v-if="!modelValue.length" class="country-empty">暂无自定义选项，保存时将使用内置默认列表。</p>
    </div>
    <div class="country-add">
      <input
        v-model="newItem"
        class="a-input country-add-input"
        type="text"
        placeholder="新增国家/地区，如 Germany"
        :maxlength="COUNTRY_MAX_LENGTH"
        :disabled="disabled || modelValue.length >= COUNTRY_MAX_OPTIONS"
        @keydown.enter.prevent="add"
      />
      <button
        type="button"
        class="a-btn a-btn-secondary a-btn-sm"
        :disabled="disabled || modelValue.length >= COUNTRY_MAX_OPTIONS"
        @click="add"
      >添加</button>
      <span class="country-count">{{ modelValue.length }}/{{ COUNTRY_MAX_OPTIONS }}</span>
    </div>
    <small v-if="displayError" class="country-error" role="alert">{{ displayError }}</small>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { COUNTRY_MAX_LENGTH, COUNTRY_MAX_OPTIONS } from '../../constants/countries'

const props = defineProps<{ modelValue: string[]; disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>()

const newItem = ref('')
const error = ref('')
const dragIndex = ref(-1)
const dropTargetIndex = ref(-1)
const dropSide = ref<'before' | 'after'>('before')

const editingIndex = ref(-1)
const editingValue = ref('')
const editInputWidth = ref('64px')
const editInputRef = ref<HTMLInputElement | HTMLInputElement[] | null>(null)
let measureCanvas: HTMLCanvasElement | null = null

const editError = computed(() => {
  if (editingIndex.value < 0) return ''
  const raw = editingValue.value.trim()
  if (!raw) return '国家/地区名称不能为空'
  if (raw.length > COUNTRY_MAX_LENGTH) return `单个国家/地区名称不能超过 ${COUNTRY_MAX_LENGTH} 个字符`
  const duplicate = props.modelValue.some((item, i) => i !== editingIndex.value && item.toLowerCase() === raw.toLowerCase())
  if (duplicate) return `选项已存在：${raw}`
  return ''
})
const editValid = computed(() => editingIndex.value >= 0 && !editError.value)
const displayError = computed(() => editError.value || error.value)

function emitList(next: string[]): void {
  emit('update:modelValue', next)
}

function add(): void {
  if (props.disabled) return
  const value = newItem.value.trim()
  error.value = ''
  if (!value) return
  if (value.length > COUNTRY_MAX_LENGTH) {
    error.value = `单个国家/地区名称不能超过 ${COUNTRY_MAX_LENGTH} 个字符`
    return
  }
  if (props.modelValue.length >= COUNTRY_MAX_OPTIONS) {
    error.value = `国家/地区选项最多 ${COUNTRY_MAX_OPTIONS} 项`
    return
  }
  if (props.modelValue.some((item) => item.toLowerCase() === value.toLowerCase())) {
    error.value = `选项已存在：${value}`
    return
  }
  emitList([...props.modelValue, value])
  newItem.value = ''
}

function remove(index: number): void {
  if (props.disabled) return
  error.value = ''
  if (editingIndex.value === index) cancelEdit()
  emitList(props.modelValue.filter((_, i) => i !== index))
}

function measureEditWidth(text: string): string {
  const fallback = Math.min(760, Math.max(64, 28 + text.length * 8))
  if (typeof document === 'undefined') return fallback + 'px'
  try {
    if (!measureCanvas) measureCanvas = document.createElement('canvas')
    const ctx = measureCanvas.getContext('2d')
    if (!ctx) return fallback + 'px'
    ctx.font = '12.5px "Microsoft YaHei", Arial, sans-serif'
    const width = Math.ceil(ctx.measureText(text || ' ').width) + 28
    return Math.min(760, Math.max(64, width)) + 'px'
  } catch {
    return fallback + 'px'
  }
}

function currentEditInput(): HTMLInputElement | null {
  const value = editInputRef.value
  if (Array.isArray(value)) return value[0] || null
  return value
}

function startEdit(index: number): void {
  if (props.disabled) return
  error.value = ''
  editingIndex.value = index
  editingValue.value = props.modelValue[index] || ''
  editInputWidth.value = measureEditWidth(editingValue.value)
  nextTick(() => {
    const el = currentEditInput()
    if (el) {
      el.focus()
      el.select()
    }
  })
}

function onEditInput(event: Event): void {
  const value = (event.target as HTMLInputElement).value
  editingValue.value = value
  editInputWidth.value = measureEditWidth(value)
  error.value = ''
}

function commitEdit(): void {
  const index = editingIndex.value
  if (index < 0) return
  if (editError.value) {
    error.value = editError.value
    return
  }
  const raw = editingValue.value.trim()
  const current = props.modelValue[index] || ''
  if (raw !== current) {
    emitList(props.modelValue.map((item, i) => (i === index ? raw : item)))
  }
  cancelEdit()
}

function cancelEdit(): void {
  editingIndex.value = -1
  editingValue.value = ''
  error.value = ''
}

function onEditBlur(): void {
  if (editingIndex.value < 0) return
  if (editValid.value) {
    commitEdit()
    return
  }
  const reason = editError.value
  cancelEdit()
  error.value = reason + '，已取消修改'
}

function onDragStart(index: number, event: DragEvent): void {
  if (props.disabled || editingIndex.value >= 0) {
    event.preventDefault()
    return
  }
  dragIndex.value = index
  dropTargetIndex.value = -1
  dropSide.value = 'before'
  error.value = ''
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onDragOver(index: number, event: DragEvent): void {
  if (props.disabled || dragIndex.value < 0) return
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  const rect = target.getBoundingClientRect()
  dropTargetIndex.value = index
  dropSide.value = event.clientX < rect.left + rect.width / 2 ? 'before' : 'after'
}

function onDrop(): void {
  if (props.disabled) return
  const from = dragIndex.value
  const target = dropTargetIndex.value
  if (from < 0 || target < 0) {
    onDragEnd()
    return
  }
  let insertAt = dropSide.value === 'before' ? target : target + 1
  if (insertAt === from || insertAt === from + 1) {
    onDragEnd()
    return
  }
  const next = [...props.modelValue]
  const [moved] = next.splice(from, 1)
  if (from < insertAt) insertAt -= 1
  next.splice(insertAt, 0, moved)
  emitList(next)
  onDragEnd()
}

function onDragEnd(): void {
  dragIndex.value = -1
  dropTargetIndex.value = -1
  dropSide.value = 'before'
}
</script>

<style scoped>
.country-editor { display: flex; flex-direction: column; gap: 8px; }
.country-editor.is-disabled { opacity: .7; }
.country-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  align-content: flex-start;
  gap: 14px 16px;
  padding: 12px 16px 8px 8px;
  border: 1px solid var(--line);
  border-radius: var(--r-xs);
  background: var(--surface);
  overflow-x: auto;
}
.country-tag {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  height: 30px;
  padding: 0 12px 0 6px;
  border: 1px solid var(--line-strong, #d9dfe6);
  border-radius: var(--r-xs, 6px);
  background: var(--surface-solid, #fff);
}
.country-tag.dragging { opacity: .45; }
.country-tag.drop-before::before,
.country-tag.drop-after::after {
  content: '';
  position: absolute;
  top: 2px;
  bottom: 2px;
  width: 2px;
  border-radius: 1px;
  background: var(--blue, #236de9);
  pointer-events: none;
}
.country-tag.drop-before::before { left: -9px; }
.country-tag.drop-after::after { right: -9px; }
.country-tag.editing { z-index: 1; border-color: var(--blue, #236de9); }
.tag-grip {
  flex: 0 0 auto;
  color: var(--ink-muted, #8a94a6);
  font-size: 12px;
  line-height: 1;
  cursor: grab;
  user-select: none;
  letter-spacing: -1px;
}
.tag-text {
  flex: 0 0 auto;
  color: var(--ink, #1c2430);
  font-size: 12.5px;
  line-height: 1;
  white-space: nowrap;
  user-select: none;
}
.tag-edit-input {
  flex: 0 0 auto;
  height: 24px;
  min-width: 64px;
  padding: 0 4px;
  border: 0;
  border-radius: 4px;
  background: #fff;
  color: var(--ink, #1c2430);
  font-size: 12.5px;
  line-height: 1;
  outline: none;
  box-sizing: border-box;
}
.tag-save {
  position: relative;
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #22c55e;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .12);
}
.tag-save::before { content: ''; position: absolute; inset: -3px; border-radius: 50%; }
.tag-save svg { width: 13px; height: 13px; display: block; pointer-events: none; }
.tag-save:hover:not(:disabled) { background: #16a34a; }
.tag-save:focus-visible { outline: 2px solid var(--blue, #236de9); outline-offset: 2px; }
.tag-save:disabled { background: #cbd5e1; box-shadow: none; cursor: not-allowed; }
.tag-remove {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1px solid var(--line-strong, #d9dfe6);
  border-radius: 50%;
  background: #fff;
  color: #8a94a6;
  font-size: 12px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .1);
  z-index: 1;
}
.tag-remove::before { content: ''; position: absolute; inset: -5px; border-radius: 50%; }
.tag-remove:hover { background: #fdecec; color: #d9534f; border-color: #f0c8c6; }
.tag-remove:focus-visible { outline: 2px solid var(--blue, #236de9); outline-offset: 1px; }
.country-empty { margin: 6px 4px; font-size: 12px; color: var(--ink-muted, #8a94a6); }
.country-add { display: flex; align-items: center; gap: 6px; }
.country-add-input { flex: 1; height: 30px; font-size: 12.5px; }
.country-count { font-size: 12px; color: var(--ink-muted, #8a94a6); white-space: nowrap; }
.country-error { color: var(--red, #d9534f); font-size: 12px; }
</style>
