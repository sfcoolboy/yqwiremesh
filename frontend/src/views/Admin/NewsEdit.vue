<template>
  <div class="a-page has-action-bar">
    <PageHeader :title="isEdit ? '编辑新闻' : '添加新闻'" desc="新闻基础信息、封面与正文；正文支持批量图片与富文本排版">
      <button type="button" class="a-btn a-btn-secondary" @click="goBack">返回列表</button>
    </PageHeader>

    <div class="a-stack">
      <div v-if="loading"><EmptyState title="加载中…" desc="正在读取新闻资料" /></div>
      <template v-else>
        <Panel title="基础信息">
          <div class="a-form-grid">
            <label class="a-field is-wide">
              <span class="a-field-label">标题 <span class="req">*</span></span>
              <input v-model="form.title" class="a-input" maxlength="200" placeholder="请输入新闻标题" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">摘要</span>
              <input v-model="form.summary" class="a-input" maxlength="500" placeholder="列表页展示的一句话摘要" />
            </label>
            <label class="a-field">
              <span class="a-field-label">分类</span>
              <select v-model="form.category" class="a-select">
                <option value="">请选择...</option>
                <option v-for="c in categories" :key="c.id" :value="c.nameEn">{{ c.nameEn }}</option>
              </select>
            </label>
            <label class="a-field">
              <span class="a-field-label">发布日期</span>
              <input v-model="form.publishDate" class="a-input" type="date" />
            </label>
            <label class="a-field">
              <span class="a-field-label">作者</span>
              <input v-model="form.author" class="a-input" maxlength="100" placeholder="如：Sophia Zhang" />
            </label>
            <label class="a-field">
              <span class="a-field-label">来源</span>
              <input v-model="form.source" class="a-input" maxlength="200" placeholder="如：转载自某某网站（选填）" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <input :value="form.status === 'PUBLISHED' ? '已发布' : (form.publishedAt ? '已下线' : '草稿')" class="a-input" disabled />
            </label>
            <label class="a-field hot-check-field">
              <span class="a-field-label">设为热点</span>
              <span class="hot-check-row">
                <input v-model="form.isHot" type="checkbox" class="a-checkbox" :disabled="!canEdit" />
                <span class="hot-check-text">在 News 页 Popular Posts 中展示</span>
              </span>
            </label>
            <label class="a-field">
              <span class="a-field-label">热点排序</span>
              <input v-model="form.hotSort" class="a-input" type="number" min="0" step="1" :disabled="!canEdit" />
              <small class="a-field-hint">热点用于 News 页 Popular Posts，值越小越靠前；相同排序按发布时间倒序。仅 news.edit 权限可修改。</small>
            </label>
          </div>
        </Panel>

        <Panel title="封面图片">
          <ImageActions :uploading="uploadingCover" :url-loading="coverUrlLoading" @file="onFileSelect" @picker="openPicker('cover')" @url="onCoverUrlConfirm" />
          <p class="hint">建议 16:9（如 1280×720），前台铺满裁切，主体请居中。</p>
          <img v-if="form.coverImageUrl" :src="form.coverImageUrl" class="cover-preview" alt="新闻封面" />
        </Panel>

        <Panel title="正文内容">
          <template #tools>
            <ImageActions :uploading="contentUploading" :url-loading="contentUrlLoading" @file="onContentFile" @picker="openPicker('content')" @url="onContentUrlConfirm" />
          </template>
          <RichTextEditor ref="editorRef" v-model="form.content" placeholder="请输入新闻正文…" @image="openPicker('content')" />
        </Panel>

        <div v-if="saveError" class="save-error" role="alert">{{ saveError }}</div>
      </template>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
    <ConfirmDialog
      :visible="leaveConfirmVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />
    <ConfirmDialog
      :visible="offlineConfirmVisible"
      title="下线新闻"
      :message="offlineMessage"
      confirm-text="确认下线"
      :loading="saving"
      @cancel="offlineConfirmVisible = false"
      @confirm="confirmOffline"
    />

    <AdminActionBar v-if="!loading">
      <button v-if="isEdit && form.status === 'PUBLISHED'" type="button" class="a-btn a-btn-secondary is-danger" :disabled="saving" @click="requestOffline">下线</button>
      <button v-if="form.status !== 'PUBLISHED'" type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
      <button type="button" class="a-btn a-btn-primary" :disabled="saving || uploadingCover || coverUrlLoading" @click="save('PUBLISHED')">{{ saving ? '保存中…' : (form.status === 'PUBLISHED' ? '保存并更新' : '保存并发布') }}</button>
    </AdminActionBar>
  </div>
