<template>
  <div class="a-page has-action-bar">
    <PageHeader title="News页配置" desc="维护 News 列表页头图与搜索区、详情页头图、栏目/筛选文案与 SEO；保存后前台自动重建">
      <StatusTag v-if="!canEdit" tone="neutral">只读账号，无保存权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>
      <p v-if="saveSuccess" class="a-success-text ok" role="status">已保存，前台将在约 2-10 分钟内自动更新</p>
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>

      <section v-for="group in groups" :key="group.key" class="field-group a-surface">
        <div class="group-head">
          <h3>{{ group.title }}</h3>
          <div v-if="group.visibleSwitches && group.visibleSwitches.length" class="visible-switches">
            <label
              v-for="sw in group.visibleSwitches"
              :key="sw.key"
              class="group-visible-switch"
              :class="{ disabled: !canEdit }"
            >
              <input
                type="checkbox"
                :checked="forms[sw.key] !== 'false'"
                :disabled="!canEdit"
                @change="onVisibleChange(sw.key, $event)"
              />
              <span>{{ sw.label }}</span>
            </label>
          </div>
        </div>
        <p v-if="group.desc" class="group-desc">{{ group.desc }}</p>
        <div class="a-form-grid">
          <label
            v-for="field in group.fields"
            :key="field.key"
            class="a-field"
            :class="{ 'is-wide': field.type === 'textarea' || field.type === 'url' }"
          >
            <span class="a-field-label">{{ field.label }}</span>
            <textarea
              v-if="field.type === 'textarea'"
              v-model="forms[field.key]"
              class="a-textarea"
              :rows="field.rows || 2"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <template v-else-if="field.type === 'url'">
              <div class="image-field-row">
                <div class="image-preview">
                  <img :src="forms[field.key] || fallbackPreview(field.key)" :alt="field.label + ' 预览'" />
                </div>
                <div class="image-field-actions">
                  <input
                    v-model="forms[field.key]"
                    class="a-input"
                    type="text"
                    :placeholder="field.placeholder || ''"
                    :disabled="!canEdit"
                  />
                  <div class="image-buttons">
                    <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingKey === field.key }">
                      {{ uploadingKey === field.key ? '上传中…' : '上传图片' }}
                      <input
                        type="file"
                        accept="image/*"
                        :disabled="!canEdit || uploadingKey === field.key"
                        @change="(event) => onFileSelect(event, field.key)"
                      />
                    </label>
                    <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit" @click="resetField(field.key)">恢复默认</button>
                  </div>
                </div>
              </div>
            </template>
            <input
              v-else
              v-model="forms[field.key]"
              class="a-input"
              type="text"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
            <button
              v-if="field.type !== 'url'"
              type="button"
              class="a-btn a-btn-text reset-field"
              :disabled="!canEdit"
              @click="resetField(field.key)"
            >恢复默认</button>
          </label>
        </div>
      </section>
    </div>

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />

    <AdminActionBar>
      <RouterLink class="a-btn a-btn-secondary" to="/news" target="_blank" rel="noopener">查看前台 News</RouterLink>
      <button type="button" class="a-btn a-btn-secondary" @click="load">重新加载</button>
      <button type="button" class="a-btn a-btn-primary btn-save" :disabled="!canEdit || saving || !dirty" @click="save">
        {{ saving ? '保存中…' : '保存 News 页配置' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRouter } from 'vue-router'
import { api } from '../../api'
import {
  NEWS_PAGE_DEFAULTS,
  NEWS_PAGE_EDITABLE_KEYS,
  NEWS_PAGE_GROUPS,
  newsPageDefaults,
} from '../../composables/newsPageConfig'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'

const groups = NEWS_PAGE_GROUPS
const router = useRouter()
const canEdit = computed(() => hasPermission('settings.edit'))
const forms = reactive<Record<string, string>>(newsPageDefaults())
const snapshot = ref('')
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const saveSuccess = ref(false)
const uploadingKey = ref('')
const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

function payloadSnapshot(): string {
  const values: Record<string, string> = {}
  for (const key of NEWS_PAGE_EDITABLE_KEYS) values[key] = forms[key] ?? ''
  return JSON.stringify(values)
}
const dirty = computed(() => payloadSnapshot() !== snapshot.value)

function fallbackPreview(key: string): string {
  if (key === 'news.page.detail.image') {
    return forms['news.page.hero.image'] || NEWS_PAGE_DEFAULTS['news.page.hero.image']
  }
  return NEWS_PAGE_DEFAULTS[key] || NEWS_PAGE_DEFAULTS['news.page.hero.image']
}

async function load(): Promise<void> {
  loadError.value = ''
  try {
    const data = (await api.pageContent.getNewsPage().catch(() => ({}) as Record<string, string>)) || {}
    const defaults = newsPageDefaults()
    for (const key of NEWS_PAGE_EDITABLE_KEYS) {
      const value = (data as Record<string, string>)[key]
      forms[key] = value !== undefined && value.trim() ? value : defaults[key]
    }
    snapshot.value = payloadSnapshot()
    saveError.value = ''
    saveSuccess.value = false
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误'
    loadError.value = '加载失败：' + message
  }
}

function resetField(key: string): void {
  if (!canEdit.value) return
  forms[key] = NEWS_PAGE_DEFAULTS[key] ?? ''
}

function onVisibleChange(key: string, event: Event): void {
  if (!canEdit.value) return
  forms[key] = (event.target as HTMLInputElement).checked ? 'true' : 'false'
}

async function onFileSelect(event: Event, key: string): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingKey.value = key
  saveError.value = ''
  try {
    const res = await api.upload.image(file, 'news')
    if (res && typeof res.url === 'string') forms[key] = res.url
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = '图片上传失败：' + message
  } finally {
    uploadingKey.value = ''
  }
}

