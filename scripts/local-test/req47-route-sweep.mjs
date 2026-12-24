import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = (process.env.SITE_BASE || 'http://localhost:5174').replace(/\/$/, '')
const WIDTHS = [1920, 1440, 390]

async function loadSitemapRoutes() {
  const res = await fetch(BASE + '/sitemap.xml')
  if (!res.ok) return []
  const xml = await res.text()
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  return [...new Set(urls.map((u) => u.replace(/^https?:\/\/[^/]+/, '') || '/'))]
}

const fallbackRoutes = [
  '/', '/products', '/factory', '/news', '/about', '/contact', '/about/faq',
  '/products/steel-grating', '/products/galvanized-steel-wire',
  '/products/steel-grating/hot-dip-galvanized-steel-grating',
  '/products/galvanized-steel-wire/galvanized-welded-wire-mesh',
  '/products/steel-grating/serrated-steel-grating',
  '/products/galvanized-steel-wire/pvc-coated-wire-mesh',
  '/products/steel-grating/press-locked-steel-grating',
  '/products/galvanized-steel-wire/hot-dip-galvanized-wire',
  '/news/yq-new-galvanizing-line', '/news/how-to-choose-steel-grating',
  '/news/meet-us-big-5-2026', '/news/galvanized-wire-price-trend-q4-2026',
  '/news/new-quality-inspection-lab', '/news/welded-mesh-vs-woven-mesh',
  '/news/canton-fair-autumn-2026-recap', '/news/factory-tour-wire-rod-to-mesh',
  '/cable', '/steel-member', '/accessories',
]

const sitemapRoutes = await loadSitemapRoutes()
const routes = sitemapRoutes.length ? sitemapRoutes : fallbackRoutes
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: BASE.startsWith('https') ? ['--proxy-server=direct://', '--proxy-bypass-list=*'] : [],
})
let pass = 0
let fail = 0
const failures = []

for (const width of WIDTHS) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } })
  const jsErrors = []
  const networkErrors = []
  page.on('pageerror', (err) => jsErrors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/uploads/') && !r.url().includes('favicon')) {
      networkErrors.push(`${r.status()} ${r.url()}`)
    }
  })
  for (const route of routes) {
    const res = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(900)
    const h1 = await page.locator('h1').count()
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
    const footer = await page.locator('.footer-col').count()
    const ok = res?.status() === 200 && h1 === 1 && !scroll && footer === 4
    if (ok) pass++
    else {
      fail++
      failures.push(`${width} ${route} status=${res?.status()} h1=${h1} scroll=${scroll} footer=${footer}`)
    }
  }
  if (jsErrors.length) {
    fail++
    failures.push(`${width} JS errors: ${jsErrors.slice(0, 3).join(' | ')}`)
  } else pass++
  if (networkErrors.length) {
    fail++
    failures.push(`${width} HTTP errors: ${networkErrors.slice(0, 3).join(' | ')}`)
  } else pass++
  await page.close()
}

await browser.close()
console.log(`BASE=${BASE} routes=${routes.length} widths=${WIDTHS.join('/')}`)
console.log(`==== 路由回归: ${pass}/${pass + fail} 通过 ====`)
if (fail) console.log(failures.join('\n'))
process.exit(fail ? 1 : 0)
