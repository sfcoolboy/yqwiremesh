import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.UI_BASE || 'http://localhost:5173'
const API = process.env.API_BASE || 'http://localhost:8082'
const MYSQL_BIN = 'D:/Program Files/MySQL/MySQL Server 8.0/bin'
const STAMP = Date.now().toString().slice(-6)
const MARK = `REQ42测试-${STAMP}`
const OUT_DIR = path.join(os.tmpdir(), 'req42-images')
const BACKUP = path.join(os.tmpdir(), `req42-factory-${STAMP}.sql`)
const TEST_TYPES = ['home-slide', 'home-featured', 'home-application', 'home-partner', 'home-img', 'factory']
const STYLE_TARGETS = [
  ['hero', [['.hero-kicker', 'home.hero.kicker'], ['.hero h1', 'home.hero.title'], ['.hero p', 'home.hero.subtitle']]],
  ['featured', [['.featured-copy h3', 'home.featured.title'], ['.featured-copy p', 'home.featured.subtitle'], ['.featured-copy span', 'home.featured.button']]],
  ['applications', [['.application-card h3', 'home.applications.cardTitle']]],
  ['factory', [['.factory-card span', 'home.factory.caption']]],
  ['about', [['.about-title', 'home.about.kicker'], ['.about-sub', 'home.about.title'], ['.about-copy p', 'home.about.body'], ['p.about-cats', 'home.about.tags'], ['.about-btn', 'home.about.button']]],
]

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name} ${extra}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name} ${extra}`) }
}

async function api(pathname, options = {}, token) {
  const headers = { ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const res = await fetch(API + pathname, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}
async function login(username = 'admin', password = 'admin123') {
  const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
  return res.data?.token || ''
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function waitFor(fn, timeout = 20000, interval = 300) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await fn()) return true
    await sleep(interval)
  }
  return false
}

async function makeImages(browser, count) {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b']
  const page = await browser.newPage({ viewport: { width: 900, height: 675 } })
  const files = []
  for (let i = 0; i < count; i++) {
    await page.setContent(`<body style="margin:0"><div style="width:900px;height:675px;background:${colors[i % colors.length]};display:flex;align-items:center;justify-content:center;color:#fff;font-size:64px;font-family:sans-serif">REQ42 ${i + 1}</div></body>`)
    const file = path.join(OUT_DIR, `req42-${STAMP}-${i + 1}.png`)
    await page.screenshot({ path: file })
    files.push(file)
  }
  await page.close()
  return files
}

const mysql = (sql) => execFileSync(path.join(MYSQL_BIN, 'mysql.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals', '-N', '-B', '-e', sql],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, encoding: 'utf8' })

const typeList = TEST_TYPES.map((t) => `'${t}'`).join(',')
execFileSync(path.join(MYSQL_BIN, 'mysqldump.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', '--no-create-info', '--complete-insert', '--skip-extended-insert',
    `--where=type in (${typeList})`, 'yqmetals', 'factory_image'],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, stdio: ['ignore', fs.openSync(BACKUP, 'w'), 'inherit'] })
const baselineCounts = {}
for (const row of mysql(`SELECT type, COUNT(*) FROM factory_image WHERE type IN (${typeList}) GROUP BY type`).trim().split('\n')) {
  if (!row) continue
  const [type, count] = row.split('\t')
  baselineCounts[type] = Number(count)
}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const token = await login()
const originalSettings = (await api('/api/admin/settings', {}, token)).data || {}
const usedKeys = {}
const styleKeys = STYLE_TARGETS.flatMap(([, items]) => items.flatMap(([, prefix]) => [`${prefix}Size`, `${prefix}Color`, `${prefix}Weight`]))
usedKeys['home.about.tags'] = `${MARK}-tag1, ${MARK}-tag2`
for (const key of styleKeys) usedKeys[key] = ''

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const jsErrors = []
page.on('pageerror', (err) => jsErrors.push(err.message))

try {
  // seed images
  const files = await makeImages(browser, 6)
  const urls = []
  for (const file of files) {
    const form = new FormData()
    form.append('file', new Blob([fs.readFileSync(file)], { type: 'image/png' }), path.basename(file))
    form.append('module', 'home')
    const res = await fetch(API + '/api/admin/uploads/image', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
    urls.push((await res.json()).url)
  }
  mysql(`DELETE FROM factory_image WHERE type IN (${typeList})`)
  const create = async (payload) => (await api('/api/admin/factory-images', { method: 'POST', body: JSON.stringify(payload) }, token)).data
  for (let i = 0; i < 3; i++) await create({ imageUrl: urls[i], title: `${MARK}-featured-${i + 1}`, caption: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'home-featured', showOnFactory: false, showOnHome: true })
  for (let i = 0; i < 5; i++) await create({ imageUrl: urls[i % urls.length], title: `${MARK}-app-${i + 1}`, caption: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'home-application', showOnFactory: false, showOnHome: true })
  const factoryIds = []
  for (let i = 0; i < 5; i++) {
    const created = await create({ imageUrl: urls[i % urls.length], caption: `${MARK}-factory-${i + 1}`, title: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'factory', showOnFactory: true, showOnHome: false })
    factoryIds.push(created.id)
  }
  mysql(`UPDATE factory_image SET show_on_home=1 WHERE id IN (${factoryIds.join(',')})`)
  await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ 'home.about.tags': usedKeys['home.about.tags'] }) }, token)

  // A. header baseline
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const header = await page.evaluate(() => ({
    util: document.querySelectorAll('.util-bar').length,
    h: Math.round(document.querySelector('.yq-header').getBoundingClientRect().height),
    bg: getComputedStyle(document.querySelector('.logo-row')).backgroundColor,
  }))
  check('A1 无黑条且头部 97px 白底', header.util === 0 && header.h === 97 && header.bg === 'rgb(255, 255, 255)', JSON.stringify(header))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.locator('.burger').click()
  await page.waitForTimeout(300)
  check('A2 移动端汉堡可打开抽屉', (await page.locator('.drawer.open').count()) === 1)
  await page.setViewportSize({ width: 1440, height: 900 })

  // B. text styles
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const grab = () => page.evaluate((targets) => {
    const out = {}
    for (const [, items] of targets) {
      for (const [sel] of items) {
        const el = document.querySelector(sel)
        if (!el) { out[sel] = null; continue }
        const cs = getComputedStyle(el)
        out[sel] = { size: cs.fontSize, color: cs.color, weight: cs.fontWeight }
      }
    }
    return out
  }, STYLE_TARGETS)
  const baseline = await grab()
  for (const [block, items] of STYLE_TARGETS) {
    const body = {}
    for (const [, prefix] of items) {
      body[`${prefix}Size`] = '33'
      body[`${prefix}Color`] = '#123456'
      body[`${prefix}Weight`] = '700'
    }
    const res = await api(`/api/admin/page-content/home/${block}`, { method: 'PUT', body: JSON.stringify(body) }, token)
    check(`B1 保存样式 ${block}`, res.status === 200, String(res.status))
  }
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const styled = await grab()
  let styleOk = 0
  let styleTotal = 0
  for (const [, items] of STYLE_TARGETS) {
    for (const [sel] of items) {
      if (!baseline[sel]) continue
      styleTotal++
      const v = styled[sel]
      if (v && v.size === '33px' && v.color === 'rgb(18, 52, 86)' && v.weight === '700') styleOk++
      else console.log('STYLE_MISS', sel, JSON.stringify(v))
    }
  }
  check('B2 全部图上文字样式生效', styleOk === styleTotal && styleTotal >= 13, `${styleOk}/${styleTotal}`)
  for (const [block, items] of STYLE_TARGETS) {
    const body = {}
    for (const [, prefix] of items) {
      body[`${prefix}Size`] = ''
      body[`${prefix}Color`] = ''
      body[`${prefix}Weight`] = ''
    }
    await api(`/api/admin/page-content/home/${block}`, { method: 'PUT', body: JSON.stringify(body) }, token)
  }
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const restoredStyles = await grab()
  const restoredOk = Object.entries(baseline).every(([sel, base]) => !base || JSON.stringify(restoredStyles[sel]) === JSON.stringify(base))
  check('B3 恢复默认后与原样式一致', restoredOk)
  check('B4 非法样式被拒绝', (await api('/api/admin/page-content/home/featured', { method: 'PUT', body: JSON.stringify({ 'home.featured.titleSize': '99' }) }, token)).status === 400)

  // C. applications immediacy under stale SSR state
  const stale = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await stale.addInitScript(() => {
    window.__INITIAL_STATE__ = {
      'home.settings': {},
      'home.assets': { featured: [], applications: [], partners: [], slides: [] },
      'home.pageHeroes': [],
      'home.newsTabs': [],
      'home.factoryImages': [],
      'home.newsGrid': [],
    }
  })
  await stale.goto(UI + '/', { waitUntil: 'networkidle' })
  await stale.waitForTimeout(1200)
  const appState = await stale.evaluate(() => ({
    cards: document.querySelectorAll('.application-card').length,
    imgs: [...document.querySelectorAll('.application-card img')].filter((i) => i.getAttribute('src')).length,
  }))
  check('C1 预渲染旧数据下仍即时显示 5 张行业应用', appState.cards === 5 && appState.imgs === 5, JSON.stringify(appState))
  await stale.close()

  // admin applications limit
  await page.goto(UI + '/admin/login', { waitUntil: 'load' })
  await page.fill('input[type=text]', 'admin')
  await page.fill('input[type=password]', 'admin123')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2500)
  await page.goto(UI + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  await page.locator('.block-tab', { hasText: '行业应用' }).first().click()
  await page.waitForTimeout(400)
  check('C2 第 6 张被拦截并提示', (await page.locator('.block-images input[type=file]').first().isDisabled()) && (await page.locator('.limit-tip').count()) === 1 && ((await page.locator('.block-images .hint').first().textContent()) || '').includes('第 6 张'))

  // D. factory legacy 5 selected
  await page.locator('.block-tab', { hasText: '工厂展示' }).first().click()
  await page.waitForTimeout(500)
  const f1 = await page.evaluate(() => ({
    text: document.querySelector('.factory-count')?.textContent?.trim(),
    warn: Boolean(document.querySelector('.factory-count.warn')),
    save: document.querySelector('.a-sticky-actions .btn-save')?.disabled,
  }))
  check('D1 存量 5 张显示超限提示且保存禁用', (f1.text || '').includes('5 / 4') && f1.warn && f1.save === true, JSON.stringify(f1))
  const boxes = page.locator('.factory-item input[type=checkbox]')
  let firstChecked = -1
  for (let i = 0; i < (await boxes.count()); i++) if (await boxes.nth(i).isChecked()) { firstChecked = i; break }
  await boxes.nth(firstChecked).uncheck()
  await page.waitForTimeout(300)
  const f2 = await page.evaluate(() => ({
    text: document.querySelector('.factory-count')?.textContent?.trim(),
    save: document.querySelector('.a-sticky-actions .btn-save')?.disabled,
  }))
  check('D2 取消到 4 张后保存可用', (f2.text || '').includes('4 / 4') && f2.save === false, JSON.stringify(f2))
  await page.locator('.a-sticky-actions .btn-save').click()
  await waitFor(async () => (await page.locator('.a-stack .ok').count()) > 0)
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(1400)
  await page.locator('.block-tab', { hasText: '工厂展示' }).first().click()
  await page.waitForTimeout(500)
  const f3 = await page.evaluate(() => ({
    text: document.querySelector('.factory-count')?.textContent?.trim(),
    checked: document.querySelectorAll('.factory-item input:checked').length,
    disabledUnchecked: [...document.querySelectorAll('.factory-item input:not(:checked)')].every((i) => i.disabled),
  }))
  check('D3 保存后刷新保持 4 张且第 5 张禁用', (f3.text || '').includes('4 / 4') && f3.checked === 4 && f3.disabledUnchecked, JSON.stringify(f3))
  const forHome = (await api('/api/factory-images/for-home')).data || []
  check('D4 首页接口 4 张', forHome.length === 4, String(forHome.length))
  const uncheckedId = Number(await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('.factory-item input:not(:checked)')]
    const label = inputs[0]?.closest('.factory-item')
    const img = label?.querySelector('img')
    return img ? Number(label.dataset.id || 0) : 0
  }))
  const targetId = uncheckedId || factoryIds.find((id) => !forHome.some((x) => x.id === id))
  const force = await api(`/api/admin/factory-images/${targetId}`, { method: 'PUT', body: JSON.stringify({ id: targetId, type: 'factory', showOnHome: true, enabled: true }) }, token)
  check('D5 接口强行第 5 张返回 400', force.status === 400, String(force.status))

  // E. tab scroll 700
  await page.setViewportSize({ width: 1440, height: 700 })
  await page.goto(UI + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  const tabs = ['首屏', '数据统计', '产品推荐', '行业应用', 'About 区', '新闻与展会', '工厂展示', '合作伙伴', '订阅与社交']
  let scrollOk = 0
  for (const tabName of tabs) {
    await page.locator('.block-tab', { hasText: tabName }).first().click()
    await page.waitForTimeout(300)
    await page.evaluate(() => { const p = document.querySelector('.a-content'); p.scrollTop = p.scrollHeight })
    await page.waitForTimeout(200)
    const ok = await page.evaluate(() => {
      const p = document.querySelector('.a-content')
      const btn = document.querySelector('.a-sticky-actions .btn-save')
      const r = btn?.getBoundingClientRect()
      return getComputedStyle(p).overflowY === 'auto' && Boolean(r) && r.bottom <= window.innerHeight + 1 && r.top >= 0
    })
    if (ok) scrollOk++
    else console.log('SCROLL_FAIL', tabName)
  }
  check('E1 9 个页签滚到底后保存按钮可达', scrollOk === tabs.length, `${scrollOk}/${tabs.length}`)
  await page.setViewportSize({ width: 1440, height: 900 })

  // F. inquiry sticky geometry
  await page.goto(UI + '/admin/inquiries', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  const sticky = await page.evaluate(async () => {
    const wrap = document.querySelector('.a-table-wrap')
    const ths = [...document.querySelectorAll('.a-table-fixed thead th')]
    const fixedTh = ths.slice(-3)
    const rect = (el) => ({ r: Math.round(el.getBoundingClientRect().right), t: Math.round(el.getBoundingClientRect().top) })
    const beforeTop = ths.map((el) => Math.round(el.getBoundingClientRect().top))
    const beforeFirstLeft = ths[0] ? Math.round(ths[0].getBoundingClientRect().left) : null
    const beforeFixed = fixedTh.map(rect)
    wrap.scrollLeft = wrap.scrollWidth
    await new Promise((r) => setTimeout(r, 400))
    const afterTop = ths.map((el) => Math.round(el.getBoundingClientRect().top))
    const afterFirstLeft = ths[0] ? Math.round(ths[0].getBoundingClientRect().left) : null
    const fixedTd = [...document.querySelectorAll('.a-table-fixed tbody tr:first-child td')].slice(-3)
    return {
      wrapRight: Math.round(wrap.getBoundingClientRect().right),
      maxTopDeltaBefore: Math.max(...beforeTop) - Math.min(...beforeTop),
      maxTopDeltaAfter: Math.max(...afterTop) - Math.min(...afterTop),
      beforeFixed,
      afterFixed: fixedTh.map(rect),
      afterTd: fixedTd.map(rect),
      moved: beforeFirstLeft - afterFirstLeft,
    }
  })
  const rightAligned = sticky.afterFixed.every((v, i) => Math.abs(v.r - sticky.afterTd[i].r) <= 1)
  const allVisible = sticky.afterFixed.every((v) => v.r <= sticky.wrapRight + 1)
  check('F1 表头与固定列垂直对齐', sticky.maxTopDeltaBefore <= 1 && sticky.maxTopDeltaAfter <= 1, JSON.stringify({ b: sticky.maxTopDeltaBefore, a: sticky.maxTopDeltaAfter }))
  check('F2 三列（含表头）固定吸右且内容对齐', rightAligned && allVisible, JSON.stringify({ afterFixed: sticky.afterFixed, afterTd: sticky.afterTd, wrapRight: sticky.wrapRight }))
  check('F3 其他列随滚动移动', sticky.moved > 300, String(sticky.moved))

  check('G1 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  const restore = {}
  for (const key of Object.keys(usedKeys)) restore[key] = originalSettings[key] ?? ''
  await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(restore) }, token)
  mysql(`DELETE FROM factory_image WHERE type IN (${typeList})`)
  execFileSync(path.join(MYSQL_BIN, 'mysql.exe'), ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals'],
    { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, input: fs.readFileSync(BACKUP), stdio: ['pipe', 'inherit', 'inherit'] })
  const after = {}
  for (const row of mysql(`SELECT type, COUNT(*) FROM factory_image WHERE type IN (${typeList}) GROUP BY type`).trim().split('\n')) {
    if (!row) continue
    const [type, count] = row.split('\t')
    after[type] = Number(count)
  }
  check('H1 图片数据恢复', JSON.stringify(after) === JSON.stringify(baselineCounts), JSON.stringify(after))
  const settingsAfter = (await api('/api/admin/settings', {}, token)).data || {}
  const residue = Object.keys(usedKeys).filter((k) => (settingsAfter[k] || '') !== (originalSettings[k] || ''))
  check('H2 文案/样式恢复', residue.length === 0, residue.join(','))
  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}
