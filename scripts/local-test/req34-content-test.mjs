import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ34_UI || 'http://localhost:5173'
const API = process.env.REQ34_API || 'http://localhost:8082'
const suffix = Date.now().toString(36)
const testTitle = 'FAQ TEST ' + suffix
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
const before = await apiJson('/api/admin/settings', {}, token)
const original = {
  'faq.hero.title': before['faq.hero.title'] || '',
  'faq.hero.desc': before['faq.hero.desc'] || '',
  'faq.empty': before['faq.empty'] || '',
  'faq.seo.title': before['faq.seo.title'] || '',
  'faq.seo.description': before['faq.seo.description'] || '',
}
try {
  await apiJson('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({
      'faq.hero.title': testTitle,
      'faq.hero.desc': 'Test FAQ introduction',
      'faq.empty': 'Test empty state',
      'faq.seo.title': testTitle + ' | YQ Wire Mesh',
      'faq.seo.description': 'Test FAQ SEO description',
    }),
  }, token)

  const publicSettings = await apiJson('/api/settings/public')
  check('public settings includes FAQ title', publicSettings['faq.hero.title'] === testTitle)
  check('public settings includes FAQ SEO', publicSettings['faq.seo.title'] === testTitle + ' | YQ Wire Mesh')

  const browser = await chromium.launch({
    executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    headless: true,
    args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  try {
    await page.goto(UI + '/about/faq', { waitUntil: 'networkidle' })
    check('FAQ H1 uses configured title', (await page.locator('h1').innerText()) === testTitle)
    check('FAQ description uses configured copy', (await page.locator('.sub-desc').innerText()) === 'Test FAQ introduction')
    check('FAQ document title uses configured SEO', (await page.title()) === testTitle + ' | YQ Wire Mesh')
    check('FAQ page still has one H1', await page.locator('h1').count() === 1)

    await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
    await page.locator('input').nth(0).fill('admin')
    await page.locator('input').nth(1).fill('admin123')
    await page.locator('button:has-text("登录")').click()
    await page.waitForTimeout(2200)
    await page.goto(UI + '/admin/settings', { waitUntil: 'networkidle' })
    check('admin module renamed to page content', (await page.locator('h1').innerText()) === '页面内容管理')
    check('admin has FAQ tab', await page.locator('.tabs button', { hasText: 'FAQ 页文案' }).count() === 1)
    await page.locator('.tabs button', { hasText: 'FAQ 页文案' }).click()
    await page.waitForTimeout(300)
    check('FAQ copy card is visible', await page.locator('.copy-card', { hasText: 'FAQ 页面' }).count() === 1)
    check('console clean', errors.length === 0, errors.slice(0, 3).join(' | '))
  } finally {
    await browser.close()
  }
} finally {
  await apiJson('/api/admin/settings', { method: 'PUT', body: JSON.stringify(original) }, token)
}

const restored = await apiJson('/api/settings/public')
check('FAQ settings restored', (restored['faq.hero.title'] || '') === original['faq.hero.title'])
console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
