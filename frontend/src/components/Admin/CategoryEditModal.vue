<template>
  <div v-if="visible" class="a-modal-overlay" @click.self="close">
    <div class="a-modal a-modal-lg category-edit-modal" role="dialog" aria-modal="true" aria-labelledby="category-modal-title">
      <div class="a-modal-head">
        <h2 id="category-modal-title" class="a-modal-title">
          {{ editing?.id ? '编辑类目' : '添加类目' }}（{{ typeLabel }}）
        </h2>
      </div>
      <div class="a-modal-body">
        <div class="a-form-grid">
          <div class="a-field is-wide">
            <span class="a-field-label">类目类型</span>
            <div v-if="!editing?.id" class="type-seg a-groove" role="radiogroup" aria-label="类目类型">
              <button
                v-for="t in availableTypes"
                :key="t.value"
                type="button"
                role="radio"
                :aria-checked="form.type === t.value"
                :class="['type-seg-item', { active: form.type === t.value }]"
                @click="form.type = t.value"
              >{{ t.label }}</button>
            </div>
            <div v-else class="type-readonly">
              <span class="type-seg-item active">{{ typeLabel }}</span>
              <span class="a-field-hint">已有类目不允许修改类型</span>
            </div>
          </div>

          <label class="a-field">
            <span class="a-field-label">类别名称 <span class="req">*</span></span>
            <input
              v-model="form.name"
              class="a-input"
              :maxlength="nameMaxLength"
              :placeholder="namePlaceholder"
            />
            <small v-if="form.type === 'FACTORY'" class="a-field-hint">显示在 Company 页作为分类标题（最多 80 字符）</small>
          </label>

          <label class="a-field">
            <span class="a-field-label">排序</span>
            <input v-model.number="form.sort" class="a-input" type="number" min="0" max="9999" />
            <small class="a-field-hint">非负整数，值越小越靠前（默认 0）</small>
          </label>

          <label class="a-field is-wide">
            <span class="a-field-label">Slug</span>
            <input
              v-model="form.slug"
              class="a-input"
              maxlength="120"
              :placeholder="form.type === 'FAQ' ? '留空自动生成，如 service-support' : '留空自动生成（如 steel-grating）'"
            />
            <small class="a-field-hint">
              {{ form.type === 'PRODUCT' || form.type === 'NEWS'
                ? '留空自动生成；修改产品/新闻类目的 Slug 会影响前台 URL，请谨慎。'
                : '留空自动生成；唯一标识，用于排序/外部引用。' }}
            </small>
          </label>

          <label class="a-field">
            <span class="a-field-label">状态</span>
            <select v-model="form.status" class="a-select">
              <option value="PUBLISHED">已发布</option>
              <option value="DRAFT">草稿（前台不展示）</option>
            </select>
            <small class="a-field-hint">新建默认草稿；从已发布改为草稿/下线时会二次确认；保存后约 2–10 分钟前台更新。</small>
          </label>

          <template v-if="form.type === 'PRODUCT'">
            <label class="a-field">
              <span class="a-field-label">归属导航 <span class="req">*</span></span>
              <select v-model.number="form.navGroupId" class="a-select">
                <option :value="null">请选择导航分组</option>
                <option v-for="group in navGroups" :key="group.id" :value="group.id">{{ group.name }}</option>
              </select>
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">描述</span>
              <textarea v-model="form.description" class="a-textarea" rows="3" />
            </label>
            <div class="a-field is-wide">
              <span class="a-field-label">页面内容段（GEO）</span>
              <GeoContentEditor v-model="form.contentSections" />
            </div>
            <div v-if="editing?.id" class="a-field is-wide">
              <span class="a-field-label">参数展示顺序</span>
              <div v-if="categoryParams.length" class="param-order-list">
                <div
                  v-for="(param, index) in categoryParams"
                  :key="param.id"
                  class="param-order-row"
                  :class="{ dragging: draggedParamIndex === index, 'drag-over': dragOverParamIndex === index }"
                  draggable="true"
                  @dragstart="startParamDrag(index, $event)"
                  @dragover.prevent="setParamDragOver(index)"
                  @drop.prevent="dropParam(index)"
                  @dragend="endParamDrag"
                >
                  <span class="drag-handle" title="拖动排序" aria-hidden="true">⋮⋮</span>
                  <span class="param-order-index">{{ index + 1 }}</span>
                  <span class="param-order-name">{{ param.name }}</span>
                  <span class="param-order-unit">{{ param.unit || '无单位' }}</span>
                  <input v-model="param.group" class="param-order-group" maxlength="80" placeholder="规格分组（可选），如 Structure & Dimensions" />
                </div>
              </div>
              <div v-else class="param-order-empty">暂无已分配参数</div>
            </div>
            <div class="a-field is-wide">
              <span class="a-field-label">分类图片</span>
              <ImageActions :uploading="imageUploading" :url-loading="imageUrlLoading" @file="onFileSelect" @picker="pickerVisible = true" @url="onUrlConfirm" />
              <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" alt="分类图片预览" />
            </div>
          </template>

          <template v-else-if="form.type === 'NEWS'">
            <label class="a-field is-wide">
              <span class="a-field-label">描述</span>
              <textarea v-model="form.description" class="a-textarea" rows="3" />
            </label>
            <div class="a-field is-wide">
              <span class="a-field-label">分类图片</span>
              <ImageActions :uploading="imageUploading" :url-loading="imageUrlLoading" @file="onFileSelect" @picker="pickerVisible = true" @url="onUrlConfirm" />
              <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" alt="分类图片预览" />
            </div>
          </template>

          <div v-else-if="form.type === 'FACTORY'" class="a-field is-wide type-note">
            <span class="a-field-label">说明</span>
            <p>工厂页类目仅需名称、排序与状态；Company Environment 页面图片请在「Company页配置」中按类目维护，不在本弹窗上传。</p>
          </div>

          <div v-else class="a-field is-wide type-note">
            <span class="a-field-label">说明</span>
            <p>FAQ 类目仅需名称、Slug、排序与状态；FAQ 问答内容请在「FAQ页配置 → 问答管理」中维护，不在本弹窗编辑。</p>
          </div>
        </div>

        <p v-if="error" class="a-field-error" role="alert">{{ error }}</p>
      </div>
      <div class="a-modal-foot">
        <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="close">取消</button>
        <button type="button" class="a-btn a-btn-primary btn-save-category" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </div>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />

    <ConfirmDialog
      :visible="offlineVisible"
      title="下线确认"
      :message="offlineMessage"
      confirm-text="确认下线并保存"
      :loading="saving"
      @cancel="cancelOffline"
      @confirm="confirmOffline"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { api } from '../../api'
