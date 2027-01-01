import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()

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
  body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD })
})).json()
if (!login.token) {
  console.error('admin login failed', JSON.stringify(login).slice(0, 200))
  process.exit(1)
}
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path, options = {}) => {
  let last = { status: 0, body: null }
  for (let i = 0; i < 8; i++) {
    try {
      const response = await fetch(API + path, { ...options, headers: { ...headers, ...(options.headers || {}) } })
      const text = await response.text()
      const isHtml = text.trimStart().startsWith('<')
      if (isHtml || response.status >= 500 || response.status === 0) {
        last = { status: response.status, body: null }
        console.log(`api retry ${i + 1} ${path} status=${response.status} html=${isHtml}`)
        await new Promise((r) => setTimeout(r, 5000))
        continue
      }
      return { status: response.status, body: text ? JSON.parse(text) : null }
    } catch (e) {
      last = { status: 0, body: null }
      console.log(`api retry ${i + 1} ${path} err=${e.message.split('\n')[0]}`)
      await new Promise((r) => setTimeout(r, 5000))
    }
  }
  return last
}

const categories = (await api('/categories/admin/list/PRODUCT')).body || []
const products = (await api('/products/admin/list')).body || []
const target = products.find((item) => item.status === 'PUBLISHED' && item.slug && item.id === 1) || products.find((item) => item.status === 'PUBLISHED' && item.slug)
const categorySlug = (categories.find((item) => item.id === target?.categoryId)?.slug) || categories[0]?.slug
const originalContent = target?.contentHtml || ''
const testContent = '<h2>REQ-RTE L3</h2><table><tbody><tr><th><p>Item</p></th><th><p>Value</p></th><th><p>Note</p></th></tr><tr><td><p>Material</p></td><td><p>Q235</p></td><td><p>-</p></td></tr></tbody></table>'
check('选取既有已发布产品', Boolean(target?.id), String(target?.id))

const roles = (await api('/admin/users/role-options')).body || []
const salesRole = roles.find((role) => role.roleCode === 'SALES')
const salesUser = 'req_rte_sales_' + STAMP
let salesId = null
if (salesRole) {
  const user = await api('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      username: salesUser,
      displayName: 'REQ-RTE 业务员',
      employeeNumber: '',
      workEmail: 'req-rte-' + STAMP + '@example.com',
      roleId: salesRole.id,
      password: 'admin123',
      active: true
    })
  })
  salesId = user.body?.id || null
}
check('创建临时 SALES 账号', Boolean(salesId), String(salesId))

