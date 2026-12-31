import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const API = process.env.API_BASE || (BASE + '/api')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || readFileSync('C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt', 'utf8').trim()
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'
const COPY_KEYS = ['company.page.title', 'company.page.breadcrumb.about', 'company.page.empty', 'seo.factory.title', 'seo.factory.description']
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

async function apiJson(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  for (let i = 0; i < 6; i++) {
    try {
      const res = await fetch(API + path, { ...options, headers })
      const text = await res.text()
      let data = null; try { data = JSON.parse(text) } catch { data = text }
      const html = typeof text === 'string' && text.trimStart().startsWith('<')
      if ((res.status >= 500 || html) && i < 5) { await new Promise((r) => setTimeout(r, 5000)); continue }
      return { status: res.status, data, text }
    } catch (e) {
      if (i === 5) throw e
      await new Promise((r) => setTimeout(r, 4000))
    }
  }
}

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: ADMIN_PASSWORD }) })
if (login.status !== 200) { console.error('login failed'); process.exit(1) }
const token = login.data.token
const beforeConfig = (await apiJson('/admin/page-content/company', {}, token)).data || {}
const beforePublic = (await apiJson('/settings/public', {}, token)).data || {}
const beforePage = (await apiJson('/admin/company-page', {}, token)).data || {}
const beforeHero = beforePage.hero?.imageUrl || ''
const ts = String(Date.now()).slice(-6)
const titleMarker = 'EnvON' + ts
const crumbMarker = 'AboutON' + ts
const emptyMarker = 'EmptyON' + ts
const catName = 'ON Mfg ' + ts
const created = { catIds: [], imageIds: [] }

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })
const front = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
const frontErrors = []
front.on('pageerror', (e) => frontErrors.push(e.message))
front.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) frontErrors.push(m.text()) })

const gotoRetry = async (target, url, attempts = 4) => {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      const resp = await target.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
      if (resp && resp.status() >= 500) throw new Error('HTTP ' + resp.status())
      return true
    } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 5000)) }
  }
  throw lastErr
}
const assertCss = async (target) => {
  await target.waitForFunction(() => Array.from(document.styleSheets).length >= 1 && (!document.fonts || document.fonts.status === 'loaded'), { timeout: 20000 }).catch(() => {})
  await target.waitForTimeout(700)
}

