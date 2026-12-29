import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const SITE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const STAMP = Date.now().toString().slice(-6)
const KEY = 'home.news.title'
const KEY_EX = 'home.exhibitions.title'
const MARK = `REQ41线上测试-${STAMP}`
const MARK_EX = `REQ41展会测试-${STAMP}`
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name} ${extra}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name} ${extra}`) }
}

async function api(pathname, options = {}, token) {
  const headers = { ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const res = await fetch(SITE + pathname, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const jsErrors = []
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (err) => jsErrors.push(err.message))

let token = ''
let original = ''
let originalEx = ''

try {
  // L0 smoke
  const home = await page.goto(SITE + '/', { waitUntil: 'networkidle', timeout: 90000 })
  check('L0.1 首页 200', home?.status() === 200, String(home?.status()))
  const loginPage = await page.goto(SITE + '/admin/login', { waitUntil: 'load', timeout: 90000 })
  check('L0.2 登录页 200', loginPage?.status() === 200, String(loginPage?.status()))
  const health = await api('/api/admin/settings')
  check('L0.3 管理接口在线（401）', health.status === 401, String(health.status))
  const h1Count = await page.locator('h1').count()
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
  check('L0.4 登录页 H1=1 无横滚', h1Count === 1 && !scroll, `h1=${h1Count} scroll=${scroll}`)

  // login
  await page.fill('input[type=text]', 'admin')
  await page.fill('input[type=password]', 'admin123')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(3000)
  const loginRes = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
  token = loginRes.data?.token || ''
  check('L1.0 管理员可登录', Boolean(token))

  // L1 menu + tabs
  check('L1.1 二级菜单父项存在', (await page.getByRole('button', { name: '页面内容管理' }).count()) === 1)
  await page.getByRole('button', { name: '页面内容管理' }).click()
  await page.waitForTimeout(300)
  check('L1.2 子项「首页配置」存在', (await page.getByRole('link', { name: '首页配置', exact: true }).count()) === 1)
  await page.getByRole('link', { name: '首页配置', exact: true }).click()
  await page.waitForTimeout(1800)
  const tabs = await page.locator('.block-tab').allTextContents()
  check('L1.3 9 个页签', tabs.map((t) => t.replace('•', '').trim()).length === 9, tabs.join('|'))

  original = (await api('/api/admin/page-content/home/news', {}, token)).data?.[KEY] ?? ''
  originalEx = (await api('/api/admin/page-content/home/news', {}, token)).data?.[KEY_EX] ?? ''
  await page.locator('.block-tab', { hasText: '新闻与展会' }).first().click()
  await page.waitForTimeout(400)
  const input = page.locator('.fields .field', { hasText: '新闻区标题' }).first().locator('input, textarea').first()
  await input.fill(MARK)
  const inputEx = page.locator('.fields .field', { hasText: '展会区标题' }).first().locator('input, textarea').first()
  await inputEx.fill(MARK_EX)
  await page.locator('.a-sticky-actions .btn-save').click()
  const saved = await (async () => {
    for (let i = 0; i < 40; i++) {
      if ((await page.locator('.a-stack .ok').count()) > 0) return true
      await page.waitForTimeout(300)
    }
    return false
  })()
  check('L1.4 保存区块成功', saved)
  const pub = await api('/api/settings/public')
  check('L1.5 公开接口立即返回新值', pub.data?.[KEY] === MARK && pub.data?.[KEY_EX] === MARK_EX, `${pub.data?.[KEY] || ''} / ${pub.data?.[KEY_EX] || ''}`)
  await page.goto(SITE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const exTitle = await page.locator('.news-band .section-heading h2').first().textContent().catch(() => '')
  const newsTitle = await page.locator('.home-news-band h2').first().textContent().catch(() => '')
  check('L1.6 前台显示新值', (exTitle || '').includes(MARK_EX) && (newsTitle || '').includes(MARK), `${exTitle} / ${newsTitle}`)

  // restore
  await page.goto(SITE + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  await page.locator('.block-tab', { hasText: '新闻与展会' }).first().click()
  await page.waitForTimeout(400)
  await page.locator('.fields .field', { hasText: '新闻区标题' }).first().locator('input, textarea').first().fill(original)
  await page.locator('.fields .field', { hasText: '展会区标题' }).first().locator('input, textarea').first().fill(originalEx)
  await page.locator('.a-sticky-actions .btn-save').click()
  await page.waitForTimeout(2500)
  const pubRestored = (await api('/api/settings/public')).data || {}
  check('L1.7 已恢复原值', (pubRestored[KEY] ?? '') === original && (pubRestored[KEY_EX] ?? '') === originalEx, `${pubRestored[KEY] || ''} / ${pubRestored[KEY_EX] || ''}`)

  // neg + old entries
  check('L1.8 非法键 400', (await api('/api/admin/page-content/home/hero', { method: 'PUT', body: JSON.stringify({ 'foo.bar': 'x' }) }, token)).status === 400)
  await page.goto(SITE + '/admin/image-manager', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  const imgTabs = await page.locator('.tabs button').allTextContents()
  check('L1.9 图片管理 4 页签无首页图片', imgTabs.length === 4 && !imgTabs.some((t) => t.includes('首页图片')), imgTabs.join('|'))
  await page.goto(SITE + '/admin/settings', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  check('L1.10 旧页标题为其他页面文案', (await page.locator('.page-header h1').textContent()) === '其他页面文案')
  check('L1.11 旧页无首页文案页签', (await page.locator('.tab', { hasText: '首页文案' }).count()) === 0)

  // L3 visitor + homepage block counts
  const visitor = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const visitorErrors = []
  visitor.on('pageerror', (e) => visitorErrors.push(e.message))
  for (const route of ['/', '/products', '/news', '/about', '/contact']) {
    const res = await visitor.goto(SITE + route, { waitUntil: 'load', timeout: 90000 })
    await visitor.waitForTimeout(600)
    const h1 = await visitor.locator('h1').count()
    check(`L3 访客 ${route}`, res?.status() === 200 && h1 === 1, `status=${res?.status()} h1=${h1}`)
  }
  await visitor.goto(SITE + '/', { waitUntil: 'load', timeout: 90000 })
  await visitor.waitForTimeout(1200)
  const stats = await visitor.locator('.stat-card').count()
  const featured = await visitor.locator('.featured-card').count()
  const apps = await visitor.locator('.application-card').count()
  const factory = await visitor.locator('.factory-card').count()
  check('L3.2 首页 4 项统计', stats === 4, String(stats))
  check('L3.3 产品推荐/行业应用/工厂数量', featured >= 1 && apps === 5 && factory === 4, `${featured}/${apps}/${factory}`)
  check('L3.4 访客无 JS 错误', visitorErrors.length === 0, visitorErrors.slice(0, 2).join(' | '))
  await visitor.close()
  await page.close()
} catch (err) {
  check('执行异常', false, String(err && err.message || err))
} finally {
  if (token && original !== undefined) {
    try { await api('/api/admin/page-content/home/news', { method: 'PUT', body: JSON.stringify({ [KEY]: original, [KEY_EX]: originalEx }) }, token) } catch {}
  }
  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}

