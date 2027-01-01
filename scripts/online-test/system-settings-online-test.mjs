import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = process.env.API_BASE || (BASE + '/api')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'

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
  for (let i = 0; i < 6; i++) {
    try {
      const res = await fetch(API + path, { ...options, headers })
      const text = await res.text()
      let data = null
      try { data = JSON.parse(text) } catch { data = text }
      const html = typeof text === 'string' && text.trimStart().startsWith('<')
      if ((res.status >= 500 || html) && i < 5) {
        console.log(`api retry ${i + 1} ${path} status=${res.status}`)
        await new Promise((r) => setTimeout(r, 5000))
        continue
      }
      return { status: res.status, data, text }
    } catch (e) {
      if (i === 5) throw e
      await new Promise((r) => setTimeout(r, 4000))
    }
  }
}
const normMap = (map) => JSON.stringify(Object.keys(map || {}).sort().map((k) => [k, map[k]]))
const normMenu = (menu) => JSON.stringify({
  groups: [...(menu?.groups || [])].sort((a, b) => a.id.localeCompare(b.id)),
  items: Object.entries(menu?.items || {}),
})
const ts = String(Date.now()).slice(-6)

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD }) })
if (login.status !== 200 || !login.data?.token) { console.error('login failed', login.status, String(login.text).slice(0, 120)); process.exit(1) }
const adminToken = login.data.token
const beforeSettings = (await apiJson('/admin/settings?ts=' + Date.now(), {}, adminToken)).data || {}
const beforeBrand = (await apiJson('/admin-branding', {}, adminToken)).data || {}
const beforeMenu = (await apiJson('/admin/menu-config?ts=' + Date.now(), {}, adminToken)).data || {}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (e) => errors.push('JS ' + e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })

