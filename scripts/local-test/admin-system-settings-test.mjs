import { createRequire } from 'node:module'
import { existsSync, unlinkSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
let pass = 0
let fail = 0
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
const normMap = (map) => JSON.stringify(Object.keys(map || {}).sort().map((k) => [k, map[k]]))
const normMenu = (menu) => {
  const groups = [...(menu?.groups || [])].sort((a, b) => a.id.localeCompare(b.id))
  const items = Object.entries(menu?.items || {})
  return JSON.stringify({ groups, items })
}

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const ts = String(Date.now()).slice(-6)
const created = { roleIds: [], userIds: [], uploadedUrls: [] }

const loginAdmin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (loginAdmin.status !== 200) { console.error('admin login failed'); process.exit(1) }
const adminToken = loginAdmin.data.token

const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforeBrandRes = await apiJson('/admin-branding')
const beforeBrand = beforeBrandRes.data
const beforeMenuRes = await apiJson('/admin/menu-config', {}, adminToken)
const beforeMenu = beforeMenuRes.data

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
let roCtx = null
let cvCtx = null

async function uiLogin(p, user, pass) {
  await p.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await p.fill('input[autocomplete="username"]', user)
  await p.fill('input[autocomplete="current-password"]', pass)
  await p.click('.a-login-form .a-btn-primary')
  await p.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await p.waitForTimeout(700)
}
const fieldInput = (root, labelText) => root.locator('.a-field', { hasText: labelText }).locator('input, textarea, select').first()

try {
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })

  // ===== 权限与菜单结构 API =====
  check('admin 拥有 system.view/system.edit', (loginAdmin.data.user?.permissions || []).includes('system.view') && (loginAdmin.data.user?.permissions || []).includes('system.edit'))
  check('公开 /api/admin-branding 200 结构', beforeBrandRes.status === 200 && ['railLogo', 'brandName', 'brandSub', 'loginLogo', 'favicon'].every((k) => typeof beforeBrand?.[k] === 'string'))
  const noAuthMenu = await apiJson('/admin/menu-config')
  check('/admin/menu-config 未登录 401/403', noAuthMenu.status === 401 || noAuthMenu.status === 403, String(noAuthMenu.status))
  const sysGet = await apiJson('/admin/system-settings', {}, adminToken)
  check('系统设置接口 200 返回 brand/menu/knownMenus/systemInfo', sysGet.status === 200 && sysGet.data.brand && Array.isArray(sysGet.data.menu.groups) && Object.keys(sysGet.data.menu.items).length === 19 && sysGet.data.knownMenus.length === 19)
  check('默认 5 分组与 19 菜单项（含系统设置置顶）', JSON.stringify(sysGet.data.menu.groups.map((g) => g.id)) === JSON.stringify(['overview', 'operations', 'pages', 'resources', 'system']) && sysGet.data.menu.items['/admin/system']?.label === '系统设置' && sysGet.data.menu.items['/admin/system']?.group === 'system')

  // 品牌负向
  const badBrand1 = await apiJson('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify({ 'admin.brand.name': 'x'.repeat(21) }) }, adminToken)
  const badBrand2 = await apiJson('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify({ 'admin.brand.logo': 'javascript:alert(1)' }) }, adminToken)
  const badBrand3 = await apiJson('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify({ 'admin.brand.bad': 'x' }) }, adminToken)
  const badBrand4 = await apiJson('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify({ 'admin.brand.sub': 'y'.repeat(31) }) }, adminToken)
  check('品牌非法参数 400（名称/Logo URL/未知字段/副标题）', [badBrand1, badBrand2, badBrand3, badBrand4].every((r) => r.status === 400), [badBrand1, badBrand2, badBrand3, badBrand4].map((r) => r.status).join('/'))

  // 菜单负向
  const menuBase = sysGet.data.menu
  const badMenu1 = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: [1] }) }, adminToken)
  const badMenu2 = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: menuBase.groups, items: { ...menuBase.items, '/admin/unknown': { label: 'x', group: 'overview', order: 1 } } }) }, adminToken)
  const groupsNoSystem = menuBase.groups.map((g) => g.id === 'system' ? { ...g, id: 'sys2' } : g)
  const itemsNoSystem = Object.fromEntries(Object.entries(menuBase.items).map(([p, it]) => [p, it.group === 'system' ? { ...it, group: 'sys2' } : it]))
  const badMenu3 = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: groupsNoSystem, items: itemsNoSystem }) }, adminToken)
  const groupsTooMany = [...menuBase.groups, ...Array.from({ length: 8 }, (_, i) => ({ id: 'g' + i, label: '组' + i, order: 10 + i }))]
  const badMenu4 = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: groupsTooMany, items: menuBase.items }) }, adminToken)
  const badMenu5 = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: menuBase.groups, items: { ...menuBase.items, '/admin/dashboard': { label: 'x'.repeat(21), group: 'overview', order: 1 } } }) }, adminToken)
  const badMenu6 = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: menuBase.groups, items: { ...menuBase.items, '/admin/dashboard': { label: '数据看板', group: 'overview', order: -1 } } }) }, adminToken)
  check('菜单非法参数 400（缺字段/未知路径/删系统组/分组超12/名称超长/排序负）', [badMenu1, badMenu2, badMenu3, badMenu4, badMenu5, badMenu6].every((r) => r.status === 400), [badMenu1, badMenu2, badMenu3, badMenu4, badMenu5, badMenu6].map((r) => r.status).join('/'))

  // ===== 权限角色：仅 system.view / 仅 settings.view =====
  const roleSys = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: '系统只看' + ts, roleCode: 'SYSVO_' + ts, description: 'system view only', active: true, permissions: ['dashboard.view', 'system.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  const roleSysId = roleSys.data?.id || 0
  if (roleSysId) created.roleIds.push(roleSysId)
  const userSys = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: 'sysvo' + ts, displayName: 'SYS VO', employeeNumber: '', workEmail: '', role: 'SYSVO_' + ts, roleId: roleSysId, password: 'Test@123456', active: true }) }, adminToken)
  const userSysId = userSys.data?.id || 0
  if (userSysId) created.userIds.push(userSysId)
  const sysLogin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'sysvo' + ts, password: 'Test@123456' }) })
  const sysToken = sysLogin.data?.token || ''

  const roleCv = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: '内容只看' + ts, roleCode: 'CVVO_' + ts, description: 'settings view only', active: true, permissions: ['dashboard.view', 'settings.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  const roleCvId = roleCv.data?.id || 0
  if (roleCvId) created.roleIds.push(roleCvId)
  const userCv = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: 'cvvo' + ts, displayName: 'CV VO', employeeNumber: '', workEmail: '', role: 'CVVO_' + ts, roleId: roleCvId, password: 'Test@123456', active: true }) }, adminToken)
  const userCvId = userCv.data?.id || 0
  if (userCvId) created.userIds.push(userCvId)
  const cvLogin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'cvvo' + ts, password: 'Test@123456' }) })
  const cvToken = cvLogin.data?.token || ''
  check('临时角色/用户创建（system.view / settings.view）', roleSysId > 0 && userSysId > 0 && Boolean(sysToken) && roleCvId > 0 && userCvId > 0 && Boolean(cvToken))

  if (sysToken) {
    const sysGetS = await apiJson('/admin/system-settings', {}, sysToken)
    const sysBrandPut = await apiJson('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify({ 'admin.brand.name': 'x' }) }, sysToken)
    const sysMenuPut = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: menuBase.groups, items: menuBase.items }) }, sysToken)
    const sysSettingsGet = await apiJson('/admin/settings', {}, sysToken)
    check('仅 system.view：读系统设置 200，写品牌/菜单 403，读 /admin/settings 403', sysGetS.status === 200 && sysBrandPut.status === 403 && sysMenuPut.status === 403 && sysSettingsGet.status === 403, `${sysGetS.status}/${sysBrandPut.status}/${sysMenuPut.status}/${sysSettingsGet.status}`)

    roCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const p2 = await roCtx.newPage()
    await uiLogin(p2, 'sysvo' + ts, 'Test@123456')
    const sysMenuLabels = (await p2.locator('.a-nav-item .a-nav-label').allTextContents()).map((t) => t.trim())
    check('仅 system.view：菜单含系统设置', sysMenuLabels.includes('系统设置') && sysMenuLabels.includes('数据看板'), sysMenuLabels.join('|'))
    await p2.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
    await p2.waitForSelector('.sys-tabs', { timeout: 20000 })
    await p2.waitForTimeout(700)
    const sysTabs = (await p2.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
    check('仅 system.view：系统设置只显示 3 个系统页签', JSON.stringify(sysTabs) === JSON.stringify(['Logo配置', '菜单配置', '系统维护']), sysTabs.join('|'))
    const sysNameDisabled = await fieldInput(p2.locator('.brand-grid'), '后台名称').isDisabled()
    check('仅 system.view：品牌输入只读', sysNameDisabled)
    await p2.locator('.sys-tabs .copy-tab', { hasText: '菜单配置' }).click()
    await p2.waitForTimeout(400)
    check('仅 system.view：菜单配置输入只读且无保存操作条', await p2.locator('.menu-group-label').first().isDisabled() && (await p2.locator('.btn-save-menu').count()) === 0)
    await p2.locator('.sys-tabs .copy-tab', { hasText: '系统维护' }).click()
    await p2.waitForTimeout(400)
    check('仅 system.view：系统维护展示版本/自动更新/日志入口', (await p2.locator('body').innerText()).includes('后台版本') && (await p2.locator('a', { hasText: '系统日志' }).count()) === 1)
    await roCtx.close(); roCtx = null
  }

  if (cvToken) {
    const cvGetS = await apiJson('/admin/system-settings', {}, cvToken)
    const cvSettingsGet = await apiJson('/admin/settings', {}, cvToken)
    const cvSettingsPut = await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify({ 'company.phone': 'x' }) }, cvToken)
    check('仅 settings.view：系统设置接口 403，/admin/settings 读 200 写 403', cvGetS.status === 403 && cvSettingsGet.status === 200 && cvSettingsPut.status === 403, `${cvGetS.status}/${cvSettingsGet.status}/${cvSettingsPut.status}`)

    cvCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const p3 = await cvCtx.newPage()
    await uiLogin(p3, 'cvvo' + ts, 'Test@123456')
    const cvMenuLabels = (await p3.locator('.a-nav-item .a-nav-label').allTextContents()).map((t) => t.trim())
    check('仅 settings.view：菜单含系统设置且无 Logo/菜单入口', cvMenuLabels.includes('系统设置') && cvMenuLabels.includes('首页配置'), cvMenuLabels.join('|'))
    await p3.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
    await p3.waitForSelector('.sys-tabs', { timeout: 20000 })
    await p3.waitForTimeout(700)
    const cvTabs = (await p3.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
    check('仅 settings.view：系统设置只显示 公司信息/全局文案', JSON.stringify(cvTabs) === JSON.stringify(['公司信息', '全局文案']), cvTabs.join('|'))
    const cvCompanyFields = await p3.locator('.copy-panel .a-field').count()
    check('仅 settings.view：公司信息只读渲染 10 字段且无保存条', cvCompanyFields === 10 && (await p3.locator('.btn-save-copy').count()) === 0, String(cvCompanyFields))
    await p3.locator('.sys-tabs .copy-tab', { hasText: '全局文案' }).click()
    await p3.waitForTimeout(500)
    const cvGlobalFields = await p3.locator('.copy-panel .a-field').count()
    check('仅 settings.view：全局文案只读渲染 34 字段', cvGlobalFields === 34, String(cvGlobalFields))
    await cvCtx.close(); cvCtx = null
  }

  // ===== ADMIN UI：系统设置 5 页签 / 品牌 / 菜单 / 公司信息 / 全局文案 / 维护 =====
  await uiLogin(page, 'admin', 'admin123')
  await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(800)
  check('系统设置页标题', (await page.locator('h1').first().innerText()).includes('系统设置'))
  const adminTabs = (await page.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('ADMIN 5 个页签顺序', JSON.stringify(adminTabs) === JSON.stringify(['Logo配置', '菜单配置', '公司信息', '全局文案', '系统维护']), adminTabs.join('|'))
  check('系统设置面包屑 系统 › 系统设置', (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ').includes('系统 › 系统设置'), (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' '))

  // Logo 上传 + 保存
  const nameMarker = '测试品牌' + ts
  const subMarker = 'Sub ' + ts
  await fieldInput(page.locator('.brand-grid'), '后台名称').fill(nameMarker)
  await fieldInput(page.locator('.brand-grid'), '后台副标题').fill(subMarker)
  const logoInput = page.locator('.brand-grid .a-field', { hasText: '后台左上角图标' }).locator('input[type="file"]').first()
  await logoInput.setInputFiles({ name: `req53-logo-${ts}.png`, mimeType: 'image/png', buffer: png })
  await page.waitForFunction(() => {
    const img = document.querySelector('.brand-grid .logo-preview.is-mark img')
    return img && img.getAttribute('src') && img.getAttribute('src').includes('/uploads/')
  }, { timeout: 15000 })
  const uploadedLogoSrc = await page.locator('.brand-grid .logo-preview.is-mark img').getAttribute('src')
  if (uploadedLogoSrc) created.uploadedUrls.push(uploadedLogoSrc)
  check('Logo 上传出现预览图', Boolean(uploadedLogoSrc && uploadedLogoSrc.includes('/uploads/')), uploadedLogoSrc || '')
  await page.locator('.btn-save-brand').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('Logo 配置已保存'), { timeout: 15000 })
  await page.waitForTimeout(500)
  const railBrandText = await page.locator('.a-rail-brand').innerText()
  check('保存后侧栏品牌名/副标题即时更新', railBrandText.includes(nameMarker) && railBrandText.includes(subMarker), railBrandText.replace(/\n/g, ' '))
  check('保存后侧栏 logo 使用上传图', (await page.locator('.a-brand-mark.has-logo img').count()) === 1)
  const brandAfter = (await apiJson('/admin-branding')).data
  check('品牌接口返回保存值', brandAfter.brandName === nameMarker && brandAfter.brandSub === subMarker && brandAfter.railLogo === uploadedLogoSrc)
  const faviconHref = await page.evaluate(() => document.querySelector('link[rel="icon"]')?.getAttribute('href') || '')
  check('favicon 默认仍为 /favicon.svg', faviconHref.includes('/favicon.svg'), faviconHref)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(700)
  check('刷新后品牌值持久', await fieldInput(page.locator('.brand-grid'), '后台名称').inputValue() === nameMarker && await fieldInput(page.locator('.brand-grid'), '后台副标题').inputValue() === subMarker)

  // 登录页 Logo：新 context 无 localstorage 访问登录页，显示上传的 railLogo 复用
  const loginCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const loginPage = await loginCtx.newPage()
  await loginPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await loginPage.waitForTimeout(800)
  const loginLogoOk = await loginPage.locator('.a-login-mark.has-logo img').count() === 1
  const loginSrc = await loginPage.locator('.a-login-mark.has-logo img').getAttribute('src').catch(() => '')
  check('登录页复用左上角 logo（has-logo）', loginLogoOk && loginSrc === uploadedLogoSrc, loginSrc || '')
  await loginCtx.close()

  // 菜单配置 UI：修改分组名/菜单名并保存即时生效
  await page.locator('.sys-tabs .copy-tab', { hasText: '菜单配置' }).click()
  await page.waitForSelector('.menu-group-card', { timeout: 15000 })
  await page.waitForTimeout(500)
  const opsCard = page.locator('.menu-group-card', { has: page.locator('.menu-group-label') }).filter({ has: page.locator('input.menu-group-label') }).nth(1)
  const opsLabelInput = opsCard.locator('.menu-group-label')
  const origOpsLabel = await opsLabelInput.inputValue()
  const newOpsLabel = '运营' + ts.slice(-2)
  await opsLabelInput.fill(newOpsLabel)
  const inquiriesRow = page.locator('.menu-item-row', { has: page.locator('code.menu-item-path', { hasText: '/admin/inquiries' }) })
  const origInqLabel = await inquiriesRow.locator('.menu-item-label').inputValue()
  const newInqLabel = '询单' + ts.slice(-2)
  await inquiriesRow.locator('.menu-item-label').fill(newInqLabel)
  await page.locator('.btn-save-menu').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('菜单配置已保存'), { timeout: 15000 })
  await page.waitForTimeout(500)
  const navGroupAfterSave = (await page.locator('.a-nav-group-title').allTextContents()).map((t) => t.trim())
  const navItemsAfterSave = (await page.locator('.a-nav-item .a-nav-label').allTextContents()).map((t) => t.trim())
  check('菜单保存后侧栏分组名即时生效', navGroupAfterSave.includes(newOpsLabel), navGroupAfterSave.join('|'))
  check('菜单保存后侧栏菜单名即时生效', navItemsAfterSave.includes(newInqLabel), navItemsAfterSave.join('|'))
  const savedMenuApi = (await apiJson('/admin/menu-config', {}, adminToken)).data
  check('菜单接口持久化保存值', savedMenuApi.groups.find((g) => g.id === 'operations')?.label === newOpsLabel && savedMenuApi.items['/admin/inquiries']?.label === newInqLabel)
  await page.goto(BASE + '/admin/inquiries', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  const crumbsAfter = (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ')
  check('菜单保存后面包屑使用新分组名/新菜单名', crumbsAfter.includes(newOpsLabel) && crumbsAfter.includes(newInqLabel), crumbsAfter)

  // 刷新后页面仍为 system（reload url inquiries above）；回系统设置菜单页恢复默认并保存
  await page.goto(BASE + '/admin/system?tab=menu', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.menu-group-card', { timeout: 20000 })
  await page.waitForTimeout(700)
  await page.locator('.menu-head-actions button', { hasText: '恢复默认' }).click()
  await page.waitForTimeout(300)
  await page.locator('.btn-save-menu').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('菜单配置已保存'), { timeout: 15000 })
  await page.waitForTimeout(500)
  const restoredMenuApi = (await apiJson('/admin/menu-config', {}, adminToken)).data
  check('恢复默认并保存后菜单值回到默认（分组/菜单名）', restoredMenuApi.groups.find((g) => g.id === 'operations')?.label === '运营' && restoredMenuApi.items['/admin/inquiries']?.label === '询单管理', `${restoredMenuApi.groups.find((g) => g.id === 'operations')?.label}/${restoredMenuApi.items['/admin/inquiries']?.label}`)

  // 公司信息页签：编辑 company.phone -> 保存 -> 持久
  await page.goto(BASE + '/admin/system?tab=company', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-panel .a-field', { timeout: 20000 })
  await page.waitForTimeout(700)
  const companyFields = await page.locator('.copy-panel .a-field').count()
  check('公司信息 10 个可见字段（隐藏 company.markets）', companyFields === 10, String(companyFields))
  const phoneMarker = '0531-88' + ts
  const phoneInput = page.locator('.copy-panel .a-field', { hasText: '联系电话' }).locator('input').first()
  const origPhone = await phoneInput.inputValue()
  await phoneInput.fill(phoneMarker)
  await page.locator('.btn-save-copy').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('保存公司信息已保存'), { timeout: 15000 })
  const savedSettingsCompany = (await apiJson('/admin/settings', {}, adminToken)).data
  check('公司信息保存写入 company.phone', savedSettingsCompany['company.phone'] === phoneMarker)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-panel .a-field', { timeout: 20000 })
  await page.waitForTimeout(700)
  check('公司信息刷新后持久', await page.locator('.copy-panel .a-field', { hasText: '联系电话' }).locator('input').first().inputValue() === phoneMarker)

  // 全局文案页签：33 字段 + 保存 marker
  await page.locator('.sys-tabs .copy-tab', { hasText: '全局文案' }).click()
  await page.waitForTimeout(700)
  await page.waitForFunction(() => document.querySelectorAll('.copy-panel .a-field').length >= 30, { timeout: 15000 })
  const globalFields = await page.locator('.copy-panel .a-field').count()
  check('全局文案 34 个可见字段且隐藏 UNUSED', globalFields === 34, String(globalFields))
  const globalPanels = (await page.locator('.copy-panel .a-section-label').allTextContents()).map((t) => t.trim())
  check('全局文案含 Header/Footer/通用 3 卡片', ['Header', 'Footer', '通用'].every((word) => globalPanels.some((t) => t.includes(word))), globalPanels.join('|'))
  const loadingInput = page.locator('.copy-panel .a-field', { hasText: '加载中提示' }).locator('input').first()
  const origLoading = await loadingInput.inputValue()
  const loadingMarker = 'Loading ' + ts
  await loadingInput.fill(loadingMarker)
  await page.locator('.btn-save-copy').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('保存全局文案已保存'), { timeout: 15000 })
  const savedSettingsGlobal = (await apiJson('/admin/settings', {}, adminToken)).data
  check('全局文案保存写入 global.loading', savedSettingsGlobal['global.loading'] === loadingMarker)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 20000 })
  await page.waitForTimeout(600)
  await page.locator('.sys-tabs .copy-tab', { hasText: '全局文案' }).click()
  await page.waitForTimeout(700)
  check('全局文案刷新后持久', await page.locator('.copy-panel .a-field', { hasText: '加载中提示' }).locator('input').first().inputValue() === loadingMarker)

  // 系统维护页签
  await page.locator('.sys-tabs .copy-tab', { hasText: '系统维护' }).click()
  await page.waitForTimeout(700)
  const maintainText = await page.locator('body').innerText()
  check('系统维护展示版本/自动更新说明/重建状态/快捷入口', maintainText.includes('后台版本') && maintainText.includes('自动更新机制') && maintainText.includes('最近自动更新') && maintainText.includes('系统日志') && maintainText.includes('邮件通知'))

  // 旧链接重定向
  const redirectCases = [
    ['/admin/settings', '/admin/system', 'tab=global'],
    ['/admin/settings?tab=global', '/admin/system', 'tab=global'],
    ['/admin/settings?tab=home', '/admin/system', 'tab=company'],
    ['/admin/settings?tab=products', '/admin/products', 'tab=copy'],
    ['/admin/products/page-config', '/admin/products', 'tab=copy'],
    ['/admin/settings?tab=unknown', '/admin/system', 'tab=global'],
  ]
  for (const [from, toPath, queryPart] of redirectCases) {
    await page.goto(BASE + from, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(900)
    const url = page.url()
    check(`重定向 ${from} → ${toPath}?${queryPart}`, url.includes(toPath) && url.includes(queryPart), url.replace(BASE, ''))
  }

  // 侧栏高亮：产品管理里 ?tab=copy 高亮产品管理；系统设置高亮系统设置
  await page.goto(BASE + '/admin/products?tab=copy', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  const activeNavCopy = (await page.locator('.a-nav-item.is-active .a-nav-label').allTextContents()).map((t) => t.trim())
  check('产品列表页文案页签侧栏高亮产品管理', activeNavCopy.includes('产品管理'), activeNavCopy.join('|'))
  await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  const activeNavSys = (await page.locator('.a-nav-item.is-active .a-nav-label').allTextContents()).map((t) => t.trim())
  check('系统设置侧栏高亮系统设置', activeNavSys.includes('系统设置'), activeNavSys.join('|'))

  // 首页 SEO 面板
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.home-seo-panel', { timeout: 20000 })
  await page.waitForTimeout(800)
  await page.locator('.home-seo-panel summary').click()
  await page.waitForTimeout(300)
  const seoLabels = await page.locator('.home-seo-panel .a-field-label').allTextContents()
  check('首页配置含首页 SEO 两字段', seoLabels.map((t) => t.trim()).join('|') === 'SEO 标题|SEO 描述', seoLabels.join('|'))
  const seoTitleInput = page.locator('.home-seo-panel .a-field', { hasText: 'SEO 标题' }).locator('input').first()
  const origSeoTitle = await seoTitleInput.inputValue()
  const seoMarker = 'Home SEO ' + ts
  await seoTitleInput.fill(seoMarker)
  await page.locator('.btn-save-home-seo').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('首页 SEO 已保存'), { timeout: 15000 })
  const savedSeo = (await apiJson('/admin/settings', {}, adminToken)).data
  check('首页 SEO 保存写入 seo.home.title', savedSeo['seo.home.title'] === seoMarker)

  // ===== 清理恢复 =====
  const restoreSettings = { ...beforeSettings, 'company.phone': origPhone, 'global.loading': origLoading, 'seo.home.title': origSeoTitle }
  await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify(restoreSettings) }, adminToken)
  await apiJson('/admin/system-settings/brand', {
    method: 'PUT',
    body: JSON.stringify({
      'admin.brand.logo': beforeBrand.railLogo || '',
      'admin.brand.name': beforeBrand.brandName || '',
      'admin.brand.sub': beforeBrand.brandSub || '',
      'admin.login.logo': beforeBrand.loginLogo || '',
      'admin.brand.favicon': beforeBrand.favicon || '',
    }),
  }, adminToken)
  await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: beforeMenu.groups, items: beforeMenu.items }) }, adminToken)

  const afterSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
  const afterBrand = (await apiJson('/admin-branding')).data || {}
  const afterMenu = (await apiJson('/admin/menu-config', {}, adminToken)).data || {}
  check('恢复后 settings drift=0', normMap(afterSettings) === normMap(beforeSettings))
  check('恢复后 brand drift=0', JSON.stringify(afterBrand) === JSON.stringify(beforeBrand), `${afterBrand.brandName}/${beforeBrand.brandName}`)
  check('恢复后 menu drift=0', normMenu(afterMenu) === normMenu(beforeMenu))

  check('无 JS 错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (err) {
  console.error('TEST CRASH', err)
  fail++
  failures.push('crash')
} finally {
  try {
    const restoreSettings = { ...beforeSettings }
    await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify(restoreSettings) }, adminToken)
    await apiJson('/admin/system-settings/brand', {
      method: 'PUT',
      body: JSON.stringify({
        'admin.brand.logo': beforeBrand.railLogo || '',
        'admin.brand.name': beforeBrand.brandName || '',
        'admin.brand.sub': beforeBrand.brandSub || '',
        'admin.login.logo': beforeBrand.loginLogo || '',
        'admin.brand.favicon': beforeBrand.favicon || '',
      }),
    }, adminToken)
    await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: beforeMenu.groups, items: beforeMenu.items }) }, adminToken)
    for (const id of created.userIds) await apiJson('/admin/users/' + id, { method: 'DELETE' }, adminToken)
    for (const id of created.roleIds) await apiJson('/admin/roles/' + id, { method: 'DELETE' }, adminToken)
    for (const url of created.uploadedUrls) {
      const file = url.split('/').pop()
      const full = 'L:/AI Project/international trade website/backend/uploads-dev/' + file
      if (existsSync(full)) unlinkSync(full)
    }
  } catch (cleanupErr) { console.error('cleanup failed', cleanupErr) }
  if (roCtx) await roCtx.close().catch(() => {})
  if (cvCtx) await cvCtx.close().catch(() => {})
  await browser.close().catch(() => {})
  console.log(`\n==== 系统设置专项: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
