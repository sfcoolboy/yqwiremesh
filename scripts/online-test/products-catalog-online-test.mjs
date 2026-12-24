// 产品列表线上验收：分类树/组点击/分页/移动端
import { createRequire } from 'node:module'
const req = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = req('playwright')
const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
let pass = 0, fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => { if (r.status() >= 500) errors.push('HTTP ' + r.status() + ' ' + r.url()) })
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.admin-shell, .catalog-sidebar', { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(1500)
  check('线上左侧分类树', await page.locator('.catalog-group').count() === 3)
  check('线上产品卡片', await page.locator('.catalog-grid .yq-product-card').count() >= 6)
  check('线上分页 Page 1 / N', (await page.locator('.pg-info').innerText()).includes('Page 1 /'))
  check('线上 4 列', new Set(await page.locator('.catalog-grid .yq-product-card').evaluateAll((els) => els.slice(0, 4).map((e) => Math.round(e.getBoundingClientRect().x)))).size === 4)
  check('线上旧顶部分类移除', await page.locator('.yq-tabs').count() === 0)

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1000)
  await page.locator('.nav-link:has-text("Cable")').first().click()
  await page.waitForTimeout(1200)
  check('线上组点击进入产品列表', page.url().includes('/products?group=cable'), page.url())
  check('线上组标题筛选', (await page.locator('h1').first().innerText()).includes('Cable') && await page.locator('.catalog-grid .yq-product-card').count() > 0)
  check('线上对应组高亮', (await page.locator('.catalog-group-head.active').innerText()).includes('Cable'))

  await page.goto(BASE + '/products/steel-grating', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1000)
  check('线上分类页高亮', (await page.locator('.catalog-link.active').innerText()).includes('Steel Grating'))
  check('线上分类页祖组高亮', (await page.locator('.catalog-group-head.active').innerText()).includes('Steel Member'))

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  check('线上移动端分类头', await page.locator('.catalog-mobile-head').isVisible())
  check('线上移动端无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  check('线上产品页无 JS/5xx', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message); fail++; failures.push('exception: ' + err.message)
} finally { await browser.close() }
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) { console.log('FAILED: ' + failures.join('; ')); process.exitCode = 1 }
