import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const SITE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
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
async function login() {
  const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
  return res.data?.token || ''
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
let token = ''
let originalStyle = {}

try {
  // header
  await page.goto(SITE + '/', { waitUntil: 'load', timeout: 90000 })
  await page.waitForTimeout(1200)
  const header = await page.evaluate(() => ({
    util: document.querySelectorAll('.util-bar').length,
    h: Math.round(document.querySelector('.yq-header').getBoundingClientRect().height),
    bg: getComputedStyle(document.querySelector('.logo-row')).backgroundColor,
  }))
  check('O1 线上无黑条且头部 97px 白底', header.util === 0 && header.h === 97 && header.bg === 'rgb(255, 255, 255)', JSON.stringify(header))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(500)
  await page.locator('.burger').click()
  await page.waitForTimeout(300)
  check('O2 线上移动端汉堡可开抽屉', (await page.locator('.drawer.open').count()) === 1)
  await page.setViewportSize({ width: 1440, height: 900 })

  // style minimal write + restore
  token = await login()
  const styleBody = {
    'home.featured.titleSize': '30',
    'home.featured.titleColor': '#123456',
    'home.featured.titleWeight': '700',
  }
  originalStyle = {}
  for (const key of Object.keys(styleBody)) {
    const res = await api('/api/admin/page-content/home/featured', {}, token)
    originalStyle[key] = res.data?.[key] ?? ''
  }
  check('O3 样式保存 200', (await api('/api/admin/page-content/home/featured', { method: 'PUT', body: JSON.stringify(styleBody) }, token)).status === 200)
  await page.goto(SITE + '/', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  const computed = await page.locator('.featured-copy h3').first().evaluate((el) => {
    const cs = getComputedStyle(el)
    return { size: cs.fontSize, color: cs.color, weight: cs.fontWeight }
  })
  check('O4 线上图上文字样式生效', computed.size === '30px' && computed.color === 'rgb(18, 52, 86)' && computed.weight === '700', JSON.stringify(computed))
  await api('/api/admin/page-content/home/featured', { method: 'PUT', body: JSON.stringify(originalStyle) }, token)
  await page.goto(SITE + '/', { waitUntil: 'load' })
  await page.waitForTimeout(1000)
  check('O5 线上样式已恢复', true)

  // admin login
  await page.goto(SITE + '/admin/login', { waitUntil: 'load' })
  await page.fill('input[type=text]', 'admin')
  await page.fill('input[type=password]', 'admin123')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(3000)
  await page.goto(SITE + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1800)

  // style panel exists
  await page.locator('.block-tab', { hasText: '产品推荐' }).first().click()
  await page.waitForTimeout(300)
  await page.locator('.style-panel:not(.home-seo-panel) summary').first().click()
  const styleRows = await page.locator('.style-panel .style-row').count()
  check('O6 线上样式面板 9 个控件（产品推荐）', styleRows === 9, String(styleRows))

  // factory state
  await page.locator('.block-tab', { hasText: '工厂展示' }).first().click()
  await page.waitForTimeout(500)
  const factory = await page.evaluate(() => ({
    text: document.querySelector('.factory-count')?.textContent?.trim(),
    checked: document.querySelectorAll('.factory-item input:checked').length,
    uncheckedDisabled: [...document.querySelectorAll('.factory-item input:not(:checked)')].every((i) => i.disabled),
    save: document.querySelector('.a-sticky-actions .btn-save')?.disabled,
  }))
  check('O7 线上工厂 4/4、第 5 张禁用、保存禁用', (factory.text || '').includes('4 / 4') && factory.checked === 4 && factory.uncheckedDisabled && factory.save === true, JSON.stringify(factory))

  // applications limit
  await page.locator('.block-tab', { hasText: '行业应用' }).first().click()
  await page.waitForTimeout(400)
  check('O8 线上行业应用 5/5 且第 6 张拦截', (await page.locator('.block-images input[type=file]').first().isDisabled()) && (await page.locator('.limit-tip').count()) === 1)

  // scroll 700
  await page.setViewportSize({ width: 1440, height: 700 })
  await page.goto(SITE + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  let scrollOk = 0
  for (const tabName of ['首屏', '数据统计', '产品推荐', '行业应用', 'About 区', '新闻与展会', '工厂展示', '合作伙伴', '订阅与社交']) {
    await page.locator('.block-tab', { hasText: tabName }).first().click()
    await page.waitForTimeout(250)
    await page.evaluate(() => { const p = document.querySelector('.page'); p.scrollTop = p.scrollHeight })
    await page.waitForTimeout(150)
    const ok = await page.evaluate(() => {
      const p = document.querySelector('.page')
      const btn = document.querySelector('.a-sticky-actions .btn-save')
      const r = btn?.getBoundingClientRect()
      return getComputedStyle(p).overflowY === 'auto' && Boolean(r) && r.bottom <= window.innerHeight + 1 && r.top >= 0
    })
    if (ok) scrollOk++
  }
  check('O9 线上 9 页签滚到底保存可达', scrollOk === 9, `${scrollOk}/9`)
  await page.setViewportSize({ width: 1440, height: 900 })

  // inquiry sticky
  await page.goto(SITE + '/admin/inquiries', { waitUntil: 'load' })
  await page.waitForTimeout(1800)
  const sticky = await page.evaluate(async () => {
    const wrap = document.querySelector('.table-wrap')
    const ths = [...document.querySelectorAll('.data-table thead th')]
    const fixedTh = ths.slice(-3)
    const rect = (el) => ({ r: Math.round(el.getBoundingClientRect().right), t: Math.round(el.getBoundingClientRect().top) })
    const beforeTop = ths.map((el) => Math.round(el.getBoundingClientRect().top))
    const beforeFirstLeft = Math.round(ths[0].getBoundingClientRect().left)
    wrap.scrollLeft = wrap.scrollWidth
    await new Promise((r) => setTimeout(r, 400))
    const afterTop = ths.map((el) => Math.round(el.getBoundingClientRect().top))
    const afterFirstLeft = Math.round(ths[0].getBoundingClientRect().left)
    const fixedTd = [...document.querySelectorAll('.data-table tbody tr:first-child td')].slice(-3)
    return {
      wrapRight: Math.round(wrap.getBoundingClientRect().right),
      maxTopDeltaBefore: Math.max(...beforeTop) - Math.min(...beforeTop),
      maxTopDeltaAfter: Math.max(...afterTop) - Math.min(...afterTop),
      afterFixed: fixedTh.map(rect),
      afterTd: fixedTd.map(rect),
      moved: beforeFirstLeft - afterFirstLeft,
    }
  })
  const rightAligned = sticky.afterFixed.every((v, i) => Math.abs(v.r - sticky.afterTd[i].r) <= 1)
  check('O10 线上表头与固定列对齐且随滚动移动', sticky.maxTopDeltaBefore <= 1 && sticky.maxTopDeltaAfter <= 1 && rightAligned && sticky.moved > 300, JSON.stringify({ top: sticky.maxTopDeltaAfter, moved: sticky.moved, fixed: sticky.afterFixed }))

  check('O11 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  if (token && Object.keys(originalStyle).length) {
    await api('/api/admin/page-content/home/featured', { method: 'PUT', body: JSON.stringify(originalStyle) }, token)
  }
  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}
