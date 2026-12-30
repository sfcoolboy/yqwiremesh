import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const API = process.env.API_BASE || (BASE + '/api')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()
const SHOT_DIR = 'L:/AI Project/international trade website/docs/ours-ref'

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
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, text }
}

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD }) })
if (login.status !== 200 || !login.data?.token) {
  console.error('admin login failed', login.status, login.text)
  process.exit(1)
}
const adminToken = login.data.token

const originalAbout = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}
const originalCtaDesc = originalAbout['about.page.brand.desc'] || ''
const TS = Date.now()
const MARKER = 'OnlineAboutMarker' + TS

let originalTextForRestore = ''
const restoreSnapshot = async () => {
  const value = originalCtaDesc || originalTextForRestore
  let res = { status: 0, text: '' }
  for (let i = 0; i < 30; i++) {
    try {
      res = await apiJson('/admin/page-content/about', { method: 'PUT', body: JSON.stringify({ 'about.page.brand.desc': value }) }, adminToken)
    } catch (e) {
      res = { status: 0, text: e.message }
    }
    if (res.status === 200) return res
    console.log(`restoreSnapshot retry ${i + 1} status=${res.status}`)
    await new Promise((r) => setTimeout(r, 5000))
  }
  return res
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const waitConfig = async () => {
  await page.waitForSelector('.about-company', { timeout: 30000 })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForFunction(() => {
    const save = document.querySelector('button.btn-save')
    return save && !save.hasAttribute('disabled')
  }, { timeout: 30000 }).catch(() => {})
}
const section = (title) => page.locator('.field-group', { hasText: title }).first()
const fieldTextarea = (title, label) => section(title).locator('label.a-field', { hasText: label }).locator('textarea').first()
const clickSave = async () => {
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await page.waitForTimeout(800)
}
const waitHtml = async (text, label, timeoutMs = 1200000) => {
  const start = Date.now()
  let last = ''
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(BASE + '/about?probe=' + Date.now())
      last = await res.text()
      if (last.includes(text)) return true
    } catch (e) {
      console.log(`waitHtml(${label}) fetch retry: ${e.message}`)
    }
    await new Promise((r) => setTimeout(r, 10000))
  }
  console.log(`waitHtml(${label}) timeout, len=${last.length}`)
  return false
}

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(1500)

  const navText = await page.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('O1 菜单含 About页配置', navText.includes('About页配置'))
  check('O1 菜单无页面管理', !navText.includes('页面管理'))

  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await waitConfig()
  check('O1 标题为 About页配置', (await page.locator('.a-page-head h1, h1').first().innerText()).includes('About页配置'))
  check('O1 无页签栏', (await page.locator('.copy-tab').count()) === 0)
  const groupTitles = await page.locator('.field-group h3').allTextContents()
  check('O1 7 个可见配置分组', groupTitles.length === 7, groupTitles.join(' | '))
  check('O1 无底部 CTA 分组', !groupTitles.some((t) => t.includes('底部 CTA')))
  check('O1 7 个前台显示开关', (await page.locator('.group-visible-switch').count()) === 7)
  for (const expected of ['首屏 Banner 与 SEO', '数据概览（Counter）', 'Vision & Mission', '公司介绍（Brand）', 'Manufacturing Strength', 'Capabilities', 'Certifications & Standards']) {
    check('O1 分组存在：' + expected, groupTitles.some((t) => t.includes(expected)))
  }
  const company = page.locator('.about-company')
  check('O1 公司数据只读 4 项', (await company.locator('span').filter({ hasNotText: '公司数据（只读）' }).count()) >= 4)
  check('O1 公司数据无输入框', (await company.locator('input, textarea').count()) === 0)
  check('O1 吸底操作条存在', (await page.locator('.a-sticky-actions').count()) === 1)
  check('O1 保存按钮文案', (await page.locator('button.btn-save').innerText()).includes('保存 About 页配置'))
  check('O1 Counter 默认 4 条', (await section('数据概览（Counter）').locator('.cfg-item').count()) === 4)
  check('O1 Vision 默认 2 卡', (await section('Vision & Mission').locator('.cfg-item:not(.cfg-vision-image-item)').count()) === 2)
  check('O1 Vision 默认 4 张圆角图', (await section('Vision & Mission').locator('.cfg-vision-image-item').count()) === 4)
  check('O1 Strength 默认 4 卡', (await section('Manufacturing Strength').locator('.cfg-item').count()) === 4)
  check('O1 Capabilities 默认 10 条', (await section('Capabilities').locator('.cfg-string-row').count()) === 10)
  check('O1 Certifications 默认 4 成就 1 Logo', (await section('Certifications & Standards').locator('.cfg-string-row').count()) === 4 && (await section('Certifications & Standards').locator('.cfg-logo-item').count()) === 1)
  await page.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('.image-preview img, .cfg-card-preview img, .cfg-logo-preview img'))
    return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
  }, { timeout: 20000 }).catch(() => {})
  const previews = await page.evaluate(() => Array.from(document.querySelectorAll('.image-preview img, .cfg-card-preview img, .cfg-logo-preview img')).map((img) => ({ src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0 })))
  check('O1 图片预览全部加载', previews.length > 0 && previews.every((p) => p.ok), String(previews.length) + ' ' + previews.filter((p) => !p.ok).map((p) => p.src).join(','))

  const originalText = await fieldTextarea('公司介绍（Brand）', '正文').inputValue()
  originalTextForRestore = originalText
  check('O1 读取线上 Brand 正文', originalText.length > 0)
  await fieldTextarea('公司介绍（Brand）', '正文').fill(MARKER)
  await clickSave()
  const afterAbout = (await apiJson('/admin/page-content/about', {}, adminToken)).data || {}
  check('O1 后台接口写入 marker', afterAbout['about.page.brand.desc'] === MARKER)
  const afterPublic = (await apiJson('/settings/public')).data || {}
  check('O1 公开接口返回 marker', afterPublic['about.page.brand.desc'] === MARKER)
  const htmlOk = await waitHtml(MARKER, 'marker')
  check('O1 线上前台出现 marker（等待重建）', htmlOk)

  const restoreRes = await restoreSnapshot()
  let restoredCta = ''
  for (let i = 0; i < 30; i++) {
    try {
      restoredCta = ((await apiJson('/settings/public?probe=' + Date.now())).data || {})['about.page.brand.desc']
    } catch (e) {
      restoredCta = 'ERR ' + e.message
    }
    if (restoreRes.status === 200 && restoredCta === originalText) break
    await new Promise((r) => setTimeout(r, 5000))
  }
  check('O1 恢复后公开接口为原值', restoreRes.status === 200 && restoredCta === originalText, `status=${restoreRes.status} value=${restoredCta}`)
  const restoredHtml = await waitHtml(originalText, 'restore')
  check('O1 恢复后前台恢复原值', restoredHtml)
  check('O1 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (error) {
  check('O1 执行异常', false, error.message)
} finally {
  const driftExpected = originalCtaDesc || originalTextForRestore
  let finalVal = ''
  try {
    for (let i = 0; i < 30; i++) {
      try {
        finalVal = ((await apiJson('/admin/page-content/about', {}, adminToken)).data || {})['about.page.brand.desc'] || ''
      } catch (e) {
        finalVal = 'ERR ' + e.message
      }
      if (finalVal === driftExpected) break
      await restoreSnapshot()
      console.log('finally: restored About snapshot attempt ' + (i + 1))
      await new Promise((r) => setTimeout(r, 3000))
    }
  } catch (e) {
    console.log('finally restore error: ' + e.message)
  }
  check('O1 finally 配置 drift=0', finalVal === driftExpected, JSON.stringify({ finalVal, driftExpected, originalCtaDesc, originalTextForRestore }))
}

