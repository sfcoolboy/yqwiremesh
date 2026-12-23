<template>
  <div class="a-page">
    <PageHeader title="类目管理" desc="维护产品与新闻类目、导航分组和分类图片">
      <select v-model="statusFilter" class="a-select" style="width: 130px" @change="resetPage">
        <option value="ALL">全部状态</option>
        <option value="PUBLISHED">已发布</option>
        <option value="DRAFT">草稿</option>
      </select>
      <button v-if="canParams" type="button" class="a-btn a-btn-secondary" @click="openParamManager">产品参数设置</button>
      <button v-if="canCreateCategory" type="button" class="a-btn a-btn-primary" @click="openTypeSelect">添加类目</button>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>
      <div class="cat-tabs a-groove">
        <button type="button" :class="['cat-tab', { active: type === 'PRODUCT' }]" @click="switchType('PRODUCT')">产品类目</button>
        <button type="button" :class="['cat-tab', { active: type === 'NEWS' }]" @click="switchType('NEWS')">新闻类目</button>
      </div>
    <Panel title="类目列表" :meta="'共 ' + categories.length + ' 条'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>图片</th>
                <th>名称</th>
                <th>导航分组</th>
                <th>排序</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="cat in pagedCategories" :key="cat.id">
                <td>
                  <img v-if="cat.imageUrl" :src="cat.imageUrl" class="cat-thumb" alt="" />
                  <span v-else class="cat-thumb is-blank" />
                </td>
                <td>{{ cat.nameEn }}</td>
                <td>{{ cat.navGroupId ? navGroupName(cat.navGroupId) : '—' }}</td>
                <td class="tnum">{{ cat.sort }}</td>
                <td><StatusTag :tone="cat.status === 'DRAFT' ? 'neutral' : 'ok'">{{ cat.status === 'DRAFT' ? '草稿' : '已发布' }}</StatusTag></td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canViewCategory" type="button" class="a-btn a-btn-text" @click="openView(cat)">查看</button>
                    <button v-if="canEditCategory" type="button" class="a-btn a-btn-text" @click="openModal(cat)">编辑</button>
                    <button v-if="canEditCategory" type="button" class="a-btn a-btn-text" @click="toggleStatus(cat)">{{ cat.status === 'DRAFT' ? '发布' : '下线' }}</button>
                    <button v-if="canDeleteCategory" type="button" class="a-btn a-btn-text is-danger" @click="requestDelete(cat)">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!categories.length">
                <td colspan="6"><EmptyState title="暂无类目" desc="点右上角「添加类目」开始" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <Pagination :page="page" :pages="pages" :total="categories.length" @prev="prevPage" @next="nextPage" />
      </Panel>
    </div>

    <div v-if="modalOpen" class="a-modal-overlay">
      <div class="a-modal a-modal-lg">
        <div class="a-modal-head">
          <h2>{{ editing?.id ? '编辑类目' : '添加类目' }}（{{ type === 'PRODUCT' ? '产品' : '新闻' }}）</h2>
        </div>
        <div class="a-modal-body">
        <div class="field"><label>名称（英文）*</label><input v-model="form.nameEn" /></div>
        <div v-if="type === 'PRODUCT'" class="field">
          <label>归属导航 *</label>
          <select v-model.number="form.navGroupId">
            <option :value="null">请选择导航分组</option>
            <option v-for="group in navGroups" :key="group.id" :value="group.id">{{ group.name }}</option>
          </select>
        </div>
        <div class="field"><label>排序</label><input v-model.number="form.sort" type="number" /></div>
        <div class="field"><label>描述</label><textarea v-model="form.description" rows="3" /></div>
        <GeoContentEditor v-if="type === 'PRODUCT'" v-model="form.contentSections" />
        <div v-if="type === 'PRODUCT' && editing?.id" class="field">
          <label>参数展示顺序</label>
          <div v-if="categoryParams.length" class="param-order-list">
            <div
              v-for="(param, index) in categoryParams"
              :key="param.id"
              class="param-order-row"
              :class="{
                dragging: draggedParamIndex === index,
                'drag-over': dragOverParamIndex === index,
              }"
              draggable="true"
              @dragstart="startParamDrag(index, $event)"
              @dragover.prevent="setParamDragOver(index)"
              @drop.prevent="dropParam(index)"
              @dragend="endParamDrag"
            >
              <span class="drag-handle" title="拖动排序">
                <Rank class="drag-icon" />
              </span>
              <span class="param-order-index">{{ index + 1 }}</span>
              <span class="param-order-name">{{ param.name }}</span>
              <span class="param-order-unit">{{ param.unit || '无单位' }}</span>
              <input v-model="param.group" class="param-order-group" maxlength="80" placeholder="规格分组（可选），如 Structure & Dimensions" />
            </div>
          </div>
          <div v-else class="param-order-empty">暂无已分配参数</div>
        </div>
        <div class="field">
          <label>分类图片</label>
          <input type="file" accept="image/*" @change="onFileSelect($event, 'imageUrl')" />
          <button class="btn-gallery" @click="pickerVisible = true">从图片库选择</button>
          <ImageUrlInput :loading="imageUrlLoading" @confirm="onUrlConfirm" />
          <img v-if="form.imageUrl" :src="form.imageUrl" class="preview" />
        </div>
        <div v-if="saveError" class="save-error">{{ saveError }}</div>
        <div v-if="saveSuccess" class="save-success">已保存</div>
        </div>
        <div class="a-modal-foot">
          <div class="actions">
            <button v-if="editing?.status !== 'PUBLISHED'" @click="save('DRAFT')" class="btn-cancel" :disabled="saving">保存草稿</button>
            <button @click="save('PUBLISHED')" class="btn-save" :disabled="saving">{{ saving ? '保存中...' : (editing?.status === 'PUBLISHED' ? '保存并发布' : '发布') }}</button>
            <button v-if="editing?.status === 'PUBLISHED'" @click="unpublish" class="btn-del" :disabled="saving">下线</button>
            <button @click="closeModal" class="btn-cancel">取消</button>
          </div>
        </div>
      </div>
    </div>
    <ImagePicker
      :visible="pickerVisible"
      @select="onPickImage"
      @cancel="pickerVisible = false"
    />

    <div v-if="typeSelectOpen" class="a-modal-overlay" @click.self="typeSelectOpen = false">
      <div class="a-modal">
        <h2>选择类目类型</h2>
        <p class="type-hint">请先选择要添加的类目类型：</p>
        <div class="type-options">
          <button class="type-btn product" @click="selectType('PRODUCT')">产品类目</button>
          <button class="type-btn news" @click="selectType('NEWS')">新闻类目</button>
        </div>
        <div class="actions">
          <button @click="typeSelectOpen = false" class="btn-cancel">取消</button>
        </div>
      </div>
    </div>

    <div v-if="paramManagerOpen" class="a-modal-overlay" @click.self="closeParamManager">
      <div class="a-modal a-modal-xl param-modal">
        <div class="param-modal-header">
          <h2>产品参数设置</h2>
          <button @click="openParamEditor()" class="btn-add-param">+ 添加参数</button>
        </div>

        <div class="param-table">
          <table>
            <thead>
              <tr>
                <th>序号</th>
                <th>参数名称</th>
                <th>单位</th>
                <th>启用/停用</th>
                <th>分配类目</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(p, idx) in paramsList" :key="p.id">
                <td>{{ idx + 1 }}</td>
                <td class="param-name">{{ p.name }}</td>
                <td>{{ p.unit || '—' }}</td>
                <td>
                  <label class="toggle" :title="p.enabled ? '点击停用' : '点击启用'">
                    <input type="checkbox" :checked="p.enabled" @change="onEnableChange(p, $event)" />
                    <span class="slider"></span>
                  </label>
                </td>
                <td>
                  <button @click="openAssignModal(p)" class="btn-assign" :disabled="!p.enabled">分配</button>
                </td>
                <td class="param-actions">
                  <button @click="openParamEditor(p)" class="btn-edit-sm">编辑</button>
                  <button @click="requestDeleteParam(p.id)" class="btn-del-sm">删除</button>
                </td>
              </tr>
              <tr v-if="paramsList.length === 0">
                <td colspan="6" class="empty">暂无参数，点击右上角「+ 添加参数」</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="param-modal-footer">
          <button @click="closeParamManager" class="btn-back">返回</button>
        </div>
      </div>
    </div>

    <div v-if="assignModalOpen" class="a-modal-overlay" @click.self="assignModalOpen = false">
      <div class="a-modal">
        <h2>分配参数到类目</h2>
        <p class="assign-hint">选择要应用参数「{{ assigningParam?.name }}」的产品类目：</p>
        <div class="assign-list">
          <label class="assign-row">
            <input type="checkbox" :checked="allAssigned" @change="toggleAll" />
            <span>全选</span>
          </label>
          <label v-for="cat in productCats" :key="cat.id" class="assign-row">
            <input type="checkbox" :value="cat.id" v-model="selectedCats" />
            <span>{{ cat.nameEn }}</span>
          </label>
        </div>
        <div class="actions" style="margin-top:16px;">
          <button @click="saveAssign" class="btn-save" :disabled="savingAssign">{{ savingAssign ? '保存中...' : '保存' }}</button>
          <button @click="assignModalOpen = false" class="btn-cancel">取消</button>
        </div>
      </div>
    </div>

    <div v-if="paramEditorOpen" class="a-modal-overlay" @click.self="paramEditorOpen = false">
      <div class="a-modal">
        <h2>{{ editingParam?.id ? '编辑参数' : '添加参数' }}</h2>
        <div class="field"><label>参数名称 *</label><input v-model="paramForm.name" placeholder="如：Mesh Size" /></div>
        <div class="field"><label>单位</label><input v-model="paramForm.unit" placeholder="如：mm" /></div>
        <div class="field">
          <label>状态</label>
          <label class="toggle">
            <input type="checkbox" v-model="paramForm.enabled" />
            <span class="slider"></span>
          </label>
        </div>
        <div v-if="paramError" class="save-error">{{ paramError }}</div>
        <div v-if="paramSuccess" class="save-success">{{ paramSuccess }}</div>
        <div class="actions">
          <button @click="saveParam" class="btn-save">{{ savingParam ? '保存中...' : '保存' }}</button>
          <button @click="paramEditorOpen = false" class="btn-cancel">取消</button>
        </div>
      </div>
    </div>

    <div v-if="disableConfirmOpen" class="a-modal-overlay" @click.self="cancelDisable">
      <div class="a-modal warning-modal">
        <h2>确认停用参数</h2>
        <p class="warning-text">停用参数「{{ disableTarget?.name }}」后，以下类目将不再能设置该参数：</p>
        <ul class="warning-list">
          <li v-for="cat in disableTarget?.assignedCats || []" :key="cat.id">{{ cat.nameEn }}</li>
        </ul>
        <p class="warning-note">停用后，已分配给该类目的参数也会被取消分配。</p>
        <div class="actions">
          <button @click="confirmDisable" class="btn-confirm-disable">确认停用</button>
          <button @click="cancelDisable" class="btn-cancel">取消</button>
        </div>
      </div>
    </div>
    <DetailDialog
      :visible="!!viewTarget"
      title="类目详情"
      :fields="viewFields"
      @close="viewTarget = null"
    />
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除类目"
      :message="`确定删除类目「${deleteTarget?.nameEn}」吗？`"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
    <ConfirmDialog
      :visible="!!paramDeleteTarget"
      title="删除参数"
      message="确定删除该参数吗？"
      @confirm="confirmDeleteParam"
      @cancel="cancelDeleteParam"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../../api'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageUrlInput from '../../components/ImageUrlInput.vue'
