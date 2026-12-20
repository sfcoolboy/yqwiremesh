<template>
  <div class="page">
    <div class="page-header">
      <div class="header"><h1>产品管理</h1><select v-model="statusFilter" @change="resetPage" class="status-filter"><option value="ALL">全部状态</option><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select><button v-if="canCreate" @click="createProduct" class="btn-add">+ 添加产品</button></div>
    </div>
    <div class="page-body">
    <table class="data-table">
      <thead><tr><th>产品名称</th><th>分类</th><th>状态</th><th>排序</th><th>图片</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-for="p in pagedProducts" :key="p.id">
          <td>{{ p.name }}</td>
          <td>{{ categoryName(p.categoryId) }}</td>
          <td><span :class="['status-badge', p.status === 'DRAFT' ? 'draft' : 'published']">{{ p.status === 'DRAFT' ? '草稿' : '已发布' }}</span></td>
          <td>{{ p.sort }}</td>
          <td><img v-if="p.imageUrl" :src="p.imageUrl" class="thumb" /></td>
          <td>
            <button v-if="canView" @click="openView(p)" class="btn-edit">查看</button>
            <button v-if="canEdit" @click="editProduct(p)" class="btn-edit">编辑</button>
            <button v-if="canEdit" @click="toggleStatus(p)" class="btn-edit">{{ p.status === 'DRAFT' ? '发布' : '下线' }}</button>
            <button v-if="canDelete" @click="requestDelete(p)" class="btn-del">删除</button>
          </td>
        </tr>
        <tr v-if="!products.length"><td colspan="6" class="empty">暂无产品</td></tr>
      </tbody>
    </table>
    <PaginationBar :page="page" :pages="pages" :total="products.length" @prev="prevPage" @next="nextPage" />
    </div>
    <DetailDialog
      :visible="!!viewTarget"
      title="产品详情"
      :fields="viewFields"
      @close="viewTarget = null"
    />
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除产品"
      :message="`确定要删除产品「${deleteTarget?.name || ''}」吗？删除后不可恢复。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import { usePagination } from '../../composables/usePagination'

const canView = computed(() => hasPermission('product.view'))
const canCreate = computed(() => hasPermission('product.create'))
const canEdit = computed(() => hasPermission('product.edit'))
const canDelete = computed(() => hasPermission('product.delete'))

const router = useRouter()

function createProduct() {
  router.push('/admin/products/new')
}

function editProduct(product: any) {
  router.push(`/admin/products/${product.id}`)
}

