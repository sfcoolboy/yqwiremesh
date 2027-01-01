import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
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
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, text }
}

const login = async (username, password) => apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
const adminLogin = await login('admin', 'admin123')
if (adminLogin.status !== 200 || !adminLogin.data?.token) {
  console.error('admin login failed', adminLogin.status, adminLogin.text)
  process.exit(1)
}
const adminToken = adminLogin.data.token

const beforeNewsPage = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforeNewsList = (await apiJson('/news/admin/list', {}, adminToken)).data || []
const beforeNewsMap = {}
for (const n of beforeNewsList) beforeNewsMap[n.id] = { isHot: Boolean(n.isHot), hotSort: Number(n.hotSort ?? 0) }
const firstNews = beforeNewsList.find((n) => n.status === 'PUBLISHED') || beforeNewsList[0]
const publishedNews = (await apiJson('/news', {}, adminToken)).data || []
const detailSlug = publishedNews[0]?.slug || firstNews?.slug || ''

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })
let savedPayload = null
page.on('request', (request) => {
  if (request.method() === 'PUT' && request.url().includes('/api/admin/page-content/news')) {
    try { savedPayload = JSON.parse(request.postData() || '{}') } catch { savedPayload = null }
  }
})

const uploadedUrls = []
let tempRoleId = 0
let tempUserId = 0
let tempUsername = ''
let tempRoleCode = ''
let readonlyToken = ''
let touchedHotIds = new Set()

const section = (title) => page.locator('.field-group', { has: page.locator('h3', { hasText: new RegExp('^' + title + '$') }) }).first()
const fieldInput = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('input:not([type="file"])').first()
const fieldTextarea = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('textarea').first()
const fieldFile = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('input[type="file"]').first()
const waitConfig = async () => {
  await page.waitForSelector('.field-group', { timeout: 20000 })
  await page.waitForTimeout(1200)
}
const clickSave = async () => {
  savedPayload = null
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.disabled
  }, { timeout: 15000 })
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await page.waitForTimeout(600)
}
const restoreNewsPage = async () => {
  const payload = {}
  for (const key of NEWS_EDITABLE_KEYS) payload[key] = normalizeNewsValue(key, beforeNewsPage[key])
  await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify(payload) }, adminToken)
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
const waitFrontReady = async (target) => {
  await target.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    await new Promise((r) => setTimeout(r, 500))
  })
  await target.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0), { timeout: 15000 }).catch(() => {})
}

