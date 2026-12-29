import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ37_UI || 'http://localhost:5190'
const API = process.env.REQ37_API || 'http://localhost:8086'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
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
const beforeSettings = await apiJson('/api/admin/settings', {}, token)
const testPhone = '+86 1390000' + String(Date.now()).slice(-4)
const oldPhone = '+86 10000000000'
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  await apiJson('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({ ...beforeSettings, 'company.phone': testPhone }),
  }, token)
  const pub = await apiJson('/api/settings/public')
  check('public settings has test phone', pub['company.phone'] === testPhone, String(pub['company.phone']))

  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()) })
  await page.addInitScript((stale) => {
    window.__INITIAL_STATE__ = { 'contact.settings': stale }
  }, { 'company.phone': oldPhone, 'contact.direct.title': 'Old SSR Title' })
  await page.goto(UI + '/contact', { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  const listText = await page.locator('.contact-lists').innerText()
  const infoText = await page.locator('.contact-info').innerText()
  check('stale SSR phone replaced by fresh phone', listText.includes(testPhone), listText.replace(/\n/g, ' | '))
  check('stale SSR old phone not shown', !listText.includes(oldPhone))
  check('stale SSR home phone link updated', (await page.locator('.contact-lists a[href^="tel:"]').getAttribute('href')) === 'tel:' + testPhone.replace(/\s+/g, ''))
  check('stale SSR direct title refreshed', !infoText.includes('Old SSR Title'), infoText.slice(0, 80).replace(/\n/g, ' | '))
  check('stale SSR page no JS errors', errors.length === 0, errors.join('|'))
  await page.close()

  const contact = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await contact.goto(UI + '/contact', { waitUntil: 'networkidle' })
  await contact.locator('.contact-form input').nth(0).fill('REQ37 Optional ' + Date.now())
  await contact.locator('.contact-form input').nth(2).fill('req37-optional@example.com')
  await contact.locator('.contact-form textarea').fill('REQ37 negative case with empty contact and country.')
  await contact.locator('.contact-form button[type="submit"]').click()
  await contact.waitForTimeout(1600)
  check('empty contact/country submit allowed', await contact.locator('.success-msg').count() === 1)
  await contact.close()
} finally {
  await apiJson('/api/admin/settings', { method: 'PUT', body: JSON.stringify(beforeSettings) }, token)
  const restored = await apiJson('/api/settings/public')
  check('settings restored after test', (restored['company.phone'] || '') === (beforeSettings['company.phone'] || ''), `${restored['company.phone']} vs ${beforeSettings['company.phone']}`)
  await browser.close()
}

console.log(`\n==== Contact fixes local: ${pass}/${pass + fail} 通过 ====`)
if (failures.length) console.log('失败：' + failures.join(' / '))
if (fail) process.exit(1)
