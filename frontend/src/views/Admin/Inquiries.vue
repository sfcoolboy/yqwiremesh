<template>
  <div class="a-page">
    <PageHeader title="询单管理" desc="处理客户询单、分配负责人并跟踪状态">
      <template #spec>
        <div class="a-row">
          <StatusTag tone="info">移动端 {{ sourceCounts.mobile }}</StatusTag>
          <StatusTag tone="ok">PC端 {{ sourceCounts.desktop }}</StatusTag>
          <StatusTag tone="neutral">其他 {{ sourceCounts.other }}</StatusTag>
        </div>
      </template>
    </PageHeader>

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>

      <form class="a-search-form a-surface" @submit.prevent="search">
        <label class="a-field is-wide">
          <span class="a-field-label">搜索</span>
          <input v-model="keyword" class="a-input" placeholder="客户姓名 / 公司 / 询单内容 / 感兴趣产品" />
        </label>
        <label class="a-field">
          <span class="a-field-label">国家/地区</span>
          <select v-model="country" class="a-select">
            <option value="">全部国家/地区</option>
            <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
          </select>
        </label>
        <label class="a-field">
          <span class="a-field-label">状态</span>
          <select v-model="filterStatus" class="a-select">
            <option value="">全部状态</option>
            <option value="NEW">待分配</option>
            <option value="ASSIGNED">已分配</option>
            <option value="IN_PROGRESS">处理中</option>
            <option value="CLOSED">已关闭</option>
          </select>
        </label>
        <div class="a-search-actions">
          <button type="button" class="a-btn a-btn-secondary" @click="reset">重置</button>
          <button type="submit" class="a-btn a-btn-primary">查询</button>
        </div>
      </form>

      <section class="a-surface table-panel">
        <div class="a-table-wrap" ref="tableWrap" @scroll="onTableScroll">
          <table class="a-table a-table-fixed">
            <colgroup>
              <col style="width:56px">
              <col style="width:130px">
              <col style="width:110px">
              <col style="width:140px">
              <col style="width:170px">
              <col style="width:120px">
              <col style="width:160px">
              <col style="width:140px">
              <col style="width:280px">
              <col style="width:80px">
              <col style="width:170px">
              <col style="width:96px">
              <col v-if="canAssign" style="width:96px">
              <col style="width:96px">
            </colgroup>
            <thead>
              <tr>
                <th class="a-num">#</th>
                <th>询单时间</th>
                <th>客户姓名</th>
                <th>客户所在公司</th>
                <th>客户邮箱</th>
                <th>客户所在国家/地区</th>
                <th>感兴趣产品</th>
                <th>电话 / WhatsApp / WeChat</th>
                <th>询单内容</th>
                <th>来源</th>
                <th>IP地址</th>
                <th class="sticky-col col-status" :style="{ right: canAssign ? '192px' : '96px' }">状态</th>
                <th v-if="canAssign" class="sticky-col col-assign" :style="{ right: '96px' }">分配给</th>
                <th class="sticky-col col-detail">详情</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(q, idx) in inquiries" :key="q.id">
                <td class="a-num">{{ (page - 1) * size + idx + 1 }}</td>
                <td class="mono">{{ formatDateTime(q.createTime) }}</td>
                <td :title="q.name">{{ q.name }}</td>
                <td :title="q.company || ''">{{ q.company || '—' }}</td>
                <td><a :href="'mailto:' + q.email" class="a-link" :title="q.email">{{ q.email }}</a></td>
                <td :title="q.country || ''">{{ q.country || '—' }}</td>
                <td :title="q.interestedProduct || ''">{{ q.interestedProduct || '—' }}</td>
                <td :title="contactChannels(q)">{{ contactChannels(q) }}</td>
                <td class="message-cell" :title="q.message" @click="openDetail(q)"><span class="message-text">{{ q.message || '—' }}</span></td>
                <td><StatusTag :tone="q.source === 'mobile' ? 'info' : q.source === 'desktop' ? 'ok' : 'neutral'">{{ sourceLabel(q.source) }}</StatusTag></td>
                <td class="mono ip-cell" :title="q.ip || ''">{{ q.ip || '—' }}</td>
                <td class="sticky-col col-status" :style="{ right: canAssign ? '192px' : '96px' }">
                  <StatusTag :tone="statusTone(q.status)">{{ statusLabel(q.status) }}</StatusTag>
                </td>
                <td v-if="canAssign" class="sticky-col col-assign" :style="{ right: '96px' }">
                  <div class="assign-cell">
                    <span v-if="q.assignedTo" class="assign-name" :title="userName(q.assignedTo)">{{ userName(q.assignedTo) }}</span>
                    <button type="button" class="a-btn a-btn-text assign-btn" @click="openAssign(q)">{{ q.assignedTo ? '改派' : '分配' }}</button>
                  </div>
                </td>
                <td class="sticky-col col-detail">
                  <button type="button" class="a-btn a-btn-text" @click="openDetail(q)">查看</button>
                </td>
              </tr>
              <tr v-if="!inquiries.length">
                <td :colspan="canAssign ? 14 : 13">
                  <EmptyState title="暂无询单" desc="调整筛选条件后再试" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Pagination v-if="pages > 1" :page="page" :pages="pages" :total="total" @prev="prevPage" @next="nextPage" />
      </section>
    </div>

    <div v-if="hScrollVisible" class="hscroll-dock">
      <div class="hscroll-track" ref="dockTrack" @click="onDockClick">
        <div
          class="hscroll-thumb"
          :style="{ width: hScrollThumbWidth + 'px', transform: 'translateX(' + hScrollThumbLeft + 'px)' }"
          @pointerdown="onThumbDown"
        />
      </div>
    </div>

    <div v-if="detailOpen" class="a-modal-overlay" @click.self="detailOpen = false">
      <div class="a-modal a-modal-lg" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div class="a-modal-head">
          <h2 id="detail-title" class="a-modal-title">询单详情</h2>
          <p class="a-modal-sub">{{ detailTarget?.name }} · {{ detailTarget?.company || '—' }}</p>
        </div>
        <div class="a-modal-body">
          <div class="detail-grid">
            <div><span class="detail-label">询单时间</span><span>{{ formatDateTime(detailTarget?.createTime) }}</span></div>
            <div><span class="detail-label">客户姓名</span><span>{{ detailTarget?.name }}</span></div>
            <div><span class="detail-label">客户所在公司</span><span>{{ detailTarget?.company || '—' }}</span></div>
            <div><span class="detail-label">客户邮箱</span><span><a :href="'mailto:' + detailTarget?.email" class="a-link">{{ detailTarget?.email }}</a></span></div>
            <div><span class="detail-label">客户所在国家/地区</span><span>{{ detailTarget?.country || '—' }}</span></div>
            <div><span class="detail-label">感兴趣产品</span><span>{{ detailTarget?.interestedProduct || '—' }}</span></div>
            <div><span class="detail-label">电话</span><span>{{ detailTarget?.phone || '—' }}</span></div>
            <div><span class="detail-label">WhatsApp</span><span>{{ detailTarget?.whatsapp || '—' }}</span></div>
            <div><span class="detail-label">WeChat</span><span>{{ detailTarget?.wechat || '—' }}</span></div>
            <div><span class="detail-label">来源</span><span>{{ sourceLabel(detailTarget?.source) }}</span></div>
            <div><span class="detail-label">IP地址</span><span>{{ detailTarget?.ip || '—' }}</span></div>
            <div><span class="detail-label">状态</span><span>{{ statusLabel(detailTarget?.status) }}</span></div>
            <div v-if="canAssign"><span class="detail-label">负责人</span><span>{{ detailTarget?.assignedTo ? userName(detailTarget.assignedTo) : '未分配' }}</span></div>
          </div>
          <div class="detail-message">
            <span class="detail-label">询单内容</span>
            <div class="message-body">{{ detailTarget?.message || '—' }}</div>
          </div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="detailOpen = false">关闭</button>
        </div>
      </div>
    </div>

    <div v-if="assignModalOpen" class="a-modal-overlay" @click.self="closeAssignModal">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="assign-title">
        <div class="a-modal-head">
          <h2 id="assign-title" class="a-modal-title">{{ assignTarget?.assignedTo ? '重新分配询单' : '分配询单' }}</h2>
          <p class="a-modal-sub">{{ assignTarget?.name }} · {{ assignTarget?.company || '—' }} · {{ assignTarget?.country || '—' }}</p>
        </div>
        <div class="a-modal-body">
          <label class="a-field">
            <span class="a-field-label">选择业务员</span>
            <select v-model="selectedAssignee" class="a-select">
              <option :value="null">请选择…</option>
              <option v-for="u in salesUsers" :key="u.id" :value="u.id">{{ u.displayName || u.username }}</option>
            </select>
          </label>
          <p v-if="assignError" class="a-field-error" role="alert">{{ assignError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closeAssignModal">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="assigning" @click="confirmAssign">{{ assigning ? '分配中…' : '确定' }}</button>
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
import PageHeader from '../../components/Admin/PageHeader.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'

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
const pageNotice = ref('')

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
      pageNotice.value = '分配成功，但通知邮件未发送：' + (result.emailWarning || '请检查邮件通知配置')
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
function statusTone(s: string): 'neutral' | 'info' | 'ok' | 'danger' {
  const map: Record<string, 'neutral' | 'info' | 'ok' | 'danger'> = { NEW: 'neutral', ASSIGNED: 'info', IN_PROGRESS: 'ok', CLOSED: 'neutral' }
  return map[s] || 'neutral'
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
.table-panel { border-radius: var(--r-lg); overflow: hidden; }
.a-table-wrap { padding-bottom: 0; scrollbar-width: none; }
.a-table-wrap::-webkit-scrollbar { width: 0; height: 0; }
.a-table.a-table-fixed { width: 1684px; min-width: 1684px; table-layout: fixed; border-spacing: 0; }
.a-table-fixed th { white-space: normal; overflow: hidden; text-wrap: balance; }
.a-table-fixed td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-wrap: nowrap; }
.a-table-fixed td.mono { white-space: nowrap; }
.a-table-fixed td .a-link { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: middle; }
.a-num { text-align: center; color: var(--ink-faint); font-size: 12px; }
.message-cell { cursor: pointer; white-space: normal; }
.message-cell:hover { color: var(--blue); }
.message-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; text-overflow: ellipsis; white-space: normal; word-break: break-word; line-height: 1.5; max-height: 4.5em; }
.ip-cell { color: var(--ink-muted); }
.sticky-col { position: sticky; z-index: 2; background: var(--surface-solid); box-shadow: -8px 0 8px -8px rgba(0, 0, 0, .18); white-space: nowrap; }
.a-table thead .sticky-col { z-index: 3; background: var(--surface-solid); }
.col-detail { right: 0; }
.col-assign { white-space: nowrap; }
.assign-cell { display: flex; flex-direction: row; align-items: center; gap: 4px; min-width: 0; white-space: nowrap; }
.assign-name { flex: 1; min-width: 0; max-width: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-muted); font-size: 12px; line-height: 1.35; }
.assign-btn { flex: none; height: auto; padding: 0; font-size: 12px; line-height: 1.35; }

