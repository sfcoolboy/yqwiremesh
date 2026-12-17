<template>
  <div class="page">
    <div class="page-header">
      <h1>
        数据概览
        <select v-model.number="overviewYear" class="month-select">
          <option v-for="y in availableYears" :key="y" :value="y">{{ y }}年</option>
        </select>
      </h1>
      <div class="stats-grid" v-if="canOverview">
        <div class="stat-card"><strong>{{ stats.total ?? 0 }}</strong><span>询单总数</span></div>
        <div class="stat-card sales-only" v-if="canOverview"><strong>{{ stats.mine ?? 0 }}</strong><span>我负责的</span></div>
        <div class="stat-card"><strong>{{ overviewUv }}</strong><span>UV总数</span></div>
        <div class="stat-card"><strong>{{ overviewPv }}</strong><span>PV总数</span></div>
      </div>
    </div>
    <div class="page-body">

    <div class="chart-section" v-if="canTraffic">
      <div class="chart-head">
        <h2 class="chart-title">
          流量统计
          <select v-model.number="visitYear" class="month-select">
            <option v-for="y in visitYears" :key="y" :value="y">{{ y }}年</option>
          </select>
          <select v-if="visitPeriod === 'daily'" v-model.number="visitMonth" class="month-select">
            <option v-for="m in monthOptions" :key="m" :value="m">{{ m }}月</option>
          </select>
        </h2>
        <div class="chart-head-right">
          <div class="chart-toggle">
            <button :class="{ active: visitPeriod === 'daily' }" @click="setVisitPeriod('daily')">按天</button>
            <button :class="{ active: visitPeriod === 'monthly' }" @click="setVisitPeriod('monthly')">按月</button>
          </div>
          <div class="chart-toggle">
            <button :class="{ active: visitChartType === 'line' }" @click="visitChartType = 'line'">折线</button>
            <button :class="{ active: visitChartType === 'bar' }" @click="visitChartType = 'bar'">柱状</button>
          </div>
        </div>
      </div>
      <div class="device-tabs">
        <button
          v-for="d in deviceDevices"
          :key="d.key"
          :class="{ active: visitDevice === d.key }"
          @click="visitDevice = d.key"
        >{{ d.label }}<small v-if="d.key !== 'all'"> {{ d.uv }}</small></button>
      </div>
      <div class="trend-row">
        <div class="trend-card">
          <span class="trend-label">独立访客（UV）</span>
          <strong class="trend-value">{{ visitStats.totalUv ?? 0 }}</strong>
        </div>
        <div class="trend-card">
          <span class="trend-label">页面浏览（PV）</span>
          <strong class="trend-value">{{ visitPvTotal }}</strong>
        </div>
        <div class="trend-card">
          <span class="trend-label">今日独立访客</span>
          <strong class="trend-value">{{ todayUv }}</strong>
        </div>
      </div>
      <div v-if="visitChartType === 'line'" class="line-chart">
        <svg class="line-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="visitLineAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1a7f37" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#1a7f37" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path :d="visitAreaPath" fill="url(#visitLineAreaGradient)" />
          <polyline
            :points="visitLinePoints"
            fill="none"
            stroke="#1a7f37"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <div class="line-points">
          <span
            v-for="(p, i) in visitPoints"
            :key="i"
            class="line-point"
            :style="{ left: p.leftPercent + '%', bottom: p.bottomPercent + '%' }"
            :title="`${visitSeries[i].label}：${visitSeries[i].uv} UV`"
          />
        </div>
        <div class="line-labels">
          <span
            v-for="(item, i) in visitPoints"
            :key="i"
            class="line-label"
            :style="{ left: item.leftPercent + '%' }"
          >{{ showVisitLabel(i) ? visitSeries[i].label : '' }}</span>
        </div>
      </div>
      <div v-else class="daily-chart" :style="{ height: visitChartHeight + 'px' }">
        <div v-for="(count, i) in visitDaily" :key="i" class="day-bar-wrap">
          <span class="day-bar-value">{{ count > 0 ? count : '' }}</span>
          <div
            class="day-bar"
            :class="{ empty: count === 0 }"
            :style="{ height: visitBarHeight(count) + 'px' }"
            :title="`${visitSeries[i].label}：${count} UV`"
          />
          <span class="day-label">{{ showVisitLabel(i) ? visitSeries[i].label : '' }}</span>
        </div>
      </div>
    </div>

    <div class="chart-section" v-if="canInquiryStats">
      <div class="chart-head">
        <h2 class="chart-title">
          询单统计
          <select v-model.number="selectedYear" class="month-select">
            <option v-for="y in availableYears" :key="y" :value="y">{{ y }}年</option>
          </select>
          <select v-if="inquiryPeriod === 'daily'" v-model.number="selectedMonth" class="month-select">
            <option v-for="m in monthOptions" :key="m" :value="m">{{ m }}月</option>
          </select>
        </h2>
        <div class="chart-head-right">
          <div class="chart-toggle">
            <button :class="{ active: inquiryPeriod === 'daily' }" @click="setInquiryPeriod('daily')">按天</button>
            <button :class="{ active: inquiryPeriod === 'monthly' }" @click="setInquiryPeriod('monthly')">按月</button>
          </div>
          <div class="chart-toggle">
            <button :class="{ active: chartType === 'line' }" @click="chartType = 'line'">折线</button>
            <button :class="{ active: chartType === 'bar' }" @click="chartType = 'bar'">柱状</button>
          </div>
        </div>
      </div>
      <div class="trend-row">
        <div class="trend-card">
          <span class="trend-label">{{ inquiryTrend.label1 }}</span>
          <strong class="trend-value">{{ inquiryTrend.value1 }}</strong>
        </div>
        <div class="trend-card">
          <span class="trend-label">{{ inquiryTrend.label2 }}</span>
          <strong class="trend-value" :class="inquiryTrend.class2">{{ inquiryTrend.text2 }}</strong>
          <small class="trend-hint">{{ inquiryTrend.hint2 }}</small>
        </div>
        <div class="trend-card">
          <span class="trend-label">{{ inquiryTrend.label3 }}</span>
          <strong class="trend-value">{{ inquiryTrend.value3 }}</strong>
          <small class="trend-hint">{{ inquiryTrend.hint3 }}</small>
        </div>
      </div>
      <div v-if="chartType === 'line'" class="line-chart">
        <svg class="line-svg" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="lineAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#8B1A1A" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#8B1A1A" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path :d="areaPath" fill="url(#lineAreaGradient)" />
          <polyline
            :points="linePoints"
            fill="none"
            stroke="#8B1A1A"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <div class="line-points">
          <span
            v-for="(p, i) in points"
            :key="i"
            class="line-point"
            :style="{ left: p.leftPercent + '%', bottom: p.bottomPercent + '%' }"
            :title="inquiryPointTitle(i, inquiryCounts[i] ?? 0)"
          />
        </div>
        <div class="line-labels">
          <span
            v-for="(item, i) in points"
            :key="i"
            class="line-label"
            :style="{ left: item.leftPercent + '%' }"
          >{{ showInquiryLabel(i) ? i + 1 : '' }}</span>
        </div>
      </div>
      <div v-else class="daily-chart" :style="{ height: dailyChartHeight + 'px' }">
        <div v-for="(count, i) in inquiryCounts" :key="i" class="day-bar-wrap">
          <span class="day-bar-value">{{ count > 0 ? count : '' }}</span>
          <div
            class="day-bar"
            :class="{ empty: count === 0 }"
            :style="{ height: barHeight(count) + 'px' }"
            :title="inquiryPointTitle(i, count)"
          />
          <span class="day-label">{{ showInquiryLabel(i) ? i + 1 : '' }}</span>
        </div>
      </div>
    </div>

    <div class="chart-section" v-if="canSeo">
      <div class="chart-head">
        <h2 class="chart-title">SEO 关键词</h2>
        <span class="chart-sub">来源：Google Search Console（近 28 天）</span>
      </div>
      <div v-if="!seoData.configured" class="seo-empty">
        尚未配置 Google Search Console 凭证，配置后可查看访客搜索关键词。
      </div>
      <div v-else-if="seoData.error" class="seo-empty">
        关键词拉取失败：{{ seoData.error }}
      </div>
      <div v-else-if="!seoData.queries.length" class="seo-empty">
        近 28 天暂无搜索关键词数据。
      </div>
      <div v-else class="seo-list">
        <div class="seo-row" v-for="q in seoData.queries" :key="q.query">
          <span class="seo-query" :title="q.query">{{ q.query }}</span>
          <div class="seo-bar-wrap">
            <div class="seo-bar" :style="{ width: seoBarWidth(q.clicks) + '%' }" />
          </div>
          <span class="seo-clicks">{{ q.clicks }}</span>
          <span class="seo-meta">{{ q.impressions }} 曝光 · {{ q.ctr }}% CTR · 第 {{ q.position }} 位</span>
        </div>
      </div>
    </div>

    <div class="chart-section" v-if="canAi">
      <div class="chart-head">
        <h2 class="chart-title">AI 来源</h2>
        <span class="chart-sub">近 30 天 · referrer 归因</span>
      </div>
      <div class="ai-summary">
        <div class="ai-stat" v-for="item in aiSummary" :key="item.label">
          <strong>{{ item.pv }}</strong>
          <span>{{ item.label }}</span>
          <small>{{ item.uv }} UV</small>
        </div>
      </div>
      <div v-if="aiSources.length" class="seo-list">
        <div class="seo-row ai-row" v-for="source in aiSources" :key="source.source">
          <span class="seo-query" :title="source.source">{{ source.source }}</span>
          <div class="seo-bar-wrap">
            <div class="seo-bar" :style="{ width: aiBarWidth(source.pv) + '%' }" />
          </div>
          <span class="seo-clicks">{{ source.pv }}</span>
          <span class="seo-meta">{{ source.uv }} UV · {{ source.referrers }} 个 referrer</span>
        </div>
      </div>
      <div v-else class="seo-empty">
        近 30 天暂无 AI 入口 referrer 记录。上线后来自 ChatGPT / Perplexity / Gemini / Claude 的访问会在这里出现。
      </div>
    </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { api } from '../../api'
