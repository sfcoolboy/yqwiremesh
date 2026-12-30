import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const OUT = 'docs/competitor-ref'
mkdirSync(OUT, { recursive: true })
const LIST_URL = 'https://www.slocable.com.cn/news_catalog/blog/'
const DETAIL_URL = 'https://www.slocable.com.cn/news/slocables-2000v-photovoltaic-connectors-obtained-tuv-certification/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const STYLE02 = readFileSync('docs/competitor-ref/req43-style02.css', 'utf8')
const PUBLIC_CSS = readFileSync('docs/competitor-ref/req43-public.css', 'utf8')
const PLACEHOLDER_IMG = readFileSync('frontend/public/images/about/about-banner.jpg')

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

const measure = () => {
  const round = (v) => Math.round(parseFloat(v || '0') * 100) / 100
  const pick = (sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return {
      x: round(r.x), y: round(r.top + window.scrollY), w: round(r.width), h: round(r.height),
      ff: s.fontFamily, fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, color: s.color,
      bg: s.backgroundColor, pad: s.padding, margin: s.margin, gap: s.gap,
      border: s.border, bdr: s.borderRadius, ta: s.textAlign, display: s.display,
      tr: s.transition, of: s.objectFit,
    }
  }
  const all = (sel) => Array.from(document.querySelectorAll(sel)).map((el) => {
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return {
      text: (el.textContent || '').trim().slice(0, 80),
      x: round(r.x), y: round(r.top + window.scrollY), w: round(r.width), h: round(r.height),
      ff: s.fontFamily, fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, color: s.color,
      bg: s.backgroundColor, pad: s.padding, margin: s.margin, border: s.border, bdr: s.borderRadius,
    }
  })
  return {
    title: document.title,
    url: location.href,
    stylesheets: Array.from(document.styleSheets).length,
    h1Count: document.querySelectorAll('h1').length,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    bodyFont: getComputedStyle(document.body).fontFamily,
    list: {
      subHead: pick('.sys_sub_head'),
      headBanner: pick('.head_bn_item'),
      pathBar: pick('.path_bar'),
      pathItems: all('.path_bar li'),
      warp: pick('.blog_post_warp'),
      layout: pick('.blog_post_warp .layout'),
      main: pick('.blog_post_main'),
      left: pick('.blog_post_left'),
      right: pick('.blog_post_right'),
      title: pick('.blog_post_left .blog_post_title'),
      asideTitle: pick('.blog_post_right .blog_post_title'),
      list: pick('.blog_post_list'),
      slide: pick('.blog_post_slide'),
      slideLink: pick('.blog_post_slide > a'),
      slideImgBox: pick('.blog_post_slide .item_img'),
      slideImg: pick('.blog_post_slide .item_img img'),
      slideInfo: pick('.blog_post_slide .item_info'),
      slideTime: pick('.blog_post_slide time'),
      slideH2: pick('.blog_post_slide h2'),
      slideP: pick('.blog_post_slide p'),
      slideMore: pick('.blog_post_slide .item_info span'),
      aside: pick('.blog_post_aside'),
      asideItem: pick('.blog_post_item'),
      asideH2: pick('.blog_post_item h2'),
      asideImgBox: pick('.blog_post_item .item_img'),
      asideInfo: pick('.blog_post_item .item_info'),
      asideTime: pick('.blog_post_item time'),
      pages: pick('.pages'),
      pageCurrent: pick('.pages span.current, .pages .current'),
      pageLink: pick('.pages a'),
      pageAll: all('.pages > *'),
      paginationHtml: (() => { const el = document.querySelector('.pages'); return el ? el.outerHTML.slice(0, 1500) : '' })(),
      listHtmlSample: (() => { const el = document.querySelector('.blog_post_slide'); return el ? el.outerHTML.slice(0, 1500) : '' })(),
      asideHtmlSample: (() => { const el = document.querySelector('.blog_post_item'); return el ? el.outerHTML.slice(0, 1200) : '' })(),
    },
    detail: {
      subHead: pick('.sys_sub_head'),
      headBanner: pick('.head_bn_item'),
      headImg: pick('.head_bn_item img'),
      pathBar: pick('.path_bar'),
      pathItems: all('.path_bar li'),
      warp: pick('.blog_post_warp'),
      main: pick('.blog_post_main'),
      left: pick('.blog_post_left'),
      right: pick('.blog_post_right'),
      article: pick('article.entry, .entry.blog-article'),
      entryH1: pick('article.entry h1, .entry h1'),
      entryH2: pick('.entry h2'),
      entryP: pick('.entry p'),
      entryA: pick('.entry a'),
      entryTable: pick('.entry table'),
      entryTd: pick('.entry td, .entry th'),
      aside: pick('.blog_post_aside'),
      asideTitle: pick('.blog_post_right .blog_post_title'),
      asideItem: pick('.blog_post_item'),
      asideH2: pick('.blog_post_item h2'),
      asideImgBox: pick('.blog_post_item .item_img'),
      asideInfo: pick('.blog_post_item .item_info'),
      related: pick('.related, .blog_related, [class*="related" i]'),
      formAfter: pick('#send-email, .inquiry-form-wrap'),
      entryHtmlHead: (() => { const el = document.querySelector('article.entry, .entry.blog-article'); return el ? el.innerHTML.slice(0, 800) : '' })(),
    },
  }
}

async function capture(name, url, width) {
  const ctx = await browser.newContext({
    viewport: { width, height: 1100 },
    userAgent: UA,
    extraHTTPHeaders: { referer: 'https://www.slocable.com.cn/' },
  })
  const page = await ctx.newPage()
  page.setDefaultNavigationTimeout(120000)
  await page.route('**/*', (route) => {
    const req = route.request()
    const u = req.url()
    if (u.includes('style02.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: STYLE02 })
    if (u.includes('/style/public/public.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: PUBLIC_CSS })
    if (u.includes('lite-yt-embed.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    if (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u) && /cdnus\.globalso\.com|cdncn\.goodao\.net|cdn\.globalso\.com/.test(u)) {
      return route.fulfill({ status: 200, contentType: 'image/jpeg', body: PLACEHOLDER_IMG })
    }
    if (/cdnus\.globalso\.com.*\.js/.test(u) || u.includes('cookie_consent_banner.js')) {
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
    }
    return route.continue()
  })
  let ok = false
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    try {
      await page.goto(url + '?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 90000 })
      await page.waitForTimeout(3500)
      await page.evaluate(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready
        const total = document.documentElement.scrollHeight
        for (let y = 0; y <= total; y += 600) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 80))
        }
        window.scrollTo(0, 0)
        await new Promise((r) => setTimeout(r, 500))
      })
      await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0), { timeout: 15000 }).catch(() => {})
      const hasCss = await page.evaluate(() => {
        const t = document.querySelector('.blog_post_title')
        const pb = document.querySelector('.path_bar')
        const el = t || pb || document.body
        const s = getComputedStyle(el)
        const ff = s.fontFamily || ''
        const probes = [t, pb, document.body].filter(Boolean).map((x) => getComputedStyle(x).fontFamily || '')
        return probes.some((v) => /Montserrat/i.test(v)) && Array.from(document.querySelectorAll('link[rel="stylesheet"]')).filter((l) => l.sheet).length >= 2
      })
      ok = hasCss
      if (!ok) console.log(`retry ${name} ${width}: css not loaded`)
      else console.log(`css ok ${name} ${width}`)
    } catch (e) {
      console.log(`retry ${name} ${width}: ${e.message.split('\n')[0]}`)
    }
  }
  if (!ok) { await ctx.close(); return null }
  const data = await page.evaluate(measure)
  writeFileSync(`${OUT}/news-sloco-measured-${name}-${width}.json`, JSON.stringify(data, null, 2), 'utf8')
  await page.screenshot({ path: `${OUT}/news-sloco-${name}-${width}-full.png`, fullPage: true })
  const warp = page.locator('.blog_post_warp').first()
  if (await warp.count()) await warp.screenshot({ path: `${OUT}/news-sloco-${name}-${width}-sections.png` }).catch(() => {})
  await page.screenshot({ path: `${OUT}/news-sloco-${name}-${width}-top.png` })
  const head = page.locator('.sys_sub_head').first()
  if (await head.count()) await head.screenshot({ path: `${OUT}/news-sloco-${name}-${width}-head.png` }).catch(() => {})
  console.log(`captured ${name} ${width}: ${data.url} stylesheets=${data.stylesheets} h1=${data.h1Count}`)
  await ctx.close()
  return data
}

