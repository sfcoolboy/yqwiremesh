<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>类目管理</h1><select v-model="statusFilter" @change="resetPage" class="status-filter"><option value="ALL">全部状态</option><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
        <button v-if="canParams" @click="openParamManager" class="btn-param">产品参数设置</button>
        <button v-if="canCreateCategory" @click="openTypeSelect" class="btn-add">+ 添加类目</button>
      </div>

      <div class="tabs">
        <button :class="{ active: type === 'PRODUCT' }" @click="switchType('PRODUCT')">产品类目</button>
        <button :class="{ active: type === 'NEWS' }" @click="switchType('NEWS')">新闻类目</button>
      </div>
    </div>

    <div class="page-body">
    <div class="list">
      <div v-for="cat in pagedCategories" :key="cat.id" class="row">
        <img v-if="cat.imageUrl" :src="cat.imageUrl" class="thumb" />
        <span v-else class="thumb empty" />
        <span class="name">{{ cat.nameEn }}</span>
        <span :class="['status-badge', cat.status === 'DRAFT' ? 'draft' : 'published']">{{ cat.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
        <span v-if="cat.navGroupId" class="meta nav-group-tag">{{ navGroupName(cat.navGroupId) }}</span>`r`n        <span class="meta">排序: {{ cat.sort }}</span>
        <button v-if="canViewCategory" @click="openView(cat)" class="btn-edit">查看</button>
        <button v-if="canEditCategory" @click="openModal(cat)" class="btn-edit">编辑</button>
        <button v-if="canEditCategory" @click="toggleStatus(cat)" class="btn-edit">{{ cat.status === 'DRAFT' ? '发布' : '下线' }}</button>
        <button v-if="canDeleteCategory" @click="requestDelete(cat)" class="btn-del">删除</button>
      </div>
      <div v-if="!categories.length" class="empty">暂无类目</div>
    </div>
    <PaginationBar :page="page" :pages="pages" :total="categories.length" @prev="prevPage" @next="nextPage" />
    </div>

    <div v-if="modalOpen" class="modal-overlay">
      <div class="modal form-modal">
        <div class="modal-header">
          <h2>{{ editing?.id ? '编辑类目' : '添加类目' }}（{{ type === 'PRODUCT' ? '产品' : '新闻' }}）</h2>
        </div>
        <div class="modal-body">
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
        <div class="modal-footer">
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

    <div v-if="typeSelectOpen" class="modal-overlay" @click.self="typeSelectOpen = false">
      <div class="modal type-select-modal">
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

    <div v-if="paramManagerOpen" class="modal-overlay" @click.self="closeParamManager">
      <div class="modal param-modal">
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

    <div v-if="assignModalOpen" class="modal-overlay" @click.self="assignModalOpen = false">
      <div class="modal" style="width:520px;">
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

    <div v-if="paramEditorOpen" class="modal-overlay" @click.self="paramEditorOpen = false">
      <div class="modal" style="width:420px;">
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

    <div v-if="disableConfirmOpen" class="modal-overlay" @click.self="cancelDisable">
      <div class="modal warning-modal">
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
import PaginationBar from '../../components/PaginationBar.vue'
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
    if (next === 'PUBLISHED') alert('已发布。网站将在约 2-10 分钟内自动更新。')
  } catch (err: any) {
    alert('操作失败: ' + err.message)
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
    alert('删除失败: ' + err.message)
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
    alert('上传失败: ' + err.message)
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
    alert('添加失败: ' + err.message)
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
    alert('删除失败: ' + err.message)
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
      alert('操作失败: ' + err.message)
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
    alert('操作失败: ' + err.message)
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
    alert('操作失败: ' + err.message)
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
    alert('类目加载失败: ' + err.message)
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
    alert('保存失败: ' + err.message)
  } finally {
    savingAssign.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.page-header .header { margin-bottom: 0; }
.page-header .tabs { margin-bottom: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
h1 { font-size: 22px; }
.btn-add {
  background: var(--yq-red);
  color: #fff;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}
.btn-gallery {
  margin-left: 8px;
  padding: 5px 12px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  background: #fff;
  color: var(--yq-gray-600);
}
.btn-param {
  background: #1677ff;
  color: #fff;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  margin-right: 8px;
}
.tabs { display: flex; gap: 8px; margin-bottom: 16px; }
.tabs button {
  padding: 7px 18px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  background: #fff;
  font-size: 13px;
  cursor: pointer;
}
.tabs button.active {
  background: var(--yq-red);
  color: #fff;
  border-color: var(--yq-red);
}
.list {
  background: #fff;
  border: 1px solid var(--yq-gray-200);
  border-radius: 6px;
  padding: 8px;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 4px;
  font-size: 14px;
}
.row:hover { background: var(--yq-gray-50); }
.thumb {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  object-fit: cover;
  flex-shrink: 0;
}
.thumb.empty { background: var(--yq-gray-200); }
.name { flex: 1; font-weight: 600; }
.meta { font-size: 12px; color: #999; }
.btn-edit,
.btn-del {
  padding: 4px 10px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: #fff;
  margin-right: 4px;
}
.btn-del { color: red; border-color: #fcc; }
.empty { text-align: center; color: #999; padding: 24px; }
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal {
  background: #fff;
  padding: 24px;
  border-radius: 4px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  width: 480px;
  max-width: calc(100vw - 32px);
}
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
.form-modal .modal-footer .actions { margin-top: 0; }
.field { margin-bottom: 12px; }
.field label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 4px;
}
.field input,
.field textarea {
  width: 100%;
  padding: 8px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 14px;
}
.param-order-list {
  overflow: hidden;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  background: #fff;
}
.param-order-row {
  display: grid;
  grid-template-columns: 24px 28px minmax(0, 1fr) auto minmax(140px, 1.1fr);
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-bottom: 1px solid var(--yq-gray-100);
  user-select: none;
}
.param-order-row:last-child { border-bottom: none; }
.param-order-row:hover { background: var(--yq-gray-50); }
.param-order-row.dragging { opacity: 0.35; }
.param-order-row.drag-over {
  box-shadow: inset 0 2px 0 var(--yq-red);
  background: #fff7f6;
}
.drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #9aa0a6;
  cursor: grab;
}
.drag-icon { width: 16px; height: 16px; }
.param-order-index {
  color: #9aa0a6;
  font-size: 12px;
  text-align: center;
}
.param-order-name {
  overflow: hidden;
  color: var(--yq-gray-800);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.param-order-unit { color: #888; font-size: 12px; }
.param-order-group {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 12px;
  font-family: inherit;
  cursor: text;
  user-select: text;
}
.param-order-empty {
  padding: 14px;
  border: 1px dashed var(--yq-gray-200);
  border-radius: 4px;
  color: #999;
  font-size: 13px;
  text-align: center;
}
.preview {
  width: 100px;
  height: 100px;
  object-fit: cover;
  border-radius: 4px;
  margin-top: 8px;
  border: 1px solid #ddd;
}
.save-error { color: red; font-size: 13px; margin-bottom: 12px; }
.save-success { color: #155724; font-size: 13px; margin-bottom: 12px; }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.btn-save,
.btn-confirm-disable {
  background: var(--yq-red);
  color: #fff;
  border: none;
  padding: 8px 20px;
  border-radius: 4px;
  cursor: pointer;
}
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }
.status-filter { margin-left: 12px; padding: 6px 10px; border: 1px solid #d9e1ea; border-radius: 4px; font-size: 13px; }
.status-badge { display: inline-block; margin-right: 8px; padding: 2px 8px; border-radius: 10px; font-size: 12px; }
.status-badge.published { background: #e8f5e9; color: #2e7d32; }
.status-badge.draft { background: #fff3e0; color: #b26a00; }
.btn-cancel {
  background: var(--yq-gray-200);
  border: none;
  padding: 8px 20px;
  border-radius: 4px;
  cursor: pointer;
}

.param-modal {
  width: 640px;
  height: 800px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  padding: 0;
}
.param-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0;
  padding: 14px 20px;
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
}
.param-modal-header h2 { margin: 0; font-size: 18px; }
.btn-add-param {
  background: var(--yq-red);
  color: #fff;
  border: none;
  padding: 7px 14px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.param-table {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  margin-bottom: 0;
}
.param-table table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.param-table th {
  position: sticky;
  top: 0;
  text-align: left;
  padding: 10px 8px;
  border-bottom: 2px solid var(--yq-gray-200);
  font-size: 12px;
  color: #888;
  background: #fafafa;
}
.param-table td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--yq-gray-100);
  font-size: 13px;
  vertical-align: middle;
}
.param-table th:nth-child(1),
.param-table td:nth-child(1) { width: 52px; }
.param-table th:nth-child(3),
.param-table td:nth-child(3) { width: 72px; }
.param-table th:nth-child(4),
.param-table td:nth-child(4) { width: 82px; }
.param-table th:nth-child(5),
.param-table td:nth-child(5) { width: 82px; }
.param-table th:nth-child(6),
.param-table td:nth-child(6) { width: 122px; }
.param-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.param-actions { white-space: nowrap; }
.param-table tr:last-child td { border-bottom: none; }
.btn-assign {
  padding: 4px 10px;
  border: 1px solid #1677ff;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: #fff;
  color: #1677ff;
}
.btn-assign:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  color: #ccc;
  border-color: #ccc;
}
.btn-edit-sm {
  padding: 4px 8px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: #fff;
  margin-right: 4px;
}
.btn-del-sm {
  padding: 4px 8px;
  border: 1px solid #fcc;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  color: red;
  background: #fff;
}
.toggle { display: inline-block; cursor: pointer; }
.toggle input { display: none; }
.slider {
  display: block;
  width: 36px;
  height: 20px;
  background: #ccc;
  border-radius: 10px;
  position: relative;
  transition: 0.3s;
}
.slider::before {
  content: '';
  position: absolute;
  width: 16px;
  height: 16px;
  background: #fff;
  border-radius: 50%;
  top: 2px;
  left: 2px;
  transition: 0.3s;
}
.toggle input:checked + .slider { background: #52c41a; }
.toggle input:checked + .slider::before { transform: translateX(16px); }
.param-modal-footer { display: flex; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid #eef3ee; }
.btn-back {
  background: var(--yq-gray-200);
  border: none;
  padding: 8px 20px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.assign-hint { color: #555; font-size: 13px; margin-bottom: 12px; }
.assign-list {
  max-height: 240px;
  overflow-y: auto;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  padding: 8px;
}
.assign-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  font-size: 13px;
  cursor: pointer;
}
.assign-row input[type='checkbox'] {
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: var(--yq-red);
  flex-shrink: 0;
}

.warning-modal { width: 440px; }
.warning-text { color: #d4380d; font-size: 14px; margin-bottom: 10px; }
.warning-list {
  padding: 10px 10px 10px 30px;
  color: #555;
  font-size: 13px;
  margin-bottom: 10px;
  background: #fff7f5;
  border-radius: 4px;
}
.warning-note { color: #888; font-size: 12px; line-height: 1.6; }
.type-select-modal { width: 400px; text-align: center; }
.type-hint { color: #666; font-size: 13px; margin-bottom: 20px; }
.type-options { display: flex; gap: 12px; justify-content: center; margin: 20px 0; }
.type-btn {
  flex: 1;
  padding: 16px 0;
  border: 2px solid var(--yq-gray-200);
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  color: var(--yq-text);
  transition: all 0.15s;
}
.type-btn:hover { border-color: var(--yq-red); color: var(--yq-red); }
.type-btn.product:hover { border-color: #2563eb; color: #2563eb; }
.type-btn.news:hover { border-color: #16a34a; color: #16a34a; }


.type-select-modal { width: 400px; text-align: center; }
.type-hint { color: #666; font-size: 13px; margin-bottom: 20px; }
.type-options { display: flex; gap: 12px; justify-content: center; margin: 20px 0; }
.type-btn {
  flex: 1;
  padding: 16px 0;
  border: 2px solid var(--yq-gray-200);
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  color: var(--yq-text);
  transition: all 0.15s;
}
.type-btn:hover { border-color: var(--yq-red); color: var(--yq-red); }
.type-btn.product:hover { border-color: #2563eb; color: #2563eb; }
.type-btn.news:hover { border-color: #16a34a; color: #16a34a; }
</style>