import type { DeviceSource } from '../../utils/device'
import { hasPermission } from '../../utils/auth'

interface MonthStats {
  total: number
  previousTotal: number
  changePercent: number | null
  elapsedDays: number
  dailyAverage: number
  daysInMonth: number
  daily: number[]
}

const emptyMonthStats = (): MonthStats => ({
  total: 0,
  previousTotal: 0,
  changePercent: null,
  elapsedDays: 0,
  dailyAverage: 0,
  daysInMonth: 31,
  daily: [],
})

const canOverview = computed(() => hasPermission('dashboard.overview'))
const canTraffic = computed(() => hasPermission('dashboard.traffic'))
const canInquiryStats = computed(() => hasPermission('dashboard.inquiry'))
const canSeo = computed(() => hasPermission('dashboard.seo'))
const canAi = computed(() => hasPermission('dashboard.ai'))
const stats = ref<any>({})

const overviewYear = ref(new Date().getFullYear())
const overviewVisit = ref<any>({})
const overviewUv = computed(() => overviewVisit.value.totalUv ?? 0)
const overviewPv = computed(() => overviewVisit.value.totalPv ?? 0)

const currentMonth = ref<MonthStats>(emptyMonthStats())
const chartType = ref<'line' | 'bar'>('line')
const inquiryPeriod = ref<'daily' | 'monthly'>('daily')

