<template>
  <div class="a-page has-action-bar">
    <PageHeader :title="`产品详情配置${categoryName ? ' · ' + categoryName : ''}`" desc="按分类配置产品详情页的工艺流程、包装运输与安装问答；该分类下所有产品共用。">
      <button type="button" class="a-btn a-btn-secondary" @click="goBack">返回类目管理</button>
    </PageHeader>

    <div class="a-stack">
      <p v-if="error" class="a-error-text" role="alert">{{ error }}</p>
      <p v-if="success" class="a-success-text" role="status">{{ success }}</p>
      <p v-if="loading" class="hint">加载中…</p>

      <template v-else>
        <Panel title="Technological Process" :meta="`${processSteps.length}/6 项`">
          <template #tools>
            <label class="detail-visible-switch">
              <input v-model="processEnabled" type="checkbox" :disabled="!canEdit" />
              前台显示
            </label>
          </template>
          <p class="a-field-hint">任意尺寸/比例均可上传，前台按原图比例完整展示、不裁剪水印；同组图片比例一致时排列更整齐。标题必填，说明可选（前台可见，有助于 SEO/GEO）。关闭「前台显示」后该模块不在产品详情页展示，内容保留。</p>
          <EmptyState v-if="!processSteps.length" title="暂无工艺步骤" desc="点击右下角「添加工艺步骤」。" />
          <div v-else class="cfg-grid">
            <article v-for="(item, index) in processSteps" :key="'process-' + index" class="cfg-card">
              <div class="cfg-index">{{ String(index + 1).padStart(2, '0') }}</div>
              <div class="cfg-thumb">
                <img v-if="item.imageUrl" :src="item.imageUrl" alt="" />
                <span v-else>未上传</span>
              </div>
              <ImageActions
                :uploading="uploadingKey === 'process-' + index"
                @file="(file) => uploadImage('process', index, file)"
                @picker="openPicker('process', index)"
                @url="(url) => addByUrl('process', index, url)"
              />
              <label class="a-field">
                <span class="a-field-label">标题</span>
                <input v-model="item.title" class="a-input" maxlength="200" placeholder="如：Stranded wire" />
              </label>
              <label class="a-field">
                <span class="a-field-label">说明（可选）</span>
                <textarea v-model="item.description" class="a-textarea" rows="3" maxlength="1000" placeholder="一句话说明该步骤" />
              </label>
              <div class="cfg-actions">
                <button type="button" class="a-btn a-btn-text" :disabled="index === 0" @click="move(processSteps, index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text" :disabled="index === processSteps.length - 1" @click="move(processSteps, index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text is-danger" @click="remove(processSteps, index)">删除</button>
              </div>
            </article>
          </div>
        </Panel>

        <Panel title="Packing Transportation" :meta="`${packingItems.length}/6 项`">
          <template #tools>
            <label class="detail-visible-switch">
              <input v-model="packingEnabled" type="checkbox" :disabled="!canEdit" />
              前台显示
            </label>
          </template>
          <p class="a-field-hint">任意尺寸/比例均可上传，前台按原图比例完整展示、不裁剪水印；同组图片比例一致时排列更整齐。标题必填，说明可选（前台可见，有助于 SEO/GEO）。关闭「前台显示」后该模块不在产品详情页展示，内容保留。</p>
          <EmptyState v-if="!packingItems.length" title="暂无包装项" desc="点击右下角「添加包装项」。" />
          <div v-else class="cfg-grid is-two">
            <article v-for="(item, index) in packingItems" :key="'pack-' + index" class="cfg-card">
              <div class="cfg-index">{{ String(index + 1).padStart(2, '0') }}</div>
              <div class="cfg-thumb is-wide">
                <img v-if="item.imageUrl" :src="item.imageUrl" alt="" />
                <span v-else>未上传</span>
              </div>
              <ImageActions
                :uploading="uploadingKey === 'packing-' + index"
                @file="(file) => uploadImage('packing', index, file)"
                @picker="openPicker('packing', index)"
                @url="(url) => addByUrl('packing', index, url)"
              />
              <label class="a-field">
                <span class="a-field-label">标题</span>
                <input v-model="item.title" class="a-input" maxlength="200" placeholder="如：Wooden case packing" />
              </label>
              <label class="a-field">
                <span class="a-field-label">说明（可选）</span>
                <textarea v-model="item.description" class="a-textarea" rows="3" maxlength="1000" placeholder="包装/运输说明" />
              </label>
              <div class="cfg-actions">
                <button type="button" class="a-btn a-btn-text" :disabled="index === 0" @click="move(packingItems, index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text" :disabled="index === packingItems.length - 1" @click="move(packingItems, index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text is-danger" @click="remove(packingItems, index)">删除</button>
              </div>
            </article>
          </div>
        </Panel>

        <Panel title="Installation Keynotes" :meta="`${faqs.length}/10 条`">
          <template #tools>
            <label class="detail-visible-switch">
              <input v-model="installationEnabled" type="checkbox" :disabled="!canEdit" />
              前台显示
            </label>
          </template>
          <p class="a-field-hint">以 Q/A 形式展示安装要点；问题与答案均必填，答案支持多行纯文本。关闭「前台显示」后该模块不在产品详情页展示，内容保留。</p>
          <EmptyState v-if="!faqs.length" title="暂无安装问答" desc="点击右下角「添加问答」。" />
          <div v-else class="cfg-faqs">
            <article v-for="(item, index) in faqs" :key="'faq-' + index" class="cfg-faq">
              <div class="cfg-index">{{ index + 1 }}</div>
              <div class="cfg-faq-body">
                <label class="a-field">
                  <span class="a-field-label">问题</span>
                  <input v-model="item.question" class="a-input" maxlength="500" placeholder="如：How to fix the grating clips?" />
                </label>
                <label class="a-field">
                  <span class="a-field-label">答案</span>
                  <textarea v-model="item.answer" class="a-textarea" rows="4" maxlength="5000" placeholder="回答内容，支持换行" />
                </label>
              </div>
              <div class="cfg-actions is-vertical">
                <button type="button" class="a-btn a-btn-text" :disabled="index === 0" @click="move(faqs, index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text" :disabled="index === faqs.length - 1" @click="move(faqs, index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text is-danger" @click="remove(faqs, index)">删除</button>
              </div>
            </article>
          </div>
        </Panel>
      </template>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
    <ConfirmDialog
      :visible="leaveDialog"
      title="离开页面"
      message="有未保存的修改，确定离开吗？"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />
    <AdminActionBar v-if="!loading">
      <button type="button" class="a-btn a-btn-secondary" :disabled="!canEdit || processSteps.length >= PROCESS_MAX" @click="addProcess">添加工艺步骤</button>
      <button type="button" class="a-btn a-btn-secondary" :disabled="!canEdit || packingItems.length >= PACKING_MAX" @click="addPacking">添加包装项</button>
      <button type="button" class="a-btn a-btn-secondary" :disabled="!canEdit || faqs.length >= INSTALLATION_MAX" @click="addFaq">添加问答</button>
      <button type="button" class="a-btn a-btn-primary" :disabled="!canEdit || saving || loading || !!uploadingKey" @click="save">
        {{ saving ? '保存中…' : '保存配置' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import ImageActions from '../../components/Admin/ImageActions.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import {
  parseProcessSteps,
  parsePackingItems,
  parseInstallationFaqs,
  PROCESS_MAX,
  PACKING_MAX,
  INSTALLATION_MAX,
} from '../../utils/detailSections'
import type { ProcessStep, PackingItem, InstallationFaq } from '../../utils/detailSections'

const route = useRoute()
const router = useRouter()
const categoryId = Number(route.params.id)
const categoryName = ref('')
const processSteps = ref<ProcessStep[]>([])
const packingItems = ref<PackingItem[]>([])
const faqs = ref<InstallationFaq[]>([])
const processEnabled = ref(true)
const packingEnabled = ref(true)
const installationEnabled = ref(true)
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const success = ref('')
const dirty = ref(false)
const uploadingKey = ref('')
const pickerVisible = ref(false)
const pickerTarget = ref<{ type: string; index: number } | null>(null)
const leaveDialog = ref(false)
let pendingNext: (() => void) | null = null

const canEdit = computed(() => hasPermission('category.detailConfig'))
const canSave = computed(() => canEdit.value && !loading.value && !saving.value && !uploadingKey.value)

watch([processEnabled, packingEnabled, installationEnabled], () => {
  if (!loading.value) dirty.value = true
})

onMounted(load)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [categories, config] = await Promise.all([
      api.categories.adminList('PRODUCT'),
      api.categories.detailConfig(categoryId),
    ])
    const category = (categories as any[]).find((item) => item.id === categoryId)
    categoryName.value = category?.nameEn || config?.categoryName || ''
    processSteps.value = parseProcessSteps(JSON.stringify(config?.processSteps || []))
    packingItems.value = parsePackingItems(JSON.stringify(config?.packingItems || []))
    faqs.value = parseInstallationFaqs(JSON.stringify(config?.installationFaqs || []))
    processEnabled.value = config?.processEnabled !== false
    packingEnabled.value = config?.packingEnabled !== false
    installationEnabled.value = config?.installationEnabled !== false
    dirty.value = false
  } catch (err: any) {
    error.value = '加载失败: ' + err.message
  } finally {
    loading.value = false
  }
}

