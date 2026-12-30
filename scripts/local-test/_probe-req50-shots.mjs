import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.UI_BASE || 'http://localhost:5190'
const assertCssLoaded = async (page) => {
  await page.waitForFunction(() => {
    const sheets = Array.from(document.styleSheets).length
    const el = document.querySelector('.news-post-title, .news-hero-title, .news-entry-title, .news-path-bar')
    const styled = el ? getComputedStyle(el).fontFamily : ''
    const bodyFf = getComputedStyle(document.body).fontFamily || ''
    const fontsOk = !document.fonts || document.fonts.status === 'loaded'
    return sheets >= 1 && (/Montserrat/i.test(styled) || /Montserrat/i.test(bodyFf)) && fontsOk
  }, { timeout: 20000 }).catch(() => { throw new Error('CSS/字体未加载完成，禁止截图') })
}
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const newsRes = await fetch('http://localhost:8086/api/news')
const news = await newsRes.json()
const first = news[0]
for (const width of [1920, 1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 1100 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()) })
  await page.goto(BASE + '/news', { waitUntil: 'networkidle', timeout: 60000 })
  await assertCssLoaded(page)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `docs/ours-ref/news-req50-${width}-list-full.png`, fullPage: true })
  await page.screenshot({ path: `docs/ours-ref/news-req50-${width}-list-top.png` })
  const metrics = await page.evaluate(() => {
    const q = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { x: Math.round(r.x), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight, color: cs.color, bg: cs.backgroundColor, border: cs.border, pad: cs.padding, ff: cs.fontFamily } }
    return { h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - innerWidth, hero: q('.news-hero'), heroTitle: q('.news-hero-title'), filter: q('.news-filter-inner'), main: q('.news-post-main'), left: q('.news-post-left'), right: q('.news-post-right'), title: q('.news-post-title'), slide: q('.news-post-slide > a'), slideImg: q('.news-post-slide .item-img'), slideInfo: q('.news-post-slide .item-info'), slideTime: q('.news-post-slide time'), slideH2: q('.news-post-slide h2'), slideP: q('.news-post-slide p'), slideMore: q('.news-post-slide .learn-more'), aside: q('.news-post-aside'), asideH2: q('.news-post-item h2'), asideOverlay: q('.news-post-item .item-info'), asideP: q('.news-post-item .item-info p'), pages: q('.yq-pagination'), pageActive: q('.yq-pagination .active'), newsCards: document.querySelectorAll('.news-post-slide').length, popularCards: document.querySelectorAll('.news-post-item').length }
  })
  console.log('LIST', width, JSON.stringify(metrics), 'errors', errors.length, errors.slice(0, 2).join(' | '))
  await page.goto(BASE + '/news/' + first.slug, { waitUntil: 'networkidle', timeout: 60000 })
  await assertCssLoaded(page)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `docs/ours-ref/news-req50-${width}-detail-full.png`, fullPage: true })
  await page.screenshot({ path: `docs/ours-ref/news-req50-${width}-detail-top.png` })
  const dm = await page.evaluate(() => {
    const q = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { x: Math.round(r.x), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight, color: cs.color, bg: cs.backgroundColor, border: cs.border, pad: cs.padding, ff: cs.fontFamily } }
    return { h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - innerWidth, banner: q('.news-detail-banner'), bannerImg: q('.news-detail-banner img'), path: q('.news-path-bar'), pathItems: Array.from(document.querySelectorAll('.news-path-list li')).map((el) => ({ t: el.textContent.trim(), fs: getComputedStyle(el).fontSize, color: getComputedStyle(el).color, lh: getComputedStyle(el).lineHeight, bg: getComputedStyle(el.parentElement).backgroundColor })), main: q('.news-detail-main'), left: q('.news-detail-left'), right: q('.news-detail-right'), title: q('.news-entry-title'), meta: q('.news-meta'), p: q('.entry-body p'), a: q('.entry-body a'), aside: q('.news-post-aside'), asideTitle: q('.news-detail-right .news-post-title'), forms: document.querySelectorAll('#contact-form, .yq-search, form.news-form').length, related: document.querySelectorAll('.related').length, popularCards: document.querySelectorAll('.news-post-item').length }
  })
  console.log('DETAIL', width, JSON.stringify(dm), 'errors', errors.length, errors.slice(0, 2).join(' | '))
  await page.close()
}
await browser.close()