const now = new Date()
const selectedYear = ref(now.getFullYear())
const selectedMonth = ref(now.getMonth() + 1)
const availableYears = ref<number[]>([now.getFullYear()])
const monthOptions = Array.from({ length: 12 }, (_, i) => i + 1)

const DAY_BAR_UNIT = 24
const MAX_DAY_BAR = 200
const DAY_LABEL_SPACE = 48
const LINE_BOTTOM = 8
const LINE_TOP = 92

const daily = computed(() => currentMonth.value.daily || [])

// 询单统计按月所需的年度数据（按 selectedYear 加载）
const inquiryYearly = ref<any>({})

// 按月：取所选年份 1-12 月计数
const monthlyCounts = computed<number[]>(() => {
  const m = (inquiryYearly.value && inquiryYearly.value.monthly) || {}
  return Array.from({ length: 12 }, (_, i) => {
    const key = (selectedYear.value || 0) + '-' + String(i + 1).padStart(2, '0')
    return m[key] ?? 0
  })
})

// 按天/按月切换后的计数序列，供折线/柱状共用
const inquiryCounts = computed<number[]>(() =>
  inquiryPeriod.value === 'daily' ? daily.value : monthlyCounts.value
)

const points = computed(() => {
  const data = inquiryCounts.value
  if (!data.length) return []
  const max = Math.max(...data, 1)
  return data.map((count: number, i: number) => ({
    leftPercent: data.length === 1 ? 50 : (i / (data.length - 1)) * 100,
    bottomPercent: LINE_BOTTOM + (count / max) * (LINE_TOP - LINE_BOTTOM),
  }))
})

