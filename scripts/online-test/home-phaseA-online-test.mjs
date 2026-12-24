import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
let pass = 0, fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const apiLogin = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) }).then((r) => r.json())
const apiAuth = { Authorization: 'Bearer ' + apiLogin.token }
const readApps = () => fetch(BASE + '/api/admin/page-content/home/applications', { headers: apiAuth }).then((r) => r.json())
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const before = await page.locator('.brand-text,.logo-mark').first().evaluate((e) => getComputedStyle(e).color)
  await page.locator('.logo').click()
  const samples = []
  for (const wait of [0, 50, 150, 300]) {
    await page.waitForTimeout(wait)
    samples.push(await page.locator('.brand-text,.logo-mark').first().evaluate((e) => getComputedStyle(e).color))
  }
  check('线上 Logo 无深蓝闪色', !samples.some((c) => c.includes('0, 40, 86')), `${before} / ${samples.join('|')}`)
  await page.waitForTimeout(1000)
  await page.locator('.applications-band').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const initial = await page.locator('.yq-main').evaluate((e) => {
    const s = getComputedStyle(e)
    return { rgb: s.getPropertyValue('--app-overlay-rgb').trim(), opacity: s.getPropertyValue('--app-overlay-opacity').trim(), height: s.getPropertyValue('--app-overlay-height').trim() }
  })
  check('线上遮罩变量存在', Boolean(initial.rgb && initial.opacity && initial.height), JSON.stringify(initial))

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell', { timeout: 20000 })
  await page.click('.block-tab:has-text("行业应用")')
  await page.waitForTimeout(700)
  const group = page.locator('.field-group').filter({ hasText: '图片遮罩' })
  check('线上后台遮罩三项', await group.locator('.a-field-label').count() === 3)
  const inputs = group.locator('input')
  await inputs.nth(0).fill('#ff0000')
  await inputs.nth(1).fill('100')
  await inputs.nth(2).fill('70')
  await page.locator('.save-row .btn-save').click()
  await page.waitForSelector('.save-row .ok', { timeout: 20000 })
  check('线上遮罩保存成功', true)
  const saved = await readApps()
  check('线上遮罩配置已保存', saved['home.applications.overlayColor'] === '#ff0000' && saved['home.applications.overlayOpacity'] === '100' && saved['home.applications.overlayHeight'] === '70', JSON.stringify({ c: saved['home.applications.overlayColor'], o: saved['home.applications.overlayOpacity'], h: saved['home.applications.overlayHeight'] }))
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const live = await page.locator('.yq-main').evaluate((e) => {
    const s = getComputedStyle(e)
    return { rgb: s.getPropertyValue('--app-overlay-rgb').trim(), opacity: s.getPropertyValue('--app-overlay-opacity').trim(), height: s.getPropertyValue('--app-overlay-height').trim() }
  })
  check('线上遮罩刷新即生效', live.rgb === '255, 0, 0' && live.opacity === '1' && live.height === '70%', JSON.stringify(live))

  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell', { timeout: 20000 })
  await page.click('.block-tab:has-text("行业应用")')
  await page.waitForTimeout(600)
  const g2 = page.locator('.field-group').filter({ hasText: '图片遮罩' })
  const i2 = g2.locator('input')
  await i2.nth(0).fill('#f5f6f7')
  await i2.nth(1).fill('100')
  await i2.nth(2).fill('50')
  await page.locator('.save-row .btn-save').click()
  await page.waitForSelector('.save-row .ok', { timeout: 20000 })
  check('线上遮罩恢复默认', true)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1000)
  check('线上首页 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('线上 Phase A 无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message); fail++; failures.push('exception: ' + err.message)
} finally { await browser.close() }
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) { console.log('FAILED: ' + failures.join('; ')); process.exitCode = 1 }
