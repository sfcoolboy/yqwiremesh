import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = BASE + '/api'
const stamp = String(Date.now()).slice(-6)
const tempName = `REQ47-C-ONLINE ${stamp}`
const renamed = `REQ47-C-ONLINE-RENAMED ${stamp}`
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
  let lastError = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(API + path, { ...options, headers: { ...auth, ...(options.headers || {}) } })
      const text = await response.text()
      let body = null
      try { body = text ? JSON.parse(text) : null } catch { body = text }
      return { status: response.status, body }
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  throw lastError
}

const all = (await api('/products/admin/list')).body || []
const source = all.find((p) => p.status === 'PUBLISHED' && p.imageUrl && p.slug === 'hot-dip-galvanized-steel-wire') || all.find((p) => p.status === 'PUBLISHED' && p.imageUrl)
const otherCategoryId = source?.categoryId === 2 ? 1 : 2
check('生产存在源产品/图片', !!source, source?.name || '')
const original = source ? {
  galleryImages: source.galleryImages || '',
  specs: source.specs || '',
  description: source.description || '',
  keyFeatures: source.keyFeatures || '',
  publishedAt: source.publishedAt || '',
} : null
let tempId = null
let sourceModified = false

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

async function loginUi() {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
}

async function openTempEdit() {
  await page.goto(BASE + '/admin/products/' + tempId, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.preflight-list', { timeout: 15000 })
  await page.waitForTimeout(500)
}

async function openSourceDetail(width, height) {
  await page.setViewportSize({ width, height })
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.yq-product-card', { timeout: 15000 })
  await page.waitForTimeout(2200)
  const card = page.locator('.yq-product-card', { hasText: source.name }).first()
  if (!(await card.count())) throw new Error('产品列表未找到源产品: ' + source.name)
  const detailResponse = page.waitForResponse((response) => response.url().includes('/api/products/' + source.slug) && response.status() === 200, { timeout: 15000 }).catch(() => null)
  await card.click()
  await page.waitForURL('**/products/**', { timeout: 15000 })
  if (!(await detailResponse)) throw new Error('详情页未走客户端 API 刷新')
  await page.waitForTimeout(1000)
}

try {
  await loginUi()

  const created = await api('/products', {
    method: 'POST',
    body: JSON.stringify({
      name: tempName,
      status: 'DRAFT',
      categoryId: source.categoryId,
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
  tempId = created.body?.id || null
  check('生产临时草稿创建', !!tempId, JSON.stringify(created.body || {}))

  if (tempId) {
    await openTempEdit()
    check('生产发布预检阻断无主图', (await page.locator('.preflight-list li.block').allInnerTexts()).some((text) => text.includes('产品主图')))
    await page.locator('button:has-text("保存并发布")').click()
    await page.waitForTimeout(300)
    check('生产预检阻断发布', (await page.locator('.save-error').innerText()).includes('发布预检未通过'))
    check('生产阻断后仍为草稿', (await api('/products/admin/list')).body.find((p) => p.id === tempId)?.status === 'DRAFT')

    await api('/products/' + tempId, { method: 'PUT', body: JSON.stringify({ imageUrl: source.imageUrl }) })
    await openTempEdit()
    check('生产主图阻断消除', (await page.locator('.preflight-list li.block').count()) === 0)
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-c-online-preflight-1440.png', fullPage: false })

    await page.fill('textarea[placeholder="一句话说明产品用途与特点"]', 'REQ47-C online preflight and preview description')
    for (let i = 0; i < 3; i++) await page.locator('button:has-text("添加卖点")').click()
    const features = page.locator('.feature-edit-row input')
    await features.nth(0).fill('Long service life')
    await features.nth(1).fill('Uniform galvanized coating')
    await features.nth(2).fill('Easy installation')
    const checks = page.locator('.spec-table tbody tr input[type=checkbox]')
    await checks.nth(0).check()
    await checks.nth(1).check()

    await page.locator('.a-sticky-actions button:has-text("预览")').click()
    await page.waitForSelector('.preview-dialog')
    check('生产预览标注管理员可见', (await page.locator('.preview-head').innerText()).includes('不进入公开页面'))
    check('生产预览显示核心卖点', (await page.locator('.preview-features li').count()) === 3)
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-c-online-preview-1440.png', fullPage: false })
    await page.locator('.preview-foot button:has-text("返回编辑")').click()

    await page.locator('button:has-text("保存并发布")').click()
    await page.waitForURL('**/admin/products', { timeout: 20000 })
    await page.waitForTimeout(700)
    const published = (await api('/products/admin/list')).body.find((p) => p.id === tempId)
    const slug = published?.slug || ''
    const publishedAt = published?.publishedAt || ''
    check('生产发布成功', published?.status === 'PUBLISHED', published?.status || '')
    check('生产核心卖点持久化 3 条', JSON.parse(published?.keyFeatures || '[]').length === 3)
    check('生产首屏参数持久化 2 条', JSON.parse(published?.specs || '[]').filter((s) => s.featured).length === 2)

    await openTempEdit()
    check('生产已发布分类锁定', await page.locator('select.a-select').isDisabled())
    await page.locator('input[placeholder*="Hot-dip Galvanized Steel Grating"]').fill(renamed)
    await page.locator('button:has-text("保存并更新")').click()
    await page.waitForURL('**/admin/products', { timeout: 20000 })
    await page.waitForTimeout(500)
    const renamedRow = (await api('/products/admin/list')).body.find((p) => p.id === tempId)
    check('生产改名后 slug 锁定', renamedRow?.slug === slug, `${slug} -> ${renamedRow?.slug}`)
    check('生产编辑后首次发布时间不变', renamedRow?.publishedAt === publishedAt, `${publishedAt} -> ${renamedRow?.publishedAt}`)
    const categoryChange = await api('/products/' + tempId, { method: 'PUT', body: JSON.stringify({ categoryId: otherCategoryId }) })
    check('生产改分类被 400 阻断', categoryChange.status === 400, `status=${categoryChange.status}`)
  }

  let sourceSpecs = []
  try {
    const parsed = JSON.parse(original?.specs || '[]')
    if (Array.isArray(parsed)) sourceSpecs = parsed
  } catch {}
  if (sourceSpecs.length < 2) {
    sourceSpecs = [
      { group: 'Material', name: 'Material', value: 'Q235B', unit: '' },
      { group: 'Performance', name: 'Rated Current', value: '40A', unit: '' },
      { group: 'Environment', name: 'Temperature', value: '-40 ~ 85', unit: '°C' },
    ]
  }
  const tempSpecs = sourceSpecs.map((s, i) => ({ ...s, featured: i < 2 }))
  const patch = await api('/products/' + source.id, {
    method: 'PUT',
    body: JSON.stringify({
      specs: JSON.stringify(tempSpecs),
      description: 'REQ47-C online key features description ' + stamp,
      keyFeatures: JSON.stringify(['Long service life', 'Uniform galvanized coating', 'Easy installation']),
      publishedAt: source.publishedAt || undefined,
    }),
  })
  sourceModified = patch.status === 200
  check('生产源产品临时核心卖点更新', patch.status === 200, `status=${patch.status}`)

  await openSourceDetail(1440, 900)
  check('生产详情核心卖点 3 条', (await page.locator('.key-features li').count()) === 3)
  check('生产详情首屏参数 2 条', (await page.locator('.hero-specs li').count()) === 2)
  check('生产核心卖点在规格表之前', await page.evaluate(() => {
    const features = document.querySelector('.key-features')
    const specs = document.querySelector('.spec-section')
    return !!features && !!specs && !!(features.compareDocumentPosition(specs) & Node.DOCUMENT_POSITION_FOLLOWING)
  }))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-c-online-detail-1440.png', fullPage: false })
  await openSourceDetail(1920, 1080)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-c-online-detail-1920.png', fullPage: false })
  await openSourceDetail(390, 844)
  check('生产核心卖点 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-c-online-detail-390.png', fullPage: false })
  check('生产无 JS 运行错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  if (sourceModified) {
    await api('/products/' + source.id, {
      method: 'PUT',
      body: JSON.stringify({
        galleryImages: original.galleryImages || '',
        specs: original.specs || '',
        description: original.description || '',
        keyFeatures: original.keyFeatures || '',
        publishedAt: original.publishedAt || undefined,
      }),
    }).catch(() => {})
  }
  if (tempId) await api('/products/' + tempId, { method: 'DELETE' }).catch(() => {})
  await browser.close()
  const rows = (await api('/products/admin/list').catch(() => ({ body: [] }))).body || []
  const restored = rows.find((p) => p.id === source?.id)
  check('生产源产品已恢复', restored && (restored.galleryImages || '') === (original?.galleryImages || '') && (restored.specs || '') === (original?.specs || '') && (restored.description || '') === (original?.description || '') && (restored.keyFeatures || '') === (original?.keyFeatures || ''))
  check('生产临时产品已清理', !rows.some((p) => p.name === tempName || p.name === renamed))
}

console.log(`\nREQ47 Batch C Online: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
