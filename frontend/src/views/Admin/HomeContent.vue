<template>
  <div class="a-page has-action-bar">
    <PageHeader title="首页配置" desc="按前台区块维护文案与图片；改完点右下角「保存本区块」，前台刷新即可看到">
      <StatusTag v-if="!canEdit" tone="neutral">只读账号，无保存权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>
      <p v-if="saveSuccess" class="a-success-text ok" role="status">已保存，前台刷新即可看到</p>
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>

      <details class="style-panel a-surface home-seo-panel">
        <summary>首页 SEO（标题与描述，留空 = 默认）</summary>
        <p v-if="seoNotice" class="a-success-text ok" role="status">{{ seoNotice }}</p>
        <p v-if="seoError" class="a-error-text" role="alert">{{ seoError }}</p>
        <div class="seo-field-list">
          <label v-for="field in HOME_SEO_FIELDS" :key="field.key" class="a-field" :class="{ 'is-wide': field.type === 'textarea' }">
            <span class="a-field-label">{{ field.label }}</span>
            <textarea
              v-if="field.type === 'textarea'"
              v-model="seoForm[field.key]"
              class="a-textarea"
              :rows="field.rows || 2"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <input
              v-else
              v-model="seoForm[field.key]"
              class="a-input"
              type="text"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <button type="button" class="a-btn a-btn-text seo-reset" :disabled="!canEdit" @click="resetSeoField(field)">恢复默认</button>
          </label>
        </div>
        <div class="seo-save-row">
          <button type="button" class="a-btn a-btn-primary a-btn-sm btn-save-home-seo" :disabled="!canEdit || !seoDirty || seoSaving" @click="saveSeo">
            {{ seoSaving ? '保存中…' : '保存首页 SEO' }}
          </button>
        </div>
      </details>

      <div class="block-tabs a-groove">
        <button
          v-for="block in blocks"
          :key="block.key"
          type="button"
          class="block-tab"
          :class="{ active: activeKey === block.key, dirty: isDirty(block.key) }"
          @click="switchBlock(block.key)"
        >
          {{ block.label }}<span v-if="isDirty(block.key)" class="dot" aria-label="有未保存修改">•</span>
        </button>
      </div>

      <template v-if="activeBlock">
        <div class="block-intro">
          <span>{{ activeBlock.intro }}</span>
          <label v-if="activeBlock.visibleKey" class="block-visible-switch" :class="{ disabled: !canEdit }">
            <input
              v-model="forms[activeBlock.key][activeBlock.visibleKey]"
              type="checkbox"
              true-value="true"
              false-value="false"
              :disabled="!canEdit"
            />
            前台显示
          </label>
        </div>

        <div class="block-grid" :class="{ 'is-single': activeBlock.key === 'news' || activeBlock.key === 'header' || activeBlock.key === 'factory' }">
          <div class="fields">
            <section v-for="(group, gi) in activeBlock.groups" :key="gi" class="field-group a-surface">
              <h3 v-if="group.title">{{ group.title }}</h3>
              <p v-if="group.desc" class="group-desc">{{ group.desc }}</p>
              <label v-for="field in group.fields" :key="field.key" class="a-field field">
                <span class="a-field-label">{{ field.label }}</span>
                <textarea
                  v-if="field.type === 'textarea'"
                  v-model="forms[activeBlock.key][field.key]"
                  class="a-textarea"
                  :rows="field.rows || 2"
                  :placeholder="field.placeholder"
                  :disabled="!canEdit"
                />
                <select
                  v-else-if="field.type === 'boolean'"
                  v-model="forms[activeBlock.key][field.key]"
                  class="a-select"
                  :disabled="!canEdit"
                >
                  <option value="true">显示</option>
                  <option value="false">不显示</option>
                </select>
                <AdminColorField
                  v-else-if="field.type === 'color'"
                  v-model="forms[activeBlock.key][field.key]"
                  :default-color="field.placeholder"
                  :disabled="!canEdit"
                />
                <input
                  v-else
                  v-model="forms[activeBlock.key][field.key]"
                  class="a-input"
                  :type="field.type === 'number' ? 'number' : 'text'"
                  :placeholder="field.placeholder"
                  :disabled="!canEdit"
                />
                <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
              </label>
            </section>

            <details v-if="activeBlock.styleGroups && activeBlock.styleGroups.length" class="style-panel a-surface">
              <summary>文字样式（字号 / 颜色 / 粗细，留空 = 使用前台默认）</summary>
              <div v-for="(group, gi) in activeBlock.styleGroups" :key="'s' + gi" class="style-group">
                <h4>{{ group.title }}</h4>
                <div v-for="field in group.fields" :key="field.key" class="style-row">
                  <span class="style-label">{{ field.label }}</span>
                  <AdminColorField
                    v-if="field.type === 'color'"
                    v-model="forms[activeBlock.key][field.key]"
                    :default-color="field.defaultColor"
                    :disabled="!canEdit"
                  />
                  <select
                    v-else-if="field.type === 'weight'"
                    v-model="forms[activeBlock.key][field.key]"
                    class="a-select"
                    :disabled="!canEdit"
                  >
                    <option value="">默认（{{ field.placeholder }}）</option>
                    <option value="400">正常 400</option>
                    <option value="500">中等 500</option>
                    <option value="700">加粗 700</option>
                  </select>
                  <select
                    v-else-if="field.type === 'italic'"
                    v-model="forms[activeBlock.key][field.key]"
                    class="a-select"
                    :disabled="!canEdit"
                  >
                    <option value="">默认（正体 normal）</option>
                    <option value="normal">正体 normal</option>
                    <option value="italic">斜体 italic</option>
                  </select>
                  <input
                    v-else
                    v-model="forms[activeBlock.key][field.key]"
                    class="a-input"
                    type="number"
                    min="10"
                    max="72"
                    :placeholder="field.placeholder"
                    :disabled="!canEdit"
                  />
                  <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
                </div>
              </div>
            </details>

            <FactoryImageManager
              v-if="activeBlock.factoryPick"
              :images="factoryImages"
              :selected="factorySelection"
              :can-select="canEdit"
              @update:selected="onFactorySelection"
              @reload="loadImages(true)"
            />

          </div>

          <div v-if="activeBlock.key !== 'news' && activeBlock.key !== 'header' && activeBlock.key !== 'factory'" class="images">
            <BlockImageList
              v-if="activeBlock.images && currentImages"
              :images="currentImages"
              :type="activeBlock.images.type"
              :page="activeBlock.images.page"
              :min="activeBlock.images.min"
              :max="activeBlock.images.max"
              :hint="activeBlock.images.hint"
              :title-label="activeBlock.images.titleLabel"
              :subtitle-label="activeBlock.images.subtitleLabel"
              :link-label="activeBlock.images.linkLabel"
              @changed="loadImages"
            />
            <div v-else-if="!activeBlock.images" class="image-placeholder a-surface">
              <p>这个区块没有图片。</p>
              <p v-if="activeBlock.newsLink">展会图片请到「展会管理」维护（4 个标签，每条 3–4 张图）。</p>
              <p v-if="activeBlock.factoryPick">工厂图片在「图片管理 → 工厂图片」上传，在本页勾选是否显示在首页。</p>
            </div>
          </div>
        </div>

        <section v-if="activeBlock.key === 'news'" class="exhibition-embed">
          <ExhibitionSlotsEditor />
        </section>

      </template>
    </div>

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />

    <AdminActionBar>
      <button type="button" class="a-btn a-btn-secondary" @click="reload">重新加载</button>
      <button
        class="a-btn a-btn-primary btn-save"
        :disabled="!canEdit || saving || !isDirty(activeBlock.key) || factoryOverLimit"
        @click="saveBlock"
      >
        {{ saving ? '保存中…' : '保存本区块' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import { HOME_BLOCKS } from '../../composables/homeContentBlocks'
import { HOME_SEO_FIELDS, copyDefaults, type CopyField } from '../../composables/pageCopyConfig'
import { hasPermission } from '../../utils/auth'
import AdminColorField from '../../components/Admin/AdminColorField.vue'
import BlockImageList from '../../components/Admin/BlockImageList.vue'
import FactoryImageManager from '../../components/Admin/FactoryImageManager.vue'
import ExhibitionSlotsEditor from '../../components/Admin/ExhibitionSlotsEditor.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'

const blocks = HOME_BLOCKS
const router = useRouter()
const route = useRoute()
const canEdit = computed(() => hasPermission('settings.edit'))

const initialBlockKey = typeof route.query.block === 'string' && blocks.some((block) => block.key === route.query.block)
  ? String(route.query.block)
  : blocks[0].key
const activeKey = ref(initialBlockKey)
const settings = ref<Record<string, string>>({})
const images = ref<any[]>([])
const factoryImages = ref<any[]>([])
const loadError = ref('')

const forms = reactive<Record<string, Record<string, string>>>({})
const snapshots = reactive<Record<string, string>>({})
buildForms()

const saving = ref(false)
const saveError = ref('')
const saveSuccess = ref(false)

const seoDefaults = copyDefaults(HOME_SEO_FIELDS)
const seoForm = reactive<Record<string, string>>({ ...seoDefaults })
const seoSnapshot = ref('')
const seoDirty = computed(() => JSON.stringify(seoForm) !== seoSnapshot.value)
const seoSaving = ref(false)
const seoNotice = ref('')
const seoError = ref('')

function loadSeo(): void {
  const source = settings.value || {}
  for (const field of HOME_SEO_FIELDS) {
    const value = source[field.key]
    seoForm[field.key] = value !== undefined && value !== '' ? value : (seoDefaults[field.key] ?? '')
  }
  seoSnapshot.value = JSON.stringify(seoForm)
}
function resetSeoField(field: CopyField): void {
  if (!canEdit.value) return
  seoForm[field.key] = field.default
}
async function saveSeo(): Promise<void> {
  if (!canEdit.value || seoSaving.value) return
  seoSaving.value = true
  seoNotice.value = ''
  seoError.value = ''
  try {
    const payload: Record<string, string> = {}
    for (const field of HOME_SEO_FIELDS) payload[field.key] = seoForm[field.key] ?? ''
    await api.settings.save(payload)
    for (const field of HOME_SEO_FIELDS) {
      if ((seoForm[field.key] ?? '') === '') seoForm[field.key] = field.default
    }
    seoSnapshot.value = JSON.stringify(seoForm)
    seoNotice.value = '首页 SEO 已保存，网站将在约 2-10 分钟内自动更新'
  } catch (err: any) {
    seoError.value = '保存首页 SEO 失败：' + (err?.message || err)
  } finally {
    seoSaving.value = false
  }
}

const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

function defaultsFor(blockKey: string): Record<string, string> {
  const block = blocks.find((item) => item.key === blockKey)
  const result: Record<string, string> = {}
  if (block?.visibleKey) result[block.visibleKey] = 'true'
  const apply = (groups?: { fields: { key: string; type?: string }[] }[]) => {
    groups?.forEach((group) => {
      group.fields.forEach((field) => {
        result[field.key] = field.type === 'boolean' ? 'false' : ''
      })
    })
  }
  apply(block?.groups)
  apply(block?.styleGroups)
  return result
}

function buildForms(): void {
  for (const block of blocks) {
    const base = defaultsFor(block.key)
    for (const key of Object.keys(base)) {
      const value = settings.value[key]
      if (value !== undefined) base[key] = value
    }
    forms[block.key] = base
    snapshots[block.key] = JSON.stringify(base)
  }
}

function factorySelectionDirty(): boolean {
  if (!factoryImages.value.length) return false
  const selected = new Set(factorySelection.value)
  return factoryImages.value.some((img) => (img.showOnHome !== false) !== selected.has(img.id))
}

function isDirty(blockKey: string): boolean {
  if (!forms[blockKey] || !snapshots[blockKey]) return false
  const textDirty = JSON.stringify(forms[blockKey]) !== snapshots[blockKey]
  if (blockKey === 'factory') return textDirty || factorySelectionDirty()
  return textDirty
}

const activeBlock = computed(() => blocks.find((item) => item.key === activeKey.value) || blocks[0])

const currentImages = computed(() => {
  const def = activeBlock.value.images
  if (!def) return null
  return images.value
    .filter((img) => img.type === def.type && (!def.page || img.page === def.page))
    .sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0) || a.id - b.id)
})

