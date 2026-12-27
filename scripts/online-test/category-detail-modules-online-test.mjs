import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const SITE = process.env.YQ_SITE || 'https://www.yqwiremesh.com'
const API = SITE + '/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log('PASS ' + name + (extra ? ' ' + extra : '')) }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (extra ? ' ' + extra : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token, 'Content-Type': 'application/json' }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...H, ...(o.headers || {}) } })
  const t = await r.text()
  let body = null
  try { body = t ? JSON.parse(t) : null } catch {}
  return { status: r.status, body }
}

const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const catA = cats.find((c) => c.slug === 'steel-grating')
const catB = cats.find((c) => c.slug === 'galvanized-steel-wire')
const products = (await api('/products/admin/list')).body || []
const prodA = products.find((p) => p.categoryId === catA?.id && p.status === 'PUBLISHED')
const prodB = products.find((p) => p.categoryId === catB?.id && p.status === 'PUBLISHED')
const otherB = products.find((p) => p.categoryId !== catA?.id && p.categoryId !== catB?.id && p.status === 'PUBLISHED')
if (!catA || !catB || !prodA || !prodB || !otherB) { console.log('FAIL 生产数据不足'); process.exit(1) }
const pathA = `/products/${prodA.categorySlug || catA.slug}/${prodA.slug}`
const pathB = `/products/${prodB.categorySlug || catB.slug}/${prodB.slug}`
const pathC = `/products/${otherB.categorySlug || 'products'}/${otherB.slug}`
const originalA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
const originalB = (await api('/admin/categories/' + catB.id + '/detail-config')).body
const stamp = Date.now().toString().slice(-6)
const uploaded = []
const tmp = 'C:/Users/Administrator/AppData/Local/Temp/deveco'
const files = readdirSync('L:/AI Project/international trade website/参考资料/images').filter((f) => f.endsWith('.jpg')).slice(0, 2)
for (const f of files) {
  const buf = readFileSync('L:/AI Project/international trade website/参考资料/images/' + f)
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'image/jpeg' }), 'online-module-' + stamp + '-' + f)
  const r = await fetch(API + '/admin/uploads/image', { method: 'POST', headers: { Authorization: 'Bearer ' + login.token }, body: form })
  const body = await r.json()
  uploaded.push(body.url)
  check('线上上传配置图 ' + f, r.status === 200 && !!body.url, body.url)
}
while (uploaded.length < 2) uploaded.push(uploaded[0])