function addProcess() {
  if (processSteps.value.length >= PROCESS_MAX) return
  processSteps.value.push({ imageUrl: '', title: '', description: '' })
  dirty.value = true
}

function addPacking() {
  if (packingItems.value.length >= PACKING_MAX) return
  packingItems.value.push({ imageUrl: '', title: '', description: '' })
  dirty.value = true
}

function addFaq() {
  if (faqs.value.length >= INSTALLATION_MAX) return
  faqs.value.push({ question: '', answer: '' })
  dirty.value = true
}

function remove(list: any[], index: number) {
  list.splice(index, 1)
  dirty.value = true
}

function move(list: any[], index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= list.length) return
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
  dirty.value = true
}

function openPicker(type: string, index: number) {
  pickerTarget.value = { type, index }
  pickerVisible.value = true
}

function onPickImage(url: string) {
  const target = pickerTarget.value
  pickerVisible.value = false
  if (!target) return
  setImage(target.type, target.index, url)
}

async function uploadImage(type: string, index: number, file: File) {
  uploadingKey.value = type + '-' + index
  error.value = ''
  try {
    const res = await api.upload.image(file, 'product')
    setImage(type, index, res.url)
  } catch (err: any) {
    error.value = '上传失败: ' + err.message
  } finally {
    uploadingKey.value = ''
  }
}

