<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <div>
          <h1>{{ isEdit ? '编辑新闻' : '添加新闻' }}</h1>
          <p class="sub">新闻基础信息、封面与正文；正文支持批量图片与富文本排版。</p>
        </div>
        <div class="head-actions">
          <button class="btn-cancel" @click="goBack">返回列表</button>
        </div>
      </div>
    </div>

    <div class="page-body">
      <div v-if="loading" class="loading">加载中...</div>
      <template v-else>
        <section class="card">
          <h2>基础信息</h2>
          <div class="grid-2">
            <div class="field span-2">
              <label>标题 *</label>
              <input v-model="form.title" maxlength="200" placeholder="请输入新闻标题" />
            </div>
            <div class="field span-2">
              <label>摘要</label>
              <input v-model="form.summary" maxlength="500" placeholder="列表页展示的一句话摘要" />
            </div>
            <div class="field">
              <label>分类</label>
              <select v-model="form.category">
                <option value="">请选择...</option>
                <option v-for="c in categories" :key="c.id" :value="c.nameEn">{{ c.nameEn }}</option>
              </select>
            </div>
            <div class="field">
              <label>发布日期</label>
              <input v-model="form.publishDate" type="date" />
            </div>
            <div class="field">
              <label>作者</label>
              <input v-model="form.author" maxlength="100" placeholder="如：Sophia Zhang" />
            </div>
            <div class="field">
              <label>来源</label>
              <input v-model="form.source" maxlength="200" placeholder="如：转载自某某网站（选填）" />
            </div>
            <div class="field">
              <label>状态</label>
              <input :value="form.status === 'PUBLISHED' ? '已发布' : '草稿'" disabled />
            </div>
          </div>
        </section>

        <section class="card">
          <h2>封面图片</h2>
          <div class="image-row">
            <input type="file" accept="image/*" :disabled="uploadingCover" @change="onFileSelect" />
            <button class="btn-cancel" :disabled="uploadingCover" @click="openPicker('cover')">从图片库选择</button>
            <ImageUrlInput :loading="coverUrlLoading" @confirm="onCoverUrlConfirm" />
          </div>
          <p class="hint">建议 16:9（如 1280×720），前台铺满裁切，主体请居中。</p>
          <img v-if="form.coverImageUrl" :src="form.coverImageUrl" class="cover-preview" alt="新闻封面" />
        </section>

        <section class="card">
          <div class="card-head">
            <h2>正文内容</h2>
            <div class="head-actions">
              <button class="btn-cancel" @click="openPicker('content')">从图片库选择</button>
              <ImageUrlInput :loading="contentUrlLoading" @confirm="onContentUrlConfirm" />
            </div>
          </div>
          <div class="editor-wrap">
            <Toolbar class="editor-toolbar" :editor="editorRef" :default-config="toolbarConfig" mode="default" />
            <Editor
              class="editor-body"
              v-model="form.content"
              :default-config="editorConfig"
              mode="default"
              @on-created="handleEditorCreated"
            />
          </div>
        </section>

        <div v-if="saveError" class="save-error">{{ saveError }}</div>

        <div class="footer-actions">
          <button
            v-if="isEdit && form.status === 'PUBLISHED'"
            class="btn-unpublish"
            :disabled="saving"
            @click="unpublish"
          >下线</button>
          <button class="btn-cancel" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button class="btn-save" :disabled="saving || uploadingCover || coverUrlLoading" @click="save('PUBLISHED')">
            {{ saving ? '保存中...' : '保存并发布' }}
          </button>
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
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, nextTick } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { api } from '../../api'
import ImagePicker from '../../components/ImagePicker.vue'
import ImageUrlInput from '../../components/ImageUrlInput.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

const route = useRoute()
const router = useRouter()
const isEdit = computed(() => route.params.id !== undefined)
const loading = ref(true)
const saving = ref(false)
const saveError = ref('')
const categories = ref<any[]>([])
const dirty = ref(false)
const leaveConfirmVisible = ref(false)
const pendingLeave: { value: string | null } = { value: null }
const pickerVisible = ref(false)
const pickerTarget = ref<'cover' | 'content'>('cover')
const uploadingCover = ref(false)
const coverUrlLoading = ref(false)
const contentUrlLoading = ref(false)

const form = ref({
  title: '',
  status: 'DRAFT',
  summary: '',
  category: '',
  source: '',
  author: '',
  publishDate: '',
  coverImageUrl: '',
  content: '',
})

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
        summary: news.summary || '',
        category: news.category || '',
        source: news.source || '',
        author: news.author || '',
        publishDate: news.publishDate ? String(news.publishDate).slice(0, 10) : today(),
        coverImageUrl: news.coverImageUrl || '',
        content: news.content || '',
      }
    } else {
      form.value = {
        title: '', status: 'DRAFT', summary: '', category: categories.value[0]?.nameEn || '',
        source: '', author: '', publishDate: today(), coverImageUrl: '', content: '',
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

async function onFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploadingCover.value = true
  try {
    const res = await api.upload.image(file, 'news')
    form.value.coverImageUrl = res.url
  } catch (err: any) {
    alert('上传失败: ' + err.message)
  } finally {
    uploadingCover.value = false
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
    editorRef.value?.focus()
    editorRef.value?.dangerouslyInsertHtml('<img src="' + res.url + '" alt="" href="' + res.url + '" />')
  } catch (err: any) {
    alert('添加失败: ' + err.message)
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
  saving.value = true
  try {
    const payload = {
      ...form.value,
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

async function unpublish() {
  if (!isEdit.value) return
  saving.value = true
  try {
    await api.news.update(Number(route.params.id), { status: 'DRAFT' })
    dirty.value = false
    await router.push('/admin/news')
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
  editorRef.value?.destroy()
})
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
h1 { font-size: 22px; margin: 0 0 4px; }
.sub { font-size: 12px; color: #7a8699; margin: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 40px; }
.loading { padding: 40px; text-align: center; color: #888; }
.card { background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 18px 20px; margin-bottom: 16px; }
.card h2 { font-size: 16px; margin: 0 0 12px; color: #2b3440; }
.card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 12px; }
.card-head h2 { margin: 0; }
.head-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
.grid-2 .span-2 { grid-column: 1 / -1; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 4px; }
.field input, .field textarea, .field select { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; font-family: inherit; }
.field input:disabled { background: #f5f6f8; color: #888; }
.hint { font-size: 12px; color: #888; margin: 0 0 10px; }
.image-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 8px; }
.cover-preview { width: 280px; max-width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border: 1px solid var(--yq-gray-200); background: #fafafa; }
.btn-cancel { background: #fff; color: #555; border: 1px solid var(--yq-gray-200); padding: 7px 14px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-unpublish { background: #fff; color: #c0392b; border: 1px solid #f3c2c2; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-save:disabled, .btn-cancel:disabled, .btn-unpublish:disabled { opacity: 0.6; cursor: not-allowed; }
.editor-wrap { border: 1px solid var(--yq-gray-200); border-radius: 4px; overflow: hidden; }
.editor-toolbar { border-bottom: 1px solid var(--yq-gray-200); }
.editor-body { height: 420px; overflow-y: auto; }
.save-error { color: #c62828; font-size: 13px; margin-bottom: 12px; }
.footer-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 8px 0 0; }
@media (max-width: 900px) {
  .page-body { padding: 12px; }
  .grid-2 { grid-template-columns: 1fr; }
  .grid-2 .span-2 { grid-column: auto; }
  .header { flex-direction: column; }
  .editor-body { height: 320px; }
}
</style>
