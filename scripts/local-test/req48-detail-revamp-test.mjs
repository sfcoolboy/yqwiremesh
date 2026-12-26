import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5177'
const API = process.env.API_BASE || 'http://localhost:8083/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})).json()
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path, options = {}) => {
  const response = await fetch(API + path, { ...options, headers: { ...headers, ...(options.headers || {}) } })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const stamp = String(Date.now()).slice(-6)
const products = (await api('/products/admin/list')).body || []
const allFactory = (await api('/admin/factory-images/all')).body || []
const pool = [...new Set([...products.map((p) => p.imageUrl), ...allFactory.map((i) => i.url)].filter(Boolean))]
const images = pool.slice(0, 4)
const categories = (await api('/categories/admin/list/PRODUCT')).body || []
const category = categories.find((item) => item.parentId === null || item.parentId === 0) || categories[0]
check('素材图片 ≥4 张', images.length >= 4, String(images.length))

const gallery = JSON.stringify(images.slice(1, 4))
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: 'REQ48 详情测试 ' + stamp,
    status: 'PUBLISHED',
    categoryId: category.id,
    sort: 999,
    description: 'detail revamp test',
    imageUrl: images[0],
    galleryImages: gallery,
    keyFeatures: JSON.stringify(['Feature one for test', 'Feature two for test', 'Feature three for test']),
    specs: '[]',
    contentHtml: '<p>Detail body for test</p>',
    contentSections: ''
  })
})
const productId = created.body?.id
const slug = created.body?.slug
check('创建临时产品（主图+3 附图）', Boolean(productId), String(created.status))

const heroCreated = await api('/admin/factory-images', {
  method: 'POST',
  body: JSON.stringify({ type: 'page-hero', page: 'products', imageUrl: images[0], caption: 'REQ48 hero', sort: 0 })
})
const heroId = heroCreated.body?.id
check('创建产品页顶部大图', Boolean(heroId), String(heroCreated.status))

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push(message.text()) })

const detailUrl = BASE + '/products/' + category.slug + '/' + slug
try {
  await page.goto(detailUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.detail-top', { timeout: 20000 })
  await page.waitForTimeout(600)

  const hero = page.locator('.detail-hero img')
  const heroBox = await hero.count() ? await hero.boundingBox() : null
  check('详情页顶部大图显示', Boolean(heroBox), heroBox ? `${Math.round(heroBox.width)}x${Math.round(heroBox.height)}` : 'none')
  check('hero 宽度=视口 1440', heroBox ? Math.abs(heroBox.width - 1440) <= 2 : false, heroBox ? String(Math.round(heroBox.width)) : 'none')
  check('hero 高度 360', heroBox ? Math.abs(heroBox.height - 360) <= 2 : false, heroBox ? String(Math.round(heroBox.height)) : 'none')

  const galleryStyle = await page.locator('.gallery').evaluate((el) => getComputedStyle(el))
  check('图库外框 1px #D0D0D0', galleryStyle.borderTopWidth === '1px' && galleryStyle.borderTopColor === 'rgb(208, 208, 208)', galleryStyle.borderTop)
  const mainBox = await page.locator('.main-img').boundingBox()
  check('主图 1:1', mainBox ? Math.abs(mainBox.width - mainBox.height) <= 2 : false, mainBox ? `${Math.round(mainBox.width)}x${Math.round(mainBox.height)}` : 'none')

  const thumbs = page.locator('.gallery-thumbs button')
  check('缩略图 4 张', (await thumbs.count()) === 4, String(await thumbs.count()))
  const galleryBox = await page.locator('.gallery').boundingBox()
  const thumbBox = await thumbs.first().boundingBox()
  check('缩略图左对齐留 10px', thumbBox && galleryBox ? Math.abs((thumbBox.x - galleryBox.x) - 10 - 1) <= 2 : false, thumbBox && galleryBox ? String(Math.round(thumbBox.x - galleryBox.x)) : 'none')
  check('缩略图 85×85 外框 87', thumbBox ? Math.abs(thumbBox.width - 87) <= 2 && Math.abs(thumbBox.height - 87) <= 2 : false, thumbBox ? `${Math.round(thumbBox.width)}x${Math.round(thumbBox.height)}` : 'none')
  const activeBorder = await page.locator('.gallery-thumbs button.active').evaluate((el) => getComputedStyle(el).borderTopColor)
  check('当前缩略图蓝框', activeBorder === 'rgb(0, 162, 233)', activeBorder)

  await page.locator('.main-img').hover()
  await page.waitForTimeout(300)
  const lens = page.locator('.zoom-lens')
  const win = page.locator('.zoom-window')
  check('hover 出现放大镜', (await lens.count()) === 1)
  check('hover 出现放大窗', (await win.count()) === 1)
  if (await win.count()) {
    const winStyle = await win.evaluate((el) => getComputedStyle(el))
    check('放大窗背景已放大', winStyle.backgroundSize !== 'auto' && winStyle.backgroundSize !== '', winStyle.backgroundSize)
  }
  await page.locator('.main-img').click({ position: { x: 5, y: 5 } })
  await page.mouse.move(10, 10)
  await page.waitForTimeout(200)
  check('移出后放大窗隐藏', (await page.locator('.zoom-window').count()) === 0)

  const infoBox = await page.locator('.info').boundingBox()
  const ctaBox = await page.locator('.contact-btn').boundingBox()
  check('Contact 与描述列等宽', infoBox && ctaBox ? Math.abs(infoBox.width - ctaBox.width) <= 1 : false, infoBox && ctaBox ? `${Math.round(infoBox.width)}/${Math.round(ctaBox.width)}` : 'none')
  check('Contact 高 44', ctaBox ? Math.abs(ctaBox.height - 44) <= 1 : false, ctaBox ? String(Math.round(ctaBox.height)) : 'none')
  const h1Size = await page.locator('.info h1').evaluate((el) => getComputedStyle(el).fontSize)
  check('标题 45px', h1Size === '45px', h1Size)
  check('卖点单列 3 条', (await page.locator('.feature-list li').count()) === 3)
  const featureColor = await page.locator('.feature-list li').first().evaluate((el) => getComputedStyle(el).color)
  check('卖点黑色（无橙框）', featureColor === 'rgb(0, 0, 0)', featureColor)

  const allImages = (await api('/admin/factory-images/all')).body || []
  const galleryUrls = images.slice(1, 4)
  const usedGallery = galleryUrls.filter((url) => {
    const filename = url.split('/').pop()
    const item = allImages.find((image) => String(image.url || '').includes(filename))
    return item && item.used === true
  })
  check('附图 3/3 标记引用', usedGallery.length === 3, `${usedGallery.length}/3`)

  await page.screenshot({ path: 'docs/ours-ref/req48-detail-1440.png', clip: { x: 0, y: 0, width: 1440, height: 1000 } })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.detail-top', { timeout: 20000 })
  await page.locator('.main-img').hover()
  await page.waitForTimeout(200)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check('390 无横向溢出', overflow <= 1, String(overflow))
  check('390 不出现放大窗', (await page.locator('.zoom-window').count()) === 0)
  await page.screenshot({ path: 'docs/ours-ref/req48-detail-390.png', clip: { x: 0, y: 0, width: 390, height: 844 } })
  check('无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
  if (productId) await api('/products/' + productId, { method: 'DELETE' })
  if (heroId) await api('/admin/factory-images/' + heroId, { method: 'DELETE' })
  const left = (await api('/products/admin/list')).body || []
  check('临时产品已清理', !left.some((item) => item.id === productId))
  console.log(`\n==== 详情改版: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}





