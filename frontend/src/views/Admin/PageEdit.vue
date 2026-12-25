<template>
  <div class="a-page">
    <PageHeader :title="isEdit ? '编辑页面' : '新增页面'" desc="页面发布后自动出现在 About Us 下拉；可设置图标、摘要、正文与 SEO">
      <button type="button" class="a-btn a-btn-secondary" @click="goBack">返回列表</button>
    </PageHeader>

    <div class="a-stack">
      <div v-if="loading"><EmptyState title="加载中…" desc="正在读取页面资料" /></div>
      <template v-else>
        <Panel title="基础信息">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">页面标题 <span class="req">*</span></span>
              <input v-model="form.title" class="a-input" maxlength="200" placeholder="如：Certification" />
            </label>
            <label class="a-field">
              <span class="a-field-label">URL Slug</span>
              <input v-model="form.slug" class="a-input" maxlength="120" placeholder="留空自动生成，如 certification" />
            </label>
            <label class="a-field">
              <span class="a-field-label">图标</span>
              <select v-model="form.icon" class="a-select">
                <option value="">无</option>
                <option value="company">Company</option>
                <option value="news">News</option>
                <option value="contact">Contact</option>
                <option value="faq">FAQ</option>
                <option value="certification">Certification</option>
                <option value="datasheet">Datasheet</option>
                <option value="exhibition">Exhibition</option>
                <option value="page">Page</option>
                <option value="cable">Cable</option>
                <option value="member">Steel Member</option>
                <option value="accessory">Accessory</option>
              </select>
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="form.sort" class="a-input" type="number" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <input :value="form.status === 'PUBLISHED' ? '已发布' : '草稿'" class="a-input" disabled />
            </label>
            <label class="a-field a-check">
              <input v-model="form.showInAboutNav" type="checkbox" />
              <span>显示在 About Us 下拉</span>
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">页面摘要（标题下方）</span>
              <textarea v-model="form.summary" class="a-textarea" rows="2" maxlength="500" placeholder="一句话介绍本页内容" />
            </label>
          </div>
        </Panel>

        <Panel title="页面正文">
          <template #tools>
            <ImageActions :uploading="contentUploading" :url-loading="contentUrlLoading" @file="onContentFile" @picker="pickerVisible = true" @url="onContentUrlConfirm" />
          </template>
          <RichTextEditor ref="editorRef" v-model="form.contentHtml" placeholder="请输入页面正文…" @image="pickerVisible = true" />
        </Panel>

        <Panel title="SEO">
          <div class="a-form-grid">
            <label class="a-field is-wide">
              <span class="a-field-label">SEO 标题</span>
              <input v-model="form.seoTitle" class="a-input" maxlength="200" placeholder="留空使用页面标题" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">SEO 描述</span>
              <textarea v-model="form.seoDescription" class="a-textarea" rows="2" maxlength="500" />
            </label>
          </div>
        </Panel>

        <div v-if="saveError" class="save-error" role="alert">{{ saveError }}</div>

        <div class="footer-actions">
          <button v-if="isEdit && form.status === 'PUBLISHED'" type="button" class="a-btn a-btn-secondary is-danger" :disabled="saving" @click="requestOffline">下线</button>
          <button v-if="form.status !== 'PUBLISHED'" type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save('PUBLISHED')">{{ saving ? '保存中…' : (form.status === 'PUBLISHED' ? '保存并更新' : '保存并发布') }}</button>
        </div>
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
      title="下线页面"
      :message="offlineMessage"
      confirm-text="确认下线"
      :loading="saving"
      @cancel="offlineConfirmVisible = false"
      @confirm="confirmOffline"
    />
  </div>
</template>


<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageActions from '../../components/Admin/ImageActions.vue'
import RichTextEditor from '../../components/Admin/RichTextEditor.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

