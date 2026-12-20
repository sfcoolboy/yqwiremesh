<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>新闻动态</h1>
        <select v-model="statusFilter" @change="resetPage" class="status-filter">
          <option value="ALL">全部状态</option>
          <option value="PUBLISHED">已发布</option>
          <option value="DRAFT">草稿</option>
        </select>
        <button v-if="canCreate" @click="goCreate" class="btn-add">+ 添加新闻</button>
      </div>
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
            <button v-if="canEdit" @click="goEdit(n)" class="btn-edit">编辑</button>
            <button v-if="canEdit" @click="toggleStatus(n)" class="btn-edit">{{ n.status === 'DRAFT' ? '发布' : '下线' }}</button>
            <button v-if="canDelete" @click="requestDelete(n)" class="btn-del">删除</button>
          </div>
        </div>
        <div v-if="!news.length" class="empty">暂无新闻</div>
      </div>
      <PaginationBar :page="page" :pages="pages" :total="news.length" @prev="prevPage" @next="nextPage" />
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
      :message="`确定要删除新闻「${deleteTarget?.title || ''}」吗？删除后不可恢复。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'

const router = useRouter()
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
const deleteTarget = ref<any>(null)
const deleting = ref(false)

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

function formatDate(d: string) {
  return d ? new Date(d).toLocaleDateString('zh-CN') : ''
}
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
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; gap: 12px; }
h1 { font-size: 22px; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; margin-left: auto; }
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
.status-filter { padding: 6px 10px; border: 1px solid #d9e1ea; border-radius: 4px; font-size: 13px; }
.status-badge { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 10px; font-size: 12px; }
.status-badge.published { background: #e8f5e9; color: #2e7d32; }
.status-badge.draft { background: #fff3e0; color: #b26a00; }
@media (max-width: 900px) {
  .page-body { padding: 12px; }
  .news-item { flex-wrap: wrap; }
  .actions { width: 100%; justify-content: flex-end; }
}
</style>
