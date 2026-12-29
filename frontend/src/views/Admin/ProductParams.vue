<template>
  <div class="a-page has-action-bar">
    <PageHeader title="产品参数设置" desc="维护产品规格参数，并分配到对应产品类目">
      <button type="button" class="a-btn a-btn-secondary" @click="goBack">返回类目列表</button>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <form class="a-search-form a-surface" @submit.prevent="applySearch">
        <label class="a-field is-wide">
          <span class="a-field-label">搜索</span>
          <input v-model="draftKeyword" class="a-input" placeholder="参数名称 / 单位" />
        </label>
        <label class="a-field">
          <span class="a-field-label">状态</span>
          <select v-model="statusFilter" class="a-select">
            <option value="ALL">全部状态</option>
            <option value="ENABLED">已启用</option>
            <option value="DISABLED">已停用</option>
          </select>
        </label>
        <div class="a-search-actions">
          <button type="button" class="a-btn a-btn-secondary" @click="resetSearch">重置</button>
          <button type="submit" class="a-btn a-btn-primary">查询</button>
        </div>
      </form>

      <Panel flush title="参数列表" :meta="`共 ${params.length} 条`">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>参数名称</th>
                <th>单位</th>
                <th>已分配类目</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in pagedParams" :key="p.id">
                <td>{{ p.name }}</td>
                <td>{{ p.unit || '—' }}</td>
                <td>
                  <span class="assign-count">{{ assignedCount(p) }} 个</span>
                  <button type="button" class="a-btn a-btn-text" :disabled="!p.enabled" @click="openAssign(p)">分配</button>
                </td>
                <td>
                  <label class="param-switch" :title="p.enabled ? '点击停用' : '点击启用'">
                    <input
                      type="checkbox"
                      :checked="p.enabled"
                      :aria-label="`${p.name} ${p.enabled ? '已启用' : '已停用'}`"
                      @change="onEnableChange(p, $event)"
                    />
                    <span class="param-switch-track" aria-hidden="true"><span class="param-switch-thumb" /></span>
                    <span class="param-switch-text">{{ p.enabled ? '启用' : '停用' }}</span>
                  </label>
                </td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button type="button" class="a-btn a-btn-text" @click="openEditor(p)">编辑</button>
                    <button type="button" class="a-btn a-btn-text is-danger" @click="deleteTarget = p">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!loading && !filteredParams.length">
                <td colspan="5">
                  <EmptyState :title="params.length ? '没有匹配的参数' : '暂无参数'" :desc="params.length ? '调整关键词或状态筛选' : '点右下角「新增参数」开始'" />
                </td>
              </tr>
              <tr v-if="loading">
                <td colspan="5"><EmptyState title="加载中…" desc="正在读取参数" /></td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination :page="page" :pages="pages" :total="filteredParams.length" @prev="page = Math.max(1, page - 1)" @next="page = Math.min(pages, page + 1)" />
      </Panel>
    </div>
    <div v-if="editorOpen" class="a-modal-overlay" @click.self="closeEditor">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="param-editor-title">
        <div class="a-modal-head">
          <h2 id="param-editor-title" class="a-modal-title">{{ editing?.id ? '编辑参数' : '新增参数' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field is-wide">
              <span class="a-field-label">参数名称 <span class="req">*</span></span>
              <input v-model="form.name" class="a-input" maxlength="80" placeholder="如：Mesh Size" />
            </label>
            <label class="a-field">
              <span class="a-field-label">单位</span>
              <input v-model="form.unit" class="a-input" maxlength="40" placeholder="如：mm" />
            </label>
            <div class="a-field">
              <span class="a-field-label">状态</span>
              <label class="param-switch">
                <input v-model="form.enabled" type="checkbox" aria-label="参数是否启用" />
                <span class="param-switch-track" aria-hidden="true"><span class="param-switch-thumb" /></span>
                <span class="param-switch-text">{{ form.enabled ? '启用' : '停用' }}</span>
              </label>
            </div>
          </div>
          <p v-if="editorError" class="a-field-error" role="alert">{{ editorError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="closeEditor">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="saveParam">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="assignOpen" class="a-modal-overlay" @click.self="assignOpen = false">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="param-assign-title">
        <div class="a-modal-head">
          <h2 id="param-assign-title" class="a-modal-title">分配参数到类目</h2>
        </div>
        <div class="a-modal-body">
          <p class="assign-hint">选择要应用参数「{{ assigning?.name }}」的产品类目：</p>
          <div class="assign-list">
            <label class="assign-row is-all">
              <input type="checkbox" :checked="allAssigned" @change="toggleAll" />
              <span>全选</span>
            </label>
            <label v-for="cat in productCats" :key="cat.id" class="assign-row">
              <input v-model="selectedCats" type="checkbox" :value="cat.id" />
              <span>{{ cat.nameEn }}</span>
            </label>
            <p v-if="!productCats.length" class="assign-empty">暂无产品类目</p>
          </div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="savingAssign" @click="assignOpen = false">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="savingAssign" @click="saveAssign">{{ savingAssign ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="disableTarget" class="a-modal-overlay" @click.self="cancelDisable">
      <div class="a-modal" role="alertdialog" aria-modal="true" aria-labelledby="param-disable-title">
        <div class="a-modal-head">
          <h2 id="param-disable-title" class="a-modal-title">确认停用参数</h2>
        </div>
        <div class="a-modal-body">
          <p class="warning-text">停用参数「{{ disableTarget.param.name }}」后，以下类目将不再能设置该参数：</p>
          <ul class="warning-list">
            <li v-for="cat in disableTarget.assignedCats" :key="cat.id">{{ cat.nameEn }}</li>
          </ul>
          <p class="warning-note">停用后，已分配给这些类目的该参数也会被取消分配。</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="cancelDisable">取消</button>
          <button type="button" class="a-btn a-btn-primary is-danger" :disabled="saving" @click="confirmDisable">{{ saving ? '处理中…' : '确认停用' }}</button>
        </div>
      </div>
    </div>

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除参数"
      :message="`确定删除参数「${deleteTarget?.name || ''}」吗？删除后已分配类目也会解除关联，且不可恢复。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
    <AdminActionBar>
      <button type="button" class="a-btn a-btn-primary" @click="openEditor()">新增参数</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'

const router = useRouter()
const loading = ref(true)
const params = ref<any[]>([])
const pageError = ref('')
const pageNotice = ref('')
const saving = ref(false)
const deleting = ref(false)
const savingAssign = ref(false)

const draftKeyword = ref('')
const keyword = ref('')
const statusFilter = ref<'ALL' | 'ENABLED' | 'DISABLED'>('ALL')
const page = ref(1)
const pageSize = 10

const filteredParams = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return params.value.filter((p: any) => {
    if (statusFilter.value === 'ENABLED' && !p.enabled) return false
    if (statusFilter.value === 'DISABLED' && p.enabled) return false
    if (!kw) return true
    return String(p.name || '').toLowerCase().includes(kw) || String(p.unit || '').toLowerCase().includes(kw)
  })
})
const pages = computed(() => Math.max(1, Math.ceil(filteredParams.value.length / pageSize)))
const pagedParams = computed(() => filteredParams.value.slice((page.value - 1) * pageSize, page.value * pageSize))

const editorOpen = ref(false)
const editing = ref<any>(null)
const editorError = ref('')
const form = ref({ name: '', unit: '', enabled: true })

const assignOpen = ref(false)
const assigning = ref<any>(null)
const productCats = ref<any[]>([])
const selectedCats = ref<number[]>([])
const allAssigned = computed(() => productCats.value.length > 0 && selectedCats.value.length === productCats.value.length)

const deleteTarget = ref<any>(null)

const disableTarget = ref<{ param: any; assignedCats: any[] } | null>(null)

watch([keyword, statusFilter], () => { page.value = 1 })

function goBack() { router.push('/admin/categories') }
function assignedCount(p: any): number {
  try {
    const ids = JSON.parse(p.assignedCategoryIds || '[]')
    return Array.isArray(ids) ? ids.length : 0
  } catch {
    return 0
  }
}

async function load() {
  loading.value = true
  pageError.value = ''
  try {
    params.value = await api.categories.params.listAll()
  } catch (err: any) {
    params.value = []
    pageError.value = '参数加载失败：' + err.message
  } finally {
    loading.value = false
  }
}

function applySearch() {
  keyword.value = draftKeyword.value
}
function resetSearch() {
  draftKeyword.value = ''
  keyword.value = ''
  statusFilter.value = 'ALL'
  page.value = 1
}

function openEditor(param?: any) {
  pageError.value = ''
  pageNotice.value = ''
  editing.value = param ?? null
  form.value = param
    ? { name: param.name || '', unit: param.unit || '', enabled: param.enabled !== false }
    : { name: '', unit: '', enabled: true }
  editorError.value = ''
  editorOpen.value = true
}
function closeEditor() {
  if (saving.value) return
  editorOpen.value = false
}

async function saveParam() {
  const name = form.value.name.trim()
  const unit = form.value.unit.trim()
  if (!name) {
    editorError.value = '参数名称不能为空'
    return
  }
  saving.value = true
  editorError.value = ''
  pageError.value = ''
  pageNotice.value = ''
  try {
    const payload = { name, unit, enabled: form.value.enabled }
    if (editing.value?.id) {
      const updated = await api.categories.params.update(editing.value.id, payload)
      const index = params.value.findIndex((item: any) => item.id === editing.value.id)
      if (index >= 0) params.value[index] = { ...params.value[index], ...updated }
      pageNotice.value = '参数已更新'
    } else {
      const created = await api.categories.params.create(payload)
      params.value.push(created)
      page.value = Math.max(1, Math.ceil(filteredParams.value.length / pageSize))
      pageNotice.value = '参数已添加'
    }
    editorOpen.value = false
  } catch (err: any) {
    editorError.value = '保存失败：' + err.message
  } finally {
    saving.value = false
  }
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    await api.categories.params.delete(deleteTarget.value.id)
    params.value = params.value.filter((item: any) => item.id !== deleteTarget.value.id)
    if (page.value > pages.value) page.value = pages.value
    deleteTarget.value = null
    pageNotice.value = '参数已删除'
  } catch (err: any) {
    pageError.value = '删除失败：' + err.message
    deleteTarget.value = null
  } finally {
    deleting.value = false
  }
}

async function onEnableChange(param: any, event: Event) {
  const target = event.target as HTMLInputElement
  pageError.value = ''
  pageNotice.value = ''

  if (target.checked) {
    try {
      const updated = await api.categories.params.toggle(param.id)
      Object.assign(param, updated)
      pageNotice.value = `参数「${param.name}」已启用`
    } catch (err: any) {
      target.checked = false
      pageError.value = '操作失败：' + err.message
    }
    return
  }

  try {
    const assignedCats = await api.categories.params.getAssignedCategories(param.id)
    if (assignedCats.length > 0) {
      disableTarget.value = { param: { ...param }, assignedCats }
      target.checked = true
      return
    }
    const updated = await api.categories.params.toggle(param.id)
    Object.assign(param, updated)
    pageNotice.value = `参数「${param.name}」已停用`
  } catch (err: any) {
    target.checked = true
    pageError.value = '操作失败：' + err.message
  }
}

async function confirmDisable() {
  if (!disableTarget.value) return
  saving.value = true
  try {
    const updated = await api.categories.params.toggle(disableTarget.value.param.id)
    const current = params.value.find((item: any) => item.id === disableTarget.value?.param.id)
    if (current) Object.assign(current, updated)
    pageNotice.value = `参数「${disableTarget.value.param.name}」已停用，并已解除类目分配`
    cancelDisable()
  } catch (err: any) {
    pageError.value = '操作失败：' + err.message
  } finally {
    saving.value = false
  }
}
function cancelDisable() {
  disableTarget.value = null
}

async function openAssign(param: any) {
  assigning.value = param
  selectedCats.value = []
  assignOpen.value = true
  pageError.value = ''
  try {
    productCats.value = await api.categories.listByType('PRODUCT')
    const ids = JSON.parse(param.assignedCategoryIds || '[]')
    selectedCats.value = Array.isArray(ids) ? ids : []
  } catch (err: any) {
    productCats.value = []
    pageError.value = '类目加载失败：' + err.message
  }
}

function toggleAll(event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  selectedCats.value = checked ? productCats.value.map((cat: any) => cat.id) : []
}

async function saveAssign() {
  if (!assigning.value) return
  savingAssign.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    const payload = {
      name: assigning.value.name,
      unit: assigning.value.unit,
      enabled: assigning.value.enabled,
      assignedCategoryIds: JSON.stringify(selectedCats.value),
    }
    const updated = await api.categories.params.update(assigning.value.id, payload)
    const current = params.value.find((item: any) => item.id === assigning.value.id)
    if (current) Object.assign(current, updated)
    assignOpen.value = false
    pageNotice.value = `已更新「${assigning.value.name}」的类目分配`
  } catch (err: any) {
    pageError.value = '保存失败：' + err.message
  } finally {
    savingAssign.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.assign-count { color: var(--ink-muted); margin-right: 6px; }
.param-switch { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; user-select: none; }
.param-switch input { position: absolute; opacity: 0; width: 0; height: 0; }
.param-switch-track { width: 36px; height: 20px; border-radius: 10px; background: #d4d4d4; position: relative; transition: background .18s ease; flex: none; }
.param-switch-thumb { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .2); transition: transform .18s ease; }
.param-switch input:checked + .param-switch-track { background: var(--blue); }
.param-switch input:checked + .param-switch-track .param-switch-thumb { transform: translateX(16px); }
.param-switch input:focus-visible + .param-switch-track { outline: 2px solid var(--focus); outline-offset: 2px; }
.param-switch-text { font-size: 12px; color: var(--ink-2); min-width: 26px; }
.assign-hint { color: var(--ink-muted); font-size: 12.5px; margin: 0 0 12px; }
.assign-list { max-height: 260px; overflow-y: auto; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 6px 10px; background: var(--surface-solid); }
.assign-row { display: flex; align-items: center; gap: 8px; padding: 7px 2px; font-size: 12.5px; cursor: pointer; }
.assign-row.is-all { border-bottom: 1px solid var(--line); font-weight: 650; }
.assign-row input[type='checkbox'] { width: 16px; height: 16px; accent-color: var(--blue); cursor: pointer; }
.assign-empty { padding: 14px; text-align: center; color: var(--ink-muted); font-size: 12.5px; }
.warning-text { color: var(--red-text); font-size: 13px; margin: 0 0 10px; }
.warning-list { padding: 10px 10px 10px 28px; color: var(--ink-2); font-size: 12.5px; margin: 0 0 10px; background: var(--red-soft); border-radius: var(--r-sm); }
.warning-note { color: var(--ink-muted); font-size: 12px; line-height: 1.6; margin: 0; }
</style>
