<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>FAQ 管理</h1>
        <div class="head-actions">
          <button v-if="canManage && tab === 'categories'" class="btn-add" @click="openCategoryForm()">+ 新增类别</button>
          <button v-if="canManage && tab === 'items'" class="btn-add" @click="openItemForm()">+ 新增问答</button>
        </div>
      </div>
      <div class="tabs">
        <button :class="{ active: tab === 'items' }" @click="tab = 'items'">问答管理</button>
        <button :class="{ active: tab === 'categories' }" @click="tab = 'categories'">FAQ 类别</button>
      </div>
    </div>

    <div class="page-body">
      <div v-if="loading" class="empty">加载中...</div>
      <template v-else>
        <div v-if="tab === 'categories'" class="list">
          <div v-for="category in categories" :key="category.id" class="row">
            <span class="name">{{ category.name }}</span>
            <span class="meta">/{{ category.slug }}</span>
            <span class="meta">排序 {{ category.sort }}</span>
            <span :class="['status-badge', category.status === 'DRAFT' ? 'draft' : 'published']">{{ category.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
            <button v-if="canManage" class="btn-edit" @click="openCategoryForm(category)">编辑</button>
            <button v-if="canManage" class="btn-del" @click="requestDeleteCategory(category)">删除</button>
          </div>
          <div v-if="!categories.length" class="empty">暂无 FAQ 类别，请先新增类别</div>
        </div>

        <div v-else class="list">
          <div class="filter-row">
            <label>类别筛选</label>
            <select v-model.number="categoryFilter" @change="loadItems">
              <option :value="0">全部类别</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
            </select>
            <span class="meta">共 {{ filteredItems.length }} 条</span>
          </div>
          <div v-for="item in filteredItems" :key="item.id" class="item-row">
            <div class="item-main">
              <span class="item-category">{{ item.categoryName }}</span>
              <span :class="['status-badge', item.status === 'DRAFT' ? 'draft' : 'published']">{{ item.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
              <span class="item-question">{{ item.question }}</span>
              <span class="meta">排序 {{ item.sort }}</span>
            </div>
            <div class="actions">
              <button v-if="canManage" class="btn-edit" @click="openItemForm(item)">编辑</button>
              <button v-if="canManage" class="btn-edit" @click="toggleItem(item)">{{ item.status === 'DRAFT' ? '发布' : '下线' }}</button>
              <button v-if="canManage" class="btn-del" @click="requestDeleteItem(item)">删除</button>
            </div>
          </div>
          <div v-if="!filteredItems.length" class="empty">{{ categories.length ? '暂无问答' : '请先在“FAQ 类别”中新增类别' }}</div>
        </div>
      </template>
    </div>

    <div v-if="categoryModalOpen" class="modal-overlay" @click.self="closeCategoryForm">
      <div class="modal">
        <div class="modal-header"><h2>{{ categoryEditing?.id ? '编辑 FAQ 类别' : '新增 FAQ 类别' }}</h2></div>
        <div class="modal-body">
          <div class="field"><label>类别名称 *</label><input v-model="categoryForm.name" maxlength="120" placeholder="如：Service & Support" /></div>
          <div class="field"><label>Slug</label><input v-model="categoryForm.slug" maxlength="120" placeholder="留空自动生成，如 service-support" /></div>
          <div class="field-row">
            <div class="field"><label>排序</label><input v-model.number="categoryForm.sort" type="number" /></div>
            <div class="field"><label>状态</label><select v-model="categoryForm.status"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select></div>
          </div>
          <div v-if="categoryError" class="save-error">{{ categoryError }}</div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeCategoryForm">取消</button>
          <button class="btn-save" :disabled="saving" @click="saveCategory">{{ saving ? '保存中...' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="itemModalOpen" class="modal-overlay" @click.self="closeItemForm">
      <div class="modal item-modal">
        <div class="modal-header"><h2>{{ itemEditing?.id ? '编辑 FAQ 问答' : '新增 FAQ 问答' }}</h2></div>
        <div class="modal-body">
          <div class="field">
            <label>所属类别 *</label>
            <select v-model.number="itemForm.categoryId">
              <option :value="null">请选择类别</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
            </select>
          </div>
          <div class="field"><label>问题 *</label><input v-model="itemForm.question" maxlength="500" placeholder="请输入问题" /></div>
          <div class="field">
            <label>答案 *</label>
            <div class="editor-wrap">
              <Toolbar class="editor-toolbar" :editor="editorRef" :default-config="toolbarConfig" mode="default" />
              <Editor class="editor-body" v-model="itemForm.answer" :default-config="editorConfig" mode="default" @on-created="handleEditorCreated" />
            </div>
          </div>
          <div class="field-row">
            <div class="field"><label>排序</label><input v-model.number="itemForm.sort" type="number" /></div>
            <div class="field"><label>状态</label><select v-model="itemForm.status"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select></div>
          </div>
          <div v-if="itemError" class="save-error">{{ itemError }}</div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeItemForm">取消</button>
          <button class="btn-save" :disabled="saving" @click="saveItem">{{ saving ? '保存中...' : '保存' }}</button>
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
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

const canManage = hasPermission('faq.manage')
const loading = ref(true)
const tab = ref<'items' | 'categories'>('items')
const saving = ref(false)
const deleting = ref(false)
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

async function saveCategory() {
  if (!categoryForm.value.name.trim()) { categoryError.value = '请填写类别名称'; return }
  saving.value = true
  categoryError.value = ''
  try {
    if (categoryEditing.value?.id) await api.faq.updateCategory(categoryEditing.value.id, categoryForm.value)
    else await api.faq.createCategory(categoryForm.value)
    categoryModalOpen.value = false
    await load()
  } catch (err: any) {
    categoryError.value = err?.message || '保存失败'
  } finally {
    saving.value = false
  }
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

async function saveItem() {
  if (!itemForm.value.categoryId) { itemError.value = '请选择所属类别'; return }
  if (!itemForm.value.question.trim()) { itemError.value = '请填写问题'; return }
  if (itemForm.value.status === 'PUBLISHED' && !itemForm.value.answer.trim()) {
    itemError.value = '发布前请填写答案'
    return
  }
  saving.value = true
  itemError.value = ''
  try {
    if (itemEditing.value?.id) await api.faq.updateItem(itemEditing.value.id, itemForm.value)
    else await api.faq.createItem(itemForm.value)
    closeItemForm()
    await load()
  } catch (err: any) {
    itemError.value = err?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function toggleItem(item: any) {
  const status = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'
  try {
    await api.faq.updateItem(item.id, { status })
    await load()
  } catch (err: any) {
    alert('操作失败: ' + err.message)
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
    alert('删除失败: ' + err.message)
  } finally {
    deleting.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => editorRef.value?.destroy())
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px 0; }
.header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
h1 { font-size: 22px; margin: 0; }
.head-actions { display: flex; gap: 8px; }
.tabs { display: flex; gap: 6px; margin-top: 14px; border-bottom: 1px solid #e5e7eb; }
.tabs button { border: 0; background: none; padding: 10px 16px; cursor: pointer; font-size: 14px; color: #666; border-bottom: 2px solid transparent; }
.tabs button.active { color: var(--yq-red); border-bottom-color: var(--yq-red); }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.list { display: flex; flex-direction: column; gap: 8px; }
.row { display: flex; align-items: center; gap: 14px; background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 12px 14px; }
.name { font-weight: 600; min-width: 180px; }
.meta { color: #888; font-size: 13px; }
.item-row { display: flex; align-items: center; gap: 14px; background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 12px 14px; }
.item-main { flex: 1; display: flex; align-items: center; gap: 10px; min-width: 0; }
.item-category { font-size: 12px; color: var(--yq-red); background: #fff3ea; padding: 2px 8px; border-radius: 2px; white-space: nowrap; }
.item-question { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.actions { display: flex; gap: 6px; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 7px 14px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-edit, .btn-del { padding: 4px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; }
.btn-del { color: #c0392b; border-color: #f3c2c2; }
.filter-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.filter-row select { padding: 6px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; }
.status-badge { font-size: 12px; padding: 2px 8px; border-radius: 10px; }
.status-badge.published { background: #e8f5e9; color: #2e7d32; }
.status-badge.draft { background: #fff3e0; color: #b26a00; }
.empty { padding: 30px; text-align: center; color: #999; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: #fff; width: 560px; max-width: 94vw; max-height: 90vh; overflow: auto; border-radius: 4px; }
.item-modal { width: 760px; }
.modal-header { padding: 16px 20px; border-bottom: 1px solid #eee; }
.modal-header h2 { margin: 0; font-size: 17px; }
.modal-body { padding: 18px 20px; }
.modal-footer { padding: 12px 20px 18px; display: flex; justify-content: flex-end; gap: 10px; }
.field { margin-bottom: 12px; display: flex; flex-direction: column; gap: 5px; }
.field label { font-size: 13px; color: #555; }
.field input, .field select { border: 1px solid var(--yq-gray-200); padding: 8px 10px; border-radius: 4px; font-size: 14px; }
.field-row { display: flex; gap: 16px; }
.field-row .field { flex: 1; }
.field-row .field input, .field-row .field select { width: 100%; box-sizing: border-box; }
.btn-save, .btn-cancel { border: 1px solid var(--yq-gray-200); background: #fff; padding: 7px 16px; border-radius: 4px; cursor: pointer; font-size: 13px; }
.btn-save { background: var(--yq-red); border-color: var(--yq-red); color: #fff; }
.save-error { color: #c62828; font-size: 13px; }
.editor-wrap { border: 1px solid var(--yq-gray-200); border-radius: 4px; overflow: hidden; }
.editor-toolbar { border-bottom: 1px solid var(--yq-gray-200); }
.editor-body { height: 240px; overflow-y: auto; }
@media (max-width: 900px) {
  .page-body { padding: 12px; }
  .row, .item-row { flex-wrap: wrap; }
  .item-main { width: 100%; flex-wrap: wrap; }
  .actions { width: 100%; justify-content: flex-end; }
  .field-row { flex-direction: column; gap: 0; }
}
</style>
