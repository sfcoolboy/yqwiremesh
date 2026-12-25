import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'http://localhost:5174'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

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

  await page.goto(BASE + '/admin/products/1', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.editor-body')
  await page.waitForTimeout(500)

  const bodyPadding = await page.locator('.a-panel-body').first().evaluate((el) => getComputedStyle(el).paddingLeft)
  check('Panel 表单内容有左内边距', bodyPadding === '20px', bodyPadding)
  const panelBox = await page.locator('.a-panel').first().boundingBox()
  const inputBox = await page.locator('.a-panel-body .a-input').first().boundingBox()
  check('输入框与卡片左边距约 20px', panelBox && inputBox && inputBox.x - panelBox.x >= 19, inputBox && panelBox ? String(inputBox.x - panelBox.x) : 'none')

  const editorHeight = (await page.locator('.editor-body').first().boundingBox())?.height || 0
  check('正文编辑区高度 ≥480', editorHeight >= 480, String(editorHeight))

  const imageButtons = page.locator('.image-actions').first().locator('.a-btn')
  check('图片操作统一 3 个按钮', (await imageButtons.count()) === 3)
  check('图片按钮使用后台按钮样式', await imageButtons.first().evaluate((el) => el.classList.contains('a-btn') && el.classList.contains('a-btn-secondary')))
  await page.locator('.image-actions').first().locator('button', { hasText: '通过链接添加' }).click()
  check('链接添加展开标准输入行', (await page.locator('.image-url-row .a-input').count()) === 1)
  await page.locator('.image-actions').first().locator('button', { hasText: '取消链接添加' }).click()

  await page.locator('.geo-editor > summary').click()
  await page.waitForTimeout(200)
  check('GEO 可展开', await page.locator('.geo-editor').evaluate((el) => el.hasAttribute('open')))
  const geoPadding = await page.locator('.geo-editor .field').first().evaluate((el) => getComputedStyle(el).marginLeft)
  check('GEO 字段有内边距', geoPadding === '16px', geoPadding)
  check('GEO 使用后台蓝色', await page.locator('.geo-add').first().evaluate((el) => getComputedStyle(el).color) === 'rgb(35, 109, 233)')
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/admin-editor-phase1-1440.png', fullPage: false })

  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-panel-body.is-flush')
  check('列表表格使用 flush 无双层边距', await page.locator('.a-panel-body.is-flush').first().evaluate((el) => getComputedStyle(el).paddingLeft) === '0px')

  await page.goto(BASE + '/admin/products/1', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.editor-body')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  check('390 编辑器页无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/admin-editor-phase1-390.png', fullPage: false })
  check('编辑器页无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  await browser.close()
}

console.log(`\nAdmin Editor Phase 1: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
