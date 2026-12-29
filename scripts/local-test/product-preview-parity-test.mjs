import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.YQ_UI_BASE || 'http://localhost:5190'
const API = process.env.YQ_API_BASE || 'http://localhost:8086/api'
const stamp = Date.now().toString().slice(-6)
const productName = `PREVIEW-PARITY ${stamp}`
const draftName = `${productName} DRAFT`

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log('PASS ' + name + (extra ? ' ' + extra : '')) }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (extra ? ' ' + extra : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const HJ = { Authorization: 'Bearer ' + login.token, 'Content-Type': 'application/json' }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...HJ, ...(o.headers || {}) } })
  const t = await r.text()
  let body = null
  try { body = t ? JSON.parse(t) : null } catch {}
  return { status: r.status, body }
}

const adminProducts = (await api('/products/admin/list')).body || []
const source = adminProducts.find((p) => p.status === 'PUBLISHED' && p.imageUrl)
if (!source) { console.log('FAIL 缺少带主图的已发布源产品'); process.exit(1) }
const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const cat = cats.find((c) => c.id === source.categoryId)
if (!cat) { console.log('FAIL 缺少源产品分类'); process.exit(1) }

const richHtml = `<h2>Rich Content Heading</h2><p>Paragraph with <strong>bold text</strong> and <em>italic text</em>.</p><table><thead><tr><th>Col A</th><th>Col B</th></tr></thead><tbody><tr><td>One</td><td>Two</td></tr></tbody></table><p><img src="${source.imageUrl}" alt="Inline rich image" /></p>`
const specs = [
  { group: 'Material', name: 'Material', value: 'Q235B', unit: '', featured: true },
  { group: 'Performance', name: 'Rated Current', value: '40A', unit: '', featured: true },
  { group: 'Environment', name: 'Temperature', value: '-40 ~ 85', unit: '°C', featured: false },
]
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: productName,
    slug: 'preview-parity-' + stamp,
    status: 'PUBLISHED',
    categoryId: source.categoryId,
    sort: 999,
    description: 'Public paragraph one.\n\nPublic paragraph two.',
    imageUrl: source.imageUrl,
    galleryImages: '',
    keyFeatures: JSON.stringify(['Feature one', 'Feature two', 'Feature three']),
    specs: JSON.stringify(specs),
    contentHtml: richHtml,
    contentSections: '',
  }),
})
const productId = created.body?.id
const slug = created.body?.slug || ('preview-parity-' + stamp)
const publicPath = `/products/${created.body?.categorySlug || cat.slug}/${slug}`
console.log('created:', JSON.stringify({ productId, slug, publicPath }))

