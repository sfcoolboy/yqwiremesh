import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ29_UI || 'http://localhost:5173'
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
  await page.waitForTimeout(2500)

  await page.goto(UI + '/admin/products/1', { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: '编辑产品' }).waitFor()
  const nameInput = page.locator('input[placeholder^="如：Hot-dip"]')
  const original = await nameInput.inputValue()
  await nameInput.fill(original + ' LEAVE-TEST')
  await page.locator('button:has-text("返回列表")').click()
  await page.locator('.confirm-dialog').waitFor()

  const buttons = await page.locator('.confirm-dialog button').allTextContents()
  check('leave dialog has 取消 and 确认离开', buttons.length === 2 && buttons[0].trim() === '取消' && buttons[1].trim() === '确认离开', JSON.stringify(buttons))
  check('leave dialog no longer says 确定删除', !(await page.locator('.confirm-dialog').innerText()).includes('确定删除'))

  await page.locator('.confirm-dialog button:has-text("取消")').click()
  await page.waitForTimeout(300)
  check('cancel keeps editor open', page.url().endsWith('/admin/products/1'), page.url())
  check('cancel preserves unsaved input', (await nameInput.inputValue()) === original + ' LEAVE-TEST')

  await page.locator('.sidebar-nav a:has-text("类目管理")').click()
  await page.locator('.confirm-dialog').waitFor()
  await page.locator('.confirm-dialog button:has-text("取消")').click()
  await page.waitForTimeout(300)
  check('sidebar navigation cancel stays on editor', page.url().endsWith('/admin/products/1'), page.url())

  await page.locator('button:has-text("返回列表")').click()
  await page.locator('.confirm-dialog').waitFor()
  await page.locator('.confirm-dialog button:has-text("确认离开")').click()
  await page.waitForURL('**/admin/products', { timeout: 10000 })
  check('confirm leaves to product list', page.url().endsWith('/admin/products'), page.url())
} finally {
  await browser.close()
}

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
