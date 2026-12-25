import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
const API = 'https://www.yqwiremesh.com/api'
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
const products = (await api('/products/admin/list')).body || []
const source = products.find((p) => p.status === 'PUBLISHED' && p.imageUrl)
const stamp = String(Date.now()).slice(-6)
const temp = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: `REQ-EDITOR-${stamp}`, status: 'DRAFT', categoryId: source?.categoryId, sort: 999,
    description: 'editor test', imageUrl: source?.imageUrl || '', galleryImages: '', keyFeatures: '',
    specs: '[]', contentHtml: '', contentSections: '',
  }),
})
const productId = temp.body?.id
check('创建编辑器测试草稿', !!productId, JSON.stringify(temp.body || {}))

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  if (productId) {
    await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-shell', { timeout: 20000 })
    await page.waitForTimeout(500)

    check('Panel 表单内容有左内边距 20px', await page.locator('.a-panel-body').first().evaluate((el) => getComputedStyle(el).paddingLeft) === '20px')
    const editorHeight = (await page.locator('.rte-content').first().boundingBox())?.height || 0
    check('Tiptap 正文编辑区高度 ≥480', editorHeight >= 480, String(editorHeight))
    check('Tiptap 工具栏存在', (await page.locator('.rte-toolbar .rte-btn').count()) >= 15)
    check('Tiptap 初始内容为空提示', (await page.locator('.rte-prosemirror p').first().getAttribute('data-placeholder') || '').includes('请输入产品正文'))

    const editor = page.locator('.rte-prosemirror')
    await editor.click()
    await page.keyboard.type('Editor integration test')
    await page.keyboard.press('Control+A')
    await page.locator('.rte-toolbar button[title="加粗"]').click()
    check('Tiptap 加粗命令', (await editor.innerHTML()).includes('<strong>'))
    await page.keyboard.press('Control+A')
    await page.locator('.rte-toolbar button[title="链接"]').click()
    await page.locator('.rte-link-popover .a-input').fill('https://example.com')
    await page.locator('.rte-link-popover button', { hasText: '应用' }).click()
    check('Tiptap 链接插入', (await editor.innerHTML()).includes('href="https://example.com"'))
    await page.locator('.rte-toolbar select').selectOption('2')
    check('Tiptap 标题命令', (await editor.innerHTML()).includes('<h2>'))

    await page.locator('.rte-toolbar button[title="表格"]').click()
    await page.locator('.rte-table-popover button', { hasText: '插入 3×3 表格' }).click()
    check('Tiptap 表格插入', (await editor.locator('table').count()) === 1)

    await page.locator('.rte-toolbar button', { hasText: '源码' }).click()
    check('Tiptap 源码模式', (await page.locator('.rte-source textarea').count()) === 1)
    await page.locator('.rte-source textarea').fill('<p>Source content</p>')
    await page.locator('.rte-source button', { hasText: '应用源码' }).click()
    check('Tiptap 源码应用', (await editor.innerText()).includes('Source content'))

    await page.locator('.rte-toolbar button', { hasText: '全屏' }).click()
    check('Tiptap 全屏', await page.locator('.rte-shell').evaluate((el) => el.classList.contains('is-fullscreen')))
    await page.locator('.rte-toolbar button', { hasText: '退出全屏' }).click()

    await page.locator('.rte-toolbar button', { hasText: '图片' }).click()
    await page.waitForSelector('.picker .grid .card', { timeout: 15000 })
    await page.locator('.picker .grid .card').first().click()
    await page.locator('.picker .btn-confirm').click()
    await page.waitForTimeout(300)
    check('Tiptap 图片库插入', (await editor.locator('img').count()) >= 1)

    await page.locator('.geo-editor > summary').click()
    await page.waitForTimeout(200)
    check('GEO 展开且字段有内边距', (await page.locator('.geo-editor').evaluate((el) => el.hasAttribute('open'))) && (await page.locator('.geo-editor .field').first().evaluate((el) => getComputedStyle(el).marginLeft) === '16px'))
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/admin-editor-tiptap-online-1440.png', fullPage: false })

    await page.locator('button:has-text("保存草稿")').click()
    await page.waitForURL('**/admin/products', { timeout: 20000 })
    await page.waitForTimeout(500)
    const saved = (await api('/products/admin/list')).body.find((p) => p.id === productId)
    check('保存后正文 HTML 持久化', (saved?.contentHtml || '').includes('Source content') && (saved?.contentHtml || '').includes('<img'), (saved?.contentHtml || '').slice(0, 160))

    await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-prosemirror', { timeout: 15000 })
    check('重新打开正文不丢失', (await page.locator('.rte-prosemirror').innerText()).includes('Source content') && (await page.locator('.rte-prosemirror img').count()) >= 1)

    await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.a-panel-body.is-flush')
    check('列表表格 flush 无双层边距', await page.locator('.a-panel-body.is-flush').first().evaluate((el) => getComputedStyle(el).paddingLeft) === '0px')

    await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-shell')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    check('390 编辑器页无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/admin-editor-tiptap-online-390.png', fullPage: false })
  }

  const newsList = (await api('/news/admin/list')).body || []
  const pageList = (await api('/admin/pages')).body || []
  if (newsList[0]) {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto(BASE + '/admin/news/' + newsList[0].id, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-shell', { timeout: 15000 })
    check('新闻编辑页使用 Tiptap', (await page.locator('.rte-shell').count()) === 1)
  }
  if (pageList[0]) {
    await page.goto(BASE + '/admin/pages/' + pageList[0].id, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-shell', { timeout: 15000 })
    check('页面编辑页使用 Tiptap', (await page.locator('.rte-shell').count()) === 1)
  }

  check('编辑器页无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  if (productId) await api('/products/' + productId, { method: 'DELETE' })
  await browser.close()
}

console.log(`\nAdmin Editor Tiptap: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
