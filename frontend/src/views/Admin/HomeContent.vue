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

          <div v-if="activeBlock.factoryPick" class="field-group">
            <h3>选择首页展示的工厂图片（最多 4 张）</h3>
            <p class="group-desc">图片本身在「图片管理 → 工厂图片」维护；这里只控制哪几张出现在首页。</p>
            <div class="factory-list">
              <label v-for="img in factoryImages" :key="img.id" class="factory-item">
                <input
                  type="checkbox"
                  :checked="img.showOnHome !== false"
                  :disabled="!canEdit || (img.showOnHome === false && selectedFactoryCount >= 4)"
                  @change="toggleFactory(img)"
                />
                <img :src="img.imageUrl" alt="" />
                <span>{{ img.caption || img.title || '未命名' }}</span>
              </label>
              <div v-if="!factoryImages.length" class="empty">暂无工厂图片，请先到「图片管理 → 工厂图片」上传。</div>
            </div>
            <p class="factory-count">当前已选 {{ selectedFactoryCount }} 张</p>
          </div>

          <div class="save-row">
            <button class="btn-save" :disabled="!canEdit || saving || !isDirty(activeBlock.key)" @click="saveBlock">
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
  block?.groups.forEach((group) => {
    group.fields.forEach((field) => {
      result[field.key] = field.type === 'boolean' ? 'false' : ''
    })
  })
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

function isDirty(blockKey: string): boolean {
  if (!forms[blockKey] || !snapshots[blockKey]) return false
  return JSON.stringify(forms[blockKey]) !== snapshots[blockKey]
}

const activeBlock = computed(() => blocks.find((item) => item.key === activeKey.value) || blocks[0])

const currentImages = computed(() => {
  const def = activeBlock.value.images
  if (!def) return null
  return images.value
    .filter((img) => img.type === def.type && (!def.page || img.page === def.page))
    .sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0) || a.id - b.id)
})

const selectedFactoryCount = computed(() => factoryImages.value.filter((img) => img.showOnHome !== false).length)

async function loadSettings(): Promise<void> {
  const data = await api.settings.get()
  settings.value = (data || {}) as Record<string, string>
  buildForms()
}

async function loadImages(): Promise<void> {
  const all = await api.factoryImages.adminList()
  images.value = Array.isArray(all) ? all : []
  factoryImages.value = images.value.filter((img) => img.type === 'factory')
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
  saving.value = true
  saveError.value = ''
  saveSuccess.value = false
  try {
    const payload = forms[block.key]
    const saved = await api.pageContent.saveHomeBlock(block.key, payload)
    const next = { ...payload, ...(saved as Record<string, string>) }
    forms[block.key] = next
    snapshots[block.key] = JSON.stringify(next)
    saveSuccess.value = true
    window.setTimeout(() => { saveSuccess.value = false }, 3000)
  } catch (err: any) {
    saveError.value = '保存失败：' + err.message
  } finally {
    saving.value = false
  }
}

async function toggleFactory(img: any): Promise<void> {
  if (!canEdit.value) return
  const next = img.showOnHome === false
  if (next && selectedFactoryCount.value >= 4) return
  try {
    await api.factoryImages.update(img.id, { ...img, showOnHome: next })
    await loadImages()
  } catch (err: any) {
    loadError.value = '更新工厂图片失败：' + err.message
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
.page { padding: 24px 28px; }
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
.empty { color: #999; font-size: 13px; }
@media (max-width: 1100px) {
  .block-grid { grid-template-columns: 1fr; }
  .images { position: static; }
}
</style>
