import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, userAgent: UA, extraHTTPHeaders: { referer: 'https://www.slocable.com.cn/' } })
const page = await ctx.newPage()
await page.goto('https://www.slocable.com.cn/news_catalog/blog/', { waitUntil: 'domcontentloaded', timeout: 90000 })
const urls = [
  'https://cdnus.globalso.com/slocable/style/global/style02.css',
  'https://cdnus.globalso.com/slocable/style/public/public.css',
  'https://cdncn.goodao.net/lite-yt-embed.css',
]
for (const u of urls) {
  const r = await ctx.request.get(u, { headers: { 'user-agent': UA, referer: 'https://www.slocable.com.cn/', accept: 'text/css,*/*;q=0.1' } })
  const t = await r.text()
  console.log('REQ', r.status(), u, t.length, t.slice(0, 70).replace(/\s+/g, ' '))
}
await browser.close()
