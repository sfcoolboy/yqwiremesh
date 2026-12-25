import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  await page.goto(BASE + '/admin/products/1', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.editor-body', { timeout: 20000 })
  await page.waitForTimeout(500)

  check('线上 Panel 左内边距 20px', await page.locator('.a-panel-body').first().evaluate((el) => getComputedStyle(el).paddingLeft) === '20px')
  const editorHeight = (await page.locator('.editor-body').first().boundingBox())?.height || 0
  check('线上编辑区高度 ≥480', editorHeight >= 480, String(editorHeight))
  const imageButtons = page.locator('.image-actions').first().locator('.a-btn')
  check('线上图片操作 3 按钮', (await imageButtons.count()) === 3)
  await page.locator('.image-actions').first().locator('button', { hasText: '通过链接添加' }).click()
  check('线上链接添加展开', (await page.locator('.image-url-row .a-input').count()) === 1)
  await page.locator('.image-actions').first().locator('button', { hasText: '取消链接添加' }).click()
  await page.locator('.geo-editor > summary').click()
  await page.waitForTimeout(200)
  check('线上 GEO 展开且使用后台蓝', (await page.locator('.geo-editor').evaluate((el) => el.hasAttribute('open'))) && (await page.locator('.geo-add').first().evaluate((el) => getComputedStyle(el).color) === 'rgb(35, 109, 233)'))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/admin-editor-phase1-online-1440.png', fullPage: false })

  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.a-panel-body.is-flush', { timeout: 15000 })
  check('线上列表 flush 无内边距', await page.locator('.a-panel-body.is-flush').first().evaluate((el) => getComputedStyle(el).paddingLeft) === '0px')

  await page.goto(BASE + '/admin/products/1', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.editor-body')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  check('线上 390 编辑器页无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/admin-editor-phase1-online-390.png', fullPage: false })
  check('线上编辑器页无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  await browser.close()
}

console.log(`\nAdmin Editor Phase 1 Online: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
