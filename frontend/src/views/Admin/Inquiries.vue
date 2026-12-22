<template>
  <div class="page">
    <div class="page-header">
      <h1>询单管理</h1>
      <div class="source-stats">
        <span class="source-tag mobile">移动端 {{ sourceCounts.mobile }}</span>
        <span class="source-tag desktop">PC端 {{ sourceCounts.desktop }}</span>
        <span class="source-tag other">其他 {{ sourceCounts.other }}</span>
      </div>
      <div class="toolbar">
        <input v-model="keyword" class="filter-input" placeholder="搜索客户姓名 / 公司 / 询单内容" @keyup.enter="search" />
        <select v-model="country" class="filter-select">
          <option value="">全部国家/地区</option>
          <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
        </select>
        <select v-model="filterStatus" class="filter-select">
          <option value="">全部状态</option>
          <option value="NEW">待分配</option>
          <option value="ASSIGNED">已分配</option>
          <option value="IN_PROGRESS">处理中</option>
          <option value="CLOSED">已关闭</option>
        </select>
        <button class="btn-query" @click="search">查询</button>
        <button class="btn-reset" @click="reset">重置</button>
      </div>
    </div>
    <div class="page-body">
    <div class="table-wrap" ref="tableWrap" @scroll="onTableScroll">
      <table class="data-table">
        <colgroup>
          <col style="width:56px">
          <col style="width:130px">
          <col style="width:110px">
          <col style="width:140px">
          <col style="width:170px">
          <col style="width:120px">
          <col style="width:140px">
          <col style="width:280px">
          <col style="width:80px">
          <col style="width:170px">
          <col style="width:96px">
          <col v-if="canAssign" style="width:150px">
          <col style="width:96px">
        </colgroup>
        <thead>
          <tr>
            <th class="num">#</th>
            <th>询单时间</th>
            <th>客户姓名</th>
            <th>客户所在公司</th>
            <th>客户邮箱</th>
            <th>客户所在国家/地区</th>
            <th>电话 / WhatsApp / WeChat</th>
            <th>询单内容</th>
            <th>来源</th>
            <th>IP地址</th>
            <th class="status-cell sticky-col col-status" :style="{ right: canAssign ? '246px' : '96px' }">状态</th>
            <th v-if="canAssign" class="assign-cell sticky-col col-assign" :style="{ right: '96px' }">分配给</th>
            <th class="detail-cell sticky-col col-detail">详情</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(q, idx) in inquiries" :key="q.id">
            <td class="num">{{ (page - 1) * size + idx + 1 }}</td>
            <td>{{ formatDateTime(q.createTime) }}</td>
            <td>{{ q.name }}</td>
            <td>{{ q.company || '—' }}</td>
            <td><a :href="`mailto:${q.email}`">{{ q.email }}</a></td>
            <td>{{ q.country || '—' }}</td>
            <td>{{ contactChannels(q) }}</td>
            <td class="message-cell" :title="q.message" @click="openDetail(q)">{{ q.message || '—' }}</td>
            <td><span class="badge source" :class="q.source || 'other'">{{ sourceLabel(q.source) }}</span></td>
            <td class="ip-cell">{{ q.ip || '—' }}</td>
            <td class="status-cell sticky-col col-status" :style="{ right: canAssign ? '246px' : '96px' }"><span class="badge" :class="q.status">{{ statusLabel(q.status) }}</span></td>
            <td v-if="canAssign" class="assign-cell sticky-col col-assign" :style="{ right: '96px' }">
              <span v-if="q.assignedTo" class="assignee">{{ userName(q.assignedTo) }}</span>
              <button class="btn-assign" @click="openAssign(q)">
                {{ q.assignedTo ? '重新分配' : '分配' }}
              </button>
            </td>
            <td class="detail-cell sticky-col col-detail"><button class="btn-detail" @click="openDetail(q)">查看</button></td>
          </tr>
          <tr v-if="!inquiries.length"><td :colspan="canAssign ? 13 : 12" class="empty">暂无询单</td></tr>
        </tbody>
      </table>
    </div>
    <PaginationBar v-if="pages > 1" :page="page" :pages="pages" :total="total" @prev="prevPage" @next="nextPage" />
    </div>

    <div v-if="hScrollVisible" class="hscroll-dock">
      <div class="hscroll-track" ref="dockTrack" @click="onDockClick">
        <div
          class="hscroll-thumb"
          :style="{ width: hScrollThumbWidth + 'px', transform: `translateX(${hScrollThumbLeft}px)` }"
          @pointerdown="onThumbDown"
        />
      </div>
    </div>

    <div v-if="detailOpen" class="modal-overlay">
      <div class="modal detail-modal">
        <div class="modal-header">
          <h2>询单详情</h2>
        </div>
        <div class="modal-body">
        <div class="detail-grid">
          <div><label>询单时间</label><span>{{ formatDateTime(detailTarget?.createTime) }}</span></div>
          <div><label>客户姓名</label><span>{{ detailTarget?.name }}</span></div>
          <div><label>客户所在公司</label><span>{{ detailTarget?.company || '—' }}</span></div>
          <div><label>客户邮箱</label><span><a :href="`mailto:${detailTarget?.email}`">{{ detailTarget?.email }}</a></span></div>
          <div><label>客户所在国家/地区</label><span>{{ detailTarget?.country || '—' }}</span></div>
          <div><label>电话</label><span>{{ detailTarget?.phone || '—' }}</span></div>
          <div><label>WhatsApp</label><span>{{ detailTarget?.whatsapp || '—' }}</span></div>
          <div><label>WeChat</label><span>{{ detailTarget?.wechat || '—' }}</span></div>
          <div><label>来源</label><span>{{ sourceLabel(detailTarget?.source) }}</span></div>
          <div><label>IP地址</label><span>{{ detailTarget?.ip || '—' }}</span></div>
          <div><label>状态</label><span>{{ statusLabel(detailTarget?.status) }}</span></div>
          <div v-if="canAssign"><label>负责人</label><span>{{ detailTarget?.assignedTo ? userName(detailTarget.assignedTo) : '未分配' }}</span></div>
        </div>
        <div class="detail-message">
          <label>询单内容</label>
          <div class="message-body">{{ detailTarget?.message || '—' }}</div>
        </div>
        </div>
        <div class="modal-footer">
          <div class="actions">
            <button @click="detailOpen = false" class="btn-cancel">关闭</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="assignModalOpen" class="modal-overlay">
      <div class="modal assign-modal">
        <div class="modal-header">
          <h2>{{ assignTarget?.assignedTo ? '重新分配询单' : '分配询单' }}</h2>
        </div>
        <div class="modal-body">
          <p class="assign-info">{{ assignTarget?.name }} · {{ assignTarget?.company || '—' }} · {{ assignTarget?.country || '—' }}</p>
          <div class="field">
            <label>选择业务员</label>
            <select v-model="selectedAssignee">
              <option :value="null">请选择...</option>
              <option v-for="u in salesUsers" :key="u.id" :value="u.id">{{ u.displayName || u.username }}</option>
            </select>
          </div>
          <div v-if="assignError" class="assign-error">{{ assignError }}</div>
        </div>
        <div class="modal-footer">
          <div class="actions">
            <button @click="confirmAssign" class="btn-save" :disabled="assigning">{{ assigning ? '分配中...' : '确定' }}</button>
            <button @click="closeAssignModal" class="btn-cancel">取消</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { api } from '../../api'
