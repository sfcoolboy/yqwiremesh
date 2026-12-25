import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'http://localhost:5175'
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
const tableHtml = '<h2>Specifications</h2><table><tbody><tr><th><p>Item</p></th><th><p>Standard</p></th><th><p>Custom</p></th></tr><tr><td><p>Material</p></td><td><p>Q235 / Q355</p></td><td><p>Available</p></td></tr><tr><td><p>Surface</p></td><td><p>Hot-dip galvanized</p></td><td><p>Available</p></td></tr></tbody></table>'
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: 'RTE 表格样例 ' + stamp,
    status: 'PUBLISHED',
    categoryId: category.id,
    sort: 999,
    description: 'Table sample',
    imageUrl: (await api('/products/admin/list')).find((item) => item.imageUrl)?.imageUrl || '',
    galleryImages: '',
    keyFeatures: '',
    specs: '[]',
    contentHtml: tableHtml,
    contentSections: ''
  })
})

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
await page.goto(BASE + '/admin/login')
await page.fill('input[autocomplete="username"]', 'admin')
await page.fill('input[autocomplete="current-password"]', 'admin123')
await page.click('.a-login-form .a-btn-primary')
await page.waitForURL('**/admin/dashboard')
await page.goto(BASE + '/admin/products/' + created.id)
await page.waitForSelector('.rte-prosemirror table')
await page.waitForTimeout(500)
await page.locator('.rte-prosemirror td').first().click()
await page.locator('.rte-toolbar button[title="表格"]').click()
await page.waitForTimeout(300)
await page.screenshot({ path: 'docs/admin-ref/rte-table-panel-1440.png' })
await page.setViewportSize({ width: 390, height: 844 })
await page.locator('.rte-prosemirror td').first().click()
await page.locator('.rte-toolbar button[title="表格"]').click()
await page.waitForTimeout(300)
await page.screenshot({ path: 'docs/admin-ref/rte-table-panel-390.png' })

for (const view of [{ name: '1920', width: 1920, height: 1080 }, { name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844 }]) {
  await page.setViewportSize({ width: view.width, height: view.height })
  await page.goto(BASE + '/products/' + category.slug + '/' + created.slug)
  await page.waitForSelector('.product-content .yq-prose table')
  await page.waitForTimeout(400)
  await page.locator('.product-content').first().screenshot({ path: `docs/ours-ref/rte-table-detail-${view.name}.png` })
}
await browser.close()
await api('/products/' + created.id, { method: 'DELETE' })
console.log('table screenshots saved')