import ImagePicker from '../ImagePicker.vue'
import ImageActions from './ImageActions.vue'
import GeoContentEditor from '../GeoContentEditor.vue'
import ConfirmDialog from '../ConfirmDialog.vue'


type CategoryType = 'PRODUCT' | 'NEWS' | 'FACTORY' | 'FAQ'

const props = defineProps<{
  visible: boolean
  initialType: CategoryType
  editing: any | null
  navGroups: any[]
  allowFaq?: boolean
}>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', payload: { type: CategoryType }): void
}>()

const TYPE_OPTIONS: Array<{ value: CategoryType; label: string }> = [
  { value: 'PRODUCT', label: '产品类目' },
  { value: 'NEWS', label: '新闻类目' },
  { value: 'FACTORY', label: '工厂页类目' },
  { value: 'FAQ', label: 'FAQ 类目' },
]

const form = reactive<{
  type: CategoryType
  name: string
  slug: string
  sort: number
  status: string
  navGroupId: number | null
  description: string
  imageUrl: string
  contentSections: string
}>({
  type: 'PRODUCT',
  name: '',
  slug: '',
  sort: 0,
  status: 'DRAFT',
  navGroupId: null,
  description: '',
  imageUrl: '',
  contentSections: '',
})
const error = ref('')
const saving = ref(false)
const pickerVisible = ref(false)
const imageUploading = ref(false)
const imageUrlLoading = ref(false)
const categoryParams = ref<any[]>([])
const draggedParamIndex = ref<number | null>(null)
const dragOverParamIndex = ref<number | null>(null)
const offlineVisible = ref(false)
let originalStatus = ''

