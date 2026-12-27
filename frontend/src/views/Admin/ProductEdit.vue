<template>
  <div class="a-page">
    <PageHeader :title="isEdit ? '编辑产品' : '添加产品'" desc="产品基础信息、图片、分组规格与正文（正文支持插入表格）">
      <button type="button" class="a-btn a-btn-secondary" @click="goBack">返回列表</button>
    </PageHeader>

    <div class="a-stack">
      <div v-if="loading"><EmptyState title="加载中…" desc="正在读取产品资料" /></div>
      <template v-else>
        <Panel title="基础信息">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">产品名称 <span class="req">*</span></span>
              <input v-model="form.name" class="a-input" placeholder="如：Hot-dip Galvanized Steel Grating" />
            </label>
            <label class="a-field">
              <span class="a-field-label">所属分类 <span class="req">*</span></span>
              <select v-model.number="form.categoryId" class="a-select" :disabled="categoryLocked" @change="onCategoryChange">
                <option :value="null">请选择...</option>
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.nameEn }}</option>
              </select>
              <span v-if="categoryLocked" class="a-field-hint">首次发布后分类与 URL 已锁定；如需迁移分类，需要先下线并配置旧地址 301。</span>
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="form.sort" class="a-input" type="number" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <input :value="form.status === 'PUBLISHED' ? '已发布' : (form.publishedAt ? '已下线' : '草稿')" class="a-input" disabled />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">短描述（详情页标题下方）</span>
              <textarea
                v-model="form.description"
                class="a-textarea"
                rows="4"
                placeholder="每段一句，按回车分段；例如：产品用途、适用场景、核心优势"
              />
              <span class="a-field-hint">支持换行分段，空行会保留为段间距；建议不超过 3 段，超出仅提示不限制。</span>
            </label>
          </div>
        </Panel>

        <Panel title="发布预检" meta="阻断项未通过不能发布；建议项可自行决定">
          <ul class="preflight-list">
            <li v-for="item in preflightItems" :key="item.label" :class="item.level">
              <span class="preflight-badge">{{ item.level === 'block' ? '阻断' : item.level === 'warn' ? '建议' : '通过' }}</span>
              <strong>{{ item.label }}</strong>
              <span>{{ item.detail }}</span>
            </li>
          </ul>
        </Panel>

        <Panel title="产品图片">
          <p class="hint" style="margin: 0 0 10px">建议主图 1200×1200（1:1），白底或透明背景，产品主体居中留边。列表卡与详情主图均按 1:1 展示；详情附图最多 3 张，建议同样使用 1:1。</p>
          <ImageActions :uploading="uploadingImage" :url-loading="imageUrlLoading" @file="onFileSelect" @picker="openPicker('main')" @url="onUrlConfirm" />
          <p v-if="uploadingImage || imageUrlLoading" class="hint">图片处理中…</p>
          <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" alt="产品主图" @load="onMainImageLoad" />

          <div class="gallery-admin">
            <div class="gallery-admin-head">
              <strong>详情附图</strong>
              <span class="hint">最多 3 张，主图 + 附图共 4 张缩略图</span>
            </div>
            <ImageActions :uploading="galleryUploading" :url-loading="galleryUrlLoading" :disabled="galleryItems.length >= 3" @file="onGalleryFileSelect" @picker="openPicker('gallery')" @url="onGalleryUrlConfirm" />
            <p v-if="galleryUploading || galleryUrlLoading" class="hint">附图处理中…完成后才能保存</p>
            <div v-if="galleryItems.length" class="gallery-admin-grid">
              <div v-for="(img, index) in galleryItems" :key="img" class="gallery-admin-item">
                <img :src="img" :alt="`详情附图 ${index + 1}`" />
                <button type="button" class="danger" @click="removeGalleryImage(index)">移除</button>
              </div>
            </div>
            <p v-else class="hint">暂无附图；详情页将只显示主图。</p>
            <p v-if="galleryItems.length && !galleryUploading && !galleryUrlLoading" class="hint">已添加 {{ galleryItems.length }}/3 张附图，保存后前台生效</p>
          </div>
        </Panel>

        <Panel title="分组规格" meta="前台按此处顺序分组展示为规格表">
          <template #tools>
            <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="fillFromCategory">从分类参数填充</button>
            <button type="button" class="a-btn a-btn-primary a-btn-sm" @click="addSpecRow">添加规格行</button>
          </template>
          <p class="hint" style="margin: 0 0 10px">按「分组 / 参数名 / 参数值 / 单位」编辑；勾选「首屏」的参数会显示在详情页标题下方，最多 5 条。</p>
          <div v-if="!specRows.length" class="a-empty-inline">暂无规格，可点击「从分类参数填充」或手动添加。</div>
          <table v-else class="spec-table">
            <thead>
              <tr>
                <th style="width: 18%">分组</th>
                <th style="width: 26%">参数名</th>
                <th>参数值</th>
                <th style="width: 12%">单位</th>
                <th style="width: 64px">首屏</th>
                <th style="width: 120px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in specRows" :key="index">
                <td><input v-model="row.group" class="a-input" placeholder="分组（可选）" /></td>
                <td><input v-model="row.name" class="a-input" placeholder="如 Mesh Size" /></td>
                <td><input v-model="row.value" class="a-input" placeholder="如 30x100" /></td>
                <td><input v-model="row.unit" class="a-input" placeholder="如 mm" /></td>
                <td class="featured-cell"><input type="checkbox" :checked="row.featured" @change="onFeatureChange(row, $event)" aria-label="显示在详情首屏" /></td>
                <td class="row-actions">
                  <button type="button" :disabled="index === 0" @click="moveRow(index, -1)" aria-label="上移">↑</button>
                  <button type="button" :disabled="index === specRows.length - 1" @click="moveRow(index, 1)" aria-label="下移">↓</button>
                  <button type="button" class="danger" @click="removeSpecRow(index)" aria-label="删除">×</button>
                </td>
              </tr>
            </tbody>
          </table>
        </Panel>

        <Panel title="核心卖点" meta="详情首屏下方展示，不占首屏；建议 3–5 条">
          <div v-if="keyFeatureItems.length" class="feature-edit-list">
            <div v-for="(item, index) in keyFeatureItems" :key="index" class="feature-edit-row">
              <input :value="item" class="a-input" placeholder="如：Hot-dip galvanized for long service life" @input="onKeyFeatureInput(index, $event)" />
              <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="removeKeyFeature(index)">移除</button>
            </div>
          </div>
          <p v-else class="hint">暂无核心卖点；可添加后在详情页首屏下方以勾选列表展示。</p>
          <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="keyFeatureItems.length >= 8" @click="addKeyFeature">添加卖点</button>
        </Panel>

        <Panel title="产品正文">
          <template #tools>
            <ImageActions :uploading="contentUploading" :url-loading="contentUrlLoading" @file="onContentFile" @picker="openPicker('content')" @url="onContentUrlConfirm" />
          </template>
          <p class="hint" style="margin: 0 0 10px">支持标题、颜色、对齐、列表、链接、图片、表格、源码和全屏编辑。</p>
          <RichTextEditor ref="editorRef" v-model="form.contentHtml" placeholder="请输入产品正文…" @image="openPicker('content')" />
        </Panel>

        <Panel>
          <GeoContentEditor v-model="form.contentSections" />
        </Panel>

        <div v-if="saveError" class="save-error" role="alert">{{ saveError }}</div>

        <div class="footer-actions">
          <button v-if="isEdit && form.categoryId" type="button" class="a-btn a-btn-secondary" @click="router.push(`/admin/categories/${form.categoryId}/detail-config`)">详情配置</button>
          <button type="button" class="a-btn a-btn-secondary" @click="previewVisible = true">预览</button>
          <button v-if="isEdit && form.status === 'PUBLISHED'" type="button" class="a-btn a-btn-secondary is-danger" :disabled="saving" @click="requestOffline">下线</button>
          <button v-if="form.status !== 'PUBLISHED'" type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving || uploadingImage || imageUrlLoading || galleryUploading || galleryUrlLoading" @click="save('PUBLISHED')">{{ saving ? '保存中…' : (form.status === 'PUBLISHED' ? '保存并更新' : '保存并发布') }}</button>
        </div>
      </template>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
    <ConfirmDialog
      :visible="leaveConfirmVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />
    <ConfirmDialog
      :visible="offlineConfirmVisible"
      title="下线产品"
      :message="offlineMessage"
      confirm-text="确认下线"
      :loading="saving"
      @cancel="offlineConfirmVisible = false"
      @confirm="confirmOffline"
    />
    <div v-if="previewVisible" class="preview-overlay" tabindex="-1" @click.self="previewVisible = false" @keydown.esc="previewVisible = false">
      <div class="preview-dialog" role="dialog" aria-modal="true" aria-label="产品预览">
        <div class="preview-head">
          <div>
            <strong>产品预览</strong>
            <span>仅管理员可见，不进入公开页面或搜索收录</span>
          </div>
          <button type="button" class="preview-close" aria-label="关闭预览" @click="previewVisible = false">×</button>
        </div>
        <div class="preview-body">
          <div class="preview-hero">
            <div class="preview-gallery">
              <div class="preview-main">
                <img v-if="form.imageUrl" :src="form.imageUrl" :alt="form.name || '产品预览'" />
                <div v-else class="preview-empty">暂无主图</div>
              </div>
              <div v-if="galleryItems.length" class="preview-thumbs">
                <img v-for="(img, index) in galleryItems" :key="img" :src="img" :alt="`附图 ${index + 1}`" />
              </div>
            </div>
            <div class="preview-info">
              <h2>{{ form.name || '未命名产品' }}</h2>
              <ul v-if="previewSpecs.length" class="preview-specs">
                <li v-for="row in previewSpecs" :key="row.name + row.value">
                  <span aria-hidden="true">·</span>
                  <span>{{ row.name }}</span>
                  <strong>{{ row.value }}{{ row.unit ? ' ' + row.unit : '' }}</strong>
                </li>
              </ul>
              <div v-if="previewDescriptionBlocks.length" class="preview-desc">
                <template v-for="(line, index) in previewDescriptionBlocks" :key="index">
                  <span v-if="line.kind === 'text'" class="preview-desc-line">{{ line.text }}</span>
                  <span v-else class="preview-desc-gap" aria-hidden="true"></span>
                </template>
              </div>
              <span class="preview-cta">Contact Us <span aria-hidden="true">→</span></span>
            </div>
          </div>
          <section v-if="previewFeatures.length" class="preview-section">
            <h3>Key Features</h3>
            <ul class="preview-features">
              <li v-for="feature in previewFeatures" :key="feature"><span aria-hidden="true">✓</span>{{ feature }}</li>
            </ul>
          </section>
          <section v-if="previewBodyText" class="preview-section">
            <h3>Description</h3>
            <p>{{ previewBodyText }}</p>
          </section>
        </div>
        <div class="preview-foot">
          <span class="hint">确认无误后返回编辑页保存；发布后约 2–10 分钟更新线上。</span>
          <button type="button" class="a-btn a-btn-primary" @click="previewVisible = false">返回编辑</button>
        </div>
      </div>
    </div>
  </div>
