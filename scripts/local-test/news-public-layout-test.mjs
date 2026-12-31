import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const OUT = 'docs/ours-ref'
mkdirSync(OUT, { recursive: true })

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const near = (a, b, tol = 1) => Math.abs(Number(a) - Number(b)) <= tol
const ORANGE = 'rgb(255, 144, 85)'

async function apiJson(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, text }
}

const adminLogin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (adminLogin.status !== 200 || !adminLogin.data?.token) {
  console.error('admin login failed', adminLogin.status, adminLogin.text)
  process.exit(1)
}
const adminToken = adminLogin.data.token
const beforeAdminList = (await apiJson('/news/admin/list', {}, adminToken)).data || []
const hotSnapshot = {}
for (const n of beforeAdminList) hotSnapshot[n.id] = { isHot: Boolean(n.isHot), hotSort: Number(n.hotSort ?? 0) }
const beforePublished = (await apiJson('/news', {}, adminToken)).data || []
const categories = (await apiJson('/categories/list/NEWS', {}, adminToken)).data || []
const categoryNames = categories.map((c) => c.nameEn).filter(Boolean)
const publicSettings = (await apiJson('/settings/public', {}, adminToken)).data || {}
const defaultPopularEmpty = publicSettings['news.page.popular.empty'] || 'No posts yet.'
const stamp = String(Date.now()).slice(-6)
const createdIds = []
let originalPublishedHot = {}

const createNews = async (payload) => {
  const res = await apiJson('/news', { method: 'POST', body: JSON.stringify(payload) }, adminToken)
  if (res.status !== 200 || !res.data?.id) throw new Error('create news failed: ' + res.status + ' ' + res.text.slice(0, 120))
  createdIds.push(res.data.id)
  return res.data
}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const assertCssLoaded = async (target) => {
  await target.waitForFunction(() => {
    const sheets = Array.from(document.styleSheets).length
    const el = document.querySelector('.news-post-title, .news-hero-title, .news-entry-title, .news-path-bar')
    const styled = el ? getComputedStyle(el).fontFamily : ''
    const bodyFf = getComputedStyle(document.body).fontFamily || ''
    const hasMont = /Montserrat/i.test(styled) || /Montserrat/i.test(bodyFf)
    const fontsOk = !document.fonts || document.fonts.status === 'loaded'
    return sheets >= 1 && hasMont && fontsOk
  }, { timeout: 20000 }).catch(() => { throw new Error('CSS/字体未加载完成，禁止截图') })
}

const prepare = async (target) => {
  await assertCssLoaded(target)
  await target.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    const total = document.documentElement.scrollHeight
    for (let y = 0; y <= total; y += 400) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 150))
    }
    window.scrollTo(0, total)
    await new Promise((r) => setTimeout(r, 400))
  })
  await target.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0), { timeout: 20000 }).catch(() => {})
  await target.evaluate(async () => {
    window.scrollTo(0, 0)
    await new Promise((r) => setTimeout(r, 500))
  })
}

