<template>
  <div class="copy-panel">
    <div class="a-stack">
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>
      <p v-if="saved" class="a-success-text" role="status">{{ saveLabel }}已保存，网站将在约 2-10 分钟内自动更新。</p>
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>

      <Panel v-if="config.seo && config.seo.length" title="SEO 标题与描述" meta="搜索结果页展示">
        <p class="panel-hint">搜索引擎结果页显示的标题和描述，留空时使用页面默认值。</p>
        <div class="a-form-grid">
          <label v-for="field in config.seo" :key="field.key" class="a-field" :class="{ 'is-wide': field.type === 'textarea' }">
            <span class="a-field-label">{{ field.label }}</span>
            <textarea
              v-if="field.type === 'textarea'"
              v-model="form[field.key]"
              class="a-textarea"
              :rows="field.rows || 2"
              :disabled="!canEdit"
            />
            <input v-else v-model="form[field.key]" class="a-input" :disabled="!canEdit" />
            <button type="button" class="a-btn a-btn-text reset-field" :disabled="!canEdit" @click="resetField(field)">恢复默认</button>
          </label>
        </div>
      </Panel>

      <div class="copy-columns">
        <Panel v-for="card in visibleCards" :key="card.title" :title="card.title" :meta="card.desc || ''">
          <div class="a-form-grid">
            <label v-for="field in card.fields" :key="field.key" class="a-field" :class="{ 'is-wide': field.type === 'textarea' }">
              <span class="a-field-label">{{ field.label }}</span>
              <textarea
                v-if="field.type === 'textarea'"
                v-model="form[field.key]"
                class="a-textarea"
                :rows="field.rows || 2"
                :placeholder="field.placeholder || ''"
                :disabled="!canEdit"
              />
              <input
                v-else
                v-model="form[field.key]"
                class="a-input"
                :placeholder="field.placeholder || ''"
                :disabled="!canEdit"
              />
              <button type="button" class="a-btn a-btn-text reset-field" :disabled="!canEdit" @click="resetField(field)">恢复默认</button>
            </label>
          </div>
        </Panel>
      </div>
    </div>

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />

    <AdminActionBar v-if="canEdit">
      <button type="button" class="a-btn a-btn-primary btn-save-copy" :disabled="saving || !dirty" @click="save">
        {{ saving ? '保存中…' : saveLabel }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import {
  allConfigFields,
  copyDefaults,
  visibleCardFields,
  type CopyField,
  type CopyPanelConfig,
} from '../../composables/pageCopyConfig'
import ConfirmDialog from '../ConfirmDialog.vue'
import Panel from './Panel.vue'
import AdminActionBar from './AdminActionBar.vue'

const props = withDefaults(defineProps<{ config: CopyPanelConfig; saveLabel?: string }>(), {
  saveLabel: '保存文案',
})

const router = useRouter()
const canEdit = computed(() => hasPermission('settings.edit'))
const form = reactive<Record<string, string>>({})
const snapshot = ref('')
const saving = ref(false)
const saved = ref(false)
const saveError = ref('')
const loadError = ref('')
const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

const fields = computed<CopyField[]>(() => allConfigFields(props.config))
const visibleCards = computed(() => visibleCardFields(props.config.cards))

function snapshotValue(): string {
  return JSON.stringify(fields.value.map((field) => [field.key, form[field.key] ?? '']))
}
const dirty = computed(() => snapshot.value !== '' && snapshotValue() !== snapshot.value)

function resetField(field: CopyField): void {
  if (!canEdit.value) return
  form[field.key] = field.default
}

async function load(): Promise<void> {
  loadError.value = ''
  const defaults = copyDefaults(fields.value)
  try {
    const data = await api.settings.get()
    for (const field of fields.value) {
      const value = (data || {})[field.key]
      form[field.key] = value !== undefined && value !== '' ? value : defaults[field.key]
    }
    snapshot.value = snapshotValue()
  } catch (err: unknown) {
    for (const field of fields.value) form[field.key] = defaults[field.key]
    loadError.value = '加载失败，请刷新页面后重试：' + (err instanceof Error ? err.message : String(err))
  }
}

async function save(): Promise<void> {
  if (!canEdit.value || saving.value) return
  saving.value = true
  saved.value = false
  saveError.value = ''
  try {
    const payload: Record<string, string> = {}
    for (const field of fields.value) payload[field.key] = form[field.key] ?? ''
    await api.settings.save(payload)
    for (const field of fields.value) {
      if ((form[field.key] ?? '') === '') form[field.key] = field.default
    }
    snapshot.value = snapshotValue()
    saved.value = true
  } catch (err: unknown) {
    saveError.value = '保存失败：' + (err instanceof Error ? err.message : String(err))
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

onMounted(load)
</script>

<style scoped>
.panel-hint { margin: -2px 0 14px; color: var(--ink-muted); font-size: 12.5px; }
.copy-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
.copy-columns :deep(.a-panel) { min-width: 0; }
.copy-columns .a-form-grid { grid-template-columns: 1fr; }
.reset-field { align-self: flex-start; padding: 0; height: 22px; margin-top: -2px; color: var(--ink-muted); font-size: 11.5px; }
.reset-field:hover { color: var(--blue); }
@media (max-width: 1000px) {
  .copy-columns { grid-template-columns: 1fr; }
}
</style>
