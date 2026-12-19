<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <div class="title-row">
          <h1>资料库</h1>
          <span class="subtitle">上传 Markdown 文件，图片自动归入「所有图片 → 资料库」</span>
        </div>
        <button v-if="canCreate" class="btn-add" :disabled="uploading" @click="pickFolder">
          {{ uploading ? `上传中 ${uploadDone}/${uploadTotal}` : '+ 上传文件夹' }}
        </button>
      </div>
      <div class="toolbar">
        <input
          v-model.trim="keyword"
          class="search-input"
          placeholder="按文件名搜索"
          @keyup.enter="query"
        />
        <button class="btn-query" @click="query">查询</button>
        <button class="btn-reset" @click="resetQuery">重置</button>
      </div>
    </div>

    <div class="page-body">
      <div v-if="errorMsg" class="error-bar">{{ errorMsg }}</div>
      <div v-if="successMsg" class="success-bar">{{ successMsg }}</div>

      <div v-if="!records.length" class="empty">暂无资料，点击右上角上传文件夹</div>

      <div v-else class="book-grid">
        <div
          v-for="doc in records"
          :key="doc.id"
          class="book-card"
          @click="openDoc(doc)"
        >
          <span class="doc-no">No.{{ padNo(doc.seqNo) }}</span>
          <div class="book-cover">
            <span class="book-spine"></span>
            <span class="book-title">{{ doc.fileName }}</span>
          </div>
          <div class="book-body">
            <span class="book-size">{{ formatSize(doc.fileSize) }}</span>
            <span class="book-time">{{ formatDateTime(doc.createTime) }}</span>
          </div>
          <div v-if="canDownload || canDelete" class="card-actions">
            <button
              v-if="canDownload"
              class="btn-download"
              :disabled="downloadingId !== null"
              @click.stop="downloadDoc(doc)"
            >
              {{ downloadingId === doc.id ? '下载中...' : '下载' }}
            </button>
            <button
              v-if="canDelete"
              class="btn-del"
              @click.stop="requestDelete(doc)"
            >
              删除
            </button>
          </div>
        </div>
      </div>

      <PaginationBar
        :page="page"
        :pages="pages"
        :total="total"
        @prev="prevPage"
        @next="nextPage"
      />
    </div>

    <input
      ref="folderInput"
      type="file"
      webkitdirectory
      directory
      multiple
      style="display: none"
      @change="onFolderSelect"
    />

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除资料"
      :message="`确定要删除资料「No.${deleteTarget ? padNo(deleteTarget.seqNo) : '---'} · ${deleteTarget?.fileName || ''}」吗？删除后编号不回收，图片仍保留在图片库中、仅不再被该资料引用。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { hasPermission } from '../../utils/auth'
import { api } from '../../api'
import { saveBlob } from '../../utils/download'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PaginationBar from '../../components/PaginationBar.vue'

const PAGE_SIZE = 20
const MAX_MARKDOWN_SIZE = 5 * 1024 * 1024
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif']

interface DocumentItem {
  id: number
  fileName: string
  storedPath: string
  fileSize: number
  createTime: string
  seqNo?: number
}

const router = useRouter()
const canCreate = computed(() => hasPermission('docs.create'))
const canDelete = computed(() => hasPermission('docs.delete'))
const canDownload = computed(() => hasPermission('docs.download'))

const records = ref<DocumentItem[]>([])
const page = ref(1)
const pages = ref(1)
const total = ref(0)
const keyword = ref('')

const errorMsg = ref('')
const successMsg = ref('')
const uploading = ref(false)
const uploadDone = ref(0)
const uploadTotal = ref(0)
const folderInput = ref<HTMLInputElement | null>(null)

const deleteTarget = ref<DocumentItem | null>(null)
const deleting = ref(false)
const downloadingId = ref<number | null>(null)

function padNo(seqNo?: number): string {
  return seqNo ? String(seqNo).padStart(3, '0') : '---'
}

function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return '0 KB'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

function formatDateTime(value: string): string {
  if (!value) return ''
  return value.slice(0, 16).replace('T', ' ')
}

async function load() {
  errorMsg.value = ''
  try {
    const data = await api.docs.list({
      page: page.value,
      size: PAGE_SIZE,
      keyword: keyword.value || undefined,
    })
    records.value = data.records || []
    total.value = data.total || 0
    pages.value = Math.max(1, data.pages || 1)
  } catch (e: any) {
    errorMsg.value = '加载资料库失败：' + e.message
  }
}

function query() {
  page.value = 1
  load()
}

function resetQuery() {
  keyword.value = ''
  page.value = 1
  load()
}

function prevPage() {
  if (page.value > 1) {
    page.value--
    load()
  }
}

function nextPage() {
  if (page.value < pages.value) {
    page.value++
    load()
  }
}

function openDoc(doc: DocumentItem) {
  router.push('/admin/docs/' + doc.id)
}

function pickFolder() {
  if (uploading.value) return
  folderInput.value?.click()
}

function isImageName(name: string): boolean {
  const dot = name.lastIndexOf('.')
  if (dot < 0) return false
  return IMAGE_EXTENSIONS.includes(name.slice(dot + 1).toLowerCase())
}

function normalizeRelative(file: File): string {
  const relative = file.webkitRelativePath || file.name
  return relative.replace(/\\/g, '/')
}

