import { createRequire } from 'node:module'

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
const ts = String(Date.now()).slice(-6)

const loginAdmin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (loginAdmin.status !== 200) { console.error('admin login failed'); process.exit(1) }
const adminToken = loginAdmin.data.token
const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const created = { roleIds: [], userIds: [] }

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
let roCtx = null
let pvCtx = null

async function uiLogin(p, user, pass) {
  await p.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await p.fill('input[autocomplete="username"]', user)
  await p.fill('input[autocomplete="current-password"]', pass)
  await p.click('.a-login-form .a-btn-primary')
  await p.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await p.waitForTimeout(700)
}

try {
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })

  await uiLogin(page, 'admin', 'admin123')


  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.prod-tabs', { timeout: 20000 })
  await page.waitForTimeout(700)
  const tabs = (await page.locator('.prod-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('产品管理顶部二级页签：产品列表 / 列表页文案', JSON.stringify(tabs) === JSON.stringify(['产品列表', '列表页文案']), tabs.join('|'))
  check('默认产品列表页签无 PageCopyPanel', (await page.locator('.copy-panel').count()) === 0 && (await page.locator('.btn-save-copy').count()) === 0)
  check('产品列表页签有新增按钮/吸底操作条', (await page.locator('.a-sticky-actions').count()) === 1)

  await page.locator('.prod-tabs .copy-tab', { hasText: '列表页文案' }).click()
  await page.waitForSelector('.copy-panel .a-field', { timeout: 20000 })
  await page.waitForTimeout(700)
  check('点击列表页文案切到 ?tab=copy', page.url().includes('/admin/products') && page.url().includes('tab=copy'), page.url().replace(BASE, ''))
  const crumbs = (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ')
  check('列表页文案面包屑 运营 › 产品管理 › 列表页文案', crumbs.includes('运营 › 产品管理') && crumbs.includes('列表页文案'), crumbs)
  const activeNav = (await page.locator('.a-nav-item.is-active .a-nav-label').allTextContents()).map((t) => t.trim())
  check('列表页文案侧栏仍高亮产品管理', activeNav.includes('产品管理'), activeNav.join('|'))
  check('列表页文案页签隐藏新增产品按钮，仅保留保存文案条', (await page.locator('.a-sticky-actions button', { hasText: '新增产品' }).count()) === 0 && (await page.locator('.btn-save-copy').count()) === 1)
  const copyTip = await page.locator('.product-copy-config .copy-tip').innerText()
  check('列表页文案说明提及详情配置仍在类目管理', copyTip.includes('类目管理') && copyTip.includes('详情配置'))

  const labels = (await page.locator('.copy-panel .a-field-label').allTextContents()).map((t) => t.trim())
  check('列表页文案 23 个可见字段（SEO2+产品列表5+分类/详情16）', labels.length === 23, String(labels.length))
  check('SEO 面板：SEO 标题/SEO 描述', (await page.locator('.copy-panel .a-section-label').allTextContents()).map((t) => t.trim()).slice(0, 3).join('|') === 'SEO 标题与描述|产品列表页|分类页与详情页')
  check('隐藏 UNUSED 字段：卡片链接文字/分类页徽章/详情页返回文字', !labels.includes('卡片链接文字') && !labels.includes('分类页徽章') && !labels.includes('详情页返回文字'))
  check('保留核心字段：页面标题/页面介绍/未找到标题/询价按钮/规格分组', ['页面标题', '页面介绍', '未找到标题', '详情页询价按钮', '规格分组：结构尺寸', '规格分组：其他'].every((l) => labels.includes(l)), labels.slice(0, 8).join('|'))

  const seoInput = page.locator('.copy-panel .a-field', { hasText: 'SEO 标题' }).locator('input').first()
  const heroInput = page.locator('.copy-panel .a-field', { hasText: '页面标题' }).locator('input').first()
  const emptyTarea = page.locator('.copy-panel .a-field', { hasText: '分类空状态' }).locator('textarea').first()
  const origSeo = await seoInput.inputValue()
  const origHero = await heroInput.inputValue()
  const origEmpty = await emptyTarea.inputValue()
  const seoMarker = 'Products SEO ' + ts
  const heroMarker = 'Products Hero ' + ts
  const emptyMarker = 'Empty ' + ts
  await seoInput.fill(seoMarker)
  await heroInput.fill(heroMarker)
  await emptyTarea.fill(emptyMarker)
  await page.locator('.btn-save-copy').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('保存列表页文案已保存'), { timeout: 15000 })
  await page.waitForTimeout(400)
  const saved = (await apiJson('/admin/settings', {}, adminToken)).data || {}
  check('保存写入 seo.products.title/products.hero.title/productCategory.empty', saved['seo.products.title'] === seoMarker && saved['products.hero.title'] === heroMarker && saved['productCategory.empty'] === emptyMarker)
  const pub = (await apiJson('/settings/public')).data || {}
  check('公开设置同步标记值', pub['seo.products.title'] === seoMarker && pub['products.hero.title'] === heroMarker && pub['productCategory.empty'] === emptyMarker)
  check('公开设置不泄露 admin.* 键', !Object.keys(pub).some((k) => k.startsWith('admin.')))

  // 前台产品列表页展示新标题
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction((marker) => document.body.innerText.includes(marker), heroMarker, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(600)
  const pubBody = await page.locator('body').innerText()
  check('前台 /products 展示新页面标题', pubBody.includes(heroMarker))

  // 刷新后台 ?tab=copy 持久化
  await page.goto(BASE + '/admin/products?tab=copy', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-panel .a-field', { timeout: 20000 })
  await page.waitForTimeout(700)
  check('刷新后 ?tab=copy 保持在列表页文案并回显 marker', (await page.locator('.prod-tabs .copy-tab', { hasText: '列表页文案' }).getAttribute('class') || '').includes('active') && await page.locator('.copy-panel .a-field', { hasText: '页面标题' }).locator('input').first().inputValue() === heroMarker)

  // 只读角色：product.view + settings.view（无 settings.edit）
  const roleRo = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: '产品文案只读' + ts, roleCode: 'PPCRO_' + ts, description: 'readonly', active: true, permissions: ['dashboard.view', 'product.view', 'settings.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  const roleRoId = roleRo.data?.id || 0
  if (roleRoId) created.roleIds.push(roleRoId)
  const userRo = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: 'ppcro' + ts, displayName: 'PPC RO', employeeNumber: '', workEmail: '', role: 'PPCRO_' + ts, roleId: roleRoId, password: 'Test@123456', active: true }) }, adminToken)
  const userRoId = userRo.data?.id || 0
  if (userRoId) created.userIds.push(userRoId)

  const rolePv = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: '产品只看' + ts, roleCode: 'PPCVO_' + ts, description: 'product view only', active: true, permissions: ['dashboard.view', 'product.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  const rolePvId = rolePv.data?.id || 0
  if (rolePvId) created.roleIds.push(rolePvId)
  const userPv = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: 'ppcvo' + ts, displayName: 'PPC VO', employeeNumber: '', workEmail: '', role: 'PPCVO_' + ts, roleId: rolePvId, password: 'Test@123456', active: true }) }, adminToken)
  const userPvId = userPv.data?.id || 0
  if (userPvId) created.userIds.push(userPvId)
  check('临时只读/仅产品权限角色创建', roleRoId > 0 && userRoId > 0 && rolePvId > 0 && userPvId > 0)

  if (roleRoId && userRoId) {
    roCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const p2 = await roCtx.newPage()
    await uiLogin(p2, 'ppcro' + ts, 'Test@123456')
    await p2.goto(BASE + '/admin/products?tab=copy', { waitUntil: 'domcontentloaded' })
    await p2.waitForSelector('.copy-panel .a-field', { timeout: 20000 })
    await p2.waitForTimeout(700)
    const roLabels = (await p2.locator('.copy-panel .a-field-label').allTextContents()).map((t) => t.trim())
    check('只读账号（product.view+settings.view）：可见列表页文案 23 字段', roLabels.length === 23, String(roLabels.length))
    const roDisabled = await p2.locator('.copy-panel .a-field', { hasText: '页面标题' }).locator('input').first().isDisabled()
    check('只读账号字段禁用且无保存条', roDisabled && (await p2.locator('.btn-save-copy').count()) === 0)
    const roToken = (await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'ppcro' + ts, password: 'Test@123456' }) })).data?.token || ''
    const roPut = await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify({ 'products.hero.title': 'ro-fail' }) }, roToken)
    check('只读账号保存接口 403', roPut.status === 403, String(roPut.status))
    await roCtx.close(); roCtx = null
  }

  if (rolePvId && userPvId) {
    pvCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const p3 = await pvCtx.newPage()
    await uiLogin(p3, 'ppcvo' + ts, 'Test@123456')
    await p3.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
    await p3.waitForTimeout(900)
    const pvTabs = (await p3.locator('.prod-tabs .copy-tab').allTextContents()).map((t) => t.trim())
    check('仅 product.view：无列表页文案页签且无 .prod-tabs', pvTabs.length === 0, pvTabs.join('|'))
    await p3.goto(BASE + '/admin/products?tab=copy', { waitUntil: 'domcontentloaded' })
    await p3.waitForTimeout(900)
    check('仅 product.view：直接访问 ?tab=copy 回退产品列表且无文案面板', (await p3.locator('.copy-panel').count()) === 0 && (await p3.locator('.a-table').count()) >= 1)
    await pvCtx.close(); pvCtx = null
  }

  // 清理恢复
  await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify({ ...beforeSettings, 'seo.products.title': origSeo, 'products.hero.title': origHero, 'productCategory.empty': origEmpty }) }, adminToken)
  const after = (await apiJson('/admin/settings', {}, adminToken)).data || {}
  check('恢复后 settings drift=0', normMap(after) === normMap(beforeSettings))
  check('无 JS 错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (err) {
  console.error('TEST CRASH', err)
  fail++
  failures.push('crash')
} finally {
  try {
    if (beforeSettings && Object.keys(beforeSettings).length) {
      await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify(beforeSettings) }, adminToken)
    }
    for (const id of created.userIds) await apiJson('/admin/users/' + id, { method: 'DELETE' }, adminToken)
    for (const id of created.roleIds) await apiJson('/admin/roles/' + id, { method: 'DELETE' }, adminToken)
  } catch (e) { console.error('cleanup failed', e) }
  if (roCtx) await roCtx.close().catch(() => {})
  if (pvCtx) await pvCtx.close().catch(() => {})
  await browser.close().catch(() => {})
  console.log(`\n==== 列表页文案专项: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