</template>


<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import { parseDescription, descriptionParagraphCount } from '../../utils/description'
import ImagePicker from '../../components/ImagePicker.vue'
import RichTextEditor from '../../components/Admin/RichTextEditor.vue'
import ImageActions from '../../components/Admin/ImageActions.vue'
import GeoContentEditor from '../../components/GeoContentEditor.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

interface SpecRowInput {
  group: string
  name: string
  value: string
  unit: string
  featured: boolean
}

interface PreflightItem {
  label: string
  level: 'block' | 'warn' | 'ok'
  detail: string
}

const route = useRoute()
const router = useRouter()
const isEdit = computed(() => !!route.params.id)
const canCreate = computed(() => hasPermission('product.create'))
const canEdit = computed(() => hasPermission('product.edit'))

const loading = ref(true)
const saving = ref(false)
const saveError = ref('')
const uploadingImage = ref(false)
const imageUrlLoading = ref(false)
const pickerVisible = ref(false)
const pickerTarget = ref<'main' | 'gallery' | 'content'>('main')
const contentUploading = ref(false)
const contentUrlLoading = ref(false)
const galleryItems = ref<string[]>([])
const galleryUploading = ref(false)
const galleryUrlLoading = ref(false)
const keyFeatureItems = ref<string[]>([])
const previewVisible = ref(false)
const imageSize = ref({ width: 0, height: 0 })
const dirty = ref(false)
const leaveConfirmVisible = ref(false)
const offlineConfirmVisible = ref(false)
const pendingLeave: { value: string | null } = { value: null }
const offlineMessage = computed(() => {
  const base = `确定下线产品「${form.value.name || '未命名产品'}」吗？下线后前台列表、分类页和详情页将不再展示；图片、规格和询单数据会保留；网站约 2–10 分钟后更新。`
  return dirty.value
    ? `当前有未保存的修改，下线将放弃这些修改。\n\n${base}`
    : base
})

