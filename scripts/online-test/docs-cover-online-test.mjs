import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const SITE = process.env.YQ_ONLINE_BASE || 'https://www.yqwiremesh.com'
const API = SITE + '/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

async function request(pathname, options = {}, token) {
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(API + pathname, { ...options, headers })
  const text = await res.text()
  return { status: res.status, data: text ? JSON.parse(text) : null }
}

const login = await request('/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})
if (login.status !== 200) throw new Error('线上 API 登录失败: ' + login.status)
const token = login.data.token
check('线上 API 登录', login.status === 200)

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push(message.text()) })

try {
  await page.goto(SITE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.goto(SITE + '/admin/docs', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.book-card', { timeout: 20000 })
  await page.waitForTimeout(800)

  const card = page.locator('.book-card').first()
  const coverBox = await card.locator('.book-cover').boundingBox()
  const titleStyle = await card.locator('.book-title').evaluate((el) => {
    const style = getComputedStyle(el)
    return { color: style.color, fontSize: style.fontSize }
  })
  check('线上标题白色', titleStyle.color === 'rgb(255, 255, 255)', titleStyle.color)
  check('线上标题 13px', titleStyle.fontSize === '13px', titleStyle.fontSize)

  const badgeBox = await card.locator('.doc-no').boundingBox()
  if (coverBox && badgeBox) {
    const leftFromCover = badgeBox.x - coverBox.x
    const bottomFromCover = (coverBox.y + coverBox.height) - (badgeBox.y + badgeBox.height)
    check('线上徽标在封面左下（≈54px）', Math.abs(leftFromCover - 54) <= 8, `${Math.round(leftFromCover)}px`)
    check('线上徽标底边平齐（≈41px）', Math.abs(bottomFromCover - 41) <= 8, `${Math.round(bottomFromCover)}px`)
  }

  const bodyOrder = await card.locator('.book-body').evaluate((el) => Array.from(el.querySelectorAll('span')).map((s) => s.className))
  check('线上信息行顺序 日期在前', bodyOrder.length === 2 && bodyOrder[0] === 'book-time' && bodyOrder[1] === 'book-size', bodyOrder.join(','))

  check('线上无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
  await page.screenshot({ path: 'docs/admin-ref/docs-cover-online.png' })
} finally {
  await browser.close()
  console.log(`\n==== 线上资料库封面: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
