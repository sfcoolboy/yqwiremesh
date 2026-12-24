import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
const API = process.env.API_BASE || 'http://localhost:8082'
const stamp = String(Date.now()).slice(-6)
const productName = `REQ47-A 产品 ${stamp}`
const productDraftName = `REQ47-A 无图 ${stamp}`
const pageTitle = `REQ47-A 页面 ${stamp}`
const faqQuestion = `REQ47-A FAQ ${stamp}`
const faqCategoryName = `REQ47-A FAQ类别 ${stamp}`
const inquiryName = `REQ47-A 询单 ${stamp}`
const imageUrl = '/uploads/04b9560c-e961-4c8b-8792-663487178142.jpg'

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) {
    pass++
    console.log(`PASS ${name}${extra ? ' ' + extra : ''}`)
  } else {
    fail++
    failures.push(name)
    console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`)
  }
}

const login = await (await fetch(API + '/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const authHeaders = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: { ...authHeaders, ...(options.headers || {}) },
  })
  const text = await response.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = text }
  return { status: response.status, body }
}

async function publicSubmit(payload) {
  const response = await fetch(API + '/api/inquiries/public/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const cleanup = {
  productIds: [],
  pageIds: [],
  faqCategoryIds: [],
  faqItemIds: [],
}

async function cleanupAll() {
  for (const id of cleanup.productIds.splice(0)) await api('/api/products/' + id, { method: 'DELETE' }).catch(() => {})
  for (const id of cleanup.faqItemIds.splice(0)) await api('/api/admin/faq/items/' + id, { method: 'DELETE' }).catch(() => {})
  for (const id of cleanup.faqCategoryIds.splice(0)) await api('/api/admin/faq/categories/' + id, { method: 'DELETE' }).catch(() => {})
  for (const id of cleanup.pageIds.splice(0)) await api('/api/admin/pages/' + id, { method: 'DELETE' }).catch(() => {})
  try {
    execFileSync('docker', ['exec', 'yq-test-db', 'mysql', '-uroot', '-pRoot@123456', 'yqmetals', '-e',
      `DELETE FROM inquiry WHERE name LIKE 'REQ47-A%';`], { stdio: 'ignore' })
  } catch {}
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push('JS ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push('CONSOLE ' + m.text())
})

async function loginUi() {
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
}

async function waitModalText(text) {
  await page.waitForSelector('.a-modal', { timeout: 5000 })
  return await page.locator('.a-modal').last().innerText().then((v) => v.includes(text))
}

try {
  await loginUi()

  // API: 无主图不能发布
  const draft = await api('/api/products', {
    method: 'POST',
    body: JSON.stringify({ name: productDraftName, status: 'DRAFT', categoryId: 1, sort: 999, imageUrl: '', description: 'test' }),
  })
  if (draft.body?.id) cleanup.productIds.push(draft.body.id)
  const publishWithoutImage = await api('/api/products/' + draft.body.id, {
    method: 'PUT',
    body: JSON.stringify({ status: 'PUBLISHED' }),
  })
  check('API 无主图发布被阻断', publishWithoutImage.status === 400, `status=${publishWithoutImage.status}`)
  check('API 无主图错误文案', String(publishWithoutImage.body?.message || '').includes('主图'), publishWithoutImage.body?.message || '')

  // API: 有已发布产品的分类不能下线
  const categoryBlock = await api('/api/categories/1', { method: 'PUT', body: JSON.stringify({ status: 'DRAFT' }) })
  const categories = await api('/api/categories/admin/list/PRODUCT')
  const category1 = (categories.body || []).find((item) => item.id === 1)
  check('API 分类下线被阻断', categoryBlock.status === 409, `status=${categoryBlock.status}`)
  check('API 分类下线错误文案', String(categoryBlock.body?.message || '').includes('已发布产品'), categoryBlock.body?.message || '')
  check('分类下线阻断后仍为已发布', category1?.status === 'PUBLISHED', category1?.status || '')

  // API: 询单感兴趣产品 + 搜索
  const inquirySubmit = await publicSubmit({
    name: inquiryName,
    company: 'Test',
    email: 'req47a@example.com',
    country: 'China',
    interestedProduct: productName,
    message: 'REQ47 batch A inquiry',
    source: 'desktop',
  })
  check('询单提交成功', inquirySubmit.status === 200, `status=${inquirySubmit.status}`)
  const inquirySearch = await api('/api/inquiries?page=1&size=20&keyword=' + encodeURIComponent(stamp))
  const inquiryRecord = (inquirySearch.body?.records || []).find((item) => item.name === inquiryName)
  check('询单后台搜索感兴趣产品', !!inquiryRecord, inquiryRecord?.interestedProduct || '')
  check('询单感兴趣产品值正确', inquiryRecord?.interestedProduct === productName, inquiryRecord?.interestedProduct || '')

  // 创建发布态产品，用于列表/编辑确认和 404
  const tempProduct = await api('/api/products', {
    method: 'POST',
    body: JSON.stringify({
      name: productName,
      status: 'PUBLISHED',
      categoryId: 1,
      sort: 998,
      description: 'REQ47 batch A test product',
      imageUrl,
      contentHtml: '',
      contentSections: '',
    }),
  })
  check('临时产品创建成功', tempProduct.status === 200 && !!tempProduct.body?.id, `status=${tempProduct.status}`)
  if (tempProduct.body?.id) cleanup.productIds.push(tempProduct.body.id)
  const adminProducts = await api('/api/products/admin/list')
  const tempProductRow = (adminProducts.body || []).find((item) => item.id === tempProduct.body.id)
  const detailPath = `/products/${tempProductRow?.categorySlug || 'steel-grating'}/${tempProduct.body.slug}`

  await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const productRow = page.locator('.a-table tbody tr', { hasText: productName }).first()
  await productRow.locator('button:has-text("下线")').click()
  check('产品下线弹窗出现', await waitModalText(productName))
  await page.locator('.a-modal button:has-text("取消")').click()
  await page.waitForTimeout(250)
  check('取消产品下线不改状态', (await productRow.innerText()).includes('已发布'))

  await page.goto(BASE + '/admin/products/' + tempProduct.body.id, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  check('已发布产品编辑页隐藏保存草稿', (await page.locator('button:has-text("保存草稿")').count()) === 0)
  check('已发布产品主按钮为保存并更新', (await page.locator('button:has-text("保存并更新")').count()) === 1)
  await page.locator('button:has-text("下线")').click()
  check('产品编辑页下线弹窗出现', await waitModalText(productName))
  await page.locator('.a-modal button:has-text("取消")').click()
  const marker = 'REQ47-A front marker ' + stamp
  await page.locator('textarea').first().fill(marker)
  await page.locator('button:has-text("保存并更新")').click()
  await page.waitForURL('**/admin/products', { timeout: 15000 })
  await page.waitForTimeout(400)
  await page.goto(BASE + detailPath, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  check('ADMIN 修改内容后前台可见', (await page.locator('h1').count()) === 1 && (await page.locator('body').innerText()).includes(marker))

  await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const productRow2 = page.locator('.a-table tbody tr', { hasText: productName }).first()
  await productRow2.locator('button:has-text("下线")').click()
  await page.locator('.a-modal button:has-text("确认下线")').click()
  await page.waitForTimeout(700)
  check('产品确认下线后显示已下线', (await productRow2.innerText()).includes('已下线'))
  check('产品下线成功提示', (await page.locator('.a-success-text').first().innerText()).includes('2-10 分钟'))
  await page.locator('select').first().selectOption('OFFLINE')
  await page.waitForTimeout(250)
  check('产品状态筛选已下线', (await page.locator('.a-table tbody tr', { hasText: productName }).count()) === 1)

  await page.goto(BASE + detailPath, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check('已下线产品前台 404', (await page.locator('.detail-missing').count()) === 1)
  check('404 文案正确', (await page.locator('.detail-missing').innerText()).includes('Product Not Available'))

  await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  await page.locator('select').first().selectOption('ALL')
  await page.waitForTimeout(250)
  const productRow3 = page.locator('.a-table tbody tr', { hasText: productName }).first()
  await productRow3.locator('button:has-text("发布")').click()
  await page.waitForTimeout(700)
  check('产品重新发布成功', (await productRow3.innerText()).includes('已发布'))
  await page.goto(BASE + detailPath, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  check('重新发布后前台恢复', (await page.locator('h1').count()) === 1 && (await page.locator('body').innerText()).includes(marker))

  // 新闻列表取消下线
  await page.goto(BASE + '/admin/news', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const newsRow = page.locator('.a-table tbody tr').filter({ hasText: '已发布' }).first()
  const newsTitle = (await newsRow.locator('td').first().innerText()).trim()
  await newsRow.locator('button:has-text("下线")').click()
  check('新闻下线弹窗出现', await waitModalText('下线新闻'))
  await page.locator('.a-modal button:has-text("取消")').click()
  await page.waitForTimeout(250)
  check('取消新闻下线不改状态', (await newsRow.innerText()).includes('已发布'), newsTitle)

  await newsRow.locator('button:has-text("编辑")').click()
  await page.waitForURL('**/admin/news/*', { timeout: 10000 })
  await page.waitForTimeout(400)
  check('已发布新闻编辑页隐藏保存草稿', (await page.locator('button:has-text("保存草稿")').count()) === 0)
  await page.locator('button:has-text("下线")').click()
  check('新闻编辑页下线弹窗出现', await waitModalText('下线新闻'))
  await page.locator('.a-modal button:has-text("取消")').click()

  // 分类已被阻止的确认
  await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const catRow = page.locator('.a-table tbody tr', { hasText: 'Steel Grating' }).first()
  await catRow.locator('button:has-text("下线")').click()
  check('分类下线弹窗出现', await waitModalText('下线类目'))
  await page.locator('.a-modal button:has-text("确认下线")').click()
  await page.waitForTimeout(700)
  check('分类下线被阻止并有文案', (await page.locator('.a-error-text').first().innerText()).includes('已发布产品'))
  check('分类仍为已发布', (await catRow.innerText()).includes('已发布'))

  await catRow.locator('button:has-text("编辑")').click()
  await page.waitForTimeout(400)
  await page.locator('.a-modal button:has-text("下线")').click()
  check('分类编辑页下线弹窗出现', await waitModalText('下线类目'))
  await page.locator('.a-modal').last().locator('button:has-text("取消")').click()
  await page.locator('.a-modal').first().locator('button:has-text("取消")').click()

  // 导航状态改为草稿触发确认
  await page.goto(BASE + '/admin/navigation', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const navRow = page.locator('.a-table tbody tr', { hasText: 'Cable' }).first()
  await navRow.locator('button:has-text("编辑")').click()
  const navStatus = page.locator('.a-modal label.a-field').filter({ hasText: '状态' }).locator('select')
  await navStatus.selectOption('DRAFT')
  await page.locator('.a-modal button:has-text("保存")').click()
  check('导航下线弹窗出现', await waitModalText('下线导航'))
  await page.locator('.a-modal').last().locator('button:has-text("取消")').click()
  await page.locator('.a-modal').first().locator('button:has-text("取消")').click()

  // 页面编辑页确认
  const tempPage = await api('/api/admin/pages', {
    method: 'POST',
    body: JSON.stringify({
      title: pageTitle,
      slug: 'req47-a-' + stamp,
      icon: 'page',
      summary: 'test',
      contentHtml: '<p>test</p>',
      seoTitle: pageTitle,
      seoDescription: 'test',
      sort: 999,
      showInAboutNav: false,
      status: 'PUBLISHED',
    }),
  })
  check('临时页面创建成功', tempPage.status === 200 && !!tempPage.body?.id, `status=${tempPage.status}`)
  if (tempPage.body?.id) cleanup.pageIds.push(tempPage.body.id)
  if (tempPage.body?.id) {
    await page.goto(BASE + '/admin/pages/' + tempPage.body.id, { waitUntil: 'networkidle' })
    await page.waitForTimeout(400)
    check('已发布页面隐藏保存草稿', (await page.locator('button:has-text("保存草稿")').count()) === 0)
    await page.locator('button:has-text("下线")').click()
    check('页面下线弹窗出现', await waitModalText('下线页面'))
    await page.locator('.a-modal button:has-text("取消")').click()
  }

  // FAQ 问答确认
  const faqCategory = await api('/api/admin/faq/categories', {
    method: 'POST',
    body: JSON.stringify({ name: faqCategoryName, slug: 'req47-a-faq-' + stamp, sort: 999, status: 'PUBLISHED' }),
  })
  if (faqCategory.body?.id) cleanup.faqCategoryIds.push(faqCategory.body.id)
  const faqItem = await api('/api/admin/faq/items', {
    method: 'POST',
    body: JSON.stringify({
      categoryId: faqCategory.body?.id,
      question: faqQuestion,
      answer: '<p>test answer</p>',
      sort: 999,
      status: 'PUBLISHED',
    }),
  })
  if (faqItem.body?.id) cleanup.faqItemIds.push(faqItem.body.id)
  await page.goto(BASE + '/admin/faq', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const faqRow = page.locator('.a-table tbody tr', { hasText: faqQuestion }).first()
  if (await faqRow.count()) {
    await faqRow.locator('button:has-text("下线")').click()
    check('FAQ 下线弹窗出现', await waitModalText('下线 FAQ 问答'))
    await page.locator('.a-modal button:has-text("取消")').click()
    await page.waitForTimeout(250)
    check('取消 FAQ 下线不改状态', (await faqRow.innerText()).includes('已发布'))
    await faqRow.locator('button:has-text("编辑")').click()
    await page.waitForTimeout(400)
    await page.locator('.a-modal label.a-field').filter({ hasText: '状态' }).locator('select').selectOption('DRAFT')
    await page.locator('.a-modal').last().locator('button:has-text("保存")').click()
    check('FAQ 编辑页下线确认出现', await waitModalText('下线 FAQ 问答'))
    await page.locator('.a-modal').last().locator('button:has-text("取消")').click()
    await page.locator('.a-modal').first().locator('button:has-text("取消")').click()
  } else {
    check('FAQ 下线弹窗出现', false, '未找到测试问答')
  }

  // 询单后台字段
  await page.goto(BASE + '/admin/inquiries', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  check('询单表头有感兴趣产品', (await page.locator('th:has-text("感兴趣产品")').count()) === 1)
  check('询单展示感兴趣产品', (await page.locator('td', { hasText: productName }).count()) >= 1)
  const inquiryRow = page.locator('.a-table tbody tr', { hasText: inquiryName }).first()
  await inquiryRow.locator('button:has-text("查看")').click()
  check('询单详情展示感兴趣产品', (await page.locator('.a-modal').innerText()).includes(productName))
  await page.locator('.a-modal button:has-text("关闭")').click()

  check('无 JS 运行错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  await cleanupAll()
  await browser.close()
}

console.log(`\nREQ47 Batch A: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