const categories = ref<any[]>([])
const specRows = ref<SpecRowInput[]>([])
const form = ref({
  name: '',
  status: 'DRAFT',
  publishedAt: '',
  categoryId: null as number | null,
  sort: 0,
  description: '',
  imageUrl: '',
  galleryImages: '',
  keyFeatures: '',
  contentHtml: '',
  contentSections: '',
})

const categoryLocked = computed(() => isEdit.value && !!form.value.publishedAt)
const selectedCategory = computed(() =>
  categories.value.find((category: any) => category.id === form.value.categoryId)
)
const previewSpecs = computed(() => {
  const rows = specRows.value.filter((row) => row.name.trim() && row.value.trim())
  const featured = rows.filter((row) => row.featured)
  return (featured.length ? featured : rows.slice(0, 3)).slice(0, 5)
})
const previewBodyText = computed(() =>
  form.value.contentHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
)
const previewFeatures = computed(() =>
  keyFeatureItems.value.map((item) => item.trim()).filter((item) => item)
)
const previewDescriptionBlocks = computed(() => parseDescription(form.value.description))
const preflightItems = computed<PreflightItem[]>(() => {
  const items: PreflightItem[] = []
  items.push(form.value.name.trim()
    ? { label: '产品名称', level: 'ok', detail: '已填写' }
    : { label: '产品名称', level: 'block', detail: '发布前必须填写' })
  items.push(form.value.categoryId
    ? { label: '所属分类', level: 'ok', detail: selectedCategory.value?.nameEn || '已选择' }
    : { label: '所属分类', level: 'block', detail: '发布前必须选择' })
  items.push(form.value.imageUrl
    ? { label: '产品主图', level: 'ok', detail: '已上传' }
    : { label: '产品主图', level: 'block', detail: '发布前必须上传' })
  if (selectedCategory.value?.status && selectedCategory.value.status !== 'PUBLISHED') {
    items.push({ label: '分类已发布', level: 'block', detail: '请先发布所属分类' })
  }
  const featuredCount = specRows.value.filter((row) => row.featured && row.name.trim() && row.value.trim()).length
  items.push(featuredCount > 0
    ? { label: '首屏重要参数', level: 'ok', detail: `已勾选 ${featuredCount} 条` }
    : { label: '首屏重要参数', level: 'warn', detail: '未勾选时首屏回退前 3 条' })
  items.push(form.value.description.trim().length >= 20
    ? { label: '短描述', level: 'ok', detail: '已填写' }
    : { label: '短描述', level: 'warn', detail: '建议至少 20 个字符，首屏更有信息量' })
  const descParagraphs = descriptionParagraphCount(form.value.description)
  if (descParagraphs > 3) {
    items.push({ label: '短描述段数', level: 'warn', detail: `当前 ${descParagraphs} 段，首屏较长，建议精简到 3 段以内` })
  }
  items.push(form.value.contentHtml.trim() || keyFeatureItems.value.length
    ? { label: '详情内容', level: 'ok', detail: form.value.contentHtml.trim() ? '已有正文' : '已有核心卖点' }
    : { label: '详情内容', level: 'warn', detail: '建议补充正文或核心卖点' })
  if (imageSize.value.width > 0 && imageSize.value.height > 0) {
    const ratio = imageSize.value.width / imageSize.value.height
    items.push(Math.abs(ratio - 1) < 0.03
      ? { label: '主图比例', level: 'ok', detail: '1:1' }
      : { label: '主图比例', level: 'warn', detail: `当前 ${imageSize.value.width}×${imageSize.value.height}，建议 1:1` })
  }
  return items
})
const preflightBlocking = computed(() => preflightItems.value.filter((item) => item.level === 'block'))

