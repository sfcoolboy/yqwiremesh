// 需求14 线上前端端到端测试（Playwright 自带 Chromium，不占用用户 Chrome）
// 用法：node scripts/online-test/req14-frontend-online-test.mjs
// 覆盖：后台登录、图片管理页、水印设置弹窗、全局配置保存、按模块设置、配置回显
process.env.PLAYWRIGHT_BROWSERS_PATH = 'D:\\Program Files\\ms-playwright'
import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
const SHOT_DIR = 'J:\\迅雷下载'
const results = []
function log(name, ok, detail = '') {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? '  -- ' + detail : ''}`)
}

async function visible(page, sel) {
  return page.locator(sel).first().isVisible().catch(() => false)
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => console.log('PAGEERROR | ' + e.message))

  try {
    // 1. 后台登录
    await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
    await page.locator('input[type=text]').first().fill('admin')
    await page.locator('input[type=password]').first().fill('admin123')
    await page.locator('button.btn-login').click()
    await page.waitForURL('**/admin/dashboard', { timeout: 15000 })
    log('后台登录', true, page.url())

    // 2. 进入图片管理页
    await page.goto(BASE + '/admin/image-manager', { waitUntil: 'networkidle' })
    await page.locator('.btn-wm').waitFor({ state: 'visible', timeout: 15000 })
    log('图片管理页加载', true)

    // 3. 打开水印设置弹窗
    await page.locator('.btn-wm').click()
    await page.locator('.watermark-modal').waitFor({ state: 'visible', timeout: 10000 })
    log('打开水印设置弹窗', true)
    await page.screenshot({ path: `${SHOT_DIR}\\req14-online-wm-global.png` })

    // 4. 全局 Tab 字段存在
    const hasTextInput = await visible(page, '.watermark-modal input[placeholder="如 YQ Wire Mesh"]')
    const hasModeSelect = await visible(page, '.watermark-modal select')
    log('全局设置字段存在', hasTextInput && hasModeSelect)

    // 5. 保存全局配置（文字改为验证值，稍后恢复）
    const textInput = page.locator('.watermark-modal input[placeholder="如 YQ Wire Mesh"]').first()
    await textInput.fill('YQ Wire Mesh Test')
    await page.locator('.watermark-modal button:has-text("保存全局设置")').click()
    await page.locator('.watermark-modal button:has-text("保存全局设置"):not([disabled])').waitFor({ timeout: 10000 })
    const globalErr = await visible(page, '.watermark-modal .save-error')
    log('保存全局配置', !globalErr, globalErr ? '出现错误提示' : '')

    // 6. 切到按模块设置，7 个模块卡片
    await page.locator('.wm-tabs button:has-text("按模块设置")').click()
    await page.locator('.wm-module-card').first().waitFor({ state: 'visible', timeout: 10000 })
    const cardCount = await page.locator('.wm-module-card').count()
    log('按模块设置渲染模块卡片', cardCount === 7, `count=${cardCount}`)
    await page.screenshot({ path: `${SHOT_DIR}\\req14-online-wm-modules.png` })

    // 7. 保存第一个模块配置（product），验证不报错
    const modText = page.locator('.wm-module-card').first().locator('input[placeholder="如 YQ Wire Mesh"]')
    await modText.fill('YQ Wire Mesh Test Mod')
    await page.locator('.wm-module-card').first().locator('button:has-text("保存")').click()
    await page.waitForTimeout(1200)
    const modErr = await page.locator('.watermark-modal .save-error').first().isVisible().catch(() => false)
    log('保存模块级配置', !modErr, modErr ? '出现错误提示' : '')

    // 8. 关闭弹窗
    await page.locator('.watermark-modal button:has-text("关闭")').click()
    const closed = !(await visible(page, '.watermark-modal'))
    log('关闭水印弹窗', closed)

    // 9. 重新打开，全局文字回显验证
    await page.locator('.btn-wm').click()
    await page.locator('.watermark-modal').waitFor({ state: 'visible', timeout: 10000 })
    const echoText = await page.locator('.watermark-modal input[placeholder="如 YQ Wire Mesh"]').first().inputValue()
    log('重新打开配置回显', echoText === 'YQ Wire Mesh Test', `text=${echoText}`)

    // 10. 恢复默认配置，不留脏数据
    await textInput.fill('YQ Wire Mesh')
    await page.locator('.watermark-modal button:has-text("保存全局设置")').click()
    await page.locator('.watermark-modal button:has-text("保存全局设置"):not([disabled])').waitFor({ timeout: 10000 })
    await page.locator('.wm-tabs button:has-text("按模块设置")').click()
    await page.locator('.wm-module-card').first().locator('input[placeholder="如 YQ Wire Mesh"]').fill('YQ Wire Mesh')
    await page.locator('.wm-module-card').first().locator('button:has-text("保存")').click()
    await page.waitForTimeout(1200)
    await page.locator('.watermark-modal button:has-text("关闭")').click()
    log('恢复默认配置', true)
  } catch (e) {
    log('脚本执行异常', false, e.message)
  } finally {
    await browser.close()
  }

  const passed = results.filter(r => r.ok).length
  console.log(`==== 汇总: ${passed}/${results.length} 通过 ====`)
  process.exit(passed === results.length ? 0 : 1)
})()