let browser
let salesId = null
const username = 'online_modules_qa_' + stamp
try {
  const saveA = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT',
    body: JSON.stringify({
      processSteps: [
        { imageUrl: uploaded[0], title: 'Online Process One', description: 'Online process detail one.' },
        { imageUrl: uploaded[1], title: 'Online Process Two', description: '' },
      ],
      packingItems: [
        { imageUrl: uploaded[1], title: 'Online Packing One', description: 'Online packing detail.' },
        { imageUrl: uploaded[0], title: 'Online Packing Two', description: '' },
      ],
      installationFaqs: [
        { question: 'Online installation question one?', answer: 'Online answer one.' },
        { question: 'Online installation question two?', answer: 'Online answer two.' },
      ],
    }),
  })
  check('线上保存 A 分类配置', saveA.status === 200, JSON.stringify(saveA.body).slice(0, 100))
  const saveB = await api('/admin/categories/' + catB.id + '/detail-config', {
    method: 'PUT',
    body: JSON.stringify({ processSteps: [{ imageUrl: uploaded[0], title: 'B Only Process', description: '' }], packingItems: [], installationFaqs: [] }),
  })
  check('线上保存 B 分类配置', saveB.status === 200)
  const getA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  check('线上读取 A 配置 2/2/2', getA?.processSteps?.length === 2 && getA?.packingItems?.length === 2 && getA?.installationFaqs?.length === 2)
  const publicCats = await (await fetch(API + '/categories/list/PRODUCT?t=' + Date.now())).json()
  const pubA = (publicCats || []).find((c) => c.id === catA.id)
  const pubB = (publicCats || []).find((c) => c.id === catB.id)
  check('线上公开接口返回分类配置', pubA?.processSteps?.includes('Online Process One') && pubB?.processSteps?.includes('B Only Process'))

  const tooMany = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: Array.from({ length: 7 }, () => ({ imageUrl: uploaded[0], title: 'x' })), packingItems: [], installationFaqs: [] }),
  })
  check('线上第 7 项工艺返回 400', tooMany.status === 400, String(tooMany.status))

  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
  const origin = await page.evaluate(() => performance.timeOrigin)
  await page.evaluate((href) => {
    const link = Array.from(document.querySelectorAll('a')).find((a) => a.getAttribute('href') === href)
    if (link) link.click()
  }, pathA)
  await page.waitForSelector('.process-section', { timeout: 30000 })
  check('线上客户端导航到详情页', await page.evaluate(() => performance.timeOrigin) === origin)
  check('线上前台工艺 2 项', await page.locator('.process-card').count() === 2)
  check('线上前台包装 2 项', await page.locator('.packing-card').count() === 2)
  check('线上安装问答 2 条', await page.locator('.installation-item').count() === 2)
  check('线上工艺 3 列', await page.locator('.process-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length) === 3)
  check('线上 Related Products 4 个', await page.locator('.related .yq-product-card').count() === 4)
  check('线上 Related News 2 条', await page.locator('.related-news-card').count() === 2)

  for (const width of [1920, 1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.waitForTimeout(300)
    await page.screenshot({ path: `L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-online-${width}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const geom = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, h1: document.querySelectorAll('h1').length }))
  check('线上 390 无横滚且 H1=1', geom.scrollWidth <= geom.innerWidth + 1 && geom.h1 === 1, JSON.stringify(geom))

  await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
  await page.evaluate((href) => {
    const link = Array.from(document.querySelectorAll('a')).find((a) => a.getAttribute('href') === href)
    if (link) link.click()
  }, pathC)
  await page.waitForSelector('h1', { timeout: 30000 })
  check('线上其它分类不显示 A 模块', await page.locator('.process-section').count() === 0)

  const orders = new Set()
  for (let i = 0; i < 4; i++) {
    await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
    await page.evaluate((href) => {
      const link = Array.from(document.querySelectorAll('a')).find((a) => a.getAttribute('href') === href)
      if (link) link.click()
    }, pathB)
    await page.waitForSelector('.related .yq-product-card', { timeout: 30000 })
    await page.waitForTimeout(300)
    const hrefs = await page.locator('.related .yq-product-card').evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    orders.add(hrefs.join('|'))
  }
  check('线上相关产品随机顺序', orders.size > 1, String(orders.size))

  const options = (await api('/admin/users/role-options')).body || []
  const salesRole = options.find((r) => String(r.roleCode || '').includes('SALES'))
  const created = await api('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      username, password: 'Qa@123456', displayName: '详情模块线上走查',
      roleId: salesRole?.id, role: salesRole?.roleCode,
      workEmail: salesRole?.requireWorkEmail ? `${username}@yqwiremesh.com` : null,
      active: true,
    }),
  })
  salesId = created.body?.id || null
  check('线上临时 SALES 创建', created.status === 200 && !!salesId)
  if (salesId) {
    const salesContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const sp = await salesContext.newPage()
    await sp.goto(SITE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await sp.fill('input[autocomplete="username"]', username)
    await sp.fill('input[autocomplete="current-password"]', 'Qa@123456')
    await sp.click('.a-login-form .a-btn-primary')
    await sp.waitForURL('**/admin/dashboard', { timeout: 30000 })
    await sp.goto(SITE + '/admin/products', { waitUntil: 'domcontentloaded' })
    await sp.waitForTimeout(1200)
    check('线上 SALES 无详情配置入口', await sp.getByRole('button', { name: '详情配置' }).count() === 0)
    await sp.goto(SITE + '/admin/categories/' + catA.id + '/detail-config', { waitUntil: 'domcontentloaded' })
    await sp.waitForTimeout(800)
    check('线上 SALES 直接访问被拦截', !sp.url().includes('/detail-config'), sp.url())
    await salesContext.close()
  }
  const roles = (await api('/admin/roles')).body || []
  const adminRole = roles.find((r) => r.roleCode === 'ADMIN') || roles.find((r) => r.roleCode === 'SUPER_ADMIN')
  const salesRoleDetail = roles.find((r) => r.roleCode === 'SALES')
  const adminDetail = (await api('/admin/roles/' + adminRole.id)).body
  const salesDetail = (await api('/admin/roles/' + salesRoleDetail.id)).body
  check('线上 ADMIN 角色含 product.edit', (adminDetail?.permissions || []).includes('product.edit'))
  check('线上 SALES 角色无 product.edit', !(salesDetail?.permissions || []).includes('product.edit'))
  check('线上无前端 JS 报错', errors.length === 0, errors.join(' / '))
} catch (e) {
  fail++
  console.log('FAIL 异常 :: ' + e.message)
} finally {
  if (browser) await browser.close()
  await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: originalA?.processSteps || [], packingItems: originalA?.packingItems || [], installationFaqs: originalA?.installationFaqs || [] }),
  }).catch(() => {})
  await api('/admin/categories/' + catB.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: originalB?.processSteps || [], packingItems: originalB?.packingItems || [], installationFaqs: originalB?.installationFaqs || [] }),
  }).catch(() => {})
  if (salesId) await api('/admin/users/' + salesId, { method: 'DELETE' }).catch(() => {})
  for (const url of uploaded) {
    if (url) await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE', headers: { Authorization: 'Bearer ' + login.token } }).catch(() => {})
  }
  const afterA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  const remain = (afterA?.processSteps || []).length + (afterA?.packingItems || []).length + (afterA?.installationFaqs || []).length
  const orig = (originalA?.processSteps || []).length + (originalA?.packingItems || []).length + (originalA?.installationFaqs || []).length
  check('线上 A 配置已恢复', remain === orig, `${remain}/${orig}`)
  console.log('\n==== 线上分类详情模块: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
