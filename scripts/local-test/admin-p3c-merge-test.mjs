import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const suffix = '[P3CMERGE]'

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

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  check('侧栏无展会管理', await page.locator('.a-nav-item:has-text("展会管理")').count() === 0)

  await page.goto(BASE + '/admin/home-news', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  check('旧地址重定向到新闻页签', page.url().includes('/admin/content/home?block=news'), page.url())
  check('新闻与展会页签激活', await page.locator('.block-tab.active:has-text("新闻与展会")').count() === 1)
  check('展位编辑器 4 槽', await page.locator('.slot-card').count() === 4)
  check('展位预览区存在', await page.locator('.preview-card').count() === 1)
  check('保存展会按钮存在', await page.locator('button:has-text("保存展会配置")').count() === 1)
  check('无新闻区副标题字段', await page.locator('.a-field-label:has-text("新闻区副标题")').count() === 0)
  check('新闻区仅保留有用字段', await page.locator('.field-group:has-text("新闻区") .a-field-label').count() === 2)

  // 文案保存/恢复
  const newsTitleInput = page.locator('.field-group:has-text("新闻区") .a-input').first()
  const originalTitle = await newsTitleInput.inputValue()
  await newsTitleInput.fill(originalTitle + suffix)
  await page.locator('.a-sticky-actions .btn-save').click()
  await page.waitForSelector('.a-stack .ok', { timeout: 15000 })
  check('文案保存成功', await page.locator('.a-stack .ok').count() === 1)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('刷新后仍在新闻页签', await page.locator('.block-tab.active:has-text("新闻与展会")').count() === 1)
  const afterTitle = await page.locator('.field-group:has-text("新闻区") .a-input').first().inputValue()
  check('文案保存值生效', afterTitle.includes(suffix), JSON.stringify(afterTitle))
  await page.locator('.field-group:has-text("新闻区") .a-input').first().fill(originalTitle)
  await page.locator('.a-sticky-actions .btn-save').click()
  await page.waitForTimeout(1200)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('文案恢复原值', (await page.locator('.field-group:has-text("新闻区") .a-input').first().inputValue()) === originalTitle)

  // 展位原样保存
  const statusesBefore = await page.locator('.slot-status').allTextContents()
  const tabsBefore = await page.locator('.preview-tabs button').count()
  await page.click('button:has-text("保存展会配置")')
  await page.waitForSelector('.a-success-text', { timeout: 15000 })
  check('展位原样保存成功', await page.locator('.a-success-text').count() === 1)
  check('保存后槽位数量不变', await page.locator('.slot-card').count() === 4)
  const statusesAfter = await page.locator('.slot-status').allTextContents()
  check('保存后展位状态不变', JSON.stringify(statusesAfter) === JSON.stringify(statusesBefore), `${tabsBefore} preview tabs`)
  check('预览标签数一致', await page.locator('.preview-tabs button').count() === tabsBefore)

  // 权限
  const originalUser = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    if (!raw) return
    const u = JSON.parse(raw)
    u.superAdmin = false
    u.permissions = (u.permissions || []).filter((p) => p !== 'home.news.manage')
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('无展位权限隐藏保存', await page.locator('button:has-text("保存展会配置")').count() === 0)
  check('无展位权限显示只读提示', await page.locator('.readonly-hint').count() === 1)
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, originalUser)
  await page.reload({ waitUntil: 'networkidle' })

  // 390
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/content/home?block=news', { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('390 合并页无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  // 前台核验
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('前台展会区存在', await page.locator('.news-band').count() === 1)
  check('前台展会标签 >=3', await page.locator('.home-news-tabs .tab-button').count() >= 3)
  check('前台新闻查看更多文案存在', (await page.locator('.home-news-band').innerText()).includes('Learn More'))
  check('前台无新闻副标题节点', await page.locator('.home-news-band .subtitle').count() === 0)
  await page.screenshot({ path: OUT + '/p3c-home-news-band.png', fullPage: false })

  check('P3c 无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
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
