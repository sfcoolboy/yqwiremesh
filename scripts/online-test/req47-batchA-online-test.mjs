import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const API = BASE + '/api'
const stamp = String(Date.now()).slice(-6)
const productName = `REQ47-A-ONLINE ${stamp}`
const pageName = `REQ47-A-ONLINE-PAGE ${stamp}`
const salesUser = `req47sales_${stamp}`
const salesEmail = `req47.sales.${stamp}@example.com`

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name} ${extra}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name} ${extra}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }

async function api(path, options = {}) {
  let lastError = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(API + path, { ...options, headers: { ...auth, ...(options.headers || {}) } })
      const text = await response.text()
      let body = null
      try { body = text ? JSON.parse(text) : null } catch { body = text }
      return { status: response.status, body }
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 600))
    }
  }
  throw lastError
}

const cleanup = { productIds: [], pageIds: [], salesUserId: null }
async function cleanupAll() {
  for (const id of cleanup.productIds.splice(0)) await api('/products/' + id, { method: 'DELETE' }).catch(() => {})
  for (const id of cleanup.pageIds.splice(0)) await api('/admin/pages/' + id, { method: 'DELETE' }).catch(() => {})
  if (cleanup.salesUserId) await api('/admin/users/' + cleanup.salesUserId, { method: 'DELETE' }).catch(() => {})
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text())
})

async function loginUi(target = page, username = 'admin', password = 'admin123') {
  await target.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await target.fill('input[autocomplete="username"]', username)
  await target.fill('input[autocomplete="current-password"]', password)
  await target.click('.a-login-form .a-btn-primary')
  await target.waitForURL('**/admin/dashboard', { timeout: 30000 })
}

async function waitModalText(text) {
  await page.waitForSelector('.a-modal', { timeout: 6000 })
  return await page.locator('.a-modal').last().innerText().then((v) => v.includes(text))
}

