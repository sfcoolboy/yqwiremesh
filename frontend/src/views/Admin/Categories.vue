<template>
  <div class="a-page has-action-bar">
    <PageHeader title="类目管理" desc="维护产品、新闻、工厂页（Company页）与 FAQ 类目">
      <select v-model="statusFilter" class="a-select" style="width: 130px" @change="resetPage">
        <option value="ALL">全部状态</option>
        <option value="PUBLISHED">已发布</option>
        <option value="OFFLINE">已下线</option>
        <option value="DRAFT">草稿</option>
      </select>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>
      <div class="cat-tabs a-groove">
        <button v-if="canViewCategory" type="button" :class="['cat-tab', { active: type === 'PRODUCT' }]" @click="switchType('PRODUCT')">产品类目</button>
        <button v-if="canViewCategory" type="button" :class="['cat-tab', { active: type === 'NEWS' }]" @click="switchType('NEWS')">新闻类目</button>
        <button v-if="canViewCategory" type="button" :class="['cat-tab', { active: type === 'FACTORY' }]" @click="switchType('FACTORY')">工厂页类目</button>
        <button v-if="canFaqView" type="button" :class="['cat-tab', { active: type === 'FAQ' }]" @click="switchType('FAQ')">FAQ 类目</button>
      </div>
      <Panel flush :title="type === 'FAQ' ? 'FAQ 类目' : '类目列表'" :meta="'共 ' + categories.length + ' 条'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr v-if="type === 'FAQ'">
                <th>类别名称</th>
                <th>Slug</th>
                <th>排序</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
              <tr v-else>
                <th v-if="type !== 'FACTORY'">图片</th>
                <th>名称</th>
                <th v-if="type !== 'FACTORY'">导航分组</th>
                <th>排序</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="type === 'FAQ'">
                <tr v-for="cat in pagedCategories" :key="cat.id">
                  <td>{{ cat.name }}</td>
                  <td class="mono">/{{ cat.slug }}</td>
                  <td class="tnum">{{ cat.sort }}</td>
                  <td><StatusTag :tone="contentStateTone(cat)">{{ contentStateLabel(cat) }}</StatusTag></td>
                  <td class="col-actions">
                    <div class="a-row-actions">
                      <button v-if="canFaqManage" type="button" class="a-btn a-btn-text" @click="openModal(cat)">编辑</button>
                      <button v-if="canFaqManage" type="button" class="a-btn a-btn-text is-danger" @click="requestDelete(cat)">删除</button>
                    </div>
                  </td>
                </tr>
                <tr v-if="!categories.length">
                  <td colspan="5"><EmptyState title="暂无 FAQ 类目" desc="点右下角「新增类别」开始" /></td>
                </tr>
              </template>
              <template v-else>
                <tr v-for="cat in pagedCategories" :key="cat.id">
                  <td v-if="type !== 'FACTORY'">
                    <img v-if="cat.imageUrl" :src="cat.imageUrl" class="cat-thumb" alt="" />
                    <span v-else class="cat-thumb is-blank" />
                  </td>
                  <td>{{ cat.nameEn }}</td>
                  <td v-if="type !== 'FACTORY'">{{ cat.navGroupId ? navGroupName(cat.navGroupId) : '—' }}</td>
                  <td class="tnum">{{ cat.sort }}</td>
                  <td><StatusTag :tone="contentStateTone(cat)">{{ contentStateLabel(cat) }}</StatusTag></td>
                  <td class="col-actions">
                    <div class="a-row-actions">
                      <button v-if="canViewCategory" type="button" class="a-btn a-btn-text" @click="openView(cat)">查看</button>
                      <button v-if="canEditCategory" type="button" class="a-btn a-btn-text" @click="openModal(cat)">编辑</button>
                      <button v-if="canDetailConfig && cat.type === 'PRODUCT'" type="button" class="a-btn a-btn-text" @click="openDetailConfig(cat)">详情配置</button>
                      <button v-if="canEditCategory" type="button" class="a-btn a-btn-text" @click="toggleStatus(cat)">{{ contentState(cat) === 'PUBLISHED' ? '下线' : '发布' }}</button>
                      <button v-if="canDeleteCategory" type="button" class="a-btn a-btn-text is-danger" @click="requestDelete(cat)">删除</button>
                    </div>
                  </td>
                </tr>
                <tr v-if="!categories.length">
                  <td :colspan="type === 'FACTORY' ? 4 : 6"><EmptyState title="暂无类目" desc="点右下角「添加类目」开始" /></td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <Pagination :page="page" :pages="pages" :total="categories.length" @prev="prevPage" @next="nextPage" />
      </Panel>
    </div>

    <CategoryEditModal
      :visible="modalOpen"
      :initial-type="modalType"
      :editing="editing"
      :nav-groups="navGroups"
      :allow-faq="canFaqManage"
      @close="closeModal"
      @saved="onSaved"
    />

    <DetailDialog
      :visible="!!viewTarget"
      title="类目详情"
      :fields="viewFields"
      @close="viewTarget = null"
    />
    <ConfirmDialog
      :visible="!!deleteTarget"
      :title="type === 'FAQ' ? '删除 FAQ 类别' : '删除类目'"
      :message="deleteMessage"
      :loading="deletingCategory"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
    <ConfirmDialog
      :visible="!!offlineTarget"
      title="下线类目"
      :message="offlineMessage"
      confirm-text="确认下线"
      :loading="offlineLoading"
      @cancel="cancelOffline"
      @confirm="confirmOffline"
    />
    <AdminActionBar v-if="(canParams && type === 'PRODUCT') || (type === 'FAQ' ? canFaqManage : canCreateCategory)">
      <button v-if="canParams && type === 'PRODUCT'" type="button" class="a-btn a-btn-secondary" @click="goParams">产品参数设置</button>
      <button v-if="type === 'FAQ' && canFaqManage" type="button" class="a-btn a-btn-primary" @click="openModal()">新增类别</button>
      <button v-else-if="type !== 'FAQ' && canCreateCategory" type="button" class="a-btn a-btn-primary" @click="openModal()">添加类目</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import CategoryEditModal from '../../components/Admin/CategoryEditModal.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'