async function waitFrontReady(p) {
  await p.waitForSelector('.about-counter', { timeout: 30000 })
  await p.evaluate(async () => {
    if (document.fonts) {
      await document.fonts.load('600 42px MontserratDetail').catch(() => {})
      await document.fonts.load('500 21px MontserratDetail').catch(() => {})
      await document.fonts.load('400 18px MontserratDetail').catch(() => {})
      if (document.fonts.ready) await document.fonts.ready
    }
    for (let y = 0; y <= document.body.scrollHeight; y += 300) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 80))
    }
    window.scrollTo(0, 0)
  })
  await p.waitForFunction(() => Array.from(document.querySelectorAll('img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(1000)
}

try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 1000 } })
    const errs = []
    p.on('pageerror', (e) => errs.push(e.message))
    p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()) })
    await p.goto(BASE + '/about', { waitUntil: 'domcontentloaded' })
    await waitFrontReady(p)
    const info = await p.evaluate(() => {
      const selectors = ['.about-banner', '.about-counter', '.about-vision', '.about-brand', '.about-strength', '.about-capabilities', '.about-cert']
      const present = selectors.map((s) => Boolean(document.querySelector(s)))
      const h1s = Array.from(document.querySelectorAll('h1'))
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
      const h2 = document.querySelector('.about-counter h2')
      const cs = h2 ? getComputedStyle(h2) : null
      const imgBad = Array.from(document.querySelectorAll('img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length
      const strength = document.querySelector('.about-strength-list')
      return {
        present,
        h1Count: h1s.length,
        ctaCount: document.querySelectorAll('#about-cta').length,
        overflow,
        h2Font: cs ? cs.fontFamily : '',
        h2Weight: cs ? cs.fontWeight : '',
        h2Size: cs ? cs.fontSize : '',
        h2Color: cs ? cs.color : '',
        imgBad,
        strengthScroll: strength ? { sw: strength.scrollWidth, cw: strength.clientWidth } : null,
        fontReady: document.fonts.check('600 42px MontserratDetail') && document.fonts.check('500 21px MontserratDetail'),
        imgBadSrc: Array.from(document.querySelectorAll('img')).filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.getAttribute('src')).join(',')
      }
    })
    check(`O2 ${width} 7 区块存在且无 CTA`, info.present.every(Boolean) && info.ctaCount === 0, info.present.join(',') + ' cta=' + info.ctaCount)
    check(`O2 ${width} H1=1`, info.h1Count === 1, String(info.h1Count))
    check(`O2 ${width} 无横向溢出`, info.overflow <= 1, String(info.overflow))
    check(`O2 ${width} 字体已加载`, info.fontReady, String(info.fontReady))
    check(`O2 ${width} 图片全部加载`, info.imgBad === 0, `${info.imgBad} ${info.imgBadSrc}`)
    check(`O2 ${width} Counter h2 字体/字号/颜色`, info.h2Font.includes('MontserratDetail') && info.h2Weight === '600' && info.h2Size === (width === 390 ? '20px' : '42px') && info.h2Color === 'rgb(255, 144, 85)', `${info.h2Font}/${info.h2Weight}/${info.h2Size}/${info.h2Color}`)
    if (width === 390) {
      check('O2 390 Strength 横向可滚', Boolean(info.strengthScroll && info.strengthScroll.sw > info.strengthScroll.cw), JSON.stringify(info.strengthScroll))
    }
    await p.screenshot({ path: `${SHOT_DIR}/about-online-${width}-full.png`, fullPage: true })
    await p.evaluate(() => window.scrollTo(0, 0))
    await p.screenshot({ path: `${SHOT_DIR}/about-online-${width}-top.png` })
    const sections = [['counter', '.about-counter'], ['vision', '.about-vision'], ['brand', '.about-brand'], ['strength', '.about-strength'], ['capabilities', '.about-capabilities'], ['certifications', '.about-cert']]
    for (const [name, sel] of sections) {
      const el = p.locator(sel).first()
      if (await el.count()) {
        await el.scrollIntoViewIfNeeded()
        await p.waitForTimeout(250)
        await el.screenshot({ path: `${SHOT_DIR}/about-online-${width}-${name}.png` })
      }
    }
    check(`O2 ${width} 无 JS 错误`, errs.length === 0, errs.slice(0, 2).join(' | '))
    await p.close()
  }
} catch (error) {
  check('O2 执行异常', false, error.message)
} finally {
  await browser.close()
  console.log(`\n==== 线上 About: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
