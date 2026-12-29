import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const SITE = process.env.YQ_SITE || 'https://www.yqwiremesh.com'
const API = SITE + '/api'
const draftSuffix = ' DRAFT-PREVIEW-CHECK'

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

const products = (await api('/products/admin/list')).body || []
const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const candidates = products.filter((p) => p.status === 'PUBLISHED' && p.slug && p.imageUrl && String(p.contentHtml || '').trim())
const richCandidates = candidates.filter((p) => /<(strong|table|h2|ul|img)/i.test(String(p.contentHtml || '')))
const source = richCandidates[0] || candidates[0]
if (!source) { console.log('FAIL 缺少已发布且有正文的产品'); process.exit(1) }
const cat = cats.find((c) => c.id === source.categoryId)
const publicPath = `/products/${source.categorySlug || cat?.slug || ''}/${source.slug}`
const originalSpecs = String(source.specs || '')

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
    cols: { detailTop: cols('.detail-top'), features: cols('.feature-list') },
    styles: {
      detailTop: styleOf('.detail-top', ['display', 'gap', 'alignItems']),
      h1: styleOf('.info h1', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color', 'marginBottom']),
      heroSpecLi: styleOf('.hero-specs li', ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'color']),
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
      proseH2Count: root.querySelectorAll('.yq-prose h2').length,
      proseStrongCount: root.querySelectorAll('.yq-prose strong').length,
      proseTableCount: root.querySelectorAll('.yq-prose table').length,
      descriptionHeadingCount: Array.from(root.querySelectorAll('h1,h2,h3')).filter((el) => el.textContent?.trim() === 'Description').length,
      productOverviewTextCount: Array.from(root.querySelectorAll('h1,h2,h3')).filter((el) => el.textContent?.trim() === 'Product Overview').length,
    },
    badFonts: badFonts.slice(0, 5),
    badFontCount: badFonts.length,
  }
}

function compareStyleKeys(pub, pre) {
  const diffs = []
  const compared = []
  Object.keys(pub.styles).forEach((k) => {
    if (pub.styles[k] !== null && pre.styles[k] !== null) {
      compared.push(k)
      if (JSON.stringify(pub.styles[k]) !== JSON.stringify(pre.styles[k])) diffs.push({ k, pub: pub.styles[k], pre: pre.styles[k] })
    }
  })
  return { diffs, compared }
}