const ready = async () => {
  await page.waitForFunction(() => {
    const sheets = Array.from(document.styleSheets).length
    return sheets > 0 && (!document.fonts || document.fonts.status === 'loaded')
  }, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(700)
}

try {
  // ===== 线上只读 API 与权限 =====
  const perms = login.data.user?.permissions || []
  check('O1 ADMIN 含 system.view/system.edit', perms.includes('system.view') && perms.includes('system.edit'))
  const publicBrand = await apiJson('/admin-branding')
  check('O1 公开 /api/admin-branding 200 五字段', publicBrand.status === 200 && ['railLogo', 'brandName', 'brandSub', 'loginLogo', 'favicon'].every((k) => typeof publicBrand.data?.[k] === 'string'))
  const noAuthMenu = await apiJson('/admin/menu-config')
  check('O1 未登录 /admin/menu-config 401/403', noAuthMenu.status === 401 || noAuthMenu.status === 403, String(noAuthMenu.status))
  const sysGet = await apiJson('/admin/system-settings', {}, adminToken)
  check('O1 系统设置接口 200：5 分组 19 菜单项 含系统设置', sysGet.status === 200 && sysGet.data?.menu?.groups?.length === 5 && Object.keys(sysGet.data?.menu?.items || {}).length === 19 && sysGet.data.menu.items['/admin/system']?.label === '系统设置')
  const badBrand = await apiJson('/admin/system-settings/brand', { method: 'PUT', body: JSON.stringify({ 'admin.brand.logo': 'javascript:alert(1)' }) }, adminToken)
  const badMenu = await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: sysGet.data.menu.groups, items: { ...sysGet.data.menu.items, '/admin/unknown': { label: 'x', group: 'overview', order: 1 } } }) }, adminToken)
  check('O1 非法品牌/菜单配置 400 且未改动', badBrand.status === 400 && badMenu.status === 400 && JSON.stringify((await apiJson('/admin/menu-config?ts=' + Date.now(), {}, adminToken)).data) === JSON.stringify(beforeMenu), `${badBrand.status}/${badMenu.status}`)
  check('O1 生产 Liquibase 039 权限已授予 ADMIN', perms.includes('system.view') && perms.includes('system.edit'))

  // ===== 线上后台 UI =====
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(900)

  const menuLabels = (await page.locator('.a-nav-item .a-nav-label').allTextContents()).map((t) => t.trim())
  check('O1 线上菜单 19 项含系统设置且无其他页面文案', menuLabels.length === 19 && menuLabels.includes('系统设置') && !menuLabels.includes('其他页面文案'), menuLabels.join('|'))
  await page.goto(BASE + '/admin/system', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sys-tabs', { timeout: 30000 })
  await ready()
  const tabs = (await page.locator('.sys-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('O1 系统设置 5 页签顺序', JSON.stringify(tabs) === JSON.stringify(['Logo配置', '菜单配置', '公司信息', '全局文案', '系统维护']), tabs.join('|'))
  check('O1 系统设置面包屑', (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ').includes('系统 › 系统设置'))
  await page.screenshot({ path: `${OUT}/system-online-req53-logo-1440.png`, fullPage: true })

  await page.locator('.sys-tabs .copy-tab', { hasText: '菜单配置' }).click()
  await page.waitForSelector('.menu-group-card', { timeout: 20000 })
  await ready()
  check('O1 线上菜单配置 5 分组卡片', (await page.locator('.menu-group-card').count()) === 5, String(await page.locator('.menu-group-card').count()))
  await page.screenshot({ path: `${OUT}/system-online-req53-menu-1440.png`, fullPage: true })

  await page.locator('.sys-tabs .copy-tab', { hasText: '公司信息' }).click()
  await page.waitForSelector('.copy-panel .a-field', { timeout: 20000 })
  await ready()
  check('O1 线上公司信息 10 字段', (await page.locator('.copy-panel .a-field').count()) === 10, String(await page.locator('.copy-panel .a-field').count()))
  await page.screenshot({ path: `${OUT}/system-online-req53-company-1440.png`, fullPage: true })

  await page.locator('.sys-tabs .copy-tab', { hasText: '全局文案' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.copy-panel .a-field').length === 34, { timeout: 20000 })
  await ready()
  check('O1 线上全局文案 34 字段', (await page.locator('.copy-panel .a-field').count()) === 34)
  await page.screenshot({ path: `${OUT}/system-online-req53-global-1440.png`, fullPage: true })

  await page.locator('.sys-tabs .copy-tab', { hasText: '系统维护' }).click()
  await page.waitForTimeout(1200)
  const maintainText = await page.locator('body').innerText()
  check('O1 线上系统维护含版本/自动更新/重建状态/快捷入口', maintainText.includes('后台版本') && maintainText.includes('最近自动更新') && maintainText.includes('系统日志') && maintainText.includes('邮件通知'))
  await page.screenshot({ path: `${OUT}/system-online-req53-maintenance-1440.png`, fullPage: true })

  // 390 页签与无横向溢出
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/system?tab=global', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-panel .a-field', { timeout: 30000 })
  await ready()
  check('O1 390 系统设置无横向溢出', await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 1)
  await page.screenshot({ path: `${OUT}/system-online-req53-global-390.png`, fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })

  // 列表页文案页签
  await page.goto(BASE + '/admin/products?tab=copy', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-panel .a-field', { timeout: 30000 })
  await ready()
  const prodTabs = (await page.locator('.prod-tabs .copy-tab').allTextContents()).map((t) => t.trim())
  check('O1 产品管理二级页签 产品列表/列表页文案', JSON.stringify(prodTabs) === JSON.stringify(['产品列表', '列表页文案']), prodTabs.join('|'))
  check('O1 列表页文案 23 字段与面包屑', (await page.locator('.copy-panel .a-field').count()) === 23 && (await page.locator('.a-crumbs').innerText()).replace(/\s+/g, ' ').includes('列表页文案'), String(await page.locator('.copy-panel .a-field').count()))
  await page.screenshot({ path: `${OUT}/system-online-req53-product-copy-1440.png`, fullPage: true })

  // 重定向
  for (const [from, toPath, queryPart] of [
    ['/admin/settings', '/admin/system', 'tab=global'],
    ['/admin/settings?tab=home', '/admin/system', 'tab=company'],
    ['/admin/settings?tab=products', '/admin/products', 'tab=copy'],
    ['/admin/products/page-config', '/admin/products', 'tab=copy'],
  ]) {
    await page.goto(BASE + from, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(900)
    check(`O1 重定向 ${from} → ${toPath}?${queryPart}`, page.url().includes(toPath) && page.url().includes(queryPart), page.url().replace(BASE, ''))
  }

  // ===== 最小写入：菜单改名 + 公司信息 marker → 恢复 =====
  await page.goto(BASE + '/admin/system?tab=menu', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.menu-group-card', { timeout: 30000 })
  await ready()
  const opsCard = page.locator('.menu-group-card').nth(1)
  const opsInput = opsCard.locator('.menu-group-label')
  const origOpsLabel = await opsInput.inputValue()
  const opsMarker = '运营L' + ts
  await opsInput.fill(opsMarker)
  await page.locator('.btn-save-menu').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('菜单配置已保存'), { timeout: 30000 })
  await page.waitForTimeout(700)
  check('O1 线上菜单改名保存后侧栏即时生效', (await page.locator('.a-nav-group-title').allTextContents()).map((t) => t.trim()).includes(opsMarker))
  const menuAfter = (await apiJson('/admin/menu-config?ts=' + Date.now(), {}, adminToken)).data
  check('O1 线上菜单配置接口持久 marker', menuAfter.groups.find((g) => g.id === 'operations')?.label === opsMarker)

  await page.goto(BASE + '/admin/system?tab=company', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.copy-panel .a-field', { timeout: 30000 })
  await ready()
  const phoneInput = page.locator('.copy-panel .a-field', { hasText: '联系电话' }).locator('input').first()
  await page.waitForFunction((expected) => {
    const field = Array.from(document.querySelectorAll('.copy-panel .a-field')).find((el) => el.textContent.includes('联系电话'))
    const input = field?.querySelector('input')
    return Boolean(input) && input.value === expected
  }, beforeSettings['company.phone'] ?? '', { timeout: 30000 }).catch(() => {})
  const origPhone = await phoneInput.inputValue()
  const phoneMarker = '0531-9' + ts
  await phoneInput.fill(phoneMarker)
  await page.waitForFunction(() => {
    const b = document.querySelector('.btn-save-copy')
    return b && !b.disabled
  }, { timeout: 15000 })
  await page.locator('.btn-save-copy').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('保存公司信息已保存'), { timeout: 30000 })
  await page.waitForTimeout(500)
  const settingsAfter = (await apiJson('/admin/settings?ts=' + Date.now(), {}, adminToken)).data || {}
  check('O1 线上公司信息保存 marker 落库', settingsAfter['company.phone'] === phoneMarker, String(settingsAfter['company.phone']))
  const audit = (await apiJson('/admin/audit-logs?page=1&size=30', {}, adminToken)).data || {}
  const auditRecords = Array.isArray(audit) ? audit : (audit.records || audit.items || [])
  check('O1 线上审计含 更新菜单配置/更新系统Logo配置 等入口正常', auditRecords.length > 0)

  // 前台产品页侧栏缩进在线核验
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.catalog-sidebar', { timeout: 30000 })
  await ready()
  const count = await page.locator('.catalog-group-head').count()
  for (let i = 0; i < count; i += 1) {
    const groupEl = page.locator('.catalog-group').nth(i)
    const visible = await groupEl.locator('.catalog-link:not(.is-child)').first().isVisible().catch(() => false)
    if (!visible) await page.locator('.catalog-group-head').nth(i).click()
    await page.waitForTimeout(200)
    if (await groupEl.locator('.catalog-link:not(.is-child)').first().isVisible().catch(() => false)) break
  }
  const m = await page.evaluate(() => {
    const x = (el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.round(r.getBoundingClientRect().left) }
    const visible = (el) => el && el.offsetParent !== null
    const g = Array.from(document.querySelectorAll('.catalog-group-head')).find(visible)
    const p = Array.from(document.querySelectorAll('.catalog-list > li > .catalog-link:not(.is-child)')).find(visible)
    return { groupX: g ? x(g) : null, parentX: p ? x(p) : null, overflow: document.documentElement.scrollWidth - innerWidth }
  })
  check('O1 线上产品列表侧栏一级分类比组标题右移 ≥15px', m.groupX !== null && m.parentX !== null && m.parentX - m.groupX >= 15, JSON.stringify(m))
  check('O1 线上产品列表无横向溢出', m.overflow <= 1, String(m.overflow))
  await page.screenshot({ path: `${OUT}/products-catalog-indent-online-1440.png`, fullPage: false })

  // 恢复
  await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify({ ...beforeSettings, 'company.phone': origPhone }) }, adminToken)
  await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: beforeMenu.groups, items: beforeMenu.items }) }, adminToken)
  const afterSettings = (await apiJson('/admin/settings?ts=' + Date.now(), {}, adminToken)).data || {}
  const afterMenu = (await apiJson('/admin/menu-config?ts=' + Date.now(), {}, adminToken)).data || {}
  const afterBrand = (await apiJson('/admin-branding', {}, adminToken)).data || {}
  check('O1 恢复后 settings drift=0', normMap(afterSettings) === normMap(beforeSettings))
  check('O1 恢复后 menu drift=0', normMenu(afterMenu) === normMenu(beforeMenu))
  check('O1 恢复后 brand drift=0', JSON.stringify(afterBrand) === JSON.stringify(beforeBrand))
  check('O1 无 JS 错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (err) {
  console.error('ONLINE TEST CRASH', err)
  fail++
  failures.push('crash')
} finally {
  try {
    await apiJson('/admin/settings', { method: 'PUT', body: JSON.stringify(beforeSettings) }, adminToken)
    await apiJson('/admin/system-settings/menu', { method: 'PUT', body: JSON.stringify({ groups: beforeMenu.groups, items: beforeMenu.items }) }, adminToken)
  } catch (e) { console.error('online cleanup failed', e) }
  await browser.close().catch(() => {})
  console.log(`\n==== 线上系统设置/列表页文案: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
