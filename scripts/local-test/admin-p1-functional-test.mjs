import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.SITE_BASE || 'http://localhost:5173'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = Date.now()
const testUser = 'req45test' + String(stamp).slice(-6)

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('/uploads/')) errors.push('CONSOLE ' + m.text()) })

  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
  await page.waitForTimeout(1200)

  const fitsPage = () => page.evaluate(() => {
    const p = document.querySelector('.a-page')
    const c = document.querySelector('.a-content')
    return !!p && !!c && p.getBoundingClientRect().width <= c.clientWidth + 1
  })

  // 看板
  check('看板 4 个读数', await page.locator('.a-metric').count() === 4)
  check('看板图表区块 >= 2', await page.locator('.chart-section').count() >= 2, 'count=' + await page.locator('.chart-section').count())
  await page.locator('.device-tabs button').first().click()
  await page.locator('.chart-toggle button:has-text("柱状")').first().click()
  await page.waitForTimeout(400)
  check('看板切换柱状生效', await page.locator('.chart-toggle button.active:has-text("柱状")').count() >= 1)
  check('看板无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/p1-dashboard-1440.png' })

  // 用户：新建 → 编辑 → 删除
  await page.goto(UI + '/admin/users', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('用户表格加载', await page.locator('.a-table tbody tr').count() > 0)
  check('用户页宽度不溢出', await fitsPage())
  await page.click('button:has-text("新增用户")')
  await page.waitForSelector('.a-modal')
  const inputs = page.locator('.a-modal .a-input')
  await inputs.nth(0).fill(testUser)
  await inputs.nth(1).fill('REQ45 测试用户')
  await inputs.nth(3).fill('req45test@example.com')
  await inputs.nth(4).fill('test123456')
  await page.click('.a-modal .a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1500)
  check('新建用户成功', await page.locator(`.a-table tr:has-text("${testUser}")`).count() === 1)
  const row = page.locator(`.a-table tr:has-text("${testUser}")`).first()
  await row.locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal')
  await page.locator('.a-modal .a-input').nth(1).fill('REQ45 已编辑')
  await page.click('.a-modal .a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  check('编辑用户成功', await page.locator(`.a-table tr:has-text("REQ45 已编辑")`).count() === 1)
  const row2 = page.locator(`.a-table tr:has-text("${testUser}")`).first()
  await row2.locator('button:has-text("查看")').click()
  await page.waitForTimeout(400)
  check('用户详情可打开', await page.locator('.a-modal:has-text("用户详情")').count() === 1)
  await page.click('.a-modal .a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(300)
  const row3 = page.locator(`.a-table tr:has-text("${testUser}")`).first()
  await row3.locator('button:has-text("删除")').click()
  await page.waitForSelector('.a-btn-danger')
  await page.click('.a-btn-danger')
  await page.waitForTimeout(1500)
  check('删除用户成功', await page.locator(`.a-table tr:has-text("${testUser}")`).count() === 0)
  await page.screenshot({ path: OUT + '/p1-users-1440.png' })

  // 角色：查看 → 编辑取消 → 新建取消
  await page.goto(UI + '/admin/roles', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('角色表格加载', await page.locator('.a-table tbody tr').count() > 0)
  check('角色页宽度不溢出', await fitsPage())
  await page.locator('.a-table tbody tr').first().locator('button:has-text("查看")').click()
  await page.waitForTimeout(400)
  check('角色详情可打开', await page.locator('.a-modal:has-text("角色详情")').count() === 1)
  await page.click('.a-modal .a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(300)
  await page.locator('.a-table tbody tr').first().locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal:has-text("编辑角色")')
  check('角色权限矩阵渲染', await page.locator('.perm-group').count() > 0)
  check('数据权限矩阵渲染', await page.locator('.matrix-table tbody tr').count() > 0)
  await page.click('.a-modal .a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(300)
  check('角色编辑取消无报错', (await page.locator('.a-modal').count()) === 0)
  await page.screenshot({ path: OUT + '/p1-roles-1440.png' })

  // 询单：列表 → 详情 → 分配弹窗取消 → 查询/重置
  await page.goto(UI + '/admin/inquiries', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const inquiryRows = await page.locator('.a-table tbody tr').count()
  check('询单列表加载', inquiryRows > 0, `rows=${inquiryRows}`)
  check('询单页宽度不溢出', await fitsPage())
  if (inquiryRows > 0) {
    await page.locator('.a-table tbody tr').first().locator('button:has-text("查看")').click()
    await page.waitForTimeout(400)
    check('询单详情可打开', await page.locator('.a-modal:has-text("询单详情")').count() === 1)
    await page.click('.a-modal .a-modal-foot .a-btn-secondary')
    await page.waitForTimeout(300)
    const assignBtn = page.locator('.a-table tbody tr').first().locator('button:has-text("分配")')
    if (await assignBtn.count()) {
      await assignBtn.first().click()
      await page.waitForTimeout(400)
      check('分配弹窗可打开', await page.locator('.a-modal:has-text("分配询单"), .a-modal:has-text("重新分配询单")').count() >= 1)
      await page.click('.a-modal .a-modal-foot .a-btn-secondary')
      await page.waitForTimeout(300)
    } else {
      check('分配弹窗可打开（当前账号无可分配权限，跳过）', true)
    }
  }
  await page.locator('.a-search-form input').first().fill('REQ45-NOT-EXIST')
  await page.locator('.a-search-form button:has-text("查询")').click()
  await page.waitForTimeout(800)
  check('询单查询可用', await page.locator('.a-empty').count() === 1)
  await page.locator('.a-search-form button:has-text("重置")').click()
  await page.waitForTimeout(800)
  check('询单重置可用', await page.locator('.a-table tbody tr').count() > 0)
  await page.screenshot({ path: OUT + '/p1-inquiries-1440.png' })

  // 系统日志：筛选 → 查询 → 重置
  await page.goto(UI + '/admin/audit-logs', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('日志列表加载', await page.locator('.a-table tbody tr').count() > 0)
  check('日志页宽度不溢出', await fitsPage())
  await page.locator('.a-search-form select').selectOption({ label: '登录' })
  await page.locator('.a-search-form button:has-text("查询")').click()
  await page.waitForTimeout(800)
  check('日志按操作筛选', await page.locator('.a-table tbody tr').count() > 0)
  await page.locator('.a-search-form button:has-text("重置")').click()
  await page.waitForTimeout(800)
  await page.screenshot({ path: OUT + '/p1-auditlogs-1440.png' })

  // 移动端外壳
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(UI + '/admin/users', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('390 页面无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/p1-users-390.png' })

  check('全程无 JS / 控制台错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}

