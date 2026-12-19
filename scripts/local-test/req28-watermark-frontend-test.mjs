// 需求28 前端联调：水印弹窗开关按钮与保存反馈（Playwright）
import { chromium } from 'playwright'

const BASE = 'http://localhost:5173'
const OUT = 'C:/Users/Administrator/AppData/Local/Temp/deveco'

let passed = 0
let failed = 0
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`PASS ${name}${extra ? ' — ' + extra : ''}`) }
  else { failed++; console.log(`FAIL ${name}${extra ? ' — ' + extra : ''}`) }
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[type=text]', 'admin')
  await page.fill('input[type=password]', 'admin123')
  await page.click('button[type=submit]')
  await page.waitForURL(/dashboard/, { timeout: 15000 })

  await page.goto(BASE + '/admin/image-manager', { waitUntil: 'networkidle' })
  await page.click('button.btn-wm')
  await page.waitForSelector('.watermark-modal', { timeout: 10000 })
  await page.waitForTimeout(800)

  const globalToggles = await page.locator('.watermark-modal .wm-toggle-row .toggle').count()
  check('全局水印开关为滑块按钮', globalToggles >= 1, `找到 ${globalToggles} 个`)

  const sliderBox = await page.locator('.watermark-modal .wm-toggle-row .slider').first().boundingBox()
  check('开关尺寸为 36×20', sliderBox && Math.round(sliderBox.width) === 36 && Math.round(sliderBox.height) === 20,
    sliderBox ? `${Math.round(sliderBox.width)}×${Math.round(sliderBox.height)}` : '未取到')

  await page.screenshot({ path: OUT + '/req28-wm-global.png' })

  // 点击开关切换并保存，验证成功提示
  const beforeChecked = await page.locator('.watermark-modal .wm-toggle-row input[type=checkbox]').first().isChecked()
  await page.locator('.watermark-modal .wm-toggle-row .toggle').first().click()
  const afterChecked = await page.locator('.watermark-modal .wm-toggle-row input[type=checkbox]').first().isChecked()
  check('点击开关可切换状态', beforeChecked !== afterChecked, `${beforeChecked} -> ${afterChecked}`)

  await page.click('.watermark-modal .btn-save')
  await page.waitForSelector('.wm-success', { timeout: 10000 })
  const successText = await page.locator('.wm-success').innerText()
  check('保存后显示成功提示', successText.includes('已保存'), successText)

  await page.waitForTimeout(2500)
  await page.screenshot({ path: OUT + '/req28-wm-saved.png' })

  // 还原开关到保存前状态
  await page.locator('.watermark-modal .wm-toggle-row .toggle').first().click()
  await page.click('.watermark-modal .btn-save')
  await page.waitForTimeout(2000)

  // 按模块页签：每个模块卡片前是开关
  await page.click('.wm-tabs button:nth-child(2)')
  await page.waitForTimeout(500)
  const moduleCards = await page.locator('.watermark-modal .wm-module-card').count()
  const moduleToggles = await page.locator('.watermark-modal .wm-module-card .toggle').count()
  check('模块卡片前使用开关按钮', moduleCards > 0 && moduleToggles === moduleCards, `${moduleToggles}/${moduleCards}`)
  const docsChecked = await page.locator('.watermark-modal .wm-module-card', { hasText: '资料库' })
    .locator('input[type=checkbox]').first().isChecked()
  check('资料库默认关闭（与需求15 一致）', docsChecked === false)
  await page.screenshot({ path: OUT + '/req28-wm-modules.png' })
} catch (e) {
  failed++
  console.log('FAIL 脚本异常: ' + e.message)
} finally {
  await browser.close()
  console.log(`\n结果：${passed} 通过 / ${failed} 失败`)
  process.exit(failed === 0 ? 0 : 1)
}
