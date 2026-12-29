<template>
  <div class="a-page reader-page has-action-bar">
    <button type="button" class="a-btn a-btn-text reader-back" @click="goBack">← 返回资料库</button>
    <PageHeader
      :title="doc?.fileName || '资料阅读'"
      :desc="doc ? `No.${padNo(doc.seqNo)} · ${formatSize(doc.fileSize)} · ${formatDateTime(doc.createTime)}` : ''"
    />

    <div class="reader-body">
      <aside class="toc a-surface" :class="{ 'is-open': tocOpen }">
        <button type="button" class="toc-head" @click="tocOpen = !tocOpen">
          <span>目录 <b v-if="headings.length">{{ headings.length }}</b></span>
          <span class="toc-chev">{{ tocOpen ? '收起' : '展开' }}</span>
        </button>
        <ul v-if="headings.length" class="toc-list">
          <li
            v-for="(heading, index) in headings"
            :key="index"
            :class="['toc-item', 'lv' + heading.depth, { active: activeIndex === index }]"
            @click="scrollTo(index)"
          >
            {{ heading.text }}
          </li>
        </ul>
        <div v-else class="toc-empty">本文档暂无标题</div>
      </aside>

      <section class="article-wrap a-surface">
        <div v-if="loading" class="reader-state">加载中…</div>
        <div v-if="errorMsg" class="reader-state is-error">
          <span>{{ errorMsg }}</span>
          <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="goBack">返回资料库</button>
        </div>
        <div v-if="downloadError" class="a-error-text">{{ downloadError }}</div>
        <article
          v-if="!loading && !errorMsg"
          ref="articleEl"
          class="markdown-body"
          v-html="html"
          @click="onArticleClick"
        ></article>
      </section>
    </div>

    <div v-if="previewImg" class="preview-overlay" @click="previewImg = null">
      <img :src="previewImg" class="preview-full" />
    </div>

    <AdminActionBar v-if="canDownload && doc">
      <button type="button" class="a-btn a-btn-primary" :disabled="downloading" @click="downloadDoc">
        {{ downloading ? '下载中…' : '下载当前资料' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import { saveBlob } from '../../utils/download'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'

interface DocumentItem {
  id: number
  fileName: string
  storedPath: string
  fileSize: number
  createTime: string
  seqNo?: number
}

interface HeadingItem {
  depth: number
  text: string
}

const route = useRoute()
const router = useRouter()

const doc = ref<DocumentItem | null>(null)
const content = ref('')
const html = ref('')
const headings = ref<HeadingItem[]>([])
const tocOpen = ref(false)
const activeIndex = ref(-1)
const loading = ref(true)
const errorMsg = ref('')
const previewImg = ref<string | null>(null)
const articleEl = ref<HTMLElement | null>(null)
let scrollRoot: HTMLElement | null = null
let scrollTarget: number | null = null
let scrollTimer: number | undefined
const downloading = ref(false)
const downloadError = ref('')
const canDownload = computed(() => hasPermission('docs.download'))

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

function extractHeadings(markdown: string): HeadingItem[] {
  const result: HeadingItem[] = []
  try {
    const tokens = marked.lexer(markdown)
    for (const token of tokens) {
      if (token.type === 'heading' && token.depth <= 3) {
        const text = token.text.replace(/[*_`~]/g, '').trim()
        if (text) result.push({ depth: token.depth, text })
      }
    }
  } catch {
    // 解析失败时目录为空，不影响正文渲染
  }
  return result
}

function render(markdown: string) {
  headings.value = extractHeadings(markdown)
  html.value = DOMPurify.sanitize(marked.parse(markdown, { async: false }) as string)
}

function assignHeadingIds() {
  const element = articleEl.value
  if (!element) return
  const nodes = element.querySelectorAll('h1, h2, h3')
  nodes.forEach((node, index) => {
    node.id = 'doc-h-' + index
  })
}

function scrollTo(index: number) {
  const element = document.getElementById('doc-h-' + index)
  if (element) {
    scrollTarget = index
    activeIndex.value = index
    window.clearTimeout(scrollTimer)
    scrollTimer = window.setTimeout(() => { scrollTarget = null }, 1200)
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function onScroll() {
  if (scrollTarget !== null) {
    activeIndex.value = scrollTarget
    return
  }
  if (!scrollRoot) return
  const nodes = articleEl.value?.querySelectorAll('h1, h2, h3')
  if (!nodes || !nodes.length) return
  const top = scrollRoot.getBoundingClientRect().top + 72
  let current = 0
  nodes.forEach((node, index) => {
    if (node.getBoundingClientRect().top <= top) current = index
  })
  activeIndex.value = current
}

function bindScroll() {
  scrollRoot = document.querySelector('.a-content') as HTMLElement | null
  if (scrollRoot) scrollRoot.addEventListener('scroll', onScroll, { passive: true })
  else window.addEventListener('scroll', onScroll)
}

function onArticleClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (target && target.tagName === 'IMG') {
    previewImg.value = (target as HTMLImageElement).src
  }
}

function goBack() {
  router.push('/admin/docs')
}

async function downloadDoc() {
  const current = doc.value
  if (!current || downloading.value) return
  downloading.value = true
  downloadError.value = ''
  try {
    const result = await api.docs.download(current.id)
    saveBlob(result.blob, result.fileName)
  } catch (e: any) {
    downloadError.value = '下载失败：' + (e.message || '未知错误')
  } finally {
    downloading.value = false
  }
}

watch(html, async () => {
  await nextTick()
  assignHeadingIds()
  activeIndex.value = headings.value.length ? 0 : -1
})

async function load() {
  loading.value = true
  errorMsg.value = ''
  const id = Number(route.params.id)
  if (!id || Number.isNaN(id)) {
    errorMsg.value = '资料不存在'
    loading.value = false
    return
  }
  try {
    const detail = await api.docs.get(id)
    doc.value = detail.document
    content.value = detail.content || ''
    render(content.value)
  } catch (e: any) {
    errorMsg.value = '加载资料失败：' + e.message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  bindScroll()
})

onBeforeUnmount(() => {
  window.clearTimeout(scrollTimer)
  if (scrollRoot) scrollRoot.removeEventListener('scroll', onScroll)
  else window.removeEventListener('scroll', onScroll)
})
</script>



<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.header { display: flex; align-items: center; gap: 16px; }
.btn-back { background: #fff; border: 1px solid var(--yq-gray-200); color: var(--yq-gray-700); padding: 6px 14px; border-radius: 4px; font-size: 13px; cursor: pointer; white-space: nowrap; }
.btn-back:hover { color: var(--yq-red); border-color: var(--yq-red); }
.btn-download { margin-left: auto; background: var(--yq-red); color: #fff; border: none; padding: 7px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; white-space: nowrap; }
.btn-download:hover { opacity: 0.9; }
.btn-download:disabled { opacity: 0.6; cursor: not-allowed; }
.title-block { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
h1 { font-size: 20px; margin: 0; word-break: break-all; }
.meta { font-size: 12px; color: #7a8699; }
.reader-body { flex: 1; min-height: 0; display: flex; }
.toc { width: 240px; flex-shrink: 0; border-right: 1px solid var(--yq-gray-200); background: #fbfcfe; overflow-y: auto; padding: 16px 10px; }
.toc-title { font-size: 12px; font-weight: 700; color: #8a95a5; letter-spacing: 1px; padding: 0 10px 10px; }
.toc-list { list-style: none; margin: 0; padding: 0; }
.toc-item { font-size: 13px; color: #55637a; padding: 6px 10px; border-radius: 4px; cursor: pointer; line-height: 1.4; border-left: 2px solid transparent; }
.toc-item:hover { background: #eef3ff; color: var(--yq-red); }
.toc-item.active { background: #eef3ff; color: var(--yq-red); border-left-color: var(--yq-red); font-weight: 600; }
.toc-item.lv2 { padding-left: 22px; }
.toc-item.lv3 { padding-left: 34px; font-size: 12px; }
.toc-empty { font-size: 12px; color: #aaa; padding: 6px 10px; }
.article-wrap { flex: 1; min-width: 0; overflow-y: auto; padding: 24px 32px 60px; background: #fff; }
.loading, .error-bar { font-size: 13px; }
.error-bar { background: #fff2f0; border: 1px solid #ffccc7; color: #c0392b; padding: 8px 12px; border-radius: 4px; }
.download-error { margin-bottom: 12px; }
.markdown-body { max-width: 980px; margin: 0 auto; color: #24292f; font-size: 14px; line-height: 1.75; word-wrap: break-word; }
.markdown-body :deep(h1) { font-size: 26px; border-bottom: 1px solid #eaecef; padding-bottom: 8px; margin: 24px 0 16px; scroll-margin-top: 16px; }
.markdown-body :deep(h2) { font-size: 21px; border-bottom: 1px solid #eaecef; padding-bottom: 6px; margin: 22px 0 14px; scroll-margin-top: 16px; }
.markdown-body :deep(h3) { font-size: 17px; margin: 20px 0 12px; scroll-margin-top: 16px; }
.markdown-body :deep(h4) { font-size: 15px; margin: 18px 0 10px; }
.markdown-body :deep(p) { margin: 0 0 12px; }
.markdown-body :deep(a) { color: #8b1a1a; text-decoration: none; }
.markdown-body :deep(a:hover) { text-decoration: underline; }
.markdown-body :deep(img) { max-width: 100%; height: auto; border-radius: 4px; cursor: zoom-in; display: block; margin: 12px auto; }
.markdown-body :deep(ul), .markdown-body :deep(ol) { padding-left: 24px; margin: 0 0 12px; }
.markdown-body :deep(li) { margin: 4px 0; }
.markdown-body :deep(blockquote) { margin: 0 0 12px; padding: 8px 14px; color: #57606a; border-left: 4px solid #d0d7de; background: #f6f8fa; }
.markdown-body :deep(code) { background: #f2f4f7; border-radius: 3px; padding: 2px 5px; font-size: 12px; font-family: Consolas, Monaco, monospace; }
.markdown-body :deep(pre) { background: #f6f8fa; border-radius: 6px; padding: 14px; overflow-x: auto; margin: 0 0 14px; }
.markdown-body :deep(pre code) { background: none; padding: 0; font-size: 12px; }
.markdown-body :deep(table) { border-collapse: collapse; width: 100%; margin: 0 0 14px; display: block; overflow-x: auto; }
.markdown-body :deep(th), .markdown-body :deep(td) { border: 1px solid #d0d7de; padding: 6px 10px; font-size: 13px; }
.markdown-body :deep(th) { background: #f6f8fa; font-weight: 600; }
.markdown-body :deep(hr) { border: none; border-top: 1px solid #eaecef; margin: 20px 0; }
.preview-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.9); z-index: 300; display: flex; align-items: center; justify-content: center; cursor: zoom-out; }
.preview-full { max-width: 92vw; max-height: 92vh; border-radius: 4px; }
@media (max-width: 768px) {
  .toc { display: none; }
  .article-wrap { padding: 16px; }
}
</style>


<style scoped>
.reader-page { display: flex; flex-direction: column; gap: 4px; }
.reader-back { align-self: flex-start; padding-left: 0; }
.reader-body { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 16px; align-items: start; }
.toc { position: sticky; top: 16px; align-self: start; min-width: 0; max-height: calc(100vh - 190px); padding: 10px; border: 1px solid var(--line); border-radius: var(--r-md); overflow-y: auto; }
.toc-head { display: none; }
.toc-list { list-style: none; margin: 0; padding: 0; }
.toc-item { padding: 6px 10px; border-left: 2px solid transparent; border-radius: var(--r-xs); color: var(--ink-muted); font-size: 12.5px; line-height: 1.45; cursor: pointer; }
.toc-item:hover { background: var(--blue-soft); color: var(--blue); }
.toc-item.active { background: var(--blue-soft); border-left-color: var(--blue); color: var(--blue); font-weight: 650; }
.toc-item.lv2 { padding-left: 22px; }
.toc-item.lv3 { padding-left: 34px; font-size: 12px; }
.toc-empty { padding: 6px 10px; color: var(--ink-muted); font-size: 12px; }
.article-wrap { min-width: 0; padding: 24px 28px 48px; border: 1px solid var(--line); border-radius: var(--r-md); overflow: visible; }
.reader-state { display: flex; align-items: center; gap: 10px; color: var(--ink-muted); font-size: 13px; }
.reader-state.is-error { color: var(--danger); }
@media (max-width: 900px) {
  .reader-body { display: block; height: auto; min-height: 0; }
  .toc { display: block; position: static; max-height: none; margin-bottom: 12px; overflow: visible; }
  .toc-head { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 4px 2px; color: var(--ink); font-size: 13px; font-weight: 650; }
  .toc-chev { color: var(--ink-muted); font-size: 12px; font-weight: 400; }
  .toc-list { display: none; margin-top: 8px; }
  .toc.is-open .toc-list { display: block; }
  .article-wrap { padding: 16px; overflow: visible; }
}
</style>