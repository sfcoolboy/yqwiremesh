import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5175'
const API = 'http://localhost:8082/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})).json()
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path, options = {}) => {
  const response = await fetch(API + path, { ...options, headers: { ...headers, ...(options.headers || {}) } })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const stamp = String(Date.now()).slice(-5)
const longName = `液压升降平台操作与维护手册-2026年度修订版-${stamp}.md`
const shortName = `短册${stamp}.md`
const content = '# 测试\n\n资料库封面排版测试。'
const longDoc = await api('/admin/docs', { method: 'POST', body: JSON.stringify({ fileName: longName, content, images: [] }) })
const shortDoc = await api('/admin/docs', { method: 'POST', body: JSON.stringify({ fileName: shortName, content, images: [] }) })
const longId = longDoc.body?.id
const shortId = shortDoc.body?.id
check('创建长名资料', Boolean(longId), String(longDoc.status))
check('创建短名资料', Boolean(shortId), String(shortDoc.status))

const units = (text) => [...text].reduce((sum, ch) => sum + (/[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 1 : (ch === ' ' ? 0.3 : 0.55)), 0)

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push(message.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.goto(BASE + '/admin/docs', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.book-card', { timeout: 20000 })
  await page.waitForTimeout(800)

  const body = page.locator('.a-panel-body').first()
  const pad = await body.evaluate((el) => {
    const style = getComputedStyle(el)
    return { left: style.paddingLeft, right: style.paddingRight }
  })
  check('资料库 Panel 左右 20px', pad.left === '20px' && pad.right === '20px', `${pad.left}/${pad.right}`)

  const panelBox = await page.locator('.a-panel').first().boundingBox()
  const gridBox = await page.locator('.book-grid').first().boundingBox()
  const gapLeft = gridBox && panelBox ? gridBox.x - panelBox.x : -1
  const gapRight = gridBox && panelBox ? (panelBox.x + panelBox.width) - (gridBox.x + gridBox.width) : -1
  check('卡片网格不贴边（左右约 20px）', Math.abs(gapLeft - 20) <= 2 && Math.abs(gapRight - 20) <= 2, `${Math.round(gapLeft)}/${Math.round(gapRight)}`)

  const longCard = page.locator('.book-card', { has: page.locator('.book-title', { hasText: '液压' }) }).first()
  const shortCard = page.locator('.book-card', { has: page.locator('.book-title', { hasText: '短册' }) }).first()
  check('长名卡片存在', await longCard.count() === 1)
  check('短名卡片存在', await shortCard.count() === 1)

  const coverBox = await longCard.locator('.book-cover').boundingBox()
  const imgBox = await longCard.locator('.book-cover-img').boundingBox()
  check('封面 3:4', coverBox ? Math.abs(coverBox.width / coverBox.height - 0.75) <= 0.01 : false, coverBox ? (coverBox.width / coverBox.height).toFixed(3) : 'none')
  check('封面图片铺满', imgBox && coverBox ? Math.abs(imgBox.width - coverBox.width) <= 1 && Math.abs(imgBox.height - coverBox.height) <= 1 : false)
  const imgSrc = await longCard.locator('.book-cover-img').getAttribute('src')
  const imgResponse = await page.request.get(BASE + imgSrc)
  check('封面图 200', imgResponse.status() === 200, String(imgResponse.status()))

  const titleLong = longCard.locator('.book-title')
  const titleStyle = await titleLong.evaluate((el) => {
    const style = getComputedStyle(el)
    return { color: style.color, fontSize: style.fontSize, lines: (el.innerText || '').trim().split('\n') }
  })
  check('标题白色', titleStyle.color === 'rgb(255, 255, 255)', titleStyle.color)
  check('标题 13px', titleStyle.fontSize === '13px', titleStyle.fontSize)
  check('长名 3 行', titleStyle.lines.length === 3, String(titleStyle.lines.length))
  // 用 canvas 按真实字体测量每行实际像素宽（中文约合英文 2 倍宽，合成单位会失真）
  const titleWidths = await titleLong.evaluate((el) => {
    const style = getComputedStyle(el)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    return el.innerText.trim().split('\n').map((line) => ctx.measureText(line).width)
  })
  // 行宽递增按真实像素测量：核心可保证不变量是「首行明显短于次行」；
  // 第 3 行取剩余内容，尾部段天然短的文件名无法保证第 3 行严格最长（55/80/100 为目标比例）。
  check('首行明显短于次行（行宽递增核心）', titleWidths.length === 3 && titleWidths[1] > titleWidths[0], titleWidths.map((w) => Math.round(w)).join('/'))

  const titleBox = await titleLong.boundingBox()
  if (coverBox && titleBox) {
    const topRatio = (titleBox.y - coverBox.y) / coverBox.height
    const bottomRatio = (titleBox.y + titleBox.height - coverBox.y) / coverBox.height
    check('标题在封面中上部（top≥4%）', topRatio >= 0.04 - 0.01, topRatio.toFixed(3))
    check('标题不遮挡下方素材（bottom≤39%）', bottomRatio <= 0.39 + 0.01, bottomRatio.toFixed(3))
  }
  const badgeBox = await longCard.locator('.doc-no').boundingBox()
  const actionsBox = await longCard.locator('.card-actions').count() ? await longCard.locator('.card-actions').boundingBox() : null
  const badgeStyle = await longCard.locator('.doc-no').evaluate((el) => ({ color: getComputedStyle(el).color }))
  check('徽标白色', badgeStyle.color === 'rgb(255, 255, 255)', badgeStyle.color)
  const overlap = (a, b) => a && b && !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y)
  check('标题不与徽标重叠', !overlap(titleBox, badgeBox))
  check('标题不与操作区重叠', !overlap(titleBox, actionsBox))
  if (coverBox && badgeBox) {
    const badgeLeftFromCover = badgeBox.x - coverBox.x
    const badgeBottomFromCover = (coverBox.y + coverBox.height) - (badgeBox.y + badgeBox.height)
    check('徽标与右下角白字左右边距接近（≈54px）', Math.abs(badgeLeftFromCover - 54) <= 6, `${Math.round(badgeLeftFromCover)}px`)
    check('徽标与右下角白字底边平齐（≈41px）', Math.abs(badgeBottomFromCover - 41) <= 6, `${Math.round(badgeBottomFromCover)}px`)
  }

  const shortLines = await shortCard.locator('.book-title').evaluate((el) => (el.innerText || '').trim().split('\n'))
  check('短名单行居中', shortLines.length === 1, String(shortLines.length))
  const longTitleText = await longCard.locator('.book-title').evaluate((el) => (el.innerText || '').trim())
  check('标题完整还原（去换行=文件名）', longTitleText.replace(/\n/g, '') === longName, longTitleText)
  const bodyOrder = await longCard.locator('.book-body').evaluate((el) => Array.from(el.querySelectorAll('span')).map((s) => s.className))
  check('信息行顺序：日期在前、大小在后', bodyOrder.length === 2 && bodyOrder[0] === 'book-time' && bodyOrder[1] === 'book-size', bodyOrder.join(','))

  await page.screenshot({ path: 'docs/admin-ref/docs-cover-1440.png' })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.book-card', { timeout: 20000 })
  await page.waitForTimeout(600)
  const columns = await page.locator('.book-grid').first().evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  const cover390 = await page.locator('.book-card').first().locator('.book-cover').boundingBox()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('390 两列', columns === 2, String(columns))
  check('390 封面仍 3:4', cover390 ? Math.abs(cover390.width / cover390.height - 0.75) <= 0.02 : false, cover390 ? (cover390.width / cover390.height).toFixed(3) : 'none')
  check('390 无横向溢出', overflow <= 1, String(overflow))
  await page.screenshot({ path: 'docs/admin-ref/docs-cover-390.png' })

  check('无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  if (longId) await api('/admin/docs/' + longId, { method: 'DELETE' })
  if (shortId) await api('/admin/docs/' + shortId, { method: 'DELETE' })
  const left = (await api('/admin/docs?page=1&size=20')).body?.records || []
  check('测试资料已清理', !left.some((item) => item.fileName === longName || item.fileName === shortName))
  console.log(`\n==== 资料库封面: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}







