<template>
  <div class="country-editor" :class="{ 'is-disabled': disabled }">
    <div class="country-tags" role="list">
      <div
        v-for="(item, index) in modelValue"
        :key="item.toLowerCase()"
        class="country-tag-row"
        :class="{ dragging: dragIndex === index, 'drag-over': overIndex === index && dragIndex !== index }"
        role="listitem"
        :draggable="!disabled"
        @dragstart="onDragStart(index, $event)"
        @dragover.prevent="onDragOver(index)"
        @drop.prevent="onDrop(index)"
        @dragend="onDragEnd"
      >
        <span class="tag-grip" aria-hidden="true" title="拖动调整顺序">⋮⋮</span>
        <input
          class="tag-input"
          type="text"
          :value="item"
          :disabled="disabled"
          :maxlength="COUNTRY_MAX_LENGTH"
          :aria-label="'国家/地区 ' + (index + 1)"
          @change="onRename(index, $event)"
        />
        <button
          type="button"
          class="tag-remove"
          :disabled="disabled"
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
    <small v-if="error" class="country-error" role="alert">{{ error }}</small>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { COUNTRY_MAX_LENGTH, COUNTRY_MAX_OPTIONS } from '../../constants/countries'

const props = defineProps<{ modelValue: string[]; disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>()

const newItem = ref('')
const error = ref('')
const dragIndex = ref(-1)
const overIndex = ref(-1)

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
  emitList(props.modelValue.filter((_, i) => i !== index))
}

function onRename(index: number, event: Event): void {
  const input = event.target as HTMLInputElement
  const raw = input.value.trim()
  const current = props.modelValue[index] || ''
  error.value = ''
  if (!raw) {
    input.value = current
    error.value = '国家/地区名称不能为空'
    return
  }
  if (raw.length > COUNTRY_MAX_LENGTH) {
    input.value = current
    error.value = `单个国家/地区名称不能超过 ${COUNTRY_MAX_LENGTH} 个字符`
    return
  }
  const duplicate = props.modelValue.some((item, i) => i !== index && item.toLowerCase() === raw.toLowerCase())
  if (duplicate) {
    input.value = current
    error.value = `选项已存在：${raw}`
    return
  }
  if (raw === current) return
  emitList(props.modelValue.map((item, i) => (i === index ? raw : item)))
}

function onDragStart(index: number, event: DragEvent): void {
  if (props.disabled) return
  dragIndex.value = index
  error.value = ''
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onDragOver(index: number): void {
  if (props.disabled || dragIndex.value < 0) return
  overIndex.value = index
}

function onDrop(index: number): void {
  if (props.disabled) return
  const from = dragIndex.value
  if (from < 0 || from === index) {
    onDragEnd()
    return
  }
  const next = [...props.modelValue]
  const [moved] = next.splice(from, 1)
  next.splice(index, 0, moved)
  emitList(next)
  onDragEnd()
}

function onDragEnd(): void {
  dragIndex.value = -1
  overIndex.value = -1
}
</script>

<style scoped>
.country-editor { display: flex; flex-direction: column; gap: 8px; }
.country-editor.is-disabled { opacity: .7; }
.country-tags {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 220px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: var(--r-xs);
  background: var(--surface);
}
.country-tag-row {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 4px 0 6px;
  border: 1px solid var(--line-strong, #d9dfe6);
  border-radius: var(--r-xs, 6px);
  background: var(--surface-solid, #fff);
  position: relative;
}
.country-tag-row.dragging { opacity: .45; }
.country-tag-row.drag-over { border-color: var(--blue, #236de9); background: #eef4ff; }
.tag-grip {
  flex: 0 0 auto;
  color: var(--ink-muted, #8a94a6);
  font-size: 12px;
  line-height: 1;
  cursor: grab;
  user-select: none;
  letter-spacing: -1px;
}
.tag-input {
  flex: 1;
  min-width: 0;
  height: 24px;
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--ink, #1c2430);
  font-size: 12.5px;
  outline: none;
}
.tag-input:focus { background: #fff; box-shadow: inset 0 0 0 1px var(--blue, #236de9); border-radius: 4px; }
.tag-remove {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-muted, #8a94a6);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.tag-remove:hover:not(:disabled) { background: #fdecec; color: #d9534f; }
.tag-remove:disabled { cursor: not-allowed; }
.country-empty { margin: 6px 4px; font-size: 12px; color: var(--ink-muted, #8a94a6); }
.country-add { display: flex; align-items: center; gap: 6px; }
.country-add-input { flex: 1; height: 30px; font-size: 12.5px; }
.country-count { font-size: 12px; color: var(--ink-muted, #8a94a6); white-space: nowrap; }
.country-error { color: var(--red, #d9534f); font-size: 12px; }
</style>
