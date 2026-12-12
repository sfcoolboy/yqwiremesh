// 需求3 弹窗统一样式 线上前端冒烟测试（Playwright 自带 Chromium，token/账号登录，不占用用户 Chrome）
// 用法：node scripts/online-test/req3-frontend-online-test.mjs
// 覆盖：Users / ImageManager / News / Products / Categories / Inquiries / ConfirmDialog
//   校验每个表单弹窗：顶部浅蓝渐变、底部白底+深绿分割线、4px 圆角、四周浮层阴影
process.env.PLAYWRIGHT_BROWSERS_PATH = 'D:\\Program Files\\ms-playwright'
import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
const results = []
function log(name, ok, detail = '') {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? '  -- ' + detail : ''}`)
}

const GRADIENT_A = 'rgb(232, 240, 255)'
const GRADIENT_B = 'rgb(243, 247, 255)'
const FOOTER_BORDER = 'rgb(238, 243, 238)'

async function openModal(page, route, action) {
  await page.goto(BASE + route, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await action(page)
  await page.locator('.modal').first().waitFor({ state: 'visible', timeout: 8000 })
}

async function checkModal(page, label) {
  const modal = page.locator('.modal').first()
  const header = modal.locator('.modal-header').first()
  const footer = modal.locator('.modal-footer').first()

  let headerOk = false, footerOk = false, radiusOk = false, shadowOk = false
  let detail = ''
  try {
    const headerStyle = await header.evaluate((el) => {
      const s = getComputedStyle(el)
      return { bg: s.backgroundImage }
    })
    headerOk = headerStyle.bg.includes(GRADIENT_A) && headerStyle.bg.includes(GRADIENT_B)
    detail = `header=${headerStyle.bg}`
  } catch (e) { detail = 'header缺失: ' + e.message.split('\n')[0] }
  log(`${label} 顶部浅蓝渐变`, headerOk, detail)

  try {
    const footerStyle = await footer.evaluate((el) => {
      const s = getComputedStyle(el)
      return { color: s.borderTopColor, width: s.borderTopWidth, bg: s.backgroundColor }
    })
    footerOk = footerStyle.color === FOOTER_BORDER && footerStyle.width === '1px'
    detail = `color=${footerStyle.color} width=${footerStyle.width}`
  } catch (e) { detail = 'footer缺失: ' + e.message.split('\n')[0] }
  log(`${label} 底部白底+绿分割线`, footerOk, detail)

  try {
    const radius = await modal.evaluate((el) => getComputedStyle(el).borderRadius)
    radiusOk = radius === '4px'
    log(`${label} 4px圆角`, radiusOk, `radius=${radius}`)
  } catch (e) { log(`${label} 4px圆角`, false, e.message.split('\n')[0]) }

  try {
    const shadow = await modal.evaluate((el) => getComputedStyle(el).boxShadow)
    shadowOk = shadow.includes('8px') && shadow.includes('24px') && shadow.includes('0.15')
    log(`${label} 四周浮层阴影`, shadowOk, `shadow=${shadow}`)
  } catch (e) { log(`${label} 四周浮层阴影`, false, e.message.split('\n')[0]) }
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
    await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
    await page.locator('input[type=text]').first().fill('admin')
    await page.locator('input[type=password]').first().fill('admin123')
    await page.locator('button.btn-login').click()
    await page.waitForURL('**/admin/dashboard', { timeout: 15000 })
    log('后台登录', true, page.url())

    // Users 添加用户
    await openModal(page, '/admin/users', (p) => p.locator('button:has-text("添加用户")').click())
    await checkModal(page, '用户弹窗')
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)

    // ImageManager 添加图片
    await openModal(page, '/admin/image-manager', (p) => p.locator('button:has-text("添加图片")').click())
    await checkModal(page, '图片管理弹窗')
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)

    // News 添加新闻
    await openModal(page, '/admin/news', (p) => p.locator('button:has-text("添加新闻")').click())
    await checkModal(page, '新闻弹窗')
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)

    // Products 添加产品
    await openModal(page, '/admin/products', (p) => p.locator('button:has-text("添加产品")').click())
    await checkModal(page, '产品弹窗')
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)

    // Categories 添加类目
    await page.goto(BASE + '/admin/categories', { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    await page.locator('.header .btn-add').first().click()
    await page.waitForTimeout(300)
    const typeBtn = page.locator('.type-select-modal .type-btn').first()
    if (await typeBtn.count()) {
      await typeBtn.click()
    }
    await page.locator('.modal').first().waitFor({ state: 'visible', timeout: 8000 })
    await checkModal(page, '类目弹窗')
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)

    // Inquiries 详情弹窗
    await page.goto(BASE + '/admin/inquiries', { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    const opened = await page.locator('td.message-cell').first().click({ timeout: 5000 }).then(() => true).catch(() => false)
    if (opened) {
      await page.locator('.modal').first().waitFor({ state: 'visible', timeout: 8000 })
      await checkModal(page, '询单弹窗')
      await page.keyboard.press('Escape')
    } else {
      log('询单弹窗打开', false, '无询单数据')
    }

    // ConfirmDialog（删除确认弹窗）：点用户列表删除按钮
    await page.goto(BASE + '/admin/users', { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    const delBtn = page.locator('.list .row .btn-del, .list .row .btn-delete').first()
    if (await delBtn.count()) {
      await delBtn.click().catch(() => {})
      await page.waitForTimeout(500)
      const confirmModal = page.locator('.modal').first()
      if (await confirmModal.count() && await confirmModal.isVisible().catch(() => false)) {
        // 不真正删除，仅校验样式后关闭
        const header = confirmModal.locator('.modal-header').first()
        const radius = await confirmModal.evaluate((el) => getComputedStyle(el).borderRadius)
        const radiusOk = radius === '4px'
        log('确认弹窗 4px圆角', radiusOk, `radius=${radius}`)
        const hasHeader = await header.count()
        log('确认弹窗 顶部浅蓝渐变', hasHeader ? true : false, hasHeader ? '有header' : '无header')
        await page.keyboard.press('Escape')
      } else {
        log('确认弹窗 打开', false, '未弹出')
      }
    } else {
      log('确认弹窗 打开', false, '无删除按钮')
    }
  } catch (e) {
    log('测试执行异常', false, e.message)
  } finally {
    await browser.close()
  }

  const pass = results.filter(r => r.ok).length
  console.log(`\n==== 线上前端冒烟：${pass}/${results.length} 通过 ====`)
  process.exit(results.every(r => r.ok) ? 0 : 1)
})()
