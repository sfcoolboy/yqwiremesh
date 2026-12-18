<template>
  <div class="page">
    <div class="page-header">
      <div class="header"><h1>新闻动态</h1><select v-model="statusFilter" @change="resetPage" class="status-filter"><option value="ALL">全部状态</option><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select><button v-if="canCreate" @click="openModal()" class="btn-add">+ 添加新闻</button></div>
    </div>
    <div class="page-body">
    <div class="list">
      <div v-for="n in pagedNews" :key="n.id" class="news-item">
        <div class="thumb" v-if="n.coverImageUrl" :style="{ backgroundImage: 'url(' + n.coverImageUrl + ')' }" />
        <div class="thumb empty" v-else />
        <div class="info">
          <span class="tag">{{ categoryLabel(n.category) }}</span>
          <span :class="['status-badge', n.status === 'DRAFT' ? 'draft' : 'published']">{{ n.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
          <h4>{{ n.title }}</h4>
          <span class="date">{{ formatDate(n.publishDate) }}</span>
        </div>
        <div class="actions">
          <button v-if="canView" @click="openView(n)" class="btn-edit">查看</button>
          <button v-if="canEdit" @click="openModal(n)" class="btn-edit">编辑</button>
          <button v-if="canEdit" @click="toggleStatus(n)" class="btn-edit">{{ n.status === 'DRAFT' ? '发布' : '下线' }}</button>
          <button v-if="canDelete" @click="requestDelete(n)" class="btn-del">删除</button>
        </div>
      </div>
      <div v-if="!news.length" class="empty">暂无新闻</div>
    </div>
    <PaginationBar :page="page" :pages="pages" :total="news.length" @prev="prevPage" @next="nextPage" />
    </div>
    <div v-if="modalOpen" class="modal-overlay">
      <div class="modal form-modal">
        <div class="modal-header">
          <h2>{{ editing?.id ? '编辑新闻' : '添加新闻' }}</h2>
        </div>
        <div class="modal-body">
        <div class="field"><label>标题 *</label><input v-model="form.title" /></div>
        <div class="field"><label>摘要</label><input v-model="form.summary" /></div>
        <div class="field"><label>分类</label>
          <select v-model="form.category">
            <option value="">请选择...</option>
            <option v-for="c in newsCategories" :key="c.id" :value="c.nameEn">{{ c.nameEn }}</option>
          </select>
        </div>
        <div class="field"><label>作者</label><input v-model="form.author" maxlength="100" placeholder="如：Sophia Zhang" /></div>
        <div class="field"><label>来源</label><input v-model="form.source" placeholder="如：转载自某某网站（选填）" /></div>
        <div class="field"><label>发布日期</label><input v-model="form.publishDate" type="date" /></div>
        <div class="field">
          <label>封面图片</label>
          <input type="file" accept="image/*" @change="onFileSelect" />
          <button class="btn-gallery" @click="openPicker('cover')">从图片库选择</button>
          <ImageUrlInput :loading="coverUrlLoading" @confirm="onCoverUrlConfirm" />
          <img v-if="form.coverImageUrl" :src="form.coverImageUrl" class="preview" />
          <span class="hint-text">建议尺寸 2:1（如 800×400）</span>
        </div>
        <div class="field">
          <label>正文内容</label>
          <div class="editor-wrapper">
            <Toolbar :editor="editorRef" :defaultConfig="toolbarConfig" mode="default" class="editor-toolbar" />
            <Editor
              v-model="form.content"
              :defaultConfig="editorConfig"
              mode="default"
              class="editor-body"
              @onCreated="handleEditorCreated"
            />
          </div>
        <div class="editor-image-tools">
          <button class="btn-gallery" @click="openPicker('content')">从图片库选择</button>
          <ImageUrlInput :loading="contentUrlLoading" @confirm="onContentUrlConfirm" />
        </div>
        </div>
        <div v-if="saveError" class="save-error">{{ saveError }}</div>
        </div>
        <div class="modal-footer">
          <div class="actions">
            <button v-if="editing?.status !== 'PUBLISHED'" @click="save('DRAFT')" class="btn-cancel" :disabled="saving">保存草稿</button>
            <button @click="save('PUBLISHED')" class="btn-save" :disabled="saving">{{ saving ? '保存中...' : (editing?.status === 'PUBLISHED' ? '保存并发布' : '发布') }}</button>
            <button v-if="editing?.status === 'PUBLISHED'" @click="unpublish" class="btn-del" :disabled="saving">下线</button>
            <button @click="modalOpen = false" class="btn-cancel">取消</button>
          </div>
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
      title="新闻详情"
      :fields="viewFields"
      @close="viewTarget = null"
    />
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除新闻"
      :message="`确定要删除新闻「${deleteTarget?.title || ''}」吗？删除后不可恢复。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, shallowRef, onMounted, onBeforeUnmount } from 'vue'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageUrlInput from '../../components/ImageUrlInput.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'

const canView = computed(() => hasPermission('news.view'))
const canCreate = computed(() => hasPermission('news.create'))
const canEdit = computed(() => hasPermission('news.edit'))
const canDelete = computed(() => hasPermission('news.delete'))

const news = ref<any[]>([])
const statusFilter = ref('ALL')
const filteredNews = computed(() =>
  statusFilter.value === 'ALL'
    ? news.value
    : news.value.filter((n: any) => (n.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') === statusFilter.value),
)
const { page, pages, paged: pagedNews, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(filteredNews, 20)
const viewTarget = ref<any>(null)
const viewFields = computed(() => {
  const n = viewTarget.value
  if (!n) return []
  return [
    { label: '标题', value: n.title },
    { label: '状态', value: n.status === 'DRAFT' ? '草稿' : '已发布' },
    { label: '作者', value: n.author || '' },
    { label: '分类', value: categoryLabel(n.category) },
    { label: '发布日期', value: formatDate(n.publishDate) },
    { label: '封面图', value: n.coverImageUrl ? '已上传' : '未上传' },
    { label: '摘要', value: n.summary || '' },
    { label: '正文', value: plainText(n.content).slice(0, 1200) },
  ]
})
function plainText(html: any): string {
  if (!html) return ''
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}
function openView(n: any) {
  viewTarget.value = n
}
const modalOpen = ref(false)
const editing = ref<any>(null)
const saving = ref(false)
const saveError = ref('')
const pickerVisible = ref(false)
const pickerTarget = ref<'cover' | 'content'>('cover')
const coverUrlLoading = ref(false)
const contentUrlLoading = ref(false)
const deleteTarget = ref<any>(null)
const deleting = ref(false)
const newsCategories = ref<any[]>([])
const form = ref({ title: '', status: 'DRAFT', summary: '', category: '', source: '', author: '', publishDate: '', coverImageUrl: '', content: '' })

const editorRef = shallowRef<any>()
const toolbarConfig = { excludeKeys: ['group-video'] }
const editorConfig = {
  placeholder: '请输入新闻正文...',
  MENU_CONF: {
    uploadImage: {
      async customUpload(file: File, insertFn: (url: string, alt?: string, href?: string) => void) {
        try {
          const res = await api.upload.image(file, 'news')
          insertFn(res.url, '', res.url)
        } catch (e: any) {
          alert('图片上传失败: ' + e.message)
        }
      },
    },
  },
}

function handleEditorCreated(editor: any) {
  editorRef.value = editor
}

onBeforeUnmount(() => {
  editorRef.value?.destroy()
})

async function load() {
  news.value = await api.news.adminList()
  resetPage()
  newsCategories.value = await api.categories.listByType('NEWS')
}

function openModal(n?: any) {
  editing.value = n
  form.value = n ? { title: n.title, status: n.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT', summary: n.summary ?? '', category: n.category, source: n.source ?? '', author: n.author ?? '', publishDate: n.publishDate?.slice(0,10) ?? '', coverImageUrl: n.coverImageUrl ?? '', content: n.content ?? '' }
    : { title: '', status: 'DRAFT', summary: '', category: newsCategories.value[0]?.nameEn ?? '', source: '', author: '', publishDate: new Date().toISOString().slice(0,10), coverImageUrl: '', content: '' }
  saveError.value = ''
  modalOpen.value = true
}

async function onFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const res = await api.upload.image(file, 'news')
    form.value.coverImageUrl = res.url
  } catch (err: any) {
    alert('上传失败: ' + err.message)
  }
}

function openPicker(target: 'cover' | 'content') {
  pickerTarget.value = target
  pickerVisible.value = true
}

function onPickImage(url: string) {
  if (pickerTarget.value === 'content') {
    try {
      editorRef.value?.focus()
      // wangEditor v5 无 insertImage，使用 dangerouslyInsertHtml 插入 <img> 标签
      editorRef.value?.dangerouslyInsertHtml('<img src="' + url + '" alt="" href="' + url + '" />')
    } catch (err: any) {
      alert('插入图片失败: ' + err.message)
    }
  } else {
    form.value.coverImageUrl = url
  }
  pickerVisible.value = false
}

async function onCoverUrlConfirm(url: string) {
  coverUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'news')
    form.value.coverImageUrl = res.url
  } catch (err: any) {
    alert('添加失败: ' + err.message)
  } finally {
    coverUrlLoading.value = false
  }
}

async function onContentUrlConfirm(url: string) {
  contentUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'news')
    try {
      // URL 输入框会抢占编辑器焦点，插入前先恢复编辑器选区
      editorRef.value?.focus()
      // wangEditor v5 无 insertImage，使用 dangerouslyInsertHtml 插入 <img> 标签
      editorRef.value?.dangerouslyInsertHtml('<img src="' + res.url + '" alt="" href="' + res.url + '" />')
    } catch (err: any) {
      alert('插入图片失败: ' + err.message)
    }
  } catch (err: any) {
    alert('添加失败: ' + err.message)
  } finally {
    contentUrlLoading.value = false
  }
}

