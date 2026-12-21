import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ32_UI || 'http://localhost:5173'
const API = process.env.REQ32_API || 'http://localhost:8082'
const suffix = Date.now().toString(36)
const categoryName = 'Service & Support ' + suffix
const question = 'How do I request a quote ' + suffix + '?'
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
let categoryId = null
let itemId = null
try {
  const category = await apiJson('/api/admin/faq/categories', {
    method: 'POST',
    body: JSON.stringify({ name: categoryName, slug: 'service-support-' + suffix, sort: 99, status: 'PUBLISHED' }),
  }, token)
  categoryId = category.id
  check('create FAQ category', !!categoryId)

  const item = await apiJson('/api/admin/faq/items', {
    method: 'POST',
    body: JSON.stringify({
      categoryId,
      question,
      answer: '<p>Send your specification and quantity through the contact form.</p>',
      sort: 1,
      status: 'PUBLISHED',
    }),
  }, token)
  itemId = item.id
  check('create FAQ item', !!itemId)

  const publicTree = await apiJson('/api/public/faq')
  const publicCategory = publicTree.find((entry) => entry.id === categoryId)
  check('public FAQ exposes category', !!publicCategory)
  check('public FAQ exposes question', publicCategory?.items?.some((entry) => entry.id === itemId))

  let blocked = false
  try {
    await apiJson('/api/admin/faq/categories/' + categoryId, { method: 'DELETE' }, token)
  } catch (err) {
    blocked = String(err.message).includes('409')
  }
  check('category delete blocked while it has questions', blocked)

  const browser = await chromium.launch({
    executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  try {
    await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
    await page.locator('input').nth(0).fill('admin')
    await page.locator('input').nth(1).fill('admin123')
    await page.locator('button:has-text("登录")').click()
    await page.waitForTimeout(2200)
    await page.goto(UI + '/admin/faq', { waitUntil: 'networkidle' })
    check('admin FAQ page renders', await page.locator('.tabs').isVisible())
    check('admin FAQ lists question', await page.locator('.item-row', { hasText: question }).count() === 1)

    await page.goto(UI + '/about/faq', { waitUntil: 'networkidle' })
    await page.locator('.faq-item').first().waitFor()
    check('FAQ page has one H1', await page.locator('h1').count() === 1)
    check('FAQ page category heading', await page.locator('.faq-group h2', { hasText: categoryName }).count() === 1)
    const details = page.locator('.faq-item', { hasText: question }).first()
    check('FAQ question renders', (await details.locator('summary').innerText()).includes(question))
    check('FAQ item is collapsed by default', !(await details.getAttribute('open')))
    await details.locator('summary').click()
    await page.waitForTimeout(200)
    check('FAQ item expands on click', (await details.getAttribute('open')) !== null)
    check('FAQ answer is visible', await details.locator('.faq-answer').isVisible())
    check('FAQ page has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth === 0))
    check('admin/front console clean', errors.length === 0, errors.slice(0, 3).join(' | '))
  } finally {
    await browser.close()
  }
} finally {
  if (itemId) { try { await apiJson('/api/admin/faq/items/' + itemId, { method: 'DELETE' }, token) } catch {} }
  if (categoryId) { try { await apiJson('/api/admin/faq/categories/' + categoryId, { method: 'DELETE' }, token) } catch {} }
}

const finalTree = await apiJson('/api/public/faq')
check('test FAQ data cleaned', !finalTree.some((entry) => entry.name === categoryName))
console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
