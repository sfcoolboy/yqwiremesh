<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>首页内容</h1>
        <p class="sub">首页的文案和图片都在这里改。按前台区块分页签，改完点「保存本区块」，前台刷新即可看到。</p>
      </div>
      <div class="head-status">
        <span v-if="!canEdit" class="readonly">只读账号，无保存权限</span>
        <button class="btn-link" @click="reload">重新加载</button>
      </div>
    </div>

    <p v-if="loadError" class="error">{{ loadError }}</p>

    <div class="block-tabs">
      <button
        v-for="block in blocks"
        :key="block.key"
        class="block-tab"
        :class="{ active: activeKey === block.key, dirty: isDirty(block.key) }"
        @click="switchBlock(block.key)"
      >
        {{ block.label }}<span v-if="isDirty(block.key)" class="dot">•</span>
      </button>
    </div>

    <div v-if="activeBlock" class="block-body">
      <div class="block-intro">
        <span>{{ activeBlock.intro }}</span>
        <RouterLink v-if="activeBlock.newsLink" to="/admin/home-news" class="btn-link">去展会管理 →</RouterLink>
      </div>

      <div class="block-grid">
        <div class="fields">
          <div v-for="(group, gi) in activeBlock.groups" :key="gi" class="field-group">
            <h3 v-if="group.title">{{ group.title }}</h3>
            <p v-if="group.desc" class="group-desc">{{ group.desc }}</p>
            <label v-for="field in group.fields" :key="field.key" class="field">
              <span class="field-label">{{ field.label }}</span>
              <textarea
                v-if="field.type === 'textarea'"
                v-model="forms[activeBlock.key][field.key]"
                :rows="field.rows || 2"
                :placeholder="field.placeholder"
                :disabled="!canEdit"
              />
              <select
                v-else-if="field.type === 'boolean'"
                v-model="forms[activeBlock.key][field.key]"
                :disabled="!canEdit"
              >
                <option value="true">显示</option>
                <option value="false">不显示</option>
              </select>
              <input
                v-else
                v-model="forms[activeBlock.key][field.key]"
                :type="field.type === 'number' ? 'number' : 'text'"
                :placeholder="field.placeholder"
                :disabled="!canEdit"
              />
              <small v-if="field.hint" class="field-hint">{{ field.hint }}</small>
            </label>
          </div>

          <details v-if="activeBlock.styleGroups && activeBlock.styleGroups.length" class="style-panel">
            <summary>文字样式（字号 / 颜色 / 粗细，留空 = 使用前台默认）</summary>
            <div v-for="(group, gi) in activeBlock.styleGroups" :key="'s' + gi" class="style-group">
              <h4>{{ group.title }}</h4>
              <div v-for="field in group.fields" :key="field.key" class="style-row">
                <span class="style-label">{{ field.label }}</span>
                <template v-if="field.type === 'color'">
                  <input
                    type="color"
                    class="color-input"
                    :value="forms[activeBlock.key][field.key] || field.defaultColor || '#000000'"
                    :disabled="!canEdit"
                    @input="onColorInput(field.key, $event)"
                  />
                  <code class="style-value">{{ forms[activeBlock.key][field.key] || field.defaultColor || '默认' }}</code>
                  <button v-if="canEdit" class="btn-clear" type="button" @click="clearStyle(field.key)">恢复默认</button>
                </template>
                <select
                  v-else-if="field.type === 'weight'"
                  v-model="forms[activeBlock.key][field.key]"
                  :disabled="!canEdit"
                >
                  <option value="">默认（{{ field.placeholder }}）</option>
                  <option value="400">正常 400</option>
                  <option value="500">中等 500</option>
                  <option value="700">加粗 700</option>
                </select>
                <input
                  v-else
                  v-model="forms[activeBlock.key][field.key]"
                  type="number"
                  min="10"
                  max="72"
                  :placeholder="field.placeholder"
                  :disabled="!canEdit"
                />
                <small v-if="field.hint" class="field-hint">{{ field.hint }}</small>
              </div>
            </div>
          </details>

          <div v-if="activeBlock.factoryPick" class="field-group">
            <h3>选择首页展示的工厂图片（最多 4 张）</h3>
            <p class="group-desc">图片本身在「图片管理 → 工厂图片」维护；这里只控制哪几张出现在首页，勾选后点下方「保存本区块」生效。</p>
            <div class="factory-list">
              <label v-for="img in factoryImages" :key="img.id" class="factory-item">
                <input
                  type="checkbox"
                  :checked="isFactorySelected(img.id)"
                  :disabled="!canEdit || (!isFactorySelected(img.id) && factorySelection.length >= 4)"
                  @change="toggleFactory(img.id)"
                />
                <img :src="img.imageUrl" alt="" />
                <span>{{ img.caption || img.title || '未命名' }}</span>
              </label>
              <div v-if="!factoryImages.length" class="empty">暂无工厂图片，请先到「图片管理 → 工厂图片」上传。</div>
            </div>
            <p class="factory-count" :class="{ warn: factorySelection.length > 4 }">
              已选 {{ factorySelection.length }} / 4 张（未选 {{ Math.max(0, factoryImages.length - factorySelection.length) }} 张）
            </p>
            <p v-if="factorySelection.length > 4" class="error">
              当前已选超过 4 张，请先取消勾选到 4 张以内再保存（首页只展示前 4 张）。
            </p>
          </div>

          <div class="save-row">
            <button
              class="btn-save"
              :disabled="!canEdit || saving || !isDirty(activeBlock.key) || factoryOverLimit"
              @click="saveBlock"
            >
              {{ saving ? '保存中...' : '保存本区块' }}
            </button>
            <span v-if="saveSuccess" class="ok">已保存，前台刷新即可看到</span>
            <span v-if="saveError" class="error">{{ saveError }}</span>
          </div>
        </div>

        <div class="images">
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
          <div v-else-if="!activeBlock.images" class="image-placeholder">
            <p>这个区块没有图片。</p>
            <p v-if="activeBlock.newsLink">展会图片请到「展会管理」维护（4 个标签，每条 3–4 张图）。</p>
            <p v-if="activeBlock.factoryPick">工厂图片在「图片管理 → 工厂图片」上传，在本页勾选是否显示在首页。</p>
          </div>
        </div>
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
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { api } from '../../api'
import { HOME_BLOCKS } from '../../composables/homeContentBlocks'
import { hasPermission } from '../../utils/auth'
import BlockImageList from '../../components/Admin/BlockImageList.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

