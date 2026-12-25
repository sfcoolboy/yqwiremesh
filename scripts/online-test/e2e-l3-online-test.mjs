import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
const API = BASE + '/api'
const STAMP = String(Date.now()).slice(-6)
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
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path, options = {}) => {
  const response = await fetch(API + path, { ...options, headers: { ...headers, ...(options.headers || {}) } })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const categories = (await api('/categories/admin/list/PRODUCT')).body || []
const category = categories.find((item) => item.parentId === null || item.parentId === 0) || categories[0]
const products = (await api('/products/admin/list')).body || []
const image = products.find((item) => item.imageUrl)?.imageUrl || ''
const tableHtml = '<table><tbody><tr><th><p>Item</p></th><th><p>Value</p></th><th><p>Note</p></th></tr><tr><td><p>Material</p></td><td><p>Q235</p></td><td><p>-</p></td></tr></tbody></table>'
const productName = 'REQ-RTE-L3 测试 ' + STAMP
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: productName,
    status: 'PUBLISHED',
    categoryId: category.id,
    sort: 999,
    description: 'L3 table verification',
    imageUrl: image,
    galleryImages: '',
    keyFeatures: '',
    specs: '[]',
    contentHtml: tableHtml,
    contentSections: ''
  })
})
const productId = created.body?.id
const productSlug = created.body?.slug
check('创建临时产品', Boolean(productId), String(created.status))

const roles = (await api('/admin/users/role-options')).body || []
const salesRole = roles.find((role) => role.roleCode === 'SALES' || role.code === 'SALES' || role.roleName === 'SALES')
const salesUser = 'req_rte_sales_' + STAMP
let salesId = null
if (salesRole) {
  const user = await api('/admin/users', {
    method: 'POST',
    body: JSON.stringify({ username: salesUser, displayName: 'REQ-RTE 业务员', employeeNumber: '', workEmail: '', roleId: salesRole.id, password: 'admin123', active: true })
  })
  salesId = user.body?.id || null
}
check('创建临时 SALES 账号', Boolean(salesId), String(salesId))

const beforeAbout = (await api('/admin/settings')).body || {}
const originalTitle = beforeAbout['about.who.title'] || ''
const testTitle = 'REQ-RTE 测试标题 ' + STAMP

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (error) => jsErrors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) jsErrors.push(message.text()) })

