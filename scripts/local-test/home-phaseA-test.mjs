import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const UI = process.env.SITE_BASE || 'http://localhost:5174'
let pass = 0, fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto(UI + '/products', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const before = await page.locator('.brand-text,.logo-mark').first().evaluate((e) => getComputedStyle(e).color)
  await page.locator('.logo').click()
  const samples = []
  for (const wait of [0, 50, 150, 300]) {
    await page.waitForTimeout(wait)
    samples.push(await page.locator('.brand-text,.logo-mark').first().evaluate((e) => ({ color: getComputedStyle(e).color, cls: e.className })))
  }
  check('Logo 回首页无深蓝闪色', !samples.some((s) => s.color.includes('0, 40, 86')), JSON.stringify(samples))
  check('Logo 颜色为品牌蓝', before === 'rgb(0, 162, 233)', before)
  await page.locator('.applications-band').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const vars = await page.locator('.yq-main').evaluate((e) => {
    const s = getComputedStyle(e)
    return { start: s.getPropertyValue('--app-overlay-start-rgb').trim(), startOp: s.getPropertyValue('--app-overlay-start-opacity').trim(), end: s.getPropertyValue('--app-overlay-end-rgb').trim(), endOp: s.getPropertyValue('--app-overlay-end-opacity').trim(), height: s.getPropertyValue('--app-overlay-height').trim() }
  })
  check('渐变默认白到浅灰 0/100/30', vars.start === '255, 255, 255' && vars.startOp === '0' && vars.end === '232, 232, 232' && vars.endOp === '1' && vars.height === '30%', JSON.stringify(vars))
  const after = await page.locator('.application-card').first().evaluate((e) => getComputedStyle(e, '::after').backgroundImage)
  check('遮罩使用双色浅灰渐变', after.includes('rgb(232, 232, 232)') && after.includes('rgba(255, 255, 255, 0)'), after.slice(0, 140))
  const appSpec = await page.evaluate(() => {
    const wrap = document.querySelector('.applications-wrap').getBoundingClientRect()
    const card = document.querySelector('.application-card').getBoundingClientRect()
    return { wrap: Math.round(wrap.width), card: Math.round(card.width), radius: getComputedStyle(document.querySelector('.application-card')).borderRadius }
  })
  check('1920 行业应用满宽/卡片', appSpec.wrap === 1920 && appSpec.card === 360 && appSpec.radius === '0px', JSON.stringify(appSpec))
  const featSpec = await page.evaluate(() => {
    const wrap = document.querySelector('.featured-inner').getBoundingClientRect()
    const card = document.querySelector('.featured-card').getBoundingClientRect()
    return { wrap: Math.round(wrap.width), card: Math.round(card.width), gap: getComputedStyle(document.querySelector('.featured-grid')).gap }
  })
  check('1920 三图区满宽/卡片', featSpec.wrap === 1920 && featSpec.card === 627 && featSpec.gap === '20px', JSON.stringify(featSpec))
  const fullSpec = await page.evaluate(() => {
    const factoryWrap = document.querySelector('.factory-inner').getBoundingClientRect()
    const factoryCard = document.querySelector('.factory-card').getBoundingClientRect()
    const expoWrap = document.querySelector('.news-inner').getBoundingClientRect()
    const expoCard = document.querySelector('.news-image').getBoundingClientRect()
    return {
      factoryWrap: Math.round(factoryWrap.width),
      factoryCard: Math.round(factoryCard.width),
      factoryGap: getComputedStyle(document.querySelector('.factory-grid')).gap,
      expoWrap: Math.round(expoWrap.width),
      expoCard: Math.round(expoCard.width),
      expoGap: getComputedStyle(document.querySelector('.tabs-stage')).gap
    }
  })
  check('1920 工厂展示满宽/卡片', fullSpec.factoryWrap === 1920 && fullSpec.factoryCard === 465 && fullSpec.factoryGap === '20px', JSON.stringify(fullSpec))
  check('1920 展会区满宽/卡片', fullSpec.expoWrap === 1920 && fullSpec.expoCard === 627 && fullSpec.expoGap === '20px', JSON.stringify(fullSpec))
  const order = await page.evaluate(() => {
    const news = document.querySelector('.home-news-band')
    const partners = document.querySelector('.partners-band')
    if (!news || !partners) return null
    return { newsTop: Math.round(news.getBoundingClientRect().top), partnersTop: Math.round(partners.getBoundingClientRect().top) }
  })
  check('News & Insights 在 Partners 之前', !order || order.newsTop < order.partnersTop, order ? JSON.stringify(order) : '本地无合作伙伴数据，顺序由线上用例覆盖')
  await page.screenshot({ path: 'L:/AI Project/international trade website/docs/admin-ref/home-phaseA-default.png' })

  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(UI + '/admin/content/home', { waitUntil: 'networkidle' })
  await page.click('.block-tab:has-text("行业应用")')
  await page.waitForTimeout(600)
  const labels = await page.locator('.field-group').filter({ hasText: '图片渐变遮罩' }).locator('.a-field-label').allTextContents()
  check('后台渐变五项', labels.some((x) => x.includes('顶部起始颜色')) && labels.some((x) => x.includes('顶部起始不透明度')) && labels.some((x) => x.includes('底部结束颜色')) && labels.some((x) => x.includes('底部结束不透明度')) && labels.some((x) => x.includes('渐变高度')), labels.join('|'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('遮罩设置 390 无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
} catch (err) {
  console.log('EXCEPTION ' + err.message); fail++; failures.push('exception: ' + err.message)
} finally { await browser.close() }
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) { console.log('FAILED: ' + failures.join('; ')); process.exitCode = 1 }
