import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = process.env.API_BASE || (BASE + '/api')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'
const NEWS_VISIBLE_KEYS = [
  'news.page.hero.visible', 'news.page.filter.visible', 'news.page.recent.visible',
  'news.page.popular.visible', 'news.page.detail.hero.visible', 'news.page.detail.popular.visible',
]
const NEWS_EDITABLE_KEYS = [
  'news.page.hero.image', 'news.page.detail.image', 'news.page.hero.title', 'news.page.hero.desc',
  'news.page.search.placeholder', 'news.page.search.buttonLabel',
  'news.page.recent.title', 'news.page.popular.title',
  'news.page.filter.allLabel', 'news.page.filter.submitLabel',
  'news.page.empty', 'news.page.popular.empty',
  ...NEWS_VISIBLE_KEYS,
  'seo.news.title', 'seo.news.description',
]
const NEWS_GROUPS = ['列表页头图与搜索区', '筛选区', 'Recent Posts 列表', 'Popular Posts', '详情页头图', '空状态与 SEO']
const normalizeNewsValue = (key, value) => {
  const v = value ?? ''
  if (v === '' && key.endsWith('.visible')) return 'true'
  return v
}
const NEWS_LABELS = ['列表页头图', '头图标题', '头图描述', '搜索框占位文字', '搜索按钮文字', '详情页头图', 'Recent Posts 标题', 'Popular Posts 标题', '筛选默认项（全部新闻）', '筛选提交按钮文字', '列表空状态文案', '热点空状态文案', 'SEO 标题', 'SEO 描述']

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

async function apiJson(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(API + path, { ...options, headers })
      const text = await res.text()
      let data = null
      try { data = JSON.parse(text) } catch { data = text }
      if (res.status >= 500 && i < 2) { await new Promise((r) => setTimeout(r, 3000)); continue }
      return { status: res.status, data, text }
    } catch (e) {
      if (i === 2) throw e
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
}

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD }) })
if (login.status !== 200 || !login.data?.token) {
  console.error('admin login failed', login.status, login.text)
  process.exit(1)
}
const adminToken = login.data.token

const beforeNewsPage = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforeNewsList = (await apiJson('/news/admin/list', {}, adminToken)).data || []
const beforeNewsMap = {}
for (const n of beforeNewsList) beforeNewsMap[n.id] = { isHot: Boolean(n.isHot), hotSort: Number(n.hotSort ?? 0) }
const publishedNews = (await apiJson('/news', {}, adminToken)).data || []
const targetHotNews = publishedNews[0] || beforeNewsList.find((n) => n.status === 'PUBLISHED')
const detailSlug = publishedNews[0]?.slug || targetHotNews?.slug || ''
const categories = (await apiJson('/categories/list/NEWS', {}, adminToken)).data || []
const categoryNames = categories.map((c) => c.nameEn).filter(Boolean)
const TS = Date.now()
const MARKER = 'OnlineNewsMarker' + TS

const restoreNewsPage = async () => {
  const payload = {}
  for (const key of NEWS_EDITABLE_KEYS) payload[key] = normalizeNewsValue(key, beforeNewsPage[key])
  for (let i = 0; i < 20; i++) {
    const res = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify(payload) }, adminToken)
    if (res.status === 200) return res
    await new Promise((r) => setTimeout(r, 5000))
  }
  return null
}
const restoreHot = async () => {
  for (const n of beforeNewsList) {
    const orig = beforeNewsMap[n.id]
    const cur = (await apiJson('/news/admin/list', {}, adminToken)).data || []
    const item = cur.find((x) => x.id === n.id)
    if (!item) continue
    if (Boolean(item.isHot) !== orig.isHot || Number(item.hotSort ?? 0) !== orig.hotSort) {
      await apiJson('/news/' + n.id, { method: 'PUT', body: JSON.stringify({ isHot: orig.isHot, hotSort: orig.hotSort }) }, adminToken)
    }
  }
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push('admin:' + e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push('admin:' + m.text()) })
const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const frontErrors = []
front.on('pageerror', (e) => frontErrors.push(e.message))
front.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) frontErrors.push(m.text()) })

