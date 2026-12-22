import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5173'
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe'
})

const rows = []
const add = (v, page, el, w, h, extra = '') => {
  const ratio = h ? (w / h) : 0
  rows.push({ v, page, el, w: Math.round(w), h: Math.round(h), ratio: ratio.toFixed(3), extra })
}

async function measure(ctx, url, viewport, items) {
  const page = await ctx.newPage()
  await page.setViewportSize(viewport)
  await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 60000 })
  await page.waitForTimeout(800)
  for (const it of items) {
    const r = await page.evaluate(({ sel, css }) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const b = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return { w: b.width, h: b.height, fit: cs.objectFit, bgSize: cs.backgroundSize }
    }, it)
    if (!r) add(`${viewport.width}`, url, it.label + ' (NOT FOUND)', 0, 0)
    else add(`${viewport.width}`, url, it.label, r.w, r.h, it.note ? `${it.note}; fit=${r.fit}` : `fit=${r.fit}`)
  }
  await page.close()
}

const ctx = await browser.newContext()

await measure(ctx, '/', { width: 1440, height: 900 }, [
  { sel: '.hero', label: 'Home hero container' },
  { sel: '.hero-bg', label: 'Home hero image' },
  { sel: '.about-inner', label: 'Home About block' },
  { sel: '.featured-card', label: 'Home featured card' },
  { sel: '.application-card', label: 'Home application card' },
  { sel: '.factory-card', label: 'Home factory card' },
  { sel: '.partner-card img', label: 'Home partner logo img' },
  { sel: '.logo-img', label: 'Header logo img' }
])

await measure(ctx, '/', { width: 1920, height: 1080 }, [
  { sel: '.hero-bg', label: 'Home hero image' },
  { sel: '.about-inner', label: 'Home About block' }
])

await measure(ctx, '/about', { width: 1440, height: 900 }, [
  { sel: '.intro-media', label: 'About intro image' }
])

await measure(ctx, '/contact', { width: 1440, height: 900 }, [
  { sel: '.map-link img', label: 'Contact map image' }
])

await measure(ctx, '/news', { width: 1440, height: 900 }, [
  { sel: '.yq-news-card .thumb', label: 'News list thumb' }
])

const newsLink = await (async () => {
  const page = await ctx.newPage()
  await page.goto(BASE + '/news', { waitUntil: 'networkidle', timeout: 60000 })
  const href = await page.evaluate(() => {
    const a = document.querySelector('.yq-news-card a[href^="/news/"]')
    return a ? a.getAttribute('href') : ''
  })
  await page.close()
  return href
})()

if (newsLink) {
  await measure(ctx, newsLink, { width: 1440, height: 900 }, [
    { sel: '.cover', label: 'News detail cover' }
  ])
}

const admin = await ctx.newPage()
await admin.setViewportSize({ width: 1440, height: 900 })
await admin.goto(BASE + '/admin/login', { waitUntil: 'load', timeout: 60000 })
await admin.waitForTimeout(800)
await admin.fill('input[type=text]', 'admin')
await admin.fill('input[type=password]', 'admin123')
await admin.keyboard.press('Enter')
await admin.waitForTimeout(2500)
await admin.goto(BASE + '/admin/image-manager', { waitUntil: 'load', timeout: 60000 })
await admin.waitForTimeout(1500)
const hints = {}
for (const tab of ['工厂图片', '导航 Logo', '首页图片', '页面单图']) {
  await admin.getByRole('button', { name: tab, exact: true }).click()
  await admin.waitForTimeout(400)
  hints[tab] = await admin.evaluate(() =>
    [...document.querySelectorAll('.section .hint, .section .img-group .hint, .section .size-hint')]
      .map((h) => h.textContent.trim())
  )
}
await admin.goto(BASE + '/admin/news/new', { waitUntil: 'load', timeout: 60000 })
await admin.waitForTimeout(1200)
hints['新闻编辑封面'] = await admin.evaluate(() =>
  [...document.querySelectorAll('.hint')].map((h) => h.textContent.trim())
)

console.log('==== 前台实测 ====')
for (const r of rows) {
  console.log(`${r.v}px | ${r.page} | ${r.el} | ${r.w}×${r.h} | ratio ${r.ratio} | ${r.extra}`)
}
console.log('\n==== 后台提示 ====')
for (const [k, v] of Object.entries(hints)) {
  console.log(`[${k}]`)
  for (const t of v) console.log('  - ' + t)
}

await browser.close()