async function save(status: 'DRAFT' | 'PUBLISHED' = 'PUBLISHED') {
  saving.value = true
  saveError.value = ''
  try {
    const payload = { ...form.value, status, publishDate: form.value.publishDate + 'T00:00:00' }
    if (editing.value?.id) await api.news.update(editing.value.id, payload)
    else await api.news.create(payload)
    modalOpen.value = false
    await load()

    if (status === 'PUBLISHED') alert('已保存。网站将在约 2-10 分钟内自动更新。')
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
    await api.news.update(editing.value.id, { status: 'DRAFT' })
    modalOpen.value = false
    await load()
  } catch (err: any) {
    saveError.value = '下线失败: ' + err.message
  } finally {
    saving.value = false
  }
}

async function toggleStatus(n: any) {
  const next = n.status === 'DRAFT' ? 'PUBLISHED' : 'DRAFT'
  try {
    await api.news.update(n.id, { status: next })
    await load()
    if (next === 'PUBLISHED') alert('已发布。网站将在约 2-10 分钟内自动更新。')
  } catch (err: any) {
    alert('操作失败: ' + err.message)
  }
}

function requestDelete(n: any) {
  deleteTarget.value = n
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.news.delete(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    alert('删除失败: ' + err.message)
  } finally {
    deleting.value = false
  }
}

