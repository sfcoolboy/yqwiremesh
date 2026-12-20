import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ30_UI || 'http://localhost:5173'
let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS ${name}`) }
  else { failed++; console.log(`FAIL ${name} ${detail}`) }
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
try {
  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.locator('input').nth(0).fill('admin')
  await page.locator('input').nth(1).fill('admin123')
  await page.locator('button:has-text("登录")').click()
  await page.waitForTimeout(2200)
  await page.goto(UI + '/admin/navigation', { waitUntil: 'networkidle' })

  const about = page.locator('.menu-block', { hasText: 'About Us' })
  await about.locator('button:has-text("+ 子项")').click()
  await page.waitForTimeout(300)
  check('child form shows icon selector', await page.locator('.modal option[value="faq"]').count() === 1)
  check('child form focuses label input', await page.evaluate(() => document.activeElement?.getAttribute('placeholder')?.includes('Cable')))

  await page.locator('.modal button:has-text("保存")').click()
  await page.waitForTimeout(500)
  check('empty label blocks save', await page.locator('.modal').isVisible())
  check('empty label shows message', (await page.locator('.modal .save-error').innerText()).includes('请填写显示文字'))
} finally {
  await browser.close()
}

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
