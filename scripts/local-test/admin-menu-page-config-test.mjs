import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5175'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
mkdirSync(OUT, { recursive: true })

const EXPECTED_GROUPS = ['概览', '运营', '页面', '资源', '系统']
const OPERATION_ORDER = ['询单管理', '类目管理', '产品管理', '新闻管理']
const PAGE_ORDER = ['首页配置', 'About页配置', 'Contact页配置', 'News页配置', 'Company页配置', 'FAQ页配置', '导航管理']
const SYSTEM_ORDER = ['系统设置', '用户管理', '角色权限设置', '邮件通知', '系统日志']
const PAGE_PATHS = [
  ['/admin/content/home', '首页配置'],
  ['/admin/page-config/about', 'About页配置'],
  ['/admin/page-config/contact', 'Contact页配置'],
  ['/admin/page-config/news', 'News页配置'],
  ['/admin/page-config/company', 'Company页配置'],
  ['/admin/faq', 'FAQ页配置'],
  ['/admin/navigation', '导航管理']
]

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  const iconResponses = []
  page.on('response', (response) => { if (response.url().includes('/icons/')) iconResponses.push(response.status()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(900)

  const groupTitles = (await page.locator('.a-nav-group-title').allTextContents()).map((item) => item.trim())
  check('分组顺序 概览/运营/页面/资源/系统', JSON.stringify(groupTitles) === JSON.stringify(EXPECTED_GROUPS), groupTitles.join('|'))

  const groupItems = {}
  const groups = page.locator('.a-nav-group')
  for (let i = 0; i < await groups.count(); i += 1) {
    const title = (await groups.nth(i).locator('.a-nav-group-title').innerText()).trim()
    groupItems[title] = (await groups.nth(i).locator('.a-nav-item .a-nav-label').allTextContents()).map((item) => item.trim())
  }
  check('运营顺序 询单→类目→产品→新闻', JSON.stringify(groupItems['运营']) === JSON.stringify(OPERATION_ORDER), (groupItems['运营'] || []).join('|'))
  check('页面 7 项顺序含 Company页配置且无其他页面文案', JSON.stringify(groupItems['页面']) === JSON.stringify(PAGE_ORDER), (groupItems['页面'] || []).join('|'))
  check('资源顺序 图片→资料库', JSON.stringify(groupItems['资源']) === JSON.stringify(['图片管理', '资料库']), (groupItems['资源'] || []).join('|'))
  check('系统 5 项顺序含系统设置置顶', JSON.stringify(groupItems['系统']) === JSON.stringify(SYSTEM_ORDER), (groupItems['系统'] || []).join('|'))

  const allLabels = Object.values(groupItems).flat()
  check('无页面配置父级', !allLabels.includes('页面配置'))
  check('无内容分组', !groupTitles.includes('内容'))

  const icons = page.locator('.a-nav-item .a-nav-ico')
  const iconCount = await icons.count()
  check('19 个菜单项均有图标', iconCount === 19 && allLabels.length === 19, `${iconCount}/${allLabels.length}`)
  const iconInfo = await icons.evaluateAll((list) => list.map((el) => {
    const style = getComputedStyle(el)
    return {
      mask: style.maskImage || style.webkitMaskImage || '',
      bg: style.backgroundColor,
      width: style.width,
      height: style.height
    }
  }))
  check('图标全部为 mask 渲染', iconInfo.every((item) => item.mask && item.mask !== 'none'), iconInfo[0]?.mask?.slice(0, 40))
  check('图标尺寸 18×18', iconInfo.every((item) => item.width === '18px' && item.height === '18px'), iconInfo[0]?.width)
  check('图标颜色非白色透明', iconInfo.every((item) => item.bg !== 'rgba(0, 0, 0, 0)' && !/rgba\(255,\s*255,\s*255/.test(item.bg)), iconInfo[0]?.bg)
  check('图标请求全部 200', iconResponses.length > 0 && iconResponses.every((status) => status === 200), iconResponses.join(','))

  const active = page.locator('.a-nav-item.is-active .a-nav-label', { hasText: '数据看板' }).first()
  check('当前项存在（数据看板）', await active.count() === 1)
  const activeStyle = await page.locator('.a-nav-item.is-active').first().evaluate((el) => {
    const style = getComputedStyle(el)
    return { bg: style.backgroundColor, color: style.color, before: getComputedStyle(el, '::before').width }
  })
  check('选中底色浅蓝', activeStyle.bg === 'rgb(233, 241, 253)', activeStyle.bg)
  check('选中文字品牌蓝', activeStyle.color === 'rgb(35, 109, 233)', activeStyle.color)
  check('选中左侧蓝条', activeStyle.before === '3px', activeStyle.before)

  for (const [path, title] of PAGE_PATHS) {
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(700)
    const h1 = await page.locator('h1').first().innerText()
    check(`旧 URL 可用：${path}`, h1.includes(title), h1.replace(/\n/g, ' '))
  }

  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  const crumbs = (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ')
  check('面包屑两级 页面 › 首页配置', crumbs.includes('页面 › 首页配置'), crumbs)
  check('面包屑无页面配置', !crumbs.includes('页面配置'))

  await page.goto(BASE + '/admin/roles', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 20000 })
  await page.waitForTimeout(900)
  const editButton = page.locator('button.a-btn-text', { hasText: '编辑' }).first()
  if (await editButton.count()) {
    await editButton.click()
    await page.waitForTimeout(900)
  }
  const dialog = page.locator('[role="dialog"]')
  const dialogText = (await dialog.count()) ? await dialog.first().innerText() : await page.locator('body').innerText()
  const subtitles = await page.locator('.perm-subtitle').allTextContents()
  check('权限分组名 页面', subtitles.includes('页面'), subtitles.join('|'))
  check('权限无页面配置/页面管理', !dialogText.includes('页面配置') && !dialogText.includes('页面管理'), dialogText.slice(0, 60).replace(/\n/g, ' '))
  const permOrder = (await page.locator('.perm-group .perm-menu strong').allTextContents()).map((item) => item.trim())
  const pageModules = permOrder.filter((label) => ['首页/About/Contact/News/Company/系统设置（公司信息/全局文案）', 'FAQ页配置', '导航管理', '首页展会配置'].includes(label))
  check('权限模块顺序 settings→faq→导航→展会', JSON.stringify(pageModules) === JSON.stringify(['首页/About/Contact/News/Company/系统设置（公司信息/全局文案）', 'FAQ页配置', '导航管理', '首页展会配置']), pageModules.join('|'))
  check('权限无其他页面文案', !dialogText.includes('其他页面文案'))

  const adminUser = await page.evaluate(() => JSON.parse(localStorage.getItem('yqmetals_user') || '{}'))
  const withPermissions = async (permissions) => {
    await page.evaluate((payload) => {
      localStorage.setItem('yqmetals_user', JSON.stringify(payload))
    }, { ...adminUser, superAdmin: false, permissions })
    await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(800)
    return (await page.locator('.a-nav-item .a-nav-label').allTextContents()).map((item) => item.trim())
  }
  const settingsLabels = await withPermissions(['settings.view', 'dashboard.view'])
  check('仅 settings 权限：页面 5 项含 Company页配置且系统组含系统设置', PAGE_ORDER.filter((label) => settingsLabels.includes(label)).join('|') === '首页配置|About页配置|Contact页配置|News页配置|Company页配置' && settingsLabels.includes('系统设置'), settingsLabels.join('|'))
  check('仅 settings 权限：无导航/FAQ/其他页面文案', !settingsLabels.includes('导航管理') && !settingsLabels.includes('FAQ页配置') && !settingsLabels.includes('其他页面文案'))
  const navLabels = await withPermissions(['navigation.view', 'dashboard.view'])
  check('仅导航权限：只显示导航管理', navLabels.includes('导航管理') && !navLabels.includes('首页配置'), navLabels.join('|'))
  const faqLabels = await withPermissions(['faq.view', 'dashboard.view'])
  check('仅 FAQ 权限：显示 FAQ页配置与类目管理（仅 FAQ 类目页签）', faqLabels.includes('FAQ页配置') && faqLabels.includes('类目管理') && !faqLabels.includes('首页配置'), faqLabels.join('|'))
  const catLabels = await withPermissions(['category.view', 'dashboard.view'])
  check('仅类目权限：类目管理在运营', catLabels.includes('类目管理'), catLabels.join('|'))

  await page.evaluate((payload) => localStorage.setItem('yqmetals_user', JSON.stringify(payload)), adminUser)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  await page.locator('.a-topbar-toggle').click()
  await page.waitForTimeout(500)
  const drawerLabels = (await page.locator('.a-rail-nav .a-nav-item .a-nav-label').allTextContents()).map((item) => item.trim())
  const drawerIcons = await page.locator('.a-rail-nav .a-nav-ico').count()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('390 抽屉 19 项可用', drawerLabels.length === 19, String(drawerLabels.length))
  check('390 抽屉图标 19 个', drawerIcons === 19, String(drawerIcons))
  check('390 无横向溢出', overflow <= 1, String(overflow))
  await page.screenshot({ path: OUT + '/menu-flatten-390.png' })

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await page.screenshot({ path: OUT + '/menu-flatten-1440.png' })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: OUT + '/menu-flatten-1920.png' })

  check('无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  console.log(`\n==== 菜单专项: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}