try {
  // ===== L1 入口 / 分组 / 权限 =====
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  const navText = await page.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('L1 菜单含 News页配置', navText.includes('News页配置'))
  check('L1 菜单 News页配置在 Contact页配置后、Company页配置前', navText.indexOf('Contact页配置') < navText.indexOf('News页配置') && navText.indexOf('News页配置') < navText.indexOf('Company页配置'))

  await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  check('L1 页面标题为 News页配置', (await page.locator('.a-page-head h1, h1').first().innerText()).includes('News页配置'))
  check('L1 无旧页签栏', (await page.locator('.copy-tab').count()) === 0)
  const groupTitles = (await page.locator('.field-group h3').allTextContents()).map((t) => t.trim())
  check('L1 6 个配置分组', groupTitles.length === 6 && NEWS_GROUPS.every((g) => groupTitles.some((t) => t.includes(g))), groupTitles.join(' | '))
  check('L1 字段数量 14（可编辑键 20 含 6 开关）', (await page.locator('.field-group label.a-field').count()) === 14 && (await page.locator('.group-visible-switch input').count()) === 6)
  const fieldLabels = (await page.locator('.field-group label.a-field .a-field-label').allTextContents()).map((t) => t.trim())
  for (const label of ['列表页头图', '头图标题', '头图描述', '搜索框占位文字', '搜索按钮文字', '详情页头图', 'Recent Posts 标题', 'Popular Posts 标题', '筛选默认项（全部新闻）', '筛选提交按钮文字', '列表空状态文案', '热点空状态文案', 'SEO 标题', 'SEO 描述']) {
    check('L1 字段存在：' + label, fieldLabels.includes(label))
  }
  const switchBoxes = page.locator('.group-visible-switch input')
  check('L1 6 个板块开关', (await switchBoxes.count()) === 6, String(await switchBoxes.count()))
  check('L1 板块开关默认全开', await switchBoxes.evaluateAll((els) => els.every((el) => el.checked)))
  check('L1 开关标签含列表页/详情页 Popular', (await section('Popular Posts').innerText()).includes('列表页显示') && (await section('Popular Posts').innerText()).includes('详情页显示'))
  check('L1 空状态与 SEO 无开关', (await section('空状态与 SEO').locator('.group-visible-switch').count()) === 0)
  check('L1 吸底操作条存在', (await page.locator('.a-sticky-actions').count()) === 1)
  check('L1 保存按钮文案', (await page.locator('button.btn-save').innerText()).includes('保存 News 页配置'))
  check('L1 详情页头图提示含实测尺寸', (await section('详情页头图').innerText()).includes('300') && (await section('详情页头图').innerText()).includes('240'))
  check('L1 列表头图提示含实测尺寸', (await section('列表页头图与搜索区').innerText()).includes('471'))

  // 只读账号（settings.view + news.view）
  const ts = String(Date.now()).slice(-6)
  tempRoleCode = 'NEWS_RO_' + ts
  tempUsername = 'newsro' + ts
  const roleRes = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: 'News只读' + ts, roleCode: tempRoleCode, description: 'news readonly test', active: true, permissions: ['dashboard.view', 'settings.view', 'news.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  tempRoleId = roleRes.data?.id || 0
  const userRes = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: tempUsername, displayName: 'News RO', employeeNumber: '', workEmail: '', role: tempRoleCode, roleId: tempRoleId, password: 'Test@123456', active: true }) }, adminToken)
  tempUserId = userRes.data?.id || 0
  const roLogin = await login(tempUsername, 'Test@123456')
  readonlyToken = roLogin.data?.token || ''
  check('L1 只读测试账号创建并登录', tempRoleId > 0 && !!readonlyToken, `role=${tempRoleId} user=${tempUserId}`)
  if (readonlyToken) {
    const roContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const roPage = await roContext.newPage()
    await roPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await roPage.fill('input[autocomplete="username"]', tempUsername)
    await roPage.fill('input[autocomplete="current-password"]', 'Test@123456')
    await roPage.click('.a-login-form .a-btn-primary')
    await roPage.waitForURL('**/admin/dashboard', { timeout: 20000 })
    await roPage.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
    await roPage.waitForSelector('.field-group', { timeout: 20000 })
    await roPage.waitForTimeout(500)
    check('L1 只读账号可见只读提示', (await roPage.locator('body').innerText()).includes('只读账号，无保存权限'))
    check('L1 只读账号保存按钮禁用', await roPage.locator('button.btn-save').isDisabled())
    check('L1 只读账号上传按钮禁用', (await roPage.locator('.upload-btn.disabled').count()) > 0)
    check('L1 只读账号输入框禁用', await roPage.locator('.field-group input.a-input').first().isDisabled())
    check('L1 只读账号开关全部禁用', (await roPage.locator('.group-visible-switch input:disabled').count()) === 6)

    await roPage.goto(BASE + '/admin/news', { waitUntil: 'domcontentloaded' })
    await roPage.waitForSelector('.a-table tbody tr', { timeout: 20000 })
    await roPage.waitForTimeout(500)
    const roHeaders = await roPage.locator('.a-table thead th').allTextContents()
    check('L8 只读账号可见热点列', roHeaders.some((t) => t.includes('热点')) && roHeaders.some((t) => t.includes('热点排序')))
    check('L8 只读账号无设为热点按钮', (await roPage.locator('.a-table button', { hasText: '设为热点' }).count()) === 0)
    check('L8 只读账号无热点排序输入框', (await roPage.locator('.hot-sort-input').count()) === 0)
    await roContext.close()

    const roPut = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ 'news.page.hero.title': 'readonly-should-fail' }) }, readonlyToken)
    check('L9 只读账号 News 页配置 PUT 403', roPut.status === 403, String(roPut.status))
    const roNewsPut = await apiJson('/news/' + firstNews.id, { method: 'PUT', body: JSON.stringify({ isHot: true }) }, readonlyToken)
    check('L8 只读账号热点 PUT 403', roNewsPut.status === 403, String(roNewsPut.status))
  }

  // ===== L2 配置保存 / 上传 / 公开接口 / 前台 =====
  await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  const marker = 'NewsMarker' + ts
  const mTitle = marker + 'HeroTitle'
  const mDesc = marker + 'HeroDesc'
  const mPh = marker + 'Ph'
  const mPop = marker + 'Popular'
  await fieldInput('列表页头图与搜索区', '头图标题').fill(mTitle)
  await fieldTextarea('列表页头图与搜索区', '头图描述').fill(mDesc)
  await fieldInput('列表页头图与搜索区', '搜索框占位文字').fill(mPh)
  await fieldInput('Popular Posts', 'Popular Posts 标题').fill(mPop)
  // 上传头图
  await fieldFile('列表页头图与搜索区', '列表页头图').setInputFiles('frontend/public/images/about/about-banner.jpg')
  await page.waitForFunction(() => {
    const img = document.querySelector('.field-group .image-preview img')
    return img && (img.getAttribute('src') || '').includes('/uploads/') && img.complete && img.naturalWidth > 0
  }, { timeout: 20000 })
  const uploadedHero = await section('列表页头图与搜索区').locator('.image-preview img').getAttribute('src')
  check('L2 头图上传后预览为 /uploads/ 且加载成功', Boolean(uploadedHero && uploadedHero.includes('/uploads/')), String(uploadedHero))
  if (uploadedHero) uploadedUrls.push(uploadedHero)
  await clickSave()
  const payloadKeys = savedPayload ? Object.keys(savedPayload) : []
  check('L2 保存仅提交白名单键', payloadKeys.length === NEWS_EDITABLE_KEYS.length && payloadKeys.every((key) => NEWS_EDITABLE_KEYS.includes(key)), `${payloadKeys.length} keys`)
  check('L2 保存成功提示', true)
  const adminNewsPageAfter = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
  const publicSettingsAfter = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('L2 管理员接口已保存文案', adminNewsPageAfter['news.page.hero.title'] === mTitle && adminNewsPageAfter['news.page.hero.desc'] === mDesc && adminNewsPageAfter['news.page.search.placeholder'] === mPh && adminNewsPageAfter['news.page.popular.title'] === mPop)
  check('L2 公开接口含 news.page.* 值', publicSettingsAfter['news.page.hero.title'] === mTitle && publicSettingsAfter['news.page.hero.desc'] === mDesc && publicSettingsAfter['news.page.search.placeholder'] === mPh && publicSettingsAfter['news.page.popular.title'] === mPop)
  check('L2 公开接口头图为上传地址', publicSettingsAfter['news.page.hero.image'] === uploadedHero)

  const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const frontErrors = []
  front.on('pageerror', (e) => frontErrors.push(e.message))
  front.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) frontErrors.push(m.text()) })
  await front.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.news-hero-title', { timeout: 20000 })
  await waitFrontReady(front)
  check('L2 前台头图标题更新', (await front.locator('.news-hero-title').innerText()).trim() === mTitle)
  check('L2 前台头图描述更新', (await front.locator('.news-hero-desc').innerText()).trim() === mDesc)
  check('L2 前台搜索占位更新', (await front.locator('.news-hero-search input').getAttribute('placeholder')) === mPh)
  check('L2 前台 Popular 标题更新', (await front.locator('.news-post-right .news-post-title').innerText()).trim() === mPop)
  const heroBgOk = await front.evaluate(async () => {
    const bg = getComputedStyle(document.querySelector('.news-hero')).backgroundImage
    const m = bg.match(/url\(["']?([^"')]+)["']?\)/)
    if (!m) return { ok: false, bg }
    const url = m[1]
    return await new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve({ ok: img.naturalWidth > 0 && url.includes('/uploads/'), url })
      img.onerror = () => resolve({ ok: false, url })
      img.src = url
    })
  })
  check('L2 前台头图背景为上传图且加载成功', heroBgOk.ok, JSON.stringify(heroBgOk))
  const heroFs = await front.evaluate(() => getComputedStyle(document.querySelector('.news-hero-title')).fontSize)
  check('L2 前台头图标题字号 42px', heroFs === '42px', heroFs)
  check('L2 前台无 JS 错误', frontErrors.length === 0, frontErrors.slice(0, 2).join(' | '))

  // 审计日志
  const audit = (await apiJson('/admin/audit-logs?page=1&size=50', {}, adminToken)).data || {}
  const auditRecords = audit.records || audit.data?.records || []
  check('L9 审计记录 更新News页配置', auditRecords.some((r) => String(r.action || '').includes('更新News页配置')), String(auditRecords.length))

  // ===== L11 板块前台显示开关（6 开关逐项关闭/恢复） =====
  const setSwitch = async (groupTitle, label, checked) => {
    await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
    await waitConfig()
    const box = section(groupTitle).locator('label.group-visible-switch', { hasText: label }).locator('input')
    if ((await box.isChecked()) !== checked) await box.click()
    await clickSave()
  }
  const waitFrontList = async () => { await front.goto(BASE + '/news', { waitUntil: 'domcontentloaded' }); await front.waitForTimeout(900) }
  const waitFrontDetail = async () => { await front.goto(BASE + '/news/' + detailSlug, { waitUntil: 'domcontentloaded' }); await front.waitForTimeout(900) }
  const switches = [
    {
      key: 'news.page.hero.visible', group: '列表页头图与搜索区', label: '前台显示', page: 'list',
      check: async () => {
        const r = await front.evaluate(() => ({ hero: document.querySelectorAll('.news-hero').length, h1: document.querySelectorAll('h1').length, filter: document.querySelectorAll('.news-filter-bar').length, left: document.querySelectorAll('.news-post-left').length }))
        return { ok: r.hero === 0 && r.h1 === 1 && r.filter === 1 && r.left === 1, r }
      },
    },
    {
      key: 'news.page.filter.visible', group: '筛选区', label: '前台显示', page: 'list',
      check: async () => {
        const r = await front.evaluate(() => ({ hero: document.querySelectorAll('.news-hero').length, filter: document.querySelectorAll('.news-filter-bar').length, left: document.querySelectorAll('.news-post-left').length }))
        return { ok: r.hero === 1 && r.filter === 0 && r.left === 1, r }
      },
    },
    {
      key: 'news.page.recent.visible', group: 'Recent Posts 列表', label: '前台显示', page: 'list',
      check: async () => {
        const r = await front.evaluate(() => {
          const main = document.querySelector('.news-post-main')?.getBoundingClientRect()
          const right = document.querySelector('.news-post-right')?.getBoundingClientRect()
          return { left: document.querySelectorAll('.news-post-left').length, pagination: document.querySelectorAll('.news-pagination-wrap').length, right: document.querySelectorAll('.news-post-right').length, mainW: Math.round(main?.width || 0), rightW: Math.round(right?.width || 0) }
        })
        return { ok: r.left === 0 && r.pagination === 0 && r.right === 1 && Math.abs(r.rightW - r.mainW) <= 2, r }
      },
    },
    {
      key: 'news.page.popular.visible', group: 'Popular Posts', label: '列表页显示', page: 'list',
      check: async () => {
        const r = await front.evaluate(() => {
          const main = document.querySelector('.news-post-main')?.getBoundingClientRect()
          const left = document.querySelector('.news-post-left')?.getBoundingClientRect()
          return { right: document.querySelectorAll('.news-post-right').length, left: document.querySelectorAll('.news-post-left').length, mainW: Math.round(main?.width || 0), leftW: Math.round(left?.width || 0) }
        })
        return { ok: r.right === 0 && r.left === 1 && Math.abs(r.leftW - r.mainW) <= 2, r }
      },
    },
    {
      key: 'news.page.detail.hero.visible', group: '详情页头图', label: '前台显示', page: 'detail',
      check: async () => {
        const r = await front.evaluate(() => ({ banner: document.querySelectorAll('.news-detail-banner').length, path: document.querySelectorAll('.news-path-list li').length, h1: document.querySelectorAll('h1').length }))
        return { ok: r.banner === 0 && r.path === 4 && r.h1 === 1, r }
      },
    },
    {
      key: 'news.page.detail.popular.visible', group: 'Popular Posts', label: '详情页显示', page: 'detail',
      check: async () => {
        const r = await front.evaluate(() => {
          const main = document.querySelector('.news-detail-main')?.getBoundingClientRect()
          const left = document.querySelector('.news-detail-left')?.getBoundingClientRect()
          return { right: document.querySelectorAll('.news-detail-right').length, single: document.querySelectorAll('.news-detail-main.is-single').length, mainW: Math.round(main?.width || 0), leftW: Math.round(left?.width || 0) }
        })
        return { ok: r.right === 0 && r.single === 1 && Math.abs(r.leftW - r.mainW) <= 2, r }
      },
    },
  ]
  for (const sw of switches) {
    await setSwitch(sw.group, sw.label, false)
    const pubOff = (await apiJson('/settings/public', {}, adminToken)).data || {}
    check(`L11 ${sw.key} 关闭后公开设置=false`, pubOff[sw.key] === 'false', String(pubOff[sw.key]))
    if (sw.page === 'list') await waitFrontList(); else await waitFrontDetail()
    const res = await sw.check()
    check(`L11 ${sw.key} 关闭后前台隐藏`, res.ok, JSON.stringify(res.r))
    await setSwitch(sw.group, sw.label, true)
    const pubOn = (await apiJson('/settings/public', {}, adminToken)).data || {}
    check(`L11 ${sw.key} 恢复为 true`, pubOn[sw.key] === 'true' || pubOn[sw.key] === undefined, String(pubOn[sw.key]))
  }

  // ===== L10b 详情页头图配置与回退 =====
  await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  await fieldInput('详情页头图', '详情页头图').fill('/images/about/about-strength.jpg')
  await clickSave()
  await front.goto(BASE + '/news/' + detailSlug, { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.news-detail-banner img', { timeout: 20000 })
  await waitFrontReady(front)
  const detailImgSrc = await front.locator('.news-detail-banner img').getAttribute('src')
  check('L10b 详情页头图使用配置值', String(detailImgSrc).includes('/images/about/about-strength.jpg'), String(detailImgSrc))
  await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  await fieldInput('详情页头图', '详情页头图').fill('')
  await clickSave()
  await front.goto(BASE + '/news/' + detailSlug, { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.news-detail-banner img', { timeout: 20000 })
  await waitFrontReady(front)
  const detailImgFallback = await front.locator('.news-detail-banner img').getAttribute('src')
  check('L10b 详情页头图留空回退列表页头图', detailImgFallback === uploadedHero, `${detailImgFallback} vs ${uploadedHero}`)
  await front.close()

  // ===== L9 负向 API =====
  const unknownRes = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ 'news.page.unknown': 'x' }) }, adminToken)
  check('L9 未知键 400', unknownRes.status === 400, String(unknownRes.status))
  const longImageRes = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ 'news.page.hero.image': '/' + 'a'.repeat(520) }) }, adminToken)
  check('L9 图片地址过长 400', longImageRes.status === 400, String(longImageRes.status))
  const badVisibleRes = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ 'news.page.hero.visible': 'yes' }) }, adminToken)
  check('L9 非法 visible 400', badVisibleRes.status === 400, String(badVisibleRes.status))
  const longTextRes = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ 'news.page.hero.desc': 'x'.repeat(2100) }) }, adminToken)
  check('L9 文案过长 400', longTextRes.status === 400, String(longTextRes.status))
  const negHot = await apiJson('/news/' + firstNews.id, { method: 'PUT', body: JSON.stringify({ hotSort: -5, isHot: true }) }, adminToken)
  check('L9 热点排序负数 400', negHot.status === 400 && String(negHot.text).includes('非负整数'), `${negHot.status} ${negHot.text.slice(0, 60)}`)

  // ===== L8 后台新闻列表热点操作 =====
  await page.goto(BASE + '/admin/news', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-table tbody tr', { timeout: 20000 })
  await page.waitForTimeout(500)
  const headers = (await page.locator('.a-table thead th').allTextContents()).map((t) => t.trim())
  check('L8 表头含热点与热点排序列', headers.includes('热点') && headers.includes('热点排序'), headers.join('|'))
  const targetRow = page.locator('.a-table tbody tr', { hasText: firstNews.title }).first()
  check('L8 目标新闻行存在', (await targetRow.count()) === 1)
  touchedHotIds.add(firstNews.id)
  const getHot = async (id) => {
    const list = (await apiJson('/news/admin/list', {}, adminToken)).data || []
    return list.find((n) => n.id === id)
  }
  await targetRow.locator('button', { hasText: '设为热点' }).click()
  await page.waitForSelector('.a-success-text', { timeout: 15000 })
  await page.waitForTimeout(400)
  let hotItem = await getHot(firstNews.id)
  check('L8 列表设为热点生效', hotItem?.isHot === true, JSON.stringify({ isHot: hotItem?.isHot, hotSort: hotItem?.hotSort }))
  const hotInput = page.locator('.a-table tbody tr', { hasText: firstNews.title }).first().locator('.hot-sort-input')
  await hotInput.fill('3')
  await hotInput.press('Tab')
  await page.waitForFunction(() => (document.querySelector('.a-success-text')?.textContent || '').includes('热点排序已保存'), { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(400)
  hotItem = await getHot(firstNews.id)
  check('L8 列表热点排序保存 3', hotItem?.hotSort === 3, String(hotItem?.hotSort))
  const hotInput2 = page.locator('.a-table tbody tr', { hasText: firstNews.title }).first().locator('.hot-sort-input')
  await hotInput2.fill('-1')
  await hotInput2.press('Tab')
  await page.waitForSelector('.a-error-text', { timeout: 10000 }).catch(() => {})
  check('L8 非法热点排序提示', (await page.locator('.a-error-text').innerText()).includes('热点排序必须为非负整数'))
  hotItem = await getHot(firstNews.id)
  check('L8 非法排序未落库', hotItem?.hotSort === 3, String(hotItem?.hotSort))
  await page.locator('.a-table tbody tr', { hasText: firstNews.title }).first().locator('button', { hasText: '取消热点' }).click()
  await page.waitForFunction(() => (document.querySelector('.a-success-text')?.textContent || '').includes('已取消热点'), { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(400)
  hotItem = await getHot(firstNews.id)
  check('L8 列表取消热点生效', hotItem?.isHot === false, JSON.stringify({ isHot: hotItem?.isHot, hotSort: hotItem?.hotSort }))

  // ===== L8 编辑页热点/排序 =====
  await page.goto(BASE + '/admin/news/' + firstNews.id, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('input[placeholder="请输入新闻标题"]', { timeout: 20000 })
  await page.waitForTimeout(400)
  const hotCheck = page.locator('input[type="checkbox"].a-checkbox')
  check('L8 编辑页含设为热点复选框', (await hotCheck.count()) === 1)
  const hotSortInput = page.locator('label.a-field', { hasText: '热点排序' }).locator('input')
  check('L8 编辑页含热点排序输入', (await hotSortInput.count()) === 1)
  check('L8 编辑页热点提示', (await page.locator('label.a-field', { hasText: '热点排序' }).innerText()).includes('值越小越靠前'))
  await hotSortInput.fill('-2')
  await page.locator('button', { hasText: '保存并更新' }).click()
  await page.waitForSelector('.save-error', { timeout: 8000 }).catch(() => {})
  check('L8 编辑页负数排序拦截', (await page.locator('.save-error').innerText()).includes('热点排序必须为非负整数'))
  await hotSortInput.fill('5')
  await hotCheck.check()
  page.once('dialog', (d) => d.accept())
  await page.locator('button', { hasText: '保存并更新' }).click()
  await page.waitForURL('**/admin/news', { timeout: 20000 })
  await page.waitForTimeout(500)
  hotItem = await getHot(firstNews.id)
  check('L8 编辑页保存热点与排序生效', hotItem?.isHot === true && hotItem?.hotSort === 5, JSON.stringify({ isHot: hotItem?.isHot, hotSort: hotItem?.hotSort }))

  // ===== L3 Settings 页签 6 且无 News =====
 await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(700)
  const tabs = (await page.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('L3 系统设置 5 个页签', JSON.stringify(tabs) === JSON.stringify(['Logo配置', '菜单配置', '公司信息', '全局文案', '系统维护']), tabs.join('|'))
  check('L3 系统设置无 News页/FAQ页/Header/工厂页 页签', !tabs.some((t) => /News|新闻|FAQ|Header|工厂页/i.test(t)), tabs.join('|'))

  // ===== L10 后台截图（CSS/字体就绪后） =====
  const waitAdminStyled = async (target) => {
    await target.waitForFunction(() => {
      const sheets = Array.from(document.styleSheets).length
      const bodyFf = getComputedStyle(document.body).fontFamily || ''
      return sheets >= 1 && /Montserrat|PingFang|Microsoft YaHei|sans-serif/i.test(bodyFf) && (!document.fonts || document.fonts.status === 'loaded')
    }, { timeout: 20000 }).catch(() => { throw new Error('后台 CSS 未加载完成，禁止截图') })
    await target.evaluate(async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; await new Promise((r) => setTimeout(r, 600)) })
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 })
    await page.goto(BASE + '/admin/page-config/news', { waitUntil: 'domcontentloaded' })
    await waitConfig()
    await waitAdminStyled(page)
    await page.screenshot({ path: `docs/admin-ref/news-config-${width}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/news', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-table tbody tr', { timeout: 20000 })
  await waitAdminStyled(page)
  await page.screenshot({ path: 'docs/admin-ref/news-list-hot-1440.png', fullPage: true })

  check('L1-L10 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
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
  for (const url of uploadedUrls) {
    try {
      const res = await apiJson('/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE' }, adminToken)
      check('清理上传测试图 ' + url.slice(-20), res.status === 200, String(res.status))
    } catch (e) { check('清理上传测试图', false, e.message) }
  }
  if (tempUserId) { try { await apiJson('/admin/users/' + tempUserId, { method: 'DELETE' }, adminToken) } catch {} }
  if (tempRoleId) { try { await apiJson('/admin/roles/' + tempRoleId, { method: 'DELETE' }, adminToken) } catch {} }
  await browser.close()
  console.log(`\n==== News 后台配置与热点: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