async function save(): Promise<void> {
  if (!canEdit.value) return
  saveError.value = ''
  saveSuccess.value = false
  saving.value = true
  try {
    const payload: Record<string, string> = {}
    for (const key of NEWS_PAGE_EDITABLE_KEYS) payload[key] = forms[key] ?? ''
    const saved = await api.pageContent.saveNewsPage(payload)
    const savedMap = (saved || {}) as Record<string, string>
    const defaults = newsPageDefaults()
    for (const key of NEWS_PAGE_EDITABLE_KEYS) {
      const value = savedMap[key]
      forms[key] = value !== undefined && value.trim() ? value : (defaults[key] ?? '')
    }
    snapshot.value = payloadSnapshot()
    saveSuccess.value = true
    window.setTimeout(() => { saveSuccess.value = false }, 3000)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误'
    saveError.value = '保存失败：' + message
  } finally {
    saving.value = false
  }
}

function cancelLeave(): void {
  leaveVisible.value = false
  pendingLeave.value = null
}
function confirmLeave(): void {
  leaveVisible.value = false
  snapshot.value = payloadSnapshot()
  const target = pendingLeave.value
  pendingLeave.value = null
  if (target) router.push(target)
}
onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  pendingLeave.value = to.fullPath
  leaveVisible.value = true
  return false
})
function beforeUnload(event: BeforeUnloadEvent): void {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
.field-group { padding: 18px; }
.group-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.field-group h3 { margin: 0 0 4px; font-size: 14px; }
.visible-switches { display: inline-flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.group-visible-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink); cursor: pointer; white-space: nowrap; }
.group-visible-switch input { accent-color: var(--blue); cursor: pointer; }
.group-visible-switch.disabled { opacity: .55; cursor: not-allowed; }
.group-desc { margin: 0 0 12px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.field-group .a-field { margin-bottom: 0; }
.reset-field { margin-top: 6px; }
.image-field-row { display: flex; gap: 12px; align-items: flex-start; }
.image-preview { width: 180px; flex: 0 0 180px; aspect-ratio: 16 / 9; background: #eef3f7; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; }
.image-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.image-field-actions { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.image-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.upload-btn { position: relative; overflow: hidden; cursor: pointer; }
.upload-btn input[type='file'] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.upload-btn.disabled { opacity: .55; pointer-events: none; }
@media (max-width: 800px) {
  .image-field-row { flex-direction: column; }
  .image-preview { width: 100%; flex-basis: auto; }
}
</style>
