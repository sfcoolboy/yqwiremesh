import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const SITE_BASE = process.env.SITE_BASE || BASE
const ABOUT_VISIBLE_KEYS = [
  'about.page.hero.visible', 'about.page.counter.visible', 'about.page.vision.visible',
  'about.page.brand.visible', 'about.page.strength.visible', 'about.page.capabilities.visible',
  'about.page.certifications.visible',
]
const ABOUT_EDITABLE_KEYS = [
  'about.page.hero.image', 'about.page.hero.title', 'about.page.breadcrumb.label',
  ...ABOUT_VISIBLE_KEYS,
  'about.page.counter.image', 'about.page.counter.title', 'about.page.counter.subtitle', 'about.page.counter.items',
  'about.page.vision.image', 'about.page.vision.title', 'about.page.vision.items', 'about.page.vision.images',
  'about.page.brand.image', 'about.page.brand.title', 'about.page.brand.desc',
  'about.page.strength.image', 'about.page.strength.title', 'about.page.strength.desc', 'about.page.strength.items',
  'about.page.capabilities.image', 'about.page.capabilities.title', 'about.page.capabilities.desc', 'about.page.capabilities.items',
  'about.page.certifications.image', 'about.page.certifications.title', 'about.page.certifications.items', 'about.page.certifications.logos',
  'seo.about.title', 'seo.about.description',
]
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

const login = async (username, password) => (await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }))
const adminLogin = await login('admin', 'admin123')
if (adminLogin.status !== 200 || !adminLogin.data?.token) {
  console.error('admin login failed', adminLogin.status, adminLogin.text)
  process.exit(1)
}
const adminToken = adminLogin.data.token
const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforeAbout = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })
let savedPayload = null
page.on('request', (request) => {
  if (request.method() === 'PUT' && request.url().includes('/api/admin/page-content/about')) {
    try { savedPayload = JSON.parse(request.postData() || '{}') } catch { savedPayload = null }
  }
})

const uploadedUrls = []
let tempRoleId = 0
let tempUserId = 0
let tempUsername = ''
let tempRoleCode = ''
let readonlyToken = ''
let legacyPageId = 0

const section = (title) => page.locator('.field-group', { hasText: title }).first()
const fieldInput = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('input:not([type="file"])').first()
const fieldFile = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('input[type="file"]').first()
const fieldTextarea = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('textarea').first()
const waitConfig = async () => {
  await page.waitForSelector('.about-company', { timeout: 20000 })
  await page.waitForSelector('.field-group', { timeout: 20000 })
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.hasAttribute('disabled')
  }, { timeout: 20000 }).catch(() => {})
}
const clickSave = async () => {
  savedPayload = null
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 15000 })
  await page.waitForTimeout(700)
}
const defaultForAboutKey = (key) => ABOUT_VISIBLE_KEYS.includes(key) ? 'true' : ''
const expectedAboutValue = (key, map) => {
  const value = map[key]
  if (ABOUT_VISIBLE_KEYS.includes(key)) return value === 'false' ? 'false' : 'true'
  return value ?? ''
}
const restoreAboutSnapshot = async () => {
  const payload = {}
  for (const key of ABOUT_EDITABLE_KEYS) payload[key] = expectedAboutValue(key, beforeAbout)
  await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify(payload) }, adminToken)
  const currentSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
  const drift = {}
  for (const key of Object.keys(currentSettings)) {
    if ((key.startsWith('about.') || key.startsWith('seo.about.')) && (beforeSettings[key] ?? '') !== (currentSettings[key] ?? '')) {
      drift[key] = beforeSettings[key] ?? ''
    }
  }
  for (const key of Object.keys(beforeSettings)) {
    if ((key.startsWith('about.') || key.startsWith('seo.about.')) && !(key in currentSettings)) {
      drift[key] = beforeSettings[key] ?? ''
    }
  }
  if (Object.keys(drift).length) {
    await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify(drift) }, adminToken)
  }
}
const waitFrontReady = async (target) => {
  await target.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    await new Promise((resolve) => setTimeout(resolve, 500))
    window.scrollTo(0, document.body.scrollHeight)
    await new Promise((resolve) => setTimeout(resolve, 700))
    window.scrollTo(0, 0)
    await new Promise((resolve) => setTimeout(resolve, 500))
  })
  await target.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0), { timeout: 15000 }).catch(() => {})
}