const editorRef = ref<{ insertImage: (url: string) => void } | null>(null)

watch(
  form,
  () => {
    if (!loading.value) dirty.value = true
  },
  { deep: true }
)
watch(
  specRows,
  () => {
    if (!loading.value) dirty.value = true
  },
  { deep: true }
)
watch(
  keyFeatureItems,
  () => {
    if (!loading.value) dirty.value = true
  },
  { deep: true }
)
watch(
  () => form.value.imageUrl,
  () => { imageSize.value = { width: 0, height: 0 } }
)

async function load() {
  loading.value = true
  try {
    const tree = await api.categories.tree()
    categories.value = tree
    if (isEdit.value) {
      const list = await api.products.adminList()
      const product = list.find((p: any) => String(p.id) === String(route.params.id))
      if (!product) {
        saveError.value = '产品不存在或已删除'
        return
      }
      form.value = {
        name: product.name || '',
        status: product.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
        publishedAt: product.publishedAt || '',
        categoryId: product.categoryId ?? null,
        sort: product.sort ?? 0,
        description: product.description || '',
        imageUrl: product.imageUrl || '',
        galleryImages: product.galleryImages || '',
        keyFeatures: product.keyFeatures || '',
        contentHtml: product.contentHtml || '',
        contentSections: product.contentSections || '',
      }
      specRows.value = parseProductSpecs(product.specs, product.categoryId)
      galleryItems.value = parseGalleryImages(product.galleryImages)
      keyFeatureItems.value = parseKeyFeatures(product.keyFeatures)
    } else {
      form.value = {
        name: '',
        status: 'DRAFT',
        publishedAt: '',
        categoryId: null,
        sort: 0,
        description: '',
        imageUrl: '',
        galleryImages: '',
        keyFeatures: '',
        contentHtml: '',
        contentSections: '',
      }
      specRows.value = []
      galleryItems.value = []
      keyFeatureItems.value = []
    }
    dirty.value = false
  } catch (e: any) {
    saveError.value = '加载失败：' + e.message
  } finally {
    loading.value = false
  }
}

