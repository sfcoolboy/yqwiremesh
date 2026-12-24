import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = BASE + '/api'
const stamp = String(Date.now()).slice(-6)
const tempName = `REQ47-B-ONLINE ${stamp}`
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

const adminProducts = await api('/products/admin/list')
const productList = adminProducts.body || []
const source = productList.find((p) => p.status === 'PUBLISHED' && p.imageUrl)
const otherImages = [...new Set(productList.filter((p) => p.status === 'PUBLISHED' && p.imageUrl).map((p) => p.imageUrl))].filter((url) => url !== source?.imageUrl).slice(0, 3)
check('生产存在源产品与附图素材', !!source && otherImages.length === 3, `${source?.name || ''} / ${otherImages.length}`)

const original = source ? {
  galleryImages: source.galleryImages || '',
  specs: source.specs || '',
  description: source.description || '',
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

async function pickGallery(index) {
  await page.locator('.gallery-admin button:has-text("从图片库选择")').click()
  await page.waitForSelector('.picker .grid .card', { timeout: 15000 })
  const cards = page.locator('.picker .grid .card')
  if ((await cards.count()) <= index) throw new Error('图片库数量不足: ' + index)
  await cards.nth(index).click()
  await page.locator('.picker .btn-confirm').click()
  await page.waitForTimeout(250)
}

async function openSourceDetail(width, height) {
  await page.setViewportSize({ width, height })
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.yq-product-card', { timeout: 15000 })
  await page.waitForTimeout(2200)
  const card = page.locator('.yq-product-card', { hasText: source.name }).first()
  if (!(await card.count())) throw new Error('产品列表未找到源产品: ' + source.name)
  const thumbRatio = await card.locator('.thumb').evaluate((e) => {
    const r = e.getBoundingClientRect()
    return r.width / r.height
  })
  check(`列表 ${width} 产品图 1:1`, Math.abs(thumbRatio - 1) < 0.03, thumbRatio.toFixed(2))
  const detailResponse = page.waitForResponse((response) => response.url().includes('/api/products/' + source.slug) && response.status() === 200, { timeout: 15000 }).catch(() => null)
  await card.click()
  await page.waitForURL('**/products/**', { timeout: 15000 })
  const refreshed = await detailResponse
  if (!refreshed) throw new Error('详情页未走客户端 API 刷新，可能发生了整页静态跳转')
  await page.waitForTimeout(1000)
}

try {
  await loginUi()

  // 1) 生产后台：临时产品添加 3 张附图、勾选首屏参数、发布
  const temp = await api('/products', {
    method: 'POST',
    body: JSON.stringify({
      name: tempName,
      status: 'DRAFT',
      categoryId: source.categoryId,
      sort: 999,
      description: 'REQ47 B online test',
      imageUrl: source.imageUrl,
      galleryImages: '',
      specs: JSON.stringify([
        { group: 'Material', name: 'Material', value: 'Q235B', unit: '', featured: false },
        { group: 'Performance', name: 'Rated Current', value: '40A', unit: '', featured: false },
        { group: 'Environment', name: 'Temperature', value: '-40 ~ 85', unit: '°C', featured: false },
      ]),
      contentHtml: '',
      contentSections: '',
    }),
  })
  tempId = temp.body?.id || null
  check('生产临时产品创建', !!tempId, JSON.stringify(temp.body || {}))
  if (tempId) {
    await page.goto(BASE + '/admin/products/' + tempId, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.spec-table tbody tr', { timeout: 15000 })
    await pickGallery(0)
    await pickGallery(1)
    await pickGallery(2)
    check('生产后台附图 3 张', (await page.locator('.gallery-admin-item').count()) === 3)
    const checks = page.locator('.spec-table tbody tr input[type=checkbox]')
    await checks.nth(0).check()
    await checks.nth(1).check()
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-b-online-gallery-1440.png', fullPage: true })
    await page.locator('button:has-text("保存并发布")').click()
    await page.waitForURL('**/admin/products', { timeout: 20000 })
    await page.waitForTimeout(700)
    const after = await api('/products/admin/list')
    const saved = (after.body || []).find((p) => p.id === tempId)
    check('生产附图持久化', JSON.parse(saved?.galleryImages || '[]').length === 3, saved?.galleryImages || '')
    check('生产首屏参数持久化', JSON.parse(saved?.specs || '[]').filter((s) => s.featured).length === 2, saved?.specs || '')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(BASE + '/admin/products/' + tempId, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.gallery-admin-item', { timeout: 15000 })
    await page.waitForTimeout(1500)
    check('生产后台 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-b-online-gallery-390.png', fullPage: true })
  }

  // 2) 临时更新现有产品，仅用于线上前台/Contact 走查，结束时恢复
  let specs = []
  try {
    const parsedSpecs = JSON.parse(original?.specs || '[]')
    if (Array.isArray(parsedSpecs)) specs = parsedSpecs
  } catch {}
  if (specs.length < 2) {
    specs = [
      { group: 'Material', name: 'Material', value: 'Q235B', unit: '' },
      { group: 'Performance', name: 'Rated Current', value: '40A', unit: '' },
      { group: 'Environment', name: 'Temperature', value: '-40 ~ 85', unit: '°C' },
    ]
  }
  const modifiedSpecs = specs.map((s, i) => ({ ...s, featured: i < 2 }))
  const patch = await api('/products/' + source.id, {
    method: 'PUT',
    body: JSON.stringify({ galleryImages: JSON.stringify(otherImages), specs: JSON.stringify(modifiedSpecs), description: 'REQ47 online detail description ' + stamp, publishedAt: source.publishedAt || undefined }),
  })
  sourceModified = patch.status === 200
  check('生产现有产品临时附图/参数更新', patch.status === 200, `status=${patch.status}`)

  await openSourceDetail(1440, 900)
  check('生产详情 1:1 主图', await page.locator('.main-img').evaluate((e) => {
    const r = e.getBoundingClientRect()
    return Math.abs(r.width / r.height - 1) < 0.03
  }))
  check('生产详情缩略图 4 张', (await page.locator('.gallery-thumbs button').count()) === 4)
  check('生产详情首屏参数 2 条', (await page.locator('.hero-specs li').count()) === 2)
  check('生产详情分割线', (await page.locator('.hero-divider').count()) === 1)
  check('生产详情 Contact 橙色', await page.locator('.contact-btn').evaluate((e) => getComputedStyle(e).backgroundColor) === 'rgb(255, 144, 85)')
  check('生产详情相关产品 4 个', (await page.locator('.related .yq-product-card').count()) === 4)
  check('生产图库竞品外框', await page.locator('.gallery').evaluate((e) => {
    const s = getComputedStyle(e)
    return s.borderTopWidth === '1px' && s.paddingTop === '0px' && s.paddingBottom === '20px'
  }))
  const headInfo = await page.evaluate(() => ({
    desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
    og: document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '',
  }))
  check('生产详情 meta description', headInfo.desc.includes('REQ47 online detail description'), headInfo.desc.slice(0, 80))
  check('生产详情 canonical', headInfo.canonical.includes('/products/'), headInfo.canonical)
  check('生产详情 og:image', headInfo.og.includes('/uploads/'), headInfo.og)

  const contactHref = await page.locator('.contact-btn').getAttribute('href')
  check('生产 Contact Us 跳 Contact', String(contactHref).startsWith('/contact?product=') && String(contactHref).includes('#contact-form'), contactHref || '')
  await page.locator('.contact-btn').click()
  await page.waitForURL('**/contact?**')
  check('生产 Contact 查询参数', decodeURIComponent(page.url()).includes(source.name), page.url())
  check('生产 Contact 无可见产品输入框', (await page.locator('input[placeholder*="product" i]').count()) === 0)
  const formTop = await page.locator('#contact-form').evaluate((e) => Math.round(e.getBoundingClientRect().top))
  check('生产 Contact 锚点表单可见', formTop >= 0 && formTop < 900, String(formTop))
  let submitted = null
  await page.route('**/api/inquiries/public/submit', async (route) => {
    submitted = route.request().postDataJSON()
    await route.abort()
  })
  await page.fill('input[placeholder="Your name"]', 'REQ47 B Online')
  await page.fill('input[placeholder="your@email.com"]', 'req47b.online@example.com')
  await page.fill('textarea[placeholder="Describe your requirements, specifications, quantity..."]', 'online test')
  await page.locator('button:has-text("Submit Inquiry")').click()
  await page.waitForTimeout(600)
  check('生产 Contact 隐藏 interestedProduct', submitted?.interestedProduct === source.name, JSON.stringify(submitted || {}))
  await page.unroute('**/api/inquiries/public/submit')

  await openSourceDetail(1920, 1080)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-b-online-detail-1920.png', fullPage: false })
  await openSourceDetail(1440, 900)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-b-online-detail-1440.png', fullPage: false })
  await openSourceDetail(390, 844)
  check('生产详情 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req47-b-online-detail-390.png', fullPage: false })

  check('生产无 JS 运行错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  if (sourceModified) {
    await api('/products/' + source.id, {
      method: 'PUT',
      body: JSON.stringify({ galleryImages: original.galleryImages || '', specs: original.specs || '', description: original.description || '', publishedAt: original.publishedAt || undefined }),
    }).catch(() => {})
  }
  if (tempId) await api('/products/' + tempId, { method: 'DELETE' }).catch(() => {})
  await browser.close()

  const restored = await api('/products/admin/list').catch(() => ({ body: [] }))
  const row = (restored.body || []).find((p) => p.id === source?.id)
  check('生产源产品已恢复', row && (row.galleryImages || '') === (original?.galleryImages || '') && (row.specs || '') === (original?.specs || '') && (row.description || '') === (original?.description || ''))
  check('生产临时产品已清理', !(restored.body || []).some((p) => p.name === tempName))
}

console.log(`\nREQ47 Batch B Online: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
