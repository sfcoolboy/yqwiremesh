import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.UI_BASE || 'http://localhost:5190'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  // ===== HomeContent 普通 color 字段（行业应用渐变遮罩） =====
  await page.goto(BASE + '/admin/content/home?block=applications', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 20000 })
  await page.waitForTimeout(800)
  check('C-HC 首页配置选中行业应用区块', (await page.locator('.block-tab.active').innerText()).includes('行业应用'))
  const overlayField = page.locator('.field-group label.a-field', { hasText: '顶部起始颜色' }).first()
  check('C-HC 普通 color 字段使用统一颜色控件', (await overlayField.locator('.color-field').count()) === 1 && (await overlayField.locator('.el-color-picker__trigger').count()) === 1)
  const overlayHex = overlayField.locator('.color-hex-input')
  await overlayHex.fill('#abcdef')
  await overlayHex.press('Tab')
  check('C-HC 渐变颜色色号输入规范化 #ABCDEF', (await overlayHex.inputValue()) === '#ABCDEF', await overlayHex.inputValue())
  await overlayHex.fill('not-a-color')
  await overlayHex.press('Tab')
  check('C-HC 渐变颜色非法值提示', (await overlayField.locator('.color-error').innerText()).includes('#RRGGBB'))
  await page.locator('button', { hasText: '重新加载' }).click()
  await page.waitForTimeout(700)

  // ===== RichTextEditor 颜色控件（文字颜色 / 高亮） =====
  await page.goto(BASE + '/admin/news/new', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.rte-toolbar', { timeout: 20000 })
  await page.waitForTimeout(600)
  const rteTriggers = page.locator('.rte-toolbar .el-color-picker__trigger')
  check('C-RTE 工具栏文字颜色/高亮为 Element Plus 颜色控件', (await rteTriggers.count()) >= 2, String(await rteTriggers.count()))
  check('C-RTE 工具栏无原生 color 输入', (await page.locator('.rte-toolbar input[type="color"]').count()) === 0)
  await rteTriggers.first().click()
  await page.waitForSelector('.el-color-picker__panel', { state: 'visible', timeout: 8000 })
  const rtePanelInput = page.locator('.el-color-picker__panel input').first()
  check('C-RTE 颜色弹窗内可输入色号', (await rtePanelInput.count()) === 1)
  await rtePanelInput.fill('#FF0000')
  await rtePanelInput.press('Tab')
  await page.waitForTimeout(200)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  check('C-RTE 选色后无报错', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))

  // ===== ImageManager 水印颜色 =====
  await page.goto(BASE + '/admin/image-manager', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.a-page', { timeout: 20000 })
  await page.waitForTimeout(700)
  await page.locator('button', { hasText: '水印设置' }).click()
  await page.waitForSelector('.wm-module-card', { timeout: 20000 })
  await page.waitForTimeout(400)
  const wmColorField = page.locator('.wm-row .color-field').first()
  check('C-WM 水印文字颜色使用统一颜色控件', (await wmColorField.count()) === 1 && (await wmColorField.locator('.el-color-picker__trigger').count()) === 1 && (await wmColorField.locator('.color-hex-input').count()) === 1)
  const wmHex = wmColorField.locator('.color-hex-input')
  await wmHex.fill('#123456')
  await wmHex.press('Tab')
  check('C-WM 水印颜色色号输入 #123456 生效', (await wmHex.inputValue()) === '#123456', await wmHex.inputValue())
  await page.locator('.a-modal-foot button', { hasText: '关闭' }).last().click().catch(async () => { await page.locator('button', { hasText: '关闭' }).last().click() })
  await page.waitForTimeout(300)

  check('C 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  await browser.close()
  console.log(`\n==== 全后台颜色控件: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
