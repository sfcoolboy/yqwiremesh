<template>
  <div class="url-add">
    <button class="btn-add" @click="toggle">
      {{ open ? '取消链接添加' : '通过链接添加' }}
    </button>
    <div v-if="open" class="url-row">
      <input
        v-model="url"
        class="url-input"
        type="text"
        placeholder="输入图片链接，如 https://.../a.jpg"
        @keyup.enter="onConfirm"
      />
      <button class="btn-confirm" :disabled="!isValid || loading" @click="onConfirm">
        {{ loading ? '添加中…' : '确认' }}
      </button>
    </div>
    <div v-if="preview" class="preview">
      <img :src="preview" class="preview-img" alt="预览" />
      <span class="preview-url">{{ preview }}</span>
    </div>
    <div v-if="error" class="error">{{ error }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const props = withDefaults(defineProps<{
  loading?: boolean
}>(), { loading: false })

const emit = defineEmits<{
  confirm: [url: string]
}>()

const open = ref(false)
const url = ref('')
const preview = ref('')
const error = ref('')

const isValid = computed(() => {
  const v = url.value.trim()
  return v.length > 0 && /^https?:\/\//i.test(v)
})

function toggle() {
  open.value = !open.value
  if (!open.value) {
    url.value = ''
    error.value = ''
  }
}

function onConfirm() {
  error.value = ''
  const v = url.value.trim()
  if (!isValid.value) {
    error.value = '请输入以 http/https 开头的合法图片链接'
    return
  }
  preview.value = v
  emit('confirm', v)
}
</script>

<style scoped>
.url-add {
  margin-top: 8px;
}
.btn-add {
  padding: 5px 12px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  background: #fff;
  color: var(--yq-gray-600);
}
.url-row {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.url-input {
  flex: 1;
  min-width: 0;
  padding: 6px 10px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 13px;
  outline: none;
}
.url-input:focus {
  border-color: var(--yq-red);
}
.btn-confirm {
  flex-shrink: 0;
  padding: 6px 16px;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  background: var(--yq-red);
  color: #fff;
}
.btn-confirm:disabled {
  background: var(--yq-gray-200);
  cursor: not-allowed;
}
.preview {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.preview-img {
  width: 56px;
  height: 42px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid var(--yq-gray-200);
}
.preview-url {
  font-size: 12px;
  color: var(--yq-gray-500);
  word-break: break-all;
}
.error {
  margin-top: 6px;
  font-size: 12px;
  color: red;
}
</style>