try {
  const list1440 = await capture('list', LIST_URL, 1440)
  const list390 = await capture('list', LIST_URL, 390)
  const detail1440 = await capture('detail', DETAIL_URL, 1440)
  const detail390 = await capture('detail', DETAIL_URL, 390)
  writeFileSync(`${OUT}/news-sloco-summary.json`, JSON.stringify({
    list1440: list1440 && { title: list1440.title, stylesheets: list1440.stylesheets, layout: list1440.list.layout, main: list1440.list.main, left: list1440.list.left, right: list1440.list.right, title: list1440.list.title, asideTitle: list1440.list.asideTitle, slide: list1440.list.slide, slideLink: list1440.list.slideLink, slideImgBox: list1440.list.slideImgBox, slideInfo: list1440.list.slideInfo, slideTime: list1440.list.slideTime, slideH2: list1440.list.slideH2, slideP: list1440.list.slideP, slideMore: list1440.list.slideMore, aside: list1440.list.aside, asideItem: list1440.list.asideItem, asideH2: list1440.list.asideH2, asideImgBox: list1440.list.asideImgBox, pages: list1440.list.pages, pageCurrent: list1440.list.pageCurrent, pageLink: list1440.list.pageLink, pageAll: list1440.list.pageAll, paginationHtml: list1440.list.paginationHtml, pathBar: list1440.list.pathBar, pathItems: list1440.list.pathItems, subHead: list1440.list.subHead, headBanner: list1440.list.headBanner },
    list390: list390 && { layout: list390.list.layout, main: list390.list.main, left: list390.list.left, right: list390.list.right, title: list390.list.title, slideLink: list390.list.slideLink, slideImgBox: list390.list.slideImgBox, slideInfo: list390.list.slideInfo, slideH2: list390.list.slideH2, aside: list390.list.aside, slide: list390.list.slide },
    detail1440: detail1440 && { title: detail1440.title, stylesheets: detail1440.stylesheets, subHead: detail1440.detail.subHead, headBanner: detail1440.detail.headBanner, headImg: detail1440.detail.headImg, pathBar: detail1440.detail.pathBar, pathItems: detail1440.detail.pathItems, main: detail1440.detail.main, left: detail1440.detail.left, right: detail1440.detail.right, entryP: detail1440.detail.entryP, entryA: detail1440.detail.entryA, entryTable: detail1440.detail.entryTable, entryTd: detail1440.detail.entryTd, aside: detail1440.detail.aside, asideH2: detail1440.detail.asideH2, asideItem: detail1440.detail.asideItem, entryH1: detail1440.detail.entryH1, entryH2: detail1440.detail.entryH2 },
    detail390: detail390 && { main: detail390.detail.main, left: detail390.detail.left, right: detail390.detail.right, pathBar: detail390.detail.pathBar, pathItems: detail390.detail.pathItems, headImg: detail390.detail.headImg, entryP: detail390.detail.entryP, aside: detail390.detail.aside },
  }, null, 2), 'utf8')
  console.log('done')
} finally {
  await browser.close()
}