const route = useRoute()
const router = useRouter()
const isEdit = computed(() => route.params.id !== undefined)
const loading = ref(true)
const saving = ref(false)
const saveError = ref('')
const dirty = ref(false)
const leaveConfirmVisible = ref(false)
const offlineConfirmVisible = ref(false)
const pendingLeave: { value: string | null } = { value: null }
const offlineMessage = computed(() => {
  const base = `确定下线页面「${form.value.title || '未命名页面'}」吗？下线后前台 About 导航与页面将不再展示；正文会保留；网站约 2–10 分钟后更新。`
  return dirty.value
    ? `当前有未保存的修改，下线将放弃这些修改。\n\n${base}`
    : base
})
const form = ref({
  title: '',
  slug: '',
  icon: 'page',
  summary: '',
  contentHtml: '',
  seoTitle: '',
  seoDescription: '',
  sort: 0,
  showInAboutNav: true,
  status: 'DRAFT',
})

const editorRef = ref<{ insertImage: (url: string) => void } | null>(null)
const pickerVisible = ref(false)
const contentUploading = ref(false)
const contentUrlLoading = ref(false)

watch(form, () => {
  if (!loading.value) dirty.value = true
}, { deep: true })

async function load() {
  loading.value = true
  saveError.value = ''
  try {
    if (isEdit.value) {
      const list = await api.pages.adminList()
      const page = list.find((item: any) => String(item.id) === String(route.params.id))
      if (!page) { saveError.value = '页面不存在或已删除'; return }
      form.value = {
        title: page.title || '',
        slug: page.slug || '',
        icon: page.icon || 'page',
        summary: page.summary || '',
        contentHtml: page.contentHtml || '',
        seoTitle: page.seoTitle || '',
        seoDescription: page.seoDescription || '',
        sort: page.sort || 0,
        showInAboutNav: page.showInAboutNav !== false,
        status: page.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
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

function onPickImage(url: string) {
  editorRef.value?.insertImage(url)
  dirty.value = true
  pickerVisible.value = false
}

async function onContentFile(file: File) {
  if (!file) return
  contentUploading.value = true
  try {
    const res = await api.upload.image(file, 'page')
    editorRef.value?.insertImage(res.url)
    dirty.value = true
  } catch (err: any) {
    saveError.value = '正文图片上传失败：' + err.message
  } finally {
    contentUploading.value = false
  }
}

async function onContentUrlConfirm(url: string) {
  contentUrlLoading.value = true
  try {
    const res = await api.upload.imageByUrl(url, 'page')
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
  if (!form.value.title.trim()) { saveError.value = '请填写页面标题'; return }
  saving.value = true
  try {
    const payload = { ...form.value, status }
    if (isEdit.value) await api.pages.update(Number(route.params.id), payload)
    else await api.pages.create(payload)
    dirty.value = false
    await router.push('/admin/pages')
  } catch (err: any) {
    saveError.value = '保存失败：' + err.message
  } finally { saving.value = false }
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
    await api.pages.update(Number(route.params.id), { status: 'DRAFT' })
    dirty.value = false
    offlineConfirmVisible.value = false
    await router.push({ path: '/admin/pages', query: { notice: 'offline' } })
  } catch (err: any) {
    saveError.value = '下线失败：' + err.message
  } finally { saving.value = false }
}

function goBack() {
  if (dirty.value) {
    pendingLeave.value = '/admin/pages'
    leaveConfirmVisible.value = true
    return
  }
  router.push('/admin/pages')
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
.footer-actions { position: sticky; bottom: -24px; margin: 0 -24px -24px; padding: 12px 24px; display: flex; justify-content: flex-end; gap: 8px; background: rgba(247,247,245,.94); border-top: 1px solid var(--line); backdrop-filter: blur(10px); }
.save-error { color: var(--red); background: var(--red-soft); border: 1px solid #f0c8c6; border-radius: var(--r-sm); padding: 10px 12px; font-size: 12.5px; }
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
@media (max-width: 700px) { .footer-actions { bottom: -12px; margin: 0 -12px -12px; padding: 10px 12px; } }

.a-check { display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: 8px; padding-top: 22px; font-size: 12.5px; color: var(--ink-2); }
.a-check input { width: 16px; height: 16px; accent-color: var(--blue); }
</style>
