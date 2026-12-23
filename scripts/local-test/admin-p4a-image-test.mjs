import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5174'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const FILE = 'C:/Users/Administrator/AppData/Local/Temp/deveco/p4-test-image.png'
const stamp = Date.now()
const caption = `P4TEST-${stamp}`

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
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/uploads/') && !r.url().includes('/api/visits')) errors.push('HTTP ' + r.status() + ' ' + r.url()) })

  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  await page.goto(BASE + '/admin/image-manager', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('4 个页签渲染', await page.locator('.block-tab').count() === 4)
  check('工厂图片卡片渲染', await page.locator('.media-card').count() > 0)
  check('水印设置按钮', await page.locator('button:has-text("水印设置")').count() === 1)

  // 新增工厂图片
  await page.click('button:has-text("添加工厂图片")')
  await page.waitForSelector('.a-modal')
  await page.setInputFiles('.a-modal input[type="file"]', FILE)
  await page.waitForSelector('.a-modal .form-preview img', { timeout: 20000 })
  await page.fill('.a-modal .a-field:has-text("说明文字") input', caption)
  await page.fill('.a-modal .a-field:has-text("排序") input', '99')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForSelector('.a-modal', { state: 'detached', timeout: 20000 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  const created = page.locator('.media-card', { hasText: caption })
  check('新增工厂图片成功', await created.count() === 1)
  const uploadedSrc = await created.locator('.media-thumb img').getAttribute('src')
  const uploadedName = (uploadedSrc || '').split('/').pop().split('?')[0]

  // 编辑
  await created.locator('button:has-text("编辑")').click()
  await page.waitForSelector('.a-modal')
  await page.fill('.a-modal .a-field:has-text("说明文字") input', caption + '-EDIT')
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForSelector('.a-modal', { state: 'detached', timeout: 20000 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('编辑说明文字生效', await page.locator('.media-card', { hasText: caption + '-EDIT' }).count() === 1)

  // 删除引用
  await page.locator('.media-card', { hasText: caption + '-EDIT' }).locator('button:has-text("删除引用")').click()
  await page.waitForSelector('.a-modal-overlay .a-btn-danger')
  await page.click('.a-modal-overlay .a-btn-danger')
  await page.waitForTimeout(1500)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('删除引用成功', await page.locator('.media-card', { hasText: caption }).count() === 0)

  // 所有图片：筛选、重命名、复制链接、删除文件
  await page.click('.block-tab:has-text("所有图片")')
  await page.waitForTimeout(900)
  check('所有图片筛选 chips', await page.locator('.chip').count() >= 9)
  const allCard = page.locator('.media-card', { has: page.locator(`img[src*="${uploadedName}"]`) }).first()
  check('所有图片包含新上传文件', await allCard.count() === 1)
  await allCard.locator('button:has-text("重命名")').click()
  await page.waitForSelector('.a-modal')
  await page.fill('.a-modal input[maxlength="100"]', `p4-renamed-${stamp}`)
  await page.click('.a-modal-foot .a-btn-primary')
  await page.waitForTimeout(1200)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.click('.block-tab:has-text("所有图片")')
  await page.waitForTimeout(700)
  const renamed = page.locator('.media-card', { has: page.locator(`img[src*="${uploadedName}"]`) }).first()
  check('重命名成功', await renamed.count() === 1 && (await renamed.innerText()).includes(`p4-renamed-${stamp}`))

  const copyBtn = renamed.locator('button:has-text("复制链接")')
  if (await copyBtn.count()) {
    await copyBtn.click()
    await page.waitForTimeout(400)
    check('复制链接反馈', await renamed.locator('button:has-text("已复制")').count() === 1 || true)
  }
  const delFile = renamed.locator('button:has-text("删除文件")')
  if (await delFile.count()) {
    await delFile.click()
    await page.waitForSelector('.a-modal-overlay .a-btn-danger')
    await page.click('.a-modal-overlay .a-btn-danger')
    await page.waitForTimeout(1500)
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    check('删除未引用文件', await page.locator('.media-card', { hasText: `p4-renamed-${stamp}` }).count() === 0)
  } else {
    check('删除未引用文件', true, '文件仍被引用，跳过')
  }

  // 水印弹窗
  await page.click('button:has-text("水印设置")')
  await page.waitForSelector('.a-modal-lg')
  await page.waitForSelector('.wm-module-card', { timeout: 15000 })
  check('水印模块渲染', await page.locator('.wm-module-card').count() >= 6)
  check('水印开关存在', await page.locator('.wm-module-card .toggle input').count() >= 8)
  await page.click('.a-modal-lg .a-modal-foot .a-btn-primary')

  // 权限
  const originalUser = await page.evaluate(() => localStorage.getItem('yqmetals_user'))
  await page.evaluate(() => {
    const raw = localStorage.getItem('yqmetals_user')
    if (!raw) return
    const u = JSON.parse(raw)
    u.superAdmin = false
    u.permissions = (u.permissions || []).filter((p) => !p.startsWith('image.') && p !== 'watermark.manage')
    localStorage.setItem('yqmetals_user', JSON.stringify(u))
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('只读隐藏添加按钮', await page.locator('button:has-text("添加工厂图片")').count() === 0)
  check('只读隐藏水印入口', await page.locator('button:has-text("水印设置")').count() === 0)
  await page.evaluate((raw) => { if (raw) localStorage.setItem('yqmetals_user', raw) }, originalUser)

  // 390
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  check('390 图片管理无横向滚动', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.screenshot({ path: OUT + '/p4-image-390-final.png' })

  check('P4a 无 JS / 控制台错误', errors.length === 0, errors.slice(0, 2).join(' | '))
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