.hscroll-dock { position: fixed; left: var(--rail-w); right: 0; bottom: 0; height: 18px; z-index: 60; background: var(--canvas); border-top: 1px solid var(--line); display: flex; align-items: center; padding: 0 12px; box-sizing: border-box; }
.hscroll-track { position: relative; width: 100%; height: 10px; border-radius: 5px; background: rgba(var(--shade), .1); cursor: pointer; }
.hscroll-thumb { position: absolute; top: 0; left: 0; height: 10px; border-radius: 5px; background: rgba(var(--shade), .28); cursor: grab; transition: background .15s; }
.hscroll-thumb:hover, .hscroll-thumb:active { background: rgba(var(--shade), .42); }

.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; margin-bottom: 16px; }
.detail-grid > div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.detail-label { font-size: 12px; color: var(--ink-soft); }
.detail-grid > div > span:last-child { font-size: 13.5px; color: var(--ink); word-break: break-word; }
.detail-message { display: flex; flex-direction: column; gap: 6px; }
.message-body { white-space: pre-wrap; word-break: break-word; font-size: 13.5px; line-height: 1.7; color: var(--ink); background: var(--groove-bg); border: 1px solid var(--line); border-radius: var(--r-sm); padding: 12px; max-height: 240px; overflow-y: auto; }

@media (max-width: 820px) {
  .hscroll-dock { left: 0; }
  .detail-grid { grid-template-columns: 1fr; }
}
</style>
