import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const HEADER_KEYS = [
  'global.header.brandText', 'global.header.cta', 'global.header.ctaUrl', 'global.inquiry.contact.ph',
  'global.header.brandTextSize', 'global.header.brandTextColor', 'global.header.brandTextWeight', 'global.header.brandTextItalic',
]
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

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (login.status !== 200 || !login.data?.token) { console.error('login failed'); process.exit(1) }
const token = login.data.token
const beforeAll = (await apiJson('/admin/settings', {}, token)).data || {}
const beforePublic = (await apiJson('/settings/public', {}, token)).data || {}
const beforeHeader = {}
for (const key of HEADER_KEYS) beforeHeader[key] = beforeAll[key] ?? ''

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push('admin:' + e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push('admin:' + m.text()) })
const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const frontErrors = []
front.on('pageerror', (e) => frontErrors.push(e.message))
front.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) frontErrors.push(m.text()) })

const waitBlock = async () => {
  await page.waitForSelector('.block-tab', { timeout: 20000 })
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.disabled
  }, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(600)
}
const fieldByLabel = (label) => page.locator('.field-group label.a-field', { hasText: label }).first()
const saveBlock = async () => {
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.disabled
  }, { timeout: 15000 })
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await page.waitForTimeout(400)
}

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  // ===== H-L1 首页配置第 1 区块 =====
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await waitBlock()
  const blockTabs = (await page.locator('.block-tab').allTextContents()).map((t) => t.trim())
  check('H-L1 第 1 区块为 Header 与询单占位', blockTabs[0].includes('Header 与询单占位'), blockTabs.slice(0, 3).join('|'))
  check('H-L1 默认选中 Header 区块', (await page.locator('.block-tab.active').innerText()).includes('Header 与询单占位'))
  check('H-L1 区块说明含全站生效', (await page.locator('.block-intro').innerText()).includes('全站通用'))
  check('H-L1 无区块显示开关', (await page.locator('.block-visible-switch').count()) === 0)
  check('H-L1 无图片区', (await page.locator('.images').count()) === 0)
  const fieldLabels = (await page.locator('.field-group label.a-field .a-field-label').allTextContents()).map((t) => t.trim())
  check('H-L1 4 个字段', fieldLabels.length === 4 && ['品牌文字', 'Header 按钮文字', 'Header 按钮链接', '询单占位（Phone / WhatsApp / WeChat）'].every((l) => fieldLabels.includes(l)), fieldLabels.join('|'))
  const bodyText = await page.locator('body').innerText()
  check('H-L1 不出现失效占位字段', !bodyText.includes('占位：Phone') && !bodyText.includes('占位：WhatsApp') && !bodyText.includes('占位：WeChat'))
  await page.locator('.style-panel:not(.home-seo-panel) summary').click()
  const styleGroups = (await page.locator('.style-group h4').allTextContents()).map((t) => t.trim())
  check('H-L1 品牌文字样式分组存在', styleGroups.includes('品牌文字样式'), styleGroups.join('|'))
  check('H-L1 样式 4 项（字号/颜色/粗细/斜体）', (await page.locator('.style-row').count()) === 4, String(await page.locator('.style-row').count()))
  check('H-L1 颜色控件为 Element Plus 色块 + 色号输入', (await page.locator('.style-row .el-color-picker__trigger').count()) === 1 && (await page.locator('.style-row .color-hex-input').count()) === 1)
  check('H-L1 斜体下拉含 normal/italic', (await page.locator('.style-row select').nth(1).locator('option').allTextContents()).some((t) => t.includes('italic')))

  // ===== C-L1 颜色控件：色号输入 + 弹窗内输入 + 非法值 + 恢复默认 =====
  const colorInput = page.locator('.style-row .color-hex-input').first()
  await colorInput.fill('#fff')
  await colorInput.press('Tab')
  check('C-L1 外层 hex 输入 #fff 规范化为 #FFFFFF', (await colorInput.inputValue()) === '#FFFFFF', await colorInput.inputValue())
  await colorInput.fill('zzz')
  await colorInput.press('Tab')
  check('C-L1 非法色号提示且不保存', (await page.locator('.style-row .color-error').innerText()).includes('#RRGGBB'), await page.locator('.style-row .color-error').innerText())
  await colorInput.fill('#112233')
  await colorInput.press('Tab')
  const trigger = page.locator('.style-row .el-color-picker__trigger').first()
  await trigger.click()
  await page.waitForSelector('.el-color-picker__panel', { state: 'visible', timeout: 8000 })
  const panelHex = page.locator('.el-color-picker__panel input').first()
  check('C-L1 弹窗内置色号输入框', (await panelHex.count()) === 1)
  await panelHex.fill('#445566')
  await panelHex.press('Tab')
  await page.waitForTimeout(300)
  await page.locator('.el-color-picker__panel .el-button').last().click()
  await page.waitForSelector('.el-color-picker__panel', { state: 'hidden', timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(300)
  check('C-L1 弹窗内输入 #445566 并点确定生效', (await colorInput.inputValue()) === '#445566', await colorInput.inputValue())
  // 恢复默认按钮清空
  await page.locator('.style-row .color-reset').first().click()
  check('C-L1 恢复默认清空颜色', (await colorInput.inputValue()) === '', await colorInput.inputValue())

  // ===== H-L3 文案 + H-L2 样式保存 =====
  const ts = String(Date.now()).slice(-6)
  const brand = 'YQ Brand ' + ts
  const ctaText = 'Talk ' + ts
  const ph = 'Phone/WhatsApp/WeChat ' + ts
  await fieldByLabel('品牌文字').locator('input').fill(brand)
  await fieldByLabel('Header 按钮文字').locator('input').fill(ctaText)
  await fieldByLabel('Header 按钮链接').locator('input').fill('/contact')
  await fieldByLabel('询单占位').locator('input').fill(ph)
  const sizeInput = page.locator('.style-row').filter({ hasText: '字号' }).locator('input').first()
  await sizeInput.fill('30')
  await colorInput.fill('#112233')
  await colorInput.press('Tab')
  await page.locator('.style-row select').first().selectOption('500')
  await page.locator('.style-row select').nth(1).selectOption('italic')
  await saveBlock()

  const savedAll = (await apiJson('/admin/settings', {}, token)).data || {}
  const savedPub = (await apiJson('/settings/public', {}, token)).data || {}
  check('H-L3 管理接口保存 Header 文案与样式', savedAll['global.header.brandText'] === brand && savedAll['global.header.cta'] === ctaText && savedAll['global.inquiry.contact.ph'] === ph && savedAll['global.header.brandTextSize'] === '30' && savedAll['global.header.brandTextColor'] === '#112233' && savedAll['global.header.brandTextWeight'] === '500' && savedAll['global.header.brandTextItalic'] === 'italic', JSON.stringify(HEADER_KEYS.map((k) => savedAll[k])))
  check('H-L2 公开接口含 4 样式键', savedPub['global.header.brandTextSize'] === '30' && savedPub['global.header.brandTextColor'] === '#112233' && savedPub['global.header.brandTextWeight'] === '500' && savedPub['global.header.brandTextItalic'] === 'italic')

  // 前台全站 Header 计算样式
  for (const route of ['/', '/news', '/about']) {
    await front.goto(BASE + route, { waitUntil: 'domcontentloaded' })
    await front.waitForSelector('.yq-header .brand-text, .yq-header .logo-mark', { timeout: 20000 })
    await front.waitForTimeout(700)
    const st = await front.evaluate(() => {
      const el = document.querySelector('.yq-header .brand-text, .yq-header .logo-mark')
      const cs = getComputedStyle(el)
      const cta = document.querySelector('.yq-header .head-cta')
      return { cls: el.className, text: el.textContent.trim(), fs: cs.fontSize, color: cs.color, fw: cs.fontWeight, fstyle: cs.fontStyle, ctaText: cta?.textContent?.trim() || '', ctaHref: cta?.getAttribute('href') || '', logo: !!document.querySelector('.yq-header .logo-img') }
    })
    check(`H-L2 前台 ${route} 品牌文字样式生效`, st.text === brand && st.fs === '30px' && st.color === 'rgb(17, 34, 51)' && st.fw === '500' && st.fstyle === 'italic', JSON.stringify(st))
    check(`H-L3 前台 ${route} Header 按钮文案/链接`, st.ctaText === ctaText && st.ctaHref === '/contact', JSON.stringify({ ctaText: st.ctaText, ctaHref: st.ctaHref }))
  }
  // 无 logo 时 .logo-mark 同效（用页面注入模拟：移除 logo 节点不可行，检查 CSS 规则即可）
  const noLogoRule = await front.evaluate(() => {
    const rules = Array.from(document.styleSheets).flatMap((s) => { try { return Array.from(s.cssRules) } catch { return [] } })
    const find = (selector) => {
      for (const r of rules) {
        if (r.selectorText && r.selectorText.includes(selector)) return r.style.cssText
        if (r.cssRules) {
          for (const rr of r.cssRules) if (rr.selectorText && rr.selectorText.includes(selector)) return rr.style.cssText
        }
      }
      return ''
    }
    return { brand: find('.brand-text'), mark: find('.logo-mark') }
  })
  check('H-L2 .logo-mark 同用品牌文字样式变量', noLogoRule.mark.includes('--brand-size') && noLogoRule.mark.includes('--brand-style') && noLogoRule.brand.includes('--brand-color'), JSON.stringify(noLogoRule))

  // Contact 表单与悬浮询单占位 = marker
  await front.goto(BASE + '/contact', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.contact-form', { timeout: 20000 })
  await front.waitForTimeout(700)
  const contactPhs = await front.locator('.contact-form input').evaluateAll((els) => els.map((el) => el.placeholder))
  const floatPhs = await front.locator('.inq-form input').evaluateAll((els) => els.map((el) => el.placeholder))
  check('H-L3 Contact 表单询单占位=marker', contactPhs.includes(ph), JSON.stringify(contactPhs))
  check('H-L3 悬浮询单占位=marker', floatPhs.includes(ph), JSON.stringify(floatPhs))

  // 审计
  const audit = (await apiJson('/admin/audit-logs?page=1&size=30', {}, token)).data || {}
  const records = audit.records || audit.data?.records || []
  check('H-L4 审计含 更新首页内容：Header 与询单占位', records.some((r) => String(r.action || '').includes('Header 与询单占位')), String(records.length))

  // ===== H-L4 负向 API =====
  const bads = [
    ['Size 9', { 'global.header.brandTextSize': '9' }],
    ['Size 73', { 'global.header.brandTextSize': '73' }],
    ['Size abc', { 'global.header.brandTextSize': 'abc' }],
    ['Color', { 'global.header.brandTextColor': 'red' }],
    ['Weight 600', { 'global.header.brandTextWeight': '600' }],
    ['Italic', { 'global.header.brandTextItalic': 'yes' }],
    ['未知键', { 'global.header.unknown': 'x' }],
  ]
  for (const [label, payload] of bads) {
    const res = await apiJson('/admin/page-content/home/header', { method: 'PUT', body: JSON.stringify(payload) }, token)
    check('H-L4 拒绝 ' + label, res.status === 400, String(res.status))
  }

  // 截图
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await waitBlock()
  await page.locator('.style-panel:not(.home-seo-panel) summary').click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/home-header-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/home-header-390.png`, fullPage: false })

  check('无 JS 错误（后台/前台）', jsErrors.length === 0 && frontErrors.length === 0, [...jsErrors, ...frontErrors].slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    const restorePayload = {}
    for (const key of HEADER_KEYS) restorePayload[key] = beforeHeader[key] ?? ''
    const res = await apiJson('/admin/page-content/home/header', { method: 'PUT', body: JSON.stringify(restorePayload) }, token)
    check('快照恢复：Header 区块 PUT 200', res.status === 200, String(res.status))
    const afterAll = (await apiJson('/admin/settings', {}, token)).data || {}
    const afterPub = (await apiJson('/settings/public', {}, token)).data || {}
    const drift = HEADER_KEYS.filter((k) => (beforeHeader[k] ?? '') !== (afterAll[k] ?? ''))
    check('快照恢复：Header 区块 drift=0', drift.length === 0, drift.join(','))
    const pubDrift = HEADER_KEYS.filter((k) => (beforePublic[k] ?? '') !== (afterPub[k] ?? ''))
    check('快照恢复：公开接口 drift=0', pubDrift.length === 0, pubDrift.join(','))
  } catch (e) {
    check('快照恢复流程', false, e.message)
  }
  await browser.close()
  console.log(`\n==== 首页 Header 区块与颜色控件: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
