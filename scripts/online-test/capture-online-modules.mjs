import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const SITE = 'https://www.yqwiremesh.com'
const API = SITE + '/api'
const login = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) })).json()
const H = { Authorization: 'Bearer ' + login.token, 'Content-Type': 'application/json' }
const api = async (p, o = {}) => { const r = await fetch(API + p, { ...o, headers: { ...H, ...(o.headers || {}) } }); const t = await r.text(); try { return t ? JSON.parse(t) : null } catch { return null } }
const cats = await api('/categories/admin/list/PRODUCT')
const cat = cats.find((c) => c.slug === 'steel-grating')
const products = await api('/products/admin/list')
const product = products.find((p) => p.categoryId === cat.id && p.status === 'PUBLISHED')
const images = [product.imageUrl, ...(product.galleryImages ? JSON.parse(product.galleryImages) : [])].filter(Boolean)
const original = await api('/admin/categories/' + cat.id + '/detail-config')
const processSteps = Array.from({ length: 6 }, (_, i) => ({ imageUrl: images[i % images.length], title: ['Stranded wire', 'Welding', 'Galvanizing', 'Cooling', 'Cutting', 'Finished products'][i], description: i < 2 ? 'Controlled production step with inspectable output.' : '' }))
const packingItems = Array.from({ length: 6 }, (_, i) => ({ imageUrl: images[(i + 1) % images.length], title: ['Steel pallet', 'Wooden case', 'Waterproof wrap', 'Container loading', 'Reinforced strapping', 'Export marking'][i], description: 'Export-ready packing for safe sea transport.' }))
const faqs = Array.from({ length: 6 }, (_, i) => ({ question: ['How to fix grating clips?', 'What is the recommended gap?', 'Can it be cut on site?', 'How to handle galvanized edges?', 'What load can it support?', 'How to maintain the surface?'][i], answer: 'Prepare the support, align the panel, fix clips at the specified spacing, and check the gap before final tightening. Follow the project drawing for load requirements.' }))
await api('/admin/categories/' + cat.id + '/detail-config', { method: 'PUT', body: JSON.stringify({ processSteps, packingItems, installationFaqs: faqs }) })
let browser
try {
  browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
  for (const width of [1920, 1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1200 } })
    await page.goto(SITE + '/products', { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__, null, { timeout: 30000 })
    await page.evaluate((href) => { const a = Array.from(document.querySelectorAll('a')).find((x) => x.getAttribute('href') === href); if (a) a.click() }, `/products/${product.categorySlug || cat.slug}/${product.slug}`)
    await page.waitForSelector('.process-section', { timeout: 30000 })
    for (const [name, selector] of [['process', '.process-section'], ['packing', '.packing-section'], ['installation', '.installation-section'], ['related-products', '.related'], ['related-news', '.related-news']]) {
      const el = page.locator(selector).first()
      if (!(await el.count())) continue
      await el.scrollIntoViewIfNeeded()
      await page.waitForFunction(() => Array.from(document.querySelectorAll('.detail-module img, .related img, .related-news img')).every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 20000 }).catch(() => {})
      await page.waitForTimeout(300)
      await el.screenshot({ path: `L:/AI Project/international trade website/docs/ours-ref/req-detail-modules-online-${name}-${width}.png` })
    }
    await page.close()
    console.log('online captured', width)
  }
} finally {
  if (browser) await browser.close()
  await api('/admin/categories/' + cat.id + '/detail-config', { method: 'PUT', body: JSON.stringify({ processSteps: original?.processSteps || [], packingItems: original?.packingItems || [], installationFaqs: original?.installationFaqs || [] }) })
  console.log('restored')
}
