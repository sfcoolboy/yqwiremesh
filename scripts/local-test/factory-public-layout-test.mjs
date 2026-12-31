import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const COPY_KEYS = ['company.page.title', 'company.page.breadcrumb.about', 'company.page.empty', 'seo.factory.title', 'seo.factory.description']
const IMG_URLS = [
  '/images/about/factory-workshop-1.jpg',
  '/images/about/factory-workshop-2.jpg',
  '/images/about/factory-workshop-3.jpg',
  '/images/about/factory-warehouse.jpg',
  '/images/about/factory-welding.jpg',
]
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
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  let data = null; try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, text }
}

const login = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (login.status !== 200) { console.error('login failed'); process.exit(1) }
const token = login.data.token
const beforeConfig = (await apiJson('/admin/page-content/company', {}, token)).data || {}
const beforePublic = (await apiJson('/settings/public', {}, token)).data || {}
const beforePage = (await apiJson('/admin/company-page', {}, token)).data || {}
const beforeHero = beforePage.hero?.imageUrl || ''
const beforeFactoryCats = (await apiJson('/categories/admin/list/FACTORY', {}, token)).data || []
const catStatusSnapshot = {}
for (const c of beforeFactoryCats) catStatusSnapshot[c.id] = c.status

const ts = String(Date.now()).slice(-6)
const catAName = 'CompanyEnv Mfg ' + ts
const catBName = 'CompanyEnv Lab ' + ts
const catDraftName = 'CompanyEnv Draft ' + ts
const titleMarker = 'Env' + ts
const crumbMarker = 'About' + ts
const emptyMarker = 'Empty' + ts
const created = { catIds: [], imageIds: [] }
const deselectedCats = []

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const createCat = async (name, sort, status) => {
  const r = await apiJson('/categories', { method: 'POST', body: JSON.stringify({ type: 'FACTORY', nameEn: name, sort, status }) }, token)
  if (r.data?.id) created.catIds.push(r.data.id)
  return r.data
}
const addImg = async (categoryId, url, caption, sort) => {
  const r = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId, imageUrl: url, caption, sort }) }, token)
  if (r.data?.id) created.imageIds.push(r.data.id)
  return r.data
}

