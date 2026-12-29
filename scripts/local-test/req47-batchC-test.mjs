import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
const API = process.env.API_BASE || 'http://localhost:8082/api'
const stamp = String(Date.now()).slice(-6)
const productName = `REQ47-C 产品 ${stamp}`
const renamed = `REQ47-C 改名 ${stamp}`
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
async function api(path, options = {}) {
  const response = await fetch(API + path, { ...options, headers: { ...auth, ...(options.headers || {}) } })
  const text = await response.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = text }
  return { status: response.status, body }
}

const list = await api('/products/admin/list')
const products = list.body || []
const source = products.find((p) => p.status === 'PUBLISHED' && p.imageUrl)
const otherCategoryId = source?.categoryId === 2 ? 1 : 2
check('存在源产品/图片', !!source, source?.name || '')

const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: productName,
    status: 'DRAFT',
    categoryId: source?.categoryId,
    sort: 999,
    description: '',
    imageUrl: '',
    galleryImages: '',
    keyFeatures: '',
    specs: JSON.stringify([
      { group: 'Material', name: 'Material', value: 'Q235B', unit: '', featured: false },
      { group: 'Performance', name: 'Rated Current', value: '40A', unit: '', featured: false },
      { group: 'Environment', name: 'Temperature', value: '-40 ~ 85', unit: '°C', featured: false },
    ]),
    contentHtml: '',
    contentSections: '',
  }),
})
const productId = created.body?.id
check('临时草稿创建', !!productId, JSON.stringify(created.body || {}))
let originalSlug = ''
let originalPublishedAt = ''

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

async function loginUi() {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
}

async function openEdit() {
  await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.preflight-list', { timeout: 15000 })
  await page.waitForTimeout(500)
}

