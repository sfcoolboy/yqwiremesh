import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
let pass = 0, fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const apiLogin = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) }).then((r) => r.json())
const apiAuth = { Authorization: 'Bearer ' + apiLogin.token }
const readApps = () => fetch(BASE + '/api/admin/page-content/home/applications', { headers: apiAuth }).then((r) => r.json())
const originalApps = await readApps()
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.catalog-grid .yq-product-card')
  await page.waitForTimeout(1200)
  const prodSpec = await page.evaluate(() => {
    const thumb = document.querySelector('.catalog-grid .yq-product-card .thumb')
    const title = document.querySelector('.products-subhead .sub-title')
    const tb = thumb?.getBoundingClientRect()
    const img = thumb?.querySelector('img')
    const ib = img?.getBoundingClientRect()
    return { ratio: tb ? tb.width / tb.height : 0, thumbBg: thumb ? getComputedStyle(thumb).backgroundColor : '', pad: thumb ? getComputedStyle(thumb).padding : '', thumbW: tb ? Math.round(tb.width) : 0, imgW: ib ? Math.round(ib.width) : 0, h1: title ? getComputedStyle(title).fontSize : '', card: document.querySelector('.yq-product-card')?.getBoundingClientRect().width || 0 }
  })
  check('线上产品卡 4:3/白底/卡片宽', prodSpec.ratio > 1.3 && prodSpec.ratio < 1.37 && prodSpec.thumbBg === 'rgb(255, 255, 255)' && Math.round(prodSpec.card) === 307, JSON.stringify(prodSpec))
  check('线上产品图白色内衬 10px', prodSpec.pad === '10px' && prodSpec.thumbW - prodSpec.imgW === 20, JSON.stringify(prodSpec))
  check('线上产品页 H1 37px', prodSpec.h1 === '37px', prodSpec.h1)
  const before = await page.locator('.brand-text,.logo-mark').first().evaluate((e) => getComputedStyle(e).color)
  await page.locator('.logo').click()
  const samples = []
  for (const wait of [0, 50, 150, 300]) {
    await page.waitForTimeout(wait)
    samples.push(await page.locator('.brand-text,.logo-mark').first().evaluate((e) => getComputedStyle(e).color))
  }
  check('线上 Logo 无深蓝闪色', !samples.some((c) => c.includes('0, 40, 86')), `${before} / ${samples.join('|')}`)
  await page.waitForTimeout(1000)
  await page.locator('.applications-band').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const initial = await page.locator('.yq-main').evaluate((e) => {
    const s = getComputedStyle(e)
    return { start: s.getPropertyValue('--app-overlay-start-rgb').trim(), startOp: s.getPropertyValue('--app-overlay-start-opacity').trim(), end: s.getPropertyValue('--app-overlay-end-rgb').trim(), endOp: s.getPropertyValue('--app-overlay-end-opacity').trim(), height: s.getPropertyValue('--app-overlay-height').trim() }
  })
  check('线上渐变变量存在', Boolean(initial.start && initial.startOp && initial.end && initial.endOp && initial.height), JSON.stringify(initial))
  const sections = await page.evaluate(() => {
    const appWrap = document.querySelector('.applications-wrap').getBoundingClientRect()
    const appCard = document.querySelector('.application-card').getBoundingClientRect()
    const ftWrap = document.querySelector('.featured-inner').getBoundingClientRect()
    const ftCard = document.querySelector('.featured-card').getBoundingClientRect()
    const factoryWrap = document.querySelector('.factory-inner').getBoundingClientRect()
    const factoryCard = document.querySelector('.factory-card').getBoundingClientRect()
    const expoWrap = document.querySelector('.news-inner').getBoundingClientRect()
    const expoStage = document.querySelector('.tabs-stage')
    const expoImage = document.querySelector('.news-image')
    const expoCard = expoImage ? expoImage.getBoundingClientRect() : null
    const newsBand = document.querySelector('.home-news-band')
    const partnersBand = document.querySelector('.partners-band')
    return { appWrap: Math.round(appWrap.width), appCard: Math.round(appCard.width), appGap: getComputedStyle(document.querySelector('.application-grid')).gap, ftWrap: Math.round(ftWrap.width), ftCard: Math.round(ftCard.width), ftGap: getComputedStyle(document.querySelector('.featured-grid')).gap, factoryWrap: Math.round(factoryWrap.width), factoryCard: Math.round(factoryCard.width), factoryGap: getComputedStyle(document.querySelector('.factory-grid')).gap, expoWrap: Math.round(expoWrap.width), expoCard: expoCard ? Math.round(expoCard.width) : null, expoGap: expoStage ? getComputedStyle(expoStage).gap : null, newsTop: newsBand ? Math.round(newsBand.getBoundingClientRect().top) : null, partnersTop: partnersBand ? Math.round(partnersBand.getBoundingClientRect().top) : null }
  })
  check('线上行业应用满宽', sections.appWrap === 1920 && sections.appCard === 360 && sections.appGap === '30px', JSON.stringify(sections))
  check('线上三图区满宽', sections.ftWrap === 1920 && sections.ftCard === 627 && sections.ftGap === '20px', JSON.stringify(sections))
  check('线上工厂展示满宽', sections.factoryWrap === 1920 && sections.factoryCard === 465 && sections.factoryGap === '20px', JSON.stringify(sections))
  check('线上展会区满宽', sections.expoWrap === 1920 && (sections.expoCard === null || (sections.expoCard === 627 || sections.expoCard === 465) && sections.expoGap === '20px'), JSON.stringify(sections))
  check('线上 News & Insights 在 Partners 之前', sections.newsTop !== null && sections.partnersTop !== null && sections.newsTop < sections.partnersTop, JSON.stringify({ newsTop: sections.newsTop, partnersTop: sections.partnersTop }))

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell', { timeout: 20000 })
  await page.click('.block-tab:has-text("行业应用")')
  await page.waitForTimeout(700)
  const group = page.locator('.field-group').filter({ hasText: '图片渐变遮罩' })
  check('线上后台渐变五项', await group.locator('.a-field-label').count() === 5)
  const inputs = group.locator('input')
  await inputs.nth(0).fill('#ffffff')
  await inputs.nth(1).fill('0')
  await inputs.nth(2).fill('#ff0000')
  await inputs.nth(3).fill('100')
  await inputs.nth(4).fill('70')
  await page.locator('.a-sticky-actions .btn-save').click()
  await page.waitForSelector('.a-stack .ok', { timeout: 20000 })
  check('线上渐变保存成功', true)
  const saved = await readApps()
  check('线上渐变配置已保存', saved['home.applications.overlayStartColor'] === '#ffffff' && saved['home.applications.overlayStartOpacity'] === '0' && saved['home.applications.overlayEndColor'] === '#ff0000' && saved['home.applications.overlayEndOpacity'] === '100' && saved['home.applications.overlayHeight'] === '70', JSON.stringify({ s: saved['home.applications.overlayStartColor'], so: saved['home.applications.overlayStartOpacity'], e: saved['home.applications.overlayEndColor'], eo: saved['home.applications.overlayEndOpacity'], h: saved['home.applications.overlayHeight'] }))
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const live = await page.locator('.yq-main').evaluate((e) => {
    const s = getComputedStyle(e)
    return { start: s.getPropertyValue('--app-overlay-start-rgb').trim(), startOp: s.getPropertyValue('--app-overlay-start-opacity').trim(), end: s.getPropertyValue('--app-overlay-end-rgb').trim(), endOp: s.getPropertyValue('--app-overlay-end-opacity').trim(), height: s.getPropertyValue('--app-overlay-height').trim() }
  })
  check('线上渐变刷新即生效', live.start === '255, 255, 255' && live.startOp === '0' && live.end === '255, 0, 0' && live.endOp === '1' && live.height === '70%', JSON.stringify(live))

  await page.goto(BASE + '/admin/content/home', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell', { timeout: 20000 })
  await page.click('.block-tab:has-text("行业应用")')
  await page.waitForTimeout(600)
  const g2 = page.locator('.field-group').filter({ hasText: '图片渐变遮罩' })
  const i2 = g2.locator('input')
  await i2.nth(0).fill(originalApps['home.applications.overlayStartColor'] || '#ffffff')
  await i2.nth(1).fill(originalApps['home.applications.overlayStartOpacity'] || '0')
  await i2.nth(2).fill(originalApps['home.applications.overlayEndColor'] || '#e8e8e8')
  await i2.nth(3).fill(originalApps['home.applications.overlayEndOpacity'] || '100')
  await i2.nth(4).fill(originalApps['home.applications.overlayHeight'] || '30')
  await page.locator('.a-sticky-actions .btn-save').click()
  await page.waitForSelector('.a-stack .ok', { timeout: 30000 })
  check('线上渐变恢复原配置', true)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1000)
  check('线上首页 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('线上 Phase A 无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message); fail++; failures.push('exception: ' + err.message)
} finally { await browser.close() }
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) { console.log('FAILED: ' + failures.join('; ')); process.exitCode = 1 }
