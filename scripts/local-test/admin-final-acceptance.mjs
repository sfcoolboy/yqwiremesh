import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.SITE_BASE || 'http://localhost:5174'
const API = process.env.API_BASE || 'http://localhost:8082'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = Date.now()
const salesName = `p5-sales-${stamp}`
const docName = `p5-accept-${stamp}.md`

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
mkdirSync(OUT, { recursive: true })

const login = await fetch(API + '/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
}).then((r) => r.json())
const auth = { Authorization: 'Bearer ' + login.token, 'Content-Type': 'application/json' }
const doc = await fetch(API + '/api/admin/docs', {
  method: 'POST', headers: auth,
  body: JSON.stringify({ fileName: docName, content: '# P5 Acceptance\n\n## Section\n\nContent.' }),
}).then((r) => r.json())
let salesId = null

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
  ['docs-detail', '/admin/docs/' + doc.id],
  ['users', '/admin/users'],
  ['roles', '/admin/roles'],
  ['content-home', '/admin/content/home'],
  ['settings', '/admin/settings'],
  ['email-settings', '/admin/email-settings'],
  ['audit-logs', '/admin/audit-logs'],
  ['home-news-redirect', '/admin/home-news'],
]

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  // 登录页截图
  const guest = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const loginPage = await guest.newPage()
  await loginPage.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await loginPage.waitForTimeout(600)
  check('登录页渲染', await loginPage.locator('h1').count() === 1)
  await loginPage.screenshot({ path: OUT + '/p5-login-1440.png' })
  await loginPage.setViewportSize({ width: 390, height: 844 })
  await loginPage.waitForTimeout(400)
  check('登录页 390 无横滚', await loginPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await loginPage.screenshot({ path: OUT + '/p5-login-390.png' })
  await guest.close()

  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const routeErrors = []
  page.on('pageerror', (e) => routeErrors.push('JS ' + e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) routeErrors.push('CONSOLE ' + m.text())
  })

  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  for (const [slug, path] of routes) {
    const before = routeErrors.length
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto(UI + path, { waitUntil: 'networkidle' })
    let h1 = ''
    try {
      await page.waitForFunction(() => Boolean(document.querySelector('h1')?.textContent?.trim()), { timeout: 15000 })
      h1 = (await page.locator('h1').first().innerText()).trim()
    } catch { h1 = '' }
    check(`${slug} 主标题`, h1.length > 0, h1)
    const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check(`${slug} 1440 无横滚`, overflow1440 <= 0, String(overflow1440))
    await page.screenshot({ path: `${OUT}/p5-${slug}-1440.png` })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(500)
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check(`${slug} 390 无横滚`, overflow390 <= 0, String(overflow390))
    await page.screenshot({ path: `${OUT}/p5-${slug}-390.png` })
    check(`${slug} 无运行时错误`, routeErrors.length === before, routeErrors.slice(before, before + 1).join(' '))
    if (slug === 'home-news-redirect') {
      check('home-news 重定向', page.url().includes('/admin/content/home?block=news'), page.url())
    }
  }

  // SALES 真实账号走查
  const roleList = await fetch(API + '/api/admin/roles', { headers: auth }).then((r) => r.json())
  const salesRole = roleList.find((r) => r.roleCode === 'SALES')
  const createUser = await fetch(API + '/api/admin/users', {
    method: 'POST', headers: auth,
    body: JSON.stringify({ username: salesName, password: 'Test@123456', displayName: 'P5 Sales', workEmail: 'p5sales@example.com', roleId: salesRole.id, role: 'SALES', active: true }),
  }).then((r) => r.json())
  salesId = createUser.id
  check('SALES 临时账号创建', Boolean(salesId), JSON.stringify(createUser))

  const salesContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const salesPage = await salesContext.newPage()
  await salesPage.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await salesPage.fill('input[autocomplete="username"]', salesName)
  await salesPage.fill('input[autocomplete="current-password"]', 'Test@123456')
  await salesPage.click('.a-login-form .a-btn-primary')
  await salesPage.waitForURL((url) => !url.pathname.endsWith('/admin/login'))
  await salesPage.waitForTimeout(800)
  const labels = (await salesPage.locator('.a-nav-label').allTextContents()).map((s) => s.trim())
  check('SALES 仅看允许菜单', labels.includes('数据看板') && labels.includes('询单管理') && labels.includes('资料库') && !labels.includes('首页配置') && !labels.includes('用户管理'), labels.join('|'))
  await salesPage.goto(UI + '/admin/navigation', { waitUntil: 'networkidle' })
  await salesPage.waitForTimeout(600)
  check('SALES 无法进入导航管理', !salesPage.url().includes('/admin/navigation'), salesPage.url())
  await salesPage.goto(UI + '/admin/users', { waitUntil: 'networkidle' })
  await salesPage.waitForTimeout(600)
  check('SALES 无法进入用户管理', !salesPage.url().includes('/admin/users'), salesPage.url())
  await salesContext.close()
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
} finally {
  await browser.close()
  if (salesId) await fetch(API + '/api/admin/users/' + salesId, { method: 'DELETE', headers: auth })
  if (doc?.id) await fetch(API + '/api/admin/docs/' + doc.id, { method: 'DELETE', headers: auth })
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}