const beforeAbout = (await api('/admin/settings')).body || {}
const originalTitle = beforeAbout['about.page.brand.desc'] || ''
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
let productRestored = false
try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  if (target) {
    await page.goto(BASE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-prosemirror', { timeout: 30000 })
    await page.waitForTimeout(1200)

    await page.locator('.rte-toolbar button[title="HTML 源码"]').click()
    await page.locator('.rte-source textarea').fill(testContent)
    await page.locator('.rte-source-actions button', { hasText: '应用源码' }).click()
    await page.waitForTimeout(400)
    await page.locator('.rte-prosemirror table').first().scrollIntoViewIfNeeded()

    await page.locator('.rte-prosemirror td').first().click()
    await page.locator('.rte-toolbar button[title="表格"]').click()
    await page.waitForTimeout(300)
    await page.locator('select[aria-label="背景作用范围"]').selectOption('cell')
    await page.locator('.rte-swatch[title^="浅黄"]').click()
    await page.waitForTimeout(200)
    await page.locator('input[aria-label="行高"]').fill('80')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.waitForTimeout(200)

    await page.locator('.rte-prosemirror td').first().click()
    await page.locator('.rte-prosemirror th').first().scrollIntoViewIfNeeded()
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
    await page.locator('.a-sticky-actions button.a-btn-primary').click()
    await page.waitForTimeout(3500)

    const savedProduct = ((await api('/products/admin/list')).body || []).find((item) => item.id === target.id)
    const html = savedProduct?.contentHtml || ''
    check('线上保存背景与行高', html.includes('background-color') && html.includes('height: 80px'), html.slice(0, 140))
    check('线上保存列宽', html.includes('data-colwidth') || /width="\d+"/.test(html), '')

    await page.goto(BASE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-prosemirror table', { timeout: 30000 })
    await page.waitForTimeout(1200)
    const cellColor = await page.locator('.rte-prosemirror td').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    const rowStyle = await page.locator('.rte-prosemirror tr').nth(1).evaluate((el) => el.getAttribute('style') || '')
    const widths = await page.locator('.rte-prosemirror tr').nth(1).locator('td').evaluateAll((list) => list.map((el) => Math.round(el.getBoundingClientRect().width)))
    check('线上读回背景渲染', cellColor === 'rgb(255, 243, 191)', cellColor)
    check('线上读回行高渲染', /height:\s*80px/.test(rowStyle), rowStyle)
    check('线上读回列宽渲染', widths.length === 3 && widths[0] - widths[1] >= 30, widths.join(','))

    await page.locator('.rte-toolbar button[title="HTML 源码"]').click()
    await page.locator('.rte-source textarea').fill(originalContent)
    await page.locator('.rte-source-actions button', { hasText: '应用源码' }).click()
    await page.waitForTimeout(400)
    await page.locator('.a-sticky-actions button.a-btn-primary').click()
    await page.waitForTimeout(3500)
    await api('/products/' + target.id, { method: 'PUT', body: JSON.stringify({ contentHtml: originalContent }) })
    const restoredProduct = ((await api('/products/admin/list')).body || []).find((item) => item.id === target.id)
    check('原产品正文已恢复', (restoredProduct?.contentHtml || '') === originalContent, String((restoredProduct?.contentHtml || '').length))
    productRestored = (restoredProduct?.contentHtml || '') === originalContent
  }

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 30000 })
  await page.waitForTimeout(1000)
  const field = page.locator('.field-group', { hasText: '公司介绍（Brand）' }).locator('label.a-field', { hasText: '正文' }).locator('textarea').first()
  await field.fill(testTitle)
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await page.waitForTimeout(800)
  aboutChanged = true
  const changed = (await api('/admin/settings')).body || {}
  check('线上 About 保存成功', changed['about.page.brand.desc'] === testTitle, String(changed['about.page.brand.desc']).slice(0, 40))

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  await page.locator('nav[aria-label="Primary"] a', { hasText: 'About Us' }).first().click()
  const titleShown = await page.waitForFunction(
    (text) => document.body && document.body.innerText.includes(text),
    testTitle,
    { timeout: 20000 }
  ).then(() => true).catch(() => false)
  check('线上前台 About 显示新标题', titleShown)

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 30000 })
  await page.waitForTimeout(1000)
  const restoreField = page.locator('.field-group', { hasText: '公司介绍（Brand）' }).locator('label.a-field', { hasText: '正文' }).locator('textarea').first()
  await restoreField.fill(originalTitle)
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 }).catch(() => {})
  let restored = {}
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await page.waitForTimeout(1200)
    restored = (await api('/admin/settings')).body || {}
    if (restored['about.page.brand.desc'] === originalTitle) break
  }
  check('线上 About 已恢复原值', restored['about.page.brand.desc'] === originalTitle, String(restored['about.page.brand.desc']).slice(0, 40))
  aboutChanged = restored['about.page.brand.desc'] !== originalTitle

  if (salesId) {
    const salesPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await salesPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await salesPage.fill('input[autocomplete="username"]', salesUser)
    await salesPage.fill('input[autocomplete="current-password"]', 'admin123')
    await salesPage.click('.a-login-form .a-btn-primary')
    await salesPage.waitForURL('**/admin/dashboard', { timeout: 30000 })
    const salesMenu = await salesPage.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
    check('线上 SALES 无用户管理', !salesMenu.includes('用户管理'), salesMenu.replace(/\s+/g, ' ').slice(0, 80))
    check('线上 SALES 无首页配置', !salesMenu.includes('首页配置'))
    await salesPage.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
    await salesPage.waitForTimeout(1200)
    check('线上 SALES 无法进入 About 配置', !salesPage.url().includes('/admin/page-config/about'), salesPage.url())
    await salesPage.goto(BASE + '/admin/users', { waitUntil: 'domcontentloaded' })
    await salesPage.waitForTimeout(1000)
    check('线上 SALES 无法进入用户管理', !salesPage.url().endsWith('/admin/users'), salesPage.url())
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
    await api('/admin/settings', { method: 'PUT', body: JSON.stringify({ 'about.page.brand.desc': originalTitle }) })
  }
  if (!productRestored && target) {
    await api('/products/' + target.id, { method: 'PUT', body: JSON.stringify({ contentHtml: originalContent }) })
  }
  if (salesId) await api('/admin/users/' + salesId, { method: 'DELETE' })
  await browser.close()
  const afterSettings = (await api('/admin/settings')).body || {}
  const afterUsers = (await api('/admin/users')).body || []
  const afterProducts = (await api('/products/admin/list')).body || []
  const restoredProduct = afterProducts.find((item) => item.id === target?.id)
  check('临时账号已清理', !afterUsers.some((item) => item.id === salesId))
  check('About 文案无残留', afterSettings['about.page.brand.desc'] === originalTitle, String(afterSettings['about.page.brand.desc']).slice(0, 40))
  check('产品正文无残留', (restoredProduct?.contentHtml || '') === originalContent)
  console.log(`\n==== 线上 L3: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}



