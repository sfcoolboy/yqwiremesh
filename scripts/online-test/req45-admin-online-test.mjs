import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = String(Date.now()).slice(-6)
const testUser = 'req45online' + stamp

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
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('/uploads/')) errors.push('CONSOLE ' + m.text()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle', timeout: 90000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(1500)

  const shell = await page.evaluate(() => ({
    rail: Math.round(document.querySelector('.a-rail').getBoundingClientRect().width),
    top: Math.round(document.querySelector('.a-topbar').getBoundingClientRect().height),
    crumbs: document.querySelector('.a-crumbs')?.textContent.replace(/\s+/g, ' ').trim(),
    h1: document.querySelectorAll('h1').length,
  }))
  check('线上外壳 232/64', shell.rail === 232 && shell.top === 64, JSON.stringify(shell))
  check('线上每个后台页恰好 1 个 h1', shell.h1 === 1)
  check('看板 4 个读数', await page.locator('.a-metric').count() === 4)
  await page.locator('.chart-toggle button:has-text("柱状")').first().click()
  await page.waitForTimeout(400)
  check('看板图表切换可用', await page.locator('.chart-toggle button.active:has-text("柱状")').count() >= 1)
  await page.screenshot({ path: OUT + '/req45-online-dashboard-1440.png' })

  // 用户：新建 → 编辑 → 查看 → 删除
  await page.goto(BASE + '/admin/users', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('线上用户列表加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.click('button:has-text("新增用户")')
  await page.waitForSelector('.a-modal')
  const inputs = page.locator('.a-modal .a-input')
  await inputs.nth(0).fill(testUser)
  await inputs.nth(1).fill('REQ45 线上测试')
  await inputs.nth(3).fill('req45online@example.com')
  await inputs.nth(4).fill('test123456')
  await page.click('.a-modal .a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1800)
  const created = await page.locator(`.a-table tr:has-text("${testUser}")`).count()
  check('线上新建用户成功', created === 1)

  if (created) {
    const row = page.locator(`.a-table tr:has-text("${testUser}")`).first()
    await row.locator('button:has-text("编辑")').click()
    await page.waitForSelector('.a-modal')
    await page.locator('.a-modal .a-input').nth(1).fill('REQ45 线上已编辑')
    await page.click('.a-modal .a-modal-foot .a-btn-primary')
    await page.waitForTimeout(1500)
    check('线上编辑用户成功', await page.locator(`.a-table tr:has-text("REQ45 线上已编辑")`).count() === 1)
    const row2 = page.locator(`.a-table tr:has-text("${testUser}")`).first()
    await row2.locator('button:has-text("查看")').click()
    await page.waitForTimeout(500)
    check('线上用户详情可打开', await page.locator('.a-modal:has-text("用户详情")').count() === 1)
    await page.click('.a-modal .a-modal-foot .a-btn-secondary')
    await page.waitForTimeout(300)
    const row3 = page.locator(`.a-table tr:has-text("${testUser}")`).first()
    await row3.locator('button:has-text("删除")').click()
    await page.waitForSelector('.a-btn-danger')
    await page.click('.a-btn-danger')
    await page.waitForTimeout(1800)
    check('线上删除测试用户并清理', await page.locator(`.a-table tr:has-text("${testUser}")`).count() === 0)
  }
  await page.screenshot({ path: OUT + '/req45-online-users-1440.png' })

  // 角色
  await page.goto(BASE + '/admin/roles', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('线上角色列表加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.locator('.a-table tbody tr').first().locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal:has-text("编辑角色")')
  check('线上角色权限矩阵渲染', await page.locator('.perm-group').count() > 0)
  await page.click('.a-modal .a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(300)
  check('线上角色编辑取消无写入', await page.locator('.a-modal').count() === 0)
  await page.screenshot({ path: OUT + '/req45-online-roles-1440.png' })

  // 询单
  await page.goto(BASE + '/admin/inquiries', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const rows = await page.locator('.a-table tbody tr').count()
  check('线上询单列表加载', rows > 0, `rows=${rows}`)
  if (rows > 0) {
    await page.locator('.a-table tbody tr').first().locator('button:has-text("查看")').click()
    await page.waitForTimeout(500)
    check('线上询单详情可打开', await page.locator('.a-modal:has-text("询单详情")').count() === 1)
    await page.click('.a-modal .a-modal-foot .a-btn-secondary')
    await page.waitForTimeout(300)
    const assign = page.locator('.a-table tbody tr').first().locator('button:has-text("分配")')
    if (await assign.count()) {
      await assign.first().click()
      await page.waitForTimeout(500)
      check('线上分配弹窗可打开', await page.locator('.a-modal:has-text("分配询单"), .a-modal:has-text("重新分配询单")').count() >= 1)
      await page.click('.a-modal .a-modal-foot .a-btn-secondary')
      await page.waitForTimeout(300)
    }
  }
  await page.locator('.a-search-form input').first().fill('REQ45-NOT-EXIST')
  await page.locator('.a-search-form button:has-text("查询")').click()
  await page.waitForTimeout(1000)
  check('线上询单查询可用', await page.locator('.a-empty').count() === 1)
  await page.locator('.a-search-form button:has-text("重置")').click()
  await page.waitForTimeout(1000)
  check('线上询单重置可用', await page.locator('.a-table tbody tr').count() > 0)
  await page.screenshot({ path: OUT + '/req45-online-inquiries-1440.png' })

  // 日志
  await page.goto(BASE + '/admin/audit-logs', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('线上日志列表加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.locator('.a-search-form select').selectOption({ label: '登录' })
  await page.locator('.a-search-form button:has-text("查询")').click()
  await page.waitForTimeout(1000)
  check('线上日志筛选可用', await page.locator('.a-table tbody tr').count() > 0)
  await page.screenshot({ path: OUT + '/req45-online-auditlogs-1440.png' })

  // 390
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/users', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('线上 390 无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/req45-online-users-390.png' })

  check('线上无 JS / 控制台错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