import { contentState, contentStateLabel, contentStateTone } from '../../utils/contentStatus'

type CategoryTab = 'PRODUCT' | 'NEWS' | 'FACTORY' | 'FAQ'

const canViewCategory = computed(() => hasPermission('category.view'))
const canCreateCategory = computed(() => hasPermission('category.create'))
const canEditCategory = computed(() => hasPermission('category.edit'))
const canDetailConfig = computed(() => hasPermission('category.detailConfig'))
const canDeleteCategory = computed(() => hasPermission('category.delete'))
const canParams = computed(() => hasPermission('params.manage'))
const canFaqView = computed(() => hasPermission('faq.view'))
const canFaqManage = computed(() => hasPermission('faq.manage'))

const categories = ref<any[]>([])
const navGroups = ref<any[]>([])
const statusFilter = ref('ALL')
const filteredCategories = computed(() =>
  statusFilter.value === 'ALL'
    ? categories.value
    : categories.value.filter((c: any) => contentState(c) === statusFilter.value),
)
const { page, pages, paged: pagedCategories, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(filteredCategories, 20)
const route = useRoute()
function initialTab(): CategoryTab {
  const queryType = typeof route.query.type === 'string' ? route.query.type.toUpperCase() : ''
  if (queryType === 'FACTORY' && hasPermission('category.view')) return 'FACTORY'
  if (queryType === 'FAQ' && hasPermission('faq.view')) return 'FAQ'
  if (!hasPermission('category.view') && hasPermission('faq.view')) return 'FAQ'
  return 'PRODUCT'
}
const type = ref<CategoryTab>(initialTab())
const router = useRouter()
function goParams() { router.push('/admin/categories/params') }

const viewTarget = ref<any>(null)
const viewFields = computed(() => {
  const c = viewTarget.value
  if (!c) return []
  return [
    { label: '名称', value: c.nameEn },
    { label: '类型', value: c.type === 'NEWS' ? '新闻类目' : c.type === 'FACTORY' ? '工厂页类目' : '产品类目' },
    { label: '排序', value: String(c.sort ?? '') },
    { label: '状态', value: contentStateLabel(c) },
    { label: '描述', value: c.description || '' },
    { label: '参数定义', value: formatCategorySpecs(c.specs) },
  ]
})
function formatCategorySpecs(specs: any): string {
  if (!specs) return ''
  let defs: any[]
  try { defs = typeof specs === 'string' ? JSON.parse(specs) : specs } catch { return '' }
  if (!Array.isArray(defs) || defs.length === 0) return ''
  return defs.map((d: any) => d.name + (d.unit ? `（${d.unit}）` : '')).join('\n')
}
function openView(c: any) {
  viewTarget.value = c
}
function openDetailConfig(c: any) {
  router.push(`/admin/categories/${c.id}/detail-config`)
}

const modalOpen = ref(false)
const modalType = ref<CategoryTab>('PRODUCT')
const editing = ref<any>(null)
const pageError = ref('')
const pageNotice = ref('')

const deleteTarget = ref<any>(null)
const deletingCategory = ref(false)
const offlineTarget = ref<any>(null)
const offlineLoading = ref(false)
const offlineMessage = computed(() => {
  const name = offlineTarget.value?.nameEn || ''
  return `确定下线类目「${name}」吗？下线后前台分类入口与落地页将不再展示；如该分类下仍有已发布产品，系统会阻止下线。网站约 2–10 分钟后更新。`
})
const deleteMessage = computed(() => {
  if (!deleteTarget.value) return ''
  if (type.value === 'FAQ') return `确定删除 FAQ 类别「${deleteTarget.value.name}」吗？类别下必须没有问答。`
  return `确定删除类目「${deleteTarget.value.nameEn}」吗？`
})

async function load() {
  pageError.value = ''
  pageNotice.value = ''
  if (type.value === 'FAQ') {
    categories.value = await api.faq.categories()
    resetPage()
    return
  }
  categories.value = await api.categories.adminList(type.value)
  if (type.value === 'PRODUCT') {
    try { navGroups.value = await api.navigation.groups.publicList() } catch { navGroups.value = [] }
  }
  resetPage()
}

function switchType(nextType: CategoryTab) {
  if (nextType === 'FAQ' && !hasPermission('faq.view')) return
  if (nextType !== 'FAQ' && !hasPermission('category.view')) return
  type.value = nextType
  load()
}

async function openModal(cat?: any) {
  if (type.value === 'FAQ' && !canFaqManage.value) return
  if (type.value !== 'FAQ' && cat && !cat.id && !canCreateCategory.value) return
  if (type.value !== 'FAQ' && cat?.id && !canEditCategory.value) return
  pageError.value = ''
  pageNotice.value = ''
  let currentCat = cat
  if (currentCat?.id && type.value !== 'FAQ') {
    const fresh = await api.categories.adminList(type.value)
    currentCat = fresh.find((c: any) => c.id === currentCat.id) ?? currentCat
  }
  editing.value = currentCat ?? null
  modalType.value = type.value
  modalOpen.value = true
}

function closeModal() {
  modalOpen.value = false
  editing.value = null
}

async function onSaved(payload: { type: CategoryTab }) {
  modalOpen.value = false
  editing.value = null
  if (type.value !== payload.type && payload.type !== 'FAQ' && hasPermission('category.view')) {
    type.value = payload.type
  }
  await load()
  pageNotice.value = '已保存。网站将在约 2-10 分钟内自动更新。'
}

function navGroupName(id: number): string {
  return navGroups.value.find((item: any) => item.id === id)?.name || ''
}

function requestOffline(cat: any) {
  if (!cat?.id) return
  offlineTarget.value = cat
}

function cancelOffline() {
  if (!offlineLoading.value) offlineTarget.value = null
}

async function confirmOffline() {
  if (!offlineTarget.value?.id) return
  offlineLoading.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    await api.categories.update(offlineTarget.value.id, { status: 'DRAFT' })
    offlineTarget.value = null
    await load()
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    const message = err?.message || '下线失败'
    offlineTarget.value = null
    pageError.value = '下线失败: ' + message
  } finally {
    offlineLoading.value = false
  }
}