function categoryDefs(categoryId?: number | null): any[] {
  const cat = categories.value.find((c: any) => c.id === categoryId)
  if (!cat?.specs) return []
  try {
    const parsed = JSON.parse(cat.specs)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseProductSpecs(raw: any, categoryId?: number | null): SpecRowInput[] {
  let parsed = raw
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (Array.isArray(parsed)) {
    return parsed
      .filter((item: any) => item && (item.name || item.value))
      .map((item: any) => ({
        group: item.group || '',
        name: item.name || '',
        value: String(item.value ?? ''),
        unit: item.unit || '',
        featured: item.featured === true,
      }))
  }
  if (parsed && typeof parsed === 'object') {
    const defs = categoryDefs(categoryId)
    const rows: SpecRowInput[] = []
    for (const def of defs) {
      const key = String(def.id ?? def.name)
      const value = parsed[key]
      if (value === undefined || value === null || value === '') continue
      rows.push({ group: def.group || '', name: def.name || key, value: String(value), unit: def.unit || '', featured: false })
    }
    return rows
  }
  return []
}

function parseGalleryImages(raw: any): string[] {
  if (!raw) return []
  let parsed = raw
  if (typeof raw === 'string') {
    try { parsed = JSON.parse(raw) } catch { return [] }
  }
  if (!Array.isArray(parsed)) return []
  return Array.from(new Set(parsed.filter((item: any) => typeof item === 'string' && item.trim()).map((item: string) => item.trim()))).slice(0, 3)
}

function buildGalleryJson(): string {
  return galleryItems.value.length ? JSON.stringify(galleryItems.value) : ''
}

function parseKeyFeatures(raw: any): string[] {
  if (!raw) return []
  let parsed = raw
  if (typeof raw === 'string') {
    try { parsed = JSON.parse(raw) } catch { return [] }
  }
  if (!Array.isArray(parsed)) return []
  return parsed.filter((item: any) => typeof item === 'string' && item.trim()).map((item: string) => item.trim()).slice(0, 8)
}

function buildKeyFeaturesJson(): string {
  const items = keyFeatureItems.value.map((item) => item.trim()).filter((item) => item)
  return items.length ? JSON.stringify(items) : ''
}

function addKeyFeature() {
  if (keyFeatureItems.value.length >= 8) return
  keyFeatureItems.value.push('')
}

function onKeyFeatureInput(index: number, event: Event) {
  keyFeatureItems.value[index] = (event.target as HTMLInputElement).value
}

function removeKeyFeature(index: number) {
  keyFeatureItems.value.splice(index, 1)
}

function onMainImageLoad(event: Event) {
  const image = event.target as HTMLImageElement
  imageSize.value = { width: image.naturalWidth, height: image.naturalHeight }
}

function onCategoryChange() {
  if (!specRows.value.length) fillFromCategory()
}

function fillFromCategory() {
  const defs = categoryDefs(form.value.categoryId)
  if (!defs.length) return
  specRows.value = defs
    .filter((d: any) => d && d.enabled !== false && d.name)
    .map((d: any) => ({
      group: d.group || '',
      name: d.name,
      value: '',
      unit: d.unit || '',
      featured: false,
    }))
}

function addSpecRow() {
  specRows.value.push({ group: '', name: '', value: '', unit: '', featured: false })
  dirty.value = true
}

function removeSpecRow(index: number) {
  specRows.value.splice(index, 1)
  dirty.value = true
}

function moveRow(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= specRows.value.length) return
  const [row] = specRows.value.splice(index, 1)
  specRows.value.splice(target, 0, row)
  dirty.value = true
}

function onFeatureChange(row: SpecRowInput, event: Event) {
  const input = event.target as HTMLInputElement
  if (input.checked && specRows.value.filter((item) => item.featured && item !== row).length >= 5) {
    row.featured = false
    input.checked = false
    saveError.value = '首屏重要参数最多勾选 5 条'
    return
  }
  row.featured = input.checked
  saveError.value = ''
  dirty.value = true
}

function buildSpecsJson(): string {
  const rows = specRows.value
    .filter((row) => row.name.trim() && row.value.trim())
    .map((row) => ({
      group: row.group.trim(),
      name: row.name.trim(),
      value: row.value.trim(),
      unit: row.unit.trim(),
      featured: row.featured === true,
    }))
  return rows.length ? JSON.stringify(rows) : ''
}

async function onFileSelect(file: File) {
  if (!file) return
  uploadingImage.value = true
  try {
    const res = await api.upload.image(file, 'product')
    form.value.imageUrl = res.url
    dirty.value = true
  } catch (err: any) {
    saveError.value = '上传失败：' + err.message
  } finally {
    uploadingImage.value = false
  }
}

function openPicker(target: 'main' | 'gallery' | 'content') {
  pickerTarget.value = target
  pickerVisible.value = true
}

function addGalleryImage(url: string): boolean {
  if (!url || galleryItems.value.includes(url) || galleryItems.value.length >= 3) return false
  galleryItems.value.push(url)
  dirty.value = true
  return true
}

function removeGalleryImage(index: number) {
  galleryItems.value.splice(index, 1)
  dirty.value = true
}

function onPickImage(url: string) {
  if (pickerTarget.value === 'content') {
    editorRef.value?.insertImage(url)
    dirty.value = true
  } else if (pickerTarget.value === 'gallery') addGalleryImage(url)
  else {
    form.value.imageUrl = url
    dirty.value = true
  }
  pickerVisible.value = false
}

async function onGalleryFileSelect(file: File) {
  if (!file || galleryItems.value.length >= 3) return
  galleryUploading.value = true
  saveError.value = ''
  try {
    const res = await api.upload.image(file, 'product')
    addGalleryImage(res.url)
  } catch (err: any) {
    saveError.value = '附图上传失败：' + err.message
  } finally {
    galleryUploading.value = false
  }
}

async function onGalleryUrlConfirm(url: string) {
  if (galleryItems.value.length >= 3) return
  galleryUrlLoading.value = true
  saveError.value = ''
  try {
    const res = await api.upload.imageByUrl(url, 'product')
    addGalleryImage(res.url)
  } catch (err: any) {
    saveError.value = '附图链接添加失败：' + err.message
  } finally {
    galleryUrlLoading.value = false
  }
}

async function onUrlConfirm(url: string) {
  imageUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'product')
    form.value.imageUrl = res.url
    dirty.value = true
  } catch (err: any) {
    saveError.value = '添加失败：' + err.message
  } finally {
    imageUrlLoading.value = false
  }
}

