import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = process.env.API_BASE || (BASE + '/api')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'
const HEADER_KEYS = [
  'global.header.brandText', 'global.header.cta', 'global.header.ctaUrl', 'global.inquiry.contact.ph',
  'global.header.brandTextSize', 'global.header.brandTextColor', 'global.header.brandTextWeight', 'global.header.brandTextItalic',
]
const FAQ_KEYS = ['faq.hero.title', 'faq.hero.desc', 'faq.empty', 'faq.breadcrumb.about', 'faq.seo.title', 'faq.seo.description']
const COUNTRY_KEYS = ['global.inquiry.country.ph', 'global.inquiry.country.options']
const NEWS_VISIBLE_KEYS = ['news.page.hero.visible', 'news.page.filter.visible', 'news.page.recent.visible', 'news.page.popular.visible', 'news.page.detail.hero.visible', 'news.page.detail.popular.visible']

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
  for (let i = 0; i < 6; i++) {
    try {
      const res = await fetch(API + path, { ...options, headers })
      const text = await res.text()
      let data = null
      try { data = JSON.parse(text) } catch { data = text }
      const html = typeof text === 'string' && text.trimStart().startsWith('<')
      if ((res.status >= 500 || html) && i < 5) {
        console.log(`api retry ${i + 1} ${path} status=${res.status}`)
        await new Promise((r) => setTimeout(r, 5000))
        continue
      }
      return { status: res.status, data, text }
    } catch (e) {
      if (i === 5) throw e
      await new Promise((r) => setTimeout(r, 4000))
    }
  }
}

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD }) })
if (login.status !== 200 || !login.data?.token) { console.error('login failed', login.status, String(login.text).slice(0, 120)); process.exit(1) }
const adminToken = login.data.token
const beforeAll = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforePublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
const snap = {}
for (const key of [...HEADER_KEYS, ...FAQ_KEYS, ...COUNTRY_KEYS, ...NEWS_VISIBLE_KEYS]) snap[key] = beforeAll[key] ?? ''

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

