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
  const text = await r.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = null }
  return { status: r.status, body }
}

const products = (await api('/products/admin/list')).body || []
const target = products.find((p) => p.status === 'PUBLISHED' && p.description && p.description.trim() && p.slug && p.imageUrl)
if (!target) {
  console.log('FAIL 找不到已发布且带描述的产品')
  process.exit(1)
}
const path = `/products/${target.categorySlug}/${target.slug}`
const original = target.description
const originalPlain = original.replace(/\r\n?/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean).join(' ')
const tempMark = 'ONLINE 第一段'
const temp = 'ONLINE 第一段：短描述分段验证。\n\nONLINE 第二段：恢复后原样返回。'
const stamp = Date.now()
let salesId = null
let browser

async function saveDesc(desc) {
  const fresh = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  if (!fresh) return { status: 0, body: null }
  return api('/products/' + target.id, { method: 'PUT', body: JSON.stringify({ ...fresh, description: desc }) })
}

async function waitPrerender(expectText, excludeText) {
  for (let i = 0; i < 36; i++) {
    try {
      const res = await fetch(SITE + path + '?t=' + Date.now())
      const html = await res.text()
      const hasExpected = !expectText || html.includes(expectText)
      const lacksExcluded = !excludeText || !html.includes(excludeText)
      if (res.status === 200 && hasExpected && lacksExcluded) return true
    } catch {}
    await new Promise((r) => setTimeout(r, 10000))
  }
  return false
}

function countGaps(raw) {
  const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n').map((s) => s.trim())
  let gaps = 0
  let lastWasText = false
  for (const line of lines) {
    if (line) { lastWasText = true; continue }
    if (lastWasText) gaps++
    lastWasText = false
  }
  return gaps
}

async function waitApiStable() {
  for (let i = 0; i < 24; i++) {
    try {
      const res = await fetch(API + '/products?t=' + Date.now())
      if (res.status === 200 && (await res.text()).trimStart().startsWith('[')) return true
    } catch {}
    await new Promise((r) => setTimeout(r, 10000))
  }
  return false
}

async function verifyWithBrowser(expectLines, expectGap, expectMeta, expectText) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.catalog-grid a', { timeout: 30000 })
    await page.waitForFunction(() => {
      const app = document.querySelector('#app')
      return !!(app && app.__vue_app__)
    }, null, { timeout: 20000 })
    await page.waitForTimeout(1200)
    const t0 = await page.evaluate(() => performance.timeOrigin)
    await page.locator(`.catalog-grid a[href*="/${target.slug}"]`).first().click()
    await page.waitForURL(`**/${target.slug}`, { timeout: 30000 })
    const t1 = await page.evaluate(() => performance.timeOrigin)
    check('列表→详情为客户端导航（非整页刷新）', t0 === t1, `${t0}/${t1}`)
    await page.waitForFunction(
      (text) => (document.querySelector('.short-desc')?.innerText || '').includes(text),
      expectText,
      { timeout: 20000 }
    )
    const lines = await page.locator('.short-desc .desc-line').count()
    const gaps = await page.locator('.short-desc .desc-gap').count()
    check(`线上详情显示 ${expectLines} 段`, lines === expectLines, String(lines))
    check(`线上显示 ${expectGap} 个段间距`, gaps === expectGap, String(gaps))
    const meta = await page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute('content') || '')
    check('线上 SEO 描述压平', meta === expectMeta && !/[\r\n]/.test(meta), JSON.stringify(meta.slice(0, 30)))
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
    check('线上 JSON-LD 描述压平', jsonLd === meta, JSON.stringify(jsonLd.slice(0, 30)))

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
    check('线上无前端 JS 报错', errors.length === 0, errors.join(' / '))
  } finally {
    await page.close()
  }
}

try {
  const home = await fetch(SITE + '/')
  check('线上首页 200', home.status === 200, String(home.status))
  const unauthorized = await fetch(API + '/admin/users')
  check('未登录管理接口返回 401', unauthorized.status === 401, String(unauthorized.status))

  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })

  // 受限角色：先验证，避免与内容重建窗口冲突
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
    await salesPage.goto(SITE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await salesPage.fill('input[autocomplete="username"]', username)
    await salesPage.fill('input[autocomplete="current-password"]', 'Qa@123456')
    await salesPage.click('.a-login-form .a-btn-primary')
    await salesPage.waitForURL('**/admin/dashboard', { timeout: 30000 })
    await salesPage.goto(SITE + '/admin/products/' + target.id, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await salesPage.waitForTimeout(800)
    check('线上 SALES 无法进入产品编辑', !salesPage.url().match(new RegExp(`/admin/products/${target.id}$`)), salesPage.url())
    await salesPage.close()
  }

  const put = await saveDesc(temp)
  check('线上保存两段描述', put.status === 200, String(put.status))
  const saved = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('接口返回两段内容', saved?.description === temp, JSON.stringify(saved?.description))
  check('等待预渲染完成（临时描述）', await waitPrerender(tempMark, null))
  await waitApiStable()

  await verifyWithBrowser(2, 1, 'ONLINE 第一段：短描述分段验证。 ONLINE 第二段：恢复后原样返回。', tempMark)

  const restore = await saveDesc(original)
  check('线上恢复原描述请求成功', restore.status === 200, String(restore.status))
  const restored = (await api('/products/admin/list')).body?.find((p) => p.id === target.id)
  check('接口已恢复原描述', restored?.description === original, JSON.stringify(restored?.description?.slice(0, 30)))
  const originalLines = original.replace(/\r\n?/g, '\n').split('\n').filter((s) => s.trim()).length
  const originalGaps = countGaps(original)
  check('等待预渲染完成（恢复原描述）', await waitPrerender(originalPlain.slice(0, 20), tempMark))
  await waitApiStable()
  await verifyWithBrowser(originalLines, originalGaps, originalPlain, originalPlain.slice(0, 20))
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