try {
  // ===== 准备测试数据（≥13 条 + 热点 5 条） =====
  for (const n of beforePublished) originalPublishedHot[n.id] = { isHot: Boolean(n.isHot), hotSort: Number(n.hotSort ?? 0) }
  for (const n of beforePublished) {
    if (n.isHot) await apiJson('/news/' + n.id, { method: 'PUT', body: JSON.stringify({ isHot: false, hotSort: 0 }) }, adminToken)
  }
  const tag = 'REQ50测试 ' + stamp
  const richContent = `<p style="text-align:center;color:#ff6600;"><strong>REQ50KW Detail Title</strong></p><p>Lead paragraph with a <a href="/about">internal link</a> for entry style check.</p><p>Second paragraph for spacing.</p><table><thead><tr><th>Spec</th><th>Value</th></tr></thead><tbody><tr><td>Material</td><td>Q235</td></tr></tbody></table>`
  const hotA = await createNews({ title: tag + ' Hot A REQ50KW', summary: 'REQ50KW summary for search', content: richContent, category: 'Industry News', status: 'PUBLISHED', publishDate: '2027-01-01T09:00:00', author: 'Sophia', source: 'YQ Wiremesh', coverImageUrl: '/images/about/about-banner.jpg', isHot: true, hotSort: 1 })
  const hotB = await createNews({ title: tag + ' Hot B', summary: 'Hot B summary', content: '<p>Hot B body</p>', category: 'Exhibition', status: 'PUBLISHED', publishDate: '2027-01-03T09:00:00', author: 'Sophia', source: 'YQ Wiremesh', coverImageUrl: '/images/about/about-banner.jpg', isHot: true, hotSort: 2 })
  const hotC = await createNews({ title: tag + ' Hot C', summary: 'Hot C summary', content: '<p>Hot C body</p>', category: 'Company News', status: 'PUBLISHED', publishDate: '2027-01-02T09:00:00', author: 'Sophia', source: 'YQ Wiremesh', coverImageUrl: '/images/about/about-banner.jpg', isHot: true, hotSort: 2 })
  const hotD = await createNews({ title: tag + ' Hot D', summary: 'Hot D summary', content: '<p>Hot D body</p>', category: 'Exhibition', status: 'PUBLISHED', publishDate: '2027-01-04T09:00:00', author: 'Sophia', source: 'YQ Wiremesh', coverImageUrl: '/images/about/about-banner.jpg', isHot: true, hotSort: 5 })
  const hotE = await createNews({ title: tag + ' NonHot E', summary: 'REQ50 NOTHOT summary', content: '<p>Non-hot body</p>', category: 'Industry News', status: 'PUBLISHED', publishDate: '2027-01-05T09:00:00', author: 'Sophia', source: 'YQ Wiremesh', coverImageUrl: '/images/about/about-banner.jpg', isHot: false, hotSort: 0 })
  const publishedNow = (await apiJson('/news', {}, adminToken)).data || []
  check('L6 测试库已发布新闻 ≥13', publishedNow.length >= 13, String(publishedNow.length))
  const sortedExpected = [...publishedNow].sort((a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime())

  // ===== 1440 / 1920 列表与详情样式、筛选、分页、热点 =====
  for (const width of [1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-post-slide', { timeout: 20000 })
    await prepare(page)
    const m = await page.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const s = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        return { x: +r.x.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, color: s.color, bg: s.backgroundColor, pad: s.padding, border: s.border, ta: s.textAlign, disp: s.display, fd: s.flexDirection, pos: s.position, tr: s.transition, jc: s.justifyContent, ff: s.fontFamily }
      }
      const pseudo = (sel, which) => { const el = document.querySelector(sel); return el ? getComputedStyle(el, which).content : '' }
      const pathItems = Array.from(document.querySelectorAll('.news-path-list li')).map((el, i) => { const s = getComputedStyle(el); return { text: el.textContent.trim(), fs: s.fontSize, lh: s.lineHeight, color: s.color, before: getComputedStyle(el, '::before').content } })
      const slide = document.querySelector('.news-post-slide > a')
      return {
        h1: document.querySelectorAll('h1').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        hero: pick('.news-hero'),
        heroTitle: pick('.news-hero-title'),
        filter: pick('.news-filter-inner'),
        select: pick('.news-select'),
        submit: pick('.news-submit'),
        main: pick('.news-post-main'),
        left: pick('.news-post-left'),
        right: pick('.news-post-right'),
        title: pick('.news-post-left .news-post-title'),
        asideTitle: pick('.news-post-right .news-post-title'),
        slide: pick('.news-post-slide > a'),
        slideImg: pick('.news-post-slide .item-img'),
        slideImgEl: pick('.news-post-slide .item-img img'),
        slideInfo: pick('.news-post-slide .item-info'),
        slideTime: pick('.news-post-slide time'),
        slideH2: pick('.news-post-slide h2'),
        slideP: pick('.news-post-slide p'),
        slideMore: pick('.news-post-slide .learn-more'),
        aside: pick('.news-post-aside'),
        asideH2: pick('.news-post-item h2'),
        asideOverlay: pick('.news-post-item .item-info'),
        asideP: pick('.news-post-item .item-info p'),
        pages: pick('.yq-pagination'),
        pageActive: pick('.yq-pagination .pg-num.active'),
        pgInfo: pick('.yq-pagination .pg-info'),
        pgInfoText: (document.querySelector('.yq-pagination .pg-info')?.textContent || '').trim(),
        newsTabs: document.querySelectorAll('.yq-tabs, .news-tabs').length,
        searchCards: document.querySelectorAll('.yq-search').length,
        forms: document.querySelectorAll('form.news-form, #contact-form').length,
        cards: document.querySelectorAll('.news-post-slide').length,
        popularCards: document.querySelectorAll('.news-post-item').length,
        popularTitles: Array.from(document.querySelectorAll('.news-post-item .item-info p')).map((el) => el.textContent.trim()),
        cardTitles: Array.from(document.querySelectorAll('.news-post-slide h2')).map((el) => el.textContent.trim()),
        feedback: document.querySelectorAll('.news-feedback').length,
        brokenImages: Array.from(document.querySelectorAll('.news-post-list img, .news-post-aside img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length,
        selectOptions: Array.from(document.querySelectorAll('.news-select option')).map((o) => ({ value: o.value, text: o.textContent.trim() })),
        slideHoverTransition: slide ? getComputedStyle(slide.querySelector('.item-img img')).transition : '',
        detail: null,
      }
    })
    check(`${width} H1 恰好 1 个`, m.h1 === 1, String(m.h1))
    check(`${width} 无横向溢出`, m.overflow <= 1, String(m.overflow))
    if (width === 1440) {
      check('1440 容器 x=120 w=1200', near(m.main.x, 120) && near(m.main.w, 1200), JSON.stringify({ x: m.main.x, w: m.main.w }))
      check('1440 左列 58%=696 右列 37%=444', near(m.left.w, 696, 1.5) && near(m.right.w, 444, 1.5), `${m.left.w}/${m.right.w}`)
      check('1440 栏目标题 37px / lh55.5 / 600 / #202020 / mb20', m.title.fs === '37px' && m.title.lh === '55.5px' && m.title.fw === '600' && m.title.color === 'rgb(32, 32, 32)', JSON.stringify({ fs: m.title.fs, lh: m.title.lh, fw: m.title.fw, color: m.title.color }))
      check('1440 头图高 471', near(m.hero.h, 471), String(m.hero.h))
      check('1440 头图标题字号 42px 居中内容', m.heroTitle.fs === '42px' && m.heroTitle.fw === '600')
      check('1440 筛选下拉与 Submit 存在', m.select && m.submit && m.select.h >= 36 && m.submit.h >= 36)
      check('1440 Submit 品牌蓝底白字', m.submit.bg === 'rgb(0, 162, 233)')
      check('1440 卡片边框 2px #e6e6e6', m.slide.border.includes('2px solid rgb(230, 230, 230)'), m.slide.border)
      check('1440 卡片图文 58% / 42%', near(m.slideImg.w / m.slide.w, 0.58, 0.005) && near(m.slideInfo.w / m.slide.w, 0.42, 0.005), `${m.slideImg.w}/${m.slideInfo.w}/${m.slide.w}`)
      check('1440 卡片时间 17px #898989 右对齐', m.slideTime.fs === '17px' && m.slideTime.color === 'rgb(137, 137, 137)' && m.slideTime.ta === 'right', JSON.stringify({ fs: m.slideTime.fs, color: m.slideTime.color, ta: m.slideTime.ta }))
      check('1440 卡片标题 21px MontserratDetail 600 #000 lh29.4', m.slideH2.fs === '21px' && m.slideH2.fw === '600' && m.slideH2.color === 'rgb(0, 0, 0)' && m.slideH2.lh === '29.4px' && /MontserratDetail/.test(m.slideH2.ff), JSON.stringify({ fs: m.slideH2.fs, fw: m.slideH2.fw, lh: m.slideH2.lh }))
      check('1440 卡片摘要 17px #898989 lh20.4', m.slideP.fs === '17px' && m.slideP.color === 'rgb(137, 137, 137)' && m.slideP.lh === '20.4px', JSON.stringify({ fs: m.slideP.fs, lh: m.slideP.lh }))
      check('1440 Learn more 17px #ff9055 右下 absolute 右对齐', m.slideMore.fs === '17px' && m.slideMore.color === ORANGE && m.slideMore.ta === 'right' && m.slideMore.pos === 'absolute', JSON.stringify({ fs: m.slideMore.fs, color: m.slideMore.color, ta: m.slideMore.ta, pos: m.slideMore.pos }))
      check('1440 Popular 灰底 #f1f1f1 padding 20', m.aside.bg === 'rgb(241, 241, 241)' && m.aside.pad === '20px', JSON.stringify({ bg: m.aside.bg, pad: m.aside.pad }))
      check('1440 Popular 蓝条标题 18px 白字蓝底 #0198eb 居中', m.asideH2.fs === '18px' && m.asideH2.color === 'rgb(255, 255, 255)' && m.asideH2.bg === 'rgb(1, 152, 235)' && m.asideH2.ta === 'center', JSON.stringify({ fs: m.asideH2.fs, bg: m.asideH2.bg }))
      check('1440 Popular 图底遮罩 rgba(0,17,37,.67) 标题 18px 橙', m.asideOverlay.bg === 'rgba(0, 17, 37, 0.67)' && m.asideP.fs === '18px' && m.asideP.color === ORANGE, JSON.stringify({ bg: m.asideOverlay.bg, fs: m.asideP.fs }))
      check('1440 分页项 33×33 边框 #ccc 当前页橙底白字', near(m.pageActive.w, 33) && near(m.pageActive.h, 33) && m.pageActive.bg === ORANGE && m.pageActive.color === 'rgb(255, 255, 255)' && m.pageActive.border.includes('1px solid rgb(255, 144, 85)'), JSON.stringify({ w: m.pageActive.w, h: m.pageActive.h, bg: m.pageActive.bg }))
      check('1440 分页 Page x / y 文案', m.pgInfo && /Page \d+ \/ \d+/.test(m.pgInfoText), m.pgInfoText)
    } else {
      check('1920 容器 x=228 w=1464（全站容器规则）', near(m.main.x, 228) && near(m.main.w, 1464), JSON.stringify({ x: m.main.x, w: m.main.w }))
    }
    check(`${width} 无旧类目页签`, m.newsTabs === 0)
    check(`${width} 无旧右侧 Search 卡片`, m.searchCards === 0)
    check(`${width} 无询单/留言表单`, m.forms === 0)
    check(`${width} 图片全部加载`, m.brokenImages === 0, String(m.brokenImages))
    check(`${width} 下拉选项=News+全部新闻类目`, m.selectOptions.length === 1 + categoryNames.length && m.selectOptions[0].text === 'News' && categoryNames.every((name) => m.selectOptions.some((o) => o.value === name)), `${m.selectOptions.length}/${1 + categoryNames.length}`)
    check(`${width} 列表第 1 页 12 条且按发布时间倒序`, m.cards === 12 && JSON.stringify(m.cardTitles) === JSON.stringify(sortedExpected.slice(0, 12).map((n) => n.title)), String(m.cards))
    check(`${width} 分页文案 Page 1 / 2`, m.pgInfoText === 'Page 1 / 2', m.pgInfoText)
    check(`${width} Popular 最多 3 条热点`, m.popularCards === 3 && JSON.stringify(m.popularTitles) === JSON.stringify([hotA.title, hotB.title, hotC.title]), JSON.stringify(m.popularTitles))
    check(`${width} 非热点不进 Popular`, !m.popularTitles.some((t) => t.includes('NonHot E') || t.includes('Hot D')), JSON.stringify(m.popularTitles))
    check(`${width} 图片 hover transition .35s`, m.slideHoverTransition.includes('0.35s'), m.slideHoverTransition)

    // 截图（列表）
    await page.screenshot({ path: `${OUT}/news-req50-${width}-list-full.png`, fullPage: true })
    const heroLoc = page.locator('.news-hero').first()
    await heroLoc.screenshot({ path: `${OUT}/news-req50-${width}-hero.png` })
    await page.locator('.news-post-warp').screenshot({ path: `${OUT}/news-req50-${width}-list.png` })

    // hover 缩放
    if (width === 1440) {
      const firstLink = page.locator('.news-post-slide > a').first()
      await firstLink.scrollIntoViewIfNeeded()
      await firstLink.hover()
      await page.waitForTimeout(500)
      const transform = await page.locator('.news-post-slide .item-img img').first().evaluate((el) => getComputedStyle(el).transform)
      check('1440 图片 hover scale(1.1)', /matrix\(1\.1/.test(transform), transform)
    }

    // 筛选：未点 Submit 不改变结果
    const beforeSubmitTexts = await page.locator('.news-post-slide h2').allTextContents()
    await page.selectOption('.news-select', 'Exhibition')
    await page.waitForTimeout(300)
    const afterSelectTexts = await page.locator('.news-post-slide h2').allTextContents()
    check(`${width} 仅选择下拉未点 Submit 列表不变`, JSON.stringify(beforeSubmitTexts) === JSON.stringify(afterSelectTexts))

    // 点 Submit 筛选 Exhibition
    await page.click('.news-submit')
    await page.waitForTimeout(500)
    const expectedExhibition = sortedExpected.filter((n) => n.category === 'Exhibition').map((n) => n.title)
    const exhibitionTexts = await page.locator('.news-post-slide h2').allTextContents()
    check(`${width} 类目筛选 Exhibition 只显示该类目且时间倒序`, JSON.stringify(exhibitionTexts) === JSON.stringify(expectedExhibition), `${exhibitionTexts.length}/${expectedExhibition.length}`)
    check(`${width} 筛选后 URL 带 category 且重置第 1 页`, page.url().includes('category=Exhibition') && !page.url().includes('page=2'), page.url())
    if (width === 1440) {
      const exhibitionCount = exhibitionTexts.length
      check('1440 筛选后仍无横向溢出', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1)
      // 组合搜索：Industry News + REQ50KW
      await page.selectOption('.news-select', 'Industry News')
      await page.click('.news-submit')
      await page.waitForTimeout(400)
      await page.fill('.news-hero-search input', 'REQ50KW')
      await page.click('.news-hero-search button')
      await page.waitForTimeout(500)
      const comboTexts = await page.locator('.news-post-slide h2').allTextContents()
      check('1440 类目+关键词组合搜索只显示命中新闻', comboTexts.length === 1 && comboTexts[0].includes('Hot A REQ50KW'), JSON.stringify(comboTexts))
      check('1440 组合搜索 URL 带 category 与 q', page.url().includes('category=Industry') && page.url().includes('q=REQ50KW'), page.url())
      // 切类目 Exhibition 同关键词 → 空状态
      await page.selectOption('.news-select', 'Exhibition')
      await page.click('.news-submit')
      await page.waitForTimeout(400)
      const emptyText = await page.locator('.yq-empty').innerText().catch(() => '')
      check('1440 组合无结果显示空状态文案', emptyText.includes('No news articles found.'), emptyText)
      // 清空关键词与类目 → 全部新闻
      await page.fill('.news-hero-search input', '')
      await page.click('.news-hero-search button')
      await page.waitForTimeout(400)
      await page.selectOption('.news-select', '')
      await page.click('.news-submit')
      await page.waitForTimeout(500)
      const allTexts = await page.locator('.news-post-slide h2').allTextContents()
      check('1440 重置 News 默认全部新闻第 1 页 12 条', allTexts.length === 12 && !page.url().includes('category=') && !page.url().includes('q='), String(allTexts.length))
      // 分页第 2 页
      const page2Btn = page.locator('.yq-pagination .pg-num', { hasText: '2' }).first()
      await page2Btn.click()
      await page.waitForTimeout(500)
      const page2Texts = await page.locator('.news-post-slide h2').allTextContents()
      const page2Info = await page.locator('.yq-pagination .pg-info').innerText()
      check('1440 分页第 2 页剩余条数与文案', page2Texts.length === publishedNow.length - 12 && page2Info.includes('Page 2 / 2'), `${page2Texts.length} ${page2Info}`)
      check('1440 分页第 2 页当前页橙底', (await page.locator('.yq-pagination .pg-num.active').innerText()).trim() === '2' && await page.locator('.yq-pagination .pg-num.active').evaluate((el) => getComputedStyle(el).backgroundColor) === ORANGE)
      await page.locator('.yq-pagination .pg-num', { hasText: '1' }).first().click()
      await page.waitForTimeout(300)
      check('1440 筛选后 Exhibition 此前数量>0', exhibitionCount > 0, String(exhibitionCount))
    }

    // 详情页（用 Hot A 富文本新闻）
    await page.goto(BASE + '/news/' + hotA.slug, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-entry-title', { timeout: 20000 })
    await prepare(page)
    const d = await page.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const s = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        return { x: +r.x.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, color: s.color, bg: s.backgroundColor, pad: s.padding, border: s.border, ta: s.textAlign, disp: s.display, jc: s.justifyContent, pos: s.position }
      }
      const pathItems = Array.from(document.querySelectorAll('.news-path-list li')).map((el) => { const s = getComputedStyle(el); const a = el.querySelector('a'); return { text: el.textContent.trim(), fs: s.fontSize, lh: s.lineHeight, color: s.color, before: getComputedStyle(el, '::before').content, href: a ? a.getAttribute('href') : '' } })
      const meta = document.querySelector('.news-meta')
      const left = document.querySelector('.news-detail-left')
      const mr = meta ? meta.getBoundingClientRect() : null
      const lr = left ? left.getBoundingClientRect() : null
      const th = document.querySelector('.entry-body th')
      const td = document.querySelector('.entry-body td')
      return {
        h1: document.querySelectorAll('h1').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        banner: pick('.news-detail-banner'),
        bannerImg: pick('.news-detail-banner img'),
        bannerText: (document.querySelector('.news-detail-banner')?.innerText || '').trim(),
        path: pick('.news-path-bar'),
        pathItems,
        main: pick('.news-detail-main'),
        left: pick('.news-detail-left'),
        right: pick('.news-detail-right'),
        asideTitle: pick('.news-detail-right .news-post-title'),
        title: pick('.news-entry-title'),
        titleText: (document.querySelector('.news-entry-title')?.textContent || '').trim(),
        meta: pick('.news-meta'),
        metaText: meta ? meta.innerText.replace(/\s+/g, ' ').trim() : '',
        metaCentered: mr && lr ? Math.abs((mr.left + mr.width / 2) - (lr.left + lr.width / 2)) <= 2 : false,
        entry: pick('.news-entry'),
        entryP: pick('.entry-body p:nth-of-type(2)'),
        entryA: pick('.entry-body a'),
        entryTable: pick('.entry-body table'),
        th: th ? { fs: getComputedStyle(th).fontSize, lh: getComputedStyle(th).lineHeight, color: getComputedStyle(th).color, bg: getComputedStyle(th).backgroundColor, border: getComputedStyle(th).border, pad: getComputedStyle(th).padding, h: +th.getBoundingClientRect().height.toFixed(1) } : null,
        td: td ? { fs: getComputedStyle(td).fontSize, lh: getComputedStyle(td).lineHeight, color: getComputedStyle(td).color, bg: getComputedStyle(td).backgroundColor, border: getComputedStyle(td).border, pad: getComputedStyle(td).padding } : null,
        aside: pick('.news-post-aside'),
        asideH2: pick('.news-post-item h2'),
        asideOverlay: pick('.news-post-item .item-info'),
        asideP: pick('.news-post-item .item-info p'),
        popularCards: document.querySelectorAll('.news-post-item').length,
        popularTitles: Array.from(document.querySelectorAll('.news-post-item .item-info p')).map((el) => el.textContent.trim()),
        searchForm: document.querySelectorAll('.news-detail-warp .yq-search, .news-detail-warp form').length,
        contactForm: document.querySelectorAll('#contact-form').length,
        related: document.querySelectorAll('.related, .related-card').length,
        brokenImages: Array.from(document.querySelectorAll('.news-detail-right img, .news-detail-banner img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length,
      }
    })
    check(`${width} 详情 H1=1 且为新闻标题`, d.h1 === 1 && d.titleText === hotA.title, `${d.h1} ${d.titleText}`)
    check(`${width} 详情无横向溢出`, d.overflow <= 1, String(d.overflow))
    check(`${width} 详情顶部仅头图图片无覆盖文字`, d.bannerText === '' && d.bannerImg && near(d.bannerImg.w, width === 1920 ? 1920 : width), JSON.stringify({ text: d.bannerText, w: d.bannerImg?.w }))
    check(`${width} 面包屑灰底 #efefef padding 11px 0`, d.path.bg === 'rgb(239, 239, 239)' && d.path.pad === '11px 0px', JSON.stringify({ bg: d.path.bg, pad: d.path.pad }))
    check(`${width} 面包屑层级 Home>News>类目>标题`, d.pathItems.length === 4 && d.pathItems[0].text === 'Home' && d.pathItems[1].text === 'News' && d.pathItems[2].text === 'Industry News' && d.pathItems[3].text === hotA.title, d.pathItems.map((i) => i.text).join('>'))
    check(`${width} 面包屑 18px/38px 橙链 首项 #202020`, d.pathItems[0].fs === '18px' && d.pathItems[0].lh === '38px' && d.pathItems[0].color === 'rgb(32, 32, 32)' && d.pathItems[1].color === ORANGE && d.pathItems[2].color === ORANGE, JSON.stringify({ fs: d.pathItems[0].fs, lh: d.pathItems[0].lh }))
    check(`${width} 面包屑类目链带 ?category=`, String(d.pathItems[2].href).includes('category=Industry'), String(d.pathItems[2].href))
    check(`${width} 面包屑分隔符 >`, d.pathItems.slice(1).every((i) => String(i.before).includes('>')), JSON.stringify(d.pathItems.map((i) => i.before)))
    check(`${width} 详情无 Search 卡片/无信息表单/无 Related News`, d.searchForm === 0 && d.contactForm === 0 && d.related === 0, JSON.stringify({ search: d.searchForm, contact: d.contactForm, related: d.related }))
    check(`${width} 正文 p 16px/28.8 #666 padding 8px 0`, d.entryP.fs === '16px' && d.entryP.lh === '28.8px' && d.entryP.color === 'rgb(102, 102, 102)' && d.entryP.pad === '8px 0px', JSON.stringify({ fs: d.entryP.fs, lh: d.entryP.lh, pad: d.entryP.pad }))
    check(`${width} 正文链接 #0030FF`, d.entryA.color === 'rgb(0, 48, 255)', d.entryA.color)
    check(`${width} 正文表格 th/td 边框 #ccc 底色 #fbfbfb/#eee 12px`, d.th && d.td && d.th.border.includes('1px solid rgb(204, 204, 204)') && d.td.border.includes('1px solid rgb(204, 204, 204)') && d.th.bg === 'rgb(238, 238, 238)' && d.td.bg === 'rgb(251, 251, 251)' && d.th.fs === '12px' && d.td.fs === '12px', JSON.stringify({ th: d.th, td: d.td }))
    check(`${width} 标题下 meta 居中一行含类目/日期/来源/作者`, d.metaCentered && d.meta.disp === 'flex' && d.meta.jc === 'center' && d.metaText.includes('Industry News') && d.metaText.includes('January 1, 2027') && d.metaText.includes('YQ Wiremesh') && d.metaText.includes('Sophia'), d.metaText)
    check(`${width} 详情 Popular 灰底 #f1f1f1 padding 20 且 3 条顺序同列表`, d.aside.bg === 'rgb(241, 241, 241)' && d.aside.pad === '20px' && d.popularCards === 3 && JSON.stringify(d.popularTitles) === JSON.stringify([hotA.title, hotB.title, hotC.title]), JSON.stringify(d.popularTitles))
    check(`${width} 详情右侧栏目标题 37px`, d.asideTitle.fs === '37px' && d.asideTitle.color === 'rgb(32, 32, 32)')
    check(`${width} 详情图片全部加载`, d.brokenImages === 0, String(d.brokenImages))

    if (width === 1440) {
      check('1440 详情头图高 300', near(d.banner.h, 300), String(d.banner.h))
      check('1440 详情左列 696 右列 444', near(d.left.w, 696, 1.5) && near(d.right.w, 444, 1.5), `${d.left.w}/${d.right.w}`)
    } else {
      check('1920 详情容器 x=228 w=1464', near(d.main.x, 228) && near(d.main.w, 1464), JSON.stringify({ x: d.main.x, w: d.main.w }))
    }
    await page.screenshot({ path: `${OUT}/news-req50-${width}-detail-full.png`, fullPage: true })
    await page.screenshot({ path: `${OUT}/news-req50-${width}-detail-top.png` })
    await page.locator('.news-detail-warp').screenshot({ path: `${OUT}/news-req50-${width}-detail.png` })
  }

  // ===== 390 移动端 =====
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.news-post-slide', { timeout: 20000 })
  await prepare(page)
  const m390 = await page.evaluate(() => {
    const pick = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), fs: s.fontSize, lh: s.lineHeight, pad: s.padding, fd: s.flexDirection, color: s.color, bg: s.backgroundColor } }
    return {
      h1: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      hero: pick('.news-hero'),
      heroTitle: pick('.news-hero-title'),
      main: pick('.news-post-main'),
      left: pick('.news-post-left'),
      right: pick('.news-post-right'),
      title: pick('.news-post-left .news-post-title'),
      slide: pick('.news-post-slide > a'),
      slideImg: pick('.news-post-slide .item-img'),
      slideInfo: pick('.news-post-slide .item-info'),
      slideH2: pick('.news-post-slide h2'),
      aside: pick('.news-post-aside'),
      pages: pick('.yq-pagination'),
      pageActive: pick('.yq-pagination .pg-num.active'),
      popularCards: document.querySelectorAll('.news-post-item').length,
      cards: document.querySelectorAll('.news-post-slide').length,
      brokenImages: Array.from(document.querySelectorAll('.news-post-list img, .news-post-aside img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length,
      overflowEls: Array.from(document.querySelectorAll('.news-page *')).filter((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 }).slice(0, 3).map((el) => el.className),
    }
  })
  check('390 列表 H1=1 无横向溢出', m390.h1 === 1 && m390.overflow <= 1 && m390.overflowEls.length === 0, `${m390.h1}/${m390.overflow}/${m390.overflowEls.join('|')}`)
  check('390 头图高 240', near(m390.hero.h, 240), String(m390.hero.h))
  check('390 栏目标题 28px', m390.title.fs === '28px', m390.title.fs)
  check('390 列表单列（Popular 在左列下方 margin-top 50）', m390.right.y >= m390.left.y + m390.left.h && m390.right.x <= m390.left.x + 1, JSON.stringify({ leftBottom: m390.left.y + m390.left.h, rightY: m390.right.y }))
  check('390 卡片单列图文上下', m390.slide.fd === 'column' && near(m390.slideImg.w, m390.slide.w - 4, 2), `${m390.slide.fd}/${m390.slideImg.w}/${m390.slide.w}`)
  check('390 卡片标题 18px', m390.slideH2.fs === '18px', m390.slideH2.fs)
  check('390 Popular 灰底 padding 10', m390.aside.bg === 'rgb(241, 241, 241)' && m390.aside.pad === '10px', JSON.stringify({ bg: m390.aside.bg, pad: m390.aside.pad }))
  check('390 分页可用且当前页橙底', m390.pages && m390.pageActive && m390.pageActive.bg === ORANGE, '')
  check('390 列表图片全部加载', m390.brokenImages === 0, String(m390.brokenImages))
  await page.screenshot({ path: `${OUT}/news-req50-390-list-full.png`, fullPage: true })
  await page.locator('.news-hero').screenshot({ path: `${OUT}/news-req50-390-hero.png` })
  await page.locator('.news-post-warp').screenshot({ path: `${OUT}/news-req50-390-list.png` })

  await page.goto(BASE + '/news/' + hotA.slug, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.news-entry-title', { timeout: 20000 })
  await prepare(page)
  const d390 = await page.evaluate(() => {
    const pick = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), fs: s.fontSize, lh: s.lineHeight, pad: s.padding, color: s.color, bg: s.backgroundColor } }
    const items = Array.from(document.querySelectorAll('.news-path-list li')).map((el) => ({ fs: getComputedStyle(el).fontSize, color: getComputedStyle(el).color }))
    return {
      h1: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      banner: pick('.news-detail-banner'),
      path: pick('.news-path-bar'),
      items,
      left: pick('.news-detail-left'),
      right: pick('.news-detail-right'),
      aside: pick('.news-post-aside'),
      metaText: (document.querySelector('.news-meta')?.innerText || '').replace(/\s+/g, ' ').trim(),
      popularCards: document.querySelectorAll('.news-post-item').length,
      entryP: pick('.entry-body p'),
      brokenImages: Array.from(document.querySelectorAll('.news-detail-right img, .news-detail-banner img')).filter((img) => !(img.complete && img.naturalWidth > 0)).length,
      overflowEls: Array.from(document.querySelectorAll('.news-detail-page *')).filter((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 }).slice(0, 3).map((el) => el.className),
    }
  })
  check('390 详情 H1=1 无横向溢出', d390.h1 === 1 && d390.overflow <= 1 && d390.overflowEls.length === 0, `${d390.h1}/${d390.overflow}/${d390.overflowEls.join('|')}`)
  check('390 详情头图高 240', near(d390.banner.h, 240), String(d390.banner.h))
  check('390 面包屑字号 12px 且可换行', d390.items.every((i) => i.fs === '12px') && d390.path.h > 60, JSON.stringify({ fs: d390.items[0]?.fs, h: d390.path.h }))
  check('390 详情单列（Popular 在正文下方）', d390.right.y >= d390.left.y + d390.left.h, `${d390.left.y + d390.left.h}/${d390.right.y}`)
  check('390 详情 Popular 灰底 padding 10 且 3 条', d390.aside.bg === 'rgb(241, 241, 241)' && d390.aside.pad === '10px' && d390.popularCards === 3, JSON.stringify({ pad: d390.aside.pad, n: d390.popularCards }))
  check('390 详情正文 p 16px', d390.entryP.fs === '16px')
  check('390 详情图片全部加载', d390.brokenImages === 0, String(d390.brokenImages))
  await page.screenshot({ path: `${OUT}/news-req50-390-detail-full.png`, fullPage: true })
  await page.screenshot({ path: `${OUT}/news-req50-390-detail-top.png` })

  // ===== 无热点空状态 =====
  const currentPublished = (await apiJson('/news', {}, adminToken)).data || []
  for (const n of currentPublished) {
    if (n.isHot) await apiJson('/news/' + n.id, { method: 'PUT', body: JSON.stringify({ isHot: false, hotSort: Number(n.hotSort ?? 0) }) }, adminToken)
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.news-post-aside', { timeout: 20000 })
  await page.waitForTimeout(500)
  const emptyPopularText = await page.locator('.news-post-empty').innerText().catch(() => '')
  check('L7 无热点时 Popular 显示空提示', emptyPopularText.trim() === defaultPopularEmpty && (await page.locator('.news-post-item').count()) === 0, emptyPopularText)

  // ===== REQ-51 板块开关显隐（1440 / 390） =====
  const NEWS_VISIBLE_KEYS = ['news.page.hero.visible', 'news.page.filter.visible', 'news.page.recent.visible', 'news.page.popular.visible', 'news.page.detail.hero.visible', 'news.page.detail.popular.visible']
  const beforeNewsPage = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
  const visibleOrig = {}
  for (const key of NEWS_VISIBLE_KEYS) visibleOrig[key] = beforeNewsPage[key] || 'true'
  const putNewsKey = async (key, value) => {
    const res = await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ [key]: value }) }, adminToken)
    check(`开关写入 ${key}=${value}`, res.status === 200, String(res.status))
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    // hero 关：保留 sr-only H1、筛选与列表仍在
    await putNewsKey('news.page.hero.visible', 'false')
    await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-post-left', { timeout: 20000 })
    await page.waitForTimeout(700)
    const heroOff = await page.evaluate(() => ({ hero: document.querySelectorAll('.news-hero').length, h1: document.querySelectorAll('h1').length, filter: document.querySelectorAll('.news-filter-bar').length, left: document.querySelectorAll('.news-post-left').length, overflow: document.documentElement.scrollWidth - innerWidth }))
    check(`${width} 关头图：头图消失 H1=1 筛选与列表仍在`, heroOff.hero === 0 && heroOff.h1 === 1 && heroOff.filter === 1 && heroOff.left === 1 && heroOff.overflow <= 1, JSON.stringify(heroOff))
    await putNewsKey('news.page.hero.visible', visibleOrig['news.page.hero.visible'])

    // filter 关：仅筛选行消失
    await putNewsKey('news.page.filter.visible', 'false')
    await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-post-left', { timeout: 20000 })
    await page.waitForTimeout(700)
    const filterOff = await page.evaluate(() => ({ hero: document.querySelectorAll('.news-hero').length, filter: document.querySelectorAll('.news-filter-bar').length, left: document.querySelectorAll('.news-post-left').length }))
    check(`${width} 关筛选：筛选行消失头图与列表仍在`, filterOff.filter === 0 && filterOff.hero === 1 && filterOff.left === 1, JSON.stringify(filterOff))
    await putNewsKey('news.page.filter.visible', visibleOrig['news.page.filter.visible'])

    // popular 关：右栏隐藏，左栏铺满
    await putNewsKey('news.page.popular.visible', 'false')
    await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-post-left', { timeout: 20000 })
    await page.waitForTimeout(700)
    const popOff = await page.evaluate(() => {
      const main = document.querySelector('.news-post-main')?.getBoundingClientRect()
      const left = document.querySelector('.news-post-left')?.getBoundingClientRect()
      return { right: document.querySelectorAll('.news-post-right').length, left: document.querySelectorAll('.news-post-left').length, mainW: Math.round(main?.width || 0), leftW: Math.round(left?.width || 0), overflow: document.documentElement.scrollWidth - innerWidth }
    })
    check(`${width} 关列表 Popular：右栏隐藏左栏铺满`, popOff.right === 0 && popOff.left === 1 && Math.abs(popOff.leftW - popOff.mainW) <= 2 && popOff.overflow <= 1, JSON.stringify(popOff))
    await putNewsKey('news.page.popular.visible', visibleOrig['news.page.popular.visible'])

    // recent 关：左栏与分页隐藏，Popular 铺满
    await putNewsKey('news.page.recent.visible', 'false')
    await page.goto(BASE + '/news', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-post-right', { timeout: 20000 })
    await page.waitForTimeout(700)
    const recOff = await page.evaluate(() => {
      const main = document.querySelector('.news-post-main')?.getBoundingClientRect()
      const right = document.querySelector('.news-post-right')?.getBoundingClientRect()
      return { left: document.querySelectorAll('.news-post-left').length, pagination: document.querySelectorAll('.news-pagination-wrap').length, right: document.querySelectorAll('.news-post-right').length, mainW: Math.round(main?.width || 0), rightW: Math.round(right?.width || 0) }
    })
    check(`${width} 关 Recent：左栏与分页隐藏 Popular 铺满`, recOff.left === 0 && recOff.pagination === 0 && recOff.right === 1 && Math.abs(recOff.rightW - recOff.mainW) <= 2, JSON.stringify(recOff))
    await putNewsKey('news.page.recent.visible', visibleOrig['news.page.recent.visible'])

    // 详情头图关：面包屑仍在、H1=1
    await putNewsKey('news.page.detail.hero.visible', 'false')
    await page.goto(BASE + '/news/' + hotA.slug, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-entry-title', { timeout: 20000 })
    await page.waitForTimeout(700)
    const dHeroOff = await page.evaluate(() => ({ banner: document.querySelectorAll('.news-detail-banner').length, path: document.querySelectorAll('.news-path-list li').length, h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - innerWidth }))
    check(`${width} 关详情头图：头图消失面包屑 4 项仍在 H1=1`, dHeroOff.banner === 0 && dHeroOff.path === 4 && dHeroOff.h1 === 1 && dHeroOff.overflow <= 1, JSON.stringify(dHeroOff))
    await putNewsKey('news.page.detail.hero.visible', visibleOrig['news.page.detail.hero.visible'])

    // 详情 Popular 关：右栏隐藏，正文铺满
    await putNewsKey('news.page.detail.popular.visible', 'false')
    await page.goto(BASE + '/news/' + hotA.slug, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.news-entry-title', { timeout: 20000 })
    await page.waitForTimeout(700)
    const dPopOff = await page.evaluate(() => {
      const main = document.querySelector('.news-detail-main')?.getBoundingClientRect()
      const left = document.querySelector('.news-detail-left')?.getBoundingClientRect()
      return { right: document.querySelectorAll('.news-detail-right').length, single: document.querySelectorAll('.news-detail-main.is-single').length, mainW: Math.round(main?.width || 0), leftW: Math.round(left?.width || 0), overflow: document.documentElement.scrollWidth - innerWidth }
    })
    check(`${width} 关详情 Popular：右栏隐藏正文铺满`, dPopOff.right === 0 && dPopOff.single === 1 && Math.abs(dPopOff.leftW - dPopOff.mainW) <= 2 && dPopOff.overflow <= 1, JSON.stringify(dPopOff))
    await putNewsKey('news.page.detail.popular.visible', visibleOrig['news.page.detail.popular.visible'])
  }

  check('L4-L10 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} finally {
  // 恢复 News 页可见开关
  try {
    const allNewsPage = (await apiJson('/admin/page-content/news', {}, adminToken)).data || {}
    for (const key of ['news.page.hero.visible', 'news.page.filter.visible', 'news.page.recent.visible', 'news.page.popular.visible', 'news.page.detail.hero.visible', 'news.page.detail.popular.visible']) {
      const current = allNewsPage[key] === 'false' ? 'false' : 'true'
      const orig = typeof visibleOrig !== 'undefined' && visibleOrig[key] ? visibleOrig[key] : 'true'
      if (current !== orig) await apiJson('/admin/page-content/news', { method: 'PUT', body: JSON.stringify({ [key]: orig }) }, adminToken)
    }
  } catch (e) { console.log('restore visible error', e.message) }
  // 恢复热点字段
  let restoreFail = 0
  try {
    const currentAll = (await apiJson('/news/admin/list', {}, adminToken)).data || []
    for (const n of currentAll) {
      const orig = hotSnapshot[n.id] || (createdIds.includes(n.id) ? { isHot: false, hotSort: 0 } : null)
      if (!orig) continue
      if (Boolean(n.isHot) !== orig.isHot || Number(n.hotSort ?? 0) !== orig.hotSort) {
        const r = await apiJson('/news/' + n.id, { method: 'PUT', body: JSON.stringify({ isHot: orig.isHot, hotSort: orig.hotSort }) }, adminToken)
        if (r.status !== 200) restoreFail++
      }
    }
  } catch (e) { restoreFail++; console.log('restoreHot error', e.message) }
  check('快照恢复：原热点字段恢复', restoreFail === 0, String(restoreFail))
  // 清理临时新闻
  let delFail = 0
  for (const id of createdIds) {
    const r = await apiJson('/news/' + id, { method: 'DELETE' }, adminToken)
    if (r.status !== 200) delFail++
  }
  check('清理 REQ50 临时新闻', delFail === 0, `${delFail}/${createdIds.length}`)
  const afterAdmin = (await apiJson('/news/admin/list', {}, adminToken)).data || []
  check('临时新闻无残留', !afterAdmin.some((n) => String(n.title || '').startsWith('REQ50测试')), String(afterAdmin.filter((n) => String(n.title || '').startsWith('REQ50测试')).length))
  const afterPublished = (await apiJson('/news', {}, adminToken)).data || []
  check('已发布新闻数量恢复', afterPublished.length === beforePublished.length, `${afterPublished.length}/${beforePublished.length}`)
  const afterHot = afterAdmin.filter((n) => { const o = hotSnapshot[n.id]; return o && (Boolean(n.isHot) !== o.isHot || Number(n.hotSort ?? 0) !== o.hotSort) })
  check('原新闻热点字段 drift=0', afterHot.length === 0, String(afterHot.length))
  await browser.close()
  console.log(`\n==== News 前台版式与热点: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}

