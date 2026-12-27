import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE = process.env.YQ_UI_BASE || 'http://localhost:5175'
const API = process.env.YQ_API_BASE || 'http://localhost:8086/api'
let pass = 0, fail = 0
const failures = []
const check = (n, ok, e = '') => {
  if (ok) { pass++; console.log('PASS ' + n + (e ? ' ' + e : '')) }
  else { fail++; failures.push(n); console.log('FAIL ' + n + (e ? ' ' + e : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token }

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)
const form = new FormData()
form.append('file', new Blob([png], { type: 'image/png' }), `cleanup-ui-${Date.now()}.png`)
const up = await (await fetch(API + '/admin/uploads/image', { method: 'POST', headers: H, body: form })).json()
const upUrl = up.url
const upFile = decodeURIComponent(upUrl.split('/').pop())

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
try {
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard')

  await page.goto(BASE + '/admin/image-manager', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '所有图片' }).click()
  await page.waitForTimeout(1200)

  const cleanupBtn = page.getByRole('button', { name: '清理未引用图片' })
  check('所有图片工具栏出现清理按钮', await cleanupBtn.isVisible())
  check('工具栏出现回收站按钮', await page.getByRole('button', { name: '回收站' }).isVisible())

  await cleanupBtn.click()
  await page.waitForTimeout(1200)
  check('清理弹窗打开', await page.getByRole('heading', { name: '清理未引用图片' }).isVisible())
  const bodyText = await page.locator('.a-modal-body').last().innerText()
  check('默认为48小时范围', bodyText.includes('48 小时前'))
  const execBtn = page.getByRole('button', { name: '执行清理' })
  check('新上传图不在默认候选中（按钮禁用）', await execBtn.isDisabled())

  await page.getByText('清理全部未引用图片').click()
  await page.waitForTimeout(1500)
  const allText = await page.locator('.a-modal-body').last().innerText()
  check('切换全部后统计到候选', /候选 \d+ 张/.test(allText), allText.split('\n')[0])
  check('候选包含刚上传的图', allText.includes(upFile))
  check('执行按钮可用', await execBtn.isEnabled())

  await page.locator('.a-modal-foot').last().getByRole('button', { name: '执行清理' }).click()
  await page.waitForTimeout(2000)
  const resultText = await page.locator('.a-modal-body').last().innerText()
  check('执行后显示删除结果', /已删除 \d+ 张/.test(resultText), resultText.split('\n')[0])
  await page.getByRole('button', { name: '关闭' }).click()

  const fileGone = await fetch(API.replace(/\/api$/, '') + upUrl, { method: 'HEAD' }).then(r => r.status === 404).catch(() => false)
  check('图片文件已移出 uploads', fileGone)

  await page.getByRole('button', { name: '回收站' }).click()
  await page.waitForTimeout(1200)
  check('回收站弹窗打开', await page.getByRole('heading', { name: '图片回收站' }).isVisible())
  const trashText = await page.locator('.a-modal-body').last().innerText()
  check('回收站列出本次批次', /张 ·/.test(trashText), trashText.split('\n')[0])
  await page.locator('.trash-item').first().getByRole('button', { name: '恢复' }).click()
  await page.waitForTimeout(1800)
  const trashAfter = await page.locator('.a-modal-body').last().innerText()
  check('恢复后列表更新', !trashAfter.includes('恢复中'), trashAfter.split('\n')[0])
  await page.locator('.a-modal-foot').last().getByRole('button', { name: '关闭' }).click()

  const fileBack = await fetch(API.replace(/\/api$/, '') + upUrl, { method: 'HEAD' }).then(r => r.status === 200).catch(() => false)
  check('图片文件已恢复', fileBack)
  await page.waitForTimeout(800)
  const gridText = await page.locator('.a-panel').last().innerText()
  check('恢复后所有图片重新出现该图', gridText.includes(upFile))

  await page.setViewportSize({ width: 390, height: 844 })
  await cleanupBtn.click()
  await page.waitForTimeout(1000)
  const box = await page.locator('.a-modal').last().boundingBox()
  check('390 宽度弹窗不溢出', !!box && box.width <= 390, box ? String(Math.round(box.width)) : 'null')
} finally {
  await browser.close()
  await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(upUrl), { method: 'DELETE', headers: H }).catch(() => {})
  console.log('\n==== 图片清理 UI: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