import GeoContentEditor from '../../components/GeoContentEditor.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'

const canViewCategory = computed(() => hasPermission('category.view'))
const canCreateCategory = computed(() => hasPermission('category.create'))
const canEditCategory = computed(() => hasPermission('category.edit'))
const canDeleteCategory = computed(() => hasPermission('category.delete'))
const canParams = computed(() => hasPermission('params.manage'))

const categories = ref<any[]>([])
const navGroups = ref<any[]>([])
const statusFilter = ref('ALL')
const filteredCategories = computed(() =>
  statusFilter.value === 'ALL'
    ? categories.value
    : categories.value.filter((c: any) => (c.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') === statusFilter.value),
)
const { page, pages, paged: pagedCategories, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(filteredCategories, 20)
const type = ref<'PRODUCT' | 'NEWS'>('PRODUCT')
const viewTarget = ref<any>(null)
const viewFields = computed(() => {
  const c = viewTarget.value
  if (!c) return []
  return [
    { label: '名称', value: c.nameEn },
    { label: '类型', value: c.type === 'NEWS' ? '新闻类目' : '产品类目' },
    { label: '排序', value: String(c.sort ?? '') },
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
const modalOpen = ref(false)
const typeSelectOpen = ref(false)
const editing = ref<any>(null)
const saving = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const saveError = ref('')
const saveSuccess = ref('')
const pickerVisible = ref(false)
const imageUrlLoading = ref(false)
const form = ref<any>({ nameEn: '', navGroupId: null, status: 'DRAFT', sort: 0, description: '', imageUrl: '', contentSections: '' })
const categoryParams = ref<any[]>([])
const draggedParamIndex = ref<number | null>(null)
const dragOverParamIndex = ref<number | null>(null)

const paramManagerOpen = ref(false)
const paramsList = ref<any[]>([])
const paramEditorOpen = ref(false)
const editingParam = ref<any>(null)
const paramForm = ref({ name: '', unit: '', enabled: true })
const paramError = ref('')
const paramSuccess = ref('')
const savingParam = ref(false)

const assignModalOpen = ref(false)
const assigningParam = ref<any>(null)
const productCats = ref<any[]>([])
const selectedCats = ref<number[]>([])
const savingAssign = ref(false)

const disableConfirmOpen = ref(false)
const disableTarget = ref<any>(null)
const deleteTarget = ref<any>(null)
const paramDeleteTarget = ref<number | null>(null)

const allAssigned = computed(
  () => productCats.value.length > 0 && selectedCats.value.length === productCats.value.length,
)

async function load() {
  pageError.value = ''
  pageNotice.value = ''
  categories.value = await api.categories.adminList(type.value)
  if (type.value === 'PRODUCT') {
    try { navGroups.value = await api.navigation.groups.publicList() } catch { navGroups.value = [] }
  }
  resetPage()
}

function switchType(nextType: 'PRODUCT' | 'NEWS') {
  type.value = nextType
  load()
}

function openTypeSelect() {
  typeSelectOpen.value = true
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
  categoryParams.value = currentCat && type.value === 'PRODUCT' ? parseCategoryParams(currentCat.specs) : []
  endParamDrag()
  saveError.value = ''
  saveSuccess.value = ''
  modalOpen.value = true
}

function selectType(nextType: 'PRODUCT' | 'NEWS') {
  type.value = nextType
  load()
  typeSelectOpen.value = false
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
  if (type.value === 'PRODUCT' && status === 'PUBLISHED' && !form.value.navGroupId) {
    saveError.value = '产品类目发布前必须选择归属导航'
    return
  }
  saving.value = true
  saveError.value = ''
  saveSuccess.value = ''
  try {
    const payload: any = { ...form.value, status, type: type.value }
    if (type.value === 'PRODUCT') {
      payload.specs = JSON.stringify(categoryParams.value)
    }
    if (editing.value?.id) await api.categories.update(editing.value.id, payload)
    else await api.categories.create(payload)
    saveSuccess.value = status === 'PUBLISHED' ? '已保存，网站将在约 2-10 分钟内自动更新' : '草稿已保存'
    await load()

    setTimeout(closeModal, 900)
  } catch (err: any) {
    saveError.value = '保存失败: ' + err.message
  } finally {
    saving.value = false
  }
}

async function unpublish() {
  if (!editing.value?.id) return
  saving.value = true
  try {
    await api.categories.update(editing.value.id, { status: 'DRAFT' })
    saveSuccess.value = '已下线'
    await load()
    setTimeout(closeModal, 600)
  } catch (err: any) {
    saveError.value = '下线失败: ' + err.message
  } finally {
    saving.value = false
  }
}

async function toggleStatus(cat: any) {
  const next = cat.status === 'DRAFT' ? 'PUBLISHED' : 'DRAFT'
  try {
    await api.categories.update(cat.id, { status: next })
    await load()
    if (next === 'PUBLISHED') pageNotice.value = '已发布。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = ('操作失败: ' + err.message)
  }
}

function requestDelete(cat: any) {
  deleteTarget.value = cat
}

async function confirmDelete() {
  const cat = deleteTarget.value
  if (!cat) return
  try {
    await api.categories.delete(cat.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    pageError.value = ('删除失败: ' + err.message)
  }
}

function cancelDelete() {
  deleteTarget.value = null
}

async function onFileSelect(event: Event, field: 'imageUrl') {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const res = await api.upload.image(file, 'category')
    form.value[field] = res.url
  } catch (err: any) {
    pageError.value = ('上传失败: ' + err.message)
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

async function openParamManager() {
  paramManagerOpen.value = true
  paramError.value = ''
  await loadParams()
}

function closeParamManager() {
  paramManagerOpen.value = false
}

async function loadParams() {
  try {
    paramsList.value = await api.categories.params.listAll()
  } catch (err: any) {
    paramError.value = '参数加载失败: ' + err.message
  }
}

function openParamEditor(param?: any) {
  editingParam.value = param ?? null
  paramForm.value = param
    ? { name: param.name, unit: param.unit ?? '', enabled: param.enabled ?? true }
    : { name: '', unit: '', enabled: true }
  paramError.value = ''
  paramSuccess.value = ''
  paramEditorOpen.value = true
}

async function saveParam() {
  const name = paramForm.value.name.trim()
  const unit = paramForm.value.unit.trim()
  if (!name) {
    paramError.value = '参数名称不能为空'
    return
  }

  savingParam.value = true
  paramError.value = ''
  paramSuccess.value = ''
  try {
    const payload = { name, unit, enabled: paramForm.value.enabled }
    if (editingParam.value?.id) {
      const updated = await api.categories.params.update(editingParam.value.id, payload)
      const index = paramsList.value.findIndex((item: any) => item.id === editingParam.value.id)
      if (index >= 0) paramsList.value[index] = updated
      paramSuccess.value = '已更新'
    } else {
      const created = await api.categories.params.create(payload)
      paramsList.value.push(created)
      paramSuccess.value = '已添加'
    }
    setTimeout(() => {
      paramEditorOpen.value = false
    }, 600)
  } catch (err: any) {
    paramError.value = '保存失败: ' + err.message
  } finally {
    savingParam.value = false
  }
}

function requestDeleteParam(id: number) {
  paramDeleteTarget.value = id
}

async function confirmDeleteParam() {
  const id = paramDeleteTarget.value
  if (id == null) return
  try {
    await api.categories.params.delete(id)
    paramsList.value = paramsList.value.filter((item: any) => item.id !== id)
    paramDeleteTarget.value = null
  } catch (err: any) {
    pageError.value = ('删除失败: ' + err.message)
  }
}

function cancelDeleteParam() {
  paramDeleteTarget.value = null
}

async function onEnableChange(param: any, event: Event) {
  const target = event.target as HTMLInputElement

  if (target.checked) {
    try {
      const updated = await api.categories.params.toggle(param.id)
      Object.assign(param, updated)
    } catch (err: any) {
      target.checked = false
      pageError.value = ('操作失败: ' + err.message)
    }
    return
  }

  try {
    const assignedCats = await api.categories.params.getAssignedCategories(param.id)
    if (assignedCats.length > 0) {
      disableTarget.value = { ...param, assignedCats }
      disableConfirmOpen.value = true
      target.checked = true
      return
    }

    const updated = await api.categories.params.toggle(param.id)
    Object.assign(param, updated)
  } catch (err: any) {
    target.checked = true
    pageError.value = ('操作失败: ' + err.message)
  }
}

async function confirmDisable() {
  if (!disableTarget.value) return
  try {
    const updated = await api.categories.params.toggle(disableTarget.value.id)
    const param = paramsList.value.find((item: any) => item.id === disableTarget.value.id)
    if (param) Object.assign(param, updated)
    cancelDisable()
  } catch (err: any) {
    pageError.value = ('操作失败: ' + err.message)
  }
}

function cancelDisable() {
  disableConfirmOpen.value = false
  disableTarget.value = null
}

async function openAssignModal(param: any) {
  assigningParam.value = param
  selectedCats.value = []
  assignModalOpen.value = true
  await loadProductCats(param)
}

async function loadProductCats(param: any) {
  try {
    productCats.value = await api.categories.listByType('PRODUCT')
    if (param.assignedCategoryIds) {
      const ids = JSON.parse(param.assignedCategoryIds)
      selectedCats.value = Array.isArray(ids) ? ids : []
    }
  } catch (err: any) {
    pageError.value = ('类目加载失败: ' + err.message)
  }
}

function toggleAll(event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  selectedCats.value = checked ? productCats.value.map((cat: any) => cat.id) : []
}

async function saveAssign() {
  if (!assigningParam.value) return
  savingAssign.value = true
  try {
    const payload = {
      ...assigningParam.value,
      assignedCategoryIds: JSON.stringify(selectedCats.value),
    }
    const updated = await api.categories.params.update(assigningParam.value.id, payload)
    const param = paramsList.value.find((item: any) => item.id === assigningParam.value.id)
    if (param) Object.assign(param, updated)
    assignModalOpen.value = false
  } catch (err: any) {
    pageError.value = ('保存失败: ' + err.message)
  } finally {
    savingAssign.value = false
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
