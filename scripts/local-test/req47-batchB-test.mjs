import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
const API = process.env.API_BASE || 'http://localhost:8082/api'
const stamp = String(Date.now()).slice(-6)
const productName = `REQ47-B 产品 ${stamp}`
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

const products = await api('/products/admin/list')
const source = (products.body || []).find((p) => p.status === 'PUBLISHED' && p.imageUrl)
check('存在可用于测试的源产品', !!source, source?.name || '')
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: productName,
    status: 'DRAFT',
    categoryId: source?.categoryId,
    sort: 999,
    description: 'REQ47 batch B detail description',
    imageUrl: source?.imageUrl,
    specs: JSON.stringify([
      { group: 'Performance', name: 'Rated Current', value: '40A', unit: '', featured: false },
      { group: 'Material', name: 'Material', value: 'PPE, PA66', unit: '', featured: false },
      { group: 'Environment', name: 'Temperature', value: '-40 ~ 85', unit: '°C', featured: false },
    ]),
    contentHtml: '<p>REQ47 batch B body</p>',
    contentSections: '',
  }),
})
const productId = created.body?.id
if (productId) check('临时产品创建成功', created.status === 200, `id=${productId}`)
else check('临时产品创建成功', false, JSON.stringify(created.body || {}))

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
})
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

async function pickGallery(index) {
  await page.locator('.gallery-admin button:has-text("从图片库选择")').click()
  await page.waitForSelector('.picker .card')
  await page.locator('.picker .grid .card').nth(index).click()
  await page.locator('.picker .btn-confirm').click()
  await page.waitForTimeout(200)
}

