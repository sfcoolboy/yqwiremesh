<template>
  <div class="a-page">
    <PageHeader title="FAQ 页配置" desc="维护 FAQ 类别与问答内容">
      <button v-if="canManage && tab === 'categories'" type="button" class="a-btn a-btn-primary" @click="openCategoryForm()">新增类别</button>
      <button v-if="canManage && tab === 'items'" type="button" class="a-btn a-btn-primary" @click="openItemForm()">新增问答</button>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <div class="faq-tabs a-groove">
        <button type="button" :class="['faq-tab', { active: tab === 'items' }]" @click="tab = 'items'">问答管理</button>
        <button type="button" :class="['faq-tab', { active: tab === 'categories' }]" @click="tab = 'categories'">FAQ 类别</button>
      </div>

      <template v-if="tab === 'categories'">
        <Panel flush title="FAQ 类别" :meta="'共 ' + categories.length + ' 条'">
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>类别名称</th>
                  <th>Slug</th>
                  <th>排序</th>
                  <th>状态</th>
                  <th class="col-actions">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="category in categories" :key="category.id">
                  <td>{{ category.name }}</td>
                  <td class="mono">/{{ category.slug }}</td>
                  <td class="tnum">{{ category.sort }}</td>
                  <td><StatusTag :tone="contentStateTone(category)">{{ contentStateLabel(category) }}</StatusTag></td>
                  <td class="col-actions">
                    <div class="a-row-actions">
                      <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="openCategoryForm(category)">编辑</button>
                      <button v-if="canManage" type="button" class="a-btn a-btn-text is-danger" @click="requestDeleteCategory(category)">删除</button>
                    </div>
                  </td>
                </tr>
                <tr v-if="!categories.length">
                  <td colspan="5"><EmptyState title="暂无 FAQ 类别" desc="点右上角「新增类别」开始" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </template>

      <template v-else>
        <Panel flush title="问答列表" :meta="'共 ' + filteredItems.length + ' 条'">
          <template #tools>
            <select v-model.number="categoryFilter" class="a-select" style="width: 180px" @change="loadItems">
              <option :value="0">全部类别</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
            </select>
          </template>
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>类别</th>
                  <th>问题</th>
                  <th>排序</th>
                  <th>状态</th>
                  <th class="col-actions">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in filteredItems" :key="item.id">
                  <td>{{ item.categoryName }}</td>
                  <td><span class="ellipsis" style="max-width: 460px">{{ item.question }}</span></td>
                  <td class="tnum">{{ item.sort }}</td>
                  <td><StatusTag :tone="contentStateTone(item)">{{ contentStateLabel(item) }}</StatusTag></td>
                  <td class="col-actions">
                    <div class="a-row-actions">
                      <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="openItemForm(item)">编辑</button>
                      <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="toggleItem(item)">{{ contentState(item) === 'PUBLISHED' ? '下线' : '发布' }}</button>
                      <button v-if="canManage" type="button" class="a-btn a-btn-text is-danger" @click="requestDeleteItem(item)">删除</button>
                    </div>
                  </td>
                </tr>
                <tr v-if="!filteredItems.length">
                  <td colspan="5"><EmptyState :title="categories.length ? '暂无问答' : '请先新增 FAQ 类别'" :desc="categories.length ? '切换类别或新增问答' : '切到「FAQ 类别」页签创建类别'" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </template>
    </div>

    <div v-if="categoryModalOpen" class="a-modal-overlay" @click.self="closeCategoryForm">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="faq-cat-title">
        <div class="a-modal-head">
          <h2 id="faq-cat-title" class="a-modal-title">{{ categoryEditing?.id ? '编辑 FAQ 类别' : '新增 FAQ 类别' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field is-wide">
              <span class="a-field-label">类别名称 <span class="req">*</span></span>
              <input v-model="categoryForm.name" class="a-input" maxlength="120" placeholder="如：Service & Support" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">Slug</span>
              <input v-model="categoryForm.slug" class="a-input" maxlength="120" placeholder="留空自动生成，如 service-support" />
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="categoryForm.sort" class="a-input" type="number" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <select v-model="categoryForm.status" class="a-select"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
            </label>
          </div>
          <p v-if="categoryError" class="a-field-error" role="alert">{{ categoryError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closeCategoryForm">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="saveCategory">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="itemModalOpen" class="a-modal-overlay" @click.self="closeItemForm">
      <div class="a-modal a-modal-lg" role="dialog" aria-modal="true" aria-labelledby="faq-item-title">
        <div class="a-modal-head">
          <h2 id="faq-item-title" class="a-modal-title">{{ itemEditing?.id ? '编辑 FAQ 问答' : '新增 FAQ 问答' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">所属类别 <span class="req">*</span></span>
              <select v-model.number="itemForm.categoryId" class="a-select">
                <option :value="null">请选择类别</option>
                <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
              </select>
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="itemForm.sort" class="a-input" type="number" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">问题 <span class="req">*</span></span>
              <input v-model="itemForm.question" class="a-input" maxlength="500" placeholder="请输入问题" />
            </label>
            <div class="a-field is-wide">
              <span class="a-field-label">答案 <span class="req">*</span></span>
              <div class="editor-wrap">
                <Toolbar class="editor-toolbar" :editor="editorRef" :default-config="toolbarConfig" mode="default" />
                <Editor class="editor-body" v-model="itemForm.answer" :default-config="editorConfig" mode="default" @on-created="handleEditorCreated" />
              </div>
            </div>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <select v-model="itemForm.status" class="a-select"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
            </label>
          </div>
          <p v-if="itemError" class="a-field-error" role="alert">{{ itemError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closeItemForm">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="saveItem">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除确认"
      :message="deleteMessage"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
    <ConfirmDialog
      :visible="offlineConfirmVisible"
      :title="offlineConfirmTitle"
      :message="offlineConfirmMessage"
      :confirm-text="offlineConfirmText"
      :loading="saving"
      @cancel="cancelOffline"
      @confirm="confirmOffline"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import { contentState, contentStateLabel, contentStateTone, isOfflineTransition } from '../../utils/contentStatus'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

const canManage = hasPermission('faq.manage')
const loading = ref(true)
const tab = ref<'items' | 'categories'>('items')
const saving = ref(false)
const deleting = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const categories = ref<any[]>([])
const items = ref<any[]>([])
const categoryFilter = ref(0)
const categoryModalOpen = ref(false)
const categoryEditing = ref<any>(null)
const categoryError = ref('')
const itemModalOpen = ref(false)
const itemEditing = ref<any>(null)
const itemError = ref('')
const deleteTarget = ref<{ type: 'category' | 'item'; value: any } | null>(null)
const offlineConfirmVisible = ref(false)
const offlineConfirmTitle = ref('下线内容')
const offlineConfirmMessage = ref('')
const offlineConfirmText = ref('确认下线')
let pendingOfflineAction: (() => Promise<void>) | null = null

const categoryForm = ref<any>({ name: '', slug: '', sort: 0, status: 'PUBLISHED' })
const itemForm = ref<any>({ categoryId: null, question: '', answer: '', sort: 0, status: 'PUBLISHED' })

const editorRef = shallowRef<any>()
const toolbarConfig = { excludeKeys: ['group-video'] }
const editorConfig = {
  placeholder: '请输入答案，可分段、加粗、添加链接或列表...',
  MENU_CONF: {},
}

const filteredItems = computed(() =>
  categoryFilter.value ? items.value.filter((item) => item.categoryId === categoryFilter.value) : items.value,
)
const deleteMessage = computed(() => {
  if (!deleteTarget.value) return ''
  if (deleteTarget.value.type === 'category') return `确定删除类别「${deleteTarget.value.value.name}」吗？类别下必须没有问答。`
  return `确定删除问答「${deleteTarget.value.value.question}」吗？删除后不可恢复。`
})

function handleEditorCreated(editor: any) {
  editorRef.value = editor
}

async function load() {
  loading.value = true
  try {
    const [categoryData, itemData] = await Promise.all([api.faq.categories(), api.faq.items()])
    categories.value = Array.isArray(categoryData) ? categoryData : []
    items.value = Array.isArray(itemData) ? itemData : []
  } catch (err: any) {
    itemError.value = err?.message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadItems() {
  items.value = await api.faq.items()
}

function openCategoryForm(category?: any) {
  categoryEditing.value = category || null
  categoryForm.value = category
    ? { name: category.name, slug: category.slug, sort: category.sort || 0, status: category.status || 'PUBLISHED' }
    : { name: '', slug: '', sort: 0, status: 'PUBLISHED' }
  categoryError.value = ''
  categoryModalOpen.value = true
}
function closeCategoryForm() { categoryModalOpen.value = false }

function askOffline(title: string, message: string, confirmText: string, action: () => Promise<void>) {
  offlineConfirmTitle.value = title
  offlineConfirmMessage.value = message
  offlineConfirmText.value = confirmText
  pendingOfflineAction = action
  offlineConfirmVisible.value = true
}

function cancelOffline() {
  if (saving.value) return
  offlineConfirmVisible.value = false
  pendingOfflineAction = null
}

async function confirmOffline() {
  if (!pendingOfflineAction) return
  const action = pendingOfflineAction
  pendingOfflineAction = null
  try {
    await action()
    offlineConfirmVisible.value = false
  } finally {
    if (saving.value) saving.value = false
  }
}

async function persistCategory() {
  saving.value = true
  categoryError.value = ''
  try {
    if (categoryEditing.value?.id) await api.faq.updateCategory(categoryEditing.value.id, categoryForm.value)
    else await api.faq.createCategory(categoryForm.value)
    categoryModalOpen.value = false
    await load()
    pageNotice.value = '已保存。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    categoryError.value = err?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function saveCategory() {
  if (!categoryForm.value.name.trim()) { categoryError.value = '请填写类别名称'; return }
  if (isOfflineTransition(categoryEditing.value, categoryForm.value.status)) {
    askOffline(
      '下线 FAQ 类别',
      `确定将类别「${categoryForm.value.name}」下线并保存吗？下线后前台 FAQ 将不再展示该类别；网站约 2–10 分钟后更新。`,
      '确认下线并保存',
      persistCategory,
    )
    return
  }
  await persistCategory()
}

function openItemForm(item?: any) {
  itemEditing.value = item || null
  itemForm.value = item
    ? { categoryId: item.categoryId, question: item.question, answer: item.answer || '', sort: item.sort || 0, status: item.status || 'PUBLISHED' }
    : { categoryId: categories.value[0]?.id || null, question: '', answer: '', sort: 0, status: 'PUBLISHED' }
  itemError.value = ''
  itemModalOpen.value = true
}
function closeItemForm() {
  itemModalOpen.value = false
  editorRef.value?.destroy()
  editorRef.value = null
}

async function persistItem() {
  saving.value = true
  itemError.value = ''
  try {
    if (itemEditing.value?.id) await api.faq.updateItem(itemEditing.value.id, itemForm.value)
    else await api.faq.createItem(itemForm.value)
    closeItemForm()
    await load()
    pageNotice.value = '已保存。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    itemError.value = err?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function saveItem() {
  if (!itemForm.value.categoryId) { itemError.value = '请选择所属类别'; return }
  if (!itemForm.value.question.trim()) { itemError.value = '请填写问题'; return }
  if (itemForm.value.status === 'PUBLISHED' && !itemForm.value.answer.trim()) {
    itemError.value = '发布前请填写答案'
    return
  }
  if (isOfflineTransition(itemEditing.value, itemForm.value.status)) {
    askOffline(
      '下线 FAQ 问答',
      `确定将问答「${itemForm.value.question}」下线并保存吗？下线后前台 FAQ 将不再展示；网站约 2–10 分钟后更新。`,
      '确认下线并保存',
      persistItem,
    )
    return
  }
  await persistItem()
}

async function toggleItem(item: any) {
  pageError.value = ''
  pageNotice.value = ''
  if (contentState(item) === 'PUBLISHED') {
    askOffline(
      '下线 FAQ 问答',
      `确定下线问答「${item.question || ''}」吗？下线后前台 FAQ 将不再展示；网站约 2–10 分钟后更新。`,
      '确认下线',
      async () => {
        saving.value = true
        try {
          await api.faq.updateItem(item.id, { status: 'DRAFT' })
          await load()
          pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
        } catch (err: any) {
          pageError.value = '下线失败: ' + err.message
        } finally {
          saving.value = false
        }
      },
    )
    return
  }
  try {
    await api.faq.updateItem(item.id, { status: 'PUBLISHED' })
    await load()
    pageNotice.value = '已发布。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '操作失败: ' + err.message
  }
}

function requestDeleteCategory(category: any) {
  deleteTarget.value = { type: 'category', value: category }
}
function requestDeleteItem(item: any) {
  deleteTarget.value = { type: 'item', value: item }
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    if (deleteTarget.value.type === 'category') await api.faq.deleteCategory(deleteTarget.value.value.id)
    else await api.faq.deleteItem(deleteTarget.value.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    pageError.value = '删除失败: ' + err.message
  } finally {
    deleting.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => editorRef.value?.destroy())
</script>

<style scoped>
.faq-tabs { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; }
.faq-tab { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.faq-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.editor-wrap { border: 1px solid var(--line-strong); border-radius: var(--r-sm); overflow: hidden; background: #fff; }
.editor-toolbar { border-bottom: 1px solid var(--line); background: var(--surface-solid); }
.editor-body { height: 260px; overflow-y: auto; }
</style>