let aboutChanged = false
try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  if (productId) {
    await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-prosemirror table', { timeout: 30000 })
    await page.waitForTimeout(1200)

    await page.locator('.rte-prosemirror td').first().click()
    await page.locator('.rte-toolbar button[title="表格"]').click()
    await page.waitForTimeout(300)
    await page.locator('select[aria-label="背景作用范围"]').selectOption('cell')
    await page.locator('.rte-swatch[title^="浅黄"]').click()
    await page.waitForTimeout(300)
    await page.locator('input[aria-label="行高"]').fill('80')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.waitForTimeout(300)

    await page.locator('.rte-prosemirror td').first().click()
    await page.waitForTimeout(200)
    const headerBox = await page.locator('.rte-prosemirror th').first().boundingBox()
    if (headerBox) {
      const x = headerBox.x + headerBox.width - 1
      const y = headerBox.y + headerBox.height / 2
      await page.mouse.move(x - 2, y)
      await page.waitForTimeout(200)
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 80, y, { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(300)
    }
    await page.locator('.footer-actions button.a-btn-primary').click()
    await page.waitForTimeout(3500)

    const saved = await api('/products/admin/list')
    const savedProduct = (saved.body || []).find((item) => item.id === productId)
    const html = savedProduct?.contentHtml || ''
    check('线上保存背景与行高', html.includes('background-color') && html.includes('height: 80px'), html.slice(0, 140))
    check('线上保存列宽', html.includes('data-colwidth') || /width="\d+"/.test(html), '')

    await page.goto(BASE + '/products/' + category.slug + '/' + productSlug, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.yq-prose table', { timeout: 20000 })
    await page.waitForTimeout(500)
    const cellColor = await page.locator('.yq-prose td').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    const rowStyle = await page.locator('.yq-prose tr').nth(1).evaluate((el) => el.getAttribute('style') || '')
    const widths = await page.locator('.yq-prose tr').nth(1).locator('td').evaluateAll((list) => list.map((el) => Math.round(el.getBoundingClientRect().width)))
    check('线上前台背景生效', cellColor === 'rgb(255, 243, 191)', cellColor)
    check('线上前台行高生效', /height:\s*80px/.test(rowStyle), rowStyle)
    check('线上前台列宽生效', widths.length === 3 && widths[0] - widths[1] >= 30, widths.join(','))
  }

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 30000 })
  await page.waitForTimeout(1000)
  const field = page.locator('.a-field', { hasText: 'Who We Are 标题' }).locator('input').first()
  await field.fill(testTitle)
  await page.locator('button', { hasText: '保存文案' }).first().click()
  await page.waitForTimeout(3000)
  aboutChanged = true
  const changed = (await api('/admin/settings')).body || {}
  check('线上 About 保存成功', changed['about.who.title'] === testTitle, changed['about.who.title'])

  await page.goto(BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  check('线上前台 About 显示新标题', (await page.locator('body').innerText()).includes(testTitle))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 30000 })
  await page.waitForTimeout(1000)
  const restoreField = page.locator('.a-field', { hasText: 'Who We Are 标题' }).locator('input').first()
  await restoreField.fill(originalTitle)
  await page.locator('button', { hasText: '保存文案' }).first().click()
  await page.waitForTimeout(3000)
  const restored = (await api('/admin/settings')).body || {}
  check('线上 About 已恢复原值', restored['about.who.title'] === originalTitle, restored['about.who.title'])
  aboutChanged = restored['about.who.title'] !== originalTitle

  if (salesId) {
    const salesPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await salesPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await salesPage.fill('input[autocomplete="username"]', salesUser)
    await salesPage.fill('input[autocomplete="current-password"]', 'admin123')
    await salesPage.click('.a-login-form .a-btn-primary')
    await salesPage.waitForURL('**/admin/dashboard', { timeout: 30000 })
    const salesMenu = await salesPage.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
    check('线上 SALES 无产品管理', !salesMenu.includes('产品管理'), salesMenu.replace(/\s+/g, ' ').slice(0, 80))
    check('线上 SALES 无页面配置', !salesMenu.includes('页面配置'))
    await salesPage.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
    await salesPage.waitForTimeout(1200)
    check('线上 SALES 无法进入 About 配置', !salesPage.url().includes('/admin/page-config/about'), salesPage.url())
    await salesPage.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
    await salesPage.waitForTimeout(1000)
    check('线上 SALES 无法进入产品管理', !salesPage.url().endsWith('/admin/products'), salesPage.url())
    await salesPage.close()
  }

  const visitor = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  for (const route of ['/', '/products', '/news', '/about', '/contact']) {
    const response = await visitor.goto(BASE + route, { waitUntil: 'domcontentloaded' })
    await visitor.waitForTimeout(500)
    const h1 = await visitor.locator('h1').count()
    check(`线上访客 ${route}`, response?.status() === 200 && h1 === 1, `status=${response?.status()} h1=${h1}`)
  }
  await visitor.close()
  check('线上 L3 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  if (aboutChanged && originalTitle !== '') {
    await api('/admin/settings', { method: 'PUT', body: JSON.stringify({ 'about.who.title': originalTitle }) })
  }
  if (productId) await api('/products/' + productId, { method: 'DELETE' })
  if (salesId) await api('/admin/users/' + salesId, { method: 'DELETE' })
  await browser.close()
  const afterProducts = (await api('/products/admin/list')).body || []
  const afterSettings = (await api('/admin/settings')).body || {}
  const afterUsers = (await api('/admin/users')).body || []
  check('临时产品已清理', !afterProducts.some((item) => item.id === productId))
  check('临时账号已清理', !afterUsers.some((item) => item.id === salesId))
  check('About 文案无残留', afterSettings['about.who.title'] === originalTitle, afterSettings['about.who.title'])
  console.log(`\n==== 线上 L3: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
