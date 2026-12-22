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
const MARK = `REQ41前台-${STAMP}`
const OUT_DIR = path.join(os.tmpdir(), 'req41-images')
const BACKUP = path.join(os.tmpdir(), `req41-public-factory-${STAMP}.sql`)
const TEST_TYPES = ['home-slide', 'home-featured', 'home-application', 'home-partner', 'home-img', 'factory']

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
  if (options.body && typeof options.body === 'string' && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const res = await fetch(API + pathname, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}

async function login() {
  const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
  return res.data?.token || ''
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function makeImages(browser, count) {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b']
  const page = await browser.newPage({ viewport: { width: 900, height: 675 } })
  const files = []
  for (let i = 0; i < count; i++) {
    await page.setContent(`<body style="margin:0"><div style="width:900px;height:675px;background:${colors[i % colors.length]};display:flex;align-items:center;justify-content:center;color:#fff;font-size:64px;font-family:sans-serif">REQ41 P ${i + 1}</div></body>`)
    const file = path.join(OUT_DIR, `req41p-${STAMP}-${i + 1}.png`)
    await page.screenshot({ path: file })
    files.push(file)
  }
  await page.close()
  return files
}

async function upload(file, token) {
  const form = new FormData()
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'image/png' }), path.basename(file))
  form.append('module', 'home')
  const res = await fetch(API + '/api/admin/uploads/image', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const data = await res.json()
  return data.url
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

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
})
const token = await login()
const originalSettings = (await api('/api/admin/settings', {}, token)).data || {}
const usedKeys = {
  'home.stats.years': `${MARK}-STAT1`,
  'home.stats.area': `${MARK}-STAT2`,
  'home.stats.countries': `${MARK}-STAT3`,
  'home.stats.cert': `${MARK}-STAT4`,
  'home.featured.title': `${MARK}-FEATURED`,
  'home.applications.title': `${MARK}-APPS`,
  'home.about.title': `${MARK}-ABOUT`,
  'home.about.subtitle': `${MARK}-ABOUT-SUB`,
  'home.factory.title': `${MARK}-FACTORY`,
  'home.partners.title': `${MARK}-PARTNERS`,
  'home.subscribe.title': `${MARK}-SUBSCRIBE`,
  'home.social.facebook.enabled': 'true',
  'home.social.tiktok.enabled': 'true',
  'home.social.youtube.enabled': 'false',
  'home.social.x.enabled': 'false',
  'home.social.instagram.enabled': 'false',
  'home.social.linkedin.enabled': 'false',
}
const consoleErrors = []
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })

