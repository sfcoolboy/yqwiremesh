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
                      <button v-if="canFaqManage" type="button" class="a-btn a-btn-text" @click="openFaqModal(cat)">编辑</button>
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
    <div v-if="modalOpen" class="a-modal-overlay">
      <div class="a-modal a-modal-lg" role="dialog" aria-modal="true" aria-labelledby="category-modal-title">
        <div class="a-modal-head">
          <h2 id="category-modal-title" class="a-modal-title">{{ editing?.id ? '编辑类目' : '添加类目' }}（{{ formTypeLabel }}）</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <div v-if="!editing?.id" class="a-field is-wide">
              <span class="a-field-label">类目类型</span>
              <div class="type-seg a-groove" role="radiogroup" aria-label="类目类型">
                <button type="button" role="radio" :aria-checked="formType === 'PRODUCT'" :class="['type-seg-item', { active: formType === 'PRODUCT' }]" @click="formType = 'PRODUCT'">产品类目</button>
                <button type="button" role="radio" :aria-checked="formType === 'NEWS'" :class="['type-seg-item', { active: formType === 'NEWS' }]" @click="formType = 'NEWS'">新闻类目</button>
                <button type="button" role="radio" :aria-checked="formType === 'FACTORY'" :class="['type-seg-item', { active: formType === 'FACTORY' }]" @click="formType = 'FACTORY'">工厂页类目</button>
              </div>
            </div>
            <label class="a-field">
              <span class="a-field-label">{{ formType === 'FACTORY' ? '名称（页面分类标题）' : '名称（英文）' }}<span class="req">*</span></span>
              <input v-model="form.nameEn" class="a-input" :maxlength="formType === 'FACTORY' ? 80 : 160" />
            </label>
            <label v-if="formType === 'PRODUCT'" class="a-field">
              <span class="a-field-label">归属导航 <span class="req">*</span></span>
              <select v-model.number="form.navGroupId" class="a-select">
                <option :value="null">请选择导航分组</option>
                <option v-for="group in navGroups" :key="group.id" :value="group.id">{{ group.name }}</option>
              </select>
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="form.sort" class="a-input" type="number" />
            </label>
            <label v-if="formType !== 'FACTORY'" class="a-field is-wide">
              <span class="a-field-label">描述</span>
              <textarea v-model="form.description" class="a-textarea" rows="3" />
            </label>
            <div v-if="formType === 'PRODUCT'" class="a-field is-wide">
              <GeoContentEditor v-model="form.contentSections" />
            </div>
            <div v-if="formType === 'PRODUCT' && editing?.id" class="a-field is-wide">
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
                  <span class="drag-handle" title="拖动排序"><Rank class="drag-icon" /></span>
                  <span class="param-order-index">{{ index + 1 }}</span>
                  <span class="param-order-name">{{ param.name }}</span>
                  <span class="param-order-unit">{{ param.unit || '无单位' }}</span>
                  <input v-model="param.group" class="param-order-group" maxlength="80" placeholder="规格分组（可选），如 Structure & Dimensions" />
                </div>
              </div>
              <div v-else class="param-order-empty">暂无已分配参数</div>
            </div>
            <div v-if="formType !== 'FACTORY'" class="a-field is-wide">
              <span class="a-field-label">分类图片</span>
              <ImageActions :uploading="imageUploading" :url-loading="imageUrlLoading" @file="onFileSelect" @picker="pickerVisible = true" @url="onUrlConfirm" />
              <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" alt="分类图片预览" />
            </div>
          </div>
          <p v-if="saveError" class="a-field-error" role="alert">{{ saveError }}</p>
          <p v-if="saveSuccess" class="a-success-text" role="status">{{ saveSuccess }}</p>
        </div>
        <div class="a-modal-foot">
          <button v-if="editing?.status !== 'PUBLISHED'" type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save('PUBLISHED')">{{ saving ? '保存中…' : (editing?.status === 'PUBLISHED' ? '保存并发布' : '发布') }}</button>
          <button v-if="editing?.status === 'PUBLISHED'" type="button" class="a-btn a-btn-secondary is-danger" :disabled="saving" @click="requestOffline(editing, true)">下线</button>
          <button type="button" class="a-btn a-btn-secondary" @click="closeModal">取消</button>
        </div>
      </div>
    </div>
    <div v-if="faqModalOpen" class="a-modal-overlay" @click.self="closeFaqModal">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="faq-cat-modal-title">
        <div class="a-modal-head">
          <h2 id="faq-cat-modal-title" class="a-modal-title">{{ faqEditing?.id ? '编辑 FAQ 类别' : '新增 FAQ 类别' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field is-wide">
              <span class="a-field-label">类别名称 <span class="req">*</span></span>
              <input v-model="faqForm.name" class="a-input" maxlength="120" placeholder="如：Service & Support" />
            </label>
            <label class="a-field">
              <span class="a-field-label">Slug</span>
              <input v-model="faqForm.slug" class="a-input" maxlength="120" placeholder="留空自动生成，如 service-support" />
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="faqForm.sort" class="a-input" type="number" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <select v-model="faqForm.status" class="a-select">
                <option value="PUBLISHED">已发布</option>
                <option value="DRAFT">草稿</option>
              </select>
            </label>
          </div>
          <p v-if="faqError" class="a-field-error" role="alert">{{ faqError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="faqSaving" @click="closeFaqModal">取消</button>
          <button type="button" class="a-btn a-btn-primary btn-save-faq-cat" :disabled="faqSaving" @click="saveFaq">{{ faqSaving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ImagePicker
      :visible="pickerVisible"
      @select="onPickImage"
      @cancel="pickerVisible = false"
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
    <ConfirmDialog
      :visible="faqOfflineVisible"
      title="下线 FAQ 类别"
      :message="faqOfflineMessage"
      confirm-text="确认下线"
      :loading="faqSaving"
      @cancel="cancelFaqOffline"
      @confirm="confirmFaqOffline"
    />
    <AdminActionBar v-if="(canParams && type === 'PRODUCT') || (type === 'FAQ' ? canFaqManage : canCreateCategory)">
      <button v-if="canParams && type === 'PRODUCT'" type="button" class="a-btn a-btn-secondary" @click="goParams">产品参数设置</button>
      <button v-if="type === 'FAQ' && canFaqManage" type="button" class="a-btn a-btn-primary" @click="openFaqModal()">新增类别</button>
      <button v-else-if="type !== 'FAQ' && canCreateCategory" type="button" class="a-btn a-btn-primary" @click="openTypeSelect">添加类目</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageActions from '../../components/Admin/ImageActions.vue'
import GeoContentEditor from '../../components/GeoContentEditor.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'
import { contentState, contentStateLabel, contentStateTone, isOfflineTransition } from '../../utils/contentStatus'

type CategoryTab = 'PRODUCT' | 'NEWS' | 'FACTORY' | 'FAQ'
type CategoryFormType = 'PRODUCT' | 'NEWS' | 'FACTORY'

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
const formType = ref<CategoryFormType>('PRODUCT')
const formTypeLabel = computed(() => formType.value === 'PRODUCT' ? '产品' : formType.value === 'NEWS' ? '新闻' : '工厂页')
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
const editing = ref<any>(null)
const saving = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const saveError = ref('')
const saveSuccess = ref('')
const pickerVisible = ref(false)
const imageUrlLoading = ref(false)
const imageUploading = ref(false)
const form = ref<any>({ nameEn: '', navGroupId: null, status: 'DRAFT', sort: 0, description: '', imageUrl: '', contentSections: '' })
const categoryParams = ref<any[]>([])
const draggedParamIndex = ref<number | null>(null)
const dragOverParamIndex = ref<number | null>(null)

const deleteTarget = ref<any>(null)
const deletingCategory = ref(false)
const offlineTarget = ref<any>(null)
const offlineLoading = ref(false)
const offlineFromEditor = ref(false)
const offlineMessage = computed(() => {
  const name = offlineTarget.value?.nameEn || ''
  return `确定下线类目「${name}」吗？下线后前台分类入口与落地页将不再展示；如该分类下仍有已发布产品，系统会阻止下线。网站约 2–10 分钟后更新。`
})
const deleteMessage = computed(() => {
  if (!deleteTarget.value) return ''
  if (type.value === 'FAQ') return `确定删除 FAQ 类别「${deleteTarget.value.name}」吗？类别下必须没有问答。`
  return `确定删除类目「${deleteTarget.value.nameEn}」吗？`
})

const faqModalOpen = ref(false)
const faqEditing = ref<any>(null)
const faqSaving = ref(false)
const faqError = ref('')
const faqForm = ref<any>({ name: '', slug: '', sort: 0, status: 'PUBLISHED' })
const faqOfflineVisible = ref(false)
const faqOfflineMessage = computed(() => {
  const name = faqEditing.value?.name || faqForm.value?.name || ''
  return `确定将 FAQ 类别「${name}」下线并保存吗？下线后前台 FAQ 将不再展示该类别；网站约 2–10 分钟后更新。`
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

function openFaqModal(cat?: any) {
  if (!canFaqManage.value) return
  pageError.value = ''
  pageNotice.value = ''
  faqError.value = ''
  faqEditing.value = cat || null
  faqForm.value = cat
    ? { name: cat.name, slug: cat.slug || '', sort: cat.sort ?? 0, status: cat.status || 'PUBLISHED' }
    : { name: '', slug: '', sort: 0, status: 'PUBLISHED' }
  faqModalOpen.value = true
}

function closeFaqModal() {
  if (faqSaving.value) return
  faqModalOpen.value = false
  faqError.value = ''
}

function saveFaq() {
  if (!canFaqManage.value || faqSaving.value) return
  faqError.value = ''
  if (!String(faqForm.value.name || '').trim()) {
    faqError.value = '请填写类别名称'
    return
  }
  if (isOfflineTransition(faqEditing.value, faqForm.value.status)) {
    faqOfflineVisible.value = true
    return
  }
  doSaveFaq()
}

function cancelFaqOffline() {
  if (!faqSaving.value) faqOfflineVisible.value = false
}

async function confirmFaqOffline() {
  faqOfflineVisible.value = false
  await doSaveFaq()
}

async function doSaveFaq() {
  if (faqSaving.value) return
  faqSaving.value = true
  faqError.value = ''
  try {
    const payload = { ...faqForm.value, name: String(faqForm.value.name || '').trim(), slug: String(faqForm.value.slug || '').trim() }
    if (faqEditing.value?.id) await api.faq.updateCategory(faqEditing.value.id, payload)
    else await api.faq.createCategory(payload)
    faqModalOpen.value = false
    await load()
    pageNotice.value = '已保存。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    const message = err?.message || '保存失败'
    if (faqModalOpen.value) faqError.value = '保存失败: ' + message
    else pageError.value = '保存失败: ' + message
  } finally {
    faqSaving.value = false
  }
}

function openTypeSelect() {
  openModal()
}

async function openModal(cat?: any) {
  pageError.value = ''
  pageNotice.value = ''
  let currentCat = cat
  if (currentCat?.id) {
    const fresh = await api.categories.adminList(type.value)
    currentCat = fresh.find((c: any) => c.id === currentCat.id) ?? currentCat
  }
  editing.value = currentCat ?? null
  formType.value = currentCat?.type === 'NEWS' || currentCat?.type === 'PRODUCT' || currentCat?.type === 'FACTORY'
    ? currentCat.type
    : (type.value === 'FAQ' ? 'PRODUCT' : type.value as CategoryFormType)
  form.value = currentCat
    ? {
        nameEn: currentCat.nameEn,
        navGroupId: currentCat.navGroupId ?? null,
        status: currentCat.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
        sort: currentCat.sort ?? 0,
        description: currentCat.description ?? '',
        imageUrl: currentCat.imageUrl ?? '',
        contentSections: currentCat.contentSections ?? '',
      }
    : { nameEn: '', navGroupId: null, status: 'DRAFT', sort: 0, description: '', imageUrl: '', contentSections: '' }
  categoryParams.value = currentCat && formType.value === 'PRODUCT' ? parseCategoryParams(currentCat.specs) : []
  endParamDrag()
  saveError.value = ''
  saveSuccess.value = ''
  modalOpen.value = true
}


function navGroupName(id: number): string {
  return navGroups.value.find((item: any) => item.id === id)?.name || ''
}

function closeModal() {
  modalOpen.value = false
  endParamDrag()
}

function parseCategoryParams(specs: any): any[] {
  if (!specs) return []
  if (Array.isArray(specs)) return [...specs]
  try {
    const parsed = JSON.parse(specs)
    return Array.isArray(parsed) ? [...parsed] : []
  } catch {
    return []
  }
}

function startParamDrag(index: number, event: DragEvent) {
  draggedParamIndex.value = index
  dragOverParamIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function setParamDragOver(index: number) {
  if (draggedParamIndex.value !== null && draggedParamIndex.value !== index) {
    dragOverParamIndex.value = index
  }
}

function dropParam(targetIndex: number) {
  const sourceIndex = draggedParamIndex.value
  if (sourceIndex === null || sourceIndex === targetIndex) {
    endParamDrag()
    return
  }
  const reordered = [...categoryParams.value]
  const [moved] = reordered.splice(sourceIndex, 1)
  reordered.splice(targetIndex, 0, moved)
  categoryParams.value = reordered
  endParamDrag()
}

function endParamDrag() {
  draggedParamIndex.value = null
  dragOverParamIndex.value = null
}

async function save(status: 'DRAFT' | 'PUBLISHED' = 'PUBLISHED') {
  if (formType.value === 'PRODUCT' && status === 'PUBLISHED' && !form.value.navGroupId) {
    saveError.value = '产品类目发布前必须选择归属导航'
    return
  }
  if (formType.value === 'FACTORY') {
    const name = String(form.value.nameEn || '').trim()
    if (!name) { saveError.value = '请填写工厂页类目名称'; return }
    if (name.length > 80) { saveError.value = '工厂页类目名称不能超过 80 个字符'; return }
    if (!Number.isInteger(Number(form.value.sort)) || Number(form.value.sort) < 0) { saveError.value = '排序必须是非负整数'; return }
    form.value.nameEn = name
  }
  saving.value = true
  saveError.value = ''
  saveSuccess.value = ''
  try {
    const targetType = formType.value
    const payload: any = { ...form.value, status, type: targetType }
    if (targetType === 'PRODUCT') {
      payload.specs = JSON.stringify(categoryParams.value)
    }
    if (editing.value?.id) await api.categories.update(editing.value.id, payload)
    else await api.categories.create(payload)
    if (type.value !== 'FAQ' && type.value !== targetType) type.value = targetType
    saveSuccess.value = status === 'PUBLISHED' ? '已保存，网站将在约 2-10 分钟内自动更新' : '草稿已保存'
    await load()

    setTimeout(closeModal, 900)
  } catch (err: any) {
    saveError.value = '保存失败: ' + err.message
  } finally {
    saving.value = false
  }
}

function requestOffline(cat: any, fromEditor = false) {
  if (!cat?.id) return
  offlineFromEditor.value = fromEditor
  offlineTarget.value = cat
}

function cancelOffline() {
  if (!offlineLoading.value) {
    offlineTarget.value = null
    offlineFromEditor.value = false
  }
}

async function confirmOffline() {
  if (!offlineTarget.value?.id) return
  offlineLoading.value = true
  pageError.value = ''
  pageNotice.value = ''
  saveError.value = ''
  try {
    await api.categories.update(offlineTarget.value.id, { status: 'DRAFT' })
    const fromEditor = offlineFromEditor.value
    offlineTarget.value = null
    offlineFromEditor.value = false
    await load()
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
    if (fromEditor) {
      saveSuccess.value = '已下线'
      setTimeout(closeModal, 600)
    }
  } catch (err: any) {
    const message = err?.message || '下线失败'
    offlineTarget.value = null
    offlineFromEditor.value = false
    if (modalOpen.value) saveError.value = '下线失败: ' + message
    else pageError.value = '下线失败: ' + message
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

async function onFileSelect(file: File) {
  if (!file) return
  imageUploading.value = true
  try {
    const res = await api.upload.image(file, 'category')
    form.value.imageUrl = res.url
  } catch (err: any) {
    pageError.value = ('上传失败: ' + err.message)
  } finally {
    imageUploading.value = false
  }
}

function onPickImage(url: string) {
  form.value.imageUrl = url
  pickerVisible.value = false
}

async function onUrlConfirm(url: string) {
  imageUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'category')
    form.value.imageUrl = res.url
  } catch (err: any) {
    pageError.value = ('添加失败: ' + err.message)
  } finally {
    imageUrlLoading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.cat-tabs { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; }
.cat-tab { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.cat-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.cat-thumb { width: 40px; height: 40px; object-fit: cover; border-radius: var(--r-xs); border: 1px solid var(--line); display: block; }
.cat-thumb.is-blank { background: var(--groove-bg); }

.type-seg { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; }
.type-seg-item { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.type-seg-item.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.image-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.image-row input[type=file] { font-size: 12px; color: var(--ink-muted); max-width: 220px; }

.a-modal-head h2 { margin: 0; font-size: 15px; }
.a-modal-body .field { margin-bottom: 12px; }
.a-modal-body .field > label { display: block; font-size: 12px; font-weight: 600; color: var(--ink-2); margin-bottom: 4px; }
.a-modal-body .field input:not([type=file]):not([type=checkbox]),
.a-modal-body .field textarea,
.a-modal-body .field select {
  width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--line-strong);
  border-radius: var(--r-sm); font-size: 13px; font-family: inherit; background: #fff; color: var(--ink);
}
.a-modal-body .field input:focus,
.a-modal-body .field textarea:focus,
.a-modal-body .field select:focus { outline: 2px solid var(--focus); outline-offset: 1px; border-color: var(--blue); }
.a-modal-body .field input[type=file] { font-size: 12px; color: var(--ink-muted); }
.param-order-list { overflow: hidden; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-solid); }
.param-order-row { display: grid; grid-template-columns: 24px 28px minmax(0, 1fr) auto minmax(140px, 1.1fr); align-items: center; gap: 8px; padding: 9px 10px; border-bottom: 1px solid var(--line); user-select: none; }
.param-order-row:last-child { border-bottom: none; }
.param-order-row:hover { background: var(--pill-bg); }
.param-order-row.dragging { opacity: .35; }
.param-order-row.drag-over { box-shadow: inset 0 2px 0 var(--blue); background: var(--blue-soft); }
.drag-handle { display: inline-flex; align-items: center; justify-content: center; color: var(--ink-muted); cursor: grab; }
.drag-icon { width: 16px; height: 16px; }
.param-order-index { color: var(--ink-muted); font-size: 12px; text-align: center; }
.param-order-name { overflow: hidden; color: var(--ink); font-size: 13px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.param-order-unit { color: var(--ink-muted); font-size: 12px; }
.param-order-group { width: 100%; box-sizing: border-box; padding: 5px 8px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); font-size: 12px; font-family: inherit; }
.param-order-empty { padding: 14px; border: 1px dashed var(--line-strong); border-radius: var(--r-sm); color: var(--ink-muted); font-size: 12.5px; text-align: center; }
.preview { width: 96px; height: 96px; object-fit: cover; border-radius: var(--r-sm); margin-top: 8px; border: 1px solid var(--line); display: block; }
.save-error { color: var(--red); font-size: 12.5px; margin-bottom: 12px; }
.save-success { color: var(--green); font-size: 12.5px; margin-bottom: 12px; }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.a-modal-foot .actions { margin-top: 0; }
.a-modal-body > .actions { margin-top: 16px; }
.btn-save, .btn-confirm-disable, .btn-add-param, .btn-param, .btn-add {
  background: var(--blue); color: #fff; border: 1px solid transparent; padding: 0 16px; height: 34px;
  border-radius: var(--r-sm); cursor: pointer; font-size: 12.5px; font-weight: 650; white-space: nowrap;
}
.btn-save:disabled, .btn-confirm-disable:disabled { opacity: .55; cursor: not-allowed; }
.btn-confirm-disable { background: var(--red); }
.btn-cancel, .btn-back, .btn-gallery {
  background: var(--surface-solid); color: var(--ink); border: 1px solid var(--line-strong);
  padding: 0 14px; height: 34px; border-radius: var(--r-sm); cursor: pointer; font-size: 12.5px;
}
.btn-gallery { height: 28px; margin-left: 8px; }
.a-modal-head { background: var(--surface-solid); }
.param-modal { height: 800px; padding: 0; display: flex; flex-direction: column; }
.param-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; background: var(--surface-solid); border-bottom: 1px solid var(--line); }
.param-modal-header h2 { margin: 0; font-size: 15px; }
.param-table { flex: 1; min-height: 0; overflow-y: auto; border: 0; }
.param-table table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.param-table th { position: sticky; top: 0; text-align: left; padding: 10px 10px; border-bottom: 1px solid var(--line-strong); font-size: 10.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-muted); background: var(--surface-solid); z-index: 1; }
.param-table td { padding: 10px; border-bottom: 1px solid var(--line); font-size: 12.5px; vertical-align: middle; }
.param-table th:nth-child(1), .param-table td:nth-child(1) { width: 52px; }
.param-table th:nth-child(3), .param-table td:nth-child(3) { width: 72px; }
.param-table th:nth-child(4), .param-table td:nth-child(4) { width: 82px; }
.param-table th:nth-child(5), .param-table td:nth-child(5) { width: 82px; }
.param-table th:nth-child(6), .param-table td:nth-child(6) { width: 122px; }
.param-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.param-actions { white-space: nowrap; }
.param-table tr:last-child td { border-bottom: none; }
.btn-assign, .btn-edit-sm, .btn-del-sm {
  padding: 4px 10px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); font-size: 12px;
  cursor: pointer; background: #fff; color: var(--ink); margin-right: 4px;
}
.btn-assign { color: var(--blue); border-color: #b9ccf1; }
.btn-assign:disabled { opacity: .4; cursor: not-allowed; color: var(--ink-muted); border-color: var(--line); }
.btn-del-sm { color: var(--red); border-color: #f0c8c6; }
.toggle { display: inline-block; cursor: pointer; vertical-align: middle; }
.toggle input { display: none; }
.slider { display: block; width: 36px; height: 20px; background: #d4d4d4; border-radius: 10px; position: relative; transition: .2s; }
.slider::before { content: ''; position: absolute; width: 16px; height: 16px; background: #fff; border-radius: 50%; top: 2px; left: 2px; transition: .2s; box-shadow: 0 1px 2px rgba(0,0,0,.2); }
.toggle input:checked + .slider { background: var(--blue); }
.toggle input:checked + .slider::before { transform: translateX(16px); }
.param-modal-footer { display: flex; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid var(--line); }
.assign-hint { color: var(--ink-muted); font-size: 12.5px; margin: 0 0 12px; }
.assign-list { max-height: 240px; overflow-y: auto; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px; }
.assign-row { display: flex; align-items: center; gap: 8px; padding: 6px 4px; font-size: 12.5px; cursor: pointer; }
.assign-row input[type='checkbox'] { width: 16px; height: 16px; cursor: pointer; accent-color: var(--blue); flex-shrink: 0; }
.warning-text { color: var(--red); font-size: 13px; margin: 0 0 10px; }
.warning-list { padding: 10px 10px 10px 28px; color: var(--ink-2); font-size: 12.5px; margin: 0 0 10px; background: var(--red-soft); border-radius: var(--r-sm); }
.warning-note { color: var(--ink-muted); font-size: 12px; line-height: 1.6; }
.type-select-modal { text-align: center; }
.type-hint { color: var(--ink-muted); font-size: 12.5px; margin-bottom: 16px; }
.type-options { display: flex; gap: 12px; justify-content: center; margin: 16px 0; }
.type-btn { flex: 1; padding: 16px 0; border: 1px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface-solid); cursor: pointer; font-size: 13px; font-weight: 650; color: var(--ink); transition: all .15s ease; }
.type-btn:hover { border-color: var(--blue); color: var(--blue); box-shadow: var(--e1); }
.type-select-modal .actions { justify-content: center; }
</style>