try {
  await loginUi()
  if (productId) {
    await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.spec-table tbody tr', { timeout: 15000 })
    check('后台显示详情附图区', (await page.locator('.gallery-admin').count()) === 1)
    check('1:1 图片提示存在', (await page.locator('.hint').first().innerText()).includes('1:1'))

    for (let i = 0; i < 3; i++) await page.locator('button:has-text("添加规格行")').click()
    const limitChecks = page.locator('.spec-table tbody tr input[type=checkbox]')
    check('可添加至 6 行规格', (await limitChecks.count()) === 6)
    for (let i = 0; i < 6; i++) await limitChecks.nth(i).click()
    check('首屏参数最多勾选 5 条', (await limitChecks.evaluateAll((els) => els.filter((e) => e.checked).length)) === 5)
    check('超过 5 条有错误提示', (await page.locator('.save-error').innerText()).includes('最多勾选 5 条'))
    for (let i = 2; i < 6; i++) await limitChecks.nth(i).uncheck()

    await pickGallery(5)
    await pickGallery(6)
    await pickGallery(7)
    check('后台附图达到 3 张', (await page.locator('.gallery-admin-item').count()) === 3)
    check('后台附图达到上限后禁用上传', await page.locator('.gallery-admin input[type=file]').isDisabled())

    const checks = page.locator('.spec-table tbody tr input[type=checkbox]')
    await checks.nth(0).check()
    await checks.nth(1).check()
    check('后台首屏参数勾选 2 条', (await checks.evaluateAll((els) => els.filter((e) => e.checked).length)) === 2)

    await page.locator('button:has-text("保存并发布")').click()
    await page.waitForURL('**/admin/products', { timeout: 20000 })
    await page.waitForTimeout(600)

    const after = await api('/products/admin/list')
    const saved = (after.body || []).find((p) => p.id === productId)
    const specs = JSON.parse(saved?.specs || '[]')
    const gallery = JSON.parse(saved?.galleryImages || '[]')
    check('保存后首屏标记持久化', specs.filter((s) => s.featured).length === 2, JSON.stringify(specs.map((s) => s.featured)))
    check('保存后 3 张附图持久化', Array.isArray(gallery) && gallery.length === 3, JSON.stringify(gallery))
    check('保存后状态为已发布', saved?.status === 'PUBLISHED', saved?.status || '')

    const detailPath = `/products/${saved?.categorySlug || 'steel-grating'}/${saved?.slug || ''}`
    await page.goto(BASE + detailPath, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(700)
    check('详情页 H1', (await page.locator('h1').innerText()) === productName)
    check('首屏参数 2 条', (await page.locator('.hero-specs li').count()) === 2)
    check('首屏参数含参数名和值', (await page.locator('.hero-specs').innerText()).includes('Rated Current') && (await page.locator('.hero-specs').innerText()).includes('40A'))
    check('首屏分割线存在', (await page.locator('.hero-divider').count()) === 1)
    check('首屏描述存在', (await page.locator('.short-desc').innerText()).includes('detail description'))
    check('Contact Us 橙色', await page.locator('.contact-btn').evaluate((e) => getComputedStyle(e).backgroundColor) === 'rgb(255, 144, 85)')
    check('Contact Us 文字和箭头', (await page.locator('.contact-btn').innerText()).includes('Contact Us') && (await page.locator('.contact-btn svg').count()) === 1)
    check('详情缩略图 4 张', (await page.locator('.gallery-thumbs button').count()) === 4)
    check('主图 1:1', await page.locator('.main-img').evaluate((e) => {
      const r = e.getBoundingClientRect()
      return Math.abs(r.width / r.height - 1) < 0.03
    }))
    check('图库为竞品外框样式', await page.locator('.gallery').evaluate((e) => {
      const s = getComputedStyle(e)
      return s.borderTopWidth === '1px' && s.paddingTop === '0px' && s.paddingBottom === '20px'
    }))
    check('相关产品 4 个', (await page.locator('.related .yq-product-card').count()) === 4)

    const firstSrc = await page.locator('.main-img img').getAttribute('src')
    await page.locator('.gallery-thumbs button').nth(1).click()
    await page.waitForTimeout(200)
    const secondSrc = await page.locator('.main-img img').getAttribute('src')
    check('缩略图可切换主图', !!firstSrc && !!secondSrc && firstSrc !== secondSrc)
    check('当前缩略图蓝色边框', await page.locator('.gallery-thumbs button').nth(1).evaluate((e) => getComputedStyle(e).borderColor) === 'rgb(0, 162, 233)')

    const contactHref = await page.locator('.contact-btn').getAttribute('href')
    check('Contact Us 跳 Contact 页', String(contactHref).startsWith('/contact?product=') && String(contactHref).includes('#contact-form'), contactHref || '')
    const head = await page.evaluate(() => ({
      description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
      ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '',
    }))
    check('产品 meta description', head.description.includes('detail description'), head.description)
    check('产品 canonical', head.canonical.endsWith(detailPath), head.canonical)
    check('产品 og:image', head.ogImage.includes('/uploads/'), head.ogImage)
    await page.locator('.contact-btn').click()
    await page.waitForURL('**/contact?**')
    check('Contact 页 URL 带产品名', decodeURIComponent(page.url()).includes(productName), page.url())
    check('Contact 页无可见产品输入框', (await page.locator('input[placeholder*="product" i]').count()) === 0)
    check('Contact 表单锚点存在', (await page.locator('#contact-form').count()) === 1)
    const formTop = await page.locator('#contact-form').evaluate((e) => Math.round(e.getBoundingClientRect().top))
    check('Contact 锚点已滚动到表单', formTop >= 0 && formTop < 600, String(formTop))

    let submitted = null
    await page.route('**/api/inquiries/public/submit', async (route) => {
      submitted = route.request().postDataJSON()
      await route.abort()
    })
    await page.fill('input[placeholder="Your name"]', 'REQ47 B Tester')
    await page.fill('input[placeholder="your@email.com"]', 'req47b@example.com')
    await page.fill('textarea[placeholder="Describe your requirements, specifications, quantity..."]', 'REQ47 batch B inquiry')
    await page.locator('button:has-text("Submit Inquiry")').click()
    await page.waitForTimeout(600)
    check('Contact 隐藏提交 interestedProduct', submitted?.interestedProduct === productName, JSON.stringify(submitted || {}))
    check('Contact 不预填 message', submitted?.message === 'REQ47 batch B inquiry', submitted?.message || '')
    await page.unroute('**/api/inquiries/public/submit')

    for (const vp of [{ w: 1920, h: 1080, n: '1920' }, { w: 1440, h: 900, n: '1440' }, { w: 390, h: 844, n: '390' }]) {
      await page.setViewportSize({ width: vp.w, height: vp.h })
      await page.goto(BASE + detailPath, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(600)
      await page.screenshot({ path: `L:/AI Project/international trade website/docs/ours-ref/req47-b-detail-${vp.n}.png`, fullPage: false })
      const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
      check(`详情 ${vp.n} 无横滚`, noScroll)
    }
    check('详情无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
  }
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  if (productId) await api('/products/' + productId, { method: 'DELETE' })
  await browser.close()
}

console.log(`\nREQ47 Batch B: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
