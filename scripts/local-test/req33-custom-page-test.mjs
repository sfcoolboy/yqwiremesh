import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ33_UI || 'http://localhost:5173'
const API = process.env.REQ33_API || 'http://localhost:8082'
const suffix = Date.now().toString(36)
const title = 'Certification ' + suffix
const updatedTitle = title + ' Updated'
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
let pageId = null
let slug = ''

try {
  const page = await apiJson('/api/admin/pages', {
    method: 'POST',
    body: JSON.stringify({
      title,
      slug: 'certification-' + suffix,
      icon: 'certification',
      summary: 'Certification overview',
      contentHtml: '<p>Our products are supplied with ISO and third-party inspection documents.</p>',
      seoTitle: title + ' | YQ Wire Mesh',
      seoDescription: 'Certification overview',
      sort: 9,
      showInAboutNav: true,
      status: 'PUBLISHED',
    }),
  }, token)
  pageId = page.id
  slug = page.slug
  check('create custom page', !!pageId && !!slug)
  check('page returns nav menu id', !!page.navMenuId)

  const publicPages = await apiJson('/api/public/pages')
  check('public pages list contains page', publicPages.some((item) => item.id === pageId))
  const publicPage = await apiJson('/api/public/pages/' + slug)
  check('public page detail returns content', publicPage?.title === title && publicPage?.contentHtml.includes('ISO'))

  const nav = await apiJson('/api/public/navigation')
  const about = nav.find((item) => item.label === 'About Us')
  const navItem = about?.children?.find((item) => item.path === '/about/' + slug)
  check('page automatically appears in About nav', !!navItem && navItem.icon === 'certification')

  const browser = await chromium.launch({
    executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    headless: true,
    args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
  })
  const browserPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  browserPage.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  try {
    await browserPage.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
    await browserPage.locator('input').nth(0).fill('admin')
    await browserPage.locator('input').nth(1).fill('admin123')
    await browserPage.locator('button:has-text("登录")').click()
    await browserPage.waitForTimeout(2200)
    await browserPage.goto(UI + '/admin/pages', { waitUntil: 'networkidle' })
    check('admin page list renders', await browserPage.locator('.row', { hasText: title }).count() === 1)

    await browserPage.goto(UI + '/about/' + slug, { waitUntil: 'networkidle' })
    check('custom page has one H1', await browserPage.locator('h1').count() === 1)
    check('custom page title renders', (await browserPage.locator('h1').innerText()) === title)
    check('custom page body renders', (await browserPage.locator('.page-content').innerText()).includes('ISO'))
    check('custom page has no horizontal overflow', await browserPage.evaluate(() => document.documentElement.scrollWidth - innerWidth === 0))
    check('browser console clean', errors.length === 0, errors.slice(0, 3).join(' | '))
  } finally {
    await browser.close()
  }

  const updated = await apiJson('/api/admin/pages/' + pageId, {
    method: 'PUT',
    body: JSON.stringify({ title: updatedTitle }),
  }, token)
  check('update page title', updated.title === updatedTitle)
  const navAfterUpdate = await apiJson('/api/public/navigation')
  const aboutAfterUpdate = navAfterUpdate.find((item) => item.label === 'About Us')
  check('nav label follows page title', aboutAfterUpdate?.children?.some((item) => item.label === updatedTitle))

  await apiJson('/api/admin/pages/' + pageId, { method: 'PUT', body: JSON.stringify({ status: 'DRAFT' }) }, token)
  const draftPages = await apiJson('/api/public/pages')
  check('draft page removed from public list', !draftPages.some((item) => item.id === pageId))
  const navAfterDraft = await apiJson('/api/public/navigation')
  const aboutAfterDraft = navAfterDraft.find((item) => item.label === 'About Us')
  check('draft page removed from nav', !aboutAfterDraft?.children?.some((item) => item.path === '/about/' + slug))

  await apiJson('/api/admin/pages/' + pageId, { method: 'PUT', body: JSON.stringify({ status: 'PUBLISHED' }) }, token)
  check('page can be republished', (await apiJson('/api/public/pages/' + slug))?.title === updatedTitle)
} finally {
  if (pageId) { try { await apiJson('/api/admin/pages/' + pageId, { method: 'DELETE' }, token) } catch {} }
}

const finalPages = await apiJson('/api/public/pages')
check('test page cleaned', !finalPages.some((item) => item.id === pageId))
const finalNav = await apiJson('/api/public/navigation')
const aboutFinal = finalNav.find((item) => item.label === 'About Us')
check('test page removed from nav', !aboutFinal?.children?.some((item) => item.path === '/about/' + slug))
console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
