import { createRequire } from 'node:module'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.YQ_UI_BASE || 'http://localhost:5190'
const API = process.env.YQ_API_BASE || 'http://localhost:8086/api'
const MYSQL_BIN = 'D:/Program Files/MySQL/MySQL Server 8.0/bin'
const mysql = (sql) => execFileSync(path.join(MYSQL_BIN, 'mysql.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals', '-N', '-B', '-e', sql],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, encoding: 'utf8' })

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log('PASS ' + name + (extra ? ' ' + extra : '')) }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (extra ? ' ' + extra : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token }
const HJ = { ...H, 'Content-Type': 'application/json' }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...HJ, ...(o.headers || {}) } })
  const t = await r.text()
  let body = null
  try { body = t ? JSON.parse(t) : null } catch {}
  return { status: r.status, body }
}

const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const cat = cats.find((c) => c.slug === 'steel-grating')
const products = (await api('/products/admin/list')).body || []
const sameCat = products.filter((p) => p.categoryId === cat.id && p.status === 'PUBLISHED')
const otherCatProduct = products.find((p) => p.categoryId !== cat.id && p.status === 'PUBLISHED')
if (!cat || sameCat.length < 2 || !otherCatProduct) {
  console.log('FAIL 缺少测试所需分类/产品', JSON.stringify({ cat: cat?.id, same: sameCat.length }))
  process.exit(1)
}
const primary = sameCat[0]
const secondary = sameCat[1]
const detailPath = (p) => `/products/${p.categorySlug || cat.slug}/${p.slug}`
const original = (await api('/admin/categories/' + cat.id + '/detail-config')).body