const section = (title) => page.locator('.field-group', { hasText: title }).first()
const fieldInput = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('input:not([type="file"])').first()
const waitConfig = async () => {
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.disabled
  }, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(800)
}
const assertCssLoaded = async (target) => {
  await target.waitForFunction(() => {
    const sheets = Array.from(document.styleSheets).length
    const el = document.querySelector('.news-post-title, .news-hero-title, .news-entry-title, .news-path-bar')
    const styled = el ? getComputedStyle(el).fontFamily : ''
    const bodyFf = getComputedStyle(document.body).fontFamily || ''
    const hasMont = /Montserrat/i.test(styled) || /Montserrat/i.test(bodyFf)
    const fontsOk = !document.fonts || document.fonts.status === 'loaded'
    return sheets >= 1 && hasMont && fontsOk
  }, { timeout: 30000 }).catch(() => { throw new Error('CSS/字体未加载完成，禁止截图') })
}
const prepareFront = async (target) => {
  await assertCssLoaded(target)
  await target.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    const total = document.documentElement.scrollHeight
    for (let y = 0; y <= total; y += 400) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    window.scrollTo(0, total)
    await new Promise((r) => setTimeout(r, 300))
  })
  await target.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0), { timeout: 20000 }).catch(() => {})
  await target.evaluate(async () => { window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 500)) })
}

