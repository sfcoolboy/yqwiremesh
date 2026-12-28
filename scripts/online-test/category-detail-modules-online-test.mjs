import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const SITE = process.env.YQ_SITE || 'https://www.yqwiremesh.com'
const API = SITE + '/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log('PASS ' + name + (extra ? ' ' + extra : '')) }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (extra ? ' ' + extra : '')) }
}

function collectModuleLayout() {
  const container = document.querySelector('.yq-container')
  const banner = document.querySelector('.module-banner')
  const cStyle = container ? getComputedStyle(container) : null
  const contentW = container && cStyle ? container.getBoundingClientRect().width - parseFloat(cStyle.paddingLeft) - parseFloat(cStyle.paddingRight) : 0
  const contentLeft = container && cStyle ? container.getBoundingClientRect().left + parseFloat(cStyle.paddingLeft) : 0
  const packH3 = document.querySelector('.packing-card h3')
  const packP = document.querySelector('.packing-card p')
  const installation = document.querySelector('.installation-section')
  const inner = document.querySelector('.installation-inner')
  const iStyle = installation ? getComputedStyle(installation) : null
  const innerStyle = inner ? getComputedStyle(inner) : null
  const innerLeft = inner && innerStyle ? inner.getBoundingClientRect().left + parseFloat(innerStyle.paddingLeft) : 0
  const innerW = inner && innerStyle ? inner.getBoundingClientRect().width - parseFloat(innerStyle.paddingLeft) - parseFloat(innerStyle.paddingRight) : 0
  return {
    bannerWidthRatio: banner && contentW ? banner.getBoundingClientRect().width / contentW : 0,
    packH3Align: packH3 ? getComputedStyle(packH3).textAlign : '',
    packPAlign: packP ? getComputedStyle(packP).textAlign : 'center',
    specCount: document.querySelectorAll('.spec-section').length,
    overviewTitleCount: document.querySelectorAll('.product-content > h2').length,
    installationBg: iStyle ? iStyle.backgroundColor : '',
    installationPadTop: iStyle ? iStyle.paddingTop : '',
    installationWidth: installation ? installation.getBoundingClientRect().width : 0,
    installationInnerPadLeft: innerStyle ? innerStyle.paddingLeft : '',
    innerLeftDiff: innerLeft - contentLeft,
    innerWidthDiff: innerW - contentW,
    viewportWidth: window.innerWidth,
  }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token, 'Content-Type': 'application/json' }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...H, ...(o.headers || {}) } })
  const t = await r.text()
  let body = null
  try { body = t ? JSON.parse(t) : null } catch {}
  return { status: r.status, body }
}

const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const catA = cats.find((c) => c.slug === 'steel-grating')
const catB = cats.find((c) => c.slug === 'galvanized-steel-wire')
const products = (await api('/products/admin/list')).body || []
const prodA = products.find((p) => p.categoryId === catA?.id && p.status === 'PUBLISHED')
const prodB = products.find((p) => p.categoryId === catB?.id && p.status === 'PUBLISHED')
const otherB = products.find((p) => p.categoryId !== catA?.id && p.categoryId !== catB?.id && p.status === 'PUBLISHED')
if (!catA || !catB || !prodA || !prodB || !otherB) { console.log('FAIL 生产数据不足'); process.exit(1) }
const pathA = `/products/${prodA.categorySlug || catA.slug}/${prodA.slug}`
const pathB = `/products/${prodB.categorySlug || catB.slug}/${prodB.slug}`
const pathC = `/products/${otherB.categorySlug || 'products'}/${otherB.slug}`
const originalA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
const originalB = (await api('/admin/categories/' + catB.id + '/detail-config')).body
const stamp = Date.now().toString().slice(-6)
const uploaded = []
const tmp = 'C:/Users/Administrator/AppData/Local/Temp/deveco'
const files = readdirSync('L:/AI Project/international trade website/参考资料/images').filter((f) => f.endsWith('.jpg')).slice(0, 2)
for (const f of files) {
  const buf = readFileSync('L:/AI Project/international trade website/参考资料/images/' + f)
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'image/jpeg' }), 'online-module-' + stamp + '-' + f)
  const r = await fetch(API + '/admin/uploads/image', { method: 'POST', headers: { Authorization: 'Bearer ' + login.token }, body: form })
  const body = await r.json()
  uploaded.push(body.url)
  check('线上上传配置图 ' + f, r.status === 200 && !!body.url, body.url)
}
while (uploaded.length < 2) uploaded.push(uploaded[0])

