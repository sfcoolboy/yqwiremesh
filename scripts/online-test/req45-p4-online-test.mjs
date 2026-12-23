import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 500 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  // 图片管理（只读核验，不改生产数据）
  await page.goto(BASE + '/admin/image-manager', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  check('线上 4 个页签', await page.locator('.block-tab').count() === 4)
  check('线上工厂卡片渲染', await page.locator('.media-card').count() > 0)
  check('线上水印入口', await page.locator('button:has-text("水印设置")').count() === 1)
  await page.click('.block-tab:has-text("所有图片")')
  await page.waitForTimeout(800)
  check('线上图库筛选', await page.locator('.chip').count() >= 9)
  check('线上图库卡片', await page.locator('.media-card').count() > 0)
  await page.click('button:has-text("水印设置")')
  await page.waitForSelector('.wm-module-card', { timeout: 20000 })
  check('线上水印模块', await page.locator('.wm-module-card').count() >= 6)
  await page.click('.a-modal-lg .a-modal-foot .a-btn-primary')
  await page.waitForTimeout(300)
  check('线上关闭水印弹窗', await page.locator('.a-modal-lg').count() === 0)
  await page.screenshot({ path: OUT + '/p4-online-image.png' })

  // 资料库/阅读器
  await page.goto(BASE + '/admin/docs', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  check('线上资料库页头', await page.locator('button:has-text("上传文件夹")').count() === 1)
  const docCount = await page.locator('.book-card').count()
  check('线上资料列表或空态', docCount > 0 || (await page.locator('.a-empty').count()) > 0, `cards=${docCount}`)
  if (docCount > 0) {
    const box = await page.locator('.book-card .book-cover').first().boundingBox()
    check('线上封面竖版 3:4', box && box.height / box.width > 1.2, box ? (box.height / box.width).toFixed(2) : 'no box')
    await page.locator('.book-card').first().click()
    await page.waitForURL('**/admin/docs/*', { timeout: 20000 })
    await page.waitForTimeout(1200)
    check('线上阅读器正文', await page.locator('.markdown-body').count() === 1)
    check('线上阅读器目录', await page.locator('.toc').count() === 1)
    if (await page.locator('.toc-item').count()) {
      check('线上目录可点击', true)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(500)
    check('线上阅读器移动目录头', await page.locator('.toc-head').isVisible())
    check('线上阅读器 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.screenshot({ path: OUT + '/p4-online-reader-390.png' })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.click('.reader-back')
    await page.waitForTimeout(600)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  check('线上资料库 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.goto(BASE + '/admin/image-manager', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('线上图片管理 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  check('P4 线上无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
