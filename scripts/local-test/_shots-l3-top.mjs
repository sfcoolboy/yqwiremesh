import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5175'
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
for (const view of [{ name: '1920', width: 1920, height: 1080 }, { name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844 }]) {
  const page = await browser.newPage({ viewport: { width: view.width, height: view.height } })
  for (const [name, path] of [['home', '/'], ['products', '/products'], ['about', '/about']]) {
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(900)
    await page.screenshot({ path: `docs/ours-ref/l3-top-${name}-${view.name}.png`, clip: { x: 0, y: 0, width: view.width, height: Math.min(160, view.height) } })
  }
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE + '/admin/page-config/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.about-company', { timeout: 15000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: `docs/admin-ref/l3-top-about-admin-${view.name}.png`, clip: { x: 0, y: 0, width: view.width, height: Math.min(160, view.height) } })
  await page.close()
}
await browser.close()
console.log('top baseline screenshots saved')