async function addByUrl(type: string, index: number, url: string) {
  uploadingKey.value = type + '-' + index
  error.value = ''
  try {
    const res = await api.upload.imageByUrl(url, 'product')
    setImage(type, index, res.url)
  } catch (err: any) {
    error.value = '添加失败: ' + err.message
  } finally {
    uploadingKey.value = ''
  }
}

function setImage(type: string, index: number, url: string) {
  const list = type === 'process' ? processSteps.value : packingItems.value
  if (list[index]) {
    list[index].imageUrl = url
    dirty.value = true
  }
}

async function save() {
  if (!canSave.value) return
  if (processSteps.value.length > PROCESS_MAX || packingItems.value.length > PACKING_MAX || faqs.value.length > INSTALLATION_MAX) {
    error.value = '数量超出上限，请检查'
    return
  }
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    await api.categories.saveDetailConfig(categoryId, {
      processSteps: processSteps.value,
      packingItems: packingItems.value,
      installationFaqs: faqs.value,
      processEnabled: processEnabled.value,
      packingEnabled: packingEnabled.value,
      installationEnabled: installationEnabled.value,
    })
    dirty.value = false
    success.value = '已保存，网站约 2–10 分钟更新。'
  } catch (err: any) {
    error.value = '保存失败: ' + err.message
  } finally {
    saving.value = false
  }
}

function goBack() {
  router.push('/admin/categories')
}

onBeforeRouteLeave((_to, _from, next) => {
  if (!dirty.value) {
    next()
    return
  }
  leaveDialog.value = true
  pendingNext = next
})

function cancelLeave() {
  leaveDialog.value = false
  pendingNext = null
}

function confirmLeave() {
  leaveDialog.value = false
  dirty.value = false
  if (pendingNext) pendingNext()
  pendingNext = null
}
</script>

<style scoped>
.detail-visible-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink); cursor: pointer; white-space: nowrap; }
.cfg-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.cfg-grid.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.cfg-card { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 14px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); }
.cfg-index { position: absolute; top: 10px; left: 10px; z-index: 1; display: inline-flex; align-items: center; justify-content: center; min-width: 26px; height: 22px; padding: 0 6px; border-radius: 999px; background: rgba(35, 109, 233, .12); color: #236de9; font-size: 11.5px; font-weight: 700; }
.cfg-thumb { display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 4 / 3; overflow: hidden; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-muted); color: var(--ink-muted); font-size: 12px; }
.cfg-thumb.is-wide { aspect-ratio: 3 / 2; }
.cfg-thumb img { width: 100%; height: 100%; object-fit: cover; }
.cfg-actions { display: flex; flex-wrap: wrap; gap: 4px; padding-top: 4px; border-top: 1px solid var(--line); }
.cfg-actions.is-vertical { flex-direction: column; border-top: 0; }
.cfg-faqs { display: flex; flex-direction: column; gap: 12px; }
.cfg-faq { display: flex; gap: 12px; padding: 14px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); }
.cfg-faq-body { flex: 1; min-width: 0; }
.cfg-faq .cfg-index { position: static; flex: 0 0 auto; }
@media (max-width: 1200px) { .cfg-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) { .cfg-grid, .cfg-grid.is-two { grid-template-columns: 1fr; } .cfg-faq { flex-wrap: wrap; } }
</style>