import { sourceLabel } from '../../utils/device'
import { hasPermission } from '../../utils/auth'
import PaginationBar from '../../components/PaginationBar.vue'

const canAssign = computed(() => hasPermission('inquiry.assign'))
const inquiries = ref<any[]>([])
const users = ref<any[]>([])
const keyword = ref('')
const country = ref('')
const filterStatus = ref('')
const countries = ref<string[]>([])
const page = ref(1)
const size = 20
const total = ref(0)
const pages = ref(1)
const sourceCounts = ref({ mobile: 0, desktop: 0, other: 0 })
const assignModalOpen = ref(false)
const assignTarget = ref<any>(null)
const selectedAssignee = ref<number | null>(null)
const assigning = ref(false)
const assignError = ref('')
const detailOpen = ref(false)
const detailTarget = ref<any>(null)

const tableWrap = ref<HTMLElement | null>(null)
const dockTrack = ref<HTMLElement | null>(null)
const hScrollVisible = ref(false)
const hScrollThumbWidth = ref(0)
const hScrollThumbLeft = ref(0)
let dockObserver: ResizeObserver | null = null

function updateDock(): void {
  const wrap = tableWrap.value
  const track = dockTrack.value
  if (!wrap) return
  const overflow = wrap.scrollWidth > wrap.clientWidth + 1
  hScrollVisible.value = overflow
  if (!overflow || !track) return
  const trackWidth = track.clientWidth
  const thumb = Math.max(60, trackWidth * (wrap.clientWidth / wrap.scrollWidth))
  const maxThumb = Math.max(0, trackWidth - thumb)
  const maxScroll = Math.max(1, wrap.scrollWidth - wrap.clientWidth)
  hScrollThumbWidth.value = thumb
  hScrollThumbLeft.value = (wrap.scrollLeft / maxScroll) * maxThumb
}

