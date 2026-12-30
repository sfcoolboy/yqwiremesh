<template>
  <div class="a-page has-action-bar">
    <PageHeader title="新闻动态" desc="维护新闻内容、发布状态与发布时间">
      <select v-model="statusFilter" class="a-select" style="width: 130px" @change="resetPage">
        <option value="ALL">全部状态</option>
        <option value="PUBLISHED">已发布</option>
        <option value="OFFLINE">已下线</option>
        <option value="DRAFT">草稿</option>
      </select>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <Panel flush title="新闻列表" :meta="'共 ' + news.length + ' 条'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>新闻标题</th>
                <th>分类</th>
                <th>发布时间</th>
                <th>状态</th>
                <th>热点</th>
                <th>热点排序</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="n in pagedNews" :key="n.id">
                <td>
                  <span class="news-title">
                    <span v-if="n.coverImageUrl" class="news-thumb" :style="{ backgroundImage: 'url(' + n.coverImageUrl + ')' }" />
                    <span v-else class="news-thumb is-blank" />
                    <span class="ellipsis" style="max-width: 360px">{{ n.title }}</span>
                  </span>
                </td>
                <td>{{ categoryLabel(n.category) }}</td>
                <td class="mono">{{ formatDate(n.publishDate) }}</td>
                <td><StatusTag :tone="contentStateTone(n)">{{ contentStateLabel(n) }}</StatusTag></td>
                <td>
                  <div class="hot-cell">
                    <StatusTag :tone="n.isHot ? 'ok' : 'neutral'">{{ n.isHot ? '热点' : '普通' }}</StatusTag>
                    <button
                      v-if="canEdit"
                      type="button"
                      class="a-btn a-btn-text a-btn-sm hot-toggle"
                      :disabled="hotSavingId === n.id"
                      @click="toggleHot(n)"
                    >{{ n.isHot ? '取消热点' : '设为热点' }}</button>
                  </div>
                </td>
                <td>
                  <input
                    v-if="canEdit"
                    class="a-input hot-sort-input"
                    type="number"
                    min="0"
                    step="1"
                    :value="n.hotSort ?? 0"
                    :disabled="hotSavingId === n.id"
                    aria-label="热点排序"
                    @change="onHotSortChange(n, $event)"
                  />
                  <span v-else class="hot-sort-text">{{ n.hotSort ?? 0 }}</span>
                </td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canView" type="button" class="a-btn a-btn-text" @click="openView(n)">查看</button>
                    <button v-if="canEdit" type="button" class="a-btn a-btn-text" @click="goEdit(n)">编辑</button>
                    <button v-if="canEdit" type="button" class="a-btn a-btn-text" @click="toggleStatus(n)">{{ contentState(n) === 'PUBLISHED' ? '下线' : '发布' }}</button>
                    <button v-if="canDelete" type="button" class="a-btn a-btn-text is-danger" @click="requestDelete(n)">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!news.length">
                <td colspan="7"><EmptyState title="暂无新闻" desc="点右下角「添加新闻」开始" /></td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination :page="page" :pages="pages" :total="news.length" @prev="prevPage" @next="nextPage" />
      </Panel>
    </div>

    <DetailDialog
      :visible="!!viewTarget"
      title="新闻详情"
      :fields="viewFields"
      @close="viewTarget = null"
    />
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除新闻"
      :message="'确定要删除新闻「' + (deleteTarget?.title || '') + '」吗？删除后不可恢复。'"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
    <ConfirmDialog
      :visible="!!offlineTarget"
      title="下线新闻"
      :message="offlineMessage"
      confirm-text="确认下线"
      :loading="offlineLoading"
      @cancel="cancelOffline"
      @confirm="confirmOffline"
    />
    <AdminActionBar v-if="canCreate">
      <button type="button" class="a-btn a-btn-primary" @click="goCreate">添加新闻</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { contentState, contentStateLabel, contentStateTone } from '../../utils/contentStatus'
import { hasPermission } from '../../utils/auth'

const router = useRouter()
const route = useRoute()
const canView = computed(() => hasPermission('news.view'))
const canCreate = computed(() => hasPermission('news.create'))
const canEdit = computed(() => hasPermission('news.edit'))
const canDelete = computed(() => hasPermission('news.delete'))

