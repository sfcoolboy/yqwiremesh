<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <div>
          <h1>{{ isEdit ? '编辑产品' : '添加产品' }}</h1>
          <p class="sub">产品基础信息、图片、分组规格与正文（正文支持插入表格）。</p>
        </div>
        <div class="head-actions">
          <button class="btn-cancel" @click="goBack">返回列表</button>
        </div>
      </div>
    </div>

    <div class="page-body">
      <div v-if="loading" class="loading">加载中...</div>
      <template v-else>
        <section class="card">
          <h2>基础信息</h2>
          <div class="grid-2">
            <div class="field">
              <label>产品名称 *</label>
              <input v-model="form.name" placeholder="如：Hot-dip Galvanized Steel Grating" />
            </div>
            <div class="field">
              <label>所属分类 *</label>
              <select v-model.number="form.categoryId" @change="onCategoryChange">
                <option :value="null">请选择...</option>
                <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.nameEn }}</option>
              </select>
            </div>
            <div class="field">
              <label>排序</label>
              <input v-model.number="form.sort" type="number" />
            </div>
            <div class="field">
              <label>状态</label>
              <input :value="form.status === 'PUBLISHED' ? '已发布' : '草稿'" disabled />
            </div>
          </div>
          <div class="field">
            <label>短描述（详情页标题下方）</label>
            <textarea v-model="form.description" rows="2" placeholder="一句话说明产品用途与特点" />
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <h2>产品图片</h2>
          </div>
          <div class="image-row">
            <input type="file" accept="image/*" :disabled="uploadingImage" @change="onFileSelect" />
            <button class="btn-cancel" :disabled="uploadingImage" @click="pickerVisible = true">从图片库选择</button>
            <ImageUrlInput :loading="imageUrlLoading" @confirm="onUrlConfirm" />
          </div>
          <div v-if="uploadingImage || imageUrlLoading" class="hint">图片处理中...</div>
          <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" alt="产品图片" />
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h2>分组规格</h2>
              <p class="hint">按“分组 / 参数名 / 参数值 / 单位”编辑，前台按此处顺序分组展示为规格表。</p>
            </div>
            <div class="head-actions">
              <button class="btn-cancel" @click="fillFromCategory">从分类参数填充</button>
              <button class="btn-add" @click="addSpecRow">+ 添加规格行</button>
            </div>
          </div>
          <div v-if="!specRows.length" class="empty">暂无规格，可点击“从分类参数填充”或手动添加。</div>
          <table v-else class="spec-table">
            <thead>
              <tr>
                <th style="width: 18%">分组</th>
                <th style="width: 26%">参数名</th>
                <th>参数值</th>
                <th style="width: 12%">单位</th>
                <th style="width: 120px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in specRows" :key="index">
                <td><input v-model="row.group" placeholder="分组（可选）" /></td>
                <td><input v-model="row.name" placeholder="如 Mesh Size" /></td>
                <td><input v-model="row.value" placeholder="如 30x100" /></td>
                <td><input v-model="row.unit" placeholder="如 mm" /></td>
                <td class="row-actions">
                  <button :disabled="index === 0" @click="moveRow(index, -1)" aria-label="上移">↑</button>
                  <button :disabled="index === specRows.length - 1" @click="moveRow(index, 1)" aria-label="下移">↓</button>
                  <button class="danger" @click="removeSpecRow(index)" aria-label="删除">×</button>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="card">
          <div class="card-head">
            <h2>产品正文</h2>
            <div class="head-actions">
              <button class="btn-cancel" type="button" @click="insertTable">插入表格</button>
              <span class="hint">也可以使用工具栏的表格按钮；插入后点击单元格编辑内容。</span>
            </div>
          </div>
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
        </section>

        <section class="card">
          <GeoContentEditor v-model="form.contentSections" />
        </section>

        <div v-if="saveError" class="save-error">{{ saveError }}</div>

        <div class="footer-actions">
          <button
            v-if="isEdit && form.status === 'PUBLISHED'"
            class="btn-unpublish"
            :disabled="saving"
            @click="unpublish"
          >下线</button>
          <button class="btn-cancel" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button class="btn-save" :disabled="saving || uploadingImage || imageUrlLoading" @click="save('PUBLISHED')">
            {{ saving ? '保存中...' : '保存并发布' }}
          </button>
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