try {
  await loginUi()

  const productsAdmin = await api('/products/admin/list')
  const categories = await api('/categories/admin/list/PRODUCT')
  const productList = productsAdmin.body || []
  const publishedProduct = productList.find((p) => p.status === 'PUBLISHED' && p.imageUrl)
  check('生产环境有可用于测试的已发布产品/图片', !!publishedProduct, publishedProduct?.name || '')

  // API 负向：无主图不能发布
  const noImage = await api('/products', {
    method: 'POST',
    body: JSON.stringify({
      name: 'REQ47-A-ONLINE-NOIMAGE ' + stamp,
      status: 'DRAFT',
      categoryId: publishedProduct?.categoryId,
      sort: 999,
      imageUrl: '',
      description: 'test',
    }),
  })
  if (noImage.body?.id) cleanup.productIds.push(noImage.body.id)
  const noImagePublish = await api('/products/' + noImage.body.id, {
    method: 'PUT',
    body: JSON.stringify({ status: 'PUBLISHED' }),
  })
  check('生产 API 无主图发布被阻断', noImagePublish.status === 400, `status=${noImagePublish.status}`)
  check('生产 API 无主图文案', String(noImagePublish.body?.message || '').includes('主图'), noImagePublish.body?.message || '')

  // API 负向：有产品的分类不能下线（预期失败，若意外成功立即恢复）
  const categoryWithProducts = (categories.body || []).find((c) => productList.some((p) => p.categoryId === c.id))
  if (categoryWithProducts) {
    const block = await api('/categories/' + categoryWithProducts.id, {
      method: 'PUT',
      body: JSON.stringify({ status: 'DRAFT' }),
    })
    if (block.status !== 409) {
      await api('/categories/' + categoryWithProducts.id, { method: 'PUT', body: JSON.stringify({ status: 'PUBLISHED' }) })
    }
    check('生产 API 分类下线被阻断', block.status === 409, `status=${block.status}`)
    check('生产 API 分类下线文案', String(block.body?.message || '').includes('已发布产品'), block.body?.message || '')
  } else {
    check('生产 API 分类下线被阻断', false, '未找到含产品的分类')
  }

  // 创建临时发布态产品，执行 L1/L3 真实后台流
  const temp = await api('/products', {
    method: 'POST',
    body: JSON.stringify({
      name: productName,
      status: 'PUBLISHED',
      categoryId: publishedProduct.categoryId,
      sort: 998,
      description: 'REQ47 online test',
      imageUrl: publishedProduct.imageUrl,
      contentHtml: '',
      contentSections: '',
    }),
  })
  check('生产临时产品创建成功', temp.status === 200 && !!temp.body?.id, `status=${temp.status}`)
  if (temp.body?.id) cleanup.productIds.push(temp.body.id)
  const adminProducts2 = await api('/products/admin/list')
  const tempRow = (adminProducts2.body || []).find((p) => p.id === temp.body.id)
  const detailApi = '/products/' + (tempRow?.slug || temp.body.slug)

  const before = await api(detailApi)
  check('临时产品 API 可见', before.status === 200 && before.body?.name === productName, `status=${before.status}`)

  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(900)
  const row = page.locator('.a-table tbody tr', { hasText: productName }).first()
  await row.locator('button:has-text("下线")').click()
  check('生产产品下线弹窗出现', await waitModalText(productName))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-batchA-online-products-1440.png', fullPage: true })
  await page.locator('.a-modal button:has-text("取消")').click()
  await page.waitForTimeout(300)
  check('生产取消下线不改状态', (await row.innerText()).includes('已发布'))

  await page.goto(BASE + '/admin/products/' + temp.body.id, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.a-page textarea', { timeout: 15000 })
  await page.waitForTimeout(500)
  check('生产已发布产品隐藏保存草稿', (await page.locator('button:has-text("保存草稿")').count()) === 0)
  check('生产已发布产品按钮为保存并更新', (await page.locator('button:has-text("保存并更新")').count()) === 1)
  const marker = 'REQ47 online marker ' + stamp
  await page.locator('.a-page textarea').first().fill(marker)
  await page.locator('button:has-text("保存并更新")').click()
  await page.waitForURL('**/admin/products', { timeout: 20000 })
  await page.waitForTimeout(500)
  const afterEdit = await api(detailApi)
  check('ADMIN 修改后 API 可见新描述', afterEdit.status === 200 && String(afterEdit.body?.description || '').includes(marker), afterEdit.body?.description || '')

  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(900)
  const row2 = page.locator('.a-table tbody tr', { hasText: productName }).first()
  await row2.locator('button:has-text("下线")').click()
  await page.locator('.a-modal button:has-text("确认下线")').click()
  await page.waitForFunction((name) => [...document.querySelectorAll('.a-table tbody tr')].some((tr) => (tr.textContent || '').includes(name) && (tr.textContent || '').includes('已下线')), productName, { timeout: 15000 }).catch(() => {})
  check('生产确认下线后显示已下线', (await row2.innerText()).includes('已下线'))
  const afterOffline = await api(detailApi)
  check('生产下线后 API 404', afterOffline.status === 404, `status=${afterOffline.status}`)

  const offlineRow = page.locator('.a-table tbody tr', { hasText: productName }).first()
  await offlineRow.locator('button:has-text("发布")').click()
  await page.waitForTimeout(900)
  const afterRepublish = await api(detailApi)
  check('生产重新发布后 API 恢复', afterRepublish.status === 200, `status=${afterRepublish.status}`)

  // 其他内容模块的确认（只取消，不写入）
  await page.goto(BASE + '/admin/news', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(800)
  const newsRow = page.locator('.a-table tbody tr').filter({ hasText: '已发布' }).first()
  await newsRow.locator('button:has-text("下线")').click()
  check('生产新闻下线弹窗出现', await waitModalText('下线新闻'))
  await page.locator('.a-modal button:has-text("取消")').click()

  const cat = categoryWithProducts
  if (cat) {
    await page.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(800)
    const catRow = page.locator('.a-table tbody tr', { hasText: cat.nameEn }).first()
    await catRow.locator('button:has-text("下线")').click()
    check('生产分类下线弹窗出现', await waitModalText('下线类目'))
    await page.locator('.a-modal button:has-text("确认下线")').click()
    await page.waitForTimeout(900)
    check('生产分类下线被阻止', (await page.locator('.a-error-text').first().innerText()).includes('已发布产品'))
  }

  await page.goto(BASE + '/admin/navigation', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(800)
  const navRow = page.locator('.a-table tbody tr').first()
  await navRow.locator('button:has-text("编辑")').click()
  await page.waitForTimeout(500)
  await page.locator('.a-modal label.a-field').filter({ hasText: '状态' }).locator('select').selectOption('DRAFT')
  await page.locator('.a-modal button:has-text("保存")').click()
  check('生产导航下线弹窗出现', await waitModalText('下线导航'))
  await page.locator('.a-modal').last().locator('button:has-text("取消")').click()
  await page.locator('.a-modal').first().locator('button:has-text("取消")').click()

  const tempPage = await api('/admin/pages', {
    method: 'POST',
    body: JSON.stringify({
      title: pageName,
      slug: 'req47-a-online-page-' + stamp,
      icon: 'page',
      summary: 'online test',
      contentHtml: '<p>online test</p>',
      seoTitle: pageName,
      seoDescription: 'online test',
      sort: 999,
      showInAboutNav: false,
      status: 'PUBLISHED',
    }),
  })
  if (tempPage.body?.id) cleanup.pageIds.push(tempPage.body.id)
  check('生产临时页面创建', !!tempPage.body?.id, JSON.stringify(tempPage.body || {}))
  if (tempPage.body?.id) {
    await page.goto(BASE + '/admin/pages/' + tempPage.body.id, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(900)
    check('生产已发布页面隐藏保存草稿', (await page.locator('button:has-text("保存草稿")').count()) === 0)
    await page.locator('button:has-text("下线")').click()
    check('生产页面下线弹窗出现', await waitModalText('下线页面'))
    await page.locator('.a-modal button:has-text("取消")').click()
  }
  const faq = await api('/admin/faq/items')
  const faqRowData = (faq.body || []).find((i) => i.status === 'PUBLISHED')
  if (faqRowData) {
    await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(800)
    const faqRow = page.locator('.a-table tbody tr', { hasText: faqRowData.question }).first()
    await faqRow.locator('button:has-text("下线")').click()
    check('生产 FAQ 下线弹窗出现', await waitModalText('下线 FAQ 问答'))
    await page.locator('.a-modal button:has-text("取消")').click()
  }

  // 询单字段只读检查
  await page.goto(BASE + '/admin/inquiries', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('th:has-text("感兴趣产品")', { timeout: 15000 }).catch(() => {})
  check('生产询单表头有感兴趣产品', (await page.locator('th:has-text("感兴趣产品")').count()) === 1)
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/req47-batchA-online-inquiries-1440.png', fullPage: true })

  // 静态 404 友好页
  const notFound = await fetch(BASE + '/products/steel-member/req47-not-exist')
  const notFoundText = await notFound.text()
  check('生产静态 404 状态', notFound.status === 404, `status=${notFound.status}`)
  check('生产静态 404 友好页', /not available|not found/i.test(notFoundText), notFoundText.slice(0, 80))

  // L3 受限角色：创建临时 SALES 用户
  const roles = await api('/admin/users/role-options')
  const salesRole = (roles.body || []).find((r) => r.roleCode === 'SALES')
  if (salesRole) {
    const createdUser = await api('/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        username: salesUser,
        password: 'admin123',
        displayName: 'REQ47销售',
        employeeNumber: 'REQ47-' + stamp,
        workEmail: salesEmail,
        roleId: salesRole.id,
        role: salesRole.roleCode,
        active: true,
      }),
    })
    if (createdUser.body?.id) cleanup.salesUserId = createdUser.body.id
    check('生产临时 SALES 用户创建', !!createdUser.body?.id, JSON.stringify(createdUser.body || {}))
    if (createdUser.body?.id) {
      const salesPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
      await loginUi(salesPage, salesUser, 'admin123')
      const menu = await salesPage.locator('.a-rail-nav').innerText()
      check('生产 SALES 无产品管理菜单', !menu.includes('产品管理'), menu.replace(/\s+/g, ' ').slice(0, 100))
      await salesPage.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
      await salesPage.waitForTimeout(900)
      check('生产 SALES 直接访问产品管理被重定向', !salesPage.url().endsWith('/admin/products'), salesPage.url())
      await salesPage.close()
    }
  } else {
    check('生产 SALES 角色存在', false)
  }

  check('生产无 JS 运行错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  await cleanupAll()
  const leftProducts = await api('/products/admin/list').catch(() => ({ body: [] }))
  check('生产临时产品已清理', !(leftProducts.body || []).some((p) => p.name === productName))
  await browser.close()
}

console.log(`\nREQ47 Batch A Online: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
