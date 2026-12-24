import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const API = process.env.API_BASE || 'https://www.yqwiremesh.com'
let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const login = await fetch(API + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) }).then((r) => r.json())
const auth = { Authorization: 'Bearer ' + login.token }
const docs = await fetch(API + '/api/admin/docs?page=1&size=20', { headers: auth }).then((r) => r.json())
const docId = docs.records?.[0]?.id
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE + '/admin/inquiries', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell .a-table tbody tr', { timeout: 20000 })
  await page.waitForTimeout(900)
  const ops = await page.locator('.a-nav-group').filter({ hasText: '运营' }).innerText()
  check('运营含产品/新闻', ops.includes('产品管理') && ops.includes('新闻管理'))
  const tableWidth = await page.locator('table.a-table-fixed').evaluate((el) => Math.round(el.getBoundingClientRect().width))
  check('线上表格 1684', tableWidth === 1684, String(tableWidth))
  const widths = await page.locator('.a-table tbody tr').first().locator('td.sticky-col').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))
  check('线上固定列均 96', JSON.stringify(widths) === JSON.stringify([96, 96, 96]), widths.join('|'))
  const positions = []
  for (const x of [0, 500, 99999]) {
    await page.locator('.a-table-wrap').evaluate((el, v) => { el.scrollLeft = v }, x)
    await page.waitForTimeout(300)
    positions.push((await page.locator('.a-table tbody tr').first().locator('td.sticky-col').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)))).join(','))
  }
  check('线上固定列滚动不漂移', new Set(positions).size === 1, positions.join(' / '))

  if (docId) {
    await page.goto(BASE + '/admin/docs/' + docId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.admin-shell .markdown-body', { timeout: 20000 })
    await page.waitForTimeout(800)
    check('线上目录 sticky', (await page.locator('.toc').evaluate((e) => getComputedStyle(e).position)) === 'sticky')
    const top0 = await page.locator('.toc').evaluate((e) => Math.round(e.getBoundingClientRect().top))
    await page.locator('.a-content').evaluate((el) => { el.scrollTop = Math.min(1200, el.scrollHeight) })
    await page.waitForTimeout(600)
    const top1 = await page.locator('.toc').evaluate((e) => Math.round(e.getBoundingClientRect().top))
    const visible = await page.locator('.toc').isVisible()
    check('线上目录滚动后可见', visible && top1 <= 120, `${top0} -> ${top1}`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/inquiries', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell .a-table tbody tr', { timeout: 20000 })
  await page.waitForTimeout(600)
  check('线上 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('线上专项无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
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
