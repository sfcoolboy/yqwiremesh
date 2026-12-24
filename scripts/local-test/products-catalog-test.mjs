import { createRequire } from 'node:module'
const req = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = req('playwright')
const UI = process.env.SITE_BASE || 'http://localhost:5174'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
let pass = 0, fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(UI + '/products', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('左侧分类树 3 组', await page.locator('.catalog-group').count() === 3)
  check('旧顶部分类按钮已移除', await page.locator('.yq-tabs').count() === 0)
  check('全部产品卡片', await page.locator('.catalog-grid .yq-product-card').count() === 6)
  check('单页也显示分页', (await page.locator('.pg-info').innerText()).includes('Page 1 / 1'))
  const boxes = await page.locator('.catalog-grid .yq-product-card').evaluateAll((els) => els.slice(0, 4).map((e) => ({ x: Math.round(e.getBoundingClientRect().x), y: Math.round(e.getBoundingClientRect().y), w: Math.round(e.getBoundingClientRect().width) })))
  check('产品卡 3 列', new Set(boxes.map((b) => b.x)).size === 3, JSON.stringify(boxes))
  const thumb = await page.locator('.catalog-grid .yq-product-card .thumb').first().boundingBox()
  check('产品图 4:3', thumb && Math.abs(thumb.width / thumb.height - 4 / 3) < 0.03, thumb ? (thumb.width / thumb.height).toFixed(2) : 'none')
  check('产品图白底', await page.locator('.catalog-grid .yq-product-card .thumb').first().evaluate((e) => getComputedStyle(e).backgroundColor) === 'rgb(255, 255, 255)')
  const matte = await page.locator('.catalog-grid .yq-product-card .thumb').first().evaluate((t) => {
    const img = t.querySelector('img')
    const tb = t.getBoundingClientRect()
    const ib = img ? img.getBoundingClientRect() : null
    return { pad: getComputedStyle(t).padding, thumb: Math.round(tb.width), img: ib ? Math.round(ib.width) : 0 }
  })
  check('产品图白色内衬 10px', matte.pad === '10px' && matte.thumb - matte.img === 20, JSON.stringify(matte))
  check('产品页 H1 37px', await page.locator('.products-subhead .sub-title').first().evaluate((e) => getComputedStyle(e).fontSize) === '37px')
  const cardStyle = await page.locator('.catalog-grid .yq-product-card').first().evaluate((el) => {
    const cs = getComputedStyle(el)
    const inner = el.querySelector('.product-card-inner')
    const name = el.querySelector('.name')
    const more = el.querySelector('.more')
    return {
      pad: cs.padding,
      bg: cs.backgroundColor,
      innerBg: inner ? getComputedStyle(inner).backgroundColor : '',
      innerPad: inner ? getComputedStyle(inner).padding : '',
      nameColor: name ? getComputedStyle(name).color : '',
      nameSize: name ? getComputedStyle(name).fontSize : '',
      nameWeight: name ? getComputedStyle(name).fontWeight : '',
      nameLine: name ? getComputedStyle(name).lineHeight : '',
      moreColor: more ? getComputedStyle(more).color : '',
    }
  })
  check('卡片外观对齐竞品', cardStyle.pad === '9px' && cardStyle.bg === 'rgb(246, 246, 246)' && cardStyle.innerBg === 'rgba(0, 0, 0, 0)' && cardStyle.innerPad === '0px' && cardStyle.nameColor === 'rgb(121, 121, 121)' && cardStyle.nameSize === '16px' && cardStyle.nameWeight === '400' && cardStyle.nameLine === '20px' && cardStyle.moreColor === 'rgb(255, 144, 85)', JSON.stringify(cardStyle))
  const layoutSpec = await page.evaluate(() => {
    const band = document.querySelector('.products-band').getBoundingClientRect()
    const side = document.querySelector('.catalog-sidebar').getBoundingClientRect()
    const card = document.querySelector('.yq-product-card').getBoundingClientRect()
    const title = document.querySelector('.catalog-title')
    const ts = getComputedStyle(title)
    return { band: Math.round(band.width), side: Math.round(side.width), card: Math.round(card.width), radius: ts.borderRadius, titleBg: ts.backgroundColor, titleLine: ts.lineHeight, titleAlign: ts.textAlign }
  })
  check('1920 容器/侧栏/卡片尺寸', layoutSpec.band === 1464 && layoutSpec.side === 396 && layoutSpec.card === 307, JSON.stringify(layoutSpec))
  check('侧栏标题圆角色值', layoutSpec.radius === '10px' && layoutSpec.titleBg === 'rgb(255, 144, 85)' && layoutSpec.titleLine === '54px' && (layoutSpec.titleAlign === 'start' || layoutSpec.titleAlign === 'left'), JSON.stringify(layoutSpec))
  await page.screenshot({ path: OUT + '/products-catalog-all.png' })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const w1440 = await page.evaluate(() => {
    const side = document.querySelector('.catalog-sidebar').getBoundingClientRect()
    const card = document.querySelector('.yq-product-card').getBoundingClientRect()
    const layout = getComputedStyle(document.querySelector('.catalog-layout'))
    return { side: Math.round(side.width), card: Math.round(card.width), gap: layout.columnGap }
  })
  check('1440 卡片宽约267/侧栏300', w1440.side === 300 && Math.abs(w1440.card - 267) <= 2 && w1440.gap === '20px', JSON.stringify(w1440))
  await page.screenshot({ path: OUT + '/products-catalog-1440.png' })
  await page.setViewportSize({ width: 1920, height: 1080 })

  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.locator('.nav-link:has-text("Steel Member")').first().click()
  await page.waitForTimeout(1000)
  check('顶部组点击进入产品列表', page.url().includes('/products?group=steel-member'), page.url())
  check('组页面标题', (await page.locator('h1').first().innerText()).includes('Steel Member'))
  check('组页面筛选 3 个产品', await page.locator('.catalog-grid .yq-product-card').count() === 3)
  check('对应左侧组展开高亮', (await page.locator('.catalog-group-head.active').innerText()).includes('Steel Member'))
  await page.screenshot({ path: OUT + '/products-catalog-steel-member.png' })

  await page.goto(UI + '/products/steel-grating', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('分类页当前项高亮', (await page.locator('.catalog-link.active').innerText()).includes('Steel Grating'))
  check('分类页祖组高亮', (await page.locator('.catalog-group-head.active').innerText()).includes('Steel Member'))
  check('分类页产品 3 个', await page.locator('.catalog-grid .yq-product-card').count() === 3)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  check('移动端分类折叠头', await page.locator('.catalog-mobile-head').isVisible())
  check('移动端分类默认收起', !(await page.locator('.catalog-sidebar-body').isVisible()))
  await page.click('.catalog-mobile-head')
  await page.waitForTimeout(300)
  check('移动端分类可展开', await page.locator('.catalog-sidebar-body').isVisible())
  check('移动端无横滚', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/products-catalog-390.png' })
  check('产品页无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message); fail++; failures.push('exception: ' + err.message)
} finally { await browser.close() }
console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) { console.log('FAILED: ' + failures.join('; ')); process.exitCode = 1 }