try {
  // ===== 后台菜单/页签/权限只读核对 =====
  await gotoRetry(page, BASE + '/admin/login')
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', ADMIN_PASSWORD)
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(900)
  const menuText = await page.locator('.a-rail-nav').innerText()
  check('O1 菜单 19 项含 Company页配置（News 后 / FAQ 前）', menuText.includes('Company页配置') && menuText.indexOf('News页配置') < menuText.indexOf('Company页配置') && menuText.indexOf('Company页配置') < menuText.indexOf('FAQ页配置'), menuText.replace(/\n/g, '|'))
  check('O1 菜单不再有工厂页配置', !menuText.includes('工厂页配置'))
  await gotoRetry(page, BASE + '/admin/settings'); await page.waitForSelector('.copy-tabs', { timeout: 20000 }); await page.waitForTimeout(500)
  const settingsTabs = (await page.locator('.copy-tab').allTextContents()).map((t) => t.trim())
  check('O1 其他页面文案 3 页签（无工厂页）', JSON.stringify(settingsTabs) === JSON.stringify(['全局文案', '公司信息', '产品页文案']), settingsTabs.join('|'))
  await gotoRetry(page, BASE + '/admin/image-manager'); await page.waitForSelector('.block-tab', { timeout: 20000 }); await page.waitForTimeout(500)
  const imgTabs = (await page.locator('.block-tab').allTextContents()).map((t) => t.trim())
  check('O1 图片管理 3 页签（无工厂图片）', JSON.stringify(imgTabs) === JSON.stringify(['导航 Logo', '页面单图', '所有图片']), imgTabs.join('|'))
  await gotoRetry(page, BASE + '/admin/categories'); await page.waitForSelector('.cat-tab', { timeout: 20000 }); await page.waitForTimeout(500)
  const catTabs = (await page.locator('.cat-tab').allTextContents()).map((t) => t.trim())
  check('O1 类目管理 4 页签（含工厂页/FAQ 类目）', JSON.stringify(catTabs) === JSON.stringify(['产品类目', '新闻类目', '工厂页类目', 'FAQ 类目']), catTabs.join('|'))
  await gotoRetry(page, BASE + '/admin/categories?type=FAQ'); await page.waitForSelector('.cat-tab', { timeout: 20000 }); await page.waitForTimeout(600)
  check('O1 类目管理 FAQ 类目列表可访问', (await page.locator('.a-table thead').innerText()).includes('类别名称') && (await page.locator('.cat-tab.active').innerText()).trim() === 'FAQ 类目')
  await gotoRetry(page, BASE + '/admin/faq'); await page.waitForSelector('.faq-tab', { timeout: 20000 }); await page.waitForTimeout(500)
  const faqTabs = (await page.locator('.faq-tab').allTextContents()).map((t) => t.trim())
  check('O1 FAQ页配置 2 页签（问答管理/页面文案）', JSON.stringify(faqTabs) === JSON.stringify(['问答管理', '页面文案']), faqTabs.join('|'))
  await gotoRetry(page, BASE + '/admin/page-config/company'); await page.waitForSelector('.hero-row', { timeout: 20000 }); await page.waitForTimeout(700)
  const compInfo = await page.evaluate(() => ({
    title: document.querySelector('h1')?.textContent?.trim() || '',
    copyLabels: Array.from(document.querySelectorAll('.field-group')).filter((g) => (g.textContent || '').includes('页面文案与 SEO')).flatMap((g) => Array.from(g.querySelectorAll('label.a-field .a-field-label')).map((l) => l.textContent.trim())),
    bodyHasInquiry: (document.body.innerText || '').includes('Write your message here') || (document.body.innerText || '').includes('询盘提示'),
    hasHero: !!document.querySelector('.hero-preview'),
    hasCategory: document.querySelectorAll('.category-block').length,
  }))
  check('O1 Company页配置页面：标题/5 文案字段/无询盘/首图/分类分组', compInfo.title.includes('Company页配置') && compInfo.copyLabels.length === 5 && !compInfo.bodyHasInquiry && compInfo.hasHero && compInfo.hasCategory >= 1, JSON.stringify(compInfo))

  // ===== 线上只读版式 =====
  const pub = (await apiJson('/company-page')).data || {}
  const expTitle = beforePublic['company.page.title'] || 'Company Environment'
  const expCrumb = beforePublic['company.page.breadcrumb.about'] || 'About Us'
  check('O1 线上公开接口有分类图片', Array.isArray(pub.categories) && pub.categories.length >= 1 && pub.categories.some((c) => c.images.length >= 5), JSON.stringify(pub.categories?.map((c) => `${c.nameEn}:${c.images.length}`)))
  const layoutFor = async (width) => {
    await front.setViewportSize({ width, height: width === 390 ? 844 : width === 1440 ? 1000 : 1080 })
    await gotoRetry(front, BASE + '/factory')
    await front.waitForSelector('.env-gallery .env-img-item img', { timeout: 30000 })
    await front.waitForFunction(() => Array.from(document.querySelectorAll('.env-gallery img, .env-hero img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 30000 }).catch(() => {})
    await assertCss(front)
    return await front.evaluate(() => {
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), top: r.top, bottom: r.bottom, left: r.left, right: r.right } }
      const styleOf = (el) => { if (!el) return null; const cs = getComputedStyle(el); return { fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight, color: cs.color, bg: cs.backgroundColor, ta: cs.textAlign, mt: cs.marginTop, mb: cs.marginBottom, fit: cs.objectFit, ff: cs.fontFamily } }
      const cats = Array.from(document.querySelectorAll('.env-category')).map((cat) => ({
        title: cat.querySelector('.env-category-title')?.textContent?.trim() || '',
        titleStyle: styleOf(cat.querySelector('.env-category-title')),
        images: Array.from(cat.querySelectorAll('.env-img-item img')).map((img) => { const r = img.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height, nw: img.naturalWidth, nh: img.naturalHeight, alt: img.getAttribute('alt') || '', src: img.getAttribute('src') || '' } }),
      }))
      const pathLis = Array.from(document.querySelectorAll('.env-path-list li'))
      return {
        container: rect(document.querySelector('.env-main .env-layout')),
        hero: rect(document.querySelector('.env-hero img')),
        heroStyle: styleOf(document.querySelector('.env-hero img')),
        heroText: document.querySelector('.env-hero')?.innerText?.trim() || '',
        heroSrc: document.querySelector('.env-hero img')?.getAttribute('src') || '',
        pathBar: rect(document.querySelector('.env-path-bar')),
        pathBarStyle: styleOf(document.querySelector('.env-path-bar')),
        pathListRect: rect(document.querySelector('.env-path-list')),
        pathLiStyle: styleOf(pathLis[1]?.querySelector('a') || pathLis[1]),
        pathFirstColor: styleOf(pathLis[0]?.querySelector('a') || pathLis[0])?.color,
        pathRestColor: styleOf(pathLis[1]?.querySelector('a') || pathLis[1])?.color,
        pathItems: pathLis.map((li) => ({ text: li.textContent.trim(), href: li.querySelector('a')?.getAttribute('href') || '' })),
        h1Count: document.querySelectorAll('h1').length,
        h1: document.querySelector('.env-page-title')?.textContent?.trim() || '',
        h1Style: styleOf(document.querySelector('.env-page-title')),
        cats,
        imgCount: document.querySelectorAll('.env-gallery .env-img-item img').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        broken: Array.from(document.querySelectorAll('.env-gallery img, .env-hero img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length,
        inquiry: document.querySelectorAll('.ct-inquiry-form, .inquiry-form-wrap').length,
        bodyText: document.body.innerText,
      }
    })
  }
  for (const width of [1920, 1440, 390]) {
    const m = await layoutFor(width)
    const expW = width === 1920 ? 1464 : width === 1440 ? 1200 : 382
    const expHeroH = width === 1920 ? 400 : width === 1440 ? 300 : 240
    const expPathH = width === 390 ? 60 : 60
    check(`O1 ${width} 容器宽${expW} 居中 + 面包屑左对齐`, Math.abs(m.container.w - expW) <= 1 && Math.abs(m.pathListRect.x - m.container.x) <= 1 && Math.abs(m.pathListRect.w - expW) <= 1, JSON.stringify({ c: m.container, p: m.pathListRect }))
    check(`O1 ${width} 首图高${expHeroH} cover 无叠字 无破图`, Math.abs(m.hero.h - expHeroH) <= 1 && m.hero.w === width && m.heroStyle.fit === 'cover' && m.heroText === '' && m.broken === 0 && Boolean(m.heroSrc), JSON.stringify({ h: m.hero.h, w: m.hero.w, fit: m.heroStyle.fit, src: m.heroSrc }))
    check(`O1 ${width} 面包屑高度/灰底/字号/颜色/3项链接`, Math.abs(m.pathBar.h - expPathH) <= 2 && m.pathBarStyle.bg === 'rgb(239, 239, 239)' && m.pathLiStyle.fs === (width <= 1024 ? '16px' : '18px') && m.pathLiStyle.lh === '38px' && m.pathFirstColor === 'rgb(32, 32, 32)' && m.pathRestColor === 'rgb(255, 144, 85)' && m.pathItems.length === 3 && m.pathItems[0].text === 'Home' && m.pathItems[0].href === '/' && m.pathItems[1].text === expCrumb && m.pathItems[1].href === '/about' && m.pathItems[2].text === expTitle, JSON.stringify({ bar: m.pathBar, items: m.pathItems, fs: m.pathLiStyle.fs }))
    check(`O1 ${width} H1 唯一/标题/32 700 48 #212121 居中`, m.h1Count === 1 && m.h1 === expTitle && m.h1Style.fs === '32px' && m.h1Style.fw === '700' && m.h1Style.lh === '48px' && m.h1Style.color === 'rgb(33, 33, 33)' && m.h1Style.ta === 'center', JSON.stringify({ n: m.h1Count, h1: m.h1, s: m.h1Style }))
    check(`O1 ${width} 类目标题样式 20/700/30 #666 左对齐`, m.cats.length >= 1 && m.cats.every((c) => c.titleStyle.fs === '20px' && c.titleStyle.fw === '700' && c.titleStyle.lh === '30px' && c.titleStyle.color === 'rgb(102, 102, 102)' && (c.titleStyle.ta === 'start' || c.titleStyle.ta === 'left')), JSON.stringify(m.cats.map((c) => ({ t: c.title, s: c.titleStyle }))))
    check(`O1 ${width} 无询盘区/无横滚`, m.inquiry === 0 && m.overflow <= 1 && !m.bodyText.includes('Write your message here'), `overflow=${m.overflow} inquiry=${m.inquiry}`)
    const cat0 = m.cats.find((c) => c.images.length >= 3) || m.cats[0]
    const imgs = cat0?.images || []
    if (width > 640) {
      const colW = (expW - 20) / 2
      check(`O1 ${width} PC 双列 2 等宽≈${colW.toFixed(1)} gap≈20`, imgs.length >= 2 && Math.abs(imgs[0].w - colW) <= 1 && Math.abs(imgs[1].w - colW) <= 1 && Math.abs(imgs[0].top - imgs[1].top) <= 1 && Math.abs((imgs[1].left - imgs[0].right) - 20) <= 1, JSON.stringify(imgs.slice(0, 3).map((i) => ({ w: i.w, l: i.left, t: i.top }))))
      if (imgs.length >= 3) {
        const rowBottom = Math.max(imgs[0].bottom, imgs[1].bottom)
        check(`O1 ${width} 奇数第 3 张占左列半宽`, Math.abs(imgs[2].left - imgs[0].left) <= 1 && Math.abs(imgs[2].w - colW) <= 1 && Math.abs((imgs[2].top - rowBottom) - 20) <= 1, JSON.stringify({ l0: imgs[0].left, l2: imgs[2].left, w2: imgs[2].w, rowBottom, top2: imgs[2].top }))
      }
    } else {
      check('O1 390 移动端单列宽≈382 gap≈20', imgs.length >= 2 && imgs.every((i) => Math.abs(i.w - expW) <= 1 && Math.abs(i.left - imgs[0].left) <= 1) && Math.abs((imgs[1].top - imgs[0].bottom) - 20) <= 1, JSON.stringify(imgs.slice(0, 2).map((i) => ({ w: i.w, l: i.left, t: i.top }))))
    }
    const allImgs = m.cats.flatMap((c) => c.images)
    check(`O1 ${width} 图片保持原比例不裁切且高=宽×原比例`, allImgs.length >= 5 && allImgs.every((i) => i.nw > 0 && Math.abs(i.h - i.w * (i.nh / i.nw)) <= 1.5), JSON.stringify(allImgs.slice(0, 2).map((i) => `${i.w}x${i.h}/${i.nw}x${i.nh}`)))
    if (width === 1440) {
      await front.locator('.env-img-btn').first().click()
      await front.waitForSelector('.env-lightbox', { timeout: 8000 })
      const opened = await front.locator('.env-lightbox > img').getAttribute('src')
      await front.keyboard.press('Escape')
      await front.waitForTimeout(300)
      check('O1 灯箱可打开并 Esc 关闭', Boolean(opened) && (await front.locator('.env-lightbox').count()) === 0, String(opened))
    }
  }

  // ===== 线上最小写入（API）：文案 marker + 临时类目/图片（复用站内静态图，不上传） =====
  const cfgPut = await apiJson('/admin/page-content/company', {
    method: 'PUT',
    body: JSON.stringify({ 'company.page.title': titleMarker, 'company.page.breadcrumb.about': crumbMarker, 'company.page.empty': emptyMarker }),
  }, token)
  check('O1 线上文案 marker 写入 200', cfgPut.status === 200, String(cfgPut.status))
  const catRes = await apiJson('/categories', { method: 'POST', body: JSON.stringify({ type: 'FACTORY', nameEn: catName, sort: 99, status: 'PUBLISHED' }) }, token)
  const tempCatId = catRes.data?.id || 0
  if (tempCatId) created.catIds.push(tempCatId)
  check('O1 线上临时工厂页类目创建 200', catRes.status === 200 && tempCatId > 0, String(catRes.status))
  let img1 = 0, img2 = 0
  if (tempCatId) {
    const i1 = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: tempCatId, imageUrl: '/images/about/factory-workshop-1.jpg', caption: 'ON Img 1 ' + ts, sort: 1 }) }, token)
    const i2 = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: tempCatId, imageUrl: '/images/about/factory-workshop-2.jpg', caption: 'ON Img 2 ' + ts, sort: 2 }) }, token)
    img1 = i1.data?.id || 0; img2 = i2.data?.id || 0
    if (img1) created.imageIds.push(img1)
    if (img2) created.imageIds.push(img2)
    check('O1 线上临时页面图创建 200（2 张）', i1.status === 200 && i2.status === 200 && img1 > 0 && img2 > 0, `${i1.status}/${i2.status}`)
  }
  const pubNow = (await apiJson('/company-page')).data || {}
  const pubTemp = pubNow.categories?.find((c) => c.id === tempCatId)
  check('O1 公开接口含临时类目 2 张图 + 文案 marker', pubTemp?.images.length === 2 && pubTemp.images[0].caption === 'ON Img 1 ' + ts, JSON.stringify(pubNow.categories?.map((c) => `${c.id}:${c.images.length}`)))
  await gotoRetry(front, BASE + '/factory')
  await front.waitForFunction((m) => (document.querySelector('.env-page-title')?.textContent || '').trim() === m, titleMarker, { timeout: 20000 }).catch(() => {})
  await front.waitForFunction((m) => Array.from(document.querySelectorAll('.env-category-title')).some((el) => (el.textContent || '').trim() === m), catName, { timeout: 20000 }).catch(() => {})
  await front.waitForTimeout(500)
  const liveInfo = await front.evaluate(() => ({
    title: document.querySelector('.env-page-title')?.textContent?.trim() || '',
    crumb: Array.from(document.querySelectorAll('.env-path-list li')).map((li) => li.textContent.trim()),
    cats: Array.from(document.querySelectorAll('.env-category')).map((cat) => ({ title: cat.querySelector('.env-category-title')?.textContent?.trim(), imgs: cat.querySelectorAll('.env-img-item img').length })),
  }))
  check('O1 前台实时显示文案 marker + 临时类目 2 图', liveInfo.title === titleMarker && liveInfo.crumb[1] === crumbMarker && liveInfo.cats.some((c) => c.title === catName && c.imgs === 2), JSON.stringify(liveInfo))
  // 立即清理临时写入并恢复文案
  for (const id of created.imageIds.slice()) { await apiJson('/admin/company-page/images/' + id, { method: 'DELETE' }, token); created.imageIds = created.imageIds.filter((x) => x !== id) }
  for (const id of created.catIds.slice()) { await apiJson('/categories/' + id, { method: 'DELETE' }, token); created.catIds = created.catIds.filter((x) => x !== id) }
  const restoreCfg = {}
  for (const key of COPY_KEYS) restoreCfg[key] = beforeConfig[key] ?? ''
  const restoreRes = await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify(restoreCfg) }, token)
  check('O1 线上文案恢复原值 200', restoreRes.status === 200, String(restoreRes.status))
  const pubRestored = (await apiJson('/company-page')).data || {}
  check('O1 清理后公开接口无临时类目', !pubRestored.categories?.some((c) => c.id === tempCatId) && !pubRestored.categories?.some((c) => String(c.nameEn || '').includes(ts)), JSON.stringify(pubRestored.categories?.map((c) => `${c.nameEn}:${c.images.length}`)))

  // 恢复后截图（避开自动重建窗口：失败重试）
  const shots = [[1920, 1080], [1440, 1000], [390, 844]]
  for (const [w, h] of shots) {
    await front.setViewportSize({ width: w, height: h })
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        await gotoRetry(front, BASE + '/factory')
        await front.waitForSelector('.env-gallery .env-img-item img', { timeout: 30000 })
        await front.waitForFunction(() => Array.from(document.querySelectorAll('.env-gallery img, .env-hero img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 25000 }).catch(() => {})
        await assertCss(front)
        await front.screenshot({ path: `${OUT}/factory-online-req52-${w}.png`, fullPage: false })
        break
      } catch (e) {
        if (attempt === 3) throw e
        await new Promise((r) => setTimeout(r, 8000))
      }
    }
  }
  check('O1 线上样本截图已保存', true)

  // 最终快照恢复断言
  const afterCfg = (await apiJson('/admin/page-content/company', {}, token)).data || {}
  const afterPublic = (await apiJson('/settings/public', {}, token)).data || {}
  check('快照恢复：管理配置 drift=0', COPY_KEYS.every((k) => (beforeConfig[k] ?? '') === (afterCfg[k] ?? '')))
  check('快照恢复：公开接口 drift=0', COPY_KEYS.every((k) => (beforePublic[k] ?? '') === (afterPublic[k] ?? '')))
  const afterPage = (await apiJson('/admin/company-page', {}, token)).data || {}
  check('快照恢复：首图未改动 drift=0', (afterPage.hero?.imageUrl || '') === (beforeHero || ''))
  check('快照恢复：无测试类目残留', !(afterPage.categories || []).some((c) => String(c.nameEn || '').includes(ts)))
  check('O1 后台/前台无 JS 错误', page && jsErrors.length === 0 && frontErrors.length === 0, [...jsErrors, ...frontErrors].slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    for (const id of created.imageIds) await apiJson('/admin/company-page/images/' + id, { method: 'DELETE' }, token)
    for (const id of created.catIds) await apiJson('/categories/' + id, { method: 'DELETE' }, token)
    const restoreCfg = {}
    for (const key of COPY_KEYS) restoreCfg[key] = beforeConfig[key] ?? ''
    await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify(restoreCfg) }, token)
  } catch (e) { console.log('cleanup err', e.message) }
  await browser.close()
  console.log(`\n==== REQ-52 线上验收 Company Environment: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