const linePoints = computed(() =>
  points.value.map((p: any) => `${p.leftPercent * 10},${100 - p.bottomPercent}`).join(' ')
)

const areaPath = computed(() => {
  const pts = points.value
  if (!pts.length) return ''
  const coords = pts.map((p: any) => ({ x: p.leftPercent * 10, y: 100 - p.bottomPercent }))
  let d = `M 0,100 L ${coords[0].x},${coords[0].y}`
  for (let i = 1; i < coords.length; i++) {
    d += ` L ${coords[i].x},${coords[i].y}`
  }
  d += ' L 1000,100 Z'
  return d
})

const barHeight = (count: number) => (count > 0 ? Math.min(count * DAY_BAR_UNIT, MAX_DAY_BAR) : 2)

const dailyChartHeight = computed(() => {
  const max = Math.max(...inquiryCounts.value, 1)
  return Math.min(max * DAY_BAR_UNIT, MAX_DAY_BAR) + DAY_LABEL_SPACE
})

const trendText = computed(() => {
  const p = currentMonth.value.changePercent
  if (p === null || p === undefined) {
    return (currentMonth.value.total ?? 0) > 0 ? '本月新增' : '—'
  }
  if (p > 0) return `↑ ${p}%`
  if (p < 0) return `↓ ${Math.abs(p)}%`
  return '— 持平'
})

const trendClass = computed(() => {
  const p = currentMonth.value.changePercent
  if (p === null || p === undefined) {
    return (currentMonth.value.total ?? 0) > 0 ? 'up' : 'flat'
  }
  return p > 0 ? 'up' : p < 0 ? 'down' : 'flat'
})

const showInquiryLabel = (i: number) => {
  if (inquiryPeriod.value === 'monthly') {
    return i % 2 === 0 || i === 11
  }
  const day = i + 1
  const total = currentMonth.value.daysInMonth || 31
  return day === 1 || day % 5 === 0 || day === total
}

const inquiryPointTitle = (i: number, count: number) =>
  inquiryPeriod.value === 'daily' ? `${i + 1}日：${count} 条` : `${i + 1}月：${count} 条`

// 询单统计趋势卡：按天/按月两种口径
const inquiryTrend = computed(() => {
  if (inquiryPeriod.value === 'daily') {
    const cm = currentMonth.value
    return {
      label1: `${selectedMonth.value} 月询单`,
      value1: cm.total ?? 0,
      label2: '环比上月',
      text2: trendText.value,
      class2: trendClass.value,
      hint2: `上月 ${cm.previousTotal ?? 0} 条`,
      label3: '日均询单',
      value3: cm.dailyAverage ?? 0,
      hint3: `已过 ${cm.elapsedDays ?? 0} 天`,
    }
  }
  const total = inquiryYearly.value.total ?? 0
  const prev = inquiryYearly.value.previousYearTotal ?? 0
  let text2: string
  let class2: string
  if (prev > 0) {
    const p = Math.round((total - prev) * 1000.0 / prev) / 10.0
    if (p > 0) { text2 = `↑ ${p}%`; class2 = 'up' }
    else if (p < 0) { text2 = `↓ ${Math.abs(p)}%`; class2 = 'down' }
    else { text2 = '— 持平'; class2 = 'flat' }
  } else {
    text2 = total > 0 ? '今年新增' : '—'
    class2 = total > 0 ? 'up' : 'flat'
  }
  return {
    label1: `${selectedYear.value} 年询单`,
    value1: total,
    label2: '环比去年',
    text2,
    class2,
    hint2: `去年 ${prev} 条`,
    label3: '月均询单',
    value3: inquiryYearly.value.monthlyAverage ?? 0,
    hint3: '全年 12 个月',
  }
})

// ===== 流量统计（需求2） =====
const visitStats = ref<any>({})
const visitPeriod = ref<'daily' | 'monthly'>('daily')
const visitChartType = ref<'line' | 'bar'>('line')
const visitDevice = ref<'all' | DeviceSource>('all')