const factorySelection = ref<number[]>([])
const factoryOverLimit = computed(() => activeBlock.value.key === 'factory' && factorySelection.value.length > 4)

function onFactorySelection(next: number[]): void {
  factorySelection.value = next
  saveError.value = ''
  saveSuccess.value = false
}

async function loadSettings(): Promise<void> {
  const data = await api.settings.get()
  settings.value = (data || {}) as Record<string, string>
  buildForms()
  loadSeo()
}

async function loadImages(preserveSelection = false): Promise<void> {
  const previous = factorySelection.value
  const all = await api.factoryImages.adminList()
  images.value = Array.isArray(all) ? all : []
  factoryImages.value = images.value.filter((img) => img.type === 'factory')
  if (preserveSelection) {
    const existing = new Set(factoryImages.value.map((img) => img.id))
    factorySelection.value = previous.filter((id) => existing.has(id))
  } else {
    factorySelection.value = factoryImages.value.filter((img) => img.showOnHome !== false).map((img) => img.id)
  }
}

async function reload(): Promise<void> {
  loadError.value = ''
  saveSuccess.value = false
  try {
    await Promise.all([loadSettings(), loadImages()])
  } catch (err: any) {
    loadError.value = '加载失败：' + err.message
  }
}

async function switchBlock(key: string): Promise<void> {
  if (key === activeKey.value) return
  activeKey.value = key
  saveError.value = ''
  saveSuccess.value = false
}

