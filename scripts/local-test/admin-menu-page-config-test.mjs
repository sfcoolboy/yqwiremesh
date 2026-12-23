import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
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

  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.waitForTimeout(700)

  check('页面配置父菜单存在', await page.locator('.a-nav-item:has-text("页面配置")').count() === 1)
  check('旧页面内容管理已移除', await page.locator('.a-nav-item:has-text("页面内容管理")').count() === 0)
  check('导航/FAQ 默认收起在页面配置内', !(await page.locator('.a-nav-children').first().isVisible()))
  await page.locator('.a-nav-item:has-text("页面配置")').first().click()
  await page.waitForTimeout(400)
  const children = await page.locator('.a-nav-children .a-nav-item').allTextContents()
  check('页面配置 4 个子项', JSON.stringify(children.map((s) => s.trim())) === JSON.stringify(['导航管理', '首页内容', '其他页面文案', 'FAQ 页配置']), children.join('|'))

  await page.locator('.a-nav-children a:has-text("导航管理")').click()
  await page.waitForTimeout(600)
  check('导航面包屑三级', (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ').includes('内容 › 页面配置 › 导航管理'))
  await page.locator('.a-nav-children a:has-text("首页内容")').click()
  await page.waitForTimeout(600)
  check('首页内容面包屑三级', (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ').includes('内容 › 页面配置 › 首页内容'))
  await page.locator('.a-nav-children a:has-text("FAQ 页配置")').click()
  await page.waitForTimeout(600)
  check('FAQ 标题已改名', (await page.locator('h1').first().innerText()).includes('FAQ 页配置'))

  for (const [path, title] of [['/admin/navigation', '导航管理'], ['/admin/content/home', '首页内容'], ['/admin/settings', '其他页面文案'], ['/admin/faq', 'FAQ 页配置']]) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    check(`旧地址可用 ${path}`, (await page.locator('h1').first().innerText()).includes(title), await page.locator('h1').first().innerText())
  }

  await page.goto(BASE + '/admin/roles', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.locator('button:has-text("编辑")').first().click()
  await page.waitForSelector('.a-modal')
  await page.waitForTimeout(500)
  check('权限弹窗两个分组', JSON.stringify(await page.locator('.perm-subtitle').allTextContents()) === JSON.stringify(['页面配置', '其他功能权限']))
  const labels = await page.locator('.perm-group strong').allTextContents()
  check('页面配置权限名称', ['导航管理', '首页内容与其他页面文案', 'FAQ 页配置', '首页展会配置'].every((x) => labels.includes(x)), labels.slice(0, 4).join('|'))
  await page.click('.a-modal-foot .a-btn-secondary')

  const original = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  async function perms(list) {
    await page.evaluate((p) => {
      const raw = localStorage.getItem('yqmetals_user')
      const u = raw ? JSON.parse(raw) : {}
      u.superAdmin = false
      u.permissions = p
      localStorage.setItem('yqmetals_user', JSON.stringify(u))
    }, list)
    await page.goto(BASE + '/admin/dashboard', { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    const parent = await page.locator('.a-nav-item:has-text("页面配置")').count()
    let names = []
    if (parent) {
      await page.locator('.a-nav-item:has-text("页面配置")').first().click()
      await page.waitForTimeout(250)
      names = (await page.locator('.a-nav-children .a-nav-item').allTextContents()).map((s) => s.trim())
    }
    return { parent, names }
  }
  const nav = await perms(['dashboard.view', 'navigation.view'])
  check('仅导航权限只显示导航', nav.parent === 1 && nav.names.length === 1 && nav.names[0] === '导航管理')
  const faq = await perms(['dashboard.view', 'faq.view'])
  check('仅 FAQ 权限只显示 FAQ', faq.parent === 1 && faq.names.length === 1 && faq.names[0] === 'FAQ 页配置')
  const settings = await perms(['dashboard.view', 'settings.view'])
  check('仅 settings 显示两项', settings.parent === 1 && settings.names.length === 2)
  const none = await perms(['dashboard.view'])
  check('无权限隐藏父菜单', none.parent === 0)
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, original)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('390 无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('菜单用例无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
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
