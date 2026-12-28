import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.YQ_UI_BASE || 'http://localhost:5173'
const API = process.env.YQ_API_BASE || 'http://localhost:8082/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, evidence = '') => {
  if (ok) { pass++; console.log('PASS ' + name + (evidence ? ' ' + evidence : '')) }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (evidence ? ' ' + evidence : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...H, ...(o.headers || {}) } })
  const t = await r.text()
  return { status: r.status, body: t ? JSON.parse(t) : null }
}

const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const cat = cats.find((c) => c.status === 'PUBLISHED') || cats[0]
const existingProducts = (await api('/products/admin/list')).body || []
const sampleImage = existingProducts.find((p) => p.imageUrl)?.imageUrl || ''
const stamp = Date.now()
const slug = 'desc-multiline-' + stamp
const description = '第一段：产品用途与适用场景。\n\n\n第二段：核心优势与材质说明。\r\n第三段：交付与定制说明。'
const plain = '第一段：产品用途与适用场景。 第二段：核心优势与材质说明。 第三段：交付与定制说明。'

const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: '多段描述测试产品 ' + stamp,
    slug,
    status: 'PUBLISHED',
    categoryId: cat?.id,
    sort: 999,
    description,
    imageUrl: sampleImage,
    galleryImages: '',
    keyFeatures: '',
    specs: '[]',
    contentHtml: '',
    contentSections: '',
  }),
})
const productId = created.body?.id
let emptyId = null
check('创建多段描述产品', created.status === 200 && !!productId, `status=${created.status}`)

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const pageErrors = []
page.on('pageerror', (e) => pageErrors.push(e.message))
try {
  await page.goto(BASE + '/products/' + cat.slug + '/' + slug, { waitUntil: 'networkidle' })
  await page.waitForSelector('.short-desc', { timeout: 20000 })

  const lineCount = await page.locator('.short-desc .desc-line').count()
  const gapCount = await page.locator('.short-desc .desc-gap').count()
  const lineTexts = await page.locator('.short-desc .desc-line').allInnerTexts()
  check('前台显示 3 个段落', lineCount === 3, String(lineCount))
  check('连续空行只保留 1 个段间距', gapCount === 1, String(gapCount))
  check('段落顺序与内容正确', lineTexts[0] === '第一段：产品用途与适用场景。'
    && lineTexts[1] === '第二段：核心优势与材质说明。'
    && lineTexts[2] === '第三段：交付与定制说明。', JSON.stringify(lineTexts))

  const styles = await page.locator('.short-desc .desc-line').first().evaluate((el) => {
    const cs = getComputedStyle(el)
    return { display: cs.display, fontSize: cs.fontSize, lineHeight: cs.lineHeight, color: cs.color }
  })
  check('段落为块级 16px/1.7', styles.display === 'block' && styles.fontSize === '16px', JSON.stringify(styles))
  const gapHeight = await page.locator('.short-desc .desc-gap').first().evaluate((el) => el.getBoundingClientRect().height)
  check('段间距为 12px', Math.round(gapHeight) === 12, String(gapHeight))

  const metaDesc = await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') || '')
  check('SEO 描述已压平为单行', metaDesc === plain && !/[\r\n]/.test(metaDesc), JSON.stringify(metaDesc))

  const jsonLd = await page.evaluate(() => {
    const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    for (const script of scripts) {
      try {
        const data = JSON.parse(script.textContent || '{}')
        const list = Array.isArray(data) ? data : [data]
        for (const item of list) {
          if (item && item['@type'] === 'Product') return item.description || ''
        }
      } catch {}
    }
    return ''
  })
  check('JSON-LD 产品描述已压平', jsonLd === plain && !/[\r\n]/.test(jsonLd), JSON.stringify(jsonLd))

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.short-desc', { timeout: 20000 })
  const layout = await page.evaluate(() => {
    const desc = document.querySelector('.short-desc')?.getBoundingClientRect()
    const cta = document.querySelector('.contact-btn')?.getBoundingClientRect()
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      descBottom: desc?.bottom || 0,
      ctaTop: cta?.top || 0,
      gaps: document.querySelectorAll('.short-desc .desc-gap').length,
    }
  })
  check('390 无横向滚动', layout.scrollWidth <= layout.innerWidth + 1, `${layout.scrollWidth}/${layout.innerWidth}`)
  check('390 Contact 仍位于描述下方', layout.ctaTop >= layout.descBottom, `${Math.round(layout.ctaTop)}>=${Math.round(layout.descBottom)}`)
  check('390 段间距保留', layout.gaps === 1, String(layout.gaps))

  // 后台：预览按段渲染 + 超过 3 段给建议提示
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
  const textarea = page.locator('textarea[placeholder*="每段一句"]')
  await textarea.waitFor({ timeout: 20000 })
  check('后台短描述默认 4 行高', (await textarea.getAttribute('rows')) === '4', String(await textarea.getAttribute('rows')))
  check('后台提示说明分段与空行', (await page.locator('.a-field-hint', { hasText: '空行会保留为段间距' }).count()) === 1)

  await textarea.fill('一段。\n二段。\n三段。\n四段。')
  await page.waitForTimeout(300)
  const preflightText = await page.locator('.preflight-list').innerText()
  check('4 段时出现“短描述段数”建议', preflightText.includes('短描述段数') && preflightText.includes('当前 4 段'), preflightText.split('\n').slice(-3).join(' | '))

  await textarea.fill(description)
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: '预览', exact: true }).click()
  await page.waitForSelector('.preview-frame', { timeout: 10000 })
  const previewFrame = page.frameLocator('.preview-frame')
  await previewFrame.locator('.short-desc').waitFor({ timeout: 15000 })
  await previewFrame.locator('body').evaluate(() => document.fonts.ready)
  const previewLines = await previewFrame.locator('.short-desc .desc-line').count()
  const previewGaps = await previewFrame.locator('.short-desc .desc-gap').count()
  check('后台预览显示 3 段', previewLines === 3, String(previewLines))
  check('后台预览保留 1 个段间距', previewGaps === 1, String(previewGaps))
  await page.locator('.preview-bar button:has-text("返回编辑")').click()
  check('后台预览关闭返回编辑', (await page.locator('.preview-overlay').count()) === 0)

  const emptyDesc = await api('/products', {
    method: 'POST',
    body: JSON.stringify({
      name: '空描述测试产品 ' + stamp,
      slug: slug + '-empty',
      status: 'PUBLISHED',
      categoryId: cat?.id,
      sort: 999,
      description: '   \n\n  ',
      imageUrl: sampleImage,
      galleryImages: '', keyFeatures: '', specs: '[]', contentHtml: '', contentSections: '',
    }),
  })
  emptyId = emptyDesc.body?.id
  await page.goto(BASE + '/products/' + cat.slug + '/' + slug + '-empty', { waitUntil: 'networkidle' })
  await page.waitForSelector('h1', { timeout: 20000 })
  const emptyState = await page.evaluate(() => ({
    desc: document.querySelectorAll('.short-desc').length,
    meta: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
    h1: document.querySelectorAll('h1').length,
  }))
  check('空白描述不渲染短描述区块', emptyState.desc === 0, String(emptyState.desc))
  check('空白描述回退默认 SEO 文案', emptyState.meta.startsWith('View ') && !/[\r\n]/.test(emptyState.meta), JSON.stringify(emptyState.meta))
  check('空描述页仍只有 1 个 H1', emptyState.h1 === 1, String(emptyState.h1))

  check('无前端 JS 报错', pageErrors.length === 0, pageErrors.join(' / '))
} finally {
  await browser.close()
  const del = productId ? await api('/products/' + productId, { method: 'DELETE' }) : { status: 0 }
  if (emptyId) await api('/products/' + emptyId, { method: 'DELETE' })
  const remain = (await api('/products/admin/list')).body || []
  check('测试产品已删除且无残留', !remain.some((p) => p.slug === slug || p.slug === slug + '-empty'), String(del.status))
  console.log('\n==== 产品短描述多段: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
