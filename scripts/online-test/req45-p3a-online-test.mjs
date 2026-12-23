import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = String(Date.now()).slice(-5)
const groupName = 'REQ45-NAVGROUP-' + stamp
const linkLabel = 'REQ45-NAVLINK-' + stamp
const childLabel = 'REQ45-NAVCHILD-' + stamp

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
let emailTouched = false
let emailOriginal = null

async function login(page) {
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
}

async function confirmDelete(page) {
  await page.waitForSelector('.a-btn-danger')
  await page.click('.a-btn-danger')
  await page.waitForTimeout(1000)
}

async function waitRow(page, text, exists) {
  try {
    await page.waitForFunction(({ txt, want }) => {
      const rows = [...document.querySelectorAll('.a-table tbody tr')]
      return rows.some((tr) => (tr.textContent || '').includes(txt)) === want
    }, { txt: text, want: exists }, { timeout: 12000 })
  } catch {}
}

async function deleteNavItem(page, text) {
  await page.goto(BASE + '/admin/navigation', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  for (const tab of ['导航结构', '导航分组']) {
    await page.click(`.nav-tab:has-text("${tab}")`)
    await page.waitForTimeout(400)
    for (let i = 0; i < 6; i++) {
      const row = page.locator(`.a-table tbody tr:has-text("${text}")`).first()
      if (!(await row.count())) break
      await row.locator('button:has-text("删除")').click()
      await confirmDelete(page)
    }
  }
}

async function readEmail(page) {
  return page.evaluate(() => {
    const val = (label) => {
      const field = Array.from(document.querySelectorAll('.a-field')).find((el) => el.textContent?.includes(label))
      const input = field?.querySelector('input')
      return input ? input.value : ''
    }
    const checks = Array.from(document.querySelectorAll('.a-check input')).map((el) => el.checked)
    return { host: val('SMTP 主机'), port: val('SMTP 端口'), user: val('发件邮箱'), recipient: val('收件邮箱'), checks }
  })
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })
  await login(page)

  // 清理历史临时数据
  await deleteNavItem(page, 'REQ45-NAV')

  // 导航：结构
  await page.goto(BASE + '/admin/navigation', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('导航页 1 个 h1', await page.locator('h1').count() === 1)
  const menuRows = await page.locator('.a-table tbody tr').count()
  check('导航结构加载', menuRows > 0, `rows=${menuRows}`)
  await page.click('.nav-tab:has-text("导航分组")')
  await page.waitForTimeout(500)
  check('分组页签切换', await page.locator('.nav-tab.active:has-text("导航分组")').count() === 1)
  check('分组表格加载', await page.locator('.a-table tbody tr').count() > 0)

  // 新增分组
  await page.click('button:has-text("新增导航分组")')
  await page.waitForSelector('.a-modal:has-text("新增导航分组")')
  check('分组弹窗结构', await page.locator('.a-modal-head').count() === 1 && await page.locator('.a-modal-body').count() === 1 && await page.locator('.a-modal-foot').count() === 1)
  await page.fill('input[placeholder="如 Cable"]', groupName)
  await page.locator('.a-field:has-text("状态") select').selectOption('DRAFT')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  check('新增分组成功', await page.locator(`.a-table tbody tr:has-text("${groupName}")`).count() === 1)

  // 新增一级链接 + 子项
  await page.click('.nav-tab:has-text("导航结构")')
  await page.waitForTimeout(500)
  await page.click('button:has-text("新增一级导航")')
  await page.waitForSelector('.a-modal:has-text("新增导航")')
  check('导航弹窗结构', await page.locator('.a-modal-head').count() === 1 && await page.locator('.a-modal-body').count() === 1 && await page.locator('.a-modal-foot').count() === 1)
  await page.fill('input[placeholder="如 Cable"]', linkLabel)
  await page.locator('.a-field:has-text("类型") select').selectOption('LINK')
  await page.fill('input[placeholder="/factory 或 https://..."]', '/factory')
  await page.locator('.a-field:has-text("状态") select').selectOption('DRAFT')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  await waitRow(page, linkLabel, true)
  const parentRow = page.locator(`.a-table tbody tr:not(.child-row):has-text("${linkLabel}")`).first()
  check('新增一级导航成功', await parentRow.count() === 1)
  await parentRow.locator('button:has-text("加子项")').click()
  await page.waitForSelector('.a-modal:has-text("新增子项")')
  await page.fill('input[placeholder="如 Cable"]', childLabel)
  await page.fill('input[placeholder="/factory 或 https://..."]', '/news')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  await waitRow(page, childLabel, true)
  check('新增子项成功', await page.locator(`.child-row:has-text("${childLabel}")`).count() === 1)

  // 编辑一级导航
  await parentRow.locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal:has-text("编辑导航")')
  await page.fill('input[placeholder="如 Cable"]', linkLabel + '-E')
  await page.click('.a-modal-foot .a-btn-primary')
  await waitRow(page, linkLabel + '-E', true)
  check('编辑导航成功', await page.locator(`.a-table tbody tr:not(.child-row):has-text("${linkLabel}-E")`).count() === 1)

  // 删除子项/父项/分组
  await page.locator(`.child-row:has-text("${childLabel}")`).first().locator('button:has-text("删除")').click()
  await confirmDelete(page)
  await waitRow(page, childLabel, false)
  check('删除子项成功', await page.locator(`.child-row:has-text("${childLabel}")`).count() === 0)
  await page.locator(`.a-table tbody tr:not(.child-row):has-text("${linkLabel}-E")`).first().locator('button:has-text("删除")').click()
  await confirmDelete(page)
  await waitRow(page, linkLabel + '-E', false)
  check('删除一级导航成功', await page.locator(`.a-table tbody tr:has-text("${linkLabel}-E")`).count() === 0)
  await page.click('.nav-tab:has-text("导航分组")')
  await page.waitForTimeout(500)
  await page.locator(`.a-table tbody tr:has-text("${groupName}")`).first().locator('button:has-text("删除")').click()
  await confirmDelete(page)
  await waitRow(page, groupName, false)
  check('删除分组成功', await page.locator(`.a-table tbody tr:has-text("${groupName}")`).count() === 0)
  await deleteNavItem(page, 'REQ45-NAV')
  await page.goto(BASE + '/admin/navigation', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const menuLeft = await page.locator('.a-table tbody tr:has-text("REQ45-NAV")').count()
  await page.click('.nav-tab:has-text("导航分组")')
  await page.waitForTimeout(500)
  const groupLeft = await page.locator('.a-table tbody tr:has-text("REQ45-NAV")').count()
  check('清理临时导航', menuLeft === 0 && groupLeft === 0, `menu=${menuLeft},group=${groupLeft}`)

  // 邮件：保存/恢复
  await page.goto(BASE + '/admin/email-settings', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  emailOriginal = await readEmail(page)
  check('邮件页 2 个面板', await page.locator('.a-panel').count() === 2)
  await page.fill('.a-field:has-text("SMTP 主机") input', 'smtp.req45.test')
  await page.fill('.a-field:has-text("SMTP 端口") input', '2525')
  await page.fill('.a-field:has-text("收件邮箱") input', 'req45@example.test')
  emailTouched = true
  await page.click('button:has-text("保存设置")')
  await page.waitForSelector('.a-success-text', { timeout: 10000 })
  check('邮件保存成功', await page.locator('.a-success-text').count() === 1)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const savedEmail = await readEmail(page)
  check('邮件刷新后保持', savedEmail.host === 'smtp.req45.test' && savedEmail.recipient === 'req45@example.test')
  await page.fill('.a-field:has-text("SMTP 主机") input', emailOriginal.host)
  await page.fill('.a-field:has-text("SMTP 端口") input', emailOriginal.port)
  await page.fill('.a-field:has-text("收件邮箱") input', emailOriginal.recipient)
  await page.click('button:has-text("保存设置")')
  await page.waitForTimeout(1200)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const restored = await readEmail(page)
  check('邮件恢复原值', restored.host === emailOriginal.host && restored.recipient === emailOriginal.recipient)
  emailTouched = false

  // 只读权限
  await page.goto(BASE + '/admin/navigation', { waitUntil: 'networkidle' })
  const originalUser = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    if (!raw) return
    const u = JSON.parse(raw)
    u.superAdmin = false
    u.permissions = (u.permissions || []).filter((p) => !p.endsWith('.manage') && !p.endsWith('.edit'))
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('只读隐藏导航新增', await page.locator('button:has-text("新增一级导航")').count() === 0)
  await page.goto(BASE + '/admin/email-settings', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('只读隐藏邮件保存', await page.locator('button:has-text("保存设置")').count() === 0)
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, originalUser)
  await page.reload({ waitUntil: 'networkidle' })

  // 390
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/navigation', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('390 导航无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/p3-online-navigation-390.png' })
  await page.goto(BASE + '/admin/email-settings', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check('390 邮件无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  check('P3a 无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
  try {
    emailTouched = false
  } catch { /* ignore */ }
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