try {
  await loginUi()
  if (!productId) throw new Error('临时产品未创建')

  await openEdit()
  const blocking = await page.locator('.preflight-list li.block').allInnerTexts()
  check('发布预检阻断无主图', blocking.some((text) => text.includes('产品主图')), blocking.join(' | '))
  await page.locator('button:has-text("保存并发布")').click()
  await page.waitForTimeout(300)
  check('预检阻断发布并提示', (await page.locator('.save-error').innerText()).includes('发布预检未通过'))
  const stillDraft = (await api('/products/admin/list')).body.find((p) => p.id === productId)
  check('阻断后仍为草稿', stillDraft?.status === 'DRAFT', stillDraft?.status || '')

  const addImage = await api('/products/' + productId, {
    method: 'PUT',
    body: JSON.stringify({ imageUrl: source.imageUrl }),
  })
  check('补充主图', addImage.status === 200)
  await openEdit()
  check('主图阻断已消除', (await page.locator('.preflight-list li.block').count()) === 0)
  check('建议项存在', (await page.locator('.preflight-list li.warn').count()) > 0)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-c-preflight-1440.png', fullPage: false })

  await page.fill('textarea[placeholder*="每段一句"]', 'REQ47-C preflight and preview description')
  for (let i = 0; i < 3; i++) await page.locator('button:has-text("添加卖点")').click()
  const featureInputs = page.locator('.feature-edit-row input')
  await featureInputs.nth(0).fill('Long service life')
  await featureInputs.nth(1).fill('Uniform galvanized coating')
  await featureInputs.nth(2).fill('Easy installation')
  const checks = page.locator('.spec-table tbody tr input[type=checkbox]')
  await checks.nth(0).check()
  await checks.nth(1).check()

  await page.locator('.a-sticky-actions button:has-text("预览")').click()
  await page.waitForSelector('.preview-frame', { timeout: 15000 })
  const pvFrame = page.frameLocator('.preview-frame')
  await pvFrame.locator('.product-detail-page').waitFor({ timeout: 20000 })
  await pvFrame.locator('.info h1').waitFor({ timeout: 15000 })
  check('草稿预览全屏覆盖层打开', (await page.locator('.preview-overlay').count()) === 1 && (await page.locator('.preview-frame').count()) === 1)
  check('预览标注仅管理员可见', (await page.locator('.preview-bar').innerText()).includes('不进入公开页面'))
  check('预览显示标题', (await pvFrame.locator('.info h1').innerText()) === productName)
  check('预览显示首屏参数', (await pvFrame.locator('.hero-specs li').count()) === 2)
  check('预览显示核心卖点', (await pvFrame.locator('.feature-list li').count()) === 3)
  check('预览与前台一致（无规格表/无 Overview 标题/无 Description）', await pvFrame.locator('body').evaluate(() => document.querySelectorAll('.spec-section').length === 0 && document.querySelectorAll('.product-content > h2').length === 0 && !Array.from(document.querySelectorAll('h1,h2,h3')).some((el) => el.textContent?.trim() === 'Description')))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-c-preview-1440.png', fullPage: false })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  check('预览弹窗 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  check('预览 390 iframe 内无横滚', await pvFrame.locator('html').evaluate((el) => el.scrollWidth <= window.innerWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-c-preview-390.png', fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('.preview-bar button:has-text("返回编辑")').click()
  check('预览关闭回到编辑', (await page.locator('.preview-overlay').count()) === 0)

  await page.locator('button:has-text("保存并发布")').click()
  await page.waitForURL('**/admin/products', { timeout: 20000 })
  await page.waitForTimeout(600)
  const afterPublish = (await api('/products/admin/list')).body.find((p) => p.id === productId)
  originalSlug = afterPublish?.slug || ''
  originalPublishedAt = afterPublish?.publishedAt || ''
  check('发布成功', afterPublish?.status === 'PUBLISHED', afterPublish?.status || '')
  check('核心卖点持久化 3 条', JSON.parse(afterPublish?.keyFeatures || '[]').length === 3, afterPublish?.keyFeatures || '')
  check('首屏参数持久化 2 条', JSON.parse(afterPublish?.specs || '[]').filter((s) => s.featured).length === 2)
  check('发布生成 slug', !!originalSlug, originalSlug)

  await openEdit()
  check('已发布分类选择锁定', await page.locator('select.a-select').isDisabled())
  check('分类锁定提示可见', (await page.locator('.a-field-hint', { hasText: '301' }).innerText()).includes('301'))
  await page.locator('input[placeholder*="Hot-dip Galvanized Steel Grating"]').fill(renamed)
  await page.locator('button:has-text("保存并更新")').click()
  await page.waitForURL('**/admin/products', { timeout: 20000 })
  await page.waitForTimeout(500)
  const afterRename = (await api('/products/admin/list')).body.find((p) => p.id === productId)
  check('改名后 slug 锁定', afterRename?.slug === originalSlug, `${originalSlug} -> ${afterRename?.slug}`)
  check('编辑后首次发布时间不变', afterRename?.publishedAt === originalPublishedAt, `${originalPublishedAt} -> ${afterRename?.publishedAt}`)

  const categoryChange = await api('/products/' + productId, {
    method: 'PUT',
    body: JSON.stringify({ categoryId: otherCategoryId }),
  })
  check('已发布产品改分类被 400 阻断', categoryChange.status === 400, `status=${categoryChange.status}`)
  check('改分类错误文案', String(categoryChange.body?.message || categoryChange.body || '').includes('不能修改所属分类'), JSON.stringify(categoryChange.body || {}))

  const detailPath = `/products/${afterRename.categorySlug}/${afterRename.slug}`
  await page.goto(BASE + detailPath, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  check('前台标题使用新名称', (await page.locator('h1').innerText()) === renamed)
  check('前台核心卖点 3 条', (await page.locator('.feature-list li').count()) === 3)
  check('首屏参数仍在首屏', (await page.locator('.hero-specs li').count()) === 2)
  check('前台规格表已隐藏', (await page.locator('.spec-section').count()) === 0)
  check('核心卖点位于首屏之后', await page.evaluate(() => {
    const hero = document.querySelector('.detail-top')
    const features = document.querySelector('.feature-list')
    if (!hero || !features) return false
    return !!(hero.compareDocumentPosition(features) & Node.DOCUMENT_POSITION_FOLLOWING)
  }))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-c-detail-1440.png', fullPage: false })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto(BASE + detailPath, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-c-detail-1920.png', fullPage: false })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + detailPath, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  check('核心卖点 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-c-detail-390.png', fullPage: false })

  check('批 C 无 JS 运行错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  if (productId) await api('/products/' + productId, { method: 'DELETE' }).catch(() => {})
  await browser.close()
}

console.log(`\nREQ47 Batch C: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
