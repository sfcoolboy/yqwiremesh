<template>
  <div class="image-actions">
    <div class="image-actions-row">
      <input ref="fileInput" class="image-file-input" type="file" :accept="accept" :disabled="disabled || uploading" @change="onFileChange" />
      <button type="button" class="a-btn a-btn-secondary" :disabled="disabled || uploading" @click="openFile">
        {{ uploading ? '上传中…' : '上传图片' }}
      </button>
      <button type="button" class="a-btn a-btn-secondary" :disabled="disabled || uploading" @click="$emit('picker')">
        从图片库选择
      </button>
      <button type="button" class="a-btn a-btn-secondary" :class="{ 'is-active': urlOpen }" :disabled="disabled || uploading" @click="toggleUrl">
        {{ urlOpen ? '取消链接添加' : '通过链接添加' }}
      </button>
    </div>
    <div v-if="urlOpen" class="image-url-row">
      <input
        v-model="url"
        class="a-input"
        type="text"
        placeholder="输入图片链接，如 https://.../a.jpg"
        @keyup.enter="confirmUrl"
      />
      <button type="button" class="a-btn a-btn-primary" :disabled="urlLoading || !isValid" @click="confirmUrl">
        {{ urlLoading ? '添加中…' : '确认添加' }}
      </button>
    </div>
    <p v-if="error" class="image-actions-error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(defineProps<{
  uploading?: boolean
  urlLoading?: boolean
  disabled?: boolean
  accept?: string
}>(), {
  uploading: false,
  urlLoading: false,
  disabled: false,
  accept: 'image/*',
})

const emit = defineEmits<{
  file: [file: File]
  picker: []
  url: [url: string]
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const urlOpen = ref(false)
const url = ref('')
const error = ref('')

const isValid = computed(() => /^https?:\/\//i.test(url.value.trim()))

function openFile() {
  error.value = ''
  fileInput.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('file', file)
  input.value = ''
}

function toggleUrl() {
  urlOpen.value = !urlOpen.value
  error.value = ''
  if (!urlOpen.value) url.value = ''
}

function confirmUrl() {
  const value = url.value.trim()
  if (!isValid.value) {
    error.value = '请输入以 http/https 开头的合法图片链接'
    return
  }
  error.value = ''
  emit('url', value)
  urlOpen.value = false
  url.value = ''
}
</script>

<style scoped>
.image-actions { display: flex; flex-direction: column; gap: 10px; }
.image-actions-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.image-file-input { display: none; }
.image-actions-row .a-btn.is-active { border-color: var(--blue); color: var(--blue); background: var(--blue-soft); }
.image-url-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.image-url-row .a-input { flex: 1 1 320px; min-width: 0; }
.image-actions-error { margin: 0; font-size: 12px; color: var(--red-text); }
@media (max-width: 600px) {
  .image-actions-row .a-btn { flex: 1 1 auto; }
  .image-url-row .a-input, .image-url-row .a-btn { flex: 1 1 100%; }
}
</style>
