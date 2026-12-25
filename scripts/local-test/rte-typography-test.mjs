import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5175'
const API = 'http://localhost:8082/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
async function api(path, options = {}) {
  const response = await fetch(API + path, { ...options, headers: { ...auth, ...(options.headers || {}) } })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const stamp = String(Date.now()).slice(-6)
const slug = 'rte-typo-' + stamp
const sample = [
  '<h1>Heading One</h1>',
  '<h2>Heading Two</h2>',
  '<h3>Heading Three</h3>',
  '<h4>Heading Four</h4>',
  '<p>Body paragraph text for typography check.</p>',
  '<ul><li>List item text</li></ul>',
  '<table><tbody><tr><th>Header cell</th><td>Data cell</td></tr></tbody></table>'
].join('')
const created = await api('/admin/pages', {
  method: 'POST',
  body: JSON.stringify({
    title: 'RTE 字号测试 ' + stamp,
    slug,
    icon: 'page',
    summary: '',
    contentHtml: sample,
    seoTitle: '',
    seoDescription: '',
    sort: 999,
    showInAboutNav: false,
    status: 'PUBLISHED'
  })
})
const pageId = created.body?.id
check('创建临时页面', !!pageId, JSON.stringify(created.body || {}).slice(0, 120))

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const style = (locator, prop) => locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

try {
  if (pageId) {
    await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await page.fill('input[autocomplete="username"]', 'admin')
    await page.fill('input[autocomplete="current-password"]', 'admin123')
    await page.click('.a-login-form .a-btn-primary')
    await page.waitForURL('**/admin/dashboard')

    await page.goto(BASE + '/admin/pages/' + pageId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-prosemirror', { timeout: 20000 })
    await page.waitForTimeout(400)

    const editor = page.locator('.rte-prosemirror')
    check('编辑器正文 16px', (await style(editor, 'font-size')) === '16px', await style(editor, 'font-size'))
    check('编辑器 H1 32px/700',
      (await style(editor.locator('h1').first(), 'font-size')) === '32px' &&
      (await style(editor.locator('h1').first(), 'font-weight')) === '700')
    check('编辑器 H2 24px', (await style(editor.locator('h2').first(), 'font-size')) === '24px')
    check('编辑器 H3 18px', (await style(editor.locator('h3').first(), 'font-size')) === '18px')
    check('编辑器 H4 16px/700',
      (await style(editor.locator('h4').first(), 'font-size')) === '16px' &&
      (await style(editor.locator('h4').first(), 'font-weight')) === '700')

    const sizeSelect = page.locator('select[aria-label="字号"]')
    check('字号下拉存在', (await sizeSelect.count()) === 1)
    const options = await sizeSelect.locator('option').allTextContents()
    check('字号下拉 30 项（默认+12–40）', options.length === 30, String(options.length))
    check('字号下拉范围 12–40', options[1].trim() === '12' && options[29].trim() === '40', options[1] + '~' + options[29])
    check('字号下拉默认值', (await sizeSelect.inputValue()) === '')

    await editor.click()
    await page.keyboard.press('Control+End')
    await page.keyboard.press('Enter')
    await page.keyboard.type('SIZE TEST')
    check('输入测试文本', (await editor.innerText()).includes('SIZE TEST'))
    const sizeParagraph = editor.locator('p', { hasText: 'SIZE TEST' }).last()
    await sizeParagraph.click({ clickCount: 3 })
    await page.waitForTimeout(150)
    await sizeSelect.selectOption('24px')
    await page.waitForTimeout(400)
    const applied24 = await editor.locator('span', { hasText: 'SIZE TEST' }).first().evaluate((el) => getComputedStyle(el).fontSize).catch(() => '')
    check('应用 24px 写入 span', (await editor.innerHTML()).includes('font-size: 24px') || applied24 === '24px', applied24)

    await sizeParagraph.click({ clickCount: 3 })
    await page.locator('.rte-toolbar button[title="清除格式"]').click()
    await page.waitForTimeout(150)
    check('清除格式移除字号', !(await editor.innerHTML()).includes('font-size: 24px'))

    await sizeParagraph.click({ clickCount: 3 })
    await page.waitForTimeout(150)
    await sizeSelect.selectOption('20px')
    await page.waitForTimeout(300)
    await page.locator('.rte-toolbar button[title="HTML 源码"]').click()
    const sourceText = await page.locator('.rte-source textarea').inputValue()
    check('源码模式保留字号', sourceText.includes('font-size: 20px'), sourceText.slice(-120))
    await page.locator('.rte-source textarea').fill(sourceText.replace('</p>', '') + '<p><span style="font-size: 999px">BIG TEXT</span></p>')
    await page.locator('.rte-source-actions button', { hasText: '应用源码' }).click()
    await page.waitForTimeout(200)
    await page.locator('.footer-actions button', { hasText: '保存并更新' }).click()
    await page.waitForTimeout(2500)

    const views = [
      { name: '1920', width: 1920, height: 1080 },
      { name: '1440', width: 1440, height: 900 },
      { name: '390', width: 390, height: 844 }
    ]
    for (const view of views) {
      await page.setViewportSize({ width: view.width, height: view.height })
      await page.goto(BASE + '/about/' + slug, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('.yq-prose', { timeout: 15000 })
      await page.waitForTimeout(300)
      const prose = page.locator('.yq-prose').first()
      const body = await style(prose, 'font-size')
      const bodyWeight = await style(prose, 'font-weight')
      const h1 = await style(prose.locator('h1').first(), 'font-size')
      const h2 = await style(prose.locator('h2').first(), 'font-size')
      const h3 = await style(prose.locator('h3').first(), 'font-size')
      const h4 = await style(prose.locator('h4').first(), 'font-size')
      const h4w = await style(prose.locator('h4').first(), 'font-weight')
      const cell = await style(prose.locator('td').first(), 'font-size')
      const size20 = await prose.locator('span', { hasText: 'SIZE TEST' }).first().evaluate((el) => getComputedStyle(el).fontSize)
      const big = await prose.locator('span', { hasText: 'BIG TEXT' }).first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
      check(`${view.name} 正文 16/400`, body === '16px' && bodyWeight === '400', body + '/' + bodyWeight)
      check(`${view.name} H1–H4 32/24/18/16`, h1 === '32px' && h2 === '24px' && h3 === '18px' && h4 === '16px', [h1, h2, h3, h4].join('/'))
      check(`${view.name} H4 字重 700`, h4w === '700', h4w)
      check(`${view.name} 表格 16px`, cell === '16px', cell)
      check(`${view.name} 自定义字号 20px`, size20 === '20px', size20)
      check(`${view.name} 非法字号被钳制 ≤72`, big <= 72 && big > 0, String(big))
    }
    await page.setViewportSize({ width: 1440, height: 900 })

    const existingProducts = (await api('/products/admin/list')).body || []
    const sourceImage = existingProducts.find((item) => item.imageUrl)?.imageUrl || ''
    const categoryList = (await api('/categories/admin/list/PRODUCT')).body || []
    const category = categoryList.find((item) => item.parentId === null || item.parentId === 0) || categoryList[0]
    const tempProduct = await api('/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'RTE 字号测试产品 ' + stamp,
        status: 'PUBLISHED',
        categoryId: category?.id,
        sort: 999,
        description: 'typography test',
        imageUrl: sourceImage,
        galleryImages: '',
        keyFeatures: '',
        specs: '[]',
        contentHtml: '<h2>Detail Heading</h2><p>Detail body text.</p>',
        contentSections: ''
      })
    })
    const tempProductId = tempProduct.body?.id
    check('创建临时产品', !!tempProductId, JSON.stringify(tempProduct.body || {}).slice(0, 100))
    if (tempProductId) {
      await page.goto(BASE + '/products/' + category.slug + '/' + tempProduct.body.slug, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('.product-content .yq-prose', { timeout: 15000 })
      await page.waitForTimeout(300)
      const detailBody = await page.locator('.product-content .yq-prose').first().evaluate((el) => getComputedStyle(el).fontSize)
      const detailH2 = await page.locator('.product-content .yq-prose h2').first().evaluate((el) => getComputedStyle(el).fontSize)
      const sectionTitle = await page.locator('.product-content > h2').first().evaluate((el) => getComputedStyle(el).fontSize)
      check('产品详情正文 16px', detailBody === '16px', detailBody)
      check('产品详情正文 H2 24px', detailH2 === '24px', detailH2)
      check('产品详情区块标题保持 20px', sectionTitle === '20px', sectionTitle)
      const removedProduct = await api('/products/' + tempProductId, { method: 'DELETE' })
      check('临时产品已清理', removedProduct.status === 200 || removedProduct.status === 204, String(removedProduct.status))
    }
    const distFiles = [
      'frontend/dist/about/index.html',
      'frontend/dist/products/index.html',
      'frontend/dist/index.html'
    ]
    let h1Fail = ''
    for (const file of distFiles) {
      try {
        const html = readFileSync(file, 'utf8')
        const count = (html.match(/<h1[\s>]/gi) || []).length
        if (count !== 1) h1Fail += `${file}=${count};`
      } catch (error) {
        h1Fail += `${file}=missing;`
      }
    }
    check('预渲染每路由 1 个 H1', h1Fail === '', h1Fail)
    check('无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
  }
} finally {
  await browser.close()
  if (pageId) {
    const removed = await api('/admin/pages/' + pageId, { method: 'DELETE' })
    check('临时页面已清理', removed.status === 200 || removed.status === 204, String(removed.status))
  }
  console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}