</template>


<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageActions from '../../components/Admin/ImageActions.vue'
import RichTextEditor from '../../components/Admin/RichTextEditor.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import { hasPermission } from '../../utils/auth'

const route = useRoute()
const router = useRouter()
const canEdit = computed(() => hasPermission('news.edit'))
const isEdit = computed(() => route.params.id !== undefined)
const loading = ref(true)
const saving = ref(false)
const saveError = ref('')
const categories = ref<any[]>([])
const dirty = ref(false)
const leaveConfirmVisible = ref(false)
const offlineConfirmVisible = ref(false)
const pendingLeave: { value: string | null } = { value: null }
const offlineMessage = computed(() => {
  const base = `确定下线新闻「${form.value.title || '未命名新闻'}」吗？下线后前台新闻列表与详情页将不再展示；正文和封面会保留；网站约 2–10 分钟后更新。`
  return dirty.value
    ? `当前有未保存的修改，下线将放弃这些修改。\n\n${base}`
    : base
})
const pickerVisible = ref(false)
const pickerTarget = ref<'cover' | 'content'>('cover')
const uploadingCover = ref(false)
const coverUrlLoading = ref(false)
const contentUploading = ref(false)
const contentUrlLoading = ref(false)

const form = ref({
  title: '',
  status: 'DRAFT',
  publishedAt: '',
  summary: '',
  category: '',
  source: '',
  author: '',
  publishDate: '',
  coverImageUrl: '',
  content: '',
  isHot: false,
  hotSort: 0 as number | string,
})

const editorRef = ref<{ insertImage: (url: string) => void } | null>(null)
watch(form, () => {
  if (!loading.value) dirty.value = true
}, { deep: true })

async function load() {
  loading.value = true
  saveError.value = ''
  try {
    categories.value = await api.categories.listByType('NEWS')
    if (isEdit.value) {
      const list = await api.news.adminList()
      const news = list.find((item: any) => String(item.id) === String(route.params.id))
      if (!news) {
        saveError.value = '新闻不存在或已删除'
        return
      }
      form.value = {
        title: news.title || '',
        status: news.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
        publishedAt: news.publishedAt || '',
        summary: news.summary || '',
        category: news.category || '',
        source: news.source || '',
        author: news.author || '',
        publishDate: news.publishDate ? String(news.publishDate).slice(0, 10) : today(),
        coverImageUrl: news.coverImageUrl || '',
        content: news.content || '',
        isHot: Boolean(news.isHot),
        hotSort: Number.isFinite(Number(news.hotSort)) ? Number(news.hotSort) : 0,
      }
    } else {
      form.value = {
        title: '', status: 'DRAFT', publishedAt: '', summary: '', category: categories.value[0]?.nameEn || '',
        source: '', author: '', publishDate: today(), coverImageUrl: '', content: '', isHot: false, hotSort: 0,
      }
    }
  } catch (err: any) {
    saveError.value = '加载失败：' + err.message
  } finally {
    loading.value = false
    await nextTick()
    dirty.value = false
  }
}

function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

async function onFileSelect(file: File) {
  if (!file) return
  uploadingCover.value = true
  try {
    const res = await api.upload.image(file, 'news')
    form.value.coverImageUrl = res.url
  } catch (err: any) {
    saveError.value = '上传失败：' + err.message
  } finally {
    uploadingCover.value = false
  }
}

async function onContentFile(file: File) {
  if (!file) return
  contentUploading.value = true
  try {
    const res = await api.upload.image(file, 'news')
    editorRef.value?.insertImage(res.url)
    dirty.value = true
  } catch (err: any) {
    saveError.value = '正文图片上传失败：' + err.message
  } finally {
    contentUploading.value = false
  }
}

function openPicker(target: 'cover' | 'content') {
  pickerTarget.value = target
  pickerVisible.value = true
}

function onPickImage(url: string) {
  if (pickerTarget.value === 'content') {
    editorRef.value?.insertImage(url)
    dirty.value = true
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
    editorRef.value?.insertImage(res.url)
    dirty.value = true
  } catch (err: any) {
    saveError.value = '正文图片添加失败：' + err.message
  } finally {
    contentUrlLoading.value = false
  }
}

