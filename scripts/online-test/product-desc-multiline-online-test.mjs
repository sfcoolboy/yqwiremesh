import { createRequire } from 'node:module'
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
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...H, ...(o.headers || {}) } })
  const t = await r.text()
  return { status: r.status, body: t ? JSON.parse(t) : null }
}

const products = (await api('/products/admin/list')).body || []
const target = products.find((p) => p.status === 'PUBLISHED' && p.description && p.description.trim() && p.slug && p.imageUrl)
if (!target) {
  console.log('FAIL 找不到已发布且带描述的产品')
  process.exit(1)
}
const original = target.description
const originalPlain = original.replace(/\r\n?/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean).join(' ')
const temp = 'ONLINE 第一段：短描述分段验证。\n\nONLINE 第二段：恢复后原样返回。'
const stamp = Date.now()
let salesId = null
let browser

async function saveDesc(desc) {
  const fresh = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  const payload = { ...fresh, description: desc }
  return api('/products/' + target.id, { method: 'PUT', body: JSON.stringify(payload) })
}

try {
  const home = await fetch(SITE + '/')
  check('线上首页 200', home.status === 200, String(home.status))
  const unauthorized = await fetch(API + '/admin/users')
  check('未登录管理接口返回 401', unauthorized.status === 401, String(unauthorized.status))

  const put = await saveDesc(temp)
  check('线上保存两段描述', put.status === 200, String(put.status))
  const saved = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('接口返回两段内容', saved?.description === temp, JSON.stringify(saved?.description))

  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded' })
  const card = page.locator(`.catalog-grid a[href*="/${target.slug}"]`).first()
  await card.waitFor({ timeout: 30000 })
  await card.click()
  await page.waitForURL(`**/${target.slug}`, { timeout: 30000 })
  await page.waitForSelector('.short-desc', { timeout: 30000 })
  const lines = await page.locator('.short-desc .desc-line').count()
  const gaps = await page.locator('.short-desc .desc-gap').count()
  check('线上详情显示 2 段', lines === 2, String(lines))
  check('线上显示 1 个段间距', gaps === 1, String(gaps))
  const meta = await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') || '')
  check('线上 SEO 描述压平', meta === 'ONLINE 第一段：短描述分段验证。 ONLINE 第二段：恢复后原样返回。' && !/[\r\n]/.test(meta), JSON.stringify(meta))
  const jsonLd = await page.evaluate(() => {
    for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
      try {
        const d = JSON.parse(s.textContent || '{}')
        for (const item of (Array.isArray(d) ? d : [d])) {
          if (item && item['@type'] === 'Product') return item.description || ''
        }
      } catch {}
    }
    return ''
  })
  check('线上 JSON-LD 描述压平', jsonLd === meta, JSON.stringify(jsonLd))

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.short-desc', { timeout: 30000 })
  const geom = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    h1: document.querySelectorAll('h1').length,
    ctaTop: document.querySelector('.contact-btn')?.getBoundingClientRect().top || 0,
    descBottom: document.querySelector('.short-desc')?.getBoundingClientRect().bottom || 0,
  }))
  check('线上 390 无横滚且 H1=1', geom.scrollWidth <= geom.innerWidth + 1 && geom.h1 === 1, JSON.stringify(geom))
  check('线上 390 Contact 在描述下方', geom.ctaTop >= geom.descBottom, `${Math.round(geom.ctaTop)}>=${Math.round(geom.descBottom)}`)

  await page.setViewportSize({ width: 1440, height: 1000 })
  const restore = await saveDesc(original)
  check('线上恢复原描述请求成功', restore.status === 200, String(restore.status))
  const restored = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('接口已恢复原描述', restored?.description === original, JSON.stringify(restored?.description?.slice(0, 30)))

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const restoredMeta = await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') || '')
  check('线上恢复后 SEO 描述回到原值', restoredMeta === originalPlain, JSON.stringify(restoredMeta.slice(0, 40)))
  const restoredLines = await page.locator('.short-desc .desc-line').count()
  check('线上恢复后段落数恢复', restoredLines === original.replace(/\r\n?/g, '\n').split('\n').filter((s) => s.trim()).length, String(restoredLines))

  // 受限角色：线上创建临时 SALES → 无法进入产品编辑 → 删除
  const options = (await api('/admin/users/role-options')).body || []
  const salesRole = options.find((r) => String(r.roleCode || '').includes('SALES'))
  const username = 'online_desc_qa_' + stamp
  const created = await api('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      username,
      password: 'Qa@123456',
      displayName: '短描述线上走查',
      roleId: salesRole?.id,
      role: salesRole?.roleCode,
      workEmail: salesRole?.requireWorkEmail ? `${username}@yqwiremesh.com` : null,
      active: true,
    }),
  })
  salesId = created.body?.id || null
  check('线上临时 SALES 账号创建', created.status === 200 && !!salesId, JSON.stringify(created.body).slice(0, 120))
  if (salesId) {
    const salesPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await salesPage.goto(SITE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await salesPage.fill('input[autocomplete="username"]', username)
    await salesPage.fill('input[autocomplete="current-password"]', 'Qa@123456')
    await salesPage.click('.a-login-form .a-btn-primary')
    await salesPage.waitForURL('**/admin/dashboard', { timeout: 30000 })
    await salesPage.goto(SITE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded' })
    await salesPage.waitForTimeout(800)
    check('线上 SALES 无法进入产品编辑', !salesPage.url().match(new RegExp(`/admin/products/${target.id}$`)), salesPage.url())
    await salesPage.close()
  }

  check('线上无前端 JS 报错', errors.length === 0, errors.join(' / '))
} finally {
  if (browser) await browser.close()
  try {
    const now = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
    if (now && now.description !== original) await saveDesc(original)
  } catch {}
  if (salesId) await api('/admin/users/' + salesId, { method: 'DELETE' })
  const after = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('线上原描述已恢复', after?.description === original, JSON.stringify(after?.description?.slice(0, 30)))
  if (salesId) {
    const users = (await api('/admin/users')).body || []
    check('线上临时账号已删除', !users.some((u) => u.id === salesId), String(users.length))
  }
  console.log('\n==== 线上短描述分段: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