const products = ref<any[]>([])
const statusFilter = ref('ALL')
const filteredProducts = computed(() =>
  statusFilter.value === 'ALL'
    ? products.value
    : products.value.filter((p: any) => (p.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') === statusFilter.value),
)
const { page, pages, paged: pagedProducts, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(filteredProducts, 20)
const categories = ref<any[]>([])
const viewTarget = ref<any>(null)
const viewFields = computed(() => {
  const p = viewTarget.value
  if (!p) return []
  return [
    { label: '产品名称', value: p.name },
    { label: '状态', value: p.status === 'DRAFT' ? '草稿' : '已发布' },
    { label: '分类', value: categoryName(p.categoryId) },
    { label: '排序', value: String(p.sort ?? '') },
    { label: '图片', value: p.imageUrl ? '已上传' : '未上传' },
    { label: '描述', value: p.description || '' },
    { label: '规格参数', value: formatSpecs(p) },
  ]
})
function formatSpecs(p: any): string {
  if (!p?.specs) return ''
  let obj: Record<string, any>
  try {
    obj = typeof p.specs === 'string' ? JSON.parse(p.specs) : p.specs
  } catch {
    return String(p.specs)
  }
  if (!obj || typeof obj !== 'object') return String(obj)
  const category = categories.value.find((c: any) => c.id === p.categoryId)
  let defs: any[] = []
  if (category?.specs) {
    try { defs = JSON.parse(category.specs) } catch { defs = [] }
  }
  const labels = new Map<string, string>()
  for (const d of defs) {
    if (d?.id != null) labels.set(String(d.id), d.name + (d.unit ? `（${d.unit}）` : ''))
  }
  return Object.entries(obj)
    .filter(([, v]) => v !== '' && v !== null && v !== undefined)
    .map(([k, v]) => `${labels.get(k) || '参数'}：${v}`)
    .join('\n')
}
function openView(p: any) {
  viewTarget.value = p
}
const deleteTarget = ref<any>(null)
const deleting = ref(false)
const catMap = ref(new Map<number, string>())
const categoryName = (id?: number) => id ? (catMap.value.get(id) ?? String(id)) : '—'

async function load() {
  products.value = await api.products.adminList()
  resetPage()
  const cats = await api.categories.tree()
  categories.value = cats
  const m = new Map<number, string>()
  cats.forEach((c: any) => { m.set(c.id, c.nameEn); (c.children || []).forEach((sc: any) => m.set(sc.id, sc.nameEn)) })
  catMap.value = m
}



async function toggleStatus(p: any) {
  const next = p.status === 'DRAFT' ? 'PUBLISHED' : 'DRAFT'
  try {
    await api.products.update(p.id, { status: next })
    await load()
    if (next === 'PUBLISHED') alert('已发布。网站将在约 2-10 分钟内自动更新。')
  } catch (err: any) {
    alert('操作失败: ' + err.message)
  }
}

function requestDelete(p: any) {
  deleteTarget.value = p
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.products.delete(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    alert('删除失败: ' + err.message)
  } finally {
    deleting.value = false
  }
}



onMounted(load)
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.page-header .header { margin-bottom: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
h1 { font-size: 22px; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-gallery { margin-left: 8px; padding: 5px 12px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; cursor: pointer; background: #fff; color: var(--yq-gray-600); }
.btn-gallery:disabled { opacity: 0.6; cursor: not-allowed; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; overflow: hidden; }
.data-table th { text-align: left; padding: 10px 12px; border-bottom: 2px solid var(--yq-gray-200); font-size: 12px; color: #888; }
.data-table td { padding: 10px 12px; border-bottom: 1px solid var(--yq-gray-100); }
.thumb { width: 50px; height: 50px; object-fit: cover; border-radius: 4px; }
.btn-edit, .btn-del { padding: 4px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; margin-right: 4px; }
.btn-del { color: red; border-color: #fcc; }
.empty { text-align: center; color: #999; padding: 20px !important; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 100; display: flex; align-items: center; justify-content: center; }
.modal { background: #fff; padding: 24px; border-radius: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15); width: 480px; max-width: 90vw; }
.modal h2 { margin-bottom: 16px; }
.form-modal {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 32px);
  padding: 0;
}
.form-modal .modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px;
}
.form-modal .actions { flex-shrink: 0; }
.form-modal .modal-header {
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
  padding: 14px 20px;
  flex-shrink: 0;
}
.form-modal .modal-header h2 { margin: 0; }
.form-modal .modal-footer {
  border-top: 1px solid #eef3ee;
  padding: 12px 20px;
  flex-shrink: 0;
}
.form-modal .modal-footer .actions { margin-top: 0; justify-content: flex-end; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.field input, .field select, .field textarea { width: 100%; padding: 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 14px; }
.preview { width: 100px; height: 100px; object-fit: cover; border-radius: 4px; margin-top: 8px; border: 1px solid #ddd; }
.upload-progress { margin-top: 6px; color: #1677ff; font-size: 12px; }
.save-error { color: red; font-size: 13px; margin-bottom: 12px; }
.actions { display: flex; gap: 8px; margin-top: 16px; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }
.status-filter { margin-left: 12px; padding: 6px 10px; border: 1px solid #d9e1ea; border-radius: 4px; font-size: 13px; }
.status-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 12px; }
.status-badge.published { background: #e8f5e9; color: #2e7d32; }
.status-badge.draft { background: #fff3e0; color: #b26a00; }
.btn-cancel { background: var(--yq-gray-200); border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }

.param-input-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.param-label { width: 120px; font-size: 13px; font-weight: 600; color: #555; text-align: right; flex-shrink: 0; }
.param-input-row input { flex: 1; padding: 6px 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; }
.param-unit { font-size: 12px; color: #999; width: 40px; }
</style>