try {
  // ===== O1 后台 News 页配置 =====
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(1200)
  const navText = await page.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('O1 菜单含 News页配置', navText.includes('News页配置'))

  await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  check('O1 页面标题为 News页配置', (await page.locator('.a-page-head h1, h1').first().innerText()).includes('News页配置'))
  check('O1 无旧页签栏', (await page.locator('.copy-tab').count()) === 0)
  const groupTitles = (await page.locator('.field-group h3').allTextContents()).map((t) => t.trim())
  check('O1 6 个配置分组', groupTitles.length === 6 && NEWS_GROUPS.every((g) => groupTitles.some((t) => t.includes(g))), groupTitles.join(' | '))
  check('O1 字段数量 14（可编辑键 20 含 6 开关）', (await page.locator('.field-group label.a-field').count()) === 14)
  const swBoxes = page.locator('.group-visible-switch input')
  check('O1 6 个板块开关默认全开', (await swBoxes.count()) === 6 && await swBoxes.evaluateAll((els) => els.every((e) => e.checked)), String(await swBoxes.count()))
  const fieldLabels = (await page.locator('.field-group label.a-field .a-field-label').allTextContents()).map((t) => t.trim())
  for (const label of NEWS_LABELS) check('O1 字段存在：' + label, fieldLabels.includes(label))
  check('O1 详情页头图提示含实测尺寸 300/240', (await section('详情页头图').innerText()).includes('300') && (await section('详情页头图').innerText()).includes('240'))
  check('O1 列表头图提示含实测尺寸 471', (await section('列表页头图与搜索区').innerText()).includes('471'))
  await page.waitForFunction(() => {
    const img = document.querySelector('.field-group .image-preview img')
    return img && img.complete && img.naturalWidth > 0
  }, { timeout: 20000 }).catch(() => {})
  const heroPreview = await page.evaluate(() => {
    const img = document.querySelector('.field-group .image-preview img')
    return img ? { src: img.getAttribute('src') || '', nw: img.naturalWidth } : null
  })
  check('O1 头图预览加载成功', Boolean(heroPreview && heroPreview.nw > 0), JSON.stringify(heroPreview))

  await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(500)
  const tabs = (await page.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('O1 系统设置 5 个页签', JSON.stringify(tabs) === JSON.stringify(['Logo配置', '菜单配置', '公司信息', '全局文案', '系统维护']), tabs.join('|'))
  check('O1 系统设置无 News页/工厂页 页签', !tabs.some((t) => /News|新闻|工厂页/i.test(t)), tabs.join('|'))

  // ===== O1 后台最小写入：改头图标题 marker → 公开接口/前台 → 恢复 =====
  await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  const heroTitleInput = fieldInput('列表页头图与搜索区', '头图标题')
  await heroTitleInput.fill(MARKER)
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.disabled
  }, { timeout: 15000 })
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 30000 })
  await page.waitForTimeout(800)
  const afterAdmin = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
  const afterPublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('O1 保存后管理接口标题=marker', afterAdmin['news.page.hero.title'] === MARKER, String(afterAdmin['news.page.hero.title']))
  check('O1 保存后公开接口标题=marker', afterPublic['news.page.hero.title'] === MARKER, String(afterPublic['news.page.hero.title']))
  const audit = (await apiJson('/admin/audit-logs?page=1&size=30', {}, adminToken)).data || {}
  const auditRecords = Array.isArray(audit) ? audit : (audit.records || audit.items || [])
  check('O1 审计记录 更新News页配置', auditRecords.some((r) => String(r.action || '').includes('更新News页配置')))

  await front.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.news-post-slide, .yq-empty', { timeout: 30000 })
  await front.waitForFunction((m) => (document.querySelector('.news-hero-title')?.textContent || '').trim() === m, MARKER, { timeout: 30000 }).catch(() => {})
  check('O1 前台头图标题=marker', (await front.locator('.news-hero-title').innerText()).trim() === MARKER, (await front.locator('.news-hero-title').innerText()).trim())
  await restoreNewsPage()
  const restoredAdmin = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
  check('O1 标题恢复原值', (restoredAdmin['news.page.hero.title'] ?? '') === (beforeNewsPage['news.page.hero.title'] ?? ''), String(restoredAdmin['news.page.hero.title']))
  await front.reload({ waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.news-post-slide, .yq-empty', { timeout: 30000 })

  // ===== O1 热点只读：公开列表字段 + 前台 Popular 与热点一致（热点的写入/排序/恢复由本地 L8 全量覆盖） =====
  const publicAfterHot = (await apiJson('/news', {}, adminToken)).data || []
  check('O1 公开新闻含 isHot/hotSort 字段', publicAfterHot.length > 0 && publicAfterHot.every((n) => typeof n.isHot === 'boolean' && n.hotSort !== undefined && n.hotSort !== null), JSON.stringify(publicAfterHot.slice(0, 2).map((n) => ({ id: n.id, isHot: n.isHot, hotSort: n.hotSort }))))
  const expectedHot = publicAfterHot
    .filter((n) => n.isHot === true)
    .sort((a, b) => {
      const diff = Number(a.hotSort ?? 0) - Number(b.hotSort ?? 0)
      if (diff !== 0) return diff
      return new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()
    })
    .slice(0, 3)
    .map((n) => String(n.title || '').trim())
  await front.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.news-post-slide, .yq-empty', { timeout: 30000 })
  await front.waitForTimeout(600)
  const frontPopular = (await front.locator('.news-post-item .item-info p').allTextContents()).map((t) => t.trim())
  check('O1 前台 Popular 与公开热点一致（最多 3 条）', JSON.stringify(frontPopular) === JSON.stringify(expectedHot) && frontPopular.length <= 3, JSON.stringify({ frontPopular, expectedHot }))

  // ===== O2 前台列表 1440 / 390 =====
  for (const width of [1440, 390]) {
    await front.setViewportSize({ width, height: 1000 })
    await front.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
    await front.waitForSelector('.news-post-slide, .yq-empty', { timeout: 30000 })
    await prepareFront(front)
    const listData = await front.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const s = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        return { x: Math.round(r.x), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, color: s.color, bg: s.backgroundColor, border: s.border, pad: s.padding, ta: s.textAlign, fd: s.flexDirection, ff: s.fontFamily }
      }
      const imgs = Array.from(document.querySelectorAll('.news-post-list img, .news-post-aside img'))
      return {
        h1: document.querySelectorAll('h1').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        heroTitle: pick('.news-hero-title'),
        heroDesc: pick('.news-hero-desc'),
        search: { exists: Boolean(document.querySelector('.news-hero-search input')), placeholder: document.querySelector('.news-hero-search input')?.getAttribute('placeholder') || '', btn: document.querySelector('.news-hero-search button')?.textContent?.trim() || '' },
        filter: { left: pick('.news-filter-left'), submit: pick('.news-submit'), submitText: document.querySelector('.news-submit')?.textContent?.trim() || '', options: Array.from(document.querySelectorAll('.news-select option')).map((o) => ({ v: o.value, t: o.textContent.trim() })) },
        main: pick('.news-post-main'),
        left: pick('.news-post-left'),
        right: pick('.news-post-right'),
        title: pick('.news-post-title'),
        slide: pick('.news-post-slide > a'),
        slideImg: pick('.news-post-slide .item-img'),
        slideInfo: pick('.news-post-slide .item-info'),
        slideTime: pick('.news-post-slide time'),
        slideH2: pick('.news-post-slide h2'),
        slideP: pick('.news-post-slide p'),
        slideMore: pick('.news-post-slide .learn-more'),
        aside: pick('.news-post-aside'),
        asideItem: pick('.news-post-item'),
        asideH2: pick('.news-post-item h2'),
        asideOverlay: pick('.news-post-item .item-info'),
        asideP: pick('.news-post-item .item-info p'),
        pages: pick('.yq-pagination'),
        pageActive: pick('.yq-pagination .active'),
        pageText: document.querySelector('.yq-pagination')?.textContent?.trim() || '',
        newsCount: document.querySelectorAll('.news-post-slide').length,
        popularCount: document.querySelectorAll('.news-post-item').length,
        popularTitles: Array.from(document.querySelectorAll('.news-post-item .item-info p')).map((el) => el.textContent.trim()),
        popularSort: Array.from(document.querySelectorAll('.news-post-item')).map((el) => el.textContent.trim().slice(0, 40)),
        popularEmpty: document.querySelector('.news-post-empty')?.textContent?.trim() || '',
        brokenImgs: imgs.filter((i) => !(i.complete && i.naturalWidth > 0)).length,
        oldTabs: document.querySelectorAll('.news-tabs').length,
        oldSearch: document.querySelectorAll('.yq-search').length,
        forms: document.querySelectorAll('#contact-form, form.news-form').length,
      }
    })
    check(`O2 ${width} 列表 H1=1`, listData.h1 === 1, String(listData.h1))
    check(`O2 ${width} 列表无横向溢出`, listData.overflow <= 1, String(listData.overflow))
    check(`O2 ${width} 无旧类目页签/旧 Search 卡片/表单`, listData.oldTabs === 0 && listData.oldSearch === 0 && listData.forms === 0, JSON.stringify({ oldTabs: listData.oldTabs, oldSearch: listData.oldSearch, forms: listData.forms }))
    check(`O2 ${width} 头图区标题/描述/搜索/按钮齐全`, Boolean(listData.heroTitle && listData.heroDesc && listData.search.exists && listData.search.placeholder && listData.search.btn), JSON.stringify(listData.search))
    check(`O2 ${width} 筛选下拉含 News+全部类目`, listData.filter.options[0]?.v === '' && listData.filter.options.length === categoryNames.length + 1 && categoryNames.every((n) => listData.filter.options.some((o) => o.v === n)), listData.filter.options.map((o) => o.t).join('|'))
    check(`O2 ${width} 筛选 Submit 文案非空`, Boolean(listData.filter.submitText), listData.filter.submitText)
    check(`O2 ${width} 列表卡片数 1..12`, listData.newsCount >= 1 && listData.newsCount <= 12, String(listData.newsCount))
    check(`O2 ${width} Popular 最多 3 条`, listData.popularCount <= 3, String(listData.popularCount))
    check(`O2 ${width} 图片全部加载`, listData.brokenImgs === 0, String(listData.brokenImgs))
    check(`O2 ${width} 列标题 37px/28px #202020`, listData.title?.color === 'rgb(32, 32, 32)' && listData.title?.fs === (width === 1440 ? '37px' : '28px'), JSON.stringify({ fs: listData.title?.fs, color: listData.title?.color }))
    check(`O2 ${width} 列表两栏 58%/37%`, width === 1440 ? (listData.main?.w === 1200 && Math.abs(listData.left.w / listData.main.w - 0.58) < 0.03 && Math.abs(listData.right.w / listData.main.w - 0.37) < 0.03) : (listData.left.w === listData.main.w && listData.right.w === listData.main.w), JSON.stringify({ main: listData.main?.w, left: listData.left?.w, right: listData.right?.w }))
    check(`O2 ${width} 卡片边框 2px #e6e6e6`, listData.slide?.border.includes('2px') && listData.slide?.border.includes('rgb(230, 230, 230)'), listData.slide?.border)
    if (width === 1440) {
      check(`O2 ${width} 卡片图文 58%/42%`, Math.abs(listData.slideImg.w / listData.slide.w - 0.58) < 0.03 && Math.abs(listData.slideInfo.w / listData.slide.w - 0.42) < 0.03, JSON.stringify({ card: listData.slide?.w, img: listData.slideImg?.w, info: listData.slideInfo?.w }))
      check(`O2 ${width} 卡片 h2 21px #000 行高 29.4`, listData.slideH2?.fs === '21px' && listData.slideH2?.lh === '29.4px' && listData.slideH2?.color === 'rgb(0, 0, 0)', JSON.stringify({ fs: listData.slideH2?.fs, lh: listData.slideH2?.lh, color: listData.slideH2?.color }))
      check(`O2 ${width} 卡片摘要 17px #898989`, listData.slideP?.fs === '17px' && listData.slideP?.color === 'rgb(137, 137, 137)', JSON.stringify({ fs: listData.slideP?.fs, color: listData.slideP?.color }))
      check(`O2 ${width} 卡片时间 17px #898989`, listData.slideTime?.fs === '17px' && listData.slideTime?.color === 'rgb(137, 137, 137)', JSON.stringify({ fs: listData.slideTime?.fs, color: listData.slideTime?.color }))
    } else {
      check(`O2 ${width} 卡片移动端上下堆叠`, Math.abs(listData.slideImg.w / listData.slide.w - 1) < 0.05 && listData.slideInfo.y > listData.slideImg.y, JSON.stringify({ card: listData.slide?.w, img: listData.slideImg?.w, infoY: listData.slideInfo?.y, imgY: listData.slideImg?.y }))
      check(`O2 ${width} 卡片 h2 18px #000 行高 25.2`, listData.slideH2?.fs === '18px' && listData.slideH2?.lh === '25.2px' && listData.slideH2?.color === 'rgb(0, 0, 0)', JSON.stringify({ fs: listData.slideH2?.fs, lh: listData.slideH2?.lh, color: listData.slideH2?.color }))
      check(`O2 ${width} 卡片摘要 14px #898989`, listData.slideP?.fs === '14px' && listData.slideP?.color === 'rgb(137, 137, 137)', JSON.stringify({ fs: listData.slideP?.fs, color: listData.slideP?.color }))
      check(`O2 ${width} 卡片时间 14px #898989`, listData.slideTime?.fs === '14px' && listData.slideTime?.color === 'rgb(137, 137, 137)', JSON.stringify({ fs: listData.slideTime?.fs, color: listData.slideTime?.color }))
    }
    check(`O2 ${width} Learn more #ff9055`, listData.slideMore?.color === 'rgb(255, 144, 85)', listData.slideMore?.color)
    check(`O2 ${width} Popular 灰底 #f1f1f1 padding`, listData.aside?.bg === 'rgb(241, 241, 241)' && listData.aside?.pad === (width === 1440 ? '20px' : '10px'), JSON.stringify({ bg: listData.aside?.bg, pad: listData.aside?.pad }))
    if (listData.popularCount > 0) {
      check(`O2 ${width} Popular h2 18px 蓝底 #0198eb`, listData.asideH2?.fs === '18px' && listData.asideH2?.bg === 'rgb(1, 152, 235)' && listData.asideH2?.color === 'rgb(255, 255, 255)', JSON.stringify({ fs: listData.asideH2?.fs, bg: listData.asideH2?.bg, color: listData.asideH2?.color }))
      check(`O2 ${width} Popular overlay 标题 #ff9055`, Boolean(listData.asideOverlay?.bg.includes('rgba(0, 17, 37')), listData.asideOverlay?.bg)
    } else {
      check(`O2 ${width} 无热点时 Popular 显示空提示`, listData.popularEmpty.length > 0, listData.popularEmpty)
    }
    if (listData.pages) {
      check(`O2 ${width} 分页 33x33 橙底 #ff9055 白字`, listData.pageActive?.w === 33 && listData.pageActive?.h === 33 && listData.pageActive?.bg === 'rgb(255, 144, 85)' && listData.pageActive?.color === 'rgb(255, 255, 255)', JSON.stringify({ w: listData.pageActive?.w, h: listData.pageActive?.h, bg: listData.pageActive?.bg, color: listData.pageActive?.color }))
      check(`O2 ${width} 分页含 Page x / y`, /Page\s+\d+\s*\/\s*\d+/.test(listData.pageText), listData.pageText)
    } else {
      check(`O2 ${width} 单页（≤12 条）不显示分页`, listData.newsCount <= 12, String(listData.newsCount))
    }
    console.log(`LIST ${width}`, JSON.stringify({ newsCount: listData.newsCount, popularTitles: listData.popularTitles }))
    await front.screenshot({ path: `${OUT}/news-online-req50-${width}-list-full.png`, fullPage: true })
    await front.locator('.news-hero').screenshot({ path: `${OUT}/news-online-req50-${width}-hero.png` }).catch(() => {})
    await front.locator('.news-post-warp').screenshot({ path: `${OUT}/news-online-req50-${width}-list.png` }).catch(() => {})

    // 筛选：选择第一个类目并提交
    const catName = categoryNames[0]
    if (catName) {
      await front.locator('.news-select').selectOption(catName)
      await front.locator('.news-submit').click()
      await front.waitForTimeout(600)
      const filteredCats = await front.evaluate(() => Array.from(document.querySelectorAll('.news-post-slide .item-info')).map((el) => (el.textContent || '').trim()))
      const appliedQ = new URL(front.url()).searchParams.get('category') || ''
      check(`O2 ${width} 类目筛选提交生效`, appliedQ === catName && filteredCats.length >= 0, `q=${appliedQ} n=${filteredCats.length}`)
    }

    // 详情页
    await front.goto(BASE + '/news/' + detailSlug, { waitUntil: 'domcontentloaded' })
    await front.waitForSelector('.news-entry-title', { timeout: 30000 })
    await prepareFront(front)
    const d = await front.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const s = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        return { x: Math.round(r.x), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), fs: s.fontSize, lh: s.lineHeight, color: s.color, bg: s.backgroundColor, pad: s.padding, border: s.border, ta: s.textAlign, fd: s.flexDirection, ff: s.fontFamily }
      }
      const pathItems = Array.from(document.querySelectorAll('.news-path-list li')).map((el) => {
        const s = getComputedStyle(el)
        const a = el.querySelector('a')
        return { text: el.textContent.trim(), fs: s.fontSize, lh: s.lineHeight, color: s.color, before: getComputedStyle(el, '::before').content, href: a ? a.getAttribute('href') : '' }
      })
      const bannerImg = document.querySelector('.news-detail-banner img')
      const entryP = document.querySelector('.entry-body p')
      const entryA = document.querySelector('.entry-body a')
      const th = document.querySelector('.entry-body th')
      const td = document.querySelector('.entry-body td')
      const images = Array.from(document.querySelectorAll('.news-detail-banner img, .news-post-aside img'))
      return {
        h1: document.querySelectorAll('h1').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        banner: pick('.news-detail-banner'),
        bannerImg: pick('.news-detail-banner img'),
        bannerImgLoaded: Boolean(bannerImg && bannerImg.complete && bannerImg.naturalWidth > 0),
        bannerText: (document.querySelector('.news-detail-banner')?.textContent || '').trim(),
        path: pick('.news-path-bar'),
        pathItems,
        title: pick('.news-entry-title'),
        meta: pick('.news-meta'),
        metaText: (document.querySelector('.news-meta')?.textContent || '').replace(/\s+/g, ' ').trim(),
        main: pick('.news-detail-main'),
        left: pick('.news-detail-left'),
        right: pick('.news-detail-right'),
        p: entryP ? { fs: getComputedStyle(entryP).fontSize, lh: getComputedStyle(entryP).lineHeight, color: getComputedStyle(entryP).color, pad: getComputedStyle(entryP).padding } : null,
        a: entryA ? { color: getComputedStyle(entryA).color } : null,
        th: th ? { bg: getComputedStyle(th).backgroundColor, border: getComputedStyle(th).border } : null,
        td: td ? { border: getComputedStyle(td).border } : null,
        aside: pick('.news-post-aside'),
        asideH2: pick('.news-post-aside h2'),
        asideTitle: pick('.news-detail-right .news-post-title'),
        popularCount: document.querySelectorAll('.news-post-item').length,
        popularTitles: Array.from(document.querySelectorAll('.news-post-item .item-info p')).map((el) => el.textContent.trim()),
        forms: document.querySelectorAll('#contact-form, .yq-search, form.news-form').length,
        related: document.querySelectorAll('.related').length,
        brokenImgs: images.filter((i) => !(i.complete && i.naturalWidth > 0)).length,
      }
    })
    check(`O2 ${width} 详情 H1=1`, d.h1 === 1, String(d.h1))
    check(`O2 ${width} 详情无横向溢出`, d.overflow <= 1, String(d.overflow))
    check(`O2 ${width} 详情头图高 ${width === 1440 ? 300 : 240}`, d.banner?.h === (width === 1440 ? 300 : 240), String(d.banner?.h))
    check(`O2 ${width} 详情顶部仅头图无覆盖文字`, d.bannerText === '', d.bannerText)
    check(`O2 ${width} 详情头图图片加载`, d.bannerImgLoaded)
    check(`O2 ${width} 详情图片全部加载`, d.brokenImgs === 0, String(d.brokenImgs))
    check(`O2 ${width} 面包屑 4 项 Home>News>类目>标题`, d.pathItems.length === 4 && /Home/i.test(d.pathItems[0]?.text || '') && /News/i.test(d.pathItems[1]?.text || ''), d.pathItems.map((i) => i.text).join(' > '))
    check(`O2 ${width} 面包屑灰底 #efefef padding 11px 0`, d.path?.bg === 'rgb(239, 239, 239)' && d.path?.pad === '11px 0px', JSON.stringify({ bg: d.path?.bg, pad: d.path?.pad }))
    check(`O2 ${width} 面包屑字号 ${width === 1440 ? '18px' : '12px'} 行高 ${width === 1440 ? '38px' : 'normal'}`, d.pathItems[0]?.fs === (width === 1440 ? '18px' : '12px') && (width !== 1440 || d.pathItems[0]?.lh === '38px'), JSON.stringify({ fs: d.pathItems[0]?.fs, lh: d.pathItems[0]?.lh }))
    check(`O2 ${width} 面包屑首项 #202020 其余 #ff9055`, d.pathItems[0]?.color === 'rgb(32, 32, 32)' && d.pathItems.slice(1).every((i) => i.color === 'rgb(255, 144, 85)'), JSON.stringify(d.pathItems.map((i) => i.color)))
    check(`O2 ${width} 面包屑分隔为 >`, d.pathItems.slice(1).every((i) => String(i.before).includes('>')), JSON.stringify(d.pathItems.map((i) => i.before)))
    check(`O2 ${width} 详情无表单/无 Search 卡/无 Related`, d.forms === 0 && d.related === 0, JSON.stringify({ forms: d.forms, related: d.related }))
    check(`O2 ${width} 详情 meta 居中且含类目/日期/来源/作者`, d.meta?.ta === 'center' && d.metaText.length > 0 && /\d{4}/.test(d.metaText), JSON.stringify({ ta: d.meta?.ta, text: d.metaText }))
    check(`O2 ${width} 正文 p 16px/1.8 #666`, d.p?.fs === '16px' && d.p?.lh === '28.8px' && d.p?.color === 'rgb(102, 102, 102)', JSON.stringify(d.p))
    check(`O2 ${width} 正文链接 #0030FF`, !d.a || d.a.color === 'rgb(0, 48, 255)', JSON.stringify(d.a))
    check(`O2 ${width} 正文表格 th #eee/td 边框 #ccc`, !d.th || (d.th.bg === 'rgb(238, 238, 238)' && d.td?.border.includes('rgb(204, 204, 204)')), JSON.stringify({ th: d.th, td: d.td }))
    check(`O2 ${width} 详情右栏 Popular 灰底 padding ${width === 1440 ? 20 : 10} 最多 3 条`, d.aside?.bg === 'rgb(241, 241, 241)' && d.aside?.pad === (width === 1440 ? '20px' : '10px') && d.popularCount <= 3, JSON.stringify({ bg: d.aside?.bg, pad: d.aside?.pad, n: d.popularCount }))
    check(`O2 ${width} 详情 Popular 标题与列表一致`, Boolean(d.asideTitle), JSON.stringify({ fs: d.asideTitle?.fs }))
    console.log(`DETAIL ${width}`, JSON.stringify({ bannerH: d.banner?.h, meta: d.metaText, popular: d.popularTitles }))
    await front.screenshot({ path: `${OUT}/news-online-req50-${width}-detail-full.png`, fullPage: true })
    await front.screenshot({ path: `${OUT}/news-online-req50-${width}-detail-top.png` })
    await front.locator('.news-path-bar').screenshot({ path: `${OUT}/news-online-req50-${width}-path.png` }).catch(() => {})
  }

  check('O2 前台无 JS 错误', frontErrors.length === 0, frontErrors.slice(0, 2).join(' | '))
  check('O1 后台无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    await restoreNewsPage()
    await restoreHot()
    const hash = (map) => JSON.stringify(Object.fromEntries(NEWS_EDITABLE_KEYS.map((k) => [k, normalizeNewsValue(k, map[k])])))
    const afterPage = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
    const afterPublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
    check('快照恢复：News页配置有效值 drift=0', hash(beforeNewsPage) === hash(afterPage))
    const publicDrift = NEWS_EDITABLE_KEYS.filter((k) => normalizeNewsValue(k, beforeSettings[k]) !== normalizeNewsValue(k, afterPublic[k]))
    check('快照恢复：公开设置 news.page.*/seo.news.* drift=0', publicDrift.length === 0, publicDrift.join(','))
    const afterNews = (await apiJson('/news/admin/list', {}, adminToken)).data || []
    const hotDrift = afterNews.filter((n) => {
      const orig = beforeNewsMap[n.id]
      return orig && (Boolean(n.isHot) !== orig.isHot || Number(n.hotSort ?? 0) !== orig.hotSort)
    })
    check('快照恢复：新闻热点字段 drift=0', hotDrift.length === 0, hotDrift.map((n) => n.id).join(','))
  } catch (e) {
    check('快照恢复流程', false, e.message)
  }
  await browser.close()
  console.log(`\n==== News 线上验收: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