function onTableScroll(): void {
  updateDock()
}

let dragStartX = 0
let dragStartScroll = 0

function onThumbDown(event: PointerEvent): void {
  const wrap = tableWrap.value
  if (!wrap) return
  event.preventDefault()
  ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
  dragStartX = event.clientX
  dragStartScroll = wrap.scrollLeft
  window.addEventListener('pointermove', onThumbMove)
  window.addEventListener('pointerup', onThumbUp)
}

function onThumbMove(event: PointerEvent): void {
  const wrap = tableWrap.value
  const track = dockTrack.value
  if (!wrap || !track) return
  const maxThumb = Math.max(1, track.clientWidth - hScrollThumbWidth.value)
  const maxScroll = Math.max(1, wrap.scrollWidth - wrap.clientWidth)
  const delta = event.clientX - dragStartX
  wrap.scrollLeft = dragStartScroll + (delta / maxThumb) * maxScroll
}

function onThumbUp(): void {
  window.removeEventListener('pointermove', onThumbMove)
  window.removeEventListener('pointerup', onThumbUp)
}

function onDockClick(event: MouseEvent): void {
  const wrap = tableWrap.value
  const track = dockTrack.value
  if (!wrap || !track) return
  if ((event.target as HTMLElement).classList.contains('hscroll-thumb')) return
  const rect = track.getBoundingClientRect()
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  const target = ratio * wrap.scrollWidth - wrap.clientWidth / 2
  wrap.scrollLeft = Math.min(wrap.scrollWidth - wrap.clientWidth, Math.max(0, target))
}

const salesUsers = computed(() => users.value)

function contactChannels(item: any): string {
  const values = [item?.phone, item?.whatsapp, item?.wechat].filter(Boolean)
  return values.length ? values.join(' / ') : '—'
}

async function load() {
  const [pageData, sourceData] = await Promise.all([
    api.inquiries.getAll({
      keyword: keyword.value,
      country: country.value,
      status: filterStatus.value,
      page: page.value,
      size,
    }),
    api.inquiries.sourceStats(),
  ])
  inquiries.value = pageData.records || []
  total.value = pageData.total || 0
  pages.value = pageData.pages || 1
  sourceCounts.value = {
    mobile: sourceData.mobile || 0,
    desktop: sourceData.desktop || 0,
    other: sourceData.other || 0,
  }
  if (canAssign.value) {
    users.value = await api.inquiries.assignableUsers()
  }
}

async function loadCountries() {
  countries.value = await api.inquiries.countries()
}

function search() {
  page.value = 1
  load()
}