const news = ref<any[]>([])
const statusFilter = ref('ALL')
const filteredNews = computed(() =>
  statusFilter.value === 'ALL'
    ? news.value
    : news.value.filter((n: any) => contentState(n) === statusFilter.value),
)
const { page, pages, paged: pagedNews, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(filteredNews, 20)
const viewTarget = ref<any>(null)
const deleteTarget = ref<any>(null)
const deleting = ref(false)
const offlineTarget = ref<any>(null)
const offlineLoading = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const hotSavingId = ref<number | null>(null)
const offlineMessage = computed(() => {
  const title = offlineTarget.value?.title || ''
  return `确定下线新闻「${title}」吗？下线后前台新闻列表与详情页将不再展示；正文和封面会保留；网站约 2–10 分钟后更新。你仍可随时重新发布。`
})

const viewFields = computed(() => {
  const n = viewTarget.value
  if (!n) return []
  return [
    { label: '标题', value: n.title },
    { label: '状态', value: contentStateLabel(n) },
    { label: '热点', value: n.isHot ? '是' : '否' },
    { label: '热点排序', value: String(n.hotSort ?? 0) },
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

async function load() {
  news.value = await api.news.adminList()
  resetPage()
}

function goCreate() {
  router.push('/admin/news/new')
}
function goEdit(n: any) {
  router.push('/admin/news/' + n.id)
}
function openView(n: any) {
  viewTarget.value = n
}

async function toggleStatus(n: any) {
  pageError.value = ''
  pageNotice.value = ''
  if (contentState(n) === 'PUBLISHED') {
    offlineTarget.value = n
    return
  }
  try {
    await api.news.update(n.id, { status: 'PUBLISHED' })
    await load()
    pageNotice.value = '已发布。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '操作失败: ' + err.message
  }
}

function cancelOffline() {
  if (!offlineLoading.value) offlineTarget.value = null
}

async function confirmOffline() {
  if (!offlineTarget.value) return
  offlineLoading.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    await api.news.update(offlineTarget.value.id, { status: 'DRAFT' })
    offlineTarget.value = null
    await load()
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '下线失败: ' + err.message
  } finally {
    offlineLoading.value = false
  }
}

async function toggleHot(n: any) {
  if (!canEdit.value || hotSavingId.value !== null) return
  pageError.value = ''
  pageNotice.value = ''
  hotSavingId.value = n.id
  try {
    const nextHot = !n.isHot
    await api.news.update(n.id, { isHot: nextHot, hotSort: Number(n.hotSort ?? 0) })
    await load()
    pageNotice.value = (nextHot ? '已设为热点' : '已取消热点') + '。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '热点操作失败: ' + (err?.message || '未知错误')
    await load().catch(() => {})
  } finally {
    hotSavingId.value = null
  }
}

async function onHotSortChange(n: any, event: Event) {
  if (!canEdit.value || hotSavingId.value !== null) return
  const input = event.target as HTMLInputElement
  const raw = String(input.value || '').trim()
  const value = Number(raw)
  pageError.value = ''
  pageNotice.value = ''
  if (!raw || !Number.isInteger(value) || value < 0) {
    pageError.value = '热点排序必须为非负整数'
    input.value = String(n.hotSort ?? 0)
    return
  }
  hotSavingId.value = n.id
  try {
    await api.news.update(n.id, { isHot: Boolean(n.isHot), hotSort: value })
    await load()
    pageNotice.value = '热点排序已保存。网站将在约 2-10 分钟内自动更新。'
  } catch (err: any) {
    pageError.value = '热点排序保存失败: ' + (err?.message || '未知错误')
    await load().catch(() => {})
  } finally {
    hotSavingId.value = null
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
    pageError.value = '删除失败: ' + err.message
  } finally {
    deleting.value = false
  }
}

function formatDate(d: string) {
  return d ? new Date(d).toLocaleDateString('zh-CN') : ''
}
function categoryLabel(c: string) {
  return c || '未分类'
}

onMounted(async () => {
  if (route.query.notice === 'offline') {
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
    await router.replace({ path: '/admin/news' })
  }
  await load()
})
</script>

<style scoped>
.news-title { display: inline-flex; align-items: center; gap: 10px; min-width: 0; }
.news-thumb { width: 64px; height: 40px; border-radius: var(--r-xs); background-size: cover; background-position: center; border: 1px solid var(--line); flex: none; }
.news-thumb.is-blank { background: var(--groove-bg); }
.hot-cell { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.hot-toggle { padding-left: 0; padding-right: 0; }
.hot-sort-input { width: 82px; height: 30px; padding: 0 8px; font-size: 12.5px; text-align: center; }
.hot-sort-text { font-family: var(--font-mono); color: var(--ink-muted); }
</style>
