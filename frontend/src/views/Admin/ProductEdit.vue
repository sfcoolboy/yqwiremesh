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
              <select v-model.number="form.categoryId" class="a-select" @change="onCategoryChange">
                <option :value="null">请选择...</option>
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.nameEn }}</option>
              </select>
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
              <textarea v-model="form.description" class="a-textarea" rows="2" placeholder="一句话说明产品用途与特点" />
            </label>
          </div>
        </Panel>

        <Panel title="产品图片">
          <p class="hint" style="margin: 0 0 10px">建议主图 1200×1200（1:1），白底或透明背景，产品主体居中留边。列表卡与详情主图均按 1:1 展示；详情附图最多 3 张，建议同样使用 1:1。</p>
          <div class="image-row">
            <input type="file" accept="image/*" :disabled="uploadingImage" @change="onFileSelect" />
            <button type="button" class="a-btn a-btn-secondary" :disabled="uploadingImage" @click="openPicker('main')">从图片库选择</button>
            <ImageUrlInput :loading="imageUrlLoading" @confirm="onUrlConfirm" />
          </div>
          <p v-if="uploadingImage || imageUrlLoading" class="hint">图片处理中…</p>
          <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" alt="产品主图" />

          <div class="gallery-admin">
            <div class="gallery-admin-head">
              <strong>详情附图</strong>
              <span class="hint">最多 3 张，主图 + 附图共 4 张缩略图</span>
            </div>
            <div class="image-row">
              <input type="file" accept="image/*" multiple :disabled="galleryUploading || galleryItems.length >= 3" @change="onGalleryFileSelect" />
              <button type="button" class="a-btn a-btn-secondary" :disabled="galleryUploading || galleryItems.length >= 3" @click="openPicker('gallery')">从图片库选择</button>
              <span v-if="galleryUploading" class="hint">附图上传中…</span>
            </div>
            <div v-if="galleryItems.length" class="gallery-admin-grid">
              <div v-for="(img, index) in galleryItems" :key="img" class="gallery-admin-item">
                <img :src="img" :alt="`详情附图 ${index + 1}`" />
                <button type="button" class="danger" @click="removeGalleryImage(index)">移除</button>
              </div>
            </div>
            <p v-else class="hint">暂无附图；详情页将只显示主图。</p>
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

        <Panel title="产品正文">
          <template #tools>
            <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="insertTable">插入表格</button>
          </template>
          <p class="hint" style="margin: 0 0 10px">也可以使用工具栏的表格按钮；插入后点击单元格编辑内容。</p>
          <div class="editor-wrap">
            <Toolbar class="editor-toolbar" :editor="editorRef" :default-config="toolbarConfig" mode="default" />
            <Editor
              class="editor-body"
              v-model="form.contentHtml"
              :default-config="editorConfig"
              mode="default"
              @on-created="handleEditorCreated"
            />
          </div>
        </Panel>

        <Panel>
          <GeoContentEditor v-model="form.contentSections" />
        </Panel>

        <div v-if="saveError" class="save-error" role="alert">{{ saveError }}</div>

        <div class="footer-actions">
          <button v-if="isEdit && form.status === 'PUBLISHED'" type="button" class="a-btn a-btn-secondary is-danger" :disabled="saving" @click="requestOffline">下线</button>
          <button v-if="form.status !== 'PUBLISHED'" type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving || uploadingImage || imageUrlLoading" @click="save('PUBLISHED')">{{ saving ? '保存中…' : (form.status === 'PUBLISHED' ? '保存并更新' : '保存并发布') }}</button>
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
  </div>
</template>


<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageUrlInput from '../../components/ImageUrlInput.vue'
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
const pickerTarget = ref<'main' | 'gallery'>('main')
const galleryItems = ref<string[]>([])
const galleryUploading = ref(false)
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
  contentHtml: '',
  contentSections: '',
})

const editorRef = shallowRef<any>()
const toolbarConfig = { excludeKeys: ['group-video'] }
const editorConfig = {
  placeholder: '请输入产品正文，可插入表格...',
  MENU_CONF: {
    uploadImage: {
      async customUpload(file: File, insertFn: (url: string, alt?: string, href?: string) => void) {
        try {
          const res = await api.upload.image(file, 'product')
          insertFn(res.url, '', res.url)
        } catch (e: any) {
          alert('图片上传失败: ' + e.message)
        }
      },
    },
  },
}

function handleEditorCreated(editor: any) {
  editorRef.value = editor
}

function insertTable() {
  const html =
    '<table><thead><tr><th>Parameter</th><th>Value</th></tr></thead>' +
    '<tbody><tr><td>Mesh Size</td><td>&nbsp;</td></tr><tr><td>Material</td><td>&nbsp;</td></tr></tbody></table><p><br></p>'
  try {
    editorRef.value?.focus()
    editorRef.value?.dangerouslyInsertHtml(html)
    dirty.value = true
  } catch (e: any) {
    alert('插入表格失败：' + e.message)
  }
}
onBeforeUnmount(() => {
  editorRef.value?.destroy()
})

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
        contentHtml: product.contentHtml || '',
        contentSections: product.contentSections || '',
      }
      specRows.value = parseProductSpecs(product.specs, product.categoryId)
      galleryItems.value = parseGalleryImages(product.galleryImages)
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
        contentHtml: '',
        contentSections: '',
      }
      specRows.value = []
      galleryItems.value = []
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

async function onFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploadingImage.value = true
  try {
    const res = await api.upload.image(file, 'product')
    form.value.imageUrl = res.url
    dirty.value = true
  } catch (err: any) {
    alert('上传失败: ' + err.message)
  } finally {
    uploadingImage.value = false
    ;(e.target as HTMLInputElement).value = ''
  }
}

function openPicker(target: 'main' | 'gallery') {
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
  if (pickerTarget.value === 'gallery') addGalleryImage(url)
  else {
    form.value.imageUrl = url
    dirty.value = true
  }
  pickerVisible.value = false
}

async function onGalleryFileSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  if (!files.length) return
  galleryUploading.value = true
  saveError.value = ''
  try {
    for (const file of files) {
      if (galleryItems.value.length >= 3) break
      const res = await api.upload.image(file, 'product')
      addGalleryImage(res.url)
    }
  } catch (err: any) {
    saveError.value = '附图上传失败：' + err.message
  } finally {
    galleryUploading.value = false
    input.value = ''
  }
}

async function onUrlConfirm(url: string) {
  imageUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'product')
    form.value.imageUrl = res.url
    dirty.value = true
  } catch (err: any) {
    alert('添加失败: ' + err.message)
  } finally {
    imageUrlLoading.value = false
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
  saving.value = true
  try {
    const payload = {
      ...form.value,
      status,
      specs: buildSpecsJson(),
      galleryImages: buildGalleryJson(),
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
.editor-body { height: 320px; overflow-y: auto; }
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
</style>
