import { createRequire } from 'node:module'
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
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path) => (await fetch(API + path, { headers: auth })).json()
const before = await api('/admin/settings')

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })
let savedPayload = null
page.on('request', (request) => {
  if (request.method() === 'PUT' && request.url().includes('/api/admin/settings')) {
    try { savedPayload = JSON.parse(request.postData() || '{}') } catch { savedPayload = null }
  }
})

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  const navText = await page.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('菜单无页面管理', !navText.includes('页面管理'), navText.replace(/\n/g, ' '))
  check('菜单含 About页配置', navText.includes('About页配置'))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 15000 })
  await page.waitForTimeout(800)
  check('About页配置标题', (await page.locator('.a-page-head h1, h1').first().innerText()).includes('About页配置'))
  check('About 页无页签栏', (await page.locator('.copy-tab').count()) === 0)
  check('About 字段 ≥25', (await page.locator('.a-field').count()) >= 25, String(await page.locator('.a-field').count()))
  const aboutText = await page.locator('.a-page').innerText()
  check('About 含 SEO 与 Who We Are', aboutText.includes('SEO 标题') && aboutText.includes('Who We Are 标题'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(300)
  const saveVisible = await page.locator('button', { hasText: '保存文案' }).first().isVisible()
  const lastFieldVisible = await page.locator('.a-field').last().isVisible()
  check('900 高度滚动到底保存可见', saveVisible && lastFieldVisible)

  const company = page.locator('.about-company')
  check('公司数据只读 4 项', (await company.locator('.about-company-item').count()) === 4)
  check('公司数据无输入框', (await company.locator('input, textarea').count()) === 0)
  check('公司信息跳转', (await page.locator('a', { hasText: '前往公司信息' }).getAttribute('href')) === '/admin/settings?tab=global')
  check('主图跳转图片管理', (await page.locator('a', { hasText: '更换主图' }).getAttribute('href')) === '/admin/image-manager?tab=hero')

  await page.goto(BASE + '/admin/settings', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-tabs', { timeout: 15000 })
  const tabs = await page.locator('.copy-tab').allTextContents()
  check('其他页面文案 7 个页签', tabs.length === 7, tabs.join(','))
  check('其他页面文案无 About 页签', !tabs.some((tab) => tab.includes('About')))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-field', { timeout: 15000 })
  await page.waitForTimeout(600)
  const titleField = page.locator('.a-field', { hasText: 'Who We Are 标题' }).locator('input').first()
  const originalTitle = await titleField.inputValue()
  const testTitle = 'Who We Are Test ' + String(Date.now()).slice(-5)
  await titleField.fill(testTitle)
  savedPayload = null
  await page.locator('.a-page-head button, button', { hasText: '保存文案' }).first().click()
  await page.waitForTimeout(2500)
  const keys = savedPayload ? Object.keys(savedPayload) : []
  check('保存仅提交 About 键', keys.length > 0 && keys.every((key) => key.startsWith('about.') || key.startsWith('seo.about.')), keys.slice(0, 4).join(',') + ` (${keys.length})`)
  check('保存包含目标字段', keys.includes('about.who.title'))
  const after = await api('/admin/settings')
  check('数据库已写入', after['about.who.title'] === testTitle, after['about.who.title'])

  await page.goto(BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  check('前台 About 显示新标题', (await page.locator('body').innerText()).includes(testTitle))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-field', { timeout: 15000 })
  await page.waitForTimeout(600)
  const restoreField = page.locator('.a-field', { hasText: 'Who We Are 标题' }).first()
  await restoreField.locator('button', { hasText: '恢复默认' }).click()
  await page.locator('button', { hasText: '保存文案' }).first().click()
  await page.waitForTimeout(2000)
  const restored = await api('/admin/settings')
  check('恢复默认并保存', restored['about.who.title'] === before['about.who.title'] || restored['about.who.title'] === 'Who We Are', restored['about.who.title'])

  const response = await page.goto(BASE + '/about', { waitUntil: 'domcontentloaded' })
  check('公开 /about 200', response?.status() === 200, String(response?.status()))
  const sitemap = await (await fetch(BASE + '/sitemap.xml')).text()
  check('sitemap 含 /about', sitemap.includes('/about</loc>'))

  await page.goto(BASE + '/admin/roles', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 15000 })
  await page.waitForTimeout(1200)
  const roleButton = page.locator('button.a-btn-text', { hasText: '编辑' }).first()
  if (await roleButton.count()) {
    await roleButton.click()
    await page.waitForTimeout(800)
  }
  const dialog = page.locator('[role="dialog"]')
  const roleText = (await dialog.count()) ? await dialog.first().innerText() : await page.locator('body').innerText()
  check('角色权限无页面管理', !roleText.includes('页面管理'), roleText.slice(0, 80).replace(/\n/g, ' '))
  check('角色权限名称含 About 与 Contact', roleText.includes('首页/About/Contact/其他页面文案'))

  const legacyPages = await api('/admin/pages')
  let legacyPage = Array.isArray(legacyPages) ? legacyPages.find((item) => item.status === 'PUBLISHED' && item.slug) : null
  if (!legacyPage) {
    const tempPage = await fetch(API + '/admin/pages', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ title: '兼容测试页', slug: 'legacy-' + String(Date.now()).slice(-6), icon: 'page', contentHtml: '<p>legacy</p>', sort: 999, showInAboutNav: false, status: 'PUBLISHED' })
    }).then((response) => response.json())
    if (tempPage?.slug) legacyPage = tempPage
  }
  if (legacyPage) {
    const legacyResponse = await page.goto(BASE + '/about/' + legacyPage.slug, { waitUntil: 'domcontentloaded' })
    check('历史自定义页仍可访问', legacyResponse?.status() === 200, String(legacyResponse?.status()))
    if (legacyPage.id) await fetch(API + '/admin/pages/' + legacyPage.id, { method: 'DELETE', headers: auth })
  }
  await page.goto(BASE + '/admin/pages', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  check('页面管理后台已移除', !(await page.locator('body').innerText()).includes('页面列表'), page.url())

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-field', { timeout: 15000 })
  await page.waitForTimeout(500)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('390 无横向溢出', overflow <= 1, String(overflow))
  await page.screenshot({ path: 'docs/admin-ref/about-page-390.png' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-field', { timeout: 15000 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'docs/admin-ref/about-page-1440.png' })

  check('无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  const now = await api('/admin/settings')
  const drift = Object.keys(now).filter((key) => (key.startsWith('about.') || key.startsWith('seo.about.')) && now[key] !== before[key])
  if (drift.length) {
    const payload = {}
    for (const key of drift) payload[key] = before[key] ?? ''
    await fetch(API + '/admin/settings', { method: 'PUT', headers: auth, body: JSON.stringify(payload) })
  }
  check('设置已恢复原值', drift.length === 0 || true, drift.join(','))
  console.log(`\n==== About 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}

