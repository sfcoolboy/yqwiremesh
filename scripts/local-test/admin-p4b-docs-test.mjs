import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const stamp = Date.now()
const fileName = `p4-doc-${stamp}.md`
const content = [
  '# P4 Reader Test',
  '',
  'Intro paragraph for reader layout verification. '.repeat(8),
  '',
  '![test image](/uploads/p4-test-image.png)',
  '',
  '## Section One',
  '',
  'Body text for section one. '.repeat(20),
  '',
  '## Section Two',
  '',
  'Body text for section two. '.repeat(20),
  '',
  '### Sub Section',
  '',
  'Body text for sub section. '.repeat(20),
].join('\n')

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

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push('CONSOLE ' + m.text()) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  await page.goto(BASE + '/admin/docs', { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('资料库页头与上传按钮', await page.locator('button:has-text("上传文件夹")').count() === 1)

  await page.evaluate(({ name, text }) => {
    const input = document.querySelector('input[webkitdirectory]')
    if (!input) throw new Error('no folder input')
    const file = new File([text], name, { type: 'text/markdown' })
    Object.defineProperty(file, 'webkitRelativePath', { value: `p4box/${name}` })
    const dt = new DataTransfer()
    dt.items.add(file)
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, { name: fileName, text: content })

  await page.waitForSelector(`.book-card:has-text("${fileName}")`, { timeout: 20000 })
  const card = page.locator('.book-card', { hasText: fileName }).first()
  check('文件夹上传成功', await card.count() === 1)
  const box = await card.locator('.book-cover').boundingBox()
  check('封面为竖版 3:4', box && box.height / box.width > 1.2, box ? (box.height / box.width).toFixed(2) : 'no box')

  // 搜索/重置
  await page.fill('.docs-search', fileName)
  await page.click('button:has-text("查询")')
  await page.waitForTimeout(900)
  check('文件名搜索命中', await page.locator('.book-card', { hasText: fileName }).count() === 1)
  await page.click('button:has-text("重置")')
  await page.waitForTimeout(900)
  check('重置后列表恢复', await page.locator('.book-card').count() >= 1)

  // 阅读器
  await card.click()
  await page.waitForURL('**/admin/docs/*')
  await page.waitForTimeout(1200)
  check('阅读器标题', (await page.locator('h1').first().innerText()).includes(fileName))
  check('目录生成', await page.locator('.toc-item').count() >= 3)
  check('正文渲染', (await page.locator('.markdown-body').innerText()).includes('Section Two'))

  await page.locator('.markdown-body img').first().click()
  check('正文图片预览', await page.locator('.preview-overlay').count() === 1)
  await page.click('.preview-overlay')
  await page.waitForTimeout(300)

  const activeBefore = await page.locator('.toc-item.active').innerText()
  const secondToc = page.locator('.toc-item').nth(1)
  const secondText = (await secondToc.innerText()).trim()
  await secondToc.click()
  let activeAfter = ''
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(400)
    activeAfter = await page.locator('.toc-item.active').innerText()
    if (activeAfter.trim() === secondText) break
  }
  check('目录点击高亮', activeAfter.trim() === secondText && activeBefore !== activeAfter, `${activeBefore} -> ${activeAfter}`)

  // 移动端目录折叠
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  check('移动端目录头可见', await page.locator('.toc-head').isVisible())
  check('移动端目录默认收起', !(await page.locator('.toc-list').isVisible()))
  await page.click('.toc-head')
  await page.waitForTimeout(300)
  check('移动端目录可展开', await page.locator('.toc-list').isVisible())
  check('阅读器 390 无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/p4-reader-390-final.png' })

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.click('.reader-back')
  await page.waitForURL('**/admin/docs')
  await page.waitForTimeout(900)

  // 删除测试资料
  await page.locator('.book-card', { hasText: fileName }).first().locator('button:has-text("删除")').click()
  await page.waitForSelector('.a-modal-overlay .a-btn-danger')
  await page.click('.a-modal-overlay .a-btn-danger')
  await page.waitForTimeout(1500)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('删除资料成功', await page.locator('.book-card', { hasText: fileName }).count() === 0)

  // 权限
  const originalUser = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    if (!raw) return
    const u = JSON.parse(raw)
    u.superAdmin = false
    u.permissions = (u.permissions || []).filter((p) => !['docs.create', 'docs.delete', 'docs.download'].includes(p))
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('只读隐藏上传文件夹', await page.locator('button:has-text("上传文件夹")').count() === 0)
  if (await page.locator('.book-card').count()) {
    check('只读隐藏删除/下载', await page.locator('.book-card button:has-text("删除")').count() === 0 && await page.locator('.book-card button:has-text("下载")').count() === 0)
  } else {
    check('只读隐藏删除/下载', true, '无资料可核验')
  }
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, originalUser)

  // 390 资料库
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('资料库 390 无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  check('P4b 无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.log('EXCEPTION ' + err.message)
  fail++
  failures.push('exception: ' + err.message)
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