interface SpecRowInput {
  group: string
  name: string
  value: string
  unit: string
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
const dirty = ref(false)
const leaveConfirmVisible = ref(false)
const pendingLeave: { value: string | null } = { value: null }

const categories = ref<any[]>([])
const specRows = ref<SpecRowInput[]>([])
const form = ref({
  name: '',
  status: 'DRAFT',
  categoryId: null as number | null,
  sort: 0,
  description: '',
  imageUrl: '',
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
        categoryId: product.categoryId ?? null,
        sort: product.sort ?? 0,
        description: product.description || '',
        imageUrl: product.imageUrl || '',
        contentHtml: product.contentHtml || '',
        contentSections: product.contentSections || '',
      }
      specRows.value = parseProductSpecs(product.specs, product.categoryId)
    } else {
      form.value = {
        name: '',
        status: 'DRAFT',
        categoryId: null,
        sort: 0,
        description: '',
        imageUrl: '',
        contentHtml: '',
        contentSections: '',
      }
      specRows.value = []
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
      }))
  }
  if (parsed && typeof parsed === 'object') {
    const defs = categoryDefs(categoryId)
    const rows: SpecRowInput[] = []
    for (const def of defs) {
      const key = String(def.id ?? def.name)
      const value = parsed[key]
      if (value === undefined || value === null || value === '') continue
      rows.push({ group: def.group || '', name: def.name || key, value: String(value), unit: def.unit || '' })
    }
    return rows
  }
  return []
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
    }))
}

function addSpecRow() {
  specRows.value.push({ group: '', name: '', value: '', unit: '' })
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

function buildSpecsJson(): string {
  const rows = specRows.value
    .filter((row) => row.name.trim() && row.value.trim())
    .map((row) => ({
      group: row.group.trim(),
      name: row.name.trim(),
      value: row.value.trim(),
      unit: row.unit.trim(),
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

function onPickImage(url: string) {
  form.value.imageUrl = url
  pickerVisible.value = false
  dirty.value = true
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

async function unpublish() {
  if (!isEdit.value) return
  saving.value = true
  try {
    await api.products.update(Number(route.params.id), { status: 'DRAFT' })
    dirty.value = false
    await router.push('/admin/products')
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
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
h1 { font-size: 22px; margin: 0 0 4px; }
.sub { font-size: 12px; color: #7a8699; margin: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 40px; }
.loading { padding: 40px; text-align: center; color: #888; }
.card { background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 18px 20px; margin-bottom: 16px; }
.card h2 { font-size: 16px; margin: 0 0 12px; color: #2b3440; }
.card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 12px; }
.head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 4px; }
.field input, .field textarea, .field select { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; font-family: inherit; }
.field input:disabled { background: #f5f6f8; color: #888; }
.hint { font-size: 12px; color: #888; margin: 0; }
.image-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; }
.preview { width: 160px; height: 160px; object-fit: contain; border: 1px solid var(--yq-gray-200); background: #fafafa; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 7px 14px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-cancel { background: #fff; color: #555; border: 1px solid var(--yq-gray-200); padding: 7px 14px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-save:disabled, .btn-cancel:disabled, .btn-unpublish:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-unpublish { background: #fff; color: #c0392b; border: 1px solid #f3c2c2; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.empty { border: 1px dashed var(--yq-gray-200); border-radius: 4px; padding: 16px; text-align: center; color: #999; font-size: 13px; }
.spec-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.spec-table th { text-align: left; padding: 8px 6px; border-bottom: 2px solid var(--yq-gray-200); font-size: 12px; color: #888; }
.spec-table td { padding: 6px; border-bottom: 1px solid var(--yq-gray-100); }
.spec-table input { width: 100%; box-sizing: border-box; padding: 7px 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; font-family: inherit; }
.row-actions { white-space: nowrap; }
.row-actions button { width: 26px; height: 26px; margin-right: 4px; border: 1px solid var(--yq-gray-200); background: #fff; border-radius: 4px; cursor: pointer; }
.row-actions button.danger { color: #c0392b; border-color: #f3c2c2; }
.row-actions button:disabled { opacity: 0.4; cursor: not-allowed; }
.editor-wrap { border: 1px solid var(--yq-gray-200); border-radius: 4px; overflow: hidden; }
.editor-toolbar { border-bottom: 1px solid var(--yq-gray-200); }
.editor-body { height: 360px; overflow-y: hidden; }
.save-error { background: #fff2f0; border: 1px solid #ffccc7; color: #c0392b; padding: 8px 12px; border-radius: 4px; font-size: 13px; margin-bottom: 12px; }
.footer-actions { display: flex; justify-content: flex-end; gap: 10px; padding: 8px 0 24px; }
@media (max-width: 900px) {
  .grid-2 { grid-template-columns: 1fr; }
  .spec-table { display: block; overflow-x: auto; }
}
</style>
