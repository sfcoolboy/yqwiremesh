import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
const API = BASE + '/api'
const now = new Date()
const year = now.getFullYear()
const month = now.getMonth() + 1
const pad = (n) => String(n).padStart(2, '0')
const today = `${year}-${pad(month)}-${pad(now.getDate())}`
const monthLabel = `${year}-${pad(month)}`
const day7Label = `${year}-${pad(month)}-07`
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const auth = { Authorization: 'Bearer ' + login.token }
async function api(path) {
  const response = await fetch(API + path, { headers: auth })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}
const daily = (await api(`/stats/visits?period=daily&year=${year}&month=${month}`)).body
const monthly = (await api(`/stats/visits?period=monthly&year=${year}`)).body
const dailyToday = daily.series.find((item) => item.label === today)
const daily7 = daily.series.find((item) => item.label === day7Label)
const monthlyJul = monthly.series.find((item) => item.label === `${year}-07`)

check('线上 API 按天 UV 为逐日累加', daily.totalUv === daily.series.reduce((sum, item) => sum + Number(item.uv || 0), 0), String(daily.totalUv))
check('线上 API 按月 UV 为逐月累加', monthly.totalUv === monthly.series.reduce((sum, item) => sum + Number(item.uv || 0), 0), String(monthly.totalUv))
check('线上 API 序列含分设备 PV', dailyToday && dailyToday.mobilePv !== undefined && dailyToday.desktopPv !== undefined && dailyToday.otherPv !== undefined)

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(3500)

  const traffic = page.locator('.chart-section').first()
  const trendCards = traffic.locator('.trend-card')
  const uvCard = trendCards.nth(0)
  const pvCard = trendCards.nth(1)
  const bucketCard = trendCards.nth(2)
  check('线上按天主 UV 全部', Number(await uvCard.locator('.trend-value').innerText()) === daily.totalUv, `${await uvCard.locator('.trend-value').innerText()} vs ${daily.totalUv}`)
  check('线上按天 PV 全部', Number(await pvCard.locator('.trend-value').innerText()) === daily.totalPv)
  check('线上今日卡默认今天', (await bucketCard.locator('.trend-label').innerText()).includes('今日独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes(today.replace(/-/g, '/')), await bucketCard.locator('.trend-label').innerText())

  await traffic.locator('.device-tabs button', { hasText: '移动端' }).click()
  await page.waitForTimeout(200)
  check('线上移动端主 UV 联动', Number(await uvCard.locator('.trend-value').innerText()) === daily.byDevice.mobile.uv, `${await uvCard.locator('.trend-value').innerText()} vs ${daily.byDevice.mobile.uv}`)
  check('线上移动端今日 UV 联动', Number(await bucketCard.locator('.trend-value').innerText()) === (dailyToday.mobile ?? 0), `${await bucketCard.locator('.trend-value').innerText()} vs ${dailyToday.mobile}`)

  const point7 = traffic.locator('.line-point').nth(6)
  await point7.hover()
  await page.waitForTimeout(200)
  const tip7 = await traffic.locator('.visit-tooltip').innerText()
  check('线上折线 tooltip 有 UV/PV', tip7.includes('UV') && tip7.includes('PV'), tip7)
  check('线上折线 tooltip 设备过滤', tip7.includes('UV ' + daily7.mobile) && tip7.includes('PV ' + daily7.mobilePv), tip7)
  await point7.click()
  await page.waitForTimeout(200)
  check('线上点击切换所选日', (await bucketCard.locator('.trend-label').innerText()).includes('所选日独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes(day7Label.replace(/-/g, '/')), await bucketCard.locator('.trend-label').innerText())
  check('线上点击不改变主 UV', Number(await uvCard.locator('.trend-value').innerText()) === daily.byDevice.mobile.uv)
  await point7.click()
  await page.waitForTimeout(200)
  check('线上再次点击恢复今日', (await bucketCard.locator('.trend-label').innerText()).includes('今日独立访客'))

  await traffic.locator('.chart-toggle button', { hasText: '柱状' }).click()
  await traffic.locator('.day-bar-wrap').nth(6).hover()
  await page.waitForTimeout(200)
  check('线上柱状 tooltip 有 UV/PV', (await traffic.locator('.visit-tooltip').innerText()).includes('UV') && (await traffic.locator('.visit-tooltip').innerText()).includes('PV'))

  await traffic.locator('.chart-toggle button', { hasText: '折线' }).click()
  await traffic.locator('.chart-toggle button', { hasText: '按月' }).first().click()
  await page.waitForTimeout(800)
  await traffic.locator('.device-tabs button', { hasText: '全部' }).click()
  await page.waitForTimeout(200)
  check('线上按月默认本月卡', (await bucketCard.locator('.trend-label').innerText()).includes('本月独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes(monthLabel.replace('-', '/')), await bucketCard.locator('.trend-label').innerText())
  check('线上按月主 UV 全部', Number(await uvCard.locator('.trend-value').innerText()) === monthly.totalUv)
  const pointJul = traffic.locator('.line-point').nth(6)
  await pointJul.hover()
  await page.waitForTimeout(200)
  const tipJul = await traffic.locator('.visit-tooltip').innerText()
  check('线上按月 tooltip 月份/UV/PV', tipJul.includes(`${year}/07`) && tipJul.includes('UV') && tipJul.includes('PV'), tipJul)
  await pointJul.click()
  await page.waitForTimeout(200)
  check('线上按月切换所选月', (await bucketCard.locator('.trend-label').innerText()).includes('所选月独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes(`${year}/07`), await bucketCard.locator('.trend-label').innerText())
  await pointJul.click()
  await page.waitForTimeout(200)

  const topMetrics = page.locator('.a-metrics .a-metric')
  check('线上顶部 UV 总数按月累加', Number(await topMetrics.nth(2).locator('.a-metric-value').innerText()) === monthly.totalUv, `${await topMetrics.nth(2).locator('.a-metric-value').innerText()} vs ${monthly.totalUv}`)
  check('线上顶部 PV 总数按月累加', Number(await topMetrics.nth(3).locator('.a-metric-value').innerText()) === monthly.totalPv, `${await topMetrics.nth(3).locator('.a-metric-value').innerText()} vs ${monthly.totalPv}`)

  await page.mouse.move(0, 0)
  await page.waitForTimeout(200)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  await traffic.scrollIntoViewIfNeeded()
  check('线上 390 流量区无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/dashboard-traffic-uv-online-390.png', fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await traffic.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/dashboard-traffic-uv-online-1440.png', fullPage: false })
  check('线上流量统计无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  await browser.close()
}

console.log(`\nDashboard Traffic UV Online: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
