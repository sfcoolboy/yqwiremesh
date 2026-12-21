<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <div>
          <h1>{{ isEdit ? '编辑页面' : '新增页面' }}</h1>
          <p class="sub">页面发布后自动出现在 About Us 下拉；可设置图标、摘要、正文与 SEO。</p>
        </div>
        <button class="btn-cancel" @click="goBack">返回列表</button>
      </div>
    </div>

    <div class="page-body">
      <div v-if="loading" class="loading">加载中...</div>
      <template v-else>
        <section class="card">
          <h2>基础信息</h2>
          <div class="grid-2">
            <div class="field">
              <label>页面标题 *</label>
              <input v-model="form.title" maxlength="200" placeholder="如：Certification" />
            </div>
            <div class="field">
              <label>URL Slug</label>
              <input v-model="form.slug" maxlength="120" placeholder="留空自动生成，如 certification" />
            </div>
            <div class="field">
              <label>图标</label>
              <select v-model="form.icon">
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
            </div>
            <div class="field">
              <label>排序</label>
              <input v-model.number="form.sort" type="number" />
            </div>
            <div class="field">
              <label>状态</label>
              <input :value="form.status === 'PUBLISHED' ? '已发布' : '草稿'" disabled />
            </div>
            <div class="field checkbox-field">
              <label><input v-model="form.showInAboutNav" type="checkbox" /> 显示在 About Us 下拉</label>
            </div>
          </div>
          <div class="field">
            <label>页面摘要（标题下方）</label>
            <textarea v-model="form.summary" rows="2" maxlength="500" placeholder="一句话介绍本页内容" />
          </div>
        </section>

        <section class="card">
          <h2>页面正文</h2>
          <div class="editor-wrap">
            <Toolbar class="editor-toolbar" :editor="editorRef" :default-config="toolbarConfig" mode="default" />
            <Editor class="editor-body" v-model="form.contentHtml" :default-config="editorConfig" mode="default" @on-created="handleEditorCreated" />
          </div>
        </section>

        <section class="card">
          <h2>SEO</h2>
          <div class="field"><label>SEO 标题</label><input v-model="form.seoTitle" maxlength="200" placeholder="留空使用页面标题" /></div>
          <div class="field"><label>SEO 描述</label><textarea v-model="form.seoDescription" rows="2" maxlength="500" /></div>
        </section>

        <div v-if="saveError" class="save-error">{{ saveError }}</div>

        <div class="footer-actions">
          <button v-if="isEdit && form.status === 'PUBLISHED'" class="btn-unpublish" :disabled="saving" @click="unpublish">下线</button>
          <button class="btn-cancel" :disabled="saving" @click="save('DRAFT')">保存草稿</button>
          <button class="btn-save" :disabled="saving" @click="save('PUBLISHED')">{{ saving ? '保存中...' : '保存并发布' }}</button>
        </div>
      </template>
    </div>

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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import '@wangeditor/editor/dist/css/style.css'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

const route = useRoute()
const router = useRouter()
const isEdit = computed(() => route.params.id !== undefined)
const loading = ref(true)
const saving = ref(false)
const saveError = ref('')
const dirty = ref(false)
const leaveConfirmVisible = ref(false)
const pendingLeave: { value: string | null } = { value: null }
const editorRef = shallowRef<any>()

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

const toolbarConfig = { excludeKeys: ['group-video'] }
const editorConfig = {
  placeholder: '请输入页面正文，支持图片、表格与富文本排版...',
  MENU_CONF: {
    uploadImage: {
      async customUpload(file: File, insertFn: (url: string, alt?: string, href?: string) => void) {
        try {
          const res = await api.upload.image(file, 'page')
          insertFn(res.url, '', res.url)
        } catch (err: any) {
          alert('图片上传失败: ' + err.message)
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

async function unpublish() {
  if (!isEdit.value) return
  saving.value = true
  try {
    await api.pages.update(Number(route.params.id), { status: 'DRAFT' })
    dirty.value = false
    await router.push('/admin/pages')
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
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 4px; }
.field input, .field textarea, .field select { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; font-family: inherit; }
.field input:disabled { background: #f5f6f8; color: #888; }
.checkbox-field label { display: flex; align-items: center; gap: 8px; font-weight: 400; }
.checkbox-field input { width: auto; }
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
  .header { flex-direction: column; }
  .editor-body { height: 320px; }
}
</style>