let browser
let salesId = null
const username = 'online_modules_qa_' + stamp
try {
  const saveA = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT',
    body: JSON.stringify({
      processSteps: [
        { imageUrl: uploaded[0], title: 'Online Process One', description: 'Online process detail one.' },
        { imageUrl: uploaded[1], title: 'Online Process Two', description: '' },
      ],
      packingItems: [
        { imageUrl: uploaded[1], title: 'Online Packing One', description: 'Online packing detail.' },
        { imageUrl: uploaded[0], title: 'Online Packing Two', description: '' },
      ],
      installationFaqs: [
        { question: 'Online installation question one?', answer: 'Online answer one.' },
        { question: 'Online installation question two?', answer: 'Online answer two.' },
      ],
    }),
  })
  check('线上保存 A 分类配置', saveA.status === 200, JSON.stringify(saveA.body).slice(0, 100))
  const saveB = await api('/admin/categories/' + catB.id + '/detail-config', {
    method: 'PUT',
    body: JSON.stringify({ processSteps: [{ imageUrl: uploaded[0], title: 'B Only Process', description: '' }], packingItems: [], installationFaqs: [] }),
  })
  check('线上保存 B 分类配置', saveB.status === 200)
  const getA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  check('线上读取 A 配置 2/2/2', getA?.processSteps?.length === 2 && getA?.packingItems?.length === 2 && getA?.installationFaqs?.length === 2)
  const publicCats = await (await fetch(API + '/categories/list/PRODUCT?t=' + Date.now())).json()
  const pubA = (publicCats || []).find((c) => c.id === catA.id)
  const pubB = (publicCats || []).find((c) => c.id === catB.id)
  check('线上公开接口返回分类配置', pubA?.processSteps?.includes('Online Process One') && pubB?.processSteps?.includes('B Only Process'))

  const tooMany = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: Array.from({ length: 7 }, () => ({ imageUrl: uploaded[0], title: 'x' })), packingItems: [], installationFaqs: [] }),
  })
  check('线上第 7 项工艺返回 400', tooMany.status === 400, String(tooMany.status))

  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
  const origin = await page.evaluate(() => performance.timeOrigin)
  await page.evaluate((href) => {
    const link = Array.from(document.querySelectorAll('a')).find((a) => a.getAttribute('href') === href)
    if (link) link.click()
  }, pathA)
  await page.waitForSelector('.process-section', { timeout: 30000 })
  check('线上客户端导航到详情页', await page.evaluate(() => performance.timeOrigin) === origin)
  check('线上前台工艺 2 项', await page.locator('.process-card').count() === 2)
  check('线上前台包装 2 项', await page.locator('.packing-card').count() === 2)
  check('线上安装问答 2 条', await page.locator('.installation-item').count() === 2)
  check('线上工艺 3 列', await page.locator('.process-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length) === 3)
  check('线上 Related Products 4 个', await page.locator('.related .yq-product-card').count() === 4)
  check('线上 Related News 2 条', await page.locator('.related-news-card').count() === 2)

  await page.goto(SITE + pathA, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => document.querySelector('.process-card h3')?.textContent?.trim() === 'Online Process One', null, { timeout: 20000 })
  check('线上保存后刷新即时显示新配置', true)
  await page.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img'))
    return imgs.length === 4 && imgs.every((img) => img.complete && img.naturalWidth > 0)
  }, null, { timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  const onlineVisual = await page.evaluate(() => {
    const imgStats = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img')).map((img) => {
      const rect = img.getBoundingClientRect()
      return rect.height ? Math.abs(rect.width / rect.height - img.naturalWidth / img.naturalHeight) : 1
    })
    const banner = document.querySelector('.module-banner')
    const faqTitle = document.querySelector('.installation-section .module-title')
    const badge = document.querySelector('.q-badge')
    const newsGrid = document.querySelector('.related-news-grid')
    const newsCard = document.querySelector('.related-news-card')
    const related = document.querySelector('.related')
    const relTitle = related?.querySelector('.module-title')
    const prodName = related?.querySelector('.yq-product-card .name')
    const badFonts = []
    document.querySelectorAll('body *').forEach((el) => {
      if (['SCRIPT', 'STYLE', 'TITLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) return
      if (el.children.length > 0 || !el.textContent.trim()) return
      const ff = getComputedStyle(el).fontFamily
      if (!ff.includes('MontserratDetail')) badFonts.push({ tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '', text: el.textContent.trim().slice(0, 24), ff })
    })
    return {
      ratioMaxDiff: Math.max(...imgStats),
      objectFits: Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img')).map((img) => getComputedStyle(img).objectFit),
      bannerCount: document.querySelectorAll('.module-banner').length,
      bannerHeight: banner ? banner.getBoundingClientRect().height : 0,
      bannerBg: banner ? getComputedStyle(banner).backgroundImage : '',
      faqTitleSize: faqTitle ? getComputedStyle(faqTitle).fontSize : '',
      badgeW: badge ? badge.getBoundingClientRect().width : 0,
      newsCols: newsGrid ? getComputedStyle(newsGrid).gridTemplateColumns.split(' ').length : 0,
      newsWidthRatio: newsGrid && newsCard ? newsCard.getBoundingClientRect().width / newsGrid.getBoundingClientRect().width : 0,
      newsDateCount: document.querySelectorAll('.related-news-date').length,
      newsSectionText: document.querySelector('.related-news')?.textContent || '',
      relatedBorderTop: related ? getComputedStyle(related).borderTopStyle : '',
      relatedBorderWidth: related ? getComputedStyle(related).borderTopWidth : '',
      relTitle: relTitle ? { fs: getComputedStyle(relTitle).fontSize, fw: getComputedStyle(relTitle).fontWeight, ta: getComputedStyle(relTitle).textAlign, mb: getComputedStyle(relTitle).marginBottom } : null,
      faqTitle: faqTitle ? { fs: getComputedStyle(faqTitle).fontSize, fw: getComputedStyle(faqTitle).fontWeight, ta: getComputedStyle(faqTitle).textAlign, mb: getComputedStyle(faqTitle).marginBottom } : null,
      relatedHasProductsLink: (related?.textContent || '').includes('Products ›'),
      prodName: prodName ? { fs: getComputedStyle(prodName).fontSize, fw: getComputedStyle(prodName).fontWeight, color: getComputedStyle(prodName).color } : null,
      badFonts: badFonts.slice(0, 8),
      badFontCount: badFonts.length,
      drawerFont: getComputedStyle(document.querySelector('.yq-float .float-cta span')).fontFamily,
    }
  })
  check('线上模块图片原比例不裁剪', onlineVisual.ratioMaxDiff < 0.02 && onlineVisual.objectFits.every((f) => f !== 'cover'), String(onlineVisual.ratioMaxDiff))
  check('线上模块新样式生效', onlineVisual.bannerCount === 2 && Math.abs(onlineVisual.bannerHeight - 68) <= 1 && onlineVisual.bannerBg.includes('title-bar-bg.png') && !onlineVisual.bannerBg.includes('linear-gradient') && onlineVisual.faqTitleSize === '48px' && onlineVisual.badgeW === 68 && onlineVisual.newsCols === 2 && Math.abs(onlineVisual.newsWidthRatio - 0.49) <= 0.02 && onlineVisual.newsDateCount === 0 && !onlineVisual.newsSectionText.includes('News ›'), JSON.stringify(onlineVisual))
  check('线上 FAQ 与 Related Products 无分割线', onlineVisual.relatedBorderTop === 'none' && onlineVisual.relatedBorderWidth === '0px', JSON.stringify({ style: onlineVisual.relatedBorderTop, width: onlineVisual.relatedBorderWidth }))
  check('线上 Related Products 标题与 FAQ 一致且居中', JSON.stringify(onlineVisual.relTitle) === JSON.stringify(onlineVisual.faqTitle) && onlineVisual.relTitle?.fs === '48px' && onlineVisual.relTitle?.fw === '600' && onlineVisual.relTitle?.ta === 'center' && onlineVisual.relTitle?.mb === '50px', JSON.stringify(onlineVisual.relTitle))
  check('线上 Related Products 无 Products › 且卡片标题 21px/Medium', onlineVisual.relatedHasProductsLink === false && onlineVisual.prodName?.fs === '21px' && onlineVisual.prodName?.fw === '500' && onlineVisual.prodName?.color === 'rgb(51, 51, 51)', JSON.stringify(onlineVisual.prodName))
  check('线上详情页字体统一 MontserratDetail 且抽屉非 Arial', onlineVisual.badFontCount === 0 && onlineVisual.drawerFont.includes('MontserratDetail'), JSON.stringify({ bad: onlineVisual.badFonts, drawer: onlineVisual.drawerFont }))
  const onlineLayout = await page.evaluate(collectModuleLayout)
  check('线上窄版横幅 60%、规格表隐藏、正文无标题、Packing 居中', Math.abs(onlineLayout.bannerWidthRatio - 0.6) <= 0.02 && onlineLayout.specCount === 0 && onlineLayout.overviewTitleCount === 0 && onlineLayout.packH3Align === 'center' && onlineLayout.packPAlign === 'center', JSON.stringify(onlineLayout))
  check('线上 Installation 通栏浅蓝且内容对齐容器', onlineLayout.installationBg === 'rgb(233, 241, 253)' && onlineLayout.installationPadTop === '56px' && Math.abs(onlineLayout.installationWidth - onlineLayout.viewportWidth) <= 2 && Math.abs(onlineLayout.innerLeftDiff) <= 1 && Math.abs(onlineLayout.innerWidthDiff) <= 1 && onlineLayout.installationInnerPadLeft === '24px', JSON.stringify(onlineLayout))

  for (const width of [1920, 1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.waitForTimeout(300)
    await page.screenshot({ path: `L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-online-${width}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const geom = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, h1: document.querySelectorAll('h1').length }))
  check('线上 390 无横滚且 H1=1', geom.scrollWidth <= geom.innerWidth + 1 && geom.h1 === 1, JSON.stringify(geom))
  const onlineLayout390 = await page.evaluate(collectModuleLayout)
  check('线上 390 横幅满宽、Packing 居中、Installation 通栏浅蓝', Math.abs(onlineLayout390.bannerWidthRatio - 1) <= 0.02 && onlineLayout390.packH3Align === 'center' && onlineLayout390.packPAlign === 'center' && onlineLayout390.installationBg === 'rgb(233, 241, 253)' && onlineLayout390.installationPadTop === '32px' && Math.abs(onlineLayout390.installationWidth - 390) <= 2, JSON.stringify(onlineLayout390))

  await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
  await page.evaluate((href) => {
    const link = Array.from(document.querySelectorAll('a')).find((a) => a.getAttribute('href') === href)
    if (link) link.click()
  }, pathC)
  await page.waitForSelector('h1', { timeout: 30000 })
  check('线上其它分类不显示 A 模块', await page.locator('.process-section').count() === 0)

  const orders = new Set()
  for (let i = 0; i < 4; i++) {
    await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
    await page.evaluate((href) => {
      const link = Array.from(document.querySelectorAll('a')).find((a) => a.getAttribute('href') === href)
      if (link) link.click()
    }, pathB)
    await page.waitForSelector('.related .yq-product-card', { timeout: 30000 })
    await page.waitForTimeout(300)
    const hrefs = await page.locator('.related .yq-product-card').evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    orders.add(hrefs.join('|'))
  }
  check('线上相关产品随机顺序', orders.size > 1, String(orders.size))

  const options = (await api('/admin/users/role-options')).body || []
  const salesRole = options.find((r) => String(r.roleCode || '').includes('SALES'))
  const created = await api('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      username, password: 'Qa@123456', displayName: '详情模块线上走查',
      roleId: salesRole?.id, role: salesRole?.roleCode,
      workEmail: salesRole?.requireWorkEmail ? `${username}@yqwiremesh.com` : null,
      active: true,
    }),
  })
  salesId = created.body?.id || null
  check('线上临时 SALES 创建', created.status === 200 && !!salesId)
  if (salesId) {
    const salesContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const sp = await salesContext.newPage()
    await sp.goto(SITE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await sp.fill('input[autocomplete="username"]', username)
    await sp.fill('input[autocomplete="current-password"]', 'Qa@123456')
    await sp.click('.a-login-form .a-btn-primary')
    await sp.waitForURL('**/admin/dashboard', { timeout: 30000 })
    await sp.goto(SITE + '/admin/products', { waitUntil: 'domcontentloaded' })
    await sp.waitForTimeout(1200)
    check('线上 SALES 无详情配置入口', await sp.getByRole('button', { name: '详情配置' }).count() === 0)
    await sp.goto(SITE + '/admin/categories/' + catA.id + '/detail-config', { waitUntil: 'domcontentloaded' })
    await sp.waitForTimeout(800)
    check('线上 SALES 直接访问被拦截', !sp.url().includes('/detail-config'), sp.url())
    await salesContext.close()
  }
  const roles = (await api('/admin/roles')).body || []
  const adminRole = roles.find((r) => r.roleCode === 'ADMIN') || roles.find((r) => r.roleCode === 'SUPER_ADMIN')
  const salesRoleDetail = roles.find((r) => r.roleCode === 'SALES')
  const adminDetail = (await api('/admin/roles/' + adminRole.id)).body
  const salesDetail = (await api('/admin/roles/' + salesRoleDetail.id)).body
  check('线上 ADMIN 角色含 product.edit', (adminDetail?.permissions || []).includes('product.edit'))
  check('线上 SALES 角色无 product.edit', !(salesDetail?.permissions || []).includes('product.edit'))
  check('线上无前端 JS 报错', errors.length === 0, errors.join(' / '))
} catch (e) {
  fail++
  console.log('FAIL 异常 :: ' + e.message)
} finally {
  await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: originalA?.processSteps || [], packingItems: originalA?.packingItems || [], installationFaqs: originalA?.installationFaqs || [] }),
  }).catch(() => {})
  await api('/admin/categories/' + catB.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: originalB?.processSteps || [], packingItems: originalB?.packingItems || [], installationFaqs: originalB?.installationFaqs || [] }),
  }).catch(() => {})
  if (salesId) await api('/admin/users/' + salesId, { method: 'DELETE' }).catch(() => {})
  for (const url of uploaded) {
    if (url) await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE', headers: { Authorization: 'Bearer ' + login.token } }).catch(() => {})
  }
  const afterA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  const remain = (afterA?.processSteps || []).length + (afterA?.packingItems || []).length + (afterA?.installationFaqs || []).length
  const orig = (originalA?.processSteps || []).length + (originalA?.packingItems || []).length + (originalA?.installationFaqs || []).length
  check('线上 A 配置已恢复', remain === orig && JSON.stringify(afterA) === JSON.stringify(originalA), `${remain}/${orig}`)
  if (browser) {
    try {
      const realProd = products.find((p) => p.slug === 'stainless-steel-bar-grating') || prodA
      const realPath = `/products/${realProd.categorySlug || catA.slug}/${realProd.slug}`
      const realPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
      const realErrors = []
      realPage.on('pageerror', (e) => realErrors.push(e.message))
      await realPage.goto(SITE + realPath, { waitUntil: 'domcontentloaded', timeout: 60000 })
      await realPage.waitForSelector('.process-section', { timeout: 30000 })
      await realPage.waitForFunction((expected) => {
        const okCount = document.querySelectorAll('.process-card').length === expected.pCount &&
          document.querySelectorAll('.packing-card').length === expected.pkCount &&
          document.querySelectorAll('.installation-item').length === expected.fCount
        const imgs = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img'))
        return okCount && imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
      }, {
        pCount: (originalA?.processSteps || []).length,
        pkCount: (originalA?.packingItems || []).length,
        fCount: (originalA?.installationFaqs || []).length,
      }, { timeout: 30000 })
      await realPage.evaluate(() => document.fonts.ready)
      const realVisual = await realPage.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img'))
        const ratioMaxDiff = Math.max(...imgs.map((img) => {
          const rect = img.getBoundingClientRect()
          return rect.height ? Math.abs(rect.width / rect.height - img.naturalWidth / img.naturalHeight) : 1
        }))
        const banner = document.querySelector('.module-banner')
        const faqTitle = document.querySelector('.installation-section .module-title')
        const badge = document.querySelector('.q-badge')
        const newsGrid = document.querySelector('.related-news-grid')
        const newsCard = document.querySelector('.related-news-card')
        const related = document.querySelector('.related')
        const relTitle = related?.querySelector('.module-title')
        const prodName = related?.querySelector('.yq-product-card .name')
        const badFonts = []
        document.querySelectorAll('body *').forEach((el) => {
          if (['SCRIPT', 'STYLE', 'TITLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) return
          if (el.children.length > 0 || !el.textContent.trim()) return
          const ff = getComputedStyle(el).fontFamily
          if (!ff.includes('MontserratDetail')) badFonts.push({ tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '', text: el.textContent.trim().slice(0, 24), ff })
        })
        return {
          ratioMaxDiff,
          objectFits: imgs.map((img) => getComputedStyle(img).objectFit),
          bannerCount: document.querySelectorAll('.module-banner').length,
          bannerHeight: banner ? banner.getBoundingClientRect().height : 0,
          bannerBg: banner ? getComputedStyle(banner).backgroundImage : '',
          faqTitleSize: faqTitle ? getComputedStyle(faqTitle).fontSize : '',
          badgeW: badge ? badge.getBoundingClientRect().width : 0,
          newsCols: newsGrid ? getComputedStyle(newsGrid).gridTemplateColumns.split(' ').length : 0,
          newsWidthRatio: newsGrid && newsCard ? newsCard.getBoundingClientRect().width / newsGrid.getBoundingClientRect().width : 0,
          newsDateCount: document.querySelectorAll('.related-news-date').length,
          newsSectionText: document.querySelector('.related-news')?.textContent || '',
          relatedBorderTop: related ? getComputedStyle(related).borderTopStyle : '',
          relatedBorderWidth: related ? getComputedStyle(related).borderTopWidth : '',
          relTitle: relTitle ? { fs: getComputedStyle(relTitle).fontSize, fw: getComputedStyle(relTitle).fontWeight, ta: getComputedStyle(relTitle).textAlign, mb: getComputedStyle(relTitle).marginBottom } : null,
          faqTitle: faqTitle ? { fs: getComputedStyle(faqTitle).fontSize, fw: getComputedStyle(faqTitle).fontWeight, ta: getComputedStyle(faqTitle).textAlign, mb: getComputedStyle(faqTitle).marginBottom } : null,
          relatedHasProductsLink: (related?.textContent || '').includes('Products ›'),
          prodName: prodName ? { fs: getComputedStyle(prodName).fontSize, fw: getComputedStyle(prodName).fontWeight, color: getComputedStyle(prodName).color } : null,
          badFonts: badFonts.slice(0, 8),
          badFontCount: badFonts.length,
          drawerFont: getComputedStyle(document.querySelector('.yq-float .float-cta span')).fontFamily,
          fontsReady: [400, 500, 600, 700].map((w) => document.fonts.check(w + ' 16px MontserratDetail')),
        }
      })
      check('线上真实配置图片原比例不裁剪', realVisual.ratioMaxDiff < 0.02 && realVisual.objectFits.every((f) => f !== 'cover'), String(realVisual.ratioMaxDiff))
      check('线上真实配置新样式生效', realVisual.bannerCount === 2 && Math.abs(realVisual.bannerHeight - 68) <= 1 && realVisual.bannerBg.includes('title-bar-bg.png') && !realVisual.bannerBg.includes('linear-gradient') && realVisual.faqTitleSize === '48px' && realVisual.badgeW === 68 && realVisual.newsCols === 2 && Math.abs(realVisual.newsWidthRatio - 0.49) <= 0.02 && realVisual.newsDateCount === 0 && !realVisual.newsSectionText.includes('News ›'), JSON.stringify(realVisual))
      check('线上真实配置无分割线且 Related Products 标题居中一致', realVisual.relatedBorderTop === 'none' && realVisual.relatedBorderWidth === '0px' && JSON.stringify(realVisual.relTitle) === JSON.stringify(realVisual.faqTitle) && realVisual.relTitle?.fs === '48px' && realVisual.relTitle?.fw === '600' && realVisual.relTitle?.ta === 'center', JSON.stringify(realVisual.relTitle))
      check('线上真实配置无 Products › 且卡片标题 21px/Medium', realVisual.relatedHasProductsLink === false && realVisual.prodName?.fs === '21px' && realVisual.prodName?.fw === '500' && realVisual.prodName?.color === 'rgb(51, 51, 51)', JSON.stringify(realVisual.prodName))
      check('线上真实配置字体统一 MontserratDetail', realVisual.fontsReady.every(Boolean) && realVisual.badFontCount === 0 && realVisual.drawerFont.includes('MontserratDetail'), JSON.stringify({ ready: realVisual.fontsReady, bad: realVisual.badFonts, drawer: realVisual.drawerFont }))
      const realLayout = await realPage.evaluate(collectModuleLayout)
      check('线上真实配置横幅 60%/规格隐藏/正文无标题/Packing 居中', Math.abs(realLayout.bannerWidthRatio - 0.6) <= 0.02 && realLayout.specCount === 0 && realLayout.overviewTitleCount === 0 && realLayout.packH3Align === 'center' && realLayout.packPAlign === 'center', JSON.stringify(realLayout))
      check('线上真实配置 Installation 通栏浅蓝且内容对齐容器', realLayout.installationBg === 'rgb(233, 241, 253)' && realLayout.installationPadTop === '56px' && Math.abs(realLayout.installationWidth - realLayout.viewportWidth) <= 2 && Math.abs(realLayout.innerLeftDiff) <= 1 && Math.abs(realLayout.innerWidthDiff) <= 1, JSON.stringify(realLayout))
      for (const width of [1920, 1440, 390]) {
        await realPage.setViewportSize({ width, height: 1000 })
        await realPage.waitForTimeout(400)
        if (width === 390) {
          await realPage.waitForFunction(() => {
            const imgs = Array.from(document.querySelectorAll('.process-thumb img, .packing-thumb img'))
            return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
          }, null, { timeout: 15000 })
        }
        for (const [name, sel] of [['process', '.process-section'], ['packing', '.packing-section'], ['installation', '.installation-section'], ['related-news', '.related-news']]) {
          await realPage.locator(sel).screenshot({ path: `L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-fix-${name}-${width}.png` })
        }
      }
      const realGeom = await realPage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))
      check('线上真实配置 390 无横滚', realGeom.scrollWidth <= realGeom.innerWidth + 1, JSON.stringify(realGeom))
      check('线上真实配置无 JS 报错', realErrors.length === 0, realErrors.join(' / '))
      await realPage.close()
    } catch (e) {
      check('线上真实配置视觉复核', false, e.message)
    }
    await browser.close()
  }
  console.log('\n==== 线上分类详情模块: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