const assertCssLoaded = async (target) => {
  await target.waitForFunction(() => {
    const sheets = Array.from(document.styleSheets).length
    const el = document.querySelector('.brand-text, .logo-mark, .news-hero-title, .news-entry-title, .news-post-title')
    const styled = el ? getComputedStyle(el).fontFamily : ''
    const bodyFf = getComputedStyle(document.body).fontFamily || ''
    return sheets >= 1 && (/Montserrat/i.test(styled) || /Montserrat/i.test(bodyFf)) && (!document.fonts || document.fonts.status === 'loaded')
  }, { timeout: 30000 }).catch(() => {})
  await target.waitForTimeout(600)
}

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(1000)

  // ===== 权限与页签 =====
  const perms = (await apiJson('/admin/roles/permissions', {}, adminToken)).data || []
  check('O1 权限 faq.page.edit（页面文案管理）存在', perms.some((p) => p.permissionCode === 'faq.page.edit' && p.parentCode === 'faq.view'))
  const roles = (await apiJson('/admin/roles', {}, adminToken)).data || []
  const adminRole = roles.find((r) => r.roleCode === 'ADMIN')
  const salesRole = roles.find((r) => r.roleCode === 'SALES')
  check('O1 ADMIN 有 faq.page.edit、SALES 无', Boolean(adminRole?.permissions?.includes('faq.page.edit')) && !salesRole?.permissions?.includes('faq.page.edit'))

  await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(500)
  const settingsTabs = (await page.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('O1 系统设置 5 页签（Logo/菜单/公司/全局/维护）', JSON.stringify(settingsTabs) === JSON.stringify(['Logo配置', '菜单配置', '公司信息', '全局文案', '系统维护']), settingsTabs.join('|'))

  // ===== Header 区块只读 & 最小写入 =====
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.block-tab', { timeout: 30000 })
  await page.waitForTimeout(900)
  const blockTabs = (await page.locator('.block-tab').allTextContents()).map((t) => t.trim())
  check('O1 首页配置第 1 区块 Header 与询单占位', blockTabs[0].includes('Header 与询单占位'), blockTabs.slice(0, 2).join('|'))
  const headerLabels = (await page.locator('.field-group label.a-field .a-field-label').allTextContents()).map((t) => t.trim())
  check('O1 Header 区块 4 字段', headerLabels.length === 4 && headerLabels.includes('品牌文字') && headerLabels.includes('询单占位（Phone / WhatsApp / WeChat）'), headerLabels.join('|'))
  await page.locator('.style-panel:not(.home-seo-panel) summary').click()
  await page.waitForTimeout(300)
  check('O1 品牌文字样式 4 项 + Element Plus 色号控件', (await page.locator('.style-row').count()) === 4 && (await page.locator('.style-row .el-color-picker__trigger').count()) === 1 && (await page.locator('.style-row .color-hex-input').count()) === 1)
  check('O1 失效占位字段不出现', !(await page.locator('body').innerText()).includes('占位：Phone'))

  const ts = String(Date.now()).slice(-6)
  const brandMarker = 'OnlineBrand' + ts
  const phMarker = 'OnlineContactPh' + ts
  const putHeader = await apiJson('/admin/page-content/home/header', { method: 'PUT', body: JSON.stringify({
    'global.header.brandText': brandMarker,
    'global.inquiry.contact.ph': phMarker,
    'global.header.brandTextSize': '30',
    'global.header.brandTextColor': '#112233',
    'global.header.brandTextWeight': '500',
    'global.header.brandTextItalic': 'italic',
  }) }, adminToken)
  check('O1 Header 最小写入 200', putHeader.status === 200, String(putHeader.status))
  const pubHeader = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('O1 公开接口 Header 样式=marker', pubHeader['global.header.brandText'] === brandMarker && pubHeader['global.header.brandTextSize'] === '30' && pubHeader['global.header.brandTextColor'] === '#112233' && pubHeader['global.header.brandTextWeight'] === '500' && pubHeader['global.header.brandTextItalic'] === 'italic')

  await front.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.yq-header .brand-text, .yq-header .logo-mark', { timeout: 30000 })
  await front.waitForFunction((m) => (document.querySelector('.yq-header .brand-text, .yq-header .logo-mark')?.textContent || '').includes(m), brandMarker, { timeout: 15000 }).catch(() => {})
  await front.waitForTimeout(500)
  const headerStyle = await front.evaluate(() => {
    const el = document.querySelector('.yq-header .brand-text, .yq-header .logo-mark')
    const cs = getComputedStyle(el)
    return { text: el.textContent.trim(), fs: cs.fontSize, color: cs.color, fw: cs.fontWeight, fstyle: cs.fontStyle }
  })
  check('O1 前台 Header 品牌文字样式生效', headerStyle.text === brandMarker && headerStyle.fs === '30px' && headerStyle.color === 'rgb(17, 34, 51)' && headerStyle.fw === '500' && headerStyle.fstyle === 'italic', JSON.stringify(headerStyle))
  await front.goto(BASE + '/contact', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.contact-form', { timeout: 30000 })
  await front.waitForFunction((m) => Array.from(document.querySelectorAll('.contact-form input')).some((i) => i.placeholder === m), phMarker, { timeout: 15000 }).catch(() => {})
  await front.waitForTimeout(500)
  const contactPhs = await front.locator('.contact-form input').evaluateAll((els) => els.map((el) => el.placeholder))
  check('O1 前台 Contact 表单询单占位=marker', contactPhs.includes(phMarker), JSON.stringify(contactPhs))

  // ===== Contact 国家/地区最小写入 =====
  const countryPhMarker = 'Country / Region Online ' + ts
  const countryMarker = 'OnlineCountry' + ts
  const putCountry = await apiJson('/admin/page-content/contact', { method: 'PUT', body: JSON.stringify({
    'global.inquiry.country.ph': countryPhMarker,
    'global.inquiry.country.options': `${countryMarker}\nGermany\nUnited States`,
  }) }, adminToken)
  check('O1 Contact 国家/地区最小写入 200', putCountry.status === 200, String(putCountry.status))
  const pubCountry = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('O1 公开接口国家/地区=marker', pubCountry['global.inquiry.country.ph'] === countryPhMarker && pubCountry['global.inquiry.country.options'] === `${countryMarker}\nGermany\nUnited States`, JSON.stringify(pubCountry['global.inquiry.country.options']))
  await front.reload({ waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.contact-form', { timeout: 30000 })
  await front.waitForFunction((m) => Array.from(document.querySelectorAll('.contact-form select option')).some((o) => (o.textContent || '').trim() === m), countryMarker, { timeout: 15000 }).catch(() => {})
  await front.waitForTimeout(500)
  const opts = await front.locator('.contact-form select option').allTextContents()
  check('O1 前台 Contact 国家下拉=配置列表+占位', opts.length === 4 && opts[0].trim() === countryPhMarker && opts[1].trim() === countryMarker, JSON.stringify(opts))
  const floatOpts = await front.locator('.inq-form select option').allTextContents()
  check('O1 悬浮询单国家下拉=配置列表+占位', floatOpts.length === 4 && floatOpts[1].trim() === countryMarker, JSON.stringify(floatOpts.slice(0, 3)))
  await front.setViewportSize({ width: 390, height: 844 })
  await front.waitForTimeout(400)
  await front.setViewportSize({ width: 1440, height: 1000 })

  // ===== FAQ 页面文案最小写入 =====
  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.faq-tab', { timeout: 30000 })
  await page.waitForTimeout(900)
  const faqTabs = (await page.locator('.faq-tab').allTextContents()).map((t) => t.trim())
  check('O1 FAQ页配置 2 页签含页面文案', faqTabs.length === 2 && faqTabs[0] === '问答管理' && faqTabs[1] === '页面文案', faqTabs.join('|'))
  await page.locator('.faq-tab', { hasText: '页面文案' }).click()
  await page.waitForSelector('.faq-page-content', { timeout: 30000 })
  await page.waitForTimeout(400)
  check('O1 FAQ 页面文案 6 字段', (await page.locator('.faq-page-content label.a-field').count()) === 6)

  const faqTitleMarker = 'OnlineFAQ' + ts
  const faqCrumbMarker = 'OnlineAbout' + ts
  const putFaq = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify({
    'faq.hero.title': faqTitleMarker,
    'faq.breadcrumb.about': faqCrumbMarker,
  }) }, adminToken)
  check('O1 FAQ 页面文案最小写入 200', putFaq.status === 200, String(putFaq.status))
  const pubFaq = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('O1 公开接口 FAQ 文案=marker', pubFaq['faq.hero.title'] === faqTitleMarker && pubFaq['faq.breadcrumb.about'] === faqCrumbMarker)
  await front.goto(BASE + '/about/faq', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.faq-page', { timeout: 30000 })
  await front.waitForFunction((m) => (document.querySelector('h1')?.textContent || '').trim() === m, faqTitleMarker, { timeout: 15000 }).catch(() => {})
  await front.waitForFunction((m) => document.body.innerText.includes(m), faqCrumbMarker, { timeout: 15000 }).catch(() => {})
  await front.waitForTimeout(500)
  const faqFront = await front.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent?.trim() || '',
    text: document.body.innerText.slice(0, 500),
    titleCrumbs: Array.from(document.querySelectorAll('a')).filter((a) => a.getAttribute('href') === '/about').map((a) => a.textContent.trim()),
  }))
  check('O1 前台 FAQ 标题=marker', faqFront.h1 === faqTitleMarker, faqFront.h1)
  check('O1 前台 FAQ 面包屑 About=marker', faqFront.titleCrumbs.includes(faqCrumbMarker) || faqFront.text.includes(faqCrumbMarker), JSON.stringify(faqFront.titleCrumbs))

  // ===== 线上只读：News 开关默认 =====
  const pubNow = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('O1 线上 News 6 开关均为开（缺省或 true）', NEWS_VISIBLE_KEYS.every((k) => pubNow[k] === undefined || pubNow[k] === 'true' || pubNow[k] === ''), NEWS_VISIBLE_KEYS.map((k) => pubNow[k]).join(','))

  // ===== 负向 =====
  const badSize = await apiJson('/admin/page-content/home/header', { method: 'PUT', body: JSON.stringify({ 'global.header.brandTextSize': '9' }) }, adminToken)
  check('O1 非法字号 400', badSize.status === 400, String(badSize.status))
  const badCountry = await apiJson('/admin/page-content/contact', { method: 'PUT', body: JSON.stringify({ 'global.inquiry.country.options': 'x'.repeat(61) }) }, adminToken)
  check('O1 国家名称超长 400', badCountry.status === 400, String(badCountry.status))
  const badFaq = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify({ 'faq.unknown': 'x' }) }, adminToken)
  check('O1 FAQ 未知键 400', badFaq.status === 400, String(badFaq.status))

  check('O1 前台无 JS 错误', frontErrors.length === 0, frontErrors.slice(0, 2).join(' | '))
  check('O1 后台无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    const headerPayload = {}
    for (const key of HEADER_KEYS) headerPayload[key] = snap[key] ?? ''
    const r1 = await apiJson('/admin/page-content/home/header', { method: 'PUT', body: JSON.stringify(headerPayload) }, adminToken)
    check('快照恢复：Header 区块 200', r1.status === 200, String(r1.status))
    const faqPayload = {}
    for (const key of FAQ_KEYS) faqPayload[key] = snap[key] ?? ''
    const r2 = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify(faqPayload) }, adminToken)
    check('快照恢复：FAQ 页面文案 200', r2.status === 200, String(r2.status))
    const countryPayload = {}
    for (const key of COUNTRY_KEYS) countryPayload[key] = snap[key] ?? ''
    const r3 = await apiJson('/admin/page-content/contact', { method: 'PUT', body: JSON.stringify(countryPayload) }, adminToken)
    check('快照恢复：Contact 国家/地区 200', r3.status === 200, String(r3.status))
    const afterAll = (await apiJson('/admin/settings', {}, adminToken)).data || {}
    const afterPublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
    const tracked = [...HEADER_KEYS, ...FAQ_KEYS, ...COUNTRY_KEYS]
    const drift = tracked.filter((k) => (snap[k] ?? '') !== (afterAll[k] ?? ''))
    check('快照恢复：管理设置 drift=0', drift.length === 0, drift.join(','))
    const pubDrift = tracked.filter((k) => (beforePublic[k] ?? '') !== (afterPublic[k] ?? ''))
    check('快照恢复：公开接口 drift=0', pubDrift.length === 0, pubDrift.join(','))
    const newsDrift = NEWS_VISIBLE_KEYS.filter((k) => (snap[k] || 'true') !== ((afterAll[k] || afterAll[k] === '' ? afterAll[k] : '') || 'true'))
    check('快照恢复：News 开关未被改动', newsDrift.length === 0, newsDrift.join(','))
    // 快照恢复后截取线上干净样本截图
    try {
      await front.setViewportSize({ width: 1440, height: 1000 })
      await front.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
      await front.waitForSelector('.yq-header .brand-text, .yq-header .logo-mark', { timeout: 30000 })
      await front.waitForFunction(() => !(document.querySelector('.yq-header .brand-text, .yq-header .logo-mark')?.textContent || '').includes('OnlineBrand'), { timeout: 12000 }).catch(() => {})
      await assertCssLoaded(front)
      await front.screenshot({ path: `${OUT}/req51-online-header-contact-1440.png`, fullPage: false })
      await front.goto(BASE + '/contact', { waitUntil: 'domcontentloaded' })
      await front.waitForSelector('.contact-form', { timeout: 30000 })
      await front.waitForFunction(() => Array.from(document.querySelectorAll('.contact-form select option')).length > 10, { timeout: 12000 }).catch(() => {})
      await assertCssLoaded(front)
      await front.screenshot({ path: `${OUT}/req51-online-contact-1440.png`, fullPage: false })
      await front.setViewportSize({ width: 390, height: 844 })
      await front.waitForTimeout(400)
      await front.screenshot({ path: `${OUT}/req51-online-contact-390.png`, fullPage: false })
      await front.setViewportSize({ width: 1440, height: 1000 })
      await front.goto(BASE + '/about/faq', { waitUntil: 'domcontentloaded' })
      await front.waitForSelector('.faq-page', { timeout: 30000 })
      await front.waitForFunction(() => !(document.querySelector('h1')?.textContent || '').includes('OnlineFAQ'), { timeout: 12000 }).catch(() => {})
      await assertCssLoaded(front)
      await front.screenshot({ path: `${OUT}/req51-online-faq-1440.png`, fullPage: false })
      check('O1 线上样本截图已保存（恢复原值后）', true)
    } catch (e) {
      check('O1 线上样本截图', false, e.message.split('\n')[0])
    }
  } catch (e) {
    check('快照恢复流程', false, e.message)
  }
  await browser.close()
  console.log(`\n==== REQ-51 线上验收: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
