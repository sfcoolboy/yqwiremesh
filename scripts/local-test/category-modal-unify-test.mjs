import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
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
const ts = String(Date.now()).slice(-6)
const createdFaqIds = []

const loginAdmin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (loginAdmin.status !== 200) { console.error('admin login failed'); process.exit(1) }
const adminToken = loginAdmin.data.token

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []

try {
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(700)

  await page.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.cat-tabs', { timeout: 20000 })
  await page.waitForTimeout(800)
  const tabs = (await page.locator('.cat-tab').allTextContents()).map((t) => t.trim())
  check('类目管理 4 页签', JSON.stringify(tabs) === JSON.stringify(['产品类目', '新闻类目', '工厂页类目', 'FAQ 类目']), tabs.join('|'))

  // 添加类目：统一弹窗
  await page.locator('.a-sticky-actions button', { hasText: '添加类目' }).click()
  await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
  await page.waitForTimeout(400)
  const modalTitle = await page.locator('#category-modal-title').innerText()
  check('统一弹窗标题 添加类目（产品类目）', modalTitle.includes('添加类目（产品类目）'), modalTitle)
  const typeButtons = (await page.locator('.category-edit-modal .type-seg-item').allTextContents()).map((t) => t.trim())
  check('新建弹窗类型四选', JSON.stringify(typeButtons) === JSON.stringify(['产品类目', '新闻类目', '工厂页类目', 'FAQ 类目']), typeButtons.join('|'))
  const footButtons = (await page.locator('.category-edit-modal .a-modal-foot button').allTextContents()).map((t) => t.trim())
  check('统一底部仅 取消/保存（无保存草稿/发布/下线）', JSON.stringify(footButtons) === JSON.stringify(['取消', '保存']), footButtons.join('|'))
  const defaultStatus = await page.locator('.category-edit-modal select.a-select').first().inputValue()
  check('新建默认状态草稿', defaultStatus === 'DRAFT', defaultStatus)
  check('新建产品类目显示归属导航与分类图片', (await page.locator('.category-edit-modal .a-field-label', { hasText: '归属导航' }).count()) === 1 && (await page.locator('.category-edit-modal .a-field-label', { hasText: '分类图片' }).count()) === 1)

  // 切换 FAQ
  await page.locator('.category-edit-modal .type-seg-item', { hasText: 'FAQ 类目' }).click()
  await page.waitForTimeout(300)
  const faqNameInput = page.locator('.category-edit-modal .a-field', { hasText: '类别名称' }).locator('input').first()
  check('FAQ 类型显示说明块并隐藏产品专属字段', (await page.locator('.category-edit-modal .type-note').innerText()).includes('FAQ 问答内容') && (await page.locator('.category-edit-modal .a-field-label', { hasText: '归属导航' }).count()) === 0)
  check('FAQ 名称 maxlength=120', (await faqNameInput.getAttribute('maxlength')) === '120', await faqNameInput.getAttribute('maxlength'))

  // 切换 工厂页
  await page.locator('.category-edit-modal .type-seg-item', { hasText: '工厂页类目' }).click()
  await page.waitForTimeout(300)
  const factoryNameInput = page.locator('.category-edit-modal .a-field', { hasText: '类别名称' }).locator('input').first()
  check('工厂页名称 maxlength=80 且显示说明块', (await factoryNameInput.getAttribute('maxlength')) === '80' && (await page.locator('.category-edit-modal .type-note').innerText()).includes('Company Environment'), await factoryNameInput.getAttribute('maxlength'))

  // 切换 新闻类目
  await page.locator('.category-edit-modal .type-seg-item', { hasText: '新闻类目' }).click()
  await page.waitForTimeout(300)
  check('新闻类目名称 maxlength=160 且有描述/图片', (await page.locator('.category-edit-modal .a-field', { hasText: '类别名称' }).locator('input').first().getAttribute('maxlength')) === '160' && (await page.locator('.category-edit-modal .a-field-label', { hasText: '描述' }).count()) === 1 && (await page.locator('.category-edit-modal .a-field-label', { hasText: '分类图片' }).count()) === 1)

  // 创建草稿 FAQ 类目（统一弹窗保存）
  await page.locator('.category-edit-modal .type-seg-item', { hasText: 'FAQ 类目' }).click()
  await page.waitForTimeout(200)
  const faqName = 'REQ53 FAQ ' + ts
  await page.locator('.category-edit-modal .a-field', { hasText: '类别名称' }).locator('input').first().fill(faqName)
  await page.locator('.category-edit-modal .btn-save-category').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('已保存'), { timeout: 15000 })
  await page.waitForTimeout(600)
  check('统一弹窗保存后关闭', (await page.locator('.category-edit-modal').count()) === 0)
  await page.locator('.cat-tab', { hasText: 'FAQ 类目' }).click()
  await page.waitForTimeout(800)
  const faqRows = page.locator('.a-table tbody tr')
  const createdRow = faqRows.filter({ hasText: faqName })
  check('FAQ 类目列表出现新建项且为草稿', (await createdRow.count()) === 1 && (await createdRow.innerText()).includes('草稿'), (await createdRow.count()) ? (await createdRow.innerText()).replace(/\s+/g, ' ') : 'not found')
  const faqList = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
  const createdCat = faqList.find((c) => c.name === faqName)
  if (createdCat?.id) createdFaqIds.push(createdCat.id)
  check('新建 FAQ 类目默认 status=DRAFT 落库', Boolean(createdCat && createdCat.status === 'DRAFT'), createdCat?.status || '')

  // 编辑 FAQ 类目（统一弹窗）
  await createdRow.locator('button', { hasText: '编辑' }).click()
  await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
  await page.waitForTimeout(400)
  const editTitle = await page.locator('#category-modal-title').innerText()
  check('编辑 FAQ 标题 编辑类目（FAQ 类目）', editTitle.includes('编辑类目（FAQ 类目）'), editTitle)
  check('编辑态无类型四选、仅只读类型标签', (await page.locator('.category-edit-modal .type-seg').count()) === 0 && (await page.locator('.category-edit-modal .type-readonly').count()) === 1)
  const editFoot = (await page.locator('.category-edit-modal .a-modal-foot button').allTextContents()).map((t) => t.trim())
  check('编辑态底部同样仅 取消/保存', JSON.stringify(editFoot) === JSON.stringify(['取消', '保存']), editFoot.join('|'))
  // 草稿→已发布
  await page.locator('.category-edit-modal select.a-select').first().selectOption('PUBLISHED')
  await page.locator('.category-edit-modal .btn-save-category').click()
  await page.waitForFunction(() => document.querySelector('.a-success-text')?.textContent?.includes('已保存'), { timeout: 15000 })
  await page.waitForTimeout(600)
  const pubRow = page.locator('.a-table tbody tr').filter({ hasText: faqName })
  check('FAQ 编辑保存后状态变为已发布', (await pubRow.count()) === 1 && (await pubRow.innerText()).includes('已发布'), (await pubRow.innerText()).replace(/\s+/g, ' '))

  // 已发布→草稿触发下线二次确认
  await pubRow.locator('button', { hasText: '编辑' }).click()
  await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
  await page.waitForTimeout(400)
  await page.locator('.category-edit-modal select.a-select').first().selectOption('DRAFT')
  await page.locator('.category-edit-modal .btn-save-category').click()
  await page.waitForTimeout(500)
  const confirmModal = page.locator('.a-modal-overlay').filter({ hasText: '下线确认' }).last()
  check('FAQ 已发布→草稿弹下线二次确认', (await confirmModal.count()) === 1 && (await confirmModal.innerText()).includes('确定将 FAQ 类别'), (await confirmModal.count()) ? (await confirmModal.innerText()).replace(/\s+/g, ' ').slice(0, 80) : '')
  await confirmModal.locator('button', { hasText: '取消' }).click()
  await page.waitForTimeout(300)
  check('取消下线后保留编辑弹窗且状态仍为已发布', (await page.locator('.category-edit-modal').count()) === 1 && (await page.locator('.category-edit-modal select.a-select').first().inputValue()) === 'DRAFT')
  await page.locator('.category-edit-modal .a-modal-foot button', { hasText: '取消' }).click()
  await page.waitForTimeout(300)
  check('关闭编辑弹窗状态未变更（仍已发布）', (await page.locator('.a-table tbody tr').filter({ hasText: faqName }).innerText()).includes('已发布'))

  // 产品类目：编辑已发布类目改草稿触发下线确认（不实际保存）
  await page.locator('.cat-tab', { hasText: '产品类目' }).click()
  await page.waitForTimeout(800)
  const prodList = (await apiJson('/categories/admin/list/PRODUCT', {}, adminToken)).data || []
  const pubProd = prodList.find((c) => c.status === 'PUBLISHED')
  if (pubProd) {
    const prodRow = page.locator('.a-table tbody tr').filter({ hasText: pubProd.nameEn }).first()
    await prodRow.locator('button', { hasText: '编辑' }).click()
    await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
    await page.waitForTimeout(500)
    const prodFoot = (await page.locator('.category-edit-modal .a-modal-foot button').allTextContents()).map((t) => t.trim())
    check('编辑已发布产品类目底部仅 取消/保存', JSON.stringify(prodFoot) === JSON.stringify(['取消', '保存']), prodFoot.join('|'))
    check('编辑产品类目显示归属导航/GEO/参数顺序', (await page.locator('.category-edit-modal .a-field-label', { hasText: '归属导航' }).count()) === 1 && (await page.locator('.category-edit-modal .a-field-label', { hasText: '页面内容段' }).count()) === 1 && (await page.locator('.category-edit-modal .a-field-label', { hasText: '参数展示顺序' }).count()) === 1)
    await page.locator('.category-edit-modal select.a-select').first().selectOption('DRAFT')
    await page.locator('.category-edit-modal .btn-save-category').click()
    await page.waitForTimeout(500)
    const prodConfirm = page.locator('.a-modal-overlay').filter({ hasText: '下线确认' }).last()
    check('产品类目已发布→草稿弹下线二次确认且文案含产品阻止说明', (await prodConfirm.count()) === 1 && (await prodConfirm.innerText()).includes('产品类目如仍有已发布产品'), (await prodConfirm.count()) ? (await prodConfirm.innerText()).replace(/\s+/g, ' ').slice(0, 90) : '')
    await prodConfirm.locator('button', { hasText: '取消' }).click()
    await page.locator('.category-edit-modal .a-modal-foot button', { hasText: '取消' }).click()
    await page.waitForTimeout(300)
  } else {
    check('存在已发布产品类目用于编辑测试', false, 'none published')
  }

  // FAQ tab 新增类别入口同样使用统一弹窗
  await page.locator('.cat-tab', { hasText: 'FAQ 类目' }).click()
  await page.waitForTimeout(700)
  await page.locator('.a-sticky-actions button', { hasText: '新增类别' }).click()
  await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
  await page.waitForTimeout(300)
  check('FAQ 页新增类别打开统一弹窗（添加类目（FAQ 类目））', (await page.locator('#category-modal-title').innerText()).includes('添加类目（FAQ 类目）') && (await page.locator('.category-edit-modal .a-modal-foot button').count()) === 2)
  await page.locator('.category-edit-modal .a-modal-foot button', { hasText: '取消' }).click()

  // 删除新建 FAQ 类目
  const delRow = page.locator('.a-table tbody tr').filter({ hasText: faqName })
  if (await delRow.count()) {
    await delRow.locator('button', { hasText: '删除' }).click()
    await page.waitForTimeout(400)
    const delConfirm = page.locator('.a-modal-overlay').filter({ hasText: '删除 FAQ 类别' }).last()
    await delConfirm.locator('button', { hasText: '确认删除' }).click().catch(async () => { await delConfirm.locator('button', { hasText: /删除|确认/ }).last().click() })
    await page.waitForTimeout(900)
  }
  const faqAfterDelete = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
  check('清理新建 FAQ 类目', !faqAfterDelete.some((c) => c.name === faqName))
  check('无 JS 错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (err) {
  console.error('TEST CRASH', err)
  fail++
  failures.push('crash')
} finally {
  try {
    for (const id of createdFaqIds) await apiJson('/admin/faq/categories/' + id, { method: 'DELETE' }, adminToken)
  } catch (e) { /* cleanup best-effort */ }
  await browser.close().catch(() => {})
  console.log(`\n==== 类目弹窗统一专项: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
