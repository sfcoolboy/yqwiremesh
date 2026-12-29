import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const suffix = '[P3TEST]'

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

async function login(page) {
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })
  await login(page)

  // 首页内容
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  check('首页内容 1 个 h1', await page.locator('h1').count() === 1)
  check('首页内容 9 个区块页签', await page.locator('.block-tab').count() === 9)
  const saveBtn = page.locator('.a-sticky-actions .btn-save')
  check('未修改时保存禁用', await saveBtn.isDisabled())

  const firstInput = page.locator('.field-group .a-input').first()
  const originalHero = await firstInput.inputValue()
  await firstInput.fill(originalHero + suffix)
  check('修改后保存可用', !(await saveBtn.isDisabled()))
  await saveBtn.click()
  await page.waitForSelector('.a-stack .ok', { timeout: 15000 })
  check('首页内容保存成功', await page.locator('.a-stack .ok').count() === 1)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  try { await page.waitForFunction((v) => (document.querySelector('.field-group .a-input')?.value || '').includes(v), suffix, { timeout: 10000 }) } catch {}
  const afterHero = await page.locator('.field-group .a-input').first().inputValue()
  check('刷新后保存值生效', afterHero.includes(suffix), JSON.stringify({ expected: suffix, actual: afterHero }))
  await page.locator('.field-group .a-input').first().fill(originalHero)
  await page.locator('.a-sticky-actions .btn-save').click()
  await page.waitForSelector('.a-stack .ok', { timeout: 15000 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('首页内容恢复原值', (await page.locator('.field-group .a-input').first().inputValue()) === originalHero)

  // 离开守卫
  await page.locator('.field-group .a-input').first().fill(originalHero + ' dirty')
  await page.locator('.a-nav-item:has-text("数据看板")').click()
  await page.waitForTimeout(500)
  check('未保存离开出现确认', await page.locator('.a-modal:has-text("离开当前页面")').count() === 1)
  await page.click('.a-modal-foot button:has-text("取消")')
  await page.waitForTimeout(300)
  check('取消离开留在首页内容', page.url().includes('/admin/content/home'))
  await page.locator('.field-group .a-input').first().fill(originalHero)

  // 工厂图上限
  await page.locator('.block-tab', { hasText: '工厂展示' }).first().click()
  await page.waitForTimeout(800)
  const countText = await page.locator('.factory-count').innerText()
  check('工厂图计数含 / 4', countText.includes('/ 4'), countText)

  // 其他页面文案
  await page.goto(BASE + '/admin/settings', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('页面文案 1 个 h1', await page.locator('h1').count() === 1)
  check('页面文案 7 个页签', await page.locator('.copy-tab').count() === 7)
  let tabFieldsOk = 0
  for (let i = 0; i < 7; i++) {
    await page.locator('.copy-tab').nth(i).click()
    await page.waitForTimeout(400)
    const fields = await page.locator('.a-panel .a-field').count()
    if (fields > 0) tabFieldsOk++
  }
  check('8 个页签均有字段', tabFieldsOk === 8, `${tabFieldsOk}/8`)

  await page.locator('.copy-tab').first().click()
  await page.waitForTimeout(400)
  const firstSetting = page.locator('.a-panel .a-input').first()
  const originalCopy = await firstSetting.inputValue()
  await firstSetting.fill(originalCopy + suffix)
  await page.click('button:has-text("保存文案")')
  try { await page.waitForFunction(() => !!document.querySelector('.a-success-text'), null, { timeout: 15000 }) } catch {}
  check('页面文案保存成功', await page.locator('.a-success-text').count() >= 1)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('刷新后页面文案生效', (await page.locator('.a-panel .a-input').first().inputValue()).includes(suffix))
  await page.locator('.a-panel .a-input').first().fill(originalCopy)
  await page.click('button:has-text("保存文案")')
  await page.waitForTimeout(1500)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('页面文案恢复原值', (await page.locator('.a-panel .a-input').first().inputValue()) === originalCopy)

  // 只读权限
  const originalUser = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    if (!raw) return
    const u = JSON.parse(raw)
    u.superAdmin = false
    u.permissions = (u.permissions || []).filter((p) => p !== 'settings.edit')
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('只读隐藏页面文案保存', await page.locator('button:has-text("保存文案")').count() === 0)
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('只读隐藏首页保存', await page.locator('.a-sticky-actions .btn-save').isDisabled())
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, originalUser)
  await page.reload({ waitUntil: 'networkidle' })

  // 390
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('390 首页内容无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.goto(BASE + '/admin/settings', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('390 页面文案无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  check('P3b 无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}

