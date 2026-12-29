import { createRequire } from 'module'
import { mkdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ37_UI || 'http://localhost:5173'
const API = process.env.REQ37_API || 'http://localhost:8082'
const SHOT = 'scripts/local-test/ui-redesign-shots'
const suffix = Date.now().toString(36)
const visitorName = 'REQ37 Contact ' + suffix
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

async function inquiryCount() {
  const page = await apiJson('/api/inquiries?page=1&size=1', {}, token)
  if (Array.isArray(page)) return page.length
  if (typeof page.total === 'number') return page.total
  if (Array.isArray(page.content)) return page.content.length
  return -1
}

const before = await inquiryCount()

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  for (const width of [1920, 1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(20000)
    const errors = []
    const badResponses = []
    const isEnvNoise = (text) => text.includes('/api/visits/log') || text.includes('status of 403')
    page.on('console', (message) => {
      if (message.type() === 'error' && !isEnvNoise(message.text())) errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push('PAGEERROR ' + error.message))
    page.on('response', (response) => {
      if (response.status() >= 400 && !response.url().includes('/api/visits/log')) {
        badResponses.push(response.status() + ' ' + response.url())
      }
    })

    await page.goto(UI + '/contact', { waitUntil: 'networkidle' })
    await page.waitForTimeout(700)

    const metrics = await page.evaluate(() => ({
      h1: document.querySelectorAll('h1').length,
      title: document.querySelector('h1')?.textContent?.trim() || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      fields: document.querySelectorAll('.contact-form .field').length,
      inputs: document.querySelectorAll('.contact-form input').length,
      selects: document.querySelectorAll('.contact-form select').length,
      options: document.querySelectorAll('.contact-form select option').length,
      labels: Array.from(document.querySelectorAll('.contact-form label')).map((node) => node.textContent.trim()).join('|'),
      statBorders: Array.from(document.querySelectorAll('.contact-banner .number-item')).map((node) => {
        const style = getComputedStyle(node)
        return { width: style.borderRightWidth, style: style.borderRightStyle, color: style.borderRightColor, justify: style.justifyContent }
      }),
      mapBlock: document.querySelectorAll('.map-block').length,
      subscribe: document.querySelectorAll('.subscribe-band').length,
      footerCols: document.querySelectorAll('.footer-col').length,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
      ldjson: Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((node) => node.textContent).join(''),
      docTitle: document.title,
    }))

    check(`${width} contact single h1`, metrics.h1 === 1, 'h1=' + metrics.h1)
    check(`${width} contact h1 text`, metrics.title === 'Contact Us', metrics.title)
    check(`${width} contact no horizontal overflow`, metrics.overflow <= 1, 'overflow=' + metrics.overflow)
    check(`${width} contact has 6 form fields`, metrics.fields === 6, 'fields=' + metrics.fields)
    check(`${width} contact has 4 inputs`, metrics.inputs === 4, 'inputs=' + metrics.inputs)
    check(`${width} contact has 1 country select`, metrics.selects === 1, 'selects=' + metrics.selects)
    check(`${width} contact country select 44 options`, metrics.options === 44, 'options=' + metrics.options)
    check(`${width} contact merged contact field`, metrics.labels.includes('Phone / WhatsApp / WeChat'), metrics.labels)
    check(`${width} contact no separate channel labels`, !metrics.labels.split('|').includes('WhatsApp') && !metrics.labels.split('|').includes('WeChat'), metrics.labels)
    check(`${width} contact form has no product field`, !metrics.labels.toLowerCase().includes('product'), metrics.labels)
    if (width === 390) {
      check(`${width} contact stats no dividers`, metrics.statBorders.every((item) => item.width === '0px'), JSON.stringify(metrics.statBorders))
      check(`${width} contact stats left aligned`, metrics.statBorders.slice(1).every((item) => item.justify === 'flex-start' || item.justify === 'flow-start' || item.justify === 'normal'), JSON.stringify(metrics.statBorders))
    } else {
      check(`${width} contact stats 3 dividers`, metrics.statBorders.slice(0, 3).every((item) => item.width === '1px' && item.style === 'solid' && item.color === 'rgba(255, 255, 255, 0.29)'), JSON.stringify(metrics.statBorders))
      check(`${width} contact stats last no divider`, metrics.statBorders[3]?.width === '0px', JSON.stringify(metrics.statBorders[3]))
      check(`${width} contact stats centered except first`, metrics.statBorders.slice(1).every((item) => item.justify === 'center'), JSON.stringify(metrics.statBorders))
    }
    check(`${width} contact map block present`, metrics.mapBlock === 1)
    check(`${width} contact subscribe band present`, metrics.subscribe === 1)
    check(`${width} contact footer 4 columns`, metrics.footerCols === 4, 'cols=' + metrics.footerCols)
    check(`${width} contact canonical`, metrics.canonical === 'https://www.yqwiremesh.com/contact', metrics.canonical)
    check(`${width} contact JSON-LD ContactPage`, metrics.ldjson.includes('ContactPage'))
    check(`${width} contact JSON-LD LocalBusiness`, metrics.ldjson.includes('LocalBusiness'))
    check(`${width} contact JSON-LD breadcrumb`, metrics.ldjson.includes('BreadcrumbList'))
    check(`${width} contact document title`, metrics.docTitle.startsWith('Contact Us'), metrics.docTitle)
    check(`${width} contact console clean`, errors.length === 0, errors.slice(0, 3).join(' | '))
    check(`${width} contact no failed requests`, badResponses.length === 0, badResponses.slice(0, 5).join(' | '))

    await page.screenshot({ path: `${SHOT}/req37-contact-${width}.png`, fullPage: true })
    await page.close()
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(20000)
  await page.goto(UI + '/contact', { waitUntil: 'networkidle' })
  await page.locator('.contact-form input').nth(0).fill(visitorName)
  await page.locator('.contact-form input').nth(1).fill('YQ Test Co')
  await page.locator('.contact-form input').nth(2).fill('req37@example.com')
  await page.locator('.contact-form input').nth(3).fill('+86 138 0000 0000 / wechat: req37_wechat')
  await page.locator('.contact-form select').selectOption('United States')
  await page.locator('.contact-form textarea').fill('REQ37 local verification inquiry with merged contact field and country select.')
  await page.locator('.contact-form button[type="submit"]').click()
  await page.waitForTimeout(1800)
  check('contact submit shows success', await page.locator('.success-msg').count() === 1)
  check('contact submit clears name', (await page.locator('.contact-form input').nth(0).inputValue()) === '')
  check('contact submit clears contact', (await page.locator('.contact-form input').nth(3).inputValue()) === '')
  check('contact submit clears country', (await page.locator('.contact-form select').inputValue()) === '')

  await page.goto(UI + '/contact-us', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  check('/contact-us redirects to /contact', new URL(page.url()).pathname === '/contact', page.url())
  await page.close()
} finally {
  await browser.close()
}

const after = await inquiryCount()
check('inquiry saved with new channels', after === before + 1, `${before} -> ${after}`)
const inquiryList = await apiJson('/api/inquiries?page=1&size=5&keyword=' + encodeURIComponent(visitorName), {}, token)
const inquiryRecords = Array.isArray(inquiryList) ? inquiryList : (inquiryList.records || inquiryList.content || [])
const savedInquiry = inquiryRecords.find((item) => item.name === visitorName)
check('inquiry saved merged contact in phone', savedInquiry?.phone === '+86 138 0000 0000 / wechat: req37_wechat', String(savedInquiry?.phone))
check('inquiry saved selected country', savedInquiry?.country === 'United States', String(savedInquiry?.country))
check('inquiry saved whatsapp/wechat empty', !savedInquiry?.whatsapp && !savedInquiry?.wechat, `${savedInquiry?.whatsapp}|${savedInquiry?.wechat}`)

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