function formatDate(d: string) { return new Date(d).toLocaleDateString('zh-CN') }
function categoryLabel(c: string) {
  return c || '未分类'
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
.list { display: flex; flex-direction: column; gap: 10px; }
.news-item { display: flex; align-items: center; gap: 12px; background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 12px; }
.thumb { width: 80px; height: 50px; background: var(--yq-gray-200); background-size: cover; background-position: center; border-radius: 4px; flex-shrink: 0; }
.thumb.empty { background: repeating-linear-gradient(45deg, var(--yq-gray-100), var(--yq-gray-100) 10px, var(--yq-gray-200) 10px, var(--yq-gray-200) 20px); }
.info { flex: 1; }
.tag { font-size: 11px; text-transform: uppercase; color: var(--yq-red); font-weight: 600; }
.info h4 { font-size: 14px; margin: 4px 0; }
.date { font-size: 12px; color: #999; }
.actions { display: flex; gap: 6px; }
.btn-edit, .btn-del { padding: 4px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; }
.btn-del { color: red; border-color: #fcc; }
.empty { text-align: center; color: #999; padding: 20px; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 100; display: flex; align-items: center; justify-content: center; }
.modal { background: #fff; padding: 24px; border-radius: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15); width: 520px; max-width: 90vw; max-height: 90vh; overflow-y: auto; }
.modal h2 { margin-bottom: 16px; }
.form-modal {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 32px);
  overflow: visible;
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
.preview { width: 120px; height: 80px; object-fit: cover; border-radius: 4px; margin-top: 8px; border: 1px solid #ddd; }
.editor-wrapper { border: 1px solid var(--yq-gray-200); border-radius: 4px; overflow: hidden; }
.editor-toolbar { border-bottom: 1px solid var(--yq-gray-200); }
.editor-body { height: 320px; overflow-y: auto; }
.editor-image-tools { margin-top: 8px; }
.save-error { color: red; font-size: 13px; margin-bottom: 12px; }
.actions { display: flex; gap: 8px; margin-top: 16px; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.status-filter { margin-left: 12px; padding: 6px 10px; border: 1px solid #d9e1ea; border-radius: 4px; font-size: 13px; }
.status-badge { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 10px; font-size: 12px; }
.status-badge.published { background: #e8f5e9; color: #2e7d32; }
.status-badge.draft { background: #fff3e0; color: #b26a00; }
.btn-cancel { background: var(--yq-gray-200); border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.hint-text { font-size: 12px; color: #999; margin-top: 4px; display: block; }
</style>