async function save(status: 'DRAFT' | 'PUBLISHED') {
  saveError.value = ''
  if (!form.value.title.trim()) {
    saveError.value = '请填写新闻标题'
    return
  }
  const hotSortRaw = String(form.value.hotSort ?? '').trim()
  const hotSortNum = Number(hotSortRaw)
  if (!hotSortRaw) {
    saveError.value = '请填写热点排序（非负整数，默认 0）'
    return
  }
  if (!Number.isInteger(hotSortNum) || hotSortNum < 0) {
    saveError.value = '热点排序必须为非负整数'
    return
  }
  saving.value = true
  try {
    const payload = {
      ...form.value,
      isHot: Boolean(form.value.isHot),
      hotSort: hotSortNum,
      status,
      publishDate: (form.value.publishDate || today()) + 'T00:00:00',
    }
    if (isEdit.value) await api.news.update(Number(route.params.id), payload)
    else await api.news.create(payload)
    dirty.value = false
    if (status === 'PUBLISHED') alert('已保存。网站将在约 2-10 分钟内自动更新。')
    await router.push('/admin/news')
  } catch (err: any) {
    saveError.value = '保存失败：' + err.message
  } finally {
    saving.value = false
  }
}

function requestOffline() {
  if (!isEdit.value) return
  offlineConfirmVisible.value = true
}

async function confirmOffline() {
  if (!isEdit.value) return
  saving.value = true
  saveError.value = ''
  try {
    await api.news.update(Number(route.params.id), { status: 'DRAFT' })
    dirty.value = false
    offlineConfirmVisible.value = false
    await router.push({ path: '/admin/news', query: { notice: 'offline' } })
  } catch (err: any) {
    saveError.value = '下线失败：' + err.message
  } finally {
    saving.value = false
  }
}

function goBack() {
  if (dirty.value) {
    pendingLeave.value = '/admin/news'
    leaveConfirmVisible.value = true
    return
  }
  router.push('/admin/news')
}

function cancelLeave() {
  leaveConfirmVisible.value = false
  pendingLeave.value = null
}

function confirmLeave() {
  dirty.value = false
  leaveConfirmVisible.value = false
  if (pendingLeave.value) router.push(pendingLeave.value)
}

onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  pendingLeave.value = to.fullPath
  leaveConfirmVisible.value = true
  return false
})

function beforeUnload(e: BeforeUnloadEvent) {
  if (!dirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(() => {
  load()
  window.addEventListener('beforeunload', beforeUnload)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
.editor-wrap { border: 1px solid var(--line-strong); border-radius: var(--r-sm); overflow: hidden; background: #fff; }
.editor-toolbar { border-bottom: 1px solid var(--line); background: var(--surface-solid); }
.editor-body { height: clamp(480px, 60vh, 720px); min-height: 480px; overflow-y: auto; }
.image-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.image-row input[type=file] { font-size: 12px; color: var(--ink-muted); max-width: 220px; }
.hint { font-size: 12px; color: var(--ink-muted); margin: 8px 0 0; }
.preview { width: 120px; height: 120px; object-fit: cover; border-radius: var(--r-sm); border: 1px solid var(--line); display: block; margin-top: 10px; }
.cover-preview { width: 260px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: var(--r-sm); border: 1px solid var(--line); display: block; margin-top: 10px; }

.save-error { color: var(--red); background: var(--red-soft); border: 1px solid #f0c8c6; border-radius: var(--r-sm); padding: 10px 12px; font-size: 12.5px; }
.hot-check-row { display: flex; align-items: center; gap: 8px; height: 36px; }
.hot-check-text { font-size: 12.5px; color: var(--ink-muted); }
.a-form-grid .is-wide { grid-column: 1 / -1; }
.spec-table { width: 100%; border-collapse: collapse; }
.spec-table th { text-align: left; padding: 8px 10px; font-size: 10.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-muted); border-bottom: 1px solid var(--line-strong); }
.spec-table td { padding: 6px 8px; border-bottom: 1px solid var(--line); }
.spec-table tr:last-child td { border-bottom: none; }
.spec-table .a-input { height: 30px; font-size: 12.5px; }
.row-actions { display: flex; gap: 4px; }
.row-actions button { width: 28px; height: 28px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: #fff; cursor: pointer; font-size: 12px; color: var(--ink); }
.row-actions button:disabled { opacity: .4; cursor: not-allowed; }
.row-actions button.danger { color: var(--red); border-color: #f0c8c6; }

</style>