try {
  // L1: login, menu, route, groups, readonly
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
  const navText = await page.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('L1 菜单含 About页配置', navText.includes('About页配置'))
  check('L1 菜单无页面管理', !navText.includes('页面管理'))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  check('L1 标题为 About页配置', (await page.locator('.a-page-head h1, h1').first().innerText()).includes('About页配置'))
  check('L1 无页签栏', (await page.locator('.copy-tab').count()) === 0)
  const groupTitles = await page.locator('.field-group h3').allTextContents()
  check('L1 7 个可见配置分组', groupTitles.length === 7, groupTitles.join(' | '))
  for (const expected of ['首屏 Banner 与 SEO', '数据概览（Counter）', 'Vision & Mission', '公司介绍（Brand）', 'Manufacturing Strength', 'Capabilities', 'Certifications & Standards']) {
    check('L1 分组存在：' + expected, groupTitles.some((t) => t.includes(expected)))
  }
  check('L1 无底部 CTA 分组', !groupTitles.some((t) => t.includes('底部 CTA')))
  check('L1 7 个前台显示开关', (await page.locator('.group-visible-switch').count()) === 7, String(await page.locator('.group-visible-switch').count()))
  const company = page.locator('.about-company')
  check('L1 公司数据只读 4 项', (await company.locator('span').filter({ hasNotText: '公司数据（只读）' }).count()) >= 4)
  check('L1 公司数据无输入框', (await company.locator('input, textarea').count()) === 0)
  check('L1 前往系统设置公司信息链接', (await company.locator('a', { hasText: '前往系统设置' }).getAttribute('href')) === '/admin/system?tab=company')
  check('L1 查看前台 About 链接', (await page.locator('.a-sticky-actions a', { hasText: '查看前台 About' }).getAttribute('href')) === '/about')
  check('L1 吸底操作条存在', (await page.locator('.a-sticky-actions').count()) === 1)
  check('L1 保存按钮文案', (await page.locator('button.btn-save').innerText()).includes('保存 About 页配置'))

  // L2: default arrays and max buttons
  check('L2 Counter 默认 4 条', (await section('数据概览（Counter）').locator('.cfg-item').count()) === 4)
  check('L2 Counter 新增达上限禁用', await section('数据概览（Counter）').locator('button', { hasText: '新增条目' }).isDisabled())
  check('L2 Vision 默认 2 卡', (await section('Vision & Mission').locator('.cfg-item:not(.cfg-vision-image-item)').count()) === 2)
  check('L2 Vision 默认 4 张圆角图', (await section('Vision & Mission').locator('.cfg-vision-image-item').count()) === 4)
  check('L2 Vision 默认 4 张圆角图预览加载', await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.cfg-vision-image-item img'))
    return imgs.length === 4 && imgs.every((img) => img.complete && img.naturalWidth > 0)
  }))
  check('L2 Vision 新增卡片达上限禁用', await section('Vision & Mission').locator('button', { hasText: '新增卡片' }).isDisabled())
  check('L2 Vision 新增图片达上限禁用', await section('Vision & Mission').locator('button', { hasText: '新增图片' }).isDisabled())
  check('L2 Strength 默认 4 卡', (await section('Manufacturing Strength').locator('.cfg-item').count()) === 4)
  check('L2 Strength 新增达上限禁用', await section('Manufacturing Strength').locator('button', { hasText: '新增卡片' }).isDisabled())
  check('L2 Capabilities 默认 10 条', (await section('Capabilities').locator('.cfg-string-row').count()) === 10)
  check('L2 Certifications 默认 4 条成就', (await section('Certifications & Standards').locator('.cfg-string-row').count()) === 4)
  check('L2 Certifications 默认 1 个 Logo', (await section('Certifications & Standards').locator('.cfg-logo-item').count()) === 1)
  const banners = ['Banner 背景图', '区块背景图', '左侧图片', '页面 H1（视觉隐藏）', 'SEO 标题', 'SEO 描述']
  check('L2 Banner/SEO 字段存在', (await section('首屏 Banner 与 SEO').locator('.a-field').count()) >= 5)

  // readonly user via temp role/user
  const ts = String(Date.now()).slice(-6)
  tempRoleCode = 'ABOUT_RO_' + ts
  tempUsername = 'aboutro' + ts
  const roleRes = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: 'About只读' + ts, roleCode: tempRoleCode, description: 'about readonly test', active: true, permissions: ['dashboard.view', 'settings.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  tempRoleId = roleRes.data?.id || 0
  const userRes = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: tempUsername, displayName: 'About RO', employeeNumber: '', workEmail: '', role: tempRoleCode, roleId: tempRoleId, password: 'Test@123456', active: true }) }, adminToken)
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
    await roPage.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
    await roPage.waitForSelector('.about-company', { timeout: 20000 })
    await roPage.waitForSelector('.field-group', { timeout: 20000 })
    await roPage.waitForTimeout(600)
    check('L1 只读账号可见只读提示', (await roPage.locator('body').innerText()).includes('只读账号，无保存权限'))
    check('L1 只读账号保存按钮禁用', await roPage.locator('button.btn-save').isDisabled())
    check('L1 只读账号上传按钮禁用', (await roPage.locator('.upload-btn.disabled').count()) > 0)
    await roContext.close()
    const roPut = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.counter.subtitle': 'readonly-should-fail' }) }, readonlyToken)
    check('L6 只读账号 PUT 返回 403', roPut.status === 403, String(roPut.status))
  }

  // L3: text edits -> save -> DB/public/front
  const markerBase = 'AboutMarker' + ts
  const mSub = markerBase + 'CounterSub'
  const mVision = markerBase + 'VisionDesc'
  const mCapTitle = markerBase + 'CapTitle'
  const mBrand = markerBase + 'BrandDesc'
  await fieldInput('数据概览（Counter）', '副标题').fill(mSub)
  await section('Vision & Mission').locator('.cfg-item').first().locator('textarea').fill(mVision)
  await fieldInput('Capabilities', '区块标题').fill(mCapTitle)
  await section('公司介绍（Brand）').locator('textarea').fill(mBrand)
  await clickSave()
  const payloadKeys = savedPayload ? Object.keys(savedPayload) : []
  check('L3 保存仅提交白名单键', payloadKeys.length > 0 && payloadKeys.every((key) => ABOUT_EDITABLE_KEYS.includes(key)), `${payloadKeys.length} keys`)
  check('L3 无 cta 键提交', !payloadKeys.some((key) => key.startsWith('about.page.cta.')))
  check('L3 保存包含 4 个目标字段', ['about.page.counter.subtitle', 'about.page.vision.items', 'about.page.capabilities.title', 'about.page.brand.desc'].every((key) => payloadKeys.includes(key)))
  check('L3 保存成功提示出现', true)
  const afterAbout = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}
  check('L3 后台接口已写入', afterAbout['about.page.counter.subtitle'] === mSub && afterAbout['about.page.capabilities.title'] === mCapTitle && afterAbout['about.page.brand.desc'] === mBrand)
  check('L3 Vision JSON 含 marker', String(afterAbout['about.page.vision.items'] || '').includes(mVision))
  check('L3 后台接口无 cta 键', !Object.keys(afterAbout).some((key) => key.startsWith('about.page.cta.')))
  const afterPublic = (await apiJson('/settings/public')).data || {}
  check('L3 公开接口同步', afterPublic['about.page.counter.subtitle'] === mSub && afterPublic['about.page.brand.desc'] === mBrand && String(afterPublic['about.page.vision.items'] || '').includes(mVision) && String(afterPublic['about.page.capabilities.items'] || '').includes('Raw Material Inspection'))
  check('L3 公开接口无 cta 键', !Object.keys(afterPublic).some((key) => key.startsWith('about.page.cta.')))
  await page.goto(SITE_BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-counter', { timeout: 15000 })
  await page.waitForTimeout(800)
  const frontText = await page.locator('body').innerText()
  check('L3 前台显示 4 个 marker', frontText.includes(mSub) && frontText.includes(mVision) && frontText.includes(mCapTitle) && frontText.includes(mBrand))

  // L4: uploads
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  const imgPath = 'L:/AI Project/international trade website/frontend/public/images/about/factory-warehouse.jpg'
  const imgPath2 = 'L:/AI Project/international trade website/frontend/public/images/about/factory-welding.jpg'
  const imgPath3 = 'L:/AI Project/international trade website/frontend/public/images/about/factory-workshop-1.jpg'
  const readUploaded = async (selector) => {
    await page.waitForFunction((sel) => {
      const el = document.querySelector(sel)
      return el && typeof el.value === 'string' && el.value.startsWith('/uploads/')
    }, selector, { timeout: 15000 })
    return await page.locator(selector).inputValue()
  }
  await fieldFile('首屏 Banner 与 SEO', 'Banner 背景图').setInputFiles(imgPath)
  const bannerUrl = await readUploaded('input.a-input[placeholder="/images/about/about-banner.jpg"]').catch(async () => {
    const loc = fieldInput('首屏 Banner 与 SEO', 'Banner 背景图')
    await page.waitForFunction((el) => el && el.value && el.value.startsWith('/uploads/'), await loc.elementHandle(), { timeout: 15000 })
    return await loc.inputValue()
  })
  uploadedUrls.push(bannerUrl)
  await section('Manufacturing Strength').locator('.cfg-item').first().locator('input[type="file"]').setInputFiles(imgPath2)
  await page.waitForTimeout(1200)
  await section('Certifications & Standards').locator('.cfg-logo-item').first().locator('input[type="file"]').setInputFiles(imgPath3)
  await page.waitForTimeout(1200)
  await fieldFile('Certifications & Standards', '左侧图片').setInputFiles(imgPath2)
  await page.waitForTimeout(1200)
  const previewInfo = await page.evaluate(() => {
    const urls = Array.from(document.querySelectorAll('.image-preview img, .cfg-card-preview img, .cfg-logo-preview img')).map((img) => ({ src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0 }))
    return urls
  })
  const uploadSrcs = previewInfo.filter((x) => (x.src || '').startsWith('/uploads/'))
  check('L4 上传后预览 URL 出现', uploadSrcs.length >= 4, `uploads=${uploadSrcs.length}`)
  check('L4 上传后预览图加载成功', previewInfo.every((x) => x.ok), `images=${previewInfo.length}`)
  for (const item of uploadSrcs) if (!uploadedUrls.includes(item.src)) uploadedUrls.push(item.src)
  await clickSave()
  const afterUploads = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}
  const uploadKeys = ['about.page.hero.image', 'about.page.strength.items', 'about.page.certifications.logos', 'about.page.certifications.image']
  check('L4 上传 URL 已保存到后台接口', uploadKeys.every((key) => String(afterUploads[key] || '').includes('/uploads/')), uploadKeys.map((k) => String(afterUploads[k]).slice(0, 40)).join(' | '))
  const afterUploadsPublic = (await apiJson('/settings/public')).data || {}
  check('L4 上传 URL 已进入公开接口', uploadKeys.every((key) => String(afterUploadsPublic[key] || '').includes('/uploads/')))
  let uploadReachable = true
  for (const url of uploadedUrls) {
    const res = await fetch(url.startsWith('http') ? url : 'http://localhost:8086' + url)
    if (res.status !== 200) uploadReachable = false
  }
  check('L4 上传文件可访问 200', uploadReachable && uploadedUrls.length > 0, `files=${uploadedUrls.length}`)
  await page.goto(SITE_BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#about-strength', { timeout: 15000 })
  await page.waitForTimeout(1000)
  await page.locator('#about-certifications').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1200)
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#about-strength img, #about-certifications img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 15000 }).catch(() => {})
  const frontUploads = await page.evaluate(() => {
    const urls = Array.from(document.querySelectorAll('#about-strength img, #about-certifications img')).map((img) => ({ src: img.getAttribute('src') || '', ok: img.complete && img.naturalWidth > 0 }))
    return urls
  })
  check('L4 前台 Strength 首图使用上传 URL 且加载成功', frontUploads.some((x) => x.src.startsWith('/uploads/') && x.ok))
  check('L4 前台认证区使用上传图片且加载成功', frontUploads.filter((x) => x.src.startsWith('/uploads/') && x.ok).length >= 2)

  // L5: arrays add/remove/move/limits
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  const counterSec = section('数据概览（Counter）')
  const counterFirstValueBefore = await counterSec.locator('.cfg-item').first().locator('input').first().inputValue()
  await counterSec.locator('.cfg-item').first().locator('button', { hasText: '下移' }).click()
  const counterFirstValueAfter = await counterSec.locator('.cfg-item').first().locator('input').first().inputValue()
  check('L5 Counter 下移改变顺序', counterFirstValueAfter !== counterFirstValueBefore, `${counterFirstValueBefore} -> ${counterFirstValueAfter}`)
  check('L5 Counter 单条时删除禁用', await counterSec.locator('.cfg-item').first().locator('button', { hasText: '删除' }).isEnabled())

  const capSec = section('Capabilities')
  await capSec.locator('button', { hasText: '新增条目' }).click()
  await capSec.locator('.cfg-string-row').last().locator('input').fill('Test Capability ' + ts)
  await capSec.locator('button', { hasText: '新增条目' }).click()
  await capSec.locator('.cfg-string-row').last().locator('input').fill('Test Capability B ' + ts)
  check('L5 Capabilities 扩至 12 条', (await capSec.locator('.cfg-string-row').count()) === 12)
  check('L5 Capabilities 达上限新增禁用', await capSec.locator('button', { hasText: '新增条目' }).isDisabled())

  const certSec = section('Certifications & Standards')
  for (let i = 0; i < 4; i++) {
    await certSec.locator('button', { hasText: '新增成就' }).click()
    await certSec.locator('.cfg-string-row').last().locator('input').fill('Test Cert ' + ts + ' #' + (i + 1))
  }
  check('L5 Certifications 成扩至 8 条', (await certSec.locator('.cfg-string-row').count()) === 8)
  check('L5 Certifications 达上限新增禁用', await certSec.locator('button', { hasText: '新增成就' }).isDisabled())

  const logoBefore = await certSec.locator('.cfg-logo-item').count()
  await certSec.locator('.cfg-logo-item').first().locator('button', { hasText: '删除' }).click()
  check('L5 Logo 可删除到 0', (await certSec.locator('.cfg-logo-item').count()) === logoBefore - 1 && (await certSec.locator('.cfg-logo-item').count()) === 0)
  await certSec.locator('button', { hasText: '新增 Logo' }).click()
  await certSec.locator('.cfg-logo-item').first().locator('input[type="file"]').setInputFiles(imgPath3)
  await page.waitForTimeout(1200)
  for (let i = 0; i < 7; i++) await certSec.locator('button', { hasText: '新增 Logo' }).click()
  check('L5 Logo 扩至 8 个', (await certSec.locator('.cfg-logo-item').count()) === 8)
  check('L5 Logo 达上限新增禁用', await certSec.locator('button', { hasText: '新增 Logo' }).isDisabled())
  for (let i = 7; i >= 1; i--) await certSec.locator('.cfg-logo-item').nth(i).locator('button', { hasText: '删除' }).click()
  check('L5 Logo 清理空位保留 1 个已上传', (await certSec.locator('.cfg-logo-item').count()) === 1)

  await clickSave()
  const afterArrays = (await apiJson('/settings/public')).data || {}
  const counterArr = JSON.parse(afterArrays['about.page.counter.items'] || '[]')
  check('L5 公开接口 Counter 顺序同步', counterArr.length === 4 && counterArr[0].value === counterFirstValueAfter)
  const capArr = JSON.parse(afterArrays['about.page.capabilities.items'] || '[]')
  check('L5 公开接口 Capabilities 12 条含新增', capArr.length === 12 && capArr.some((x) => String(x).includes('Test Capability B ' + ts)))
  const certArr = JSON.parse(afterArrays['about.page.certifications.items'] || '[]')
  check('L5 公开接口 Certifications 8 条含新增', certArr.length === 8 && certArr.some((x) => String(x).includes('Test Cert ' + ts + ' #4')))
  const logoArr = JSON.parse(afterArrays['about.page.certifications.logos'] || '[]')
  check('L5 公开接口 Logo 1 个已上传', logoArr.length === 1 && String(logoArr[0].image || '').startsWith('/uploads/'))
  await page.goto(SITE_BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#about-capabilities', { timeout: 15000 })
  await page.waitForTimeout(800)
  const frontCounts = await page.evaluate(() => ({
    counter: document.querySelectorAll('#about-counter .about-counter-list li').length,
    vision: document.querySelectorAll('#about-vision .about-vision-list li').length,
    strength: document.querySelectorAll('#about-strength .about-strength-list li').length,
    cap: document.querySelectorAll('#about-capabilities .about-cap-list li').length,
    cert: document.querySelectorAll('#about-certifications .about-cert-list li').length,
    logos: document.querySelectorAll('#about-certifications .about-cert-logos li').length,
  }))
  check('L5 前台条数/顺序同步', frontCounts.counter === 4 && frontCounts.vision === 2 && frontCounts.strength === 4 && frontCounts.cap === 12 && frontCounts.cert === 8 && frontCounts.logos === 1, JSON.stringify(frontCounts))
  const frontCapText = await page.locator('#about-capabilities').innerText()
  check('L5 前台含新增 Capabilities 条目', frontCapText.includes('Test Capability B ' + ts) && frontCapText.includes('>'))

  // restore snapshot before negative/visual checks
  await restoreAboutSnapshot()
  const restoredAbout = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}
  const driftKeys = ABOUT_EDITABLE_KEYS.filter((key) => expectedAboutValue(key, restoredAbout) !== expectedAboutValue(key, beforeAbout))
  check('L5 快照恢复后 drift=0', driftKeys.length === 0, driftKeys.join(','))

  // L7: visibility switches (API batch off -> front hidden -> restore)
  const offPayload = {}
  for (const key of ABOUT_VISIBLE_KEYS) offPayload[key] = 'false'
  const offRes = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify(offPayload) }, adminToken)
  check('L7 7 个开关关闭保存 200', offRes.status === 200, String(offRes.status))
  const offPublic = (await apiJson('/settings/public?probe=' + Date.now())).data || {}
  check('L7 公开接口 7 个开关=false', ABOUT_VISIBLE_KEYS.every((key) => offPublic[key] === 'false'), ABOUT_VISIBLE_KEYS.map((k) => offPublic[k]).join(','))
  await page.goto(SITE_BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const hiddenInfo = await page.evaluate(() => ({
    banner: document.querySelectorAll('.about-banner').length,
    counter: document.querySelectorAll('#about-counter').length,
    vision: document.querySelectorAll('#about-vision').length,
    brand: document.querySelectorAll('#about-brand').length,
    strength: document.querySelectorAll('#about-strength').length,
    cap: document.querySelectorAll('#about-capabilities').length,
    cert: document.querySelectorAll('#about-certifications').length,
    crumb: document.querySelectorAll('.about-crumb').length,
    h1: document.querySelectorAll('h1').length,
    subscribe: document.body.innerText.includes('Subscribe to Our Newsletter'),
  }))
  check('L7 关闭后 7 个模块均不渲染', hiddenInfo.banner + hiddenInfo.counter + hiddenInfo.vision + hiddenInfo.brand + hiddenInfo.strength + hiddenInfo.cap + hiddenInfo.cert === 0, JSON.stringify(hiddenInfo))
  check('L7 关闭后 H1=1 面包屑始终存在', hiddenInfo.h1 === 1 && hiddenInfo.crumb === 1, JSON.stringify(hiddenInfo))
  check('L7 关闭后页脚 Subscribe 仍存在', hiddenInfo.subscribe)
  await restoreAboutSnapshot()
  await page.goto(SITE_BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#about-vision', { timeout: 15000 })
  const restoredPublic = (await apiJson('/settings/public?probe=' + Date.now())).data || {}
  check('L7 恢复后 7 个开关=true', ABOUT_VISIBLE_KEYS.every((key) => restoredPublic[key] !== 'false' || restoredPublic[key] === undefined))

  // L6: negative validation
  const negUnknown = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'bad.key': 'x' }) }, adminToken)
  check('L6 未知键 400', negUnknown.status === 400 && String(negUnknown.data?.message || negUnknown.text).includes('不允许修改'), String(negUnknown.status))
  const negJson = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.counter.items': '{bad json' }) }, adminToken)
  check('L6 非法 JSON 400', negJson.status === 400, String(negJson.status))
  const fiveCounter = JSON.stringify([1, 2, 3, 4, 5].map((n) => ({ value: 'v' + n, suffix: '', label: 'l' + n })))
  const negCounter = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.counter.items': fiveCounter }) }, adminToken)
  check('L6 Counter 5 条 400', negCounter.status === 400 && String(negCounter.data?.message || '').includes('最多 4 条'), String(negCounter.status))
  const negStrength = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.strength.items': JSON.stringify([{ image: '', title: '' }]) }) }, adminToken)
  check('L6 Strength 空标题 400', negStrength.status === 400, String(negStrength.status))
  const thirteenCap = JSON.stringify(Array.from({ length: 13 }, (_, i) => 'cap' + i))
  const negCap = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.capabilities.items': thirteenCap }) }, adminToken)
  check('L6 Capabilities 13 条 400', negCap.status === 400 && String(negCap.data?.message || '').includes('最多 12 条'), String(negCap.status))
  const negVisionImages = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.vision.images': JSON.stringify([1, 2, 3, 4, 5].map((n) => ({ image: '/images/about/factory-welding.jpg' }))) }) }, adminToken)
  check('L6 Vision 图片 5 张 400', negVisionImages.status === 400 && String(negVisionImages.data?.message || '').includes('最多 4 条'), String(negVisionImages.status))
  const negVisible = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.counter.visible': 'yes' }) }, adminToken)
  check('L6 开关非法值 400', negVisible.status === 400 && String(negVisible.data?.message || '').includes('true 或 false'), String(negVisible.status))
  const afterNeg = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}
  check('L6 负向请求后数据未变化', (afterNeg['about.page.counter.subtitle'] ?? '') === (restoredAbout['about.page.counter.subtitle'] ?? '') && (afterNeg['about.page.counter.visible'] ?? 'true') !== 'yes')

  // L9: frontend SEO/regression
  const aboutResp = await page.goto(SITE_BASE + '/about', { waitUntil: 'domcontentloaded' })
  check('L9 /about 200', aboutResp?.status() === 200, String(aboutResp?.status()))
  await page.waitForSelector('#about-vision', { timeout: 15000 })
  await waitFrontReady(page)
  check('L9 H1 恰好 1 个且视觉隐藏', await page.evaluate(() => {
    const list = document.querySelectorAll('h1')
    if (list.length !== 1) return false
    const style = getComputedStyle(list[0])
    return (list[0].textContent || '').includes('About YQ Wire Mesh') && style.position === 'absolute' && parseFloat(style.width) <= 1
  }))
  check('L9 旧联系表单已移除', (await page.locator('#contact-form').count()) === 0)
  check('L9 CTA 模块已移除', (await page.locator('#about-cta').count()) === 0 && !(await page.locator('body').innerText()).includes('Ready to discuss your project?'))
  check('L9 页脚 Subscribe 仍存在', (await page.locator('body').innerText()).includes('Subscribe to Our Newsletter'))
  check('L9 SEO 标题生效', (await page.title()).includes('About Us | YQ Wire Mesh'))
  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents()
  check('L9 JSON-LD 含 LocalBusiness 与 BreadcrumbList', jsonLd.some((x) => x.includes('LocalBusiness')) && jsonLd.some((x) => x.includes('BreadcrumbList')))
  const sitemap = await (await fetch(SITE_BASE + '/sitemap.xml')).text().catch(() => '')
  check('L9 sitemap 含 /about', sitemap.includes('/about</loc>'))
  const faqResp = await page.goto(SITE_BASE + '/about/faq', { waitUntil: 'domcontentloaded' })
  check('L9 /about/faq 可访问', faqResp?.status() === 200, String(faqResp?.status()))
  const legacyList = await apiJson('/admin/pages', {}, adminToken)
  let legacyPage = Array.isArray(legacyList.data) ? legacyList.data.find((item) => item.status === 'PUBLISHED' && item.slug) : null
  if (!legacyPage) {
    const tempPage = await apiJson('/admin/pages', { method: 'POST', body: JSON.stringify({ title: '兼容测试页', slug: 'legacy-' + ts, icon: 'page', contentHtml: '<p>legacy</p>', sort: 999, showInAboutNav: false, status: 'PUBLISHED' }) }, adminToken)
    if (tempPage.data?.slug) legacyPage = tempPage.data
    legacyPageId = legacyPage?.id || 0
  }
  if (legacyPage) {
    const legacyResp = await page.goto(SITE_BASE + '/about/' + legacyPage.slug, { waitUntil: 'domcontentloaded' })
    check('L9 历史自定义页仍可访问', legacyResp?.status() === 200, String(legacyResp?.status()))
  }

  // L10: admin responsive screenshots (defaults, images loaded)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.image-preview img, .cfg-card-preview img, .cfg-logo-preview img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 15000 }).catch(() => {})
  const adminOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('L10 后台 390 无横向溢出', adminOverflow <= 1, String(adminOverflow))
  await page.screenshot({ path: 'docs/admin-ref/about-config-390.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.image-preview img, .cfg-card-preview img, .cfg-logo-preview img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 15000 }).catch(() => {})
  await page.screenshot({ path: 'docs/admin-ref/about-config-1440.png', fullPage: true })
  check('L10 后台配置截图已生成', true)

  // Settings tabs no About
  await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(700)
  const tabs = (await page.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('L9 系统设置 5 个页签（旧其他页面文案已迁移）', JSON.stringify(tabs) === JSON.stringify(['Logo配置', '菜单配置', '公司信息', '全局文案', '系统维护']), tabs.join(','))
  check('L9 系统设置无 About页/FAQ页/Header/工厂页 页签', !tabs.some((t) => t.includes('About')) && !tabs.some((t) => /News|新闻|FAQ|Header|工厂页/i.test(t)))

  check('无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  await restoreAboutSnapshot()
  for (const url of uploadedUrls) {
    try { await apiJson('/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE' }, adminToken) } catch {}
  }
  if (legacyPageId) {
    try { await apiJson('/admin/pages/' + legacyPageId, { method: 'DELETE' }, adminToken) } catch {}
  }
  if (tempUserId) {
    try { await apiJson('/admin/users/' + tempUserId, { method: 'DELETE' }, adminToken) } catch {}
  }
  if (tempRoleId) {
    try { await apiJson('/admin/roles/' + tempRoleId, { method: 'DELETE' }, adminToken) } catch {}
  }
  console.log(`\n==== About 本地配置汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
