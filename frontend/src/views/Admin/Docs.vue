<template>
  <div class="a-page docs-page has-action-bar">
    <PageHeader title="资料库" desc="上传 Markdown 文件夹，图片自动归入「所有图片 → 资料库」；点击卡片阅读。" />

    <div class="a-stack">
    <div v-if="errorMsg" class="a-error-text">{{ errorMsg }}</div>
    <div v-if="successMsg" class="a-success-text">{{ successMsg }}</div>

    <Panel title="全部资料" :meta="`共 ${total} 份`">
      <template #tools>
        <div class="docs-tools">
          <input
            v-model.trim="keyword"
            class="a-input docs-search"
            placeholder="按文件名搜索"
            @keyup.enter="query"
          />
          <button type="button" class="a-btn a-btn-secondary" @click="query">查询</button>
          <button type="button" class="a-btn a-btn-text" @click="resetQuery">重置</button>
        </div>
      </template>

      <EmptyState
        v-if="!records.length"
        title="暂无资料"
        desc="点击右下角「上传文件夹」，根目录放一个 Markdown 文件即可。"
      />

      <div v-else class="book-grid">
        <article
          v-for="doc in records"
          :key="doc.id"
          class="book-card"
          tabindex="0"
          @click="openDoc(doc)"
          @keyup.enter="openDoc(doc)"
        >
          <div class="book-cover">
            <img class="book-cover-img" src="/images/docs-cover.jpg" alt="" loading="lazy" />
            <span class="book-title" :style="{ fontSize: titleFont + 'px' }" :title="doc.fileName"><template v-for="(line, index) in splitBookTitle(doc.fileName)" :key="index">{{ line }}<br v-if="index < splitBookTitle(doc.fileName).length - 1" /></template></span>
            <span class="doc-no">No.{{ padNo(doc.seqNo) }}</span>
          </div>
          <div class="book-body">
            <span class="book-time">{{ formatDateTime(doc.createTime) }}</span>
            <span class="book-size">{{ formatSize(doc.fileSize) }}</span>
          </div>
          <div v-if="canDownload || canDelete" class="card-actions">
            <button
              v-if="canDownload"
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="downloadingId !== null"
              @click.stop="downloadDoc(doc)"
            >
              {{ downloadingId === doc.id ? '下载中…' : '下载' }}
            </button>
            <button
              v-if="canDelete"
              type="button"
              class="a-btn a-btn-danger a-btn-sm"
              @click.stop="requestDelete(doc)"
            >
              删除
            </button>
          </div>
        </article>
      </div>

      <Pagination :page="page" :pages="pages" :total="total" @prev="prevPage" @next="nextPage" />
    </Panel>
    </div>

    <AdminActionBar v-if="canCreate">
      <button type="button" class="a-btn a-btn-primary" :disabled="uploading" @click="pickFolder">
        {{ uploading ? `上传中 ${uploadDone}/${uploadTotal}` : '上传文件夹' }}
      </button>
    </AdminActionBar>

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
      :message="`确定要删除资料「No.${deleteTarget ? padNo(deleteTarget.seqNo) : '---'} · ${deleteTarget?.fileName || ''}」吗？删除后编号不回退，图片仍保留在图片库中、仅不再被该资料引用。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { hasPermission } from '../../utils/auth'
import { api } from '../../api'
import { saveBlob } from '../../utils/download'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'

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

const titleBoxPx = ref(0)
const titleFont = ref(13)

/** 封面标题：极短 1 行、较短 2 行、较长 3 行，行宽递增；尽量显示全名。 */
function splitBookTitle(name: string): string[] {
  const text = (name || '').trim()
  if (!text) return ['']
  const box = titleBoxPx.value
  if (!box) return [text]
  const ctx = titleCtx(titleFont.value)
  if (!ctx) return [text]
  const total = ctx.measureText(text).width
  const t1 = box * 0.55
  const t2 = box * 0.8
  if (total <= t1) return [text]
  if (total <= t2) return splitByWidth(text, [t1, t2], ctx)
  return splitByWidth(text, [t1, t2, box], ctx)
}

