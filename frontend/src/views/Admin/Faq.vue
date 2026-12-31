<template>
  <div class="a-page has-action-bar">
    <PageHeader title="FAQ页配置" desc="维护 FAQ 页面文案与 SEO、问答内容；FAQ 类别在「类目管理 → FAQ 类目」维护">
      <StatusTag v-if="tab === 'page' && !canEditPage" tone="neutral">只读账号，无页面文案管理权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <div class="faq-tabs a-groove">
        <button type="button" :class="['faq-tab', { active: tab === 'items' }]" @click="tab = 'items'">问答管理</button>
        <button type="button" :class="['faq-tab', { active: tab === 'page' }]" @click="tab = 'page'">页面文案</button>
      </div>

      <template v-if="tab === 'items'">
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
                  <td colspan="5"><EmptyState :title="categories.length ? '暂无问答' : '暂无 FAQ 类别'" :desc="categories.length ? '切换类别或新增问答' : '请先到「类目管理 → FAQ 类目」创建类别'" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </template>

      <template v-else>
        <section class="faq-page-content a-surface">
          <p class="faq-page-desc">维护 FAQ 前台页面（<code>/about/faq</code>）的标题、介绍、空状态、面包屑与 SEO；留空时使用页面默认值。保存后约 2-10 分钟自动重建生效。</p>
          <div class="a-form-grid">
            <label
              v-for="field in PAGE_FIELDS"
              :key="field.key"
              class="a-field"
              :class="{ 'is-wide': field.type === 'textarea' }"
            >
              <span class="a-field-label">{{ field.label }}</span>
              <textarea
                v-if="field.type === 'textarea'"
                v-model="pageForms[field.key]"
                class="a-textarea"
                :rows="field.rows || 2"
                :placeholder="field.placeholder || ''"
                :disabled="!canEditPage"
              />
              <input
                v-else
                v-model="pageForms[field.key]"
                class="a-input"
                type="text"
                :placeholder="field.placeholder || ''"
                :disabled="!canEditPage"
              />
              <button
                type="button"
                class="a-btn a-btn-text reset-field"
                :disabled="!canEditPage"
                @click="resetPageField(field)"
              >恢复默认</button>
            </label>
          </div>
          <p v-if="!canEditPage" class="faq-page-readonly">当前账号无「页面文案管理」权限，仅可查看。</p>
        </section>
      </template>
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
              <RichTextEditor v-model="itemForm.answer" :min-height="300" :enable-image="false" placeholder="请输入答案，可分段、加粗、添加链接或列表…" />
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

    <AdminActionBar v-if="tab === 'page' || canManage">
      <button v-if="tab === 'items' && canManage" type="button" class="a-btn a-btn-primary" @click="openItemForm()">新增问答</button>
      <button
        v-if="tab === 'page' && canEditPage"
        type="button"
        class="a-btn a-btn-primary btn-save-page"
        :disabled="savingPage || !pageDirty"
        @click="savePage"
      >{{ savingPage ? '保存中…' : '保存页面文案' }}</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import { contentState, contentStateLabel, contentStateTone, isOfflineTransition } from '../../utils/contentStatus'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import RichTextEditor from '../../components/Admin/RichTextEditor.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

const FAQ_PAGE_DEFAULTS: Record<string, string> = {
  'faq.hero.title': 'FAQ',
  'faq.hero.desc': 'Answers to common questions about our products, services and ordering.',
  'faq.empty': 'FAQ content is being updated. Please check back soon or contact our team.',
  'faq.breadcrumb.about': 'About Us',
  'faq.seo.title': 'FAQ | YQ Wire Mesh',
  'faq.seo.description': 'Frequently asked questions about YQ Wire Mesh products, specifications, services, delivery and ordering.',
}

interface FaqPageField {
  key: string
  label: string
  type?: 'text' | 'textarea'
  rows?: number
  placeholder?: string
}

const PAGE_FIELDS: FaqPageField[] = [
  { key: 'faq.hero.title', label: '页面标题', placeholder: FAQ_PAGE_DEFAULTS['faq.hero.title'] },
  { key: 'faq.hero.desc', label: '页面介绍', type: 'textarea', rows: 2, placeholder: FAQ_PAGE_DEFAULTS['faq.hero.desc'] },
  { key: 'faq.empty', label: '空状态文案', type: 'textarea', rows: 2, placeholder: FAQ_PAGE_DEFAULTS['faq.empty'] },
  { key: 'faq.breadcrumb.about', label: '面包屑：About Us', placeholder: FAQ_PAGE_DEFAULTS['faq.breadcrumb.about'] },
  { key: 'faq.seo.title', label: 'SEO 标题', placeholder: FAQ_PAGE_DEFAULTS['faq.seo.title'] },
  { key: 'faq.seo.description', label: 'SEO 描述', type: 'textarea', rows: 3, placeholder: FAQ_PAGE_DEFAULTS['faq.seo.description'] },
]