const visitNow = new Date()
const visitYear = ref(visitNow.getFullYear())
const visitMonth = ref(visitNow.getMonth() + 1)
const visitYears = ref<number[]>([visitNow.getFullYear(), visitNow.getFullYear() - 1, visitNow.getFullYear() - 2])

const deviceDevices = computed(() => {
  const bd = visitStats.value.byDevice || {}
  return [
    { key: 'all' as const, label: '全部', uv: visitStats.value.totalUv ?? 0 },
    { key: 'mobile' as const, label: '移动端', uv: bd.mobile?.uv ?? 0 },
    { key: 'desktop' as const, label: 'PC端', uv: bd.desktop?.uv ?? 0 },
    { key: 'other' as const, label: '其他', uv: bd.other?.uv ?? 0 },
  ]
})

// PV 总数随页签联动："全部"取全局合计，其余取该终端的 PV
const visitPvTotal = computed<number>(() => {
  if (visitDevice.value === 'all') return visitStats.value.totalPv ?? 0
  const bd = visitStats.value.byDevice || {}
  return bd[visitDevice.value]?.pv ?? 0
})

// 按所选终端过滤后的 UV 序列，"全部"取合计 UV
const visitSeries = computed<any[]>(() => {
  const series = (visitStats.value.series as any[]) || []
  if (visitDevice.value === 'all') return series
  return series.map((item: any) => ({ ...item, uv: item[visitDevice.value] ?? 0 }))
})

const visitDaily = computed<number[]>(() => visitSeries.value.map((i: any) => Number(i.uv ?? 0)))

const VISIT_BAR_UNIT = 2
const VISIT_MAX_BAR = 120
const VISIT_LABEL_SPACE = 48

const visitPoints = computed<{ leftPercent: number; bottomPercent: number }[]>(() => {
  const data = visitDaily.value
  if (!data.length) return []
  const max = Math.max(...data, 1)
  return data.map((count: number, i: number) => ({
    leftPercent: data.length === 1 ? 50 : (i / (data.length - 1)) * 100,
    bottomPercent: LINE_BOTTOM + (count / max) * (LINE_TOP - LINE_BOTTOM),
  }))
})

const visitLinePoints = computed(() =>
  visitPoints.value.map((p: any) => `${p.leftPercent * 10},${100 - p.bottomPercent}`).join(' ')
)

const visitAreaPath = computed(() => {
  const pts = visitPoints.value
  if (!pts.length) return ''
  const coords = pts.map((p: any) => ({ x: p.leftPercent * 10, y: 100 - p.bottomPercent }))
  let d = `M 0,100 L ${coords[0].x},${coords[0].y}`
  for (let i = 1; i < coords.length; i++) {
    d += ` L ${coords[i].x},${coords[i].y}`
  }
  d += ' L 1000,100 Z'
  return d
})

const visitBarHeight = (count: number) => (count > 0 ? Math.min(count * VISIT_BAR_UNIT, VISIT_MAX_BAR) : 2)

const visitChartHeight = computed(() => {
  const max = Math.max(...visitDaily.value, 1)
  return Math.min(max * VISIT_BAR_UNIT, VISIT_MAX_BAR) + VISIT_LABEL_SPACE
})

const showVisitLabel = (i: number) => {
  if (!visitSeries.value[i]) return false
  if (visitPeriod.value === 'monthly') {
    return i % 2 === 0 || i === 11
  }
  const day = i + 1
  return day === 1 || day % 5 === 0 || day === visitSeries.value.length
}

const todayUv = computed(() => {
  if (visitPeriod.value !== 'daily') return 0
  const now = new Date()
  const label = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const item = (visitStats.value.series || []).find((i: any) => i.label === label)
  return item ? item.uv ?? 0 : 0
})

async function loadVisitStats() {
  try {
    visitStats.value = await api.stats.visits({
      period: visitPeriod.value,
      year: visitYear.value,
      month: visitPeriod.value === 'daily' ? visitMonth.value : undefined,
    })
  } catch {
    visitStats.value = {}
  }
}

function setVisitPeriod(p: 'daily' | 'monthly') {
  visitPeriod.value = p
  loadVisitStats()
}

// ===== SEO 关键词（需求2） =====
const seoData = ref<any>({ configured: false, queries: [] })

const seoMaxClicks = computed(() =>
  Math.max(...(seoData.value.queries || []).map((q: any) => q.clicks), 1)
)
const seoBarWidth = (clicks: number) => Math.round((clicks / seoMaxClicks.value) * 100)

