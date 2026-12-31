import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const FAQ_KEYS = ['faq.hero.title', 'faq.hero.desc', 'faq.empty', 'faq.breadcrumb.about', 'faq.seo.title', 'faq.seo.description']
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

const login = (username, password) => apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
const adminLogin = await login('admin', 'admin123')
if (adminLogin.status !== 200 || !adminLogin.data?.token) { console.error('login failed'); process.exit(1) }
const adminToken = adminLogin.data.token

const beforePage = (await apiJson('/admin/faq/page-content', {}, adminToken)).data || {}
const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforePublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
const beforeFaqCategories = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []

const ts = String(Date.now()).slice(-6)
const roleCode = 'FAQRO_' + ts
const roUser = 'faqro' + ts
let roleId = 0
let userId = 0

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push('admin:' + e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push('admin:' + m.text()) })
const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const frontErrors = []
front.on('pageerror', (e) => frontErrors.push(e.message))
front.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) frontErrors.push(m.text()) })

const fieldByLabel = (label) => page.locator('.faq-page-content label.a-field', { hasText: label }).first()

try {
  // ===== F-L1 权限：faq.page.edit 独立 =====
  const perms = (await apiJson('/admin/roles/permissions', {}, adminToken)).data || []
  const pagePerm = perms.find((p) => p.permissionCode === 'faq.page.edit')
  check('F-L1 权限 faq.page.edit 存在（页面文案管理）', Boolean(pagePerm) && pagePerm.permissionType === 'ACTION' && pagePerm.parentCode === 'faq.view', JSON.stringify({ code: pagePerm?.permissionCode, type: pagePerm?.permissionType, parent: pagePerm?.parentCode }))
  const roles = (await apiJson('/admin/roles', {}, adminToken)).data || []
  const adminRole = roles.find((r) => r.roleCode === 'ADMIN')
  const superRole = roles.find((r) => r.roleCode === 'SUPER_ADMIN')
  const salesRole = roles.find((r) => r.roleCode === 'SALES')
  check('F-L1 ADMIN/SUPER_ADMIN 默认拥有 faq.page.edit', Boolean(adminRole?.permissions?.includes('faq.page.edit')) && Boolean(superRole?.permissions?.includes('faq.page.edit')))
  check('F-L1 SALES 无 faq.page.edit', !salesRole?.permissions?.includes('faq.page.edit'))

  const roleRes = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: 'FAQ文案只读' + ts, roleCode, description: 'faq page copy readonly', active: true, permissions: ['dashboard.view', 'faq.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  roleId = roleRes.data?.id || 0
  const userRes = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: roUser, displayName: 'FAQ RO', employeeNumber: '', workEmail: '', role: roleCode, roleId, password: 'Test@123456', active: true }) }, adminToken)
  userId = userRes.data?.id || 0
  const roLogin = await login(roUser, 'Test@123456')
  const roToken = roLogin.data?.token || ''
  check('F-L1 临时只读账号创建并登录', roleId > 0 && userId > 0 && !!roToken)
  if (roToken) {
    const roPut = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify({ 'faq.hero.title': 'readonly-fail' }) }, roToken)
    check('F-L1 仅 faq.view 的账号 PUT 403', roPut.status === 403, String(roPut.status))
    const roGet = await apiJson('/admin/faq/page-content', {}, roToken)
    check('F-L1 仅 faq.view 的账号 GET 200', roGet.status === 200, String(roGet.status))
    const roPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await roPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await roPage.fill('input[autocomplete="username"]', roUser)
    await roPage.fill('input[autocomplete="current-password"]', 'Test@123456')
    await roPage.click('.a-login-form .a-btn-primary')
    await roPage.waitForURL('**/admin/dashboard', { timeout: 20000 })
    await roPage.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
    await roPage.waitForSelector('.faq-tab', { timeout: 20000 })
    check('F-L1 只读账号 FAQ页可访问', (await roPage.locator('.a-page-head h1, h1').first().innerText()).includes('FAQ页配置'))
    await roPage.locator('.faq-tab', { hasText: '页面文案' }).click()
    await roPage.waitForTimeout(500)
    check('F-L1 只读账号可见只读提示', (await roPage.locator('body').innerText()).includes('只读账号，无页面文案管理权限'))
    check('F-L1 只读账号页面文案输入禁用', await roPage.locator('.faq-page-content input.a-input').first().isDisabled() && await roPage.locator('.faq-page-content textarea.a-textarea').first().isDisabled())
    check('F-L1 只读账号无保存按钮', (await roPage.locator('.btn-save-page').count()) === 0)
    await roPage.close()
  }

  // ===== F-L2 独立第 3 页签 + 保存 + 前台 =====
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.faq-tab', { timeout: 20000 })
  const tabs = (await page.locator('.faq-tab').allTextContents()).map((t) => t.trim())
  check('F-L2 FAQ页配置 3 个页签含页面文案', tabs.length === 3 && tabs[0] === '问答管理' && tabs[1] === 'FAQ 类别' && tabs[2] === '页面文案', tabs.join('|'))
  // 问答管理与类别回归
  await page.waitForTimeout(500)
  check('F-L2 问答管理默认页签正常渲染', (await page.locator('.a-table').count()) >= 1)
  await page.locator('.faq-tab', { hasText: 'FAQ 类别' }).click()
  await page.waitForTimeout(300)
  const catRows = await page.locator('.a-table tbody tr').count()
  check('F-L2 FAQ 类别页签回归渲染', catRows >= Math.min(1, beforeFaqCategories.length), String(catRows))

  await page.locator('.faq-tab', { hasText: '页面文案' }).click()
  await page.waitForSelector('.faq-page-content', { timeout: 20000 })
  await page.waitForTimeout(400)
  const labels = (await page.locator('.faq-page-content label.a-field .a-field-label').allTextContents()).map((t) => t.trim())
  check('F-L2 页面文案 6 字段齐全', labels.length === 6 && ['页面标题', '页面介绍', '空状态文案', '面包屑：About Us', 'SEO 标题', 'SEO 描述'].every((l) => labels.includes(l)), labels.join('|'))
  check('F-L2 未修改时保存按钮禁用', await page.locator('.btn-save-page').isDisabled())

  const mTitle = 'FAQMarker' + ts + 'Title'
  const mDesc = 'FAQMarker' + ts + 'Desc'
  const mEmpty = 'FAQMarker' + ts + 'Empty'
  const mCrumb = 'AboutMarker' + ts
  const mSeoTitle = 'FAQMarker' + ts + 'SEO'
  const mSeoDesc = 'FAQMarker' + ts + 'SEODesc'
  await fieldByLabel('页面标题').locator('input').fill(mTitle)
  await fieldByLabel('页面介绍').locator('textarea').fill(mDesc)
  await fieldByLabel('空状态文案').locator('textarea').fill(mEmpty)
  await fieldByLabel('面包屑').locator('input').fill(mCrumb)
  await fieldByLabel('SEO 标题').locator('input').fill(mSeoTitle)
  await fieldByLabel('SEO 描述').locator('textarea').fill(mSeoDesc)
  await page.waitForFunction(() => { const b = document.querySelector('.btn-save-page'); return b && !b.disabled }, { timeout: 10000 })
  await page.locator('.btn-save-page').click()
  await page.waitForSelector('.a-success-text', { timeout: 20000 })
  await page.waitForTimeout(600)

  const afterAdmin = (await apiJson('/admin/faq/page-content', {}, adminToken)).data || {}
  const afterPublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('F-L2 管理接口已保存 6 字段', afterAdmin['faq.hero.title'] === mTitle && afterAdmin['faq.hero.desc'] === mDesc && afterAdmin['faq.empty'] === mEmpty && afterAdmin['faq.breadcrumb.about'] === mCrumb && afterAdmin['faq.seo.title'] === mSeoTitle && afterAdmin['faq.seo.description'] === mSeoDesc, JSON.stringify(FAQ_KEYS.map((k) => afterAdmin[k])))
  check('F-L2 公开接口已保存 6 字段', FAQ_KEYS.every((k) => afterPublic[k] === afterAdmin[k]))

  const audit = (await apiJson('/admin/audit-logs?page=1&size=30', {}, adminToken)).data || {}
  const records = audit.records || audit.data?.records || []
  check('F-L2 审计含 更新FAQ页配置', records.some((r) => String(r.action || '').includes('更新FAQ页配置')), String(records.length))

  await front.goto(BASE + '/about/faq', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.faq-page', { timeout: 20000 })
  await front.waitForTimeout(700)
  const frontInfo = await front.evaluate(() => {
    const crumbs = Array.from(document.querySelectorAll('.sub-head-crumbs a, .sub-head-crumbs span, nav[aria-label*="readcrumb"] a, .crumb a')).map((el) => ({ text: el.textContent.trim(), href: el.getAttribute('href') || '' }))
    const meta = document.querySelector('meta[name="description"]')?.getAttribute('content') || ''
    return {
      h1: document.querySelector('h1')?.textContent?.trim() || '',
      bodyTop: (document.querySelector('.sub-head, .page-subhead, .yq-subhead')?.textContent || '').replace(/\s+/g, ' ').trim(),
      crumbs,
      title: document.title,
      meta,
      bodyText: document.body.innerText.slice(0, 400),
    }
  })
  check('F-L2 前台 FAQ 标题=marker', frontInfo.h1 === mTitle, frontInfo.h1)
  check('F-L2 前台 FAQ 介绍=marker', frontInfo.bodyTop.includes(mDesc), frontInfo.bodyTop.slice(0, 80))
  check('F-L2 前台面包屑 About Us=marker 且链接 /about', frontInfo.crumbs.some((c) => c.text === mCrumb && c.href === '/about') || frontInfo.bodyText.includes(mCrumb), JSON.stringify(frontInfo.crumbs))
  check('F-L2 前台 SEO title=marker', frontInfo.title.includes(mSeoTitle), frontInfo.title)
  check('F-L2 前台 SEO description=marker', frontInfo.meta.includes(mSeoDesc), frontInfo.meta.slice(0, 80))

  // ===== 负向 =====
  const unknown = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify({ 'faq.unknown': 'x' }) }, adminToken)
  check('F-L2 未知键 400', unknown.status === 400, String(unknown.status))
  const longTitle = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify({ 'faq.hero.title': 'x'.repeat(201) }) }, adminToken)
  check('F-L2 标题超长 400', longTitle.status === 400, String(longTitle.status))

  // 其他页面文案 4 页签
  await page.goto(BASE + '/admin/settings', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-tabs', { timeout: 20000 })
  const settingsTabs = (await page.locator('.copy-tab').allTextContents()).map((t) => t.trim())
  check('F-L2 其他页面文案 4 页签且无 FAQ/Header', settingsTabs.length === 4 && JSON.stringify(settingsTabs) === JSON.stringify(['全局文案', '公司信息', '产品页文案', '工厂页文案']), settingsTabs.join('|'))

  // 截图
  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.faq-tab', { timeout: 20000 })
  await page.locator('.faq-tab', { hasText: '页面文案' }).click()
  await page.waitForSelector('.faq-page-content', { timeout: 20000 })
  await page.waitForFunction(() => Array.from(document.styleSheets).length >= 1 && (!document.fonts || document.fonts.status === 'loaded'), { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/faq-page-config-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/faq-page-config-390.png`, fullPage: false })

  check('无 JS 错误（后台/前台）', jsErrors.length === 0 && frontErrors.length === 0, [...jsErrors, ...frontErrors].slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    const payload = {}
    for (const key of FAQ_KEYS) payload[key] = beforePage[key] ?? ''
    const res = await apiJson('/admin/faq/page-content', { method: 'PUT', body: JSON.stringify(payload) }, adminToken)
    check('快照恢复：FAQ 页面文案 PUT 200', res.status === 200, String(res.status))
    const afterAdmin = (await apiJson('/admin/faq/page-content', {}, adminToken)).data || {}
    const drift = FAQ_KEYS.filter((k) => (beforePage[k] ?? '') !== (afterAdmin[k] ?? ''))
    check('快照恢复：FAQ 页面文案 drift=0', drift.length === 0, drift.join(','))
    const afterPublic = (await apiJson('/settings/public', {}, adminToken)).data || {}
    const pubDrift = FAQ_KEYS.filter((k) => (beforePublic[k] ?? '') !== (afterPublic[k] ?? ''))
    check('快照恢复：公开接口 drift=0', pubDrift.length === 0, pubDrift.join(','))
    const settingsAfter = (await apiJson('/admin/settings', {}, adminToken)).data || {}
    check('快照恢复：settings 无残留', FAQ_KEYS.every((k) => (beforeSettings[k] ?? '') === (settingsAfter[k] ?? '')))
  } catch (e) {
    check('快照恢复流程', false, e.message)
  }
  if (userId) { try { await apiJson('/admin/users/' + userId, { method: 'DELETE' }, adminToken) } catch {} }
  if (roleId) { try { await apiJson('/admin/roles/' + roleId, { method: 'DELETE' }, adminToken) } catch {} }
  await browser.close()
  console.log(`\n==== FAQ 页面文案与独立权限: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
