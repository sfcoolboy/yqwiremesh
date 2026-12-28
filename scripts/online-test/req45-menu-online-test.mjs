import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const GROUP_ORDER = ['概览', '运营', '页面', '资源', '系统']
const OPERATION = ['询单管理', '类目管理', '产品管理', '新闻管理']
const PAGES = ['首页配置', 'About页配置', 'Contact页配置', 'FAQ 页配置', '其他页面文案', '导航管理']

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  const iconStatus = []
  page.on('response', (response) => { if (response.url().includes('/icons/')) iconStatus.push(response.status()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(1200)

  const groups = (await page.locator('.a-nav-group-title').allTextContents()).map((item) => item.trim())
  check('线上分组顺序', JSON.stringify(groups) === JSON.stringify(GROUP_ORDER), groups.join('|'))

  const itemsByGroup = {}
  const groupNodes = page.locator('.a-nav-group')
  for (let i = 0; i < await groupNodes.count(); i += 1) {
    const title = (await groupNodes.nth(i).locator('.a-nav-group-title').innerText()).trim()
    itemsByGroup[title] = (await groupNodes.nth(i).locator('.a-nav-item .a-nav-label').allTextContents()).map((item) => item.trim())
  }
  check('线上运营顺序', JSON.stringify(itemsByGroup['运营']) === JSON.stringify(OPERATION), (itemsByGroup['运营'] || []).join('|'))
  check('线上页面 6 项顺序', JSON.stringify(itemsByGroup['页面']) === JSON.stringify(PAGES), (itemsByGroup['页面'] || []).join('|'))
  const all = Object.values(itemsByGroup).flat()
  check('线上无页面配置父级', !all.includes('页面配置'))
  check('线上无内容分组', !groups.includes('内容'))

  const icons = page.locator('.a-nav-item .a-nav-ico')
  const iconCount = await icons.count()
  const iconStyles = await icons.evaluateAll((list) => list.map((el) => {
    const style = getComputedStyle(el)
    return { mask: style.maskImage || style.webkitMaskImage || '', bg: style.backgroundColor, w: style.width }
  }))
  check('线上 17 项均有图标', iconCount === 17 && all.length === 17, `${iconCount}/${all.length}`)
  check('线上图标 mask 渲染', iconStyles.every((item) => item.mask && item.mask !== 'none'), '')
  check('线上图标非白色透明', iconStyles.every((item) => item.bg !== 'rgba(0, 0, 0, 0)'), iconStyles[0]?.bg)
  check('线上图标请求 200', iconStatus.length > 0 && iconStatus.every((status) => status === 200), iconStatus.join(','))

  const activeStyle = await page.locator('.a-nav-item.is-active').first().evaluate((el) => {
    const style = getComputedStyle(el)
    return { bg: style.backgroundColor, color: style.color, bar: getComputedStyle(el, '::before').width }
  })
  check('线上选中浅蓝底', activeStyle.bg === 'rgb(233, 241, 253)', activeStyle.bg)
  check('线上选中蓝字', activeStyle.color === 'rgb(35, 109, 233)', activeStyle.color)
  check('线上选中左条', activeStyle.bar === '3px', activeStyle.bar)

  for (const [path, title] of [['/admin/content/home', '首页配置'], ['/admin/page-config/about', 'About页配置'], ['/admin/faq', 'FAQ 页配置'], ['/admin/settings', '其他页面文案'], ['/admin/navigation', '导航管理']]) {
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.a-page', { timeout: 30000 }).catch(() => {})
    await page.waitForFunction((expected) => {
      const title = document.querySelector('.a-page h1, .a-page-head h1')
      return title ? title.textContent.includes(expected) : false
    }, title, { timeout: 20000 }).catch(() => {})
    const h1 = await page.locator('.a-page h1, .a-page-head h1').first().innerText().catch(() => 'none')
    check(`线上旧 URL ${path}`, h1.includes(title), h1.replace(/\n/g, ' '))
  }

  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  const crumbs = (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ')
  check('线上面包屑两级', crumbs.includes('页面 › 首页配置') && !crumbs.includes('页面配置'), crumbs)

  await page.goto(BASE + '/admin/roles', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 20000 })
  await page.waitForTimeout(1200)
  const edit = page.locator('button.a-btn-text', { hasText: '编辑' }).first()
  if (await edit.count()) { await edit.click(); await page.waitForTimeout(900) }
  const subtitles = await page.locator('.perm-subtitle').allTextContents()
  const dialogText = (await page.locator('[role="dialog"]').count()) ? await page.locator('[role="dialog"]').first().innerText() : ''
  check('线上权限分组 页面', subtitles.includes('页面'), subtitles.join('|'))
  check('线上权限无页面配置', !dialogText.includes('页面配置') && !dialogText.includes('页面管理'), '')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  await page.locator('.a-topbar-toggle').click()
  await page.waitForTimeout(500)
  const drawer = (await page.locator('.a-rail-nav .a-nav-item .a-nav-label').allTextContents()).map((item) => item.trim())
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('线上 390 抽屉 16 项', drawer.length === 16, String(drawer.length))
  check('线上 390 无横溢', overflow <= 1, String(overflow))

  check('线上无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  console.log(`\n==== 线上菜单: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}

