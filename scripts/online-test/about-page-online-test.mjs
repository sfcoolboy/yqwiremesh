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
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(1500)

  const navText = await page.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('线上菜单无页面管理', !navText.includes('页面管理'))
  check('线上菜单含 About页配置', navText.includes('About页配置'))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 20000 })
  await page.waitForTimeout(800)
  check('线上 About页配置标题', (await page.locator('h1').first().innerText()).includes('About页配置'))
  check('线上 About 无页签栏', (await page.locator('.copy-tab').count()) === 0)
  check('线上 About 字段 ≥25', (await page.locator('.a-field').count()) >= 25, String(await page.locator('.a-field').count()))
  check('线上公司数据只读 4 项', (await page.locator('.about-company-item').count()) === 4)
  check('线上公司数据无输入', (await page.locator('.about-company input, .about-company textarea').count()) === 0)
  check('线上公司信息跳转', (await page.locator('a', { hasText: '前往公司信息' }).getAttribute('href')) === '/admin/settings?tab=global')
  check('线上主图跳转', (await page.locator('a', { hasText: '更换主图' }).getAttribute('href')) === '/admin/image-manager?tab=hero')
  check('线上 About 有 SEO 字段', (await page.locator('.a-page').innerText()).includes('SEO 标题'))

  await page.goto(BASE + '/admin/settings', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-tabs', { timeout: 20000 })
  const tabs = await page.locator('.copy-tab').allTextContents()
  check('线上其他页面文案 7 页签', tabs.length === 7, tabs.join(','))
  check('线上其他页面文案无 About', !tabs.some((tab) => tab.includes('About')))

  await page.goto(BASE + '/admin/pages', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1000)
  check('线上页面管理已下线', !(await page.locator('body').innerText()).includes('页面列表'))

  await page.goto(BASE + '/admin/roles', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 20000 })
  await page.waitForTimeout(1500)
  const editButton = page.locator('button.a-btn-text', { hasText: '编辑' }).first()
  if (await editButton.count()) {
    await editButton.click()
    await page.waitForTimeout(1000)
  }
  const dialog = page.locator('[role="dialog"]')
  const roleText = (await dialog.count()) ? await dialog.first().innerText() : await page.locator('body').innerText()
  check('线上角色权限无页面管理', !roleText.includes('页面管理'))
  check('线上权限名称含 About 与 Contact', roleText.includes('首页/About/Contact/其他页面文案'))

  const about = await page.goto(BASE + '/about', { waitUntil: 'domcontentloaded' })
  check('线上 /about 200', about?.status() === 200, String(about?.status()))
  const sitemap = await (await fetch(BASE + '/sitemap.xml')).text()
  check('线上 sitemap 含 /about', sitemap.includes('/about</loc>'))
  const legacy = sitemap.match(/\/about\/[a-z0-9-]+/g) || []
  if (legacy.length) {
    const legacyResponse = await page.goto(BASE + legacy[0], { waitUntil: 'domcontentloaded' })
    check('线上历史自定义页可访问', legacyResponse?.status() === 200, legacy[0])
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 20000 })
  await page.waitForTimeout(600)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('线上 390 无横向溢出', overflow <= 1, String(overflow))

  check('线上无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  console.log(`\n==== 线上 About: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}