const blocks = HOME_BLOCKS
const router = useRouter()
const canEdit = computed(() => hasPermission('settings.edit'))

const activeKey = ref(blocks[0].key)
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

const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

function defaultsFor(blockKey: string): Record<string, string> {
  const block = blocks.find((item) => item.key === blockKey)
  const result: Record<string, string> = {}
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

function isFactorySelected(id: number): boolean {
  return factorySelection.value.includes(id)
}

async function loadSettings(): Promise<void> {
  const data = await api.settings.get()
  settings.value = (data || {}) as Record<string, string>
  buildForms()
}

async function loadImages(): Promise<void> {
  const all = await api.factoryImages.adminList()
  images.value = Array.isArray(all) ? all : []
  factoryImages.value = images.value.filter((img) => img.type === 'factory')
  factorySelection.value = factoryImages.value.filter((img) => img.showOnHome !== false).map((img) => img.id)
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

function toggleFactory(id: number): void {
  if (!canEdit.value) return
  const index = factorySelection.value.indexOf(id)
  if (index >= 0) {
    factorySelection.value = factorySelection.value.filter((item) => item !== id)
  } else {
    if (factorySelection.value.length >= 4) {
      saveError.value = '首页最多展示 4 张工厂图片，请先取消一张'
      return
    }
    factorySelection.value = [...factorySelection.value, id]
  }
  saveError.value = ''
  saveSuccess.value = false
}

function onColorInput(key: string, event: Event): void {
  const value = (event.target as HTMLInputElement).value
  forms[activeBlock.value.key][key] = value
}

function clearStyle(key: string): void {
  forms[activeBlock.value.key][key] = ''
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
.page { flex: 1; min-height: 0; overflow-y: auto; padding: 24px 28px; box-sizing: border-box; }
.page-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 16px; }
.page-head h1 { margin: 0 0 6px; font-size: 22px; }
.sub { margin: 0; color: #666; font-size: 13px; line-height: 1.6; }
.head-status { display: flex; align-items: center; gap: 12px; }
.readonly { font-size: 12px; color: #c0392b; }
.btn-link { border: 0; background: transparent; color: #00a2e9; font-size: 13px; cursor: pointer; text-decoration: none; }
.block-tabs { display: flex; flex-wrap: wrap; gap: 6px; border-bottom: 1px solid #e6e6e6; padding-bottom: 10px; margin-bottom: 14px; }
.block-tab { padding: 8px 14px; border: 1px solid #e0e0e0; background: #fff; border-radius: 4px; font-size: 13px; cursor: pointer; color: #444; }
.block-tab.active { background: #00a2e9; border-color: #00a2e9; color: #fff; }
.block-tab.dirty { border-color: #e6a23c; }
.dot { color: #e6a23c; margin-left: 4px; }
.block-tab.active .dot { color: #fff; }
.block-intro { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; color: #777; background: #f7f9fa; border-radius: 4px; padding: 10px 14px; margin-bottom: 14px; }
.block-grid { display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 18px; align-items: start; }
.fields { display: flex; flex-direction: column; gap: 14px; }
.field-group { background: #fff; border: 1px solid #e6e6e6; border-radius: 6px; padding: 14px 16px; }
.field-group h3 { margin: 0 0 10px; font-size: 14px; }
.group-desc { margin: 0 0 10px; font-size: 12px; color: #888; }
.field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
.field-label { font-size: 13px; color: #555; }
.field input, .field textarea, .field select { padding: 7px 10px; border: 1px solid #dcdcdc; border-radius: 4px; font-size: 13px; font-family: inherit; }
.field input:disabled, .field textarea:disabled, .field select:disabled { background: #f5f6f8; color: #777; }
.field-hint { color: #999; font-size: 11px; }
.save-row { display: flex; align-items: center; gap: 12px; }
.btn-save { padding: 9px 22px; background: #00a2e9; border: 1px solid #00a2e9; color: #fff; border-radius: 4px; font-size: 14px; cursor: pointer; }
.btn-save:disabled { opacity: .5; cursor: not-allowed; }
.ok { color: #2e7d32; font-size: 13px; }
.error { color: #c0392b; font-size: 13px; }
.images { position: sticky; top: 16px; }
.image-placeholder { background: #fff; border: 1px dashed #dcdcdc; border-radius: 6px; padding: 24px; font-size: 13px; color: #888; line-height: 1.8; }
.factory-list { display: flex; flex-direction: column; gap: 8px; }
.factory-item { display: flex; align-items: center; gap: 10px; font-size: 13px; color: #444; }
.factory-item img { width: 64px; height: 44px; object-fit: cover; border-radius: 3px; background: #f2f4f5; }
.factory-count { font-size: 12px; color: #666; margin: 8px 0 0; }
.factory-count.warn { color: #c0392b; font-weight: 600; }
.style-panel { background: #fff; border: 1px solid #e6e6e6; border-radius: 6px; padding: 12px 16px; }
.style-panel summary { cursor: pointer; font-size: 13px; font-weight: 600; color: #444; }
.style-group { margin-top: 12px; }
.style-group h4 { margin: 0 0 8px; font-size: 13px; color: #555; }
.style-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.style-label { width: 140px; font-size: 12px; color: #666; }
.style-row input[type=number], .style-row select { width: 120px; padding: 6px 8px; border: 1px solid #dcdcdc; border-radius: 4px; font-size: 13px; }
.color-input { width: 44px; height: 30px; padding: 2px; border: 1px solid #dcdcdc; border-radius: 4px; background: #fff; }
.style-value { font-size: 12px; color: #777; }
.btn-clear { border: 0; background: transparent; color: #00a2e9; font-size: 12px; cursor: pointer; }
.empty { color: #999; font-size: 13px; }
@media (max-width: 1100px) {
  .block-grid { grid-template-columns: 1fr; }
  .images { position: static; }
}
</style>
