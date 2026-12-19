// 需求28 前端联调：水印开关=立即生效、保存=参数、开关按钮样式（Playwright）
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

  // 全局页签：只保留默认参数，不再有开关
  check('全局页签不再出现水印开关', (await page.locator('.watermark-modal .wm-toggle-row').count()) === 0)
  check('全局页签提示为默认参数', (await page.locator('.watermark-modal .wm-hint').first().innerText()).includes('默认参数'))
  await page.screenshot({ path: OUT + '/req28-wm-global.png' })

  // 按模块页签
  await page.click('.wm-tabs button:nth-child(2)')
  await page.waitForTimeout(500)
  const cards = await page.locator('.watermark-modal .wm-module-card').count()
  const toggles = await page.locator('.watermark-modal .wm-module-card .toggle').count()
  check('模块前均为开关按钮', cards > 0 && toggles === cards, `${toggles}/${cards}`)
  const box = await page.locator('.watermark-modal .wm-module-card .slider').first().boundingBox()
  check('开关尺寸 36×20', box && Math.round(box.width) === 36 && Math.round(box.height) === 20,
    box ? `${Math.round(box.width)}×${Math.round(box.height)}` : '未取到')

  const factoryCard = page.locator('.watermark-modal .wm-module-card', { hasText: '工厂图片' })
  const factoryInput = factoryCard.locator('input[type=checkbox]').first()
  const before = await factoryInput.isChecked()
  check('未配置模块默认关闭', before === false, `初始=${before}`)

  // 开关即生效：点击后出现成功提示，无需点保存
  await factoryCard.locator('.toggle').click()
  await page.waitForSelector('.wm-success', { timeout: 15000 })
  const successText = await page.locator('.wm-success').innerText()
  check('开关切换立即生效并提示', successText.includes('已开启'), successText)
  check('开关已切到开启', (await factoryInput.isChecked()) === true)
  await page.screenshot({ path: OUT + '/req28-wm-modules.png' })

  // 关闭恢复
  await factoryCard.locator('.toggle').click()
  await page.waitForTimeout(2500)
  check('再次点击可关闭', (await factoryInput.isChecked()) === false)
} catch (e) {
  failed++
  console.log('FAIL 脚本异常: ' + e.message)
} finally {
  await browser.close()
  console.log(`\n结果：${passed} 通过 / ${failed} 失败`)
  process.exit(failed === 0 ? 0 : 1)
}