async function saveBlock(): Promise<void> {
  const block = activeBlock.value
  if (!canEdit.value) return
  if (block.key === 'factory' && factorySelection.value.length > 4) {
    saveError.value = '已选超过 4 张，请先取消到 4 张以内再保存'
    return
  }
  saving.value = true
  saveError.value = ''
  saveSuccess.value = false
  try {
    const payload = forms[block.key]
    const saved = await api.pageContent.saveHomeBlock(block.key, payload)
    const next = { ...payload, ...(saved as Record<string, string>) }
    forms[block.key] = next
    snapshots[block.key] = JSON.stringify(next)

    if (block.key === 'factory') {
      const selected = new Set(factorySelection.value)
      for (const img of factoryImages.value) {
        const nextValue = selected.has(img.id)
        if ((img.showOnHome !== false) !== nextValue) {
          await api.factoryImages.update(img.id, { ...img, showOnHome: nextValue })
        }
      }
      await loadImages()
    }

    saveSuccess.value = true
    window.setTimeout(() => { saveSuccess.value = false }, 3000)
  } catch (err: any) {
    saveError.value = '保存失败：' + err.message
  } finally {
    saving.value = false
  }
}



const anyDirty = computed(() => blocks.some((block) => isDirty(block.key)))

function cancelLeave(): void {
  leaveVisible.value = false
  pendingLeave.value = null
}