const availableTypes = computed(() =>
  props.allowFaq === false ? TYPE_OPTIONS.filter((t) => t.value !== 'FAQ') : TYPE_OPTIONS
)
const typeLabel = computed(() => TYPE_OPTIONS.find((t) => t.value === form.type)?.label || '类目')
const editingLocally = computed(() => Boolean(props.editing?.id))
const nameMaxLength = computed(() => form.type === 'PRODUCT' || form.type === 'NEWS' ? 160 : form.type === 'FACTORY' ? 80 : 120)
const namePlaceholder = computed(() => {
  if (form.type === 'FACTORY') return '如 Manufacturing Facility / Laboratory'
  if (form.type === 'FAQ') return '如 Service & Support'
  return '请输入类目名称'
})
const offlineMessage = computed(() => {
  const name = form.name.trim()
  if (form.type === 'FAQ') {
    return `确定将 FAQ 类别「${name}」下线并保存吗？下线后前台 FAQ 将不再展示该类别；网站约 2–10 分钟后更新。`
  }
  return `确定将类目「${name}」下线并保存吗？下线后前台分类入口与落地页将不再展示；产品类目如仍有已发布产品，系统会阻止下线。网站约 2–10 分钟后更新。`
})

function parseCategoryParams(specs: any): any[] {
  if (!specs) return []
  if (Array.isArray(specs)) return [...specs]
  try {
    const parsed = JSON.parse(specs)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function init(): void {
  const e = props.editing
  error.value = ''
  offlineVisible.value = false
  endParamDrag()
  form.type = props.initialType || 'PRODUCT'
  if (e) {
    if (form.type === 'FAQ') {
      form.name = e.name || ''
      form.slug = e.slug || ''
      form.sort = Number(e.sort ?? 0)
      form.status = e.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED'
      originalStatus = form.status
      form.navGroupId = null
      form.description = ''
      form.imageUrl = ''
      form.contentSections = ''
      categoryParams.value = []
    } else {
      form.name = e.nameEn || ''
      form.slug = e.slug || ''
      form.sort = Number(e.sort ?? 0)
      form.status = e.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'
      originalStatus = form.status
      form.navGroupId = e.navGroupId ?? null
      form.description = e.description ?? ''
      form.imageUrl = e.imageUrl ?? ''
      form.contentSections = e.contentSections ?? ''
      categoryParams.value = form.type === 'PRODUCT' ? parseCategoryParams(e.specs) : []
    }
  } else {
    form.name = ''
    form.slug = ''
    form.sort = 0
    form.status = 'DRAFT'
    originalStatus = ''
    form.navGroupId = null
    form.description = ''
    form.imageUrl = ''
    form.contentSections = ''
    categoryParams.value = []
  }
}

watch(
  () => props.visible,
  (visible) => { if (visible) init() },
  { immediate: true }
)

function close(): void {
  if (saving.value) return
  emit('close')
}

function onFileSelect(file: File): void {
  if (!file) return
  imageUploading.value = true
  error.value = ''
  api.upload.image(file, 'category')
    .then((res) => { if (res && typeof res.url === 'string') form.imageUrl = res.url })
    .catch((err: any) => { error.value = '上传失败: ' + (err?.message || err) })
    .finally(() => { imageUploading.value = false })
}
function onPickImage(url: string): void {
  form.imageUrl = url
  pickerVisible.value = false
}
async function onUrlConfirm(url: string): Promise<void> {
  imageUrlLoading.value = true
  error.value = ''
  try {
    const res = await api.upload.imageByUrl(url, 'category')
    form.imageUrl = res.url
  } catch (err: any) {
    error.value = '添加失败: ' + (err?.message || err)
  } finally {
    imageUrlLoading.value = false
  }
}

function startParamDrag(index: number, event: DragEvent): void {
  draggedParamIndex.value = index
  dragOverParamIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}
function setParamDragOver(index: number): void {
  if (draggedParamIndex.value !== null && draggedParamIndex.value !== index) dragOverParamIndex.value = index
}
function dropParam(targetIndex: number): void {
  const sourceIndex = draggedParamIndex.value
  if (sourceIndex === null || sourceIndex === targetIndex) { endParamDrag(); return }
  const reordered = [...categoryParams.value]
  const [moved] = reordered.splice(sourceIndex, 1)
  reordered.splice(targetIndex, 0, moved)
  categoryParams.value = reordered
  endParamDrag()
}
function endParamDrag(): void {
  draggedParamIndex.value = null
  dragOverParamIndex.value = null
}

function validate(): boolean {
  error.value = ''
  const name = String(form.name || '').trim()
  if (!name) { error.value = '请填写类别名称'; return false }
  if (name.length > nameMaxLength.value) { error.value = `类别名称不能超过 ${nameMaxLength.value} 个字符`; return false }
  const sort = Number(form.sort)
  if (!Number.isInteger(sort) || sort < 0 || sort > 9999) { error.value = '排序必须是非负整数（0–9999）'; return false }
  if (form.type === 'PRODUCT' && form.status === 'PUBLISHED' && !form.navGroupId) {
    error.value = '产品类目发布前必须选择归属导航'
    return false
  }
  return true
}

function save(): void {
  if (saving.value || !validate()) return
  if (editingLocally.value && originalStatus === 'PUBLISHED' && form.status !== 'PUBLISHED') {
    offlineVisible.value = true
    return
  }
  doSave()
}
function cancelOffline(): void {
  if (!saving.value) offlineVisible.value = false
}
async function confirmOffline(): Promise<void> {
  offlineVisible.value = false
  await doSave()
}

async function doSave(): Promise<void> {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const name = form.name.trim()
    const slug = form.slug.trim()
    const sort = Number(form.sort)
    if (form.type === 'FAQ') {
      const payload: any = { name, slug, sort, status: form.status }
      if (editingLocally.value) await api.faq.updateCategory(props.editing.id, payload)
      else await api.faq.createCategory(payload)
    } else {
      const payload: any = {
        type: form.type,
        nameEn: name,
        slug,
        sort,
        status: form.status,
        navGroupId: form.type === 'PRODUCT' ? form.navGroupId : null,
        description: form.type === 'PRODUCT' || form.type === 'NEWS' ? form.description : '',
        imageUrl: form.type === 'PRODUCT' || form.type === 'NEWS' ? form.imageUrl : '',
        contentSections: form.type === 'PRODUCT' ? form.contentSections : '',
      }
      if (form.type === 'PRODUCT') payload.specs = JSON.stringify(categoryParams.value)
      if (editingLocally.value) await api.categories.update(props.editing.id, payload)
      else await api.categories.create(payload)
    }
    emit('saved', { type: form.type })
  } catch (err: any) {
    error.value = '保存失败: ' + (err?.message || err)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.type-seg { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; flex-wrap: wrap; }
.type-seg-item { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.type-seg-item.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.type-readonly { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.type-note p { margin: 4px 0 0; font-size: 12.5px; line-height: 1.6; color: var(--ink-muted); padding: 10px 12px; border: 1px dashed var(--line-strong); border-radius: var(--r-xs); background: var(--surface-solid); }
.preview { width: 120px; max-height: 90px; object-fit: cover; border-radius: var(--r-xs); border: 1px solid var(--line); display: block; margin-top: 8px; }
.param-order-list { display: flex; flex-direction: column; gap: 6px; }
.param-order-row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border: 1px solid var(--line); border-radius: var(--r-xs); background: var(--surface-solid); font-size: 12px; }
.param-order-row.dragging { opacity: .45; }
.param-order-row.drag-over { border-color: var(--blue); }
.drag-handle { cursor: grab; color: var(--ink-muted); }
.drag-icon { width: 14px; height: 14px; }
.param-order-index { width: 18px; text-align: center; color: var(--ink-muted); }
.param-order-name { min-width: 120px; font-weight: 600; }
.param-order-unit { color: var(--ink-muted); min-width: 56px; }
.param-order-group { flex: 1; min-width: 0; height: 26px; font-size: 12px; }
.param-order-empty { font-size: 12px; color: var(--ink-muted); padding: 8px 0; }
</style>
