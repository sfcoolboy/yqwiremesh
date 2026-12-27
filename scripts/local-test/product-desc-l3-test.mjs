import { createRequire } from 'node:module'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.YQ_UI_BASE || 'http://localhost:5173'
const API = process.env.YQ_API_BASE || 'http://localhost:8082/api'
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'
const MYSQL_BIN = 'D:/Program Files/MySQL/MySQL Server 8.0/bin'
const mysql = (sql) => execFileSync(path.join(MYSQL_BIN, 'mysql.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals', '-N', '-B', '-e', sql],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, encoding: 'utf8' })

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
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...H, ...(o.headers || {}) } })
  const t = await r.text()
  return { status: r.status, body: t ? JSON.parse(t) : null }
}

const products = (await api('/products/admin/list')).body || []
const target = products.find((p) => p.status === 'PUBLISHED' && p.description && p.description.trim() && p.slug)
if (!target) {
  console.log('FAIL 找不到可用于走查的已发布产品')
  process.exit(1)
}
const original = target.description
const originalTrimmed = original.trim()
const tempDesc = 'L3 第一段：真实业务走查。\n\nL3 第二段：保存后前台按段显示。'
mkdirSync(OUT, { recursive: true })

const stamp = Date.now().toString().slice(-6)
const SALES = `desc_sales_${stamp}`
let salesId = null
let browser

async function restore() {
  const fresh = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  if (fresh && fresh.description !== original) {
    const payload = { ...fresh, description: original }
    await api('/products/' + target.id, { method: 'PUT', body: JSON.stringify(payload) })
  }
}

try {
  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  await page.goto(BASE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded' })
  const textarea = page.locator('textarea[placeholder*="每段一句"]')
  await textarea.waitFor({ timeout: 20000 })
  await textarea.fill(tempDesc)
  await page.getByRole('button', { name: '保存并更新' }).click()
  await page.waitForTimeout(2500)
  const saved = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('ADMIN 保存两段描述成功', saved?.description === tempDesc, JSON.stringify(saved?.description))

  const category = saved?.categorySlug || target.categorySlug
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  const link = page.locator(`.catalog-grid a[href*="/${target.slug}"]`).first()
  await link.waitFor({ timeout: 20000 })
  await link.click()
  await page.waitForURL(`**/${target.slug}`, { timeout: 20000 })
  await page.waitForSelector('.short-desc', { timeout: 20000 })
  const publicLines = await page.locator('.short-desc .desc-line').count()
  const publicGaps = await page.locator('.short-desc .desc-gap').count()
  check('访客从列表进入详情看到 2 段', publicLines === 2, String(publicLines))
  check('访客看到 1 个段间距', publicGaps === 1, String(publicGaps))
  check('详情 URL 分类正确', page.url().includes(`/products/${category}/`), page.url())

  for (const width of [1920, 1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('.short-desc', { timeout: 20000 })
    await page.screenshot({ path: `${OUT}/req-desc-top-${width}.png`, clip: { x: 0, y: 0, width, height: 120 } })
    const geom = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      h1: document.querySelectorAll('h1').length,
      lines: document.querySelectorAll('.short-desc .desc-line').length,
    }))
    check(`顶部 120px 基线 ${width}：无横滚/H1=1/2段`, geom.scrollWidth <= geom.innerWidth + 1 && geom.h1 === 1 && geom.lines === 2,
      JSON.stringify(geom))
  }

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded' })
  await page.locator('textarea[placeholder*="每段一句"]').fill(original)
  await page.getByRole('button', { name: '保存并更新' }).click()
  await page.waitForTimeout(2500)
  const restored = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('ADMIN 恢复原描述成功', restored?.description === original, JSON.stringify(restored?.description?.slice(0, 30)))

  mysql(`INSERT INTO sys_user (username, password, display_name, role, active, deleted, role_id, token_version) SELECT '${SALES}', password, '描述走查业务员', 'SALES', 1, 0, 3, 0 FROM sys_user WHERE username='admin'`)
  salesId = Number(mysql(`SELECT id FROM sys_user WHERE username='${SALES}'`).trim())
  const salesPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await salesPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await salesPage.fill('input[autocomplete="username"]', SALES)
  await salesPage.fill('input[autocomplete="current-password"]', 'admin123')
  await salesPage.click('.a-login-form .a-btn-primary')
  await salesPage.waitForURL('**/admin/dashboard')
  const menu = await salesPage.locator('.a-rail-nav').innerText()
  check('SALES 菜单无产品管理', !menu.includes('产品管理'))
  await salesPage.goto(BASE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded' })
  await salesPage.waitForTimeout(800)
  check('SALES 直接访问编辑页被拦截', !salesPage.url().match(new RegExp(`/admin/products/${target.id}$`)), salesPage.url())
  await salesPage.close()

  const visitor = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await visitor.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await visitor.waitForSelector('.catalog-grid .yq-product-card', { timeout: 20000 })
  await visitor.locator(`.catalog-grid a[href*="/${target.slug}"]`).first().click()
  await visitor.waitForURL(`**/${target.slug}`, { timeout: 20000 })
  await visitor.waitForSelector('h1', { timeout: 20000 })
  check('访客主路径：产品列表→详情', visitor.url().includes('/products/'), visitor.url())
  await visitor.close()

  check('无前端 JS 报错', errors.length === 0, errors.join(' / '))
} finally {
  if (browser) await browser.close()
  try { await restore() } catch {}
  if (salesId) mysql(`DELETE FROM sys_user WHERE id=${salesId}`)
  const after = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('原描述已恢复且无残留', after?.description === original, JSON.stringify(after?.description?.slice(0, 30)))
  const salesLeft = Number(mysql(`SELECT COUNT(*) FROM sys_user WHERE username='${SALES}'`).trim())
  check('临时业务员账号已删除', salesLeft === 0, String(salesLeft))
  console.log('\n==== 短描述 L3 走查: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