/** 用 canvas 按当前字体测量文本宽度。 */
function titleCtx(fontSize: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const el = document.querySelector('.book-title') || document.body
  const style = getComputedStyle(el)
  ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`
  return ctx
}

/** 按真实测量宽度切分：每行目标宽度递增（55%/80%/100%），保证视觉行宽递增。 */
function splitByWidth(text: string, targets: number[], ctx: CanvasRenderingContext2D): string[] {
  const lines: string[] = []
  let start = 0
  for (let li = 0; li < targets.length && start < text.length; li++) {
    const target = targets[li]
    let i = start
    while (i < text.length) {
      if (ctx.measureText(text.slice(start, i + 1)).width >= target || i === text.length - 1) { i++; break }
      i++
    }
    lines.push(text.slice(start, i).trim())
    start = i
  }
  if (start < text.length && lines.length) lines[lines.length - 1] += text.slice(start)
  return lines
}

/** 按最长文件名选择统一字号（13→12→11），保证 3 行内完整显示。 */
function updateTitleCaps() {
  if (typeof window === 'undefined') return
  const cover = document.querySelector('.book-cover') as HTMLElement | null
  const fallback = window.innerWidth >= 1400 ? 200 : (window.innerWidth >= 1000 ? 170 : 140)
  const coverW = cover?.clientWidth || fallback
  titleBoxPx.value = Math.round(coverW * 0.9)
  const longestName = records.value.reduce((max, item) => ((item.fileName || '').length > (max || '').length ? item.fileName : max), '')
  let fontSize = 13
  for (const candidate of [13, 12, 11]) {
    const ctx = titleCtx(candidate)
    const box = titleBoxPx.value
    const w = ctx ? ctx.measureText(longestName || '').width : 0
    fontSize = candidate
    if (w <= box * 2.35) break
  }
  titleFont.value = fontSize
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
    await nextTick()
    requestAnimationFrame(updateTitleCaps)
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

onMounted(async () => {
  await load()
  await nextTick()
  requestAnimationFrame(updateTitleCaps)
  window.addEventListener('resize', updateTitleCaps)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateTitleCaps)
})
</script>

<style scoped>
.docs-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.docs-search { width: 240px; }
.book-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; padding: 4px 0 16px; }
.book-card { position: relative; display: flex; flex-direction: column; min-width: 0; padding: 12px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); cursor: pointer; transition: box-shadow .15s, transform .15s; }
.book-card:hover { box-shadow: var(--e1), var(--edge); transform: translateY(-1px); }
.book-card:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.doc-no { position: absolute; left: 54px; bottom: 41px; z-index: 3; padding: 2px 7px; border-radius: 999px; background: rgba(10, 22, 38, .42); border: 1px solid rgba(255, 255, 255, .48); color: #fff; font-size: 10.5px; font-weight: 650; letter-spacing: .02em; }
.book-cover { position: relative; aspect-ratio: 3 / 4; border-radius: var(--r-sm); background: #7e94a8; overflow: hidden; }
.book-cover-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .2s ease; }
.book-card:hover .book-cover-img { transform: scale(1.02); }

.book-title { position: absolute; top: 5%; left: 5%; right: 5%; z-index: 2; color: #fff; font-size: 13px; font-weight: 650; line-height: 1.25; text-align: center; word-break: break-word; text-shadow: 0 1px 3px rgba(12, 26, 48, .38); pointer-events: none; }
.book-body { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 2px 0; color: var(--ink-muted); font-size: 11.5px; }
.card-actions { display: flex; gap: 6px; padding-top: 8px; }
.card-actions .a-btn { flex: 1; }
@media (max-width: 1400px) { .book-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 1000px) { .book-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 700px) {
  .docs-search { width: 100%; }
  .docs-tools { width: 100%; }
  .book-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .book-body { flex-direction: column; align-items: flex-start; gap: 3px; }
}
</style>



