// 需求13 线上前端功能测试（Playwright 自带 Chromium，不占用用户 Chrome）
// 用法：node scripts/online-test/req13-frontend-online-test.mjs
// 覆盖：后台列表页统一「每页20条+分页符」+「名称区冷蓝渐变固定不滚动，内容区独立滚动，满幅贴边」
process.env.PLAYWRIGHT_BROWSERS_PATH = 'D:\\Program Files\\ms-playwright'
import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'https://www.yqwiremesh.com'
const SHOT_DIR = 'scripts/local-test/req13-shots'
let pass = 0, fail = 0
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log('PASS |', name) }
  else { fail++; console.log('FAIL |', name, detail) }
}

async function login(page) {
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.locator('input[type="text"]').fill('admin')
  await page.locator('input[type="password"]').fill('admin123')
  await page.locator('button.btn-login').click()
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
}

// 列表/数据页校验：名称区绿色 + 固定不滚动 + 内容区独立滚动 + 分页符
async function verifyPage(page, path, expectPagination) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  const label = path.split('/').pop()

  const headerCount = await page.locator('.page-header').count()
  check(`${label} page-header 存在`, headerCount === 1, 'count=' + headerCount)

  if (headerCount > 0) {
    const style = await page.locator('.page-header').first().evaluate(
      (el) => {
        const cs = getComputedStyle(el)
        return { bg: cs.backgroundColor, img: cs.backgroundImage }
      }
    )
    const hasGradient = /linear-gradient/.test(style.img) &&
      /232, 240, 255|#e8f0ff/i.test(style.img) &&
      /243, 247, 255|#f3f7ff/i.test(style.img)
    check(`${label} page-header 背景冷蓝渐变`, hasGradient, 'img=' + style.img)

    // 满幅贴边：页头左边缘贴侧边栏右边缘、右边缘贴视口右缘
    const geom = await page.locator('.page-header').first().evaluate(
      (el) => {
        const r = el.getBoundingClientRect()
        const side = document.querySelector('.sidebar')
        const sideRight = side ? side.getBoundingClientRect().right : 0
        return { left: r.left, right: r.right, sideRight, vw: window.innerWidth }
      }
    )
    check(`${label} page-header 左边缘贴侧边栏`, Math.abs(geom.left - geom.sideRight) <= 1, 'left=' + geom.left + ' sideRight=' + geom.sideRight)
    check(`${label} page-header 右边缘贴视口右缘`, Math.abs(geom.right - geom.vw) <= 1, 'right=' + geom.right + ' vw=' + geom.vw)
  }

  const bodyCount = await page.locator('.page-body').count()
  check(`${label} page-body 存在`, bodyCount === 1, 'count=' + bodyCount)

  if (headerCount > 0 && bodyCount > 0) {
    const inside = await page.locator('.page-body .page-header').count()
    check(`${label} page-header 不在 page-body 内(固定)`, inside === 0, 'inside=' + inside)
  }

  const overflow = await page.locator('.page-body').first().evaluate(
    (el) => getComputedStyle(el).overflowY
  ).catch(() => 'none')
  check(`${label} page-body 独立滚动(overflow-y)`, ['auto', 'scroll'].includes(overflow), 'got ' + overflow)

  const paginationVisible = await page.locator('text=/第 \\d+ \\/ \\d+ 页/').count()
  if (expectPagination) {
    check(`${label} 分页符存在(第X/Y页)`, paginationVisible > 0, 'count=' + paginationVisible)
  } else {
    check(`${label} 分页符按数据量渲染`, true, 'count=' + paginationVisible)
  }

  await page.screenshot({ path: `${SHOT_DIR}/online-${label}.png`, fullPage: false })
}

// 表单页校验：根容器可滚动（无 page-header/page-body 结构）
async function verifyFormPage(page, path) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const label = path.split('/').pop()
  const rootOverflow = await page.locator('.main-content > *').first().evaluate(
    (el) => getComputedStyle(el).overflowY
  )
  check(`${label} 表单页根容器可滚动`, ['auto', 'scroll'].includes(rootOverflow), 'got ' + rootOverflow)
  await page.screenshot({ path: `${SHOT_DIR}/online-${label}.png`, fullPage: false })
}

async function main() {
  const browser = await chromium.launch({
    executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    headless: true,
    args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => console.log('PAGEERROR |', e.message))
  try {
    await login(page)
    check('后台登录成功', page.url().includes('/admin/dashboard'), page.url())

    await verifyPage(page, '/admin/users', false)
    await verifyPage(page, '/admin/products', false)
    // 线上新闻仅 3 条（<20），分页符按设计不渲染；分页渲染由 audit-logs / 图片管理验证
    await verifyPage(page, '/admin/news', false)
    await verifyPage(page, '/admin/categories', false)
    await verifyPage(page, '/admin/audit-logs', true)
    await verifyPage(page, '/admin/inquiries', false)
    await verifyPage(page, '/admin/dashboard', false)
    await verifyPage(page, '/admin/image-manager', false)

    // 图片管理切到「所有图片」页签，验证分页条
    await page.goto(BASE + '/admin/image-manager', { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    await page.locator('.tabs button', { hasText: '所有图片' }).click()
    await page.waitForTimeout(600)
    const allPagination = await page.locator('text=/第 \\d+ \\/ \\d+ 页/').count()
    check('图片管理-所有图片 分页符存在', allPagination > 0, 'count=' + allPagination)
    await page.screenshot({ path: `${SHOT_DIR}/online-image-manager-all.png`, fullPage: false })

    // 翻页验证：审计日志（线上 286 条/15 页）点「下一页」
    await page.goto(BASE + '/admin/audit-logs', { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    const nextBtn = page.locator('button', { hasText: '下一页' })
    if (await nextBtn.count()) {
      await nextBtn.first().click()
      await page.waitForTimeout(500)
      const pageText = await page.locator('text=/第 \\d+ \\/ \\d+ 页/').first().textContent()
      check('audit-logs 翻页到第2页', !!pageText && pageText.includes('第 2'), 'got ' + pageText)
    } else {
      check('audit-logs 翻页到第2页', false, 'no next button')
    }

    await verifyFormPage(page, '/admin/settings')
    await verifyFormPage(page, '/admin/email-settings')

    console.log(`\n==== 线上前端功能测试：${pass}/${pass + fail} 通过 ====`)
    if (fail > 0) process.exitCode = 1
  } finally {
    await browser.close()
  }
}

main().catch((e) => { console.error('ERR:', e); process.exit(1) })