async function onContentFile(file: File) {
  if (!file) return
  contentUploading.value = true
  try {
    const res = await api.upload.image(file, 'product')
    editorRef.value?.insertImage(res.url)
    dirty.value = true
  } catch (err: any) {
    saveError.value = '正文图片上传失败：' + err.message
  } finally {
    contentUploading.value = false
  }
}

async function onContentUrlConfirm(url: string) {
  contentUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'product')
    editorRef.value?.insertImage(res.url)
    dirty.value = true
  } catch (err: any) {
    saveError.value = '正文图片添加失败：' + err.message
  } finally {
    contentUrlLoading.value = false
  }
}

async function save(status: 'DRAFT' | 'PUBLISHED') {
  saveError.value = ''
  if (!form.value.name.trim()) {
    saveError.value = '产品名称不能为空'
    return
  }
  if (!form.value.categoryId) {
    saveError.value = '请选择所属分类'
    return
  }
  if (status === 'PUBLISHED' && !canEdit.value && isEdit.value) {
    saveError.value = '无编辑权限'
    return
  }
  if (status === 'PUBLISHED' && !canCreate.value && !isEdit.value) {
    saveError.value = '无创建权限'
    return
  }
  if (status === 'PUBLISHED' && preflightBlocking.value.length) {
    saveError.value = '发布预检未通过：' + preflightBlocking.value.map((item) => item.label).join('、')
    return
  }
  saving.value = true
  try {
    const payload = {
      ...form.value,
      status,
      specs: buildSpecsJson(),
      galleryImages: buildGalleryJson(),
      keyFeatures: buildKeyFeaturesJson(),
    }
    if (isEdit.value) await api.products.update(Number(route.params.id), payload)
    else await api.products.create(payload)
    dirty.value = false
    await router.push('/admin/products')
  } catch (e: any) {
    saveError.value = '保存失败：' + e.message
  } finally {
    saving.value = false
  }
}

