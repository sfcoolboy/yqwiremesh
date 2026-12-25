import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'https://www.yqwiremesh.com').replace(/\/$/, '')
const VIEWPORTS = [1920, 1440, 390]

async function loadSitemapRoutes() {
  const response = await fetch(BASE + '/sitemap.xml')
  const xml = await response.text()
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  return [...new Set(urls.map((url) => url.replace(/^https?:\/\/[^/]+/, '') || '/'))]
}

const ROUTES = await loadSitemapRoutes()
console.log(`sitemap 路由 ${ROUTES.length} 条 × ${VIEWPORTS.length} 视口`)

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})
let pass = 0
let fail = 0
const failures = []

for (const width of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } })
  const jsErrors = []
  page.on('pageerror', (error) => jsErrors.push(error.message))
  for (const route of ROUTES) {
    let status = 0
    try {
      const response = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45000 })
      status = response?.status() || 0
      await page.waitForTimeout(500)
    } catch {
      status = -1
    }
    let h1 = 0
    let scroll = true
    let footer = 0
    let nav = 0
    try {
      h1 = await page.locator('h1').count()
      scroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
      footer = await page.locator('.footer-col').count()
      nav = await page.locator('nav[aria-label="Primary"]').count()
    } catch {
      // page may be in error state; keep defaults
    }
    const ok = status === 200 && h1 === 1 && !scroll && footer === 4 && nav === 1
    if (ok) pass++
    else {
      fail++
      failures.push(`${width} ${route} status=${status} h1=${h1} scroll=${scroll} footer=${footer} nav=${nav}`)
    }
  }
  if (jsErrors.length) {
    fail++
    failures.push(`${width} JS errors: ${jsErrors.slice(0, 2).join(' | ')}`)
  } else pass++
  await page.close()
}

await browser.close()
console.log(`==== 线上路由回归: ${pass}/${pass + fail} 通过 ====`)
if (fail) console.log(failures.join('\n'))
process.exit(fail ? 1 : 0)