async function onFolderSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return

  errorMsg.value = ''
  successMsg.value = ''

  const rootMarkdown = files.filter((file) => {
    const relative = normalizeRelative(file)
    return relative.split('/').length === 2 && file.name.toLowerCase().endsWith('.md')
  })
  if (rootMarkdown.length === 0) {
    errorMsg.value = '未找到根目录下的 Markdown 文件，请选择包含 .md 文件的文件夹'
    return
  }
  if (rootMarkdown.length > 1) {
    errorMsg.value = '根目录下只能有一个 Markdown 文件'
    return
  }

  const markdownFile = rootMarkdown[0]
  if (markdownFile.size > MAX_MARKDOWN_SIZE) {
    errorMsg.value = 'Markdown 文件过大，请控制在5MB以内'
    return
  }

  const imageFiles = files.filter((file) => {
    const relative = normalizeRelative(file)
    return relative.split('/').length > 1 && isImageName(file.name)
  })

  uploading.value = true
  uploadDone.value = 0
  uploadTotal.value = imageFiles.length
  const images: Array<{ originalPath: string; url: string }> = []

  try {
    for (const file of imageFiles) {
      const relative = normalizeRelative(file)
      const originalPath = relative.split('/').slice(1).join('/')
      try {
        const result = await api.upload.image(file, 'docs')
        images.push({ originalPath, url: result.url })
      } catch (e: any) {
        throw new Error(`图片 ${originalPath} 上传失败：${e.message}`)
      }
      uploadDone.value++
    }

    const content = await markdownFile.text()
    await api.docs.create({
      fileName: markdownFile.name,
      content,
      images,
    })
    successMsg.value = `资料「${markdownFile.name}」上传成功`
    page.value = 1
    await load()
  } catch (e: any) {
    errorMsg.value = e.message || '上传失败'
  } finally {
    uploading.value = false
  }
}

function requestDelete(doc: DocumentItem) {
  deleteTarget.value = doc
}

async function downloadDoc(doc: DocumentItem) {
  if (downloadingId.value !== null) return
  downloadingId.value = doc.id
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const result = await api.docs.download(doc.id)
    saveBlob(result.blob, result.fileName)
    successMsg.value = `资料 No.${padNo(doc.seqNo)} 已开始下载`
  } catch (e: any) {
    errorMsg.value = '下载失败：' + (e.message || '未知错误')
  } finally {
    downloadingId.value = null
  }
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  errorMsg.value = ''
  try {
    const deleted = deleteTarget.value
    await api.docs.delete(deleted.id)
    deleteTarget.value = null
    successMsg.value = `资料 No.${padNo(deleted.seqNo)} 已删除`
    await load()
  } catch (e: any) {
    errorMsg.value = '删除失败：' + e.message
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.title-row { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
h1 { font-size: 22px; margin: 0; }
.subtitle { font-size: 12px; color: #7a8699; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; white-space: nowrap; }
.btn-add:disabled { opacity: 0.65; cursor: not-allowed; }
.toolbar { display: flex; gap: 8px; margin-top: 12px; }
.search-input { width: 280px; padding: 7px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; background: #fff; }
.btn-query { background: var(--yq-red); color: #fff; border: none; padding: 7px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-reset { background: #fff; color: var(--yq-gray-700); border: 1px solid var(--yq-gray-200); padding: 7px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.error-bar { background: #fff2f0; border: 1px solid #ffccc7; color: #c0392b; padding: 8px 12px; border-radius: 4px; font-size: 13px; margin-bottom: 12px; }
.success-bar { background: #f0f9eb; border: 1px solid #d5ecd0; color: #2e7d32; padding: 8px 12px; border-radius: 4px; font-size: 13px; margin-bottom: 12px; }
.empty { text-align: center; color: #999; font-size: 13px; padding: 60px 0; }
.book-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 16px; }
.book-card { position: relative; background: #fff; border: 1px solid #dce7dc; border-radius: 8px; padding: 12px 12px 10px; cursor: pointer; transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease; display: flex; flex-direction: column; }
.book-card:hover { border-color: #c9d9cc; box-shadow: 0 8px 24px rgba(20, 40, 24, 0.12); transform: translateY(-2px); }
.doc-no { position: absolute; top: 8px; right: 10px; z-index: 2; font-size: 11px; font-weight: 700; color: #fff; background: rgba(139, 26, 26, 0.82); padding: 2px 7px; border-radius: 10px; letter-spacing: 0.5px; }
.book-cover { position: relative; height: 150px; border-radius: 4px 6px 6px 4px; background: linear-gradient(135deg, #9e2b2b 0%, #7d1d1d 55%, #611515 100%); display: flex; align-items: center; justify-content: center; overflow: hidden; box-shadow: inset -6px 0 12px rgba(0, 0, 0, 0.25); padding: 14px; }
.book-spine { position: absolute; left: 0; top: 0; bottom: 0; width: 10px; background: linear-gradient(90deg, rgba(0, 0, 0, 0.35), rgba(255, 255, 255, 0.12)); }
.book-title { color: #fff8ef; font-size: 14px; font-weight: 700; line-height: 1.45; text-align: center; word-break: break-word; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.book-body { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; font-size: 12px; color: #7a8699; }
.book-size { font-weight: 600; color: #5b6b7c; }
.card-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
.btn-download { background: #fff; color: #2e6b3f; border: 1px solid #cfe3d2; border-radius: 4px; font-size: 12px; padding: 3px 10px; cursor: pointer; }
.btn-download:hover { background: #f0f9eb; }
.btn-download:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-del { background: #fff; color: #c0392b; border: 1px solid #f0c9c4; border-radius: 4px; font-size: 12px; padding: 3px 10px; cursor: pointer; }
.btn-del:hover { background: #fff2f0; }
@media (max-width: 1280px) { .book-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 960px) { .book-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .book-grid { grid-template-columns: 1fr; } .toolbar { flex-wrap: wrap; } .search-input { width: 100%; } }
</style>
