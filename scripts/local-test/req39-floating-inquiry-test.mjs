import { createRequire } from 'module'
import { mkdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ39_UI || 'http://localhost:5173'
const API = process.env.REQ39_API || 'http://localhost:8082'
const SHOT = 'scripts/local-test/ui-redesign-shots'
const suffix = Date.now().toString(36)
const visitorName = 'REQ39 Float ' + suffix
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
const page1 = await apiJson('/api/inquiries?page=1&size=1', {}, token)
const before = typeof page1.total === 'number' ? page1.total : page1.records?.length || 0

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(20000)
    const errors = []
    page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('/api/visits/log')) errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push('PAGEERROR ' + error.message))

    await page.goto(UI + '/', { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)

    const cta = page.locator('.float-cta')
    check(`${width} floating CTA visible`, await cta.isVisible())

    const ctaBox = await cta.boundingBox()
    const viewport = page.viewportSize()
    check(`${width} floating CTA anchored bottom-right`,
      ctaBox.x + ctaBox.width > viewport.width - 60 && ctaBox.y + ctaBox.height > viewport.height - 80,
      JSON.stringify(ctaBox))

    await cta.click()
    await page.waitForTimeout(500)
    check(`${width} inquiry panel opens`, await page.locator('.inq-panel').isVisible())

    const placeholders = await page.locator('.inq-form input').evaluateAll((nodes) => nodes.map((node) => node.placeholder))
    check(`${width} panel has phone field`, placeholders.some((p) => p.includes('Phone')))
    check(`${width} panel has whatsapp field`, placeholders.some((p) => p.includes('WhatsApp')))
    check(`${width} panel has wechat field`, placeholders.some((p) => p.includes('WeChat')))
    check(`${width} panel dropped product field`, !placeholders.some((p) => /product/i.test(p)), placeholders.join('|'))

    const panelBox = await page.locator('.inq-panel').boundingBox()
    check(`${width} panel is bottom-edge anchored`,
      Math.abs(panelBox.y + panelBox.height - viewport.height) < 2,
      `bottomGap=${Math.round(viewport.height - (panelBox.y + panelBox.height))}`)
    check(`${width} panel is flush right`, Math.abs(panelBox.x + panelBox.width - viewport.width) < 2,
      `rightGap=${Math.round(viewport.width - (panelBox.x + panelBox.width))}`)

    await page.screenshot({ path: `${SHOT}/req39-floating-${width}.png`, fullPage: false })
    check(`${width} floating console clean`, errors.length === 0, errors.slice(0, 3).join(' | '))

    if (width === 1440) {
      await page.locator('.inq-form input').nth(0).fill(visitorName)
      await page.locator('.inq-form input').nth(2).fill('req39@example.com')
      await page.locator('.inq-form input').nth(3).fill('+86 139 0000 0000')
      await page.locator('.inq-form input').nth(4).fill('+86 139 0000 0001')
      await page.locator('.inq-form input').nth(5).fill('req39_wechat')
      await page.locator('.inq-form textarea').fill('REQ39 floating inquiry with phone whatsapp wechat.')
      await page.locator('.inq-submit').click()
      await page.waitForTimeout(1800)
      check('floating inquiry shows success', await page.locator('.inq-ok').count() === 1)
    }

    await page.locator('.inq-close').click().catch(() => {})
    await page.close()
  }
} finally {
  await browser.close()
}

const pageAfter = await apiJson('/api/inquiries?page=1&size=1', {}, token)
const after = typeof pageAfter.total === 'number' ? pageAfter.total : pageAfter.records?.length || 0
check('floating inquiry saved', after === before + 1, `${before} -> ${after}`)

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
