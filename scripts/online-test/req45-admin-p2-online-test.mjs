import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = String(Date.now()).slice(-5)
const productName = 'REQ45-P2 产品 ' + stamp
const newsTitle = 'REQ45-P2 新闻 ' + stamp
const pageTitle = 'REQ45-P2 页面 ' + stamp
const faqCatName = 'REQ45-P2 类别 ' + stamp
const faqQuestion = 'REQ45-P2 问题 ' + stamp

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
const errors = []

async function newPage(viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 1440, height: 1000 } })
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })
  return page
}

async function login(page) {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
}

async function deleteRow(page, listUrl, text) {
  await page.goto(BASE + listUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  const row = page.locator(`.a-table tbody tr:has-text("${text}")`).first()
  if (!(await row.count())) return true
  await row.locator('button:has-text("删除")').click()
  await page.waitForSelector('.a-btn-danger')
  await page.click('.a-btn-danger')
  return await page.waitForFunction(
    (txt) => !Array.from(document.querySelectorAll('.a-table tbody tr')).some((tr) => (tr.textContent || '').includes(txt)),
    text,
    { timeout: 10000 },
  ).then(() => true).catch(() => false)
}

async function deleteAllMatching(page, listUrl, text) {
  await page.goto(BASE + listUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  for (let i = 0; i < 10; i++) {
    const row = page.locator(`.a-table tbody tr:has-text("${text}")`).first()
    if (!(await row.count())) break
    await row.locator('button:has-text("删除")').click()
    await page.waitForSelector('.a-btn-danger')
    await page.click('.a-btn-danger')
    await page.waitForTimeout(1000)
  }
}

try {
  const page = await newPage()
  await login(page)
  await deleteAllMatching(page, '/admin/products', 'REQ45-P2')
  await deleteAllMatching(page, '/admin/news', 'REQ45-P2')
  await deleteAllMatching(page, '/admin/pages', 'REQ45-P2')
  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
  await page.click('.faq-tab:has-text("FAQ 类别")')
  await page.waitForTimeout(500)
  for (let i = 0; i < 10; i++) {
    const row = page.locator('.a-table tbody tr:has-text("REQ45-P2")').first()
    if (!(await row.count())) break
    await row.locator('button:has-text("删除")').click()
    await page.waitForSelector('.a-btn-danger')
    await page.click('.a-btn-danger')
    await page.waitForTimeout(1000)
  }

  // 产品：列表 / 详情 / 新建草稿 / 删除
  await page.goto(BASE + '/admin/products', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  check('产品列表加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.locator('.a-table tbody tr').first().locator('button:has-text("查看")').click()
  await page.waitForTimeout(300)
  check('产品详情弹窗可打开', await page.locator('.a-modal:has-text("产品详情")').count() === 1)
  await page.click('.a-modal .a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(200)
  await page.click('button:has-text("添加产品")')
  await page.waitForURL('**/admin/products/new', { timeout: 20000 })
  await page.waitForTimeout(500)
  await page.fill('input[placeholder*="Hot-dip"]', productName)
  await page.locator('.a-page select').first().selectOption({ index: 1 })
  await page.locator('.a-sticky-actions button:has-text("保存草稿")').click()
  await page.waitForURL('**/admin/products', { timeout: 20000 })
  await page.waitForTimeout(900)
  check('产品新建草稿成功', await page.locator(`.a-table tbody tr:has-text("${productName}")`).count() === 1)
  await page.screenshot({ path: OUT + '/p2-online-products.png' })

  // 分类：页签 / 参数弹窗 / 编辑弹窗
  await page.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  check('分类列表加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.click('.cat-tab:has-text("新闻类目")')
  await page.waitForTimeout(600)
  check('分类页签切换', await page.locator('.cat-tab.active:has-text("新闻类目")').count() === 1)
  await page.click('.cat-tab:has-text("产品类目")')
  await page.waitForTimeout(600)
  const paramBtn = page.locator('button:has-text("产品参数设置")')
  if (await paramBtn.count()) {
    await paramBtn.click()
    await page.waitForURL('**/admin/categories/params', { timeout: 20000 })
    await page.waitForTimeout(800)
    check('产品参数页可打开', await page.locator('h1:has-text("产品参数设置")').count() === 1)
    await page.click('button:has-text("返回类目列表")')
    await page.waitForURL('**/admin/categories', { timeout: 20000 })
    await page.waitForTimeout(600)
  }
  await page.locator('.a-table tbody tr').first().locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal:has-text("编辑类目")', { timeout: 15000 })
  check('分类编辑弹窗可打开', await page.locator('.a-modal:has-text("编辑类目")').count() === 1)
  await page.click('.a-modal-foot button:has-text("取消")')
  await page.waitForTimeout(200)
  check('分类编辑取消无写入', await page.locator('.a-modal').count() === 0)
  await page.screenshot({ path: OUT + '/p2-online-categories.png' })

  // 新闻：新建草稿 / 删除
  await page.goto(BASE + '/admin/news', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  check('新闻列表加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.click('button:has-text("添加新闻")')
  await page.waitForURL('**/admin/news/new', { timeout: 20000 })
  await page.waitForTimeout(500)
  await page.fill('input[placeholder="请输入新闻标题"]', newsTitle)
  await page.locator('.a-sticky-actions button:has-text("保存草稿")').click()
  await page.waitForURL('**/admin/news', { timeout: 20000 })
  await page.waitForTimeout(900)
  check('新闻新建草稿成功', await page.locator(`.a-table tbody tr:has-text("${newsTitle}")`).count() === 1)
  await page.screenshot({ path: OUT + '/p2-online-news.png' })

  // 页面：新建草稿 / 删除
  await page.goto(BASE + '/admin/pages', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  check('页面列表加载', await page.locator('.a-table').count() === 1)
  await page.click('button:has-text("新增页面")')
  await page.waitForURL('**/admin/pages/new', { timeout: 20000 })
  await page.waitForTimeout(500)
  await page.fill('input[placeholder="如：Certification"]', pageTitle)
  await page.locator('.a-sticky-actions button:has-text("保存草稿")').click()
  await page.waitForURL('**/admin/pages', { timeout: 20000 })
  await page.waitForTimeout(900)
  check('页面新建草稿成功', await page.locator(`.a-table tbody tr:has-text("${pageTitle}")`).count() === 1)
  await page.screenshot({ path: OUT + '/p2-online-pages.png' })

  // FAQ：类别新建/删除 + 问答弹窗
  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  check('FAQ 问答页签加载', await page.locator('.a-table tbody tr').count() > 0)
  await page.click('.faq-tab:has-text("FAQ 类别")')
  await page.waitForTimeout(600)
  check('FAQ 类别页签切换', await page.locator('.faq-tab.active:has-text("FAQ 类别")').count() === 1)
  await page.click('button:has-text("新增类别")')
  await page.waitForSelector('.a-modal')
  await page.fill('input[placeholder*="Service"]', faqCatName)
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(3000)
  check('FAQ 类别新建成功', await page.locator(`.a-table tbody tr:has-text("${faqCatName}")`).count() === 1)
  await page.click('.faq-tab:has-text("问答管理")')
  await page.waitForTimeout(600)
  await page.click('button:has-text("新增问答")')
  await page.waitForSelector('.a-modal:has-text("新增 FAQ 问答")')
  await page.locator('.a-modal select').first().selectOption({ label: faqCatName })
  await page.fill('input[placeholder="请输入问题"]', faqQuestion)
  const editor = page.locator('.a-modal .editor-body [contenteditable="true"]').first()
  await editor.click()
  await page.keyboard.type('REQ45 P2 answer.')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1500)
  check('FAQ 问答新建成功', await page.locator(`.a-table tbody tr:has-text("${faqQuestion}")`).count() === 1)
  await page.locator(`.a-table tbody tr:has-text("${faqQuestion}")`).first().locator('button:has-text("编辑")').click()
  await page.waitForTimeout(700)
  check('FAQ 问答弹窗含富文本', await page.locator('.a-modal .editor-body').count() === 1)
  await page.click('.a-modal-foot .a-btn-secondary')
  await page.waitForTimeout(300)
  await page.screenshot({ path: OUT + '/p2-online-faq.png' })

  // 展会管理
  await page.goto(BASE + '/admin/home-news', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  check('展会旧地址进入新闻页签', page.url().includes('/admin/content/home?block=news'))
  check('展会 4 个展位渲染', await page.locator('.slot-card').count() === 4)
  check('展会预览区渲染', await page.locator('.preview-card').count() === 1)
  check('展会保存按钮可用', await page.locator('button:has-text("保存展会配置")').count() === 1)
  await page.screenshot({ path: OUT + '/p2-online-home-news.png' })

  // 390
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [name, url] of [['产品', '/admin/products'], ['新闻', '/admin/news'], ['FAQ', '/admin/faq'], ['页面', '/admin/pages']]) {
    await page.goto(BASE + url, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(500)
    check(`390 ${name}无横向滚动`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  }
  await page.screenshot({ path: OUT + '/p2-online-mobile.png' })

  // 清理（产品/新闻/页面/FAQ 类别）
  await page.setViewportSize({ width: 1440, height: 1000 })
  check('清理产品测试数据', await deleteRow(page, '/admin/products', productName))
  check('清理新闻测试数据', await deleteRow(page, '/admin/news', newsTitle))
  check('清理页面测试数据', await deleteRow(page, '/admin/pages', pageTitle))

  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(600)
  const itemRow = page.locator(`.a-table tbody tr:has-text("${faqQuestion}")`).first()
  if (await itemRow.count()) {
    await itemRow.locator('button:has-text("删除")').click()
    await page.waitForSelector('.a-btn-danger')
    await page.click('.a-btn-danger')
    await page.waitForTimeout(3000)
  }
  check('清理 FAQ 问答测试数据', await page.locator(`.a-table tbody tr:has-text("${faqQuestion}")`).count() === 0)

  await page.goto(BASE + '/admin/faq', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(500)
  await page.click('.faq-tab:has-text("FAQ 类别")')
  await page.waitForTimeout(600)
  const faqRow = page.locator(`.a-table tbody tr:has-text("${faqCatName}")`).first()
  if (await faqRow.count()) {
    await faqRow.locator('button:has-text("删除")').click()
    await page.waitForSelector('.a-btn-danger')
    await page.click('.a-btn-danger')
    await page.waitForTimeout(3000)
  }
  check('清理 FAQ 类别测试数据', await page.locator(`.a-table tbody tr:has-text("${faqCatName}")`).count() === 0)

  check('P2 无 JS / 控制台错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
  await (async () => {
    try {
      const p = await newPage()
      await login(p)
      await deleteRow(p, '/admin/products', productName)
      await deleteRow(p, '/admin/news', newsTitle)
      await deleteRow(p, '/admin/pages', pageTitle)
      await p.close()
    } catch (e) { /* ignore cleanup */ }
  })()
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