function reset() {
  keyword.value = ''
  country.value = ''
  filterStatus.value = ''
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

function userName(id: number) {
  return users.value.find((u: any) => u.id === id)?.displayName || `#${id}`
}

function openAssign(q: any) {
  assignTarget.value = q
  selectedAssignee.value = q.assignedTo ?? null
  assignError.value = ''
  assignModalOpen.value = true
}

function openDetail(q: any) {
  detailTarget.value = q
  detailOpen.value = true
}

function closeAssignModal() {
  assignModalOpen.value = false
  assignTarget.value = null
  selectedAssignee.value = null
}

async function confirmAssign() {
  if (!selectedAssignee.value) {
    assignError.value = '请选择业务员'
    return
  }
  assigning.value = true
  assignError.value = ''
  try {
    const result = await api.inquiries.assign(assignTarget.value.id, selectedAssignee.value)
    closeAssignModal()
    await load()
    if (result && result.emailSent === false) {
      alert('分配成功，但通知邮件未发送：' + (result.emailWarning || '请检查邮件通知配置'))
    }
  } catch (e: any) {
    assignError.value = '分配失败: ' + e.message
  } finally {
    assigning.value = false
  }
}

function formatDateTime(d: string) {
  if (!d) return '—'
  // 后端已按北京时间入库，直显存储值，避免浏览器时区二次换算偏移
  return d.slice(0, 16).replace('T', ' ')
}
function statusLabel(s: string) {
  const map: Record<string, string> = { NEW: '待分配', ASSIGNED: '已分配', IN_PROGRESS: '处理中', CLOSED: '已关闭' }
  return map[s] || s
}
onMounted(async () => {
  await Promise.all([load(), loadCountries()]).catch(() => {})
  await nextTick()
  updateDock()
  await nextTick()
  updateDock()
  dockObserver = new ResizeObserver(() => updateDock())
  if (tableWrap.value) dockObserver.observe(tableWrap.value)
  if (dockTrack.value) dockObserver.observe(dockTrack.value)
  window.addEventListener('resize', updateDock)
})

onBeforeUnmount(() => {
  dockObserver?.disconnect()
  dockObserver = null
  window.removeEventListener('resize', updateDock)
  window.removeEventListener('pointermove', onThumbMove)
  window.removeEventListener('pointerup', onThumbUp)
})
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.page-header h1 { margin-bottom: 12px; }
.page-header .source-stats { margin-bottom: 12px; }
.page-header .toolbar { margin-bottom: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 34px; }
h1 { font-size: 22px; margin-bottom: 16px; }
.source-stats { display: flex; gap: 8px; margin-bottom: 16px; }
.source-tag { padding: 3px 10px; border-radius: 10px; font-size: 12px; font-weight: 600; }
.source-tag.mobile { background: #d1ecf1; color: #0c5460; }
.source-tag.desktop { background: #d4edda; color: #155724; }
.source-tag.other { background: var(--yq-gray-200); color: #666; }
.toolbar { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
.filter-input { padding: 6px 12px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; min-width: 240px; }
.filter-select { padding: 6px 12px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; }
.btn-query { padding: 6px 16px; border: none; background: var(--yq-red); color: #fff; border-radius: 4px; font-size: 13px; cursor: pointer; }
.btn-reset { padding: 6px 16px; border: 1px solid var(--yq-gray-200); background: #fff; border-radius: 4px; font-size: 13px; cursor: pointer; }
.table-wrap { overflow-x: auto; overflow-y: hidden; padding-bottom: 6px; border-radius: 6px; scrollbar-width: none; }
.table-wrap::-webkit-scrollbar { width: 0; height: 0; }
.hscroll-dock { position: fixed; left: 220px; right: 0; bottom: 0; height: 18px; z-index: 60; background: #f2f5f7; border-top: 1px solid #e2e8ed; display: flex; align-items: center; padding: 0 12px; box-sizing: border-box; }
.hscroll-track { position: relative; width: 100%; height: 10px; border-radius: 5px; background: #dfe6ec; cursor: pointer; }
.hscroll-thumb { position: absolute; top: 0; left: 0; height: 10px; border-radius: 5px; background: #aebcc8; cursor: grab; transition: background .15s; }
.hscroll-thumb:hover, .hscroll-thumb:active { background: #8fa2b0; }
@media (max-width: 768px) {
  .hscroll-dock { left: 0; }
}
.data-table { width: 100%; min-width: 1840px; table-layout: fixed; border-collapse: separate; border-spacing: 0; font-size: 13px; background: #fff; border: 1px solid var(--yq-gray-200); }
.data-table th { text-align: left; padding: 10px 12px; border-bottom: 2px solid var(--yq-gray-200); font-size: 12px; color: #888; text-wrap: balance; overflow: hidden; }
.data-table td { padding: 10px 12px; border-bottom: 1px solid var(--yq-gray-100); text-wrap: balance; overflow: hidden; }
.data-table a { color: var(--yq-red); text-decoration: none; }
.message-cell { cursor: pointer; text-wrap: balance; }
.message-cell:hover { color: var(--yq-red); }
.num { text-align: center; color: #999; font-size: 12px; }
.status-cell, .assign-cell, .detail-cell { white-space: nowrap; text-wrap: nowrap; background: #fff; }
.sticky-col { position: sticky; z-index: 2; background: #fff; box-shadow: -8px 0 8px -8px rgba(0, 0, 0, 0.25); }
.data-table thead .sticky-col { z-index: 3; background: #fff; }
.col-detail { right: 0; }
td.col-status { background-color: #fff; background-image: linear-gradient(90deg, rgba(0, 0, 0, 0.18) 0, rgba(0, 0, 0, 0.05) 6px, rgba(0, 0, 0, 0) 14px); }
.btn-detail { background: #fff; color: var(--yq-red); border: 1px solid #f0c9c4; border-radius: 4px; padding: 3px 10px; font-size: 12px; cursor: pointer; }
.btn-detail:hover { background: #fff2f0; }
.badge { padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600; }
.badge.NEW { background: #fef3cd; color: #856404; }
.badge.ASSIGNED { background: #d1ecf1; color: #0c5460; }
.badge.IN_PROGRESS { background: #d4edda; color: #155724; }
.badge.CLOSED { background: var(--yq-gray-200); color: #666; }
.badge.source.mobile { background: #d1ecf1; color: #0c5460; }
.badge.source.desktop { background: #d4edda; color: #155724; }
.badge.source.other { background: var(--yq-gray-200); color: #666; }
.ip-cell { word-break: break-all; font-size: 13px; color: #666; }
.assignee { font-size: 12px; color: #666; margin-right: 8px; }
.btn-assign { padding: 4px 10px; border: 1px solid var(--yq-red); color: var(--yq-red); background: #fff; border-radius: 4px; font-size: 12px; cursor: pointer; }
.btn-assign:hover { background: var(--yq-red); color: #fff; }
.empty { text-align: center; color: #999; padding: 20px !important; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 100; display: flex; align-items: center; justify-content: center; }
.modal { background: #fff; padding: 24px; border-radius: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15); width: 420px; max-width: 90vw; }
.modal h2 { margin-bottom: 8px; font-size: 18px; }
.assign-info { font-size: 13px; color: #666; margin-bottom: 16px; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.field select { width: 100%; padding: 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 14px; }
.assign-error { color: red; font-size: 13px; margin-bottom: 12px; }
.actions { display: flex; gap: 8px; margin-top: 16px; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-cancel { background: var(--yq-gray-200); border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.detail-modal {
  width: 560px;
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 32px);
  padding: 0;
}
.detail-modal .modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px;
}
.detail-modal .actions { flex-shrink: 0; }
.detail-modal .modal-header {
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
  padding: 14px 20px;
  flex-shrink: 0;
}
.detail-modal .modal-header h2 { margin: 0; }
.detail-modal .modal-footer {
  border-top: 1px solid #eef3ee;
  padding: 12px 20px;
  flex-shrink: 0;
}
.detail-modal .modal-footer .actions { margin-top: 0; justify-content: flex-end; }
.assign-modal {
  display: flex;
  flex-direction: column;
  padding: 0;
}
.assign-modal .modal-body { padding: 0 24px 24px; }
.assign-modal .modal-header {
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
  padding: 14px 20px;
  flex-shrink: 0;
}
.assign-modal .modal-header h2 { margin: 0; }
.assign-modal .modal-footer {
  border-top: 1px solid #eef3ee;
  padding: 12px 20px;
  flex-shrink: 0;
}
.assign-modal .modal-footer .actions { margin-top: 0; justify-content: flex-end; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; margin-bottom: 16px; }
.detail-grid > div { display: flex; flex-direction: column; gap: 2px; }
.detail-grid label { font-size: 12px; color: #999; }
.detail-grid span { font-size: 14px; color: #333; word-break: break-word; }
.detail-message label { display: block; font-size: 12px; color: #999; margin-bottom: 6px; }
.message-body { white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.7; color: #333; background: var(--yq-gray-50); border: 1px solid var(--yq-gray-100); border-radius: 4px; padding: 12px; max-height: 240px; overflow-y: auto; }
</style>
