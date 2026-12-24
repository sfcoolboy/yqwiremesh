import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const API = 'http://localhost:8082'
const UI = process.env.SITE_BASE || 'http://localhost:5174'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const docName = `p5-twofix-${Date.now()}.md`
let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
mkdirSync(OUT, { recursive: true })

const login = await fetch(API + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) }).then((r) => r.json())
const auth = { Authorization: 'Bearer ' + login.token, 'Content-Type': 'application/json' }
const content = ['# Sticky Test', '', ...Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}. `.repeat(12)), '## Section A', ...Array.from({ length: 30 }, (_, i) => `A ${i}. `.repeat(12)), '## Section B', ...Array.from({ length: 30 }, (_, i) => `B ${i}. `.repeat(12)), '### Section C', ...Array.from({ length: 30 }, (_, i) => `C ${i}. `.repeat(12))].join('\n\n')
const doc = await fetch(API + '/api/admin/docs', { method: 'POST', headers: auth, body: JSON.stringify({ fileName: docName, content }) }).then((r) => r.json())

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  await page.goto(UI + '/admin/inquiries', { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  const ops = await page.locator('.a-nav-group').filter({ hasText: '运营' }).innerText()
  const contentGroup = await page.locator('.a-nav-group').filter({ hasText: '内容' }).innerText()
  check('产品管理在运营', ops.includes('产品管理') && ops.indexOf('产品管理') > ops.indexOf('询单管理'))
  check('新闻管理在运营', ops.includes('新闻管理') && ops.indexOf('新闻管理') > ops.indexOf('产品管理'))
  check('内容组移除产品/新闻', contentGroup.includes('类目管理') && contentGroup.includes('页面管理') && !contentGroup.includes('产品管理') && !contentGroup.includes('新闻管理'))

  const tableWidth = await page.locator('table.a-table-fixed').evaluate((el) => Math.round(el.getBoundingClientRect().width))
  check('表格固定 1684', tableWidth === 1684, String(tableWidth))
  const stickyWidths = await page.locator('.a-table tbody tr').first().locator('td.sticky-col').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))
  check('状态/分配/详情均 96', JSON.stringify(stickyWidths) === JSON.stringify([96, 96, 96]), stickyWidths.join('|'))

  const positions = []
  for (const x of [0, 600, 99999]) {
    await page.locator('.a-table-wrap').evaluate((el, v) => { el.scrollLeft = v }, x)
    await page.waitForTimeout(300)
    const boxes = await page.locator('.a-table tbody tr').first().locator('td.sticky-col').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)))
    positions.push(boxes.join(','))
  }
  check('横向滚动固定列不漂移', new Set(positions).size === 1, positions.join(' / '))
  const normalWidth = await page.locator('.a-table tbody tr').first().locator('td').nth(1).evaluate((e) => Math.round(e.getBoundingClientRect().width))
  check('普通列宽不变', normalWidth === 130, String(normalWidth))
  await page.screenshot({ path: OUT + '/twofix-inquiry-1440.png' })

  await page.goto(UI + '/admin/docs/' + doc.id, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  const topStart = await page.locator('.toc').evaluate((e) => Math.round(e.getBoundingClientRect().top))
  const visibleStart = await page.locator('.toc').isVisible()
  await page.locator('.a-content').evaluate((el) => { el.scrollTop = 2200 })
  await page.waitForTimeout(700)
  const topScrolled = await page.locator('.toc').evaluate((e) => Math.round(e.getBoundingClientRect().top))
  const visibleScrolled = await page.locator('.toc').isVisible()
  check('目录滚动后仍可见', visibleStart && visibleScrolled)
  check('目录吸附视口顶部', topScrolled >= 70 && topScrolled <= 110, `${topStart} -> ${topScrolled}`)
  const activeBefore = await page.locator('.toc-item.active').innerText()
  await page.locator('.a-content').evaluate(() => { const h = document.getElementById('doc-h-2'); if (h) h.scrollIntoView() })
  await page.waitForTimeout(800)
  const activeAfter = await page.locator('.toc-item.active').innerText()
  check('滚动高亮跟随', activeBefore.trim() !== activeAfter.trim(), `${activeBefore} -> ${activeAfter}`)
  await page.screenshot({ path: OUT + '/twofix-reader-1440.png' })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const tocPos = await page.locator('.toc').evaluate((e) => getComputedStyle(e).position)
  check('移动端目录不吸附', tocPos === 'static', tocPos)
  check('移动端无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('专项无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
} finally {
  await browser.close()
  await fetch(API + '/api/admin/docs/' + doc.id, { method: 'DELETE', headers: auth })
}
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