try {
  // 文案/首图 fixture
  const cfgRes = await apiJson('/admin/page-content/company', {
    method: 'PUT',
    body: JSON.stringify({
      'company.page.title': titleMarker,
      'company.page.breadcrumb.about': crumbMarker,
      'company.page.empty': emptyMarker,
    }),
  }, token)
  check('P-L1 配置标题/面包屑/空状态 marker 保存 200', cfgRes.status === 200, String(cfgRes.status))
  const heroRes = await apiJson('/admin/company-page/hero', { method: 'PUT', body: JSON.stringify({ imageUrl: '' }) }, token)
  check('P-L1 首图清空（验证回退默认图）200', heroRes.status === 200, String(heroRes.status))
  // 临时下线已有发布工厂页类目，保证版式断言仅针对测试类目
  for (const c of beforeFactoryCats.filter((c) => c.status === 'PUBLISHED')) {
    const r = await apiJson('/categories/' + c.id, { method: 'PUT', body: JSON.stringify({ status: 'DRAFT' }) }, token)
    if (r.status === 200) deselectedCats.push(c.id)
  }

  const catA = await createCat(catAName, 1, 'PUBLISHED')
  const catB = await createCat(catBName, 2, 'PUBLISHED')
  const catDraft = await createCat(catDraftName, 0, 'DRAFT')
  check('P-L1 创建测试工厂页类目（2 发布 1 草稿）', Boolean(catA?.id) && Boolean(catB?.id) && Boolean(catDraft?.id))
  await addImg(catA.id, IMG_URLS[0], 'Mfg Caption A', 2)
  await addImg(catA.id, IMG_URLS[1], 'Mfg Caption B', 1)
  await addImg(catA.id, IMG_URLS[2], 'Mfg Caption C', 3)
  await addImg(catB.id, IMG_URLS[3], 'Lab Caption A', 1)
  await addImg(catB.id, IMG_URLS[4], 'Lab Caption B', 2)
  await addImg(catDraft.id, IMG_URLS[0], 'Draft Caption', 1)
  const pub = (await apiJson('/company-page')).data || {}
  check('P-L1 公开接口 hero 回退默认图', pub.heroImage === '/images/about/about-banner.jpg', String(pub.heroImage))
  const pubA = pub.categories?.find((c) => c.id === catA.id)
  const pubB = pub.categories?.find((c) => c.id === catB.id)
  check('P-L1 公开接口仅发布类目、排序/图片数正确、草稿隐藏', pubA?.images.length === 3 && pubB?.images.length === 2 && !pub.categories.some((c) => c.id === catDraft.id), JSON.stringify(pub.categories?.map((c) => `${c.id}:${c.images.length}`)))
  check('P-L1 公开接口图片按 sort asc（B/A/C）', pubA?.images[0]?.caption === 'Mfg Caption B' && pubA.images[1].caption === 'Mfg Caption A' && pubA.images[2].caption === 'Mfg Caption C', JSON.stringify(pubA?.images.map((i) => i.caption)))

  const waitReady = async () => {
    await page.waitForSelector('.env-gallery .env-img-item img', { timeout: 30000 })
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.env-gallery img')).every((img) => img.complete && img.naturalWidth > 0), { timeout: 30000 }).catch(() => {})
    await page.waitForFunction(() => Array.from(document.styleSheets).length >= 1 && (!document.fonts || document.fonts.status === 'loaded'), { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(500)
  }

  for (const width of [1920, 1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1080 })
    await page.goto(BASE + '/factory', { waitUntil: 'domcontentloaded' })
    await waitReady()
    const metrics = await page.evaluate(() => {
      const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), top: r.top, bottom: r.bottom, left: r.left, right: r.right } }
      const styleOf = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return { fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight, color: cs.color, bg: cs.backgroundColor, ta: cs.textAlign, mt: cs.marginTop, mb: cs.marginBottom, ff: cs.fontFamily, fit: cs.objectFit, display: cs.display, ws: cs.whiteSpace } }
      const cats = Array.from(document.querySelectorAll('.env-category')).map((cat) => ({
        title: cat.querySelector('.env-category-title')?.textContent?.trim() || '',
        titleStyle: (() => { const el = cat.querySelector('.env-category-title'); const cs = getComputedStyle(el); return { fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight, color: cs.color, ta: cs.textAlign, mt: cs.marginTop } })(),
        images: Array.from(cat.querySelectorAll('.env-img-item img')).map((img) => {
          const r = img.getBoundingClientRect()
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height, nw: img.naturalWidth, nh: img.naturalHeight, alt: img.getAttribute('alt') || '', src: img.getAttribute('src') || '', objectFit: getComputedStyle(img).objectFit }
        }),
      }))
      const pathLis = Array.from(document.querySelectorAll('.env-path-list li'))
      const beforeContent = pathLis[1] ? getComputedStyle(pathLis[1], '::before').content : ''
      return {
        container: rect('.env-main .env-layout'),
        hero: rect('.env-hero img'),
        heroStyle: styleOf('.env-hero img'),
        heroText: document.querySelector('.env-hero')?.innerText?.trim() || '',
        heroSrc: document.querySelector('.env-hero img')?.getAttribute('src') || '',
        heroNatural: (() => { const img = document.querySelector('.env-hero img'); return img ? `${img.naturalWidth}x${img.naturalHeight}` : '' })(),
        pathBar: rect('.env-path-bar'),
        pathBarStyle: styleOf('.env-path-bar'),
        pathListRect: rect('.env-path-list'),
        pathLi: styleOf('.env-path-list li a'),
        pathFirstColor: pathLis[0] ? getComputedStyle(pathLis[0].querySelector('a') || pathLis[0]).color : '',
        pathRestColor: pathLis[1] ? getComputedStyle(pathLis[1].querySelector('a') || pathLis[1]).color : '',
        pathItems: pathLis.map((li) => ({ text: li.textContent.trim(), href: li.querySelector('a')?.getAttribute('href') || '' })),
        beforeContent,
        h1Count: document.querySelectorAll('h1').length,
        h1Text: document.querySelector('.env-page-title')?.textContent?.trim() || '',
        h1Style: styleOf('.env-page-title'),
        cats,
        imgCount: document.querySelectorAll('.env-gallery .env-img-item img').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        inquiry: document.querySelectorAll('.ct-inquiry-form, .inquiry-form-wrap').length,
        bodyText: document.body.innerText,
        brokenImages: Array.from(document.querySelectorAll('.env-gallery img, .env-hero img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length,
        figcaptionCount: document.querySelectorAll('.env-gallery figcaption').length,
      }
    })
    const expContainer = width === 1920 ? 1464 : width === 1440 ? 1200 : width === 1024 ? 1004 : 382
    const expHeroH = width === 1920 ? 400 : width === 1440 ? 300 : 240
    const expPathH = width === 390 ? 61 : 60
    const expPathFs = width <= 1024 ? '16px' : '18px'
    check(`${width} 容器宽 ${expContainer} 且居中`, Math.abs(metrics.container.w - expContainer) <= 1 && Math.abs(metrics.container.x - Math.round((width - metrics.container.w) / 2)) <= 1, JSON.stringify(metrics.container))
    check(`${width} 首图高 ${expHeroH} cover 无叠字 加载成功`, Math.abs(metrics.hero.h - expHeroH) <= 1 && metrics.hero.w === width && metrics.heroStyle.fit === 'cover' && metrics.heroText === '' && metrics.heroNatural !== '0x0', JSON.stringify({ hero: metrics.hero, fit: metrics.heroStyle.fit, natural: metrics.heroNatural }))
    check(`${width} 首图 src 为默认回退图`, metrics.heroSrc === '/images/about/about-banner.jpg', metrics.heroSrc)
    check(`${width} 面包屑条高 ${expPathH} 灰底`, Math.abs(metrics.pathBar.h - expPathH) <= 1 && metrics.pathBarStyle.bg === 'rgb(239, 239, 239)', JSON.stringify({ h: metrics.pathBar.h, bg: metrics.pathBarStyle.bg }))
    check(`${width} 面包屑与容器左对齐`, Math.abs(metrics.pathListRect.x - metrics.container.x) <= 1 && Math.abs(metrics.pathListRect.w - expContainer) <= 1, JSON.stringify(metrics.pathListRect))
    check(`${width} 面包屑 3 项 Home>About>标题 且链接 / 与 /about`, metrics.pathItems.length === 3 && metrics.pathItems[0].text === 'Home' && metrics.pathItems[0].href === '/' && metrics.pathItems[1].text === crumbMarker && metrics.pathItems[1].href === '/about' && metrics.pathItems[2].text === titleMarker && metrics.beforeContent.includes('>'), JSON.stringify(metrics.pathItems))
    check(`${width} 面包屑字号/行高/颜色`, metrics.pathLi.fs === expPathFs && metrics.pathLi.lh === '38px' && metrics.pathFirstColor === 'rgb(32, 32, 32)' && metrics.pathRestColor === 'rgb(255, 144, 85)', JSON.stringify({ fs: metrics.pathLi.fs, lh: metrics.pathLi.lh, first: metrics.pathFirstColor, rest: metrics.pathRestColor }))
    check(`${width} H1 唯一/文案/32px 700 48px #212121 居中 margin30`, metrics.h1Count === 1 && metrics.h1Text === titleMarker && metrics.h1Style.fs === '32px' && metrics.h1Style.fw === '700' && metrics.h1Style.lh === '48px' && metrics.h1Style.color === 'rgb(33, 33, 33)' && metrics.h1Style.ta === 'center' && metrics.h1Style.mt === '30px' && metrics.h1Style.mb === '30px', JSON.stringify({ n: metrics.h1Count, s: metrics.h1Style }))
    check(`${width} 仅显示 2 个发布类目（草稿隐藏）且标题样式 20/700/30 #666 左对齐`, metrics.cats.length === 2 && metrics.cats[0].title === catAName && metrics.cats[1].title === catBName && metrics.cats.every((c) => c.titleStyle.fs === '20px' && c.titleStyle.fw === '700' && c.titleStyle.lh === '30px' && c.titleStyle.color === 'rgb(102, 102, 102)' && (c.titleStyle.ta === 'start' || c.titleStyle.ta === 'left')), JSON.stringify(metrics.cats.map((c) => ({ t: c.title, s: c.titleStyle }))))
    check(`${width} 页面图片总数=5 且无说明 figcaption、无询盘区`, metrics.imgCount === 5 && metrics.figcaptionCount === 0 && metrics.inquiry === 0 && !metrics.bodyText.includes('Write your message here'), JSON.stringify({ imgs: metrics.imgCount, inquiry: metrics.inquiry }))
    check(`${width} 无横向滚动、无破图`, metrics.overflow <= 1 && metrics.brokenImages === 0, `overflow=${metrics.overflow} broken=${metrics.brokenImages}`)
    // 图片布局
    const aImgs = metrics.cats[0].images
    const bImgs = metrics.cats[1].images
    if (width > 640) {
      const colW = (expContainer - 20) / 2
      const a0 = aImgs[0], a1 = aImgs[1], a2 = aImgs[2]
      const colGap = a1.left - a0.right
      const rowGap = a2.top - Math.max(a0.bottom, a1.bottom)
      check(`${width} PC 双列：两列等宽≈${colW.toFixed(1)} 列间距≈20`, Math.abs(a0.w - colW) <= 1 && Math.abs(a1.w - colW) <= 1 && Math.abs(a0.top - a1.top) <= 1 && Math.abs(colGap - 20) <= 1, JSON.stringify({ w0: a0.w, w1: a1.w, gap: colGap }))
      check(`${width} 奇数第 3 张占左列半宽（不拉伸）且行间距≈20`, Math.abs(a2.left - a0.left) <= 1 && Math.abs(a2.w - colW) <= 1 && Math.abs(rowGap - 20) <= 1, JSON.stringify({ left0: a0.left, left2: a2.left, w2: a2.w, rowGap }))
      check(`${width} 第二类目 2 图同一行等宽`, bImgs.length === 2 && Math.abs(bImgs[0].top - bImgs[1].top) <= 1 && Math.abs((bImgs[1].left - bImgs[0].right) - 20) <= 1 && Math.abs(bImgs[0].w - colW) <= 1, JSON.stringify(bImgs.map((i) => ({ w: i.w, l: i.left, t: i.top }))))
    } else {
      const cols = [aImgs[0], aImgs[1], aImgs[2], bImgs[0], bImgs[1]]
      check(`${width} 移动端单列宽≈${expContainer} gap≈20`, cols.every((i) => Math.abs(i.w - expContainer) <= 1 && Math.abs(i.left - cols[0].left) <= 1) && Math.abs(cols[1].top - cols[0].bottom - 20) <= 1 && Math.abs(cols[2].top - cols[1].bottom - 20) <= 1, JSON.stringify(cols.map((i) => ({ w: i.w, l: i.left, t: i.top }))))
    }
    const allImgs = [...aImgs, ...bImgs]
    check(`${width} 所有图片保持原比例不裁切（height=width×natural 比）`, allImgs.every((i) => i.nw > 0 && Math.abs(i.h - i.w * (i.nh / i.nw)) <= 1.5 && i.objectFit === 'fill'), JSON.stringify(allImgs.map((i) => `${i.w}x${i.h}/${i.nw}x${i.nh}`)))
    check(`${width} 图片 alt=caption（B/A/C/…）`, aImgs[0].alt === 'Mfg Caption B' && aImgs[1].alt === 'Mfg Caption A' && bImgs[0].alt === 'Lab Caption A', JSON.stringify(allImgs.map((i) => i.alt)))

    if (width === 1440) {
      // 灯箱交互
      await page.locator('.env-img-btn').first().click()
      await page.waitForSelector('.env-lightbox', { timeout: 5000 })
      const firstSrc = await page.locator('.env-lightbox > img').getAttribute('src')
      await page.locator('.env-lightbox-nav.next').click()
      await page.waitForTimeout(250)
      const nextSrc = await page.locator('.env-lightbox > img').getAttribute('src')
      check('P-L2 点击图片打开灯箱并可下一张', firstSrc === '/images/about/factory-workshop-2.jpg' && nextSrc === '/images/about/factory-workshop-1.jpg', `${firstSrc} -> ${nextSrc}`)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(250)
      check('P-L2 Esc 关闭灯箱', (await page.locator('.env-lightbox').count()) === 0)
    }
  }

  // 空状态：临时把所有发布 FACTORY 类目置为 DRAFT
  const allCatsNow = (await apiJson('/categories/admin/list/FACTORY', {}, token)).data || []
  for (const c of allCatsNow.filter((c) => c.status === 'PUBLISHED')) {
    const r = await apiJson('/categories/' + c.id, { method: 'PUT', body: JSON.stringify({ status: 'DRAFT' }) }, token)
    if (r.status === 200) deselectedCats.push(c.id)
  }
  const pubEmpty = (await apiJson('/company-page')).data || {}
  check('P-L2 全部类目草稿时公开接口无类目', (pubEmpty.categories?.length || 0) === 0, JSON.stringify(pubEmpty.categories?.length))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/factory', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.env-empty', { timeout: 20000 })
  await page.waitForTimeout(500)
  const emptyInfo = await page.evaluate(() => ({ text: document.querySelector('.env-empty')?.textContent?.trim(), h1: document.querySelectorAll('h1').length, imgs: document.querySelectorAll('.env-gallery img').length, crumbs: document.querySelectorAll('.env-path-list li').length }))
  check('P-L2 空状态显示文案、H1=1、无图片、面包屑仍在', emptyInfo.text === emptyMarker && emptyInfo.h1 === 1 && emptyInfo.imgs === 0 && emptyInfo.crumbs === 3, JSON.stringify(emptyInfo))
  check('P 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    for (const id of created.imageIds) await apiJson('/admin/company-page/images/' + id, { method: 'DELETE' }, token)
    for (const id of created.catIds) await apiJson('/categories/' + id, { method: 'DELETE' }, token)
    for (const id of deselectedCats) {
      if (!(id in catStatusSnapshot)) continue
      await apiJson('/categories/' + id, { method: 'PUT', body: JSON.stringify({ status: catStatusSnapshot[id] || 'PUBLISHED' }) }, token)
    }
    // 恢复配置与首图
    const restoreCfg = {}
    for (const key of COPY_KEYS) restoreCfg[key] = beforeConfig[key] ?? ''
    await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify(restoreCfg) }, token)
    await apiJson('/admin/company-page/hero', { method: 'PUT', body: JSON.stringify({ imageUrl: beforeHero || '' }) }, token)
    const afterCfg = (await apiJson('/admin/page-content/company', {}, token)).data || {}
    check('快照恢复：Company 配置 drift=0', COPY_KEYS.every((k) => (beforeConfig[k] ?? '') === (afterCfg[k] ?? '')))
    const afterPub = (await apiJson('/settings/public', {}, token)).data || {}
    check('快照恢复：公开接口 drift=0', COPY_KEYS.every((k) => (beforePublic[k] ?? '') === (afterPub[k] ?? '')))
    const afterPage = (await apiJson('/admin/company-page', {}, token)).data || {}
    check('快照恢复：首图 drift=0', (afterPage.hero?.imageUrl || '') === (beforeHero || ''), `${afterPage.hero?.imageUrl} vs ${beforeHero}`)
    const afterCats = (await apiJson('/categories/admin/list/FACTORY', {}, token)).data || []
    check('快照恢复：无测试类目/图片残留', !afterCats.some((c) => String(c.nameEn || '').includes(ts)) && (afterPage.categories || []).every((c) => !String(c.nameEn || '').includes(ts)))
    const afterSeed = afterCats.filter((c) => beforeFactoryCats.some((b) => b.id === c.id))
    check('快照恢复：原工厂页类目状态恢复', afterSeed.every((c) => c.status === catStatusSnapshot[c.id]))
  } catch (e) {
    check('快照恢复流程', false, e.message.split('\n')[0])
  }
  await browser.close()
  console.log(`\n==== REQ-52 前台 Company Environment 版式: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