let browser
try {
  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const jsErrors = []
  page.on('pageerror', (e) => jsErrors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

  await page.goto(SITE + publicPath, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.info h1', { timeout: 30000 })
  await page.waitForSelector('.product-content', { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  const public1440 = await page.evaluate(collectSource)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-online-public-1440.png', fullPage: false })
  check('线上前台规格表已隐藏且正文保留无标题', public1440.dom.specCount === 0 && public1440.dom.overviewTitleCount === 0 && public1440.dom.productContentCount === 1 && public1440.dom.productOverviewTextCount === 0)
  check('线上前台无 Description 区块与 Arial 字体', public1440.dom.descriptionHeadingCount === 0 && public1440.badFontCount === 0, JSON.stringify(public1440.badFonts))

  await page.goto(SITE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.goto(SITE + '/admin/products/' + source.id, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.spec-table', { timeout: 30000 })
  await page.waitForTimeout(700)

  const draftName = String(source.name).slice(0, 120) + draftSuffix
  await page.locator('input[placeholder*="Hot-dip Galvanized Steel Grating"]').fill(draftName)
  await page.locator('textarea[placeholder*="每段一句"]').fill('Online draft paragraph one.\n\nOnline draft paragraph two.')
  const checks = page.locator('.spec-table tbody tr input[type=checkbox]')
  const specRowCount = await checks.count()
  if (specRowCount > 0) {
    await checks.nth(0).check()
    for (let i = 1; i < specRowCount; i++) await checks.nth(i).uncheck()
  }
  await page.waitForTimeout(200)

  await page.locator('.a-sticky-actions button:has-text("预览")').click()
  await page.waitForSelector('.preview-frame', { timeout: 15000 })
  const frame = page.frameLocator('.preview-frame')
  await frame.locator('.product-detail-page').waitFor({ timeout: 30000 })
  await frame.locator('.info h1').waitFor({ timeout: 20000 })
  await frame.locator('body').evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)

  check('线上预览全屏覆盖层与 iframe 打开', (await page.locator('.preview-overlay').count()) === 1 && (await page.locator('.preview-frame').count()) === 1)
  check('线上预览标注仅管理员可见', (await page.locator('.preview-bar').innerText()).includes('不进入公开页面'))
  check('线上预览草稿标题即时生效（未保存）', (await frame.locator('.info h1').innerText()) === draftName)
  if (specRowCount > 0) {
    const heroSpecs = await frame.locator('.hero-specs li').allInnerTexts()
    check('线上预览首屏仅显示勾选的首条参数', heroSpecs.length === 1, JSON.stringify(heroSpecs))
  }
  check('线上预览短描述草稿按段显示', (await frame.locator('.short-desc .desc-line').count()) === 2 && (await frame.locator('.short-desc').innerText()).includes('Online draft paragraph one.') && (await frame.locator('.short-desc').innerText()).includes('Online draft paragraph two.'))
  check('线上预览正文保留且无标题/无规格表/无 Description', await frame.locator('body').evaluate(() => {
    const p = document.querySelector('.product-content')
    const prose = document.querySelector('.yq-prose')
    const hasBody = !!p && !!prose
    return hasBody && document.querySelectorAll('.spec-section').length === 0 && document.querySelectorAll('.product-content > h2').length === 0 && !Array.from(document.querySelectorAll('h1,h2,h3')).some((el) => el.textContent?.trim() === 'Description') && !Array.from(document.querySelectorAll('h1,h2,h3')).some((el) => el.textContent?.trim() === 'Product Overview')
  }))
  const previewHead = await frame.locator('html').evaluate(() => {
    const robots = document.querySelector('meta[name="robots"]')?.getAttribute('content') || ''
    const canonical = document.querySelectorAll('link[rel="canonical"]').length
    const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent || '').filter((t) => t.includes('"@type":"Product"')).length
    return { robots, canonical, ld }
  })
  check('线上预览页 noindex 且无 canonical/产品 schema', previewHead.robots.includes('noindex') && previewHead.canonical === 0 && previewHead.ld === 0, JSON.stringify(previewHead))

  const preview1440 = await frame.locator('body').evaluate(collectSource)
  const cmp1440 = compareStyleKeys(public1440, preview1440)
  check('线上预览与前台 1440 关键计算样式完全一致', cmp1440.compared.length >= 4 && cmp1440.diffs.length === 0, JSON.stringify({ compared: cmp1440.compared, diffs: cmp1440.diffs }))
  check('线上预览与前台 1440 布局列数与容器宽度一致', JSON.stringify(public1440.cols) === JSON.stringify(preview1440.cols) && Math.abs(public1440.contentW - preview1440.contentW) <= 2, JSON.stringify({ pub: public1440.cols, pre: preview1440.cols, w1: public1440.contentW, w2: preview1440.contentW }))
  check('线上预览字体统一 MontserratDetail', preview1440.badFontCount === 0, JSON.stringify(preview1440.badFonts))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-online-preview-1440.png', fullPage: false })
  await frame.locator('.product-content').screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix4-online-preview-content-1440.png' })

  await page.locator('.preview-bar button:has-text("返回编辑")').click()
  check('线上返回编辑关闭预览', (await page.locator('.preview-overlay').count()) === 0)
  const leftoverKeys = await page.evaluate(() => {
    const keys = []
    for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (k && k.startsWith('yq_product_preview_v1:')) keys.push(k) }
    return keys
  })
  check('线上关闭预览后草稿 token 已清理', leftoverKeys.length === 0, JSON.stringify(leftoverKeys))
  const after = (await api('/products/admin/list')).body.find((p) => p.id === source.id)
  check('线上未保存草稿不写入产品数据', after?.name === source.name && String(after?.specs || '') === originalSpecs && after?.description === source.description)

  await page.goto(SITE + '/product-preview?token=invalid-token', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  check('线上无效 token 显示预览失效提示', (await page.locator('.preview-invalid').count()) === 1)

  const anon = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const anonPage = await anon.newPage()
  await anonPage.goto(SITE + '/product-preview?token=anything', { waitUntil: 'domcontentloaded' })
  await anonPage.waitForFunction(() => location.pathname.startsWith('/admin/login'), null, { timeout: 15000 }).catch(() => {})
  check('线上未登录访问预览路由被拦截到登录页', anonPage.url().includes('/admin/login'), anonPage.url())
  await anon.close()

  check('线上预览无前端 JS 报错', jsErrors.length === 0, JSON.stringify(jsErrors.slice(0, 3)))
} finally {
  if (browser) await browser.close()
}

console.log(`\n==== 线上预览一致性: ${pass}/${pass + fail} 通过 ====`)
if (fail) { console.log('失败：' + failures.join(' / ')); process.exit(1) }