async function toggleStatus(cat: any) {
  pageError.value = ''
  pageNotice.value = ''
  if (contentState(cat) === 'PUBLISHED') {
    requestOffline(cat)
    return
  }
  try {
    await api.categories.update(cat.id, { status: 'PUBLISHED' })
    await load()
    pageNotice.value = '已发布。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = ('操作失败: ' + err.message)
  }
}

function requestDelete(cat: any) {
  deleteTarget.value = cat
}

async function confirmDelete() {
  const cat = deleteTarget.value
  if (!cat || deletingCategory.value) return
  deletingCategory.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    if (type.value === 'FAQ') await api.faq.deleteCategory(cat.id)
    else await api.categories.delete(cat.id)
    deleteTarget.value = null
    await load()
    pageNotice.value = '已删除。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = ('删除失败: ' + err.message)
    deleteTarget.value = null
  } finally {
    deletingCategory.value = false
  }
}

function cancelDelete() {
  deleteTarget.value = null
}

onMounted(load)
</script>

<style scoped>
.cat-tabs { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; }
.cat-tab { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.cat-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.cat-thumb { width: 40px; height: 40px; object-fit: cover; border-radius: var(--r-xs); border: 1px solid var(--line); display: block; }
.cat-thumb.is-blank { background: var(--groove-bg); }
</style>
