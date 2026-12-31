import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = process.env.API_BASE || (BASE + '/api')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'
const COUNTRY_KEYS = ['global.inquiry.country.ph', 'global.inquiry.country.options']

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

async function apiJson(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  for (let i = 0; i < 6; i++) {
    try {
      const res = await fetch(API + path, { ...options, headers })
      const text = await res.text()
      let data = null
      try { data = JSON.parse(text) } catch { data = text }
      const html = typeof text === 'string' && text.trimStart().startsWith('<')
      if ((res.status >= 500 || html) && i < 5) { await new Promise((r) => setTimeout(r, 5000)); continue }
      return { status: res.status, data, text }
    } catch (e) {
      if (i === 5) throw e
      await new Promise((r) => setTimeout(r, 4000))
    }
  }
}

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD }) })
if (login.status !== 200 || !login.data?.token) { console.error('login failed', login.status); process.exit(1) }
const token = login.data.token
const beforeSettings = (await apiJson('/admin/settings', {}, token)).data || {}
const beforePublic = (await apiJson('/settings/public', {}, token)).data || {}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const waitCountry = async () => {
  await page.waitForSelector('.country-editor', { timeout: 30000 })
  await page.waitForFunction(() => Array.from(document.styleSheets).length >= 1 && (!document.fonts || document.fonts.status === 'loaded'), { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(700)
}
const layoutMetrics = async () => page.locator('.country-tags').evaluate((box) => {
  const tags = Array.from(box.querySelectorAll('.country-tag'))
  const rects = tags.map((t) => t.getBoundingClientRect())
  const tops = Array.from(new Set(rects.map((r) => Math.round(r.top))))
  const firstTop = Math.min(...tops)
  const firstRowCount = rects.filter((r) => Math.round(r.top) === firstTop).length
  const boxRect = box.getBoundingClientRect()
  const texts = tags.map((t) => {
    const span = t.querySelector('.tag-text')
    return { text: span?.textContent || '', ok: span ? span.scrollWidth <= span.clientWidth + 1 && getComputedStyle(span).whiteSpace === 'nowrap' : false }
  })
  return {
    count: tags.length,
    rows: tops.length,
    firstRowCount,
    height: Math.round(boxRect.height),
    scrollHeight: box.scrollHeight,
    clientHeight: box.clientHeight,
    maxHeight: getComputedStyle(box).maxHeight,
    chipHeights: Array.from(new Set(rects.map((r) => Math.round(r.height)))),
    allInside: rects.every((r) => r.top >= boxRect.top - 1 && r.bottom <= boxRect.bottom + 1 && r.left >= boxRect.left - 1 && r.right <= boxRect.right + 1),
    textsOk: texts.every((t) => t.ok),
    badTexts: texts.filter((t) => !t.ok).slice(0, 3).map((t) => t.text),
    removeCount: box.querySelectorAll('.tag-remove').length,
  }
})

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.goto(BASE + '/admin/page-config/contact', { waitUntil: 'domcontentloaded' })
  await waitCountry()
  await page.locator('.country-editor').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)

  const m1440 = await layoutMetrics()
  check('O1 国家/地区标签全部展开（43 项及以上）', m1440.count >= 43, String(m1440.count))
  check('O1 1440 一行多个标签并自动换行', m1440.rows >= 2 && m1440.rows <= 12 && m1440.firstRowCount >= 3, JSON.stringify({ rows: m1440.rows, firstRowCount: m1440.firstRowCount, h: m1440.height }))
  check('O1 标签高度保持 30px', JSON.stringify(m1440.chipHeights) === JSON.stringify([30]), JSON.stringify(m1440.chipHeights))
  check('O1 全量展开无内部纵向滚动（不限高）', m1440.maxHeight === 'none' && m1440.scrollHeight <= m1440.clientHeight + 2 && m1440.allInside, JSON.stringify({ h: m1440.height, sh: m1440.scrollHeight, ch: m1440.clientHeight, maxHeight: m1440.maxHeight, inside: m1440.allInside }))
  check('O1 所有标签文字单行完整显示不截断', m1440.textsOk, JSON.stringify(m1440.badTexts))
  const removePos = await page.locator('.country-tag').first().evaluate((chip) => {
    const btn = chip.querySelector('.tag-remove')
    if (!btn) return null
    const c = chip.getBoundingClientRect()
    const b = btn.getBoundingClientRect()
    return { topOut: Math.round(c.top - b.top), rightOut: Math.round(b.right - c.right), w: Math.round(b.width), h: Math.round(b.height) }
  })
  check('O1 × 在标签外右上角且每个标签都有', Boolean(removePos) && removePos.topOut >= 4 && removePos.rightOut >= 4 && m1440.removeCount === m1440.count, JSON.stringify(removePos))
  await page.screenshot({ path: `${OUT}/req51-online-country-tags-1440.png`, fullPage: false })

  // 编辑态：双击文字 → 输入框 + 绿色圆白勾保存图标 → Esc 取消（不写入）
  await page.locator('.country-tag .tag-text').first().dblclick()
  await page.waitForSelector('.tag-edit-input', { timeout: 8000 })
  const saveInfo = await page.locator('.tag-save').evaluate((btn) => {
    const cs = getComputedStyle(btn)
    const path = btn.querySelector('svg path')
    return { bg: cs.backgroundColor, radius: cs.borderRadius, stroke: path ? getComputedStyle(path).stroke : '', w: Math.round(btn.getBoundingClientRect().width), h: Math.round(btn.getBoundingClientRect().height) }
  })
  check('O1 双击进入编辑态并显示绿色圆 + 白色对勾保存图标', saveInfo.bg === 'rgb(34, 197, 94)' && saveInfo.radius === '50%' && saveInfo.stroke === 'rgb(255, 255, 255)' && saveInfo.w >= 24 && saveInfo.h >= 24, JSON.stringify(saveInfo))
  await page.screenshot({ path: `${OUT}/req51-online-country-tags-edit-1440.png`, fullPage: false })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  check('O1 Esc 取消编辑无残留输入框', (await page.locator('.tag-edit-input').count()) === 0 && (await page.locator('.country-tag').count()) === m1440.count)

  // 390 布局
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(600)
  await page.locator('.country-editor').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const m390 = await layoutMetrics()
  const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('O1 390 标签多行换行且文字完整单行', m390.rows >= 2 && m390.textsOk, JSON.stringify({ rows: m390.rows, bad: m390.badTexts }))
  check('O1 390 页面无横向滚动', overflow390 <= 1, String(overflow390))
  await page.screenshot({ path: `${OUT}/req51-online-country-tags-390.png`, fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })

  // 只读核对：未发生任何数据改动
  const afterSettings = (await apiJson('/admin/settings', {}, token)).data || {}
  const afterPublic = (await apiJson('/settings/public', {}, token)).data || {}
  const drift = COUNTRY_KEYS.filter((k) => (beforeSettings[k] ?? '') !== (afterSettings[k] ?? ''))
  const pubDrift = COUNTRY_KEYS.filter((k) => (beforePublic[k] ?? '') !== (afterPublic[k] ?? ''))
  check('O1 只读检查数据 drift=0', drift.length === 0 && pubDrift.length === 0, [...drift, ...pubDrift].join(','))
  check('O1 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  await browser.close()
  console.log(`\n==== 国家/地区标签线上冒烟: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
