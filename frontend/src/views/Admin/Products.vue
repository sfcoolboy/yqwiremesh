<template>
  <div class="a-page has-action-bar">
    <PageHeader title="产品管理" desc="维护产品资料、发布状态与排序；产品列表页/分类页/详情页通用文案在「列表页文案」维护">
      <select v-if="activeTab === 'list'" v-model="statusFilter" class="a-select" style="width: 130px" @change="resetPage">
        <option value="ALL">全部状态</option>
        <option value="PUBLISHED">已发布</option>
        <option value="OFFLINE">已下线</option>
        <option value="DRAFT">草稿</option>
      </select>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <div v-if="canSettingsView" class="prod-tabs a-groove">
        <button type="button" class="copy-tab" :class="{ active: activeTab === 'list' }" @click="switchTab('list')">产品列表</button>
        <button type="button" class="copy-tab" :class="{ active: activeTab === 'copy' }" @click="switchTab('copy')">列表页文案</button>
      </div>

      <template v-if="activeTab === 'list'">
      <Panel flush title="产品列表" :meta="'共 ' + products.length + ' 条'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>产品名称</th>
                <th>分类</th>
                <th>状态</th>
                <th>排序</th>
                <th>图片</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in pagedProducts" :key="p.id">
                <td>{{ p.name }}</td>
                <td>{{ categoryName(p.categoryId) }}</td>
                <td><StatusTag :tone="contentStateTone(p)">{{ contentStateLabel(p) }}</StatusTag></td>
                <td class="tnum">{{ p.sort }}</td>
                <td>
                  <img v-if="p.imageUrl" :src="p.imageUrl" class="product-thumb" alt="" />
                  <span v-else class="soft">—</span>
                </td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canView" type="button" class="a-btn a-btn-text" @click="openView(p)">查看</button>
                    <button v-if="canEdit" type="button" class="a-btn a-btn-text" @click="editProduct(p)">编辑</button>
                    <button v-if="canEdit" type="button" class="a-btn a-btn-text" @click="toggleStatus(p)">{{ contentState(p) === 'PUBLISHED' ? '下线' : '发布' }}</button>
                    <button v-if="canDelete" type="button" class="a-btn a-btn-text is-danger" @click="requestDelete(p)">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!products.length">
                <td colspan="6"><EmptyState title="暂无产品" desc="点右下角「添加产品」开始" /></td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination :page="page" :pages="pages" :total="products.length" @prev="prevPage" @next="nextPage" />
      </Panel>
      </template>
      <template v-else>
        <ProductPageConfig />
      </template>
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
      :message="'确定要删除产品「' + (deleteTarget?.name || '') + '」吗？删除后不可恢复。'"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
    <ConfirmDialog
      :visible="!!offlineTarget"
      title="下线产品"
      :message="offlineMessage"
      confirm-text="确认下线"
      :loading="offlineLoading"
      @cancel="cancelOffline"
      @confirm="confirmOffline"
    />

    <AdminActionBar v-if="canCreate && activeTab === 'list'">
      <button type="button" class="a-btn a-btn-primary" @click="createProduct">添加产品</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import ProductPageConfig from './ProductPageConfig.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { contentState, contentStateLabel, contentStateTone } from '../../utils/contentStatus'

const canView = computed(() => hasPermission('product.view'))
const canCreate = computed(() => hasPermission('product.create'))
const canEdit = computed(() => hasPermission('product.edit'))
const canDelete = computed(() => hasPermission('product.delete'))
const canSettingsView = computed(() => hasPermission('settings.view'))

const router = useRouter()
const route = useRoute()
const activeTab = computed<'list' | 'copy'>(() => (route.query.tab === 'copy' && canSettingsView.value ? 'copy' : 'list'))
function switchTab(tab: 'list' | 'copy'): void {
  if (tab === 'copy' && !canSettingsView.value) return
  router.replace({ path: '/admin/products', query: tab === 'copy' ? { tab: 'copy' } : {} })
}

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
    : products.value.filter((p: any) => contentState(p) === statusFilter.value),
)
const { page, pages, paged: pagedProducts, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(filteredProducts, 20)
const categories = ref<any[]>([])
const viewTarget = ref<any>(null)
const viewFields = computed(() => {
  const p = viewTarget.value
  if (!p) return []
  return [
    { label: '产品名称', value: p.name },
    { label: '状态', value: contentStateLabel(p) },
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
const offlineTarget = ref<any>(null)
const offlineLoading = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const offlineMessage = computed(() => {
  const name = offlineTarget.value?.name || ''
  return `确定下线产品「${name}」吗？下线后前台产品列表、分类页和详情页将不再展示；图片、规格和询单数据会保留；网站约 2–10 分钟后更新。你仍可随时重新发布。`
})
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
  pageError.value = ''
  pageNotice.value = ''
  if (contentState(p) === 'PUBLISHED') {
    offlineTarget.value = p
    return
  }
  try {
    await api.products.update(p.id, { status: 'PUBLISHED' })
    await load()
    pageNotice.value = '已发布。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '操作失败: ' + err.message
  }
}

function cancelOffline() {
  if (!offlineLoading.value) offlineTarget.value = null
}

async function confirmOffline() {
  if (!offlineTarget.value) return
  offlineLoading.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    await api.products.update(offlineTarget.value.id, { status: 'DRAFT' })
    offlineTarget.value = null
    await load()
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '下线失败: ' + err.message
  } finally {
    offlineLoading.value = false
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
    pageError.value = '删除失败: ' + err.message
  } finally {
    deleting.value = false
  }
}



onMounted(async () => {
  if (route.query.notice === 'offline') {
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
    await router.replace({ path: '/admin/products' })
  }
  await load()
})
</script>

<style scoped>
.product-thumb { width: 44px; height: 44px; object-fit: cover; border-radius: var(--r-xs); border: 1px solid var(--line); display: block; }
.prod-tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: var(--r-sm); align-self: flex-start; }
.copy-tab { height: 30px; padding: 0 14px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); white-space: nowrap; }
.copy-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
</style>
