import { createRequire } from 'module'
import { mkdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ35_UI || 'http://localhost:5173'
const API = process.env.REQ35_API || 'http://localhost:8082'
const SHOT = 'scripts/local-test/ui-redesign-shots'
mkdirSync(SHOT, { recursive: true })

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS ${name}`) }
  else { failed++; console.log(`FAIL ${name} ${detail}`) }
}
async function apiJson(path, options = {}, token) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

const login = await apiJson('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})
const token = login.token
const original = await apiJson('/api/admin/home-news', {}, token)
const originalIds = original.map((slot) => slot.newsId)
const toPayload = (list) => ({ slots: list.map((slot) => ({ newsId: slot.newsId, images: slot.images.map((i) => ({ url: i.url, alt: i.alt })) })) })

check('admin home-news has slots', original.length >= 3, 'len=' + original.length)

let badImagesStatus = 0
try {
  const res = await fetch(API + '/api/admin/home-news', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ slots: [{ newsId: original[0].newsId, images: original[0].images.slice(0, 2) }] }),
  })
  badImagesStatus = res.status
  const body = await res.text()
  check('save rejects slot with 2 images', res.status === 400, body.slice(0, 120))
} catch (e) {
  check('save rejects slot with 2 images', false, String(e))
}

try {
  const res = await fetch(API + '/api/admin/home-news', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({
      slots: [
        { newsId: original[0].newsId, images: original[0].images.map((i) => ({ url: i.url, alt: i.alt })) },
        { newsId: original[0].newsId, images: original[0].images.map((i) => ({ url: i.url, alt: i.alt })) },
      ],
    }),
  })
  check('save rejects duplicated news', res.status === 400, String(res.status))
} catch (e) {
  check('save rejects duplicated news', false, String(e))
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(20000)
  const errors = []
  const badResponses = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push('PAGEERROR ' + error.message))
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().includes('/api/visits/log')) {
      badResponses.push(response.status() + ' ' + response.url())
    }
  })

  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.locator('input').nth(0).fill('admin')
  await page.locator('input').nth(1).fill('admin123')
  await page.locator('button:has-text("登录")').click()
  await page.waitForTimeout(2200)

  await page.goto(UI + '/admin/home-news', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)

  check('admin page h1', (await page.locator('h1').innerText()).trim() === '首页新闻展示')
  check('admin page has 4 slot cards', await page.locator('.slot-card').count() === 4)
  const filledSelects = await page.locator('.news-select').evaluateAll((nodes) => nodes.filter((node) => node.selectedIndex > 0).length)
  check('admin page restores saved slots', filledSelects === original.length, `filled=${filledSelects} saved=${original.length}`)
  check('admin page preview tabs', await page.locator('.preview-tabs button').count() === original.length)
  check('admin page preview images', await page.locator('.preview-stage img').count() === original[0].images.length,
    String(await page.locator('.preview-stage img').count()))

  const firstSlotImages = page.locator('.slot-card').nth(0).locator('.image-item')
  check('slot 1 shows 3-4 images', (await firstSlotImages.count()) >= 3 && (await firstSlotImages.count()) <= 4,
    String(await firstSlotImages.count()))

  await page.locator('.slot-card').nth(0).locator('.image-item .danger').first().click()
  await page.waitForTimeout(200)
  await page.locator('.btn-save').click()
  await page.waitForTimeout(600)
  check('client validation blocks 2 images', await page.locator('.save-error').count() === 1,
    await page.locator('.save-error').innerText().catch(() => ''))
  const errorText = await page.locator('.save-error').innerText().catch(() => '')
  check('validation message mentions 3-4 images', errorText.includes('3'), errorText)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)

  await page.locator('.slot-card').nth(0).locator('.slot-actions button:has-text("下移")').click()
  await page.waitForTimeout(300)
  await page.locator('.btn-save').click()
  await page.waitForTimeout(2500)
  check('save shows success notice', await page.locator('.save-success').count() === 1)

  const afterSave = await apiJson('/api/admin/home-news', {}, token)
  const expectedSwap = [originalIds[1], originalIds[0], ...originalIds.slice(2)]
  check('saved order applied', afterSave.map((s) => s.newsId).join(',') === expectedSwap.join(','),
    afterSave.map((s) => s.newsId).join(','))

  await page.screenshot({ path: `${SHOT}/req35-home-news-admin.png`, fullPage: true })
  check('admin console clean', errors.length === 0, errors.slice(0, 3).join(' | '))
  check('admin no failed requests', badResponses.length === 0, badResponses.slice(0, 5).join(' | '))
  await page.close()
} finally {
  await browser.close()
  await apiJson('/api/admin/home-news', { method: 'PUT', body: JSON.stringify(toPayload(original)) }, token)
}

const restored = await apiJson('/api/admin/home-news', {}, token)
check('original order restored', restored.map((s) => s.newsId).join(',') === originalIds.join(','))

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