async function loadSeoQueries() {
  try {
    seoData.value = await api.stats.seoQueries(20)
  } catch {
    seoData.value = { configured: false, queries: [] }
  }
}

// ===== AI 来源归因（GEO 阶段1） =====
const aiReferrers = ref<any>({ days: 30, totalPv: 0, sources: [], referrers: [] })
const AI_SOURCES = ['ChatGPT', 'Perplexity', 'Gemini', 'Claude', 'Copilot / Bing']

const aiSources = computed(() =>
  (aiReferrers.value.sources || []).filter((source: any) => AI_SOURCES.includes(source.source))
)

const aiSummary = computed(() =>
  AI_SOURCES.map((label) => {
    const item = aiSources.value.find((source: any) => source.source === label)
    return { label, pv: item?.pv ?? 0, uv: item?.uv ?? 0 }
  })
)

const aiMaxPv = computed(() => Math.max(...aiSources.value.map((source: any) => source.pv), 1))
const aiBarWidth = (pv: number) => Math.round((pv / aiMaxPv.value) * 100)

async function loadAiReferrers() {
  try {
    aiReferrers.value = await api.stats.referrers(30)
  } catch {
    aiReferrers.value = { days: 30, totalPv: 0, sources: [], referrers: [] }
  }
}

async function loadMonthStats() {
  try {
    currentMonth.value = await api.inquiries.currentMonthStats(selectedYear.value, selectedMonth.value)
  } catch {
    currentMonth.value = emptyMonthStats()
  }
}

async function loadInquiryYearly() {
  try {
    inquiryYearly.value = await api.inquiries.stats(selectedYear.value)
  } catch {
    inquiryYearly.value = {}
  }
}

async function loadOverviewStats() {
  try {
    stats.value = await api.inquiries.stats(overviewYear.value)
  } catch {
    stats.value = {}
  }
  if (canTraffic.value) {
    try {
      overviewVisit.value = await api.stats.visits({ period: 'monthly', year: overviewYear.value })
    } catch {
      overviewVisit.value = {}
    }
  }
}

function setInquiryPeriod(p: 'daily' | 'monthly') {
  inquiryPeriod.value = p
  if (p === 'monthly') loadInquiryYearly()
  else loadMonthStats()
}

watch([selectedYear, selectedMonth], () => {
  if (canInquiryStats.value) {
    if (inquiryPeriod.value === 'monthly') loadInquiryYearly()
    else loadMonthStats()
  }
})

watch(overviewYear, () => {
  if (canOverview.value) loadOverviewStats()
})

watch([visitYear, visitMonth], () => {
  if (canTraffic.value) loadVisitStats()
})

async function load() {
  if (canOverview.value || canInquiryStats.value) {
    try {
      availableYears.value = await api.inquiries.availableYears()
    } catch {
      availableYears.value = [now.getFullYear()]
    }
  }
  if (canOverview.value) await loadOverviewStats()
  if (canInquiryStats.value) {
    await loadMonthStats()
    await loadInquiryYearly()
  }
  const tasks = []
  if (canTraffic.value) tasks.push(loadVisitStats())
  if (canSeo.value) tasks.push(loadSeoQueries())
  if (canAi.value) tasks.push(loadAiReferrers())
  await Promise.all(tasks)
}