const canManage = hasPermission('faq.manage')
const canEditPage = hasPermission('faq.page.edit')
const loading = ref(true)
const tab = ref<'items' | 'page'>('items')
const pageForms = reactive<Record<string, string>>({ ...FAQ_PAGE_DEFAULTS })
const pageSnapshot = ref('')
const savingPage = ref(false)

function pageSnapshotValue(): string {
  return JSON.stringify(PAGE_FIELDS.map((field) => [field.key, pageForms[field.key] ?? '']))
}
const pageDirty = computed(() => pageSnapshotValue() !== pageSnapshot.value)

function applyPageData(data: Record<string, string>): void {
  for (const field of PAGE_FIELDS) {
    const value = data[field.key]
    pageForms[field.key] = value !== undefined && value.trim() ? value : (FAQ_PAGE_DEFAULTS[field.key] ?? '')
  }
  pageSnapshot.value = pageSnapshotValue()
}

function resetPageField(field: FaqPageField): void {
  if (!canEditPage) return
  pageForms[field.key] = FAQ_PAGE_DEFAULTS[field.key] ?? ''
}

async function savePage(): Promise<void> {
  if (!canEditPage || savingPage.value) return
  savingPage.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    const payload: Record<string, string> = {}
    for (const field of PAGE_FIELDS) payload[field.key] = pageForms[field.key] ?? ''
    const saved = (await api.faq.savePageContent(payload)) as Record<string, string> | null
    applyPageData(saved || payload)
    pageNotice.value = '已保存。网站将在约 2-10 分钟内自动更新。'
  } catch (err: unknown) {
    pageError.value = '保存失败: ' + (err instanceof Error ? err.message : String(err))
  } finally {
    savingPage.value = false
  }
}
const saving = ref(false)
const deleting = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const categories = ref<any[]>([])
const items = ref<any[]>([])
const categoryFilter = ref(0)
const itemModalOpen = ref(false)
const itemEditing = ref<any>(null)
const itemError = ref('')
const deleteTarget = ref<any>(null)
const offlineConfirmVisible = ref(false)
const offlineConfirmTitle = ref('下线内容')
const offlineConfirmMessage = ref('')
const offlineConfirmText = ref('确认下线')
let pendingOfflineAction: (() => Promise<void>) | null = null

const itemForm = ref<any>({ categoryId: null, question: '', answer: '', sort: 0, status: 'PUBLISHED' })

const filteredItems = computed(() =>
  categoryFilter.value ? items.value.filter((item) => item.categoryId === categoryFilter.value) : items.value,
)
const deleteMessage = computed(() => {
  if (!deleteTarget.value) return ''
  return `确定删除问答「${deleteTarget.value.question}」吗？删除后不可恢复。`
})

async function load() {
  loading.value = true
  try {
    const [categoryData, itemData, pageData] = await Promise.all([
      api.faq.categories(),
      api.faq.items(),
      api.faq.pageContent().catch(() => ({}) as Record<string, string>),
    ])
    categories.value = Array.isArray(categoryData) ? categoryData : []
    items.value = Array.isArray(itemData) ? itemData : []
    applyPageData((pageData || {}) as Record<string, string>)
  } catch (err: any) {
    itemError.value = err?.message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function loadItems() {
  items.value = await api.faq.items()
}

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

function requestDeleteItem(item: any) {
  deleteTarget.value = item
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.faq.deleteItem(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    pageError.value = '删除失败: ' + err.message
  } finally {
    deleting.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => {})
</script>

<style scoped>
.faq-tabs { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; }
.faq-tab { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.faq-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.faq-page-content { padding: 20px; }
.faq-page-desc { margin: 0 0 14px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.faq-page-content .reset-field { margin-top: 6px; }
.faq-page-readonly { margin: 12px 0 0; color: var(--ink-muted); font-size: 12.5px; }
.editor-wrap { border: 1px solid var(--line-strong); border-radius: var(--r-sm); overflow: hidden; background: #fff; }
.editor-toolbar { border-bottom: 1px solid var(--line); background: var(--surface-solid); }
.editor-body { height: 260px; overflow-y: auto; }
</style>
