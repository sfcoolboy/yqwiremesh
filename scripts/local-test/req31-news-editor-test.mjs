import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ31_UI || 'http://localhost:5173'
const API = process.env.REQ31_API || 'http://localhost:8082'
const suffix = Date.now().toString(36)
const title = 'REQ31 News ' + suffix
const editedTitle = title + ' Edited'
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
let newsId = null
let slug = ''

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
try {
  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.locator('input').nth(0).fill('admin')
  await page.locator('input').nth(1).fill('admin123')
  await page.locator('button:has-text("登录")').click()
  await page.waitForTimeout(2200)

  await page.goto(UI + '/admin/news', { waitUntil: 'networkidle' })
  await page.locator('button:has-text("+ 添加新闻")').click()
  await page.waitForURL('**/admin/news/new')
  await page.locator('.card h2').first().waitFor()
  check('add news opens standalone page', page.url().endsWith('/admin/news/new'))
  check('page has three sections', (await page.locator('.card h2').allTextContents()).join('|') === '基础信息|封面图片|正文内容')

  await page.locator('input[placeholder="请输入新闻标题"]').fill(title)
  await page.locator('input[placeholder="列表页展示的一句话摘要"]').fill('Automated summary')
  await page.locator('.editor-body [contenteditable="true"]').click()
  await page.keyboard.type('Automated body content')
  await page.locator('button:has-text("保存草稿")').click()
  await page.waitForURL('**/admin/news')
  await page.locator('.news-item', { hasText: title }).first().waitFor()
  check('draft returns to list', page.url().endsWith('/admin/news'))
  check('draft appears in list', await page.locator('.news-item', { hasText: title }).count() === 1)

  await page.locator('.news-item', { hasText: title }).locator('button:has-text("编辑")').click()
  await page.waitForURL('**/admin/news/*')
  check('edit opens standalone page', /\/admin\/news\/\d+$/.test(page.url()), page.url())
  check('edit restores title', await page.locator('input[placeholder="请输入新闻标题"]').inputValue() === title)

  await page.locator('input[placeholder="请输入新闻标题"]').fill(editedTitle)
  await page.locator('button:has-text("返回列表")').click()
  await page.locator('.confirm-dialog').waitFor()
  const buttons = await page.locator('.confirm-dialog button').allTextContents()
  check('leave dialog uses cancel/confirm leave', buttons.join('|') === '取消|确认离开', JSON.stringify(buttons))
  await page.locator('.confirm-dialog button:has-text("取消")').click()
  await page.waitForTimeout(300)
  check('cancel keeps editing page', /\/admin\/news\/\d+$/.test(page.url()))
  check('cancel keeps unsaved title', await page.locator('input[placeholder="请输入新闻标题"]').inputValue() === editedTitle)

  await page.locator('button:has-text("返回列表")').click()
  await page.locator('.confirm-dialog button:has-text("确认离开")').click()
  await page.waitForURL('**/admin/news')

  await page.locator('.news-item', { hasText: title }).locator('button:has-text("编辑")').click()
  await page.waitForTimeout(700)
  await page.locator('button:has-text("保存并发布")').click()
  await page.waitForURL('**/admin/news')
  await page.waitForTimeout(500)

  const adminList = await apiJson('/api/news/admin/list', {}, token)
  const row = adminList.find((item) => item.title === title)
  newsId = row?.id
  slug = row?.slug
  check('draft publish updates status', row?.status === 'PUBLISHED', JSON.stringify(row))
  check('published news has slug', !!slug, slug)

  const publicItem = await apiJson('/api/news/' + encodeURIComponent(slug))
  check('public news API returns published article', publicItem?.title === title)

  const productionUi = UI.includes('yqwiremesh.com')
  if (!productionUi) {
    await page.goto(UI + '/news/' + slug, { waitUntil: 'networkidle' })
    await page.locator('.detail-layout h1').waitFor()
    check('front news detail renders title', (await page.locator('.detail-layout h1').innerText()) === title)
    check('front news detail has one H1', (await page.locator('h1').count()) === 1)
    check('front news detail has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth === 0))
  }
} finally {
  await browser.close()
  if (newsId) {
    try { await apiJson('/api/news/' + newsId, { method: 'DELETE' }, token) } catch {}
  }
}

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