function requestOffline() {
  if (!isEdit.value) return
  offlineConfirmVisible.value = true
}

async function confirmOffline() {
  if (!isEdit.value) return
  saving.value = true
  saveError.value = ''
  try {
    await api.products.update(Number(route.params.id), { status: 'DRAFT' })
    dirty.value = false
    offlineConfirmVisible.value = false
    await router.push({ path: '/admin/products', query: { notice: 'offline' } })
  } catch (e: any) {
    saveError.value = '下线失败：' + e.message
  } finally {
    saving.value = false
  }
}

function goBack() {
  if (dirty.value) {
    pendingLeave.value = '/admin/products'
    leaveConfirmVisible.value = true
    return
  }
  router.push('/admin/products')
}

function cancelLeave() {
  leaveConfirmVisible.value = false
  pendingLeave.value = null
}

function confirmLeave() {
  dirty.value = false
  leaveConfirmVisible.value = false
  if (pendingLeave.value) router.push(pendingLeave.value)
}

onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  pendingLeave.value = to.fullPath
  leaveConfirmVisible.value = true
  return false
})

function beforeUnload(e: BeforeUnloadEvent) {
  if (!dirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(() => {
  load()
  window.addEventListener('beforeunload', beforeUnload)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
.editor-wrap { border: 1px solid var(--line-strong); border-radius: var(--r-sm); overflow: hidden; background: #fff; }
.editor-toolbar { border-bottom: 1px solid var(--line); background: var(--surface-solid); }
.editor-body { height: clamp(480px, 60vh, 720px); min-height: 480px; overflow-y: auto; }
.image-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.image-row input[type=file] { font-size: 12px; color: var(--ink-muted); max-width: 220px; }
.hint { font-size: 12px; color: var(--ink-muted); margin: 8px 0 0; }
.preview { width: 120px; height: 120px; object-fit: contain; background: #fff; border-radius: var(--r-sm); border: 1px solid var(--line); display: block; margin-top: 10px; }
.cover-preview { width: 260px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: var(--r-sm); border: 1px solid var(--line); display: block; margin-top: 10px; }
.footer-actions { position: sticky; bottom: -24px; margin: 0 -24px -24px; padding: 12px 24px; display: flex; justify-content: flex-end; gap: 8px; background: rgba(247,247,245,.94); border-top: 1px solid var(--line); backdrop-filter: blur(10px); }
.save-error { color: var(--red); background: var(--red-soft); border: 1px solid #f0c8c6; border-radius: var(--r-sm); padding: 10px 12px; font-size: 12.5px; }
.a-form-grid .is-wide { grid-column: 1 / -1; }
.spec-table { width: 100%; border-collapse: collapse; }
.spec-table th { text-align: left; padding: 8px 10px; font-size: 10.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-muted); border-bottom: 1px solid var(--line-strong); }
.spec-table td { padding: 6px 8px; border-bottom: 1px solid var(--line); }
.spec-table tr:last-child td { border-bottom: none; }
.spec-table .a-input { height: 30px; font-size: 12.5px; }
.gallery-admin { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line); }
.gallery-admin-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; }
.gallery-admin-head strong { font-size: 13px; }
.gallery-admin-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
.gallery-admin-item { width: 104px; padding: 4px; border: 1px solid var(--line); border-radius: var(--r-sm); background: #fff; }
.gallery-admin-item img { width: 94px; height: 94px; object-fit: contain; display: block; background: #fff; }
.gallery-admin-item button { width: 100%; margin-top: 4px; border: 0; background: transparent; color: var(--red); font-size: 12px; cursor: pointer; }
.featured-cell { text-align: center; }
.row-actions { display: flex; gap: 4px; }
.row-actions button { width: 28px; height: 28px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: #fff; cursor: pointer; font-size: 12px; color: var(--ink); }
.row-actions button:disabled { opacity: .4; cursor: not-allowed; }
.row-actions button.danger { color: var(--red); border-color: #f0c8c6; }
@media (max-width: 700px) { .footer-actions { bottom: -12px; margin: 0 -12px -12px; padding: 10px 12px; } }

.a-empty-inline { padding: 24px; text-align: center; color: var(--ink-muted); font-size: 12.5px; border: 1px dashed var(--line-strong); border-radius: var(--r-sm); }
.a-field-hint { display: block; margin-top: 4px; font-size: 11.5px; line-height: 1.5; color: var(--ink-muted); }
.preflight-list { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; }
.preflight-list li { display: flex; align-items: baseline; gap: 8px; padding: 7px 9px; border: 1px solid var(--line); border-radius: var(--r-sm); font-size: 12.5px; }
.preflight-list li strong { flex: none; }
.preflight-list li span:last-child { color: var(--ink-muted); }
.preflight-list li.block { border-color: #f0c8c6; background: var(--red-soft); }
.preflight-list li.warn { border-color: #f1dfb8; background: #fffaf0; }
.preflight-badge { flex: none; font-size: 10.5px; font-weight: 700; color: var(--ink-muted); }
.preflight-list li.block .preflight-badge { color: var(--red); }
.preflight-list li.warn .preflight-badge { color: #a56a00; }
.preflight-list li.ok .preflight-badge { color: var(--green, #23824b); }
.feature-edit-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px; }
.feature-edit-row { display: flex; gap: 8px; align-items: center; }
.feature-edit-row .a-input { flex: 1; }
.preview-overlay { position: fixed; inset: 0; z-index: 1200; padding: 36px 24px; background: rgba(20, 30, 45, .55); display: flex; align-items: flex-start; justify-content: center; overflow-y: auto; }
.preview-dialog { width: min(1100px, 100%); max-height: calc(100vh - 72px); background: #fff; border-radius: 16px; box-shadow: 0 24px 70px rgba(0,0,0,.24); display: flex; flex-direction: column; overflow: hidden; }
.preview-head { display: flex; justify-content: space-between; gap: 20px; padding: 18px 22px; border-bottom: 1px solid var(--line); }
.preview-head div { display: flex; flex-direction: column; gap: 3px; }
.preview-head strong { font-size: 17px; }
.preview-head span { font-size: 12px; color: var(--ink-muted); }
.preview-close { width: 32px; height: 32px; border: 1px solid var(--line-strong); border-radius: 50%; background: #fff; cursor: pointer; font-size: 20px; line-height: 1; color: var(--ink-muted); }
.preview-body { padding: 24px 28px; overflow-y: auto; }
.preview-hero { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1fr); gap: 32px; align-items: start; }
.preview-gallery { border: 1px solid #D0D0D0; padding: 0 0 16px; }
.preview-main { aspect-ratio: 1 / 1; display: flex; align-items: center; justify-content: center; overflow: hidden; background: #fff; }
.preview-main img { width: 100%; height: 100%; object-fit: contain; }
.preview-empty { color: var(--ink-muted); font-size: 13px; }
.preview-thumbs { display: flex; justify-content: center; gap: 10px; margin-top: 12px; }
.preview-thumbs img { width: 62px; height: 62px; object-fit: contain; border: 1px solid #ddd; background: #fff; }
.preview-info h2 { font-size: 28px; line-height: 1.25; margin-bottom: 14px; color: #29364E; }
.preview-specs { list-style: none; display: flex; flex-direction: column; gap: 7px; }
.preview-specs li { display: grid; grid-template-columns: 12px minmax(100px, max-content) minmax(0, 1fr); gap: 10px; font-size: 14px; color: #797979; }
.preview-specs li span:first-child { color: #FF9055; font-weight: 700; }
.preview-specs strong { color: #29364E; }
.preview-desc { margin-top: 18px; padding-top: 16px; border-top: 1px solid #E5E5E5; color: #666; font-size: 14px; line-height: 1.7; }
.preview-desc-line { display: block; }
.preview-desc-gap { display: block; height: 10px; }
.preview-cta { display: inline-flex; align-items: center; gap: 18px; margin-top: 20px; padding: 12px 18px; background: #FF9055; color: #fff; font-size: 14px; font-weight: 600; }
.preview-section { margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--line); }
.preview-section h3 { font-size: 17px; margin-bottom: 12px; color: #29364E; }
.preview-features { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 24px; }
.preview-features li { display: flex; gap: 8px; font-size: 14px; line-height: 1.6; color: #555; }
.preview-features li span { color: #FF9055; font-weight: 700; }
.preview-section p { font-size: 14px; line-height: 1.8; color: #555; white-space: pre-wrap; }
.preview-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 22px; border-top: 1px solid var(--line); background: #fafaf8; }
@media (max-width: 700px) {
  .preview-overlay { padding: 12px; }
  .preview-dialog { max-height: calc(100vh - 24px); }
  .preview-body { padding: 18px; }
  .preview-hero { grid-template-columns: 1fr; gap: 20px; }
  .preview-head, .preview-foot { padding: 14px 16px; }
  .preview-foot .hint { display: none; }
  .preflight-list, .preview-features { grid-template-columns: 1fr; }
  .feature-edit-row { align-items: stretch; flex-direction: column; }
}</style>

