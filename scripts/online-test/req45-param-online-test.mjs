import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = String(Date.now()).slice(-5)
const paramName = 'REQ45-PARAM-' + stamp
const paramEdited = 'REQ45-PARAM-EDIT-' + stamp
const newsCat = 'REQ45-NEWSCAT-' + stamp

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
const errors = []

async function login(page) {
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
}

async function deleteParamByName(page, name) {
  await page.goto(BASE + '/admin/categories/params', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.fill('.a-search-form input', name)
  await page.click('.a-search-actions .a-btn-primary')
  await page.waitForTimeout(500)
  const row = page.locator(`.a-table tbody tr:has-text("${name}")`).first()
  if (!(await row.count())) return true
  await row.locator('button:has-text("删除")').click()
  await page.waitForSelector('.a-btn-danger')
  await page.click('.a-btn-danger')
  for (let i = 0; i < 20; i++) {
    if (!(await page.locator(`.a-table tbody tr:has-text("${name}")`).count())) return true
    await page.waitForTimeout(400)
  }
  return false
}

async function deleteNewsCat(page, name) {
  await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.click('.cat-tab:has-text("新闻类目")')
  await page.waitForTimeout(700)
  const row = page.locator(`.a-table tbody tr:has-text("${name}")`).first()
  if (!(await row.count())) return true
  await row.locator('button:has-text("删除")').click()
  await page.waitForSelector('.a-btn-danger')
  await page.click('.a-btn-danger')
  for (let i = 0; i < 20; i++) {
    if (!(await page.locator(`.a-table tbody tr:has-text("${name}")`).count())) return true
    await page.waitForTimeout(400)
  }
  return false
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })
  await login(page)
  await deleteParamByName(page, paramEdited)
  await deleteParamByName(page, paramName)

  // 1 入口跳转与页面结构
  await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.click('button:has-text("产品参数设置")')
  await page.waitForURL('**/admin/categories/params', { timeout: 20000 })
  await page.waitForTimeout(900)
  check('参数页独立路由', page.url().endsWith('/admin/categories/params'))
  check('参数页仅 1 个 h1', await page.locator('h1').count() === 1)
  check('参数页无旧弹窗', await page.locator('.param-modal').count() === 0)
  check('侧栏类目管理高亮', await page.locator('.a-nav-item.is-active:has-text("类目管理")').count() >= 1)
  const initialRows = await page.locator('.a-table tbody tr').count()
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('参数页刷新保持', page.url().endsWith('/admin/categories/params'), `rows=${initialRows}`)

  // 2 新增 + 空名称负向
  await page.click('button:has-text("新增参数")')
  await page.waitForSelector('.a-modal:has-text("新增参数")')
  check('新增参数弹窗结构', await page.locator('.a-modal .a-modal-head').count() === 1 && await page.locator('.a-modal .a-modal-body').count() === 1 && await page.locator('.a-modal .a-modal-foot').count() === 1)
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(300)
  check('空名称被拦截', await page.locator('.a-modal .a-field-error').count() === 1 && await page.locator('.a-modal').count() === 1)
  await page.fill('.a-modal input[placeholder="如：Mesh Size"]', paramName)
  await page.fill('.a-modal input[placeholder="如：mm"]', 'mm')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  check('新增参数成功', await page.locator(`.a-table tbody tr:has-text("${paramName}")`).count() === 1)
  check('新增成功提示', await page.locator('.a-success-text').count() >= 1)

  // 3 编辑
  const row = page.locator(`.a-table tbody tr:has-text("${paramName}")`).first()
  await row.locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal:has-text("编辑参数")')
  await page.fill('.a-modal input[placeholder="如：Mesh Size"]', paramEdited)
  await page.fill('.a-modal input[placeholder="如：mm"]', 'cm')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1000)
  check('编辑参数成功', await page.locator(`.a-table tbody tr:has-text("${paramEdited}")`).count() === 1)
  check('编辑后单位更新', await page.locator(`.a-table tbody tr:has-text("${paramEdited}")`).first().innerText().then(txt => txt.includes('cm')))

  // 4 搜索/筛选
  await page.fill('.a-search-form input', 'NO-SUCH-PARAM-XYZ')
  await page.click('.a-search-actions .a-btn-primary')
  await page.waitForTimeout(400)
  check('搜索无结果显示空态', await page.locator('.a-empty, .a-empty-inline').count() >= 1)
  await page.click('.a-search-actions .a-btn-secondary')
  await page.waitForTimeout(400)
  await page.fill('.a-search-form input', paramEdited)
  await page.click('.a-search-actions .a-btn-primary')
  await page.waitForTimeout(600)
  check('搜索命中参数', await page.locator(`.a-table tbody tr:has-text("${paramEdited}")`).count() === 1)

  // 5 未分配停用
  let target = page.locator(`.a-table tbody tr:has-text("${paramEdited}")`).first()
  await target.locator('.param-switch').click()
  let disabledText = ''
  for (let i = 0; i < 12; i++) {
    disabledText = await target.locator('.param-switch-text').innerText()
    if (disabledText === '停用') break
    await page.waitForTimeout(300)
  }
  check('未分配参数可直接停用', disabledText === '停用', disabledText)
  await target.locator('.param-switch').click()
  let enabledText = ''
  for (let i = 0; i < 12; i++) {
    enabledText = await target.locator('.param-switch-text').innerText()
    if (enabledText === '启用') break
    await page.waitForTimeout(300)
  }
  check('停用后可重新启用', enabledText === '启用', enabledText)

  // 6 分配 2 个类目
  await target.locator('button:has-text("分配")').click()
  await page.waitForSelector('.a-modal:has-text("分配参数到类目")')
  await page.waitForTimeout(1000)
  const catChecks = page.locator('.assign-list .assign-row:not(.is-all) input[type=checkbox]')
  const catCount = await catChecks.count()
  check('分配弹窗加载产品类目', catCount > 0, `n=${catCount}`)
  const assignN = Math.min(2, catCount)
  for (let i = 0; i < assignN; i++) await catChecks.nth(i).check()
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1000)
  check('分配 2 个类目', await target.locator('.assign-count').innerText() === `${assignN} 个`, `n=${assignN}`)

  // 7 已分配停用：取消一次 + 确认一次
  await target.locator('.param-switch').click()
  await page.waitForSelector('.a-modal:has-text("确认停用参数")')
  check('停用确认列出类目', await page.locator('.warning-list li').count() === assignN)
  await page.click('.a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(400)
  check('取消停用保持启用', await target.locator('.param-switch-text').innerText() === '启用')
  await target.locator('.param-switch').click()
  await page.waitForSelector('.a-modal:has-text("确认停用参数")')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  check('确认停用成功', await target.locator('.param-switch-text').innerText() === '停用')
  check('停用后解除类目分配', await target.locator('.assign-count').innerText() === '0 个')

  // 8 删除
  await target.locator('button:has-text("删除")').click()
  await page.waitForSelector('.a-btn-danger')
  await page.click('.a-btn-danger')
  await page.waitForTimeout(1200)
  check('删除参数成功', await page.locator(`.a-table tbody tr:has-text("${paramEdited}")`).count() === 0)

  // 9 添加类目单弹窗 + 类型切换
  await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.click('button:has-text("添加类目")')
  await page.waitForTimeout(500)
  check('添加类目只弹 1 个弹窗', await page.locator('.a-modal').count() === 1)
  check('添加类目弹窗结构完整', await page.locator('.a-modal .a-modal-head').count() === 1 && await page.locator('.a-modal .a-modal-body').count() === 1 && await page.locator('.a-modal .a-modal-foot').count() === 1)
  check('添加类目有类型分段', await page.locator('.type-seg-item').count() === 2)
  check('产品类型显示归属导航', await page.locator('.a-modal:has-text("归属导航")').count() === 1)
  await page.fill('.a-modal input.a-input', newsCat)
  await page.locator('.type-seg-item:has-text("新闻类目")').click()
  await page.waitForTimeout(300)
  check('切换新闻隐藏归属导航', await page.locator('.a-modal:has-text("归属导航")').count() === 0)
  check('切换新闻标题更新', (await page.locator('.a-modal-title').innerText()).includes('新闻'))
  check('切换类型保留名称', await page.locator('.a-modal input.a-input').first().inputValue() === newsCat)
  await page.click('.a-modal-foot button:has-text("发布")')
  await page.waitForTimeout(1500)
  check('单弹窗创建新闻类目', await page.locator('.cat-tab.active:has-text("新闻类目")').count() === 1 && await page.locator(`.a-table tbody tr:has-text("${newsCat}")`).count() === 1)

  // 10 取消不写入
  const before = await page.locator('.a-table tbody tr').count()
  await page.click('button:has-text("添加类目")')
  await page.waitForTimeout(400)
  await page.click('.a-modal-foot button:has-text("取消")')
  await page.waitForTimeout(400)
  check('取消添加无写入', await page.locator('.a-table tbody tr').count() === before)

  // 11 权限负向（前端权限模拟）
  await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
  const originalUser = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    if (!raw) return
    const u = JSON.parse(raw)
    u.superAdmin = false
    u.permissions = (u.permissions || []).filter((p) => p !== 'params.manage')
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('无权限隐藏参数入口', await page.locator('button:has-text("产品参数设置")').count() === 0)
  await page.goto(BASE + '/admin/categories/params', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('无权限直达被重定向', !page.url().endsWith('/admin/categories/params'), page.url())
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, originalUser)
  await page.reload({ waitUntil: 'networkidle' })

  // 12 390
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/categories/params', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('390 参数页无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.click('button:has-text("添加类目")')
  await page.waitForTimeout(400)
  check('390 添加类目弹窗不溢出', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/param-online-category-modal-390.png' })
  await page.click('.a-modal-foot button:has-text("取消")')

  check('全程无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))

  // 清理
  await page.setViewportSize({ width: 1440, height: 1000 })
  check('清理临时新闻类目', await deleteNewsCat(page, newsCat))
  check('清理临时参数', await deleteParamByName(page, paramEdited))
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