onMounted(load)
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.page-header h1 { margin-bottom: 16px; }
.page-header .stats-grid { margin-bottom: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
h1 { font-size: 22px; margin-bottom: 20px; }
h2 { font-size: 16px; margin-bottom: 20px; color: var(--yq-gray-800); }
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
.stat-card { background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 20px; text-align: center; }
.stat-card.sales-only { border-left: 3px solid var(--yq-red); }
.stat-card strong { display: block; font-size: 32px; color: var(--yq-red); }
.stat-card span { font-size: 12px; color: #888; text-transform: uppercase; }
.chart-section { background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 20px; margin-bottom: 24px; }
.chart-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.chart-head h2 { margin-bottom: 0; }
.chart-title { display: flex; align-items: center; gap: 8px; }
.month-select { padding: 4px 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-family: var(--font-sans); font-size: 13px; color: var(--yq-gray-800); background: #fff; cursor: pointer; }
.month-select:focus { outline: none; border-color: var(--yq-red); }
.chart-sub { font-size: 12px; color: #999; }
.chart-head-right { display: flex; align-items: center; gap: 16px; }
.chart-toggle { display: inline-flex; border: 1px solid var(--yq-gray-200); border-radius: 4px; overflow: hidden; }
.chart-toggle button { padding: 5px 14px; border: none; background: #fff; font-size: 12px; color: #666; cursor: pointer; }
.chart-toggle button + button { border-left: 1px solid var(--yq-gray-200); }
.chart-toggle button.active { background: var(--yq-red); color: #fff; }
.trend-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px; }
.trend-card { background: var(--yq-gray-50); border: 1px solid var(--yq-gray-100); border-radius: 6px; padding: 14px 16px; }
.trend-label { font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 0.06em; }
.trend-value { display: block; margin-top: 4px; font-size: 26px; color: var(--yq-gray-900); }
.trend-value.up { color: #1a7f37; }
.trend-value.down { color: #c0392b; }
.trend-value.flat { color: #888; }
.trend-hint { display: block; margin-top: 2px; font-size: 11px; color: #999; }
.daily-chart { display: flex; align-items: flex-end; gap: 3px; padding-top: 8px; }
.line-chart { position: relative; height: 220px; padding-bottom: 24px; }
.line-svg { position: absolute; left: 0; right: 0; top: 0; height: calc(100% - 24px); width: 100%; }
.line-points { position: absolute; left: 0; right: 0; top: 0; height: calc(100% - 24px); }
.line-point { position: absolute; width: 6px; height: 6px; border-radius: 50%; background: var(--yq-red); transform: translate(-50%, 50%); box-shadow: 0 0 0 2px #fff; }
.line-labels { position: absolute; left: 0; right: 0; bottom: 0; height: 20px; }
.line-label { position: absolute; transform: translateX(-50%); font-size: 9px; color: #999; white-space: nowrap; }
.day-bar-wrap { flex: 1; height: 100%; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 3px; }
.day-bar { width: 100%; max-width: 18px; background: var(--yq-red); border-radius: 2px 2px 0 0; min-height: 2px; transition: height 0.3s; }
.day-bar.empty { background: var(--yq-gray-200); }
.day-bar-value { font-size: 9px; font-weight: 600; color: var(--yq-gray-600); }
.day-label { font-size: 9px; color: #999; white-space: nowrap; }
@media (max-width: 600px) { .stats-grid { grid-template-columns: 1fr; } }
.device-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
.device-tabs button { padding: 5px 12px; border: 1px solid var(--yq-gray-200); border-radius: 4px; background: #fff; font-size: 12px; color: #666; cursor: pointer; }
.device-tabs button.active { border-color: var(--yq-red); color: var(--yq-red); background: #fff5f5; }
.device-tabs small { margin-left: 4px; color: #999; }
.seo-list { display: flex; flex-direction: column; gap: 10px; }
.seo-row { display: grid; grid-template-columns: 180px 1fr 56px 150px; align-items: center; gap: 12px; }
.seo-query { font-size: 13px; color: var(--yq-gray-800); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.seo-bar-wrap { height: 10px; background: var(--yq-gray-50); border-radius: 5px; overflow: hidden; }
.seo-bar { height: 100%; background: var(--yq-red); border-radius: 5px; min-width: 2px; }
.seo-clicks { font-size: 13px; font-weight: 600; color: var(--yq-gray-900); text-align: right; }
.seo-meta { font-size: 11px; color: #999; text-align: right; }
.seo-empty { padding: 24px 0; text-align: center; color: #999; font-size: 13px; }
.ai-summary { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-bottom: 18px; }
.ai-stat { background: var(--yq-gray-50); border: 1px solid var(--yq-gray-100); border-radius: 6px; padding: 12px 14px; }
.ai-stat strong { display: block; font-size: 24px; line-height: 1.2; color: var(--yq-gray-900); }
.ai-stat span { display: block; margin-top: 2px; font-size: 12px; color: #666; }
.ai-stat small { display: block; margin-top: 2px; font-size: 11px; color: #999; }
.ai-row { grid-template-columns: 180px 1fr 56px 180px; }
@media (max-width: 900px) {
  .ai-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ai-row { grid-template-columns: 1fr; gap: 6px; }
  .ai-row .seo-clicks, .ai-row .seo-meta { text-align: left; }
}
</style>