function confirmLeave(): void {
  leaveVisible.value = false
  for (const block of blocks) {
    snapshots[block.key] = JSON.stringify(forms[block.key])
  }
  const target = pendingLeave.value
  pendingLeave.value = null
  if (target) router.push(target)
}

onBeforeRouteLeave((to) => {
  if (!anyDirty.value) return true
  pendingLeave.value = to.fullPath
  leaveVisible.value = true
  return false
})

function beforeUnload(e: BeforeUnloadEvent): void {
  if (!anyDirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  reload()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
.block-tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: var(--r-sm); }
.block-tab { height: 30px; padding: 0 14px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); white-space: nowrap; }
.block-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.block-tab .dot { color: var(--blue); margin-left: 4px; }
.block-intro { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--ink-muted); font-size: 12.5px; }
.block-visible-switch { display: inline-flex; align-items: center; gap: 6px; color: var(--ink); cursor: pointer; white-space: nowrap; }
.block-visible-switch.disabled { opacity: .55; cursor: not-allowed; }
.block-grid.is-single { grid-template-columns: 1fr; }
.block-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 18px; align-items: start; }
.fields { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.field-group { padding: 18px; }
.field-group h3 { margin: 0 0 4px; font-size: 14px; }
.group-desc { margin: 0 0 12px; color: var(--ink-muted); font-size: 12.5px; }
.field-group .field { margin-bottom: 12px; }
.field-group .field:last-child { margin-bottom: 0; }
.style-panel { padding: 14px 18px; }
.style-panel summary { cursor: pointer; font-size: 13px; font-weight: 600; }
.home-seo-panel { display: flex; flex-direction: column; gap: 10px; }
.seo-field-list { display: grid; grid-template-columns: 1fr; gap: 10px; margin-top: 10px; }
.seo-reset { align-self: flex-start; height: 22px; padding: 0; margin-top: -2px; color: var(--ink-muted); font-size: 11.5px; }
.seo-save-row { display: flex; justify-content: flex-end; margin-top: 8px; }
.style-group { margin-top: 14px; }
.style-group h4 { margin: 0 0 8px; font-size: 12.5px; color: var(--ink-2); }
.style-row { display: grid; grid-template-columns: 130px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 6px 0; }
.style-label { font-size: 12.5px; color: var(--ink-2); }
.style-row :deep(.color-field) { grid-column: 2 / -1; }
.field :deep(.color-field) { width: 100%; }
.field :deep(.color-field) .color-hex-input { flex: 1; min-width: 90px; }
.style-row .a-input { height: 30px; }
.factory-list { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.factory-item { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px; background: var(--surface-solid); font-size: 12px; cursor: pointer; }
.factory-item input { accent-color: var(--blue); }
.factory-item img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--r-xs); display: block; }
.factory-count { margin: 10px 0 0; font-size: 12.5px; color: var(--ink-muted); }
.factory-count.warn { color: var(--red-text); }
.a-empty-inline { grid-column: 1 / -1; padding: 20px; text-align: center; color: var(--ink-muted); font-size: 12.5px; border: 1px dashed var(--line-strong); border-radius: var(--r-sm); }

.exhibition-embed { min-width: 0; }
.images { min-width: 0; position: sticky; top: 0; }
.image-placeholder { padding: 22px; color: var(--ink-muted); font-size: 12.5px; }
.image-placeholder p { margin: 0 0 6px; }
@media (max-width: 1100px) {
  .block-grid { grid-template-columns: 1fr; }
  .images { position: static; }
  .factory-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 700px) {
  .style-row { grid-template-columns: 1fr; }
}
</style>

