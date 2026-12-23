import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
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
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.waitForTimeout(800)
  check('线上页面配置父菜单', await page.locator('.a-nav-item:has-text("页面配置")').count() === 1)
  check('线上旧父菜单移除', await page.locator('.a-nav-item:has-text("页面内容管理")').count() === 0)
  await page.locator('.a-nav-item:has-text("页面配置")').first().click()
  await page.waitForTimeout(400)
  const children = (await page.locator('.a-nav-children .a-nav-item').allTextContents()).map((s) => s.trim())
  check('线上 4 子项', JSON.stringify(children) === JSON.stringify(['导航管理', '首页内容', '其他页面文案', 'FAQ 页配置']), children.join('|'))
  for (const [label, crumb] of [['导航管理', '导航管理'], ['首页内容', '首页内容'], ['其他页面文案', '其他页面文案'], ['FAQ 页配置', 'FAQ 页配置']]) {
    if (!(await page.locator('.a-nav-children').first().isVisible())) {
      await page.locator('.a-nav-item:has-text("页面配置")').first().click()
      await page.waitForTimeout(300)
    }
    await page.locator(`.a-nav-children a:has-text("${label}")`).click()
    let matched = false
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(500)
      const text = (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ')
      if (text.includes(`内容 › 页面配置 › ${crumb}`)) { matched = true; break }
    }
    check(`线上 ${label} 可用`, matched)
  }
  let faqTitleOk = false
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(500)
    if ((await page.locator('h1').first().innerText()).includes('FAQ 页配置')) { faqTitleOk = true; break }
  }
  check('线上 FAQ 标题', faqTitleOk)
  await page.goto(BASE + '/admin/roles', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  await page.locator('button:has-text("编辑")').first().click()
  await page.waitForSelector('.a-modal')
  await page.waitForTimeout(500)
  check('线上权限分组', JSON.stringify(await page.locator('.perm-subtitle').allTextContents()) === JSON.stringify(['页面配置', '其他功能权限']))
  const labels = await page.locator('.perm-group strong').allTextContents()
  check('线上权限名称', ['导航管理', '首页内容与其他页面文案', 'FAQ 页配置', '首页展会配置'].every((x) => labels.includes(x)))
  await page.click('.a-modal-foot .a-btn-secondary')
  const original = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    const u = raw ? JSON.parse(raw) : {}
    u.superAdmin = false
    u.permissions = ['dashboard.view', 'navigation.view']
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
  await page.locator('.a-nav-item:has-text("页面配置")').first().click()
  await page.waitForTimeout(300)
  const restricted = (await page.locator('.a-nav-children .a-nav-item').allTextContents()).map((s) => s.trim())
  check('线上仅导航权限只显示导航', restricted.length === 1 && restricted[0] === '导航管理')
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, original)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  check('线上 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('线上菜单无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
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
