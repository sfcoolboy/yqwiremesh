import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const STYLE02 = readFileSync('docs/competitor-ref/req43-style02.css', 'utf8')
const PUBLIC_CSS = readFileSync('docs/competitor-ref/req43-public.css', 'utf8')
const IMG = readFileSync('frontend/public/images/about/about-banner.jpg')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, userAgent: UA })
const page = await ctx.newPage()
await page.route('**/*', (route) => {
  const u = route.request().url()
  if (u.includes('style02.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: STYLE02 })
  if (u.includes('/style/public/public.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: PUBLIC_CSS })
  if (u.includes('lite-yt-embed.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  if (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u) && /cdnus\.globalso\.com|cdncn\.goodao\.net|cdn\.globalso\.com/.test(u)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: IMG })
  if (/cdnus\.globalso\.com.*\.js/.test(u) || u.includes('cookie_consent_banner.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  return route.continue()
})
await page.goto('https://www.slocable.com.cn/news_catalog/blog/', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(4000)
const out = await page.evaluate(() => {
  const hero = document.querySelector('.head_bn_item')
  const pick = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { tag: el.tagName, cls: el.className, text: (el.textContent || '').trim().slice(0, 120), x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height), ff: s.fontFamily, fs: s.fontSize, lw: s.fontWeight, lh: s.lineHeight, color: s.color, bg: s.backgroundColor, bgImg: s.backgroundImage.slice(0, 120), pad: s.padding, margin: s.margin, ta: s.textAlign, display: s.display } }
  return {
    heroHtml: hero ? hero.outerHTML.slice(0, 4000) : '',
    headHtml: (document.querySelector('.sys_sub_head') || {}).outerHTML?.slice(0, 2500) || '',
    hero: pick('.head_bn_item'),
    heroImg: pick('.head_bn_item img'),
    heroTitle: pick('.head_bn_item h1, .head_bn_item h2, .head_bn_item .head_title, .head_bn_item .banner_title'),
    heroSearch: pick('.head_bn_item input'),
    heroSearchBox: pick('.head_bn_item form, .head_bn_item .search_wrap, .head_bn_item .banner_search'),
    heroBtn: pick('.head_bn_item button, .head_bn_item .search_btn'),
    heroDesc: pick('.head_bn_item p'),
  }
})
console.log(JSON.stringify({ hero: out.hero, heroImg: out.heroImg, heroTitle: out.heroTitle, heroSearch: out.heroSearch, heroSearchBox: out.heroSearchBox, heroBtn: out.heroBtn, heroDesc: out.heroDesc }, null, 2))
console.log('---HERO HTML---')
console.log(out.heroHtml)
await browser.close()
