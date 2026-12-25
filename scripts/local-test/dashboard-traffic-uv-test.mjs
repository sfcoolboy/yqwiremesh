import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'http://localhost:5174'
const API = 'http://localhost:8082/api'
const MYSQL = 'D:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe'
const PREFIX = 'uvtest_' + String(Date.now()).slice(-6) + '_'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

function sql(statement) {
  return execFileSync(MYSQL, ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', '-pRoot@123456', '-D', 'yqmetals', '-N', '-B', '-e', statement], { encoding: 'utf8' })
}
function insertVisit(path, visitedAt, device, visitor, referrer = '') {
  const safe = (value) => String(value).replaceAll("'", "''")
  sql(`INSERT INTO visit_log (path, visited_at, device_type, visitor_id, referrer) VALUES ('${safe(path)}', '${visitedAt}', '${device}', '${safe(visitor)}', '${safe(referrer)}')`)
}
function cleanup() {
  sql(`DELETE FROM visit_log WHERE visitor_id LIKE '${PREFIX}%'`)
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
async function api(path) {
  const response = await fetch(API + path, { headers: auth })
  const text = await response.text()
  const body = text ? JSON.parse(text) : null
  return { status: response.status, body }
}
const dailyPath = '/stats/visits?period=daily&year=2026&month=12'
const monthlyPath = '/stats/visits?period=monthly&year=2026'

const beforeDaily = (await api(dailyPath)).body
const beforeMonthly = (await api(monthlyPath)).body

cleanup()
try {
  const a = PREFIX + 'a'
  const b = PREFIX + 'b'
  const c = PREFIX + 'c'
  const t = PREFIX + 'today'
  insertVisit('/__uvtest/7', '2026-12-07 10:00:00', 'mobile', a)
  insertVisit('/__uvtest/7b', '2026-12-07 10:05:00', 'mobile', a)
  insertVisit('/__uvtest/7d', '2026-12-07 10:10:00', 'desktop', a)
  insertVisit('/__uvtest/7c', '2026-12-07 10:15:00', 'mobile', b)
  insertVisit('/__uvtest/8', '2026-12-08 11:00:00', 'mobile', a)
  insertVisit('/__uvtest/8o', '2026-12-08 11:05:00', 'other', b)
  insertVisit('/__uvtest/today-m', '2026-12-25 09:00:00', 'mobile', t)
  insertVisit('/__uvtest/today-d', '2026-12-25 09:05:00', 'desktop', t)
  insertVisit('/__uvtest/jul', '2026-07-15 12:00:00', 'mobile', c)
  insertVisit('/__uvtest/aug', '2026-08-15 12:00:00', 'mobile', c)

  const afterDaily = (await api(dailyPath)).body
  const afterMonthly = (await api(monthlyPath)).body
  const dailyToday = afterDaily.series.find((item) => item.label === '2026-12-25')
  const daily7 = afterDaily.series.find((item) => item.label === '2026-12-07')
  const monthlyJul = afterMonthly.series.find((item) => item.label === '2026-07')
  const monthlyAug = afterMonthly.series.find((item) => item.label === '2026-08')
  const dailyDelta = (afterDaily.totalUv ?? 0) - (beforeDaily.totalUv ?? 0)
  const monthlyDelta = (afterMonthly.totalUv ?? 0) - (beforeMonthly.totalUv ?? 0)
  check('按天 totalUv 等于逐日 UV 相加', afterDaily.totalUv === afterDaily.series.reduce((sum, item) => sum + Number(item.uv || 0), 0), `${afterDaily.totalUv}`)
  check('按月 totalUv 等于逐月 UV 相加', afterMonthly.totalUv === afterMonthly.series.reduce((sum, item) => sum + Number(item.uv || 0), 0), `${afterMonthly.totalUv}`)
  check('跨天同访客按天累计', dailyDelta >= 7, `delta=${dailyDelta}`)
  check('跨月同访客按月累计', monthlyDelta >= 8 && monthlyJul.mobile >= 1 && monthlyAug.mobile >= 1, `delta=${monthlyDelta}, jul=${monthlyJul.mobile}, aug=${monthlyAug.mobile}`)
  check('序列包含分设备 PV', dailyToday.mobilePv !== undefined && dailyToday.desktopPv !== undefined && dailyToday.otherPv !== undefined, JSON.stringify(dailyToday))
  check('按天今日 mobile UV', dailyToday.mobile >= 1, JSON.stringify(dailyToday))

  const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const jsErrors = []
  page.on('pageerror', (e) => jsErrors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })
  try {
    await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await page.fill('input[autocomplete="username"]', 'admin')
    await page.fill('input[autocomplete="current-password"]', 'admin123')
    await page.click('.a-login-form .a-btn-primary')
    await page.waitForURL('**/admin/dashboard')
    await page.waitForTimeout(1200)

    const traffic = page.locator('.chart-section').first()
    const trendCards = traffic.locator('.trend-card')
    const uvCard = trendCards.nth(0)
    const pvCard = trendCards.nth(1)
    const bucketCard = trendCards.nth(2)
    const dailyMobileExpected = afterDaily.byDevice.mobile.uv
    const dailyAllExpected = afterDaily.totalUv
    check('按天主 UV 默认全部', Number(await uvCard.locator('.trend-value').innerText()) === dailyAllExpected, `${await uvCard.locator('.trend-value').innerText()} vs ${dailyAllExpected}`)
    check('今日卡默认今天', (await bucketCard.locator('.trend-label').innerText()).includes('今日独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes('2026/12/25'), await bucketCard.locator('.trend-label').innerText())
    check('按天 PV 默认全部', Number(await pvCard.locator('.trend-value').innerText()) === afterDaily.totalPv)

    await traffic.locator('.device-tabs button', { hasText: '移动端' }).click()
    await page.waitForTimeout(200)
    check('移动端主 UV 联动', Number(await uvCard.locator('.trend-value').innerText()) === dailyMobileExpected, `${await uvCard.locator('.trend-value').innerText()} vs ${dailyMobileExpected}`)
    check('移动端今日 UV 联动', Number(await bucketCard.locator('.trend-value').innerText()) === (dailyToday.mobile ?? 0), `${await bucketCard.locator('.trend-value').innerText()} vs ${dailyToday.mobile}`)

    const point7 = traffic.locator('.line-point').nth(6)
    await point7.hover()
    await page.waitForTimeout(200)
    check('折线悬停 tooltip 出现', (await traffic.locator('.visit-tooltip').count()) === 1)
    const tooltip7 = await traffic.locator('.visit-tooltip').innerText()
    check('折线 tooltip 含 UV/PV', tooltip7.includes('UV') && tooltip7.includes('PV'), tooltip7)
    check('折线 tooltip 数值按移动端', tooltip7.includes('UV ' + daily7.mobile) && tooltip7.includes('PV ' + daily7.mobilePv), tooltip7)
    await point7.click()
    await page.waitForTimeout(200)
    check('点击折线点切换第三卡', (await bucketCard.locator('.trend-label').innerText()).includes('所选日独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes('2026/12/07'), await bucketCard.locator('.trend-label').innerText())
    check('第三卡不改变主 UV', Number(await uvCard.locator('.trend-value').innerText()) === dailyMobileExpected)
    await point7.click()
    await page.waitForTimeout(200)
    check('再次点击恢复今日', (await bucketCard.locator('.trend-label').innerText()).includes('今日独立访客'))

    await traffic.locator('.chart-toggle button', { hasText: '柱状' }).click()
    const bar7 = traffic.locator('.day-bar-wrap').nth(6)
    await bar7.hover()
    await page.waitForTimeout(200)
    check('柱状悬停 tooltip 出现', (await traffic.locator('.visit-tooltip').count()) === 1)
    check('柱状 tooltip 含 UV/PV', (await traffic.locator('.visit-tooltip').innerText()).includes('UV') && (await traffic.locator('.visit-tooltip').innerText()).includes('PV'))
    await bar7.click()
    await page.waitForTimeout(200)
    check('点击柱状切换第三卡', (await bucketCard.locator('.trend-label').innerText()).includes('所选日独立访客'))
    await bar7.click()
    await page.waitForTimeout(200)

    await traffic.locator('.chart-toggle button', { hasText: '折线' }).click()
    await traffic.locator('.chart-toggle button', { hasText: '按月' }).first().click()
    await page.waitForTimeout(800)
    await traffic.locator('.device-tabs button', { hasText: '全部' }).click()
    await page.waitForTimeout(200)
    check('按月默认本月卡', (await bucketCard.locator('.trend-label').innerText()).includes('本月独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes('2026/12'), await bucketCard.locator('.trend-label').innerText())
    check('按月主 UV 全部', Number(await uvCard.locator('.trend-value').innerText()) === afterMonthly.totalUv)
    const pointJul = traffic.locator('.line-point').nth(6)
    await pointJul.hover()
    await page.waitForTimeout(200)
    check('按月悬停 tooltip', (await traffic.locator('.visit-tooltip').innerText()).includes('2026/07') && (await traffic.locator('.visit-tooltip').innerText()).includes('UV') && (await traffic.locator('.visit-tooltip').innerText()).includes('PV'), await traffic.locator('.visit-tooltip').innerText())
    await pointJul.click()
    await page.waitForTimeout(200)
    check('按月点击切换所选月', (await bucketCard.locator('.trend-label').innerText()).includes('所选月独立访客') && (await bucketCard.locator('.trend-label').innerText()).includes('2026/07'), await bucketCard.locator('.trend-label').innerText())
    check('按月选中后主 UV 不变', Number(await uvCard.locator('.trend-value').innerText()) === afterMonthly.totalUv)
    await pointJul.click()
    await page.waitForTimeout(200)
    check('按月再次点击恢复本月', (await bucketCard.locator('.trend-label').innerText()).includes('本月独立访客'))

    const topMetrics = page.locator('.a-metrics .a-metric')
    check('顶部 UV 总数按月累加', Number(await topMetrics.nth(2).locator('.a-metric-value').innerText()) === afterMonthly.totalUv, `${await topMetrics.nth(2).locator('.a-metric-value').innerText()} vs ${afterMonthly.totalUv}`)
    check('顶部 PV 总数按月累加', Number(await topMetrics.nth(3).locator('.a-metric-value').innerText()) === afterMonthly.totalPv, `${await topMetrics.nth(3).locator('.a-metric-value').innerText()} vs ${afterMonthly.totalPv}`)
    await page.mouse.move(0, 0)
    await page.waitForTimeout(200)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    await traffic.scrollIntoViewIfNeeded()
    check('390 流量区无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/dashboard-traffic-uv-390.png', fullPage: false })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await traffic.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/dashboard-traffic-uv-1440.png', fullPage: false })
    check('流量统计无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '))
  } finally {
    await browser.close()
  }
} catch (error) {
  fail++
  failures.push('EXCEPTION')
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  cleanup()
}

const leftover = sql(`SELECT COUNT(*) FROM visit_log WHERE visitor_id LIKE '${PREFIX}%'`).trim()
check('测试访问数据已清理', leftover === '0', leftover)
console.log(`\nDashboard Traffic UV: ${pass}/${pass + fail} passed`)
if (fail) {
  console.log('Failures: ' + failures.join(', '))
  process.exit(1)
}
