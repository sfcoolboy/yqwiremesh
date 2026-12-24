import { createRequire } from 'node:module'
const req = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = req('playwright')
const UI = 'http://localhost:5174'
let pass = 0, fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const products = Array.from({ length: 24 }, (_, i) => ({ id: 1000 + i, name: `Paging Product ${i + 1}`, slug: `paging-${i + 1}`, categoryId: 1, categorySlug: 'steel-grating', imageUrl: '' }))
  await page.route('**/api/products', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(products) }))
  await page.goto(UI + '/products', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('第一页 12 个', await page.locator('.catalog-grid .yq-product-card').count() === 12)
  check('分页 Page 1 / 2', (await page.locator('.pg-info').innerText()).includes('Page 1 / 2'))
  check('分页数字与 Next/>>', await page.locator('.pg-num').count() === 2 && await page.locator('.pg-text').count() === 2)
  await page.locator('.pg-text:has-text("Next")').click()
  await page.waitForTimeout(300)
  check('Next 到第二页 12 个', await page.locator('.catalog-grid .yq-product-card').count() === 12)
  check('第二页 Page 2 / 2', (await page.locator('.pg-info').innerText()).includes('Page 2 / 2'))
  check('末页 Next 与 >> 禁用', await page.locator('.pg-text:has-text("Next")').isDisabled() && await page.locator('.pg-text:has-text(">>")').isDisabled())
} catch (err) {
  console.log('EXCEPTION ' + err.message); fail++; failures.push('exception: ' + err.message)
} finally { await browser.close() }
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) { console.log('FAILED: ' + failures.join('; ')); process.exitCode = 1 }