try {
  const files = await makeImages(browser, 6)
  const urls = []
  for (const file of files) urls.push(await upload(file, token))

  // clean tested types then seed via admin API
  mysql(`DELETE FROM factory_image WHERE type IN (${typeList})`)
  const create = async (payload) => (await api('/api/admin/factory-images', { method: 'POST', body: JSON.stringify(payload) }, token)).data
  for (let i = 0; i < 3; i++) await create({ imageUrl: urls[i], title: `${MARK}-slide-${i + 1}`, caption: '', subtitle: '', linkUrl: '/products', enabled: true, sort: i + 1, page: 'home', type: 'home-slide', showOnFactory: false, showOnHome: true })
  for (let i = 0; i < 3; i++) await create({ imageUrl: urls[i], title: `${MARK}-featured-${i + 1}`, caption: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'home-featured', showOnFactory: false, showOnHome: true })
  for (let i = 0; i < 5; i++) await create({ imageUrl: urls[i % urls.length], title: `${MARK}-app-${i + 1}`, caption: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'home-application', showOnFactory: false, showOnHome: true })
  await create({ imageUrl: urls[0], title: `${MARK}-about`, caption: '', subtitle: '', linkUrl: '', enabled: true, sort: 1, page: 'about', type: 'home-img', showOnFactory: false, showOnHome: true })
  for (let i = 0; i < 5; i++) await create({ imageUrl: urls[i % urls.length], title: `${MARK}-partner-${i + 1}`, caption: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'home-partner', showOnFactory: false, showOnHome: true })
  for (let i = 0; i < 4; i++) await create({ imageUrl: urls[i], caption: `${MARK}-factory-${i + 1}`, title: '', subtitle: '', linkUrl: '', enabled: true, sort: i + 1, page: 'home', type: 'factory', showOnFactory: true, showOnHome: true })

  // settings
  await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(usedKeys) }, token)

  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)

  // P1 slides
  check('P1.1 首屏 3 张 → 3 个圆点', (await page.locator('.hero-dots button').count()) === 3, String(await page.locator('.hero-dots button').count()))
  const slideList = (await api('/api/factory-images?type=home-slide')).data || []
  await api(`/api/admin/factory-images/${slideList[1].id}`, { method: 'DELETE' }, token)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('P1.2 删 1 张 → 2 个圆点', (await page.locator('.hero-dots button').count()) === 2, String(await page.locator('.hero-dots button').count()))

  // P2 stats
  const statValues = await page.locator('.stat-value').allTextContents()
  check('P2 统计 4 项与后台一致', statValues.length === 4 && statValues[0].includes(`${MARK}-STAT1`) && statValues[3].includes(`${MARK}-STAT4`), statValues.join('|'))

  // P3 counts
  check('P3.1 产品推荐 3 张', (await page.locator('.featured-card').count()) === 3, String(await page.locator('.featured-card').count()))
  check('P3.2 行业应用 5 张', (await page.locator('.application-card').count()) === 5, String(await page.locator('.application-card').count()))
  check('P3.3 合作伙伴 5 个', (await page.locator('.partner-card').count()) === 5, String(await page.locator('.partner-card').count()))
  check('P3.4 工厂展示 4 张', (await page.locator('.factory-card').count()) === 4, String(await page.locator('.factory-card').count()))

  // P4 about
  const aboutTitle = await page.locator('.about-title').textContent()
  const aboutSub = await page.locator('.about-copy p').first().textContent()
  check('P4.1 About 标题/副标题一致', (aboutTitle || '').includes(`${MARK}-ABOUT`) && (aboutSub || '').includes(`${MARK}-ABOUT-SUB`), `${aboutTitle} / ${aboutSub}`)
  check('P4.2 About 背景图已应用', await page.locator('.about-inner').evaluate((el) => Boolean(el.style.backgroundImage)))

  // P5 subscribe + social
  const subTitle = await page.locator('.subscribe-copy h2').first().textContent().catch(() => '')
  check('P5.1 订阅标题一致', (subTitle || '').includes(`${MARK}-SUBSCRIBE`), subTitle || '')
  const socialCount = await page.locator('.socials .social-link').count()
  check('P5.2 社交图标仅显示启用 2 个', socialCount === 2, String(socialCount))

  // P6 H1 + no horizontal scroll + console
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    const h1 = await page.locator('h1').count()
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
    check(`P6 ${width} H1=1 且无横向滚动`, h1 === 1 && !scroll, `h1=${h1} scroll=${scroll}`)
  }
  const jsErrors = consoleErrors.filter((t) => !t.includes('Failed to load resource'))
  check('P6.3 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} finally {
  const restore = {}
  for (const key of Object.keys(usedKeys)) restore[key] = originalSettings[key] ?? ''
  await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(restore) }, token)

  mysql(`DELETE FROM factory_image WHERE type IN (${typeList})`)
  execFileSync(path.join(MYSQL_BIN, 'mysql.exe'), ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals'],
    { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, input: fs.readFileSync(BACKUP), stdio: ['pipe', 'inherit', 'inherit'] })
  const afterCounts = {}
  for (const row of mysql(`SELECT type, COUNT(*) FROM factory_image WHERE type IN (${typeList}) GROUP BY type`).trim().split('\n')) {
    if (!row) continue
    const [type, count] = row.split('\t')
    afterCounts[type] = Number(count)
  }
  check('P7.1 图片数据恢复', JSON.stringify(afterCounts) === JSON.stringify(baselineCounts), JSON.stringify(afterCounts))
  const settingsAfter = (await api('/api/admin/settings', {}, token)).data || {}
  const residue = Object.keys(usedKeys).filter((k) => (settingsAfter[k] || '') !== (originalSettings[k] || ''))
  check('P7.2 文案恢复', residue.length === 0, residue.join(','))

  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}