const tmp = 'C:/Users/Administrator/AppData/Local/Temp/deveco'
mkdirSync(tmp, { recursive: true })
const pngPath = tmp + '/cfg-ui.png'
writeFileSync(pngPath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'))

const stamp = Date.now().toString().slice(-6)
const SALES = 'cfg_sales_' + stamp
let salesId = null
let browser

try {
  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
  const row = page.locator('tr', { hasText: primary.name }).first()
  await row.getByRole('button', { name: '详情配置' }).click()
  await page.waitForURL('**/admin/categories/' + cat.id + '/detail-config', { timeout: 20000 })
  check('产品行详情配置跳转到分类配置页', page.url().includes('/admin/categories/' + cat.id + '/detail-config'))

  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: '添加工艺步骤' }).click()
  const processCards = page.locator('.cfg-grid:not(.is-two) .cfg-card')
  check('工艺可添加 6 项', await processCards.count() === 6, String(await processCards.count()))
  check('第 7 项按钮禁用', await page.getByRole('button', { name: '添加工艺步骤' }).isDisabled())

  for (let i = 0; i < 6; i++) {
    const card = processCards.nth(i)
    await card.locator('.image-file-input').setInputFiles(pngPath)
    await page.waitForTimeout(250)
    await card.locator('input.a-input').fill('Process Step ' + (i + 1))
    await card.locator('textarea').fill(i < 2 ? 'Process detail ' + (i + 1) : '')
  }

  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: '添加包装项' }).click()
  const packingCards = page.locator('.cfg-grid.is-two .cfg-card')
  check('包装可添加 6 项', await packingCards.count() === 6, String(await packingCards.count()))
  for (let i = 0; i < 6; i++) {
    const card = packingCards.nth(i)
    await card.locator('.image-file-input').setInputFiles(pngPath)
    await page.waitForTimeout(250)
    await card.locator('input.a-input').fill('Packing Item ' + (i + 1))
    await card.locator('textarea').fill('Packing detail ' + (i + 1))
  }

  for (let i = 0; i < 10; i++) await page.getByRole('button', { name: '添加问答' }).click()
  const faqCards = page.locator('.cfg-faq')
  check('安装问答可添加 10 条', await faqCards.count() === 10, String(await faqCards.count()))
  for (let i = 0; i < 10; i++) {
    const card = faqCards.nth(i)
    await card.locator('input.a-input').fill('Installation Q ' + (i + 1) + '?')
    await card.locator('textarea').fill('Answer line 1 for Q' + (i + 1) + '\nAnswer line 2')
  }
  check('第 11 条问答按钮禁用', await page.getByRole('button', { name: '添加问答' }).isDisabled())

  await page.getByRole('button', { name: '保存配置' }).click()
  await page.waitForTimeout(1500)
  check('保存成功提示', (await page.locator('.a-success-text').innerText()).includes('2–10 分钟'))

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  check('刷新后工艺 6 项', await page.locator('.cfg-grid:not(.is-two) .cfg-card').count() === 6)
  check('刷新后包装 6 项', await page.locator('.cfg-grid.is-two .cfg-card').count() === 6)
  check('刷新后问答 10 条', await page.locator('.cfg-faq').count() === 10)

  const publicPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await publicPage.goto(BASE + detailPath(primary), { waitUntil: 'domcontentloaded' })
  await publicPage.waitForSelector('.process-section', { timeout: 20000 })
  check('前台工艺 6 项', await publicPage.locator('.process-card').count() === 6)
  check('前台包装 6 项', await publicPage.locator('.packing-card').count() === 6)
  check('前台安装问答 10 条', await publicPage.locator('.installation-item').count() === 10)
  const processCols = await publicPage.locator('.process-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  check('工艺桌面 3 列', processCols === 3, String(processCols))
  const packingCols = await publicPage.locator('.packing-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  check('包装桌面 2 列', packingCols === 2, String(packingCols))
  check('安装问答为静态展开（无 details）', await publicPage.locator('.installation-section details').count() === 0)

  await publicPage.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img'))
    return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
  }, null, { timeout: 15000 })
  const visual = await publicPage.evaluate(() => {
    const imgStats = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img')).map((img) => {
      const rect = img.getBoundingClientRect()
      return {
        ratioDiff: rect.height ? Math.abs(rect.width / rect.height - img.naturalWidth / img.naturalHeight) : 1,
        objectFit: getComputedStyle(img).objectFit,
      }
    })
    const banner = document.querySelector('.module-banner')
    const bannerTitle = banner?.querySelector('h2')
    const faqTitle = document.querySelector('.installation-section .module-title')
    const badge = document.querySelector('.q-badge')
    const question = document.querySelector('.installation-q')
    const answer = document.querySelector('.installation-a')
    const items = document.querySelectorAll('.installation-item')
    const newsTitle = document.querySelector('.related-news .module-title')
    const newsGrid = document.querySelector('.related-news-grid')
    const newsCard = document.querySelector('.related-news-card')
    const newsH3 = newsCard?.querySelector('h3')
    return {
      imgStats,
      bannerCount: document.querySelectorAll('.module-banner').length,
      bannerHeight: banner ? banner.getBoundingClientRect().height : 0,
      bannerBg: banner ? getComputedStyle(banner).backgroundImage : '',
      bannerTitleSize: bannerTitle ? getComputedStyle(bannerTitle).fontSize : '',
      bannerTitleColor: bannerTitle ? getComputedStyle(bannerTitle).color : '',
      faqTitleSize: faqTitle ? getComputedStyle(faqTitle).fontSize : '',
      faqTitleAlign: faqTitle ? getComputedStyle(faqTitle).textAlign : '',
      faqTitleMargin: faqTitle ? getComputedStyle(faqTitle).marginBottom : '',
      badgeW: badge ? badge.getBoundingClientRect().width : 0,
      badgeH: badge ? badge.getBoundingClientRect().height : 0,
      badgeSize: badge ? getComputedStyle(badge).fontSize : '',
      questionSize: question ? getComputedStyle(question).fontSize : '',
      questionColor: question ? getComputedStyle(question).color : '',
      answerBg: answer ? getComputedStyle(answer).backgroundColor : '',
      answerSize: answer ? getComputedStyle(answer).fontSize : '',
      answerPadTop: answer ? getComputedStyle(answer).paddingTop : '',
      answerPadLeft: answer ? getComputedStyle(answer).paddingLeft : '',
      secondItemMargin: items[1] ? getComputedStyle(items[1]).marginTop : '',
      newsTitleSize: newsTitle ? getComputedStyle(newsTitle).fontSize : '',
      newsCols: newsGrid ? getComputedStyle(newsGrid).gridTemplateColumns.split(' ').length : 0,
      newsWidthRatio: newsGrid && newsCard ? newsCard.getBoundingClientRect().width / newsGrid.getBoundingClientRect().width : 0,
      newsH3Size: newsH3 ? getComputedStyle(newsH3).fontSize : '',
      newsH3Align: newsH3 ? getComputedStyle(newsH3).textAlign : '',
      newsDateCount: document.querySelectorAll('.related-news-date').length,
      newsSectionText: document.querySelector('.related-news')?.textContent || '',
      oldHeadCount: document.querySelectorAll('.process-section .yq-section-head, .packing-section .yq-section-head, .installation-section .yq-section-head, .related-news .yq-section-head').length,
    }
  })
  check('模块图片全部加载且按原图比例完整展示', visual.imgStats.length === 12 && visual.imgStats.every((s) => s.ratioDiff < 0.02 && s.objectFit !== 'cover'), JSON.stringify(visual.imgStats.slice(0, 2)))
  check('工艺/包装蓝色横幅样式', visual.bannerCount === 2 && Math.abs(visual.bannerHeight - 68) <= 1 && visual.bannerBg.includes('title-bar-bg.png') && !visual.bannerBg.includes('linear-gradient') && visual.bannerTitleSize === '34px' && visual.bannerTitleColor === 'rgb(255, 255, 255)', JSON.stringify({ h: visual.bannerHeight, size: visual.bannerTitleSize, bg: visual.bannerBg.slice(0, 80) }))
  check('Installation Keynotes 竞品标题与 FAQ 样式', visual.faqTitleSize === '48px' && visual.faqTitleAlign === 'center' && visual.faqTitleMargin === '50px' && visual.badgeW === 68 && visual.badgeH === 68 && visual.badgeSize === '35px' && visual.questionSize === '26px' && visual.questionColor === 'rgb(0, 162, 233)', JSON.stringify({ title: visual.faqTitleSize, badge: visual.badgeW, q: visual.questionSize }))
  check('Installation Keynotes 白色答案盒与条目间距', visual.answerBg === 'rgb(255, 255, 255)' && visual.answerSize === '18px' && visual.answerPadTop === '15px' && visual.answerPadLeft === '25px' && visual.secondItemMargin === '35px', JSON.stringify({ bg: visual.answerBg, pad: visual.answerPadLeft, gap: visual.secondItemMargin }))
  check('Related News 上图下文双列大卡且无日期/News ›', visual.newsCols === 2 && Math.abs(visual.newsWidthRatio - 0.49) <= 0.02 && visual.newsTitleSize === '48px' && visual.newsH3Size === '26px' && visual.newsH3Align === 'center' && visual.newsDateCount === 0 && !visual.newsSectionText.includes('News ›'), JSON.stringify({ cols: visual.newsCols, ratio: visual.newsWidthRatio.toFixed(3), h3: visual.newsH3Size }))
  check('详情模块不再使用 yq-section-head', visual.oldHeadCount === 0)
  await publicPage.evaluate(() => document.fonts.ready)
  const followup = await publicPage.evaluate(() => {
    const related = document.querySelector('.related')
    const relTitle = related?.querySelector('.module-title')
    const faqTitle = document.querySelector('.installation-section .module-title')
    const prodName = related?.querySelector('.yq-product-card .name')
    const banner = document.querySelector('.module-banner')
    const container = document.querySelector('.yq-container')
    const packH3 = document.querySelector('.packing-card h3')
    const packP = document.querySelector('.packing-card p')
    const installation = document.querySelector('.installation-section')
    const installationInner = document.querySelector('.installation-inner')
    const cStyle = container ? getComputedStyle(container) : null
    const iStyle = installation ? getComputedStyle(installation) : null
    const innerStyle = installationInner ? getComputedStyle(installationInner) : null
    const containerContentW = container && cStyle ? container.getBoundingClientRect().width - parseFloat(cStyle.paddingLeft) - parseFloat(cStyle.paddingRight) : 0
    const containerContentLeft = container && cStyle ? container.getBoundingClientRect().left + parseFloat(cStyle.paddingLeft) : 0
    const innerContentLeft = installationInner && innerStyle ? installationInner.getBoundingClientRect().left + parseFloat(innerStyle.paddingLeft) : 0
    const pickFont = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const s = getComputedStyle(el)
      return { ff: s.fontFamily, fw: s.fontWeight, fs: s.fontSize }
    }
    const bad = []
    document.querySelectorAll('body *').forEach((el) => {
      if (['SCRIPT', 'STYLE', 'TITLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) return
      if (el.children.length > 0 || !el.textContent.trim()) return
      const s = getComputedStyle(el)
      if (!s.fontFamily.includes('MontserratDetail')) bad.push({ tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '', text: el.textContent.trim().slice(0, 30), ff: s.fontFamily })
    })
    return {
      relatedBorderTop: related ? getComputedStyle(related).borderTopStyle : '',
      relatedBorderWidth: related ? getComputedStyle(related).borderTopWidth : '',
      relTitle: relTitle ? { fs: getComputedStyle(relTitle).fontSize, fw: getComputedStyle(relTitle).fontWeight, ta: getComputedStyle(relTitle).textAlign, mb: getComputedStyle(relTitle).marginBottom } : null,
      faqTitle: faqTitle ? { fs: getComputedStyle(faqTitle).fontSize, fw: getComputedStyle(faqTitle).fontWeight, ta: getComputedStyle(faqTitle).textAlign, mb: getComputedStyle(faqTitle).marginBottom } : null,
      relatedHasProductsLink: (related?.textContent || '').includes('Products ›'),
      prodName: prodName ? { fs: getComputedStyle(prodName).fontSize, fw: getComputedStyle(prodName).fontWeight, color: getComputedStyle(prodName).color } : null,
      bannerAfter: banner ? getComputedStyle(banner, '::after').content : '',
      bannerWidth: banner ? banner.getBoundingClientRect().width : 0,
      containerContentW,
      packH3Align: packH3 ? getComputedStyle(packH3).textAlign : '',
      packPAlign: packP ? getComputedStyle(packP).textAlign : '',
      specCount: document.querySelectorAll('.spec-section').length,
      overviewTitleCount: document.querySelectorAll('.product-content > h2').length,
      installationBg: iStyle ? iStyle.backgroundColor : '',
      installationPadTop: iStyle ? iStyle.paddingTop : '',
      installationPadBottom: iStyle ? iStyle.paddingBottom : '',
      installationWidth: installation ? installation.getBoundingClientRect().width : 0,
      viewportWidth: window.innerWidth,
      containerContentLeft,
      innerContentLeft,
      innerWidth: installationInner ? installationInner.getBoundingClientRect().width - parseFloat(innerStyle?.paddingLeft || '0') - parseFloat(innerStyle?.paddingRight || '0') : 0,
      fonts: [400, 500, 600, 700].map((w) => document.fonts.check(w + ' 16px MontserratDetail')),
      weights: {
        h1: pickFont('.info h1'),
        specH2: pickFont('.spec-section h2'),
        tableTh: pickFont('.spec-section .yq-table th'),
        moduleTitle: pickFont('.module-title'),
        faqQ: pickFont('.installation-q'),
        badge: pickFont('.q-badge'),
        answer: pickFont('.installation-a'),
        newsH3: pickFont('.related-news-card h3'),
        drawerCta: pickFont('.yq-float .float-cta span'),
      },
      badFonts: bad.slice(0, 10),
      badCount: bad.length,
    }
  })
  check('FAQ 与 Related Products 之间无分割线', followup.relatedBorderTop === 'none' && followup.relatedBorderWidth === '0px', JSON.stringify({ style: followup.relatedBorderTop, width: followup.relatedBorderWidth }))
  check('Related Products 标题与 FAQ 标题样式一致且居中', JSON.stringify(followup.relTitle) === JSON.stringify(followup.faqTitle) && followup.relTitle?.fs === '48px' && followup.relTitle?.fw === '600' && followup.relTitle?.ta === 'center' && followup.relTitle?.mb === '50px', JSON.stringify(followup.relTitle))
  check('Related Products 已移除 Products › 链接', followup.relatedHasProductsLink === false)
  check('Related Products 卡片标题同步竞品 21px/Medium', followup.prodName?.fs === '21px' && followup.prodName?.fw === '500' && followup.prodName?.color === 'rgb(51, 51, 51)', JSON.stringify(followup.prodName))
  check('标题横幅使用背景条且无旧斜切伪元素', followup.bannerAfter === 'none', followup.bannerAfter)
  check('标题背景条桌面宽度为内容区 60%', followup.containerContentW > 0 && Math.abs(followup.bannerWidth / followup.containerContentW - 0.6) <= 0.02, JSON.stringify({ banner: followup.bannerWidth, container: followup.containerContentW }))
  check('Packing 图片标题与说明居中对齐', followup.packH3Align === 'center' && followup.packPAlign === 'center', JSON.stringify({ h3: followup.packH3Align, p: followup.packPAlign }))
  check('Product Specifications 规格表已隐藏', followup.specCount === 0, String(followup.specCount))
  check('Product Overview 正文模块仅删除标题', followup.overviewTitleCount === 0, String(followup.overviewTitleCount))
  check('Installation Keynotes 通栏浅蓝背景且内容对齐容器', followup.installationBg === 'rgb(233, 241, 253)' && followup.installationPadTop === '56px' && followup.installationPadBottom === '56px' && Math.abs(followup.installationWidth - followup.viewportWidth) <= 2 && Math.abs(followup.innerContentLeft - followup.containerContentLeft) <= 1 && Math.abs(followup.innerWidth - followup.containerContentW) <= 1, JSON.stringify({ bg: followup.installationBg, w: followup.installationWidth, vw: followup.viewportWidth, pad: followup.installationPadTop, leftDiff: followup.innerContentLeft - followup.containerContentLeft, wDiff: followup.innerWidth - followup.containerContentW }))
  check('详情页字体统一为 MontserratDetail 且无 Arial/Times', followup.fonts.every(Boolean) && followup.badCount === 0, JSON.stringify({ fonts: followup.fonts, bad: followup.badFonts }))
  check('详情页关键元素字重映射', followup.weights.h1?.fw === '600' && followup.weights.specH2 === null && followup.weights.tableTh === null && followup.weights.moduleTitle?.fw === '600' && followup.weights.faqQ?.fw === '700' && followup.weights.badge?.fw === '400' && followup.weights.answer?.fw === '400' && followup.weights.newsH3?.fw === '500' && followup.weights.drawerCta?.ff?.includes('MontserratDetail'), JSON.stringify(followup.weights))
  const bp = {}
  for (const w of [1440, 1366, 1280, 390]) {
    await publicPage.setViewportSize({ width: w, height: 900 })
    await publicPage.waitForTimeout(150)
    bp[w] = await publicPage.evaluate(() => ({
      faq: getComputedStyle(document.querySelector('.installation-section .module-title')).fontSize,
      rel: getComputedStyle(document.querySelector('.related .module-title')).fontSize,
      name: getComputedStyle(document.querySelector('.related .yq-product-card .name')).fontSize,
    }))
  }
  check('标题/相关产品卡响应式断点与竞品一致', bp[1440].faq === '48px' && bp[1366].faq === '40px' && bp[1280].faq === '32px' && bp[390].faq === '24px' && bp[1366].rel === '40px' && bp[1280].rel === '32px' && bp[390].rel === '24px' && bp[1280].name === '21px' && bp[390].name === '18px', JSON.stringify(bp))
  await publicPage.setViewportSize({ width: 1440, height: 1000 })
  await publicPage.waitForTimeout(150)
  await publicPage.locator('.related').screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix-local-related-1440.png' })
  const pubCatsRes = await fetch(API + '/categories/list/PRODUCT?t=' + Date.now())
  check('分类公开接口禁止缓存', (pubCatsRes.headers.get('cache-control') || '').includes('no-store'), pubCatsRes.headers.get('cache-control') || '')
  for (const [name, sel] of [['process', '.process-section'], ['packing', '.packing-section'], ['installation', '.installation-section'], ['related-news', '.related-news']]) {
    await publicPage.locator(sel).screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix-local-' + name + '-1440.png' })
  }

  await publicPage.goto(BASE + detailPath(secondary), { waitUntil: 'domcontentloaded' })
  await publicPage.waitForSelector('.process-section', { timeout: 20000 })
  check('同分类第二个产品共享配置', await publicPage.locator('.process-card').count() === 6)

  await publicPage.goto(BASE + detailPath(otherCatProduct), { waitUntil: 'domcontentloaded' })
  await publicPage.waitForSelector('h1', { timeout: 20000 })
  check('其它分类不显示该配置', await publicPage.locator('.process-section').count() === 0)

  await publicPage.goto(BASE + detailPath(primary), { waitUntil: 'domcontentloaded' })
  await publicPage.waitForSelector('.related', { timeout: 20000 })
  const relatedCount = await publicPage.locator('.related .yq-product-card').count()
  check('相关产品 4 个', relatedCount === 4, String(relatedCount))
  const firstRelatedCat = await publicPage.locator('.related .yq-product-card').first().getAttribute('href')
  check('相关产品首个为同类目', String(firstRelatedCat).includes('/' + cat.slug + '/'), String(firstRelatedCat))
  check('相关新闻 2 条', await publicPage.locator('.related-news-card').count() === 2, String(await publicPage.locator('.related-news-card').count()))

  const orders = new Set()
  for (let i = 0; i < 6; i++) {
    await publicPage.reload({ waitUntil: 'domcontentloaded' })
    await publicPage.waitForSelector('.related .yq-product-card', { timeout: 20000 })
    await publicPage.waitForTimeout(250)
    const hrefs = await publicPage.locator('.related .yq-product-card').evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    orders.add(hrefs.join('|'))
  }
  check('相关产品每次加载顺序随机', orders.size > 1, String(orders.size))

  await publicPage.setViewportSize({ width: 390, height: 844 })
  await publicPage.reload({ waitUntil: 'domcontentloaded' })
  await publicPage.waitForSelector('.process-section', { timeout: 20000 })
  const geom = await publicPage.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    h1: document.querySelectorAll('h1').length,
    processCols: getComputedStyle(document.querySelector('.process-grid')).gridTemplateColumns.split(' ').length,
  }))
  check('390 无横滚且 H1=1', geom.scrollWidth <= geom.innerWidth + 1 && geom.h1 === 1, JSON.stringify(geom))
  check('390 工艺单列', geom.processCols === 1, String(geom.processCols))
  await publicPage.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img'))
    return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
  }, null, { timeout: 15000 })
  const mobile = await publicPage.evaluate(() => {
    const banner = document.querySelector('.module-banner')
    const title = document.querySelector('.module-banner h2')
    const faqTitle = document.querySelector('.installation-section .module-title')
    const badge = document.querySelector('.q-badge')
    const question = document.querySelector('.installation-q')
    const answer = document.querySelector('.installation-a')
    const newsGrid = document.querySelector('.related-news-grid')
    const installation = document.querySelector('.installation-section')
    const packH3 = document.querySelector('.packing-card h3')
    const packP = document.querySelector('.packing-card p')
    const container = document.querySelector('.yq-container')
    const bRect = banner ? banner.getBoundingClientRect() : null
    const cStyle = container ? getComputedStyle(container) : null
    const mobileContainerW = container && cStyle ? container.getBoundingClientRect().width - parseFloat(cStyle.paddingLeft) - parseFloat(cStyle.paddingRight) : 0
    const imgStats = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img')).map((img) => {
      const rect = img.getBoundingClientRect()
      return rect.height ? Math.abs(rect.width / rect.height - img.naturalWidth / img.naturalHeight) : 1
    })
    return {
      bannerHeight: banner ? banner.getBoundingClientRect().height : 0,
      bannerWidth: bRect ? bRect.width : 0,
      mobileContainerW,
      packH3Align: packH3 ? getComputedStyle(packH3).textAlign : '',
      packPAlign: packP ? getComputedStyle(packP).textAlign : '',
      installationPadTop: installation ? getComputedStyle(installation).paddingTop : '',
      installationBg: installation ? getComputedStyle(installation).backgroundColor : '',
      installationWidth: installation ? installation.getBoundingClientRect().width : 0,
      titleSize: title ? getComputedStyle(title).fontSize : '',
      faqTitleSize: faqTitle ? getComputedStyle(faqTitle).fontSize : '',
      badgeW: badge ? badge.getBoundingClientRect().width : 0,
      questionSize: question ? getComputedStyle(question).fontSize : '',
      answerSize: answer ? getComputedStyle(answer).fontSize : '',
      newsCols: newsGrid ? getComputedStyle(newsGrid).gridTemplateColumns.split(' ').length : 0,
      ratioMaxDiff: Math.max(...imgStats),
    }
  })
  check('390 横幅/标题/FAQ 断点样式', Math.abs(mobile.bannerHeight - 48) <= 1 && Math.abs(mobile.bannerWidth - mobile.mobileContainerW) <= 1 && mobile.titleSize === '22px' && mobile.faqTitleSize === '24px' && mobile.badgeW === 40 && mobile.questionSize === '18px' && mobile.answerSize === '14px', JSON.stringify(mobile))
  check('390 Packing 标题居中与 Installation 通栏浅蓝', mobile.packH3Align === 'center' && mobile.packPAlign === 'center' && mobile.installationPadTop === '32px' && mobile.installationBg === 'rgb(233, 241, 253)' && Math.abs(mobile.installationWidth - 390) <= 2, JSON.stringify({ h3: mobile.packH3Align, p: mobile.packPAlign, pad: mobile.installationPadTop, bg: mobile.installationBg, w: mobile.installationWidth }))
  check('390 Related News 单列且图片不裁剪', mobile.newsCols === 1 && mobile.ratioMaxDiff < 0.02, JSON.stringify({ cols: mobile.newsCols, diff: mobile.ratioMaxDiff }))
  for (const [name, sel] of [['process', '.process-section'], ['packing', '.packing-section'], ['installation', '.installation-section'], ['related-news', '.related-news']]) {
    await publicPage.locator(sel).screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix-local-' + name + '-390.png' })
  }
  await publicPage.screenshot({ path: 'L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-390.png', fullPage: true })

  mysql(`INSERT INTO sys_user (username, password, display_name, role, active, deleted, role_id, token_version) SELECT '${SALES}', password, '详情配置业务员', 'SALES', 1, 0, 3, 0 FROM sys_user WHERE username='admin'`)
  salesId = Number(mysql(`SELECT id FROM sys_user WHERE username='${SALES}'`).trim())
  const salesContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const salesPage = await salesContext.newPage()
  await salesPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await salesPage.fill('input[autocomplete="username"]', SALES)
  await salesPage.fill('input[autocomplete="current-password"]', 'admin123')
  await salesPage.click('.a-login-form .a-btn-primary')
  await salesPage.waitForURL('**/admin/dashboard')
  await salesPage.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
  check('SALES 产品列表无详情配置', await salesPage.getByRole('button', { name: '详情配置' }).count() === 0)
  await salesPage.goto(BASE + '/admin/categories/' + cat.id + '/detail-config', { waitUntil: 'domcontentloaded' })
  await salesPage.waitForTimeout(800)
  check('SALES 直接访问配置页被拦截', !salesPage.url().includes('/detail-config'), salesPage.url())
  const salesPageApi = await salesPage.evaluate(async (categoryId) => {
    const token = localStorage.getItem('yq_token') || localStorage.getItem('token') || ''
    const res = await fetch('/api/admin/categories/' + categoryId + '/detail-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ processSteps: [], packingItems: [], installationFaqs: [] }),
    })
    return res.status
  }, cat.id)
  check('SALES 接口保存被拒绝', salesPageApi === 403 || salesPageApi === 401, String(salesPageApi))
  await salesContext.close()

  const roles = (await api('/admin/roles')).body || []
  const adminRole = roles.find((r) => r.roleCode === 'ADMIN') || roles.find((r) => r.roleCode === 'SUPER_ADMIN')
  const salesRole = roles.find((r) => r.roleCode === 'SALES')
  const adminDetail = (await api('/admin/roles/' + adminRole.id)).body
  const salesDetail = (await api('/admin/roles/' + salesRole.id)).body
  const adminPerms = adminDetail?.permissions || adminDetail?.permissionCodes || []
  const salesPerms = salesDetail?.permissions || salesDetail?.permissionCodes || []
  check('角色权限：ADMIN 拥有 product.edit', adminPerms.includes('product.edit'), JSON.stringify(adminRole.roleCode))
  check('角色权限：SALES 无 product.edit', !salesPerms.includes('product.edit'), JSON.stringify(salesRole.roleCode))

  check('无前端 JS 报错', errors.length === 0, errors.join(' / '))
} finally {
  if (browser) await browser.close()
  await api('/admin/categories/' + cat.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: original?.processSteps || [], packingItems: original?.packingItems || [], installationFaqs: original?.installationFaqs || [] }),
  }).catch(() => {})
  if (salesId) mysql(`DELETE FROM sys_user WHERE id=${salesId}`)
  const after = (await api('/admin/categories/' + cat.id + '/detail-config')).body
  const count = (after?.processSteps || []).length + (after?.packingItems || []).length + (after?.installationFaqs || []).length
  const originCount = (original?.processSteps || []).length + (original?.packingItems || []).length + (original?.installationFaqs || []).length
  check('原配置已恢复', count === originCount, `${count}/${originCount}`)
  const salesLeft = Number(mysql(`SELECT COUNT(*) FROM sys_user WHERE username='${SALES}'`).trim())
  check('临时账号已删除', salesLeft === 0, String(salesLeft))
  console.log('\n==== 分类详情配置 UI: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
