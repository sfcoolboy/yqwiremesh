import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const SITE = process.env.SITE_BASE || BASE
let pass = 0, fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
async function apiJson(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, text }
}
const login = async (u, p) => (await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: u, password: p }) })).data?.token || ''

const adminToken = await login('admin', 'admin123')
if (!adminToken) { console.error('admin login failed'); process.exit(1) }

const originalContact = (await apiJson('/admin/page-content/contact', {}, adminToken)).data || {}
const originalDetail = (await apiJson('/admin/categories/1/detail-config', {}, adminToken)).data || {}
const visibleKeys = ['contact.banner.visible', 'contact.direct.visible', 'contact.form.visible', 'contact.protecting.visible']
const homeKeys = ['home.block.hero.visible', 'home.block.stats.visible', 'home.block.featured.visible', 'home.block.applications.visible', 'home.block.about.visible', 'home.block.news.visible', 'home.block.factory.visible', 'home.block.partners.visible']
const homeBlocks = ['hero', 'stats', 'featured', 'applications', 'about', 'news', 'factory', 'partners']
let tempRoleIds = []
let tempUserIds = []

const restoreContact = async () => {
  const payload = {}
  for (const k of visibleKeys) payload[k] = originalContact[k] === 'false' ? 'false' : 'true'
  await apiJson('/admin/page-content/contact', { method: 'PUT', body: JSON.stringify(payload) }, adminToken)
}
const restoreHome = async () => {
  for (const b of homeBlocks) {
    await apiJson('/admin/page-content/home/' + b, { method: 'PUT', body: JSON.stringify({ ['home.block.' + b + '.visible']: 'true' }) }, adminToken)
  }
}
const restoreDetail = async () => {
  await apiJson('/admin/categories/1/detail-config', { method: 'PUT', body: JSON.stringify({
    processSteps: originalDetail.processSteps || [],
    packingItems: originalDetail.packingItems || [],
    installationFaqs: originalDetail.installationFaqs || [],
    processEnabled: originalDetail.processEnabled !== false,
    packingEnabled: originalDetail.packingEnabled !== false,
    installationEnabled: originalDetail.installationEnabled !== false,
  }) }, adminToken)
}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })

  // Contact switches UI + API + front
  await page.goto(BASE + '/admin/page-config/contact', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 20000 })
  check('Contact 后台 4 个前台显示开关', (await page.locator('.group-visible-switch').count()) === 4)
  const contactOff = Object.fromEntries(visibleKeys.map((k) => [k, 'false']))
  const cPut = await apiJson('/admin/page-content/contact', { method: 'PUT', body: JSON.stringify(contactOff) }, adminToken)
  check('Contact 开关保存 200', cPut.status === 200, String(cPut.status))
  const cPub = (await apiJson('/settings/public?probe=' + Date.now())).data || {}
  check('Contact 公开接口开关=false', visibleKeys.every((k) => cPub[k] === 'false'), visibleKeys.map((k) => cPub[k]).join(','))
  await page.goto(SITE + '/contact', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const cHidden = await page.evaluate(() => ({
    banner: document.querySelectorAll('.contact-banner').length,
    direct: document.querySelectorAll('.contact-info').length,
    form: document.querySelectorAll('.contact-right').length,
    protecting: document.querySelectorAll('.page_project').length,
    wrap: document.querySelectorAll('.contact-form-section').length,
    crumb: document.querySelectorAll('.contact-breadcrumb').length,
    h1: document.querySelectorAll('h1').length,
    subscribe: document.body.innerText.includes('Subscribe to Our Newsletter'),
  }))
  check('Contact 4 模块关闭后不渲染且无空壳', cHidden.banner + cHidden.direct + cHidden.form + cHidden.protecting + cHidden.wrap === 0, JSON.stringify(cHidden))
  check('Contact 关闭后 H1=1 面包屑仍在 页脚 Subscribe 仍在', cHidden.h1 === 1 && cHidden.crumb === 1 && cHidden.subscribe, JSON.stringify(cHidden))
  await restoreContact()
  await page.goto(SITE + '/contact', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.contact-banner', { timeout: 15000 })
  check('Contact 恢复后模块显示', (await page.locator('.contact-form-section').count()) === 1 && (await page.locator('.page_project').count()) === 1)

  // Home switches UI + API + front
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.block-tab', { timeout: 20000 })
  check('首页配置 10 个区块（含 Header 第 1 区块无开关）', (await page.locator('.block-tab').count()) === 10 && (await page.locator('.block-tab').first().innerText()).includes('Header 与询单占位') && (await page.locator('.block-visible-switch').count()) === 0)
  for (let i = 1; i <= 8; i++) {
    await page.locator('.block-tab').nth(i).click()
    await page.waitForTimeout(150)
    if ((await page.locator('.block-visible-switch').count()) !== 1) check('首页页签有开关 #' + i, false)
  }
  for (const b of homeBlocks) {
    const res = await apiJson('/admin/page-content/home/' + b, { method: 'PUT', body: JSON.stringify({ ['home.block.' + b + '.visible']: 'false' }) }, adminToken)
    if (res.status !== 200) check('首页开关保存 ' + b, false, String(res.status))
  }
  const hPub = (await apiJson('/settings/public?probe=' + Date.now())).data || {}
  check('首页 8 个开关=false', homeKeys.every((k) => hPub[k] === 'false'), homeKeys.map((k) => hPub[k]).join(','))
  await page.goto(SITE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const hHidden = await page.evaluate(() => ({
    hero: document.querySelectorAll('.hero').length, stats: document.querySelectorAll('.stats-band').length,
    featured: document.querySelectorAll('.featured-band').length, app: document.querySelectorAll('.applications-band').length,
    about: document.querySelectorAll('.about-band').length, news: document.querySelectorAll('.news-band').length + document.querySelectorAll('.home-news-band').length,
    factory: document.querySelectorAll('.factory-band').length, partners: document.querySelectorAll('.partners-band').length,
    h1: document.querySelectorAll('h1').length, subscribe: document.body.innerText.includes('Subscribe to Our Newsletter'),
  }))
  check('首页 8 区块关闭后不渲染', hHidden.hero + hHidden.stats + hHidden.featured + hHidden.app + hHidden.about + hHidden.news + hHidden.factory + hHidden.partners === 0, JSON.stringify(hHidden))
  check('首页 hero 关闭后 H1=1 且 Subscribe 仍在', hHidden.h1 === 1 && hHidden.subscribe, JSON.stringify(hHidden))
  await restoreHome()
  await page.goto(SITE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.hero', { timeout: 15000 })
  check('首页恢复后 hero/news 返回', (await page.locator('.hero').count()) === 1 && (await page.locator('.home-news-band').count()) === 1)

  // Detail config entry + switches
  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-table', { timeout: 20000 })
  check('产品管理无详情配置按钮', (await page.locator('.a-table button', { hasText: '详情配置' }).count()) === 0)
  const productEditResp = await page.goto(BASE + '/admin/products/1', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 20000 })
  check('产品编辑页无详情配置按钮', productEditResp?.status() === 200 && (await page.locator('button', { hasText: '详情配置' }).count()) === 0)
  await page.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-table', { timeout: 20000 })
  await page.locator('.a-table tbody button', { hasText: '详情配置' }).first().waitFor({ timeout: 15000 })
  const productRows = await page.locator('.a-table tbody tr').filter({ has: page.locator('td') }).count()
  check('类目管理产品行全部有详情配置按钮', productRows > 0 && (await page.locator('.a-table tbody button', { hasText: '详情配置' }).count()) === productRows, `rows=${productRows} buttons=${await page.locator('.a-table tbody button', { hasText: '详情配置' }).count()}`)
  await page.locator('.cat-tab', { hasText: '新闻类目' }).click()
  await page.waitForTimeout(600)
  check('新闻类目无详情配置按钮', (await page.locator('.a-table tbody button', { hasText: '详情配置' }).count()) === 0)
  await page.locator('.cat-tab', { hasText: '产品类目' }).click()
  await page.waitForTimeout(600)
  await page.locator('.a-table tbody button', { hasText: '详情配置' }).first().click()
  await page.waitForURL('**/detail-config', { timeout: 15000 })
  await page.waitForSelector('.detail-visible-switch', { timeout: 20000 })
  check('详情配置页面 3 个显示开关', (await page.locator('.detail-visible-switch').count()) === 3)
  check('详情配置返回按钮为返回类目管理', (await page.locator('.a-page-head button', { hasText: '返回类目管理' }).count()) === 1)
  const sampleItem = { imageUrl: '/uploads/01f00e92-ee69-4cce-bc2e-21b48093a68c.png', title: 'Req49Sample', description: 'sample' }
  const sampleDetail = {
    processSteps: [sampleItem], packingItems: [sampleItem], installationFaqs: [{ question: 'Req49Q', answer: 'Req49A' }],
    processEnabled: true, packingEnabled: true, installationEnabled: true,
  }
  await apiJson('/admin/categories/1/detail-config', { method: 'PUT', body: JSON.stringify(sampleDetail) }, adminToken)
  // reload to see flags and sample data
  await page.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-table', { timeout: 20000 })
  await page.locator('.a-table tbody button', { hasText: '详情配置' }).first().click()
  await page.waitForURL('**/detail-config', { timeout: 15000 })
  await page.waitForSelector('.detail-visible-switch', { timeout: 20000 })
  await page.goto(SITE + '/products/steel-grating/hot-dip-galvanized-steel-grating', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  const pdAll = await page.evaluate(() => ({ proc: document.querySelectorAll('.process-section').length, pack: document.querySelectorAll('.packing-section').length, faq: document.querySelectorAll('.installation-section').length }))
  check('前台详情 3 模块默认开启时均渲染', pdAll.proc === 1 && pdAll.pack === 1 && pdAll.faq === 1, JSON.stringify(pdAll))
  await page.goto(BASE + '/admin/categories/1/detail-config', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.detail-visible-switch', { timeout: 20000 })
  await page.waitForTimeout(500)
  // turn off process via UI and save
  await page.locator('.detail-visible-switch input').first().uncheck()
  await page.locator('.a-sticky-actions button', { hasText: '保存配置' }).click()
  await page.waitForSelector('.a-success-text', { timeout: 15000 })
  const detailAfter = (await apiJson('/admin/categories/1/detail-config', {}, adminToken)).data || {}
  check('详情配置 processEnabled=false 已保存', detailAfter.processEnabled === false)
  await page.goto(SITE + '/products/steel-grating/hot-dip-galvanized-steel-grating', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  const pd = await page.evaluate(() => ({
    proc: document.querySelectorAll('.process-section').length,
    pack: document.querySelectorAll('.packing-section').length,
    faq: document.querySelectorAll('.installation-section').length,
  }))
  check('前台详情流程关闭时不渲染，其余仍在', pd.proc === 0 && pd.pack === 1 && pd.faq === 1, JSON.stringify(pd))
  await apiJson('/admin/categories/1/detail-config', { method: 'PUT', body: JSON.stringify(sampleDetail) }, adminToken)
  await page.goto(SITE + '/products/steel-grating/hot-dip-galvanized-steel-grating', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  check('前台详情恢复后流程返回', (await page.locator('.process-section').count()) === 1)
  await restoreDetail()
  await page.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-table', { timeout: 20000 })
  await page.locator('.a-table tbody button', { hasText: '详情配置' }).first().click()
  await page.waitForURL('**/detail-config', { timeout: 15000 })
  await page.waitForSelector('.detail-visible-switch', { timeout: 20000 })
  await page.locator('.a-page-head button', { hasText: '返回类目管理' }).click()
  await page.waitForURL('**/admin/categories', { timeout: 10000 })
  check('返回类目管理跳转正确', page.url().includes('/admin/categories'))

  // Detail permissions: new permission separated
  const ts = String(Date.now()).slice(-6)
  const mkRoleUser = async (suffix, perms) => {
    const roleCode = 'R49_' + suffix + ts
    const roleRes = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: 'REQ49-' + suffix + ts, roleCode, description: 'req49 temp', active: true, permissions: perms, dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
    const roleId = roleRes.data?.id || 0
    if (roleId) tempRoleIds.push(roleId)
    const username = 'r49' + suffix.toLowerCase() + ts
    const userRes = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username, displayName: 'R49 ' + suffix, employeeNumber: '', workEmail: '', role: roleCode, roleId, password: 'Test@123456', active: true }) }, adminToken)
    const userId = userRes.data?.id || 0
    if (userId) tempUserIds.push(userId)
    return await login(username, 'Test@123456')
  }
  const tokDetailOnly = await mkRoleUser('DO', ['dashboard.view', 'category.view', 'category.detailConfig'])
  const tokEditOnly = await mkRoleUser('EO', ['dashboard.view', 'category.view', 'category.edit'])
  const tokProduct = await mkRoleUser('PR', ['dashboard.view', 'product.view', 'product.edit'])
  check('权限：详情配置独占角色 GET/PUT 200', tokDetailOnly && (await apiJson('/admin/categories/1/detail-config', {}, tokDetailOnly)).status === 200 && (await apiJson('/admin/categories/1/detail-config', { method: 'PUT', body: JSON.stringify({ processSteps: originalDetail.processSteps || [], packingItems: originalDetail.packingItems || [], installationFaqs: originalDetail.installationFaqs || [], processEnabled: true, packingEnabled: true, installationEnabled: true }) }, tokDetailOnly)).status === 200)
  check('权限：仅编辑类目无 detailConfig 时 GET 403', tokEditOnly && (await apiJson('/admin/categories/1/detail-config', {}, tokEditOnly)).status === 403)
  check('权限：仅产品权限无法访问详情配置 403', tokProduct && (await apiJson('/admin/categories/1/detail-config', {}, tokProduct)).status === 403)
  const perms = await apiJson('/admin/roles/permissions', {}, adminToken)
  const permItem = Array.isArray(perms.data) ? perms.data.find((p) => p.permissionCode === 'category.detailConfig') : null
  check('权限管理存在独立详情配置权限项', Boolean(permItem && permItem.parentCode === 'category.view' && permItem.active), JSON.stringify(permItem))
  check('无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('执行异常', false, e.message)
} finally {
  await browser.close()
  try { await restoreContact() } catch {}
  try { await restoreHome() } catch {}
  try { await restoreDetail() } catch {}
  for (const id of tempUserIds) { try { await apiJson('/admin/users/' + id, { method: 'DELETE' }, adminToken) } catch {} }
  for (const id of tempRoleIds) { try { await apiJson('/admin/roles/' + id, { method: 'DELETE' }, adminToken) } catch {} }
  const cPub = (await apiJson('/settings/public?probe=' + Date.now())).data || {}
  check('finally Contact 开关恢复 true', visibleKeys.every((k) => cPub[k] !== 'false'))
  check('finally 首页开关恢复 true', homeKeys.every((k) => cPub[k] !== 'false'))
  const dAfter = (await apiJson('/admin/categories/1/detail-config', {}, adminToken)).data || {}
  check('finally 详情配置恢复', dAfter.processEnabled !== false && dAfter.packingEnabled !== false && dAfter.installationEnabled !== false)
  console.log(`\n==== REQ49 扩展本地汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
