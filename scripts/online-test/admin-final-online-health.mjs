import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const routes = [
  ['dashboard', '/admin/dashboard'],
  ['inquiries', '/admin/inquiries'],
  ['categories', '/admin/categories'],
  ['categories-params', '/admin/categories/params'],
  ['navigation', '/admin/navigation'],
  ['faq', '/admin/faq'],
  ['pages', '/admin/pages'],
  ['pages-new', '/admin/pages/new'],
  ['products', '/admin/products'],
  ['products-new', '/admin/products/new'],
  ['news', '/admin/news'],
  ['news-new', '/admin/news/new'],
  ['image-manager', '/admin/image-manager'],
  ['docs', '/admin/docs'],
  ['users', '/admin/users'],
  ['roles', '/admin/roles'],
  ['content-home', '/admin/content/home'],
  ['settings', '/admin/settings'],
  ['email-settings', '/admin/email-settings'],
  ['audit-logs', '/admin/audit-logs'],
  ['home-news-redirect', '/admin/home-news'],
]
let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  let http500 = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('response', (r) => { if (r.status() >= 500) http500.push(r.status() + ' ' + r.url()) })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  for (const [slug, path] of routes) {
    http500 = []
    errors.length = 0
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.admin-shell', { timeout: 20000 })
    let h1 = ''
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(500)
      h1 = await page.locator('.admin-shell h1').first().innerText().catch(() => '')
      if (h1.trim()) break
    }
    check(`${slug} 标题`, h1.trim().length > 0, h1.trim())
    check(`${slug} 无 5xx`, http500.length === 0, http500[0] || '')
    check(`${slug} 无 JS 错误`, errors.length === 0, errors[0] || '')
    if (slug === 'home-news-redirect') check('home-news 重定向', page.url().includes('/admin/content/home?block=news'), page.url())
  }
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
