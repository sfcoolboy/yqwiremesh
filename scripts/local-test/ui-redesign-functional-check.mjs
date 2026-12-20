import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'http://localhost:5173'
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
})
let failures = 0
const check = (ok, label, extra = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ' ' + extra : ''}`)
}

const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await desktop.goto(BASE + '/products', { waitUntil: 'networkidle' })
await desktop.getByRole('button', { name: 'Steel Grating', exact: true }).click()
await desktop.waitForTimeout(800)
check((await desktop.locator('.yq-tabs button.active').textContent())?.trim() === 'Steel Grating', 'products category tab switches')
check((await desktop.locator('.yq-product-card').count()) === 3, 'category shows 3 products')

await desktop.goto(BASE + '/news', { waitUntil: 'networkidle' })
await desktop.locator('.yq-search input').fill('galvanizing')
await desktop.waitForTimeout(500)
check((await desktop.locator('.yq-news-card').count()) === 1, 'news search filters')

await desktop.goto(BASE + '/products/steel-grating/hot-dip-galvanized-steel-grating', { waitUntil: 'networkidle' })
const groups = await desktop.locator('.yq-table .group th').allTextContents()
check(groups.includes('Structure & Dimensions') && groups.includes('Packaging & Delivery'), 'spec groups rendered', JSON.stringify(groups))
await desktop.getByRole('link', { name: 'Request a Quote' }).click()
await desktop.waitForURL('**/about?product=*')
check(desktop.url().includes('product=Hot-dip'), 'quote link prefills product')
check((await desktop.locator('input[placeholder="e.g. Steel Grating 25x25, Galvanized Wire"]').inputValue()).includes('Hot-dip'), 'prefilled product value')

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
await mobile.goto(BASE + '/', { waitUntil: 'networkidle' })
await mobile.locator('.burger').click()
await mobile.waitForTimeout(300)
check(await mobile.locator('.drawer.open').isVisible(), 'mobile drawer opens')
check((await mobile.locator('.drawer-sub a').count()) >= 2, 'mobile drawer shows categories')
await mobile.locator('.drawer-close').click()
await mobile.waitForTimeout(300)
check(!(await mobile.locator('.drawer.open').count()), 'mobile drawer closes')

await browser.close()
console.log(failures === 0 ? '==== 功能回归全部通过 ====' : `==== ${failures} 项失败 ====`)
process.exit(failures === 0 ? 0 : 1)