function collectSource() {
  const root = document
  const styleOf = (sel, props) => {
    const el = root.querySelector(sel)
    if (!el) return null
    const s = getComputedStyle(el)
    const out = {}
    props.forEach((p) => { out[p] = s[p] })
    return out
  }
  const rect = (sel) => {
    const el = root.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { w: r.width, h: r.height, l: r.left, t: r.top }
  }
  const container = root.querySelector('.yq-container')
  const cStyle = container ? getComputedStyle(container) : null
  const contentW = container && cStyle ? container.getBoundingClientRect().width - parseFloat(cStyle.paddingLeft) - parseFloat(cStyle.paddingRight) : 0
  const cols = (sel) => {
    const el = root.querySelector(sel)
    return el ? getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length : 0
  }
  const badFonts = []
  root.querySelectorAll('body *').forEach((el) => {
    if (['SCRIPT', 'STYLE', 'TITLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) return
    if (el.children.length > 0 || !el.textContent.trim()) return
    const ff = getComputedStyle(el).fontFamily
    if (!ff.includes('MontserratDetail')) badFonts.push({ tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '', ff })
  })
  return {
    contentW,
    cols: {
      detailTop: cols('.detail-top'),
      specs: cols('.hero-specs'),
      features: cols('.feature-list'),
    },
    styles: {
      detailTop: styleOf('.detail-top', ['display', 'gap', 'alignItems']),
      h1: styleOf('.info h1', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color', 'marginBottom']),
      heroSpecLi: styleOf('.hero-specs li', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color']),
      heroSpecName: styleOf('.hero-spec-name', ['fontFamily', 'fontWeight', 'fontSize', 'color']),
      heroSpecValue: styleOf('.hero-spec-value', ['fontFamily', 'fontWeight', 'fontSize', 'color']),
      featureLi: styleOf('.feature-list li', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color']),
      shortDesc: styleOf('.short-desc', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color', 'paddingTop', 'borderTopStyle']),
      productContent: styleOf('.product-content', ['marginTop', 'paddingTop', 'borderTopStyle']),
      prose: styleOf('.yq-prose', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color']),
      proseH2: styleOf('.yq-prose h2', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color']),
      proseStrong: styleOf('.yq-prose strong', ['fontWeight']),
      proseTable: styleOf('.yq-prose table', ['borderCollapse', 'fontSize']),
      proseTh: styleOf('.yq-prose th', ['paddingTop', 'paddingLeft', 'fontSize', 'fontWeight', 'textAlign']),
    },
    dom: {
      specCount: root.querySelectorAll('.spec-section').length,
      overviewTitleCount: root.querySelectorAll('.product-content > h2').length,
      productContentCount: root.querySelectorAll('.product-content').length,
      proseStrongCount: root.querySelectorAll('.yq-prose strong').length,
      proseTableCount: root.querySelectorAll('.yq-prose table').length,
      proseImgCount: root.querySelectorAll('.yq-prose img').length,
      descriptionHeadingCount: Array.from(root.querySelectorAll('h1,h2,h3')).filter((el) => el.textContent?.trim() === 'Description').length,
      productOverviewTextCount: Array.from(root.querySelectorAll('h1,h2,h3')).filter((el) => el.textContent?.trim() === 'Product Overview').length,
    },
    badFonts: badFonts.slice(0, 5),
    badFontCount: badFonts.length,
    rect: rect('.detail-top'),
  }
}

const tmp = 'C:/Users/Administrator/AppData/Local/Temp/deveco'
mkdirSync(tmp, { recursive: true })
let browser
try {
  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const jsErrors = []
  page.on('pageerror', (e) => jsErrors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

  // Public page snapshot at 1440
  await page.goto(BASE + publicPath, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.info h1', { timeout: 20000 })
  await page.waitForSelector('.yq-prose', { timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  const public1440 = await page.evaluate(collectSource)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-parity-public-1440.png', fullPage: false })
  await page.locator('.product-content').screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-parity-public-content-1440.png' })

  check('前台规格表已隐藏且正文保留', public1440.dom.specCount === 0 && public1440.dom.overviewTitleCount === 0 && public1440.dom.productContentCount === 1 && public1440.dom.proseStrongCount >= 1 && public1440.dom.proseTableCount >= 1)
  check('前台首屏只显示勾选参数 2 条', await page.locator('.hero-specs li').count() === 2)
  check('前台上半部字体 MontserratDetail', public1440.badFontCount === 0, JSON.stringify(public1440.badFonts))

  // 390 public snapshot
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const public390 = await page.evaluate(collectSource)
  check('前台 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))

  // Login admin + open edit page
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.spec-table', { timeout: 20000 })
  await page.waitForTimeout(500)

  // Unsaved draft changes: name, description, featured checkbox swap
  await page.locator('input[placeholder*="Hot-dip Galvanized Steel Grating"]').fill(draftName)
  await page.locator('textarea[placeholder*="每段一句"]').fill('Draft paragraph one.\n\nDraft paragraph two.')
  const checks = page.locator('.spec-table tbody tr input[type=checkbox]')
  await checks.nth(1).uncheck()
  await checks.nth(2).check()
  await page.waitForTimeout(200)

  await page.locator('.a-sticky-actions button:has-text("预览")').click()
  await page.waitForSelector('.preview-frame', { timeout: 15000 })
  const frame = page.frameLocator('.preview-frame')
  await frame.locator('.product-detail-page').waitFor({ timeout: 20000 })
  await frame.locator('.info h1').waitFor({ timeout: 15000 })
  await frame.locator('body').evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)

  check('预览全屏覆盖层与 iframe 打开', (await page.locator('.preview-overlay').count()) === 1 && (await page.locator('.preview-frame').count()) === 1)
  check('预览顶部标注仅管理员可见', (await page.locator('.preview-bar').innerText()).includes('不进入公开页面'))
  check('预览草稿标题即时生效（未保存）', (await frame.locator('.info h1').innerText()) === draftName)
  const previewSpecs = await frame.locator('.hero-specs li').allInnerTexts()
  check('预览首屏参数按草稿勾选显示', previewSpecs.length === 2 && previewSpecs.join(' ').includes('Material') && previewSpecs.join(' ').includes('Temperature') && !previewSpecs.join(' ').includes('Rated Current'), JSON.stringify(previewSpecs))
  const previewDescLines = await frame.locator('.short-desc .desc-line').count()
  check('预览短描述草稿按段显示', previewDescLines === 2 && (await frame.locator('.short-desc').innerText()).includes('Draft paragraph one.') && (await frame.locator('.short-desc').innerText()).includes('Draft paragraph two.'), String(previewDescLines))
  check('预览显示核心卖点 3 条', (await frame.locator('.feature-list li').count()) === 3)
  check('预览正文保留富文本且无标题/无 Description', await frame.locator('body').evaluate(() => {
    const p = document.querySelector('.product-content')
    return !!p && document.querySelectorAll('.spec-section').length === 0 && document.querySelectorAll('.product-content > h2').length === 0 && document.querySelectorAll('.yq-prose strong').length >= 1 && document.querySelectorAll('.yq-prose table').length >= 1 && document.querySelectorAll('.yq-prose img').length >= 1 && !Array.from(document.querySelectorAll('h1,h2,h3')).some((el) => el.textContent?.trim() === 'Description') && !Array.from(document.querySelectorAll('h1,h2,h3')).some((el) => el.textContent?.trim() === 'Product Overview')
  }))
  const previewHead = await frame.locator('html').evaluate(() => {
    const robots = document.querySelector('meta[name="robots"]')?.getAttribute('content') || ''
    const canonEls = Array.from(document.querySelectorAll('link[rel="canonical"]'))
    const canonical = canonEls.length
    const canonicalHrefs = canonEls.map((el) => el.getAttribute('href') || '')
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent || '').filter((t) => t.includes('"@type":"Product"')).length
    return { robots, canonical, canonicalHrefs, ld, title: document.title }
  })
  check('预览页含 noindex 且无 canonical/产品 schema', previewHead.robots.includes('noindex') && previewHead.canonical === 0 && previewHead.ld === 0, JSON.stringify(previewHead))

  const preview1440 = await frame.locator('body').evaluate(collectSource)
  const styleKeys = Object.keys(public1440.styles)
  const styleDiffs = styleKeys.filter((k) => JSON.stringify(public1440.styles[k]) !== JSON.stringify(preview1440.styles[k]))
  check('预览与前台 1440 关键计算样式完全一致', styleDiffs.length === 0, JSON.stringify(styleDiffs.map((k) => ({ k, pub: public1440.styles[k], pre: preview1440.styles[k] }))))
  check('预览与前台 1440 布局列数与容器宽度一致', JSON.stringify(public1440.cols) === JSON.stringify(preview1440.cols) && Math.abs(public1440.contentW - preview1440.contentW) <= 2 && Math.abs(public1440.rect.w - preview1440.rect.w) <= 2, JSON.stringify({ pub: { cols: public1440.cols, w: public1440.contentW, rect: public1440.rect.w }, pre: { cols: preview1440.cols, w: preview1440.contentW, rect: preview1440.rect.w } }))
  check('预览与前台均无 Arial/Times 字体', preview1440.badFontCount === 0, JSON.stringify(preview1440.badFonts))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-preview-1440.png', fullPage: false })
  await frame.locator('.product-content').screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-preview-content-1440.png' })

  // 390 parity
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  const preview390 = await frame.locator('body').evaluate(collectSource)
  const styleDiffs390 = styleKeys.filter((k) => JSON.stringify(public390.styles[k]) !== JSON.stringify(preview390.styles[k]))
  check('预览与前台 390 关键计算样式完全一致', styleDiffs390.length === 0, JSON.stringify(styleDiffs390.map((k) => ({ k, pub: public390.styles[k], pre: preview390.styles[k] }))))
  check('预览与前台 390 布局列数/容器宽度一致且无横滚', JSON.stringify(public390.cols) === JSON.stringify(preview390.cols) && Math.abs(public390.contentW - preview390.contentW) <= 2 && await frame.locator('html').evaluate((el) => el.scrollWidth <= window.innerWidth + 1), JSON.stringify({ pub: public390.cols, pre: preview390.cols, w1: public390.contentW, w2: preview390.contentW }))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-preview-390.png', fullPage: false })

  // Close preview + token cleanup + no data changed
  await page.locator('.preview-bar button:has-text("返回编辑")').click()
  check('返回编辑关闭预览', (await page.locator('.preview-overlay').count()) === 0)
  const leftoverKeys = await page.evaluate(() => {
    const keys = []
    for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (k && k.startsWith('yq_product_preview_v1:')) keys.push(k) }
    return keys
  })
  check('关闭预览后草稿 token 已清理', leftoverKeys.length === 0, JSON.stringify(leftoverKeys))
  const afterDraft = (await api('/products/admin/list')).body.find((p) => p.id === productId)
  check('未保存草稿不写入产品数据', afterDraft?.name === productName && afterDraft?.description === 'Public paragraph one.\n\nPublic paragraph two.' && JSON.stringify(JSON.parse(afterDraft?.specs || '[]').map((s) => s.featured)) === JSON.stringify([true, true, false]))

  // Security: invalid token while logged in
  await page.goto(BASE + '/product-preview?token=invalid-token', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  check('无效 token 显示预览失效提示', (await page.locator('.preview-invalid').count()) === 1 && (await page.locator('.preview-invalid').innerText()).includes('预览草稿已失效'))

  // Security: unauthenticated direct access -> login
  const anon = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const anonPage = await anon.newPage()
  await anonPage.goto(BASE + '/product-preview?token=anything', { waitUntil: 'domcontentloaded' })
  await anonPage.waitForTimeout(600)
  check('未登录访问预览路由被拦截到登录页', anonPage.url().includes('/admin/login'), anonPage.url())
  await anon.close()

  check('无前端 JS 报错', jsErrors.length === 0, JSON.stringify(jsErrors.slice(0, 3)))
} finally {
  if (browser) await browser.close()
  if (productId) await api('/products/' + productId, { method: 'DELETE' }).catch(() => {})
}

console.log(`\n==== 预览一致性测试: ${pass}/${pass + fail} 通过 ====`)
if (fail) { console.log('失败：' + failures.join('；')); process.exit(1) }
