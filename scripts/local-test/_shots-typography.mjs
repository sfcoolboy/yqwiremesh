import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'http://localhost:5174'
const API = 'http://localhost:8082/api'
const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path, options = {}) => {
  const response = await fetch(API + path, { ...options, headers: auth })
  const text = await response.text()
  return text ? JSON.parse(text) : null
}
const categories = await api('/categories/admin/list/PRODUCT')
const category = categories.find((item) => item.parentId === null || item.parentId === 0) || categories[0]
const stamp = String(Date.now()).slice(-6)
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: 'RTE 字号样例 ' + stamp,
    status: 'PUBLISHED',
    categoryId: category.id,
    sort: 999,
    description: 'Typography sample',
    imageUrl: (await api('/products/admin/list')).find((item) => item.imageUrl)?.imageUrl || '',
    galleryImages: '',
    keyFeatures: '',
    specs: '[]',
    contentHtml: '<h2>Product Overview</h2><p>Hot-dip galvanized steel grating with verified load capacity, produced on automated welding lines and inspected batch by batch.</p><h3>Key Benefits</h3><ul><li>Corrosion resistance for outdoor service</li><li>Custom panel sizes and bearing bars</li></ul><table><tbody><tr><th>Material</th><td>Q235 / Q355</td></tr><tr><th>Surface</th><td>Hot-dip galvanized</td></tr></tbody></table>',
    contentSections: ''
  })
})

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
for (const view of [{ name: '1920', width: 1920, height: 1080 }, { name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844 }]) {
  const page = await browser.newPage({ viewport: { width: view.width, height: view.height } })
  await page.goto(BASE + '/products/' + category.slug + '/' + created.slug, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.product-content .yq-prose', { timeout: 20000 })
  await page.waitForTimeout(400)
  const box = await page.locator('.product-content').first().boundingBox()
  await page.screenshot({
    path: `docs/ours-ref/rte-typography-detail-${view.name}.png`,
    clip: box ? { x: 0, y: Math.max(0, box.y - 20), width: view.width, height: Math.min(view.height, box.height + 40) } : undefined
  })
  await page.close()
}
await browser.close()
await api('/products/' + created.id, { method: 'DELETE' })
console.log('screenshots saved')
