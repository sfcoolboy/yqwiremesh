import { createRequire } from 'module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = 'http://localhost:5173'
const NAME = `P5 Table Test ${Date.now()}`
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
})
let failures = 0
const check = (ok, label, extra = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ' ' + extra : ''}`)
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.setDefaultTimeout(20000)
page.on('pageerror', (e) => console.log('PAGEERROR', e.message))

await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
await page.locator('input[type="text"]').fill('admin')
await page.locator('input[type="password"]').fill('admin123')
await page.locator('button.btn-login').click()
await page.waitForURL('**/admin/dashboard')

await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' })
await page.getByRole('button', { name: '+ 添加产品' }).click()
await page.waitForURL('**/admin/products/new')
check(true, '列表“添加产品”跳转独立编辑页')

await page.getByPlaceholder('如：Hot-dip Galvanized Steel Grating').fill(NAME)
await page.locator('.card select').selectOption('1')
await page.getByRole('button', { name: '+ 添加规格行' }).click()
const lastRow = page.locator('.spec-table tbody tr').last()
await lastRow.locator('input').nth(0).fill('Structure & Dimensions')
await lastRow.locator('input').nth(1).fill('Mesh Size')
await lastRow.locator('input').nth(2).fill('25x25')
await lastRow.locator('input').nth(3).fill('mm')
check(true, '分组规格行可编辑')

const editorText = page.locator('.editor-body #w-e-textarea-1')
await editorText.click()
await page.keyboard.type('Product introduction paragraph.')
await page.getByRole('button', { name: '插入表格' }).click()
await page.waitForTimeout(500)
const hasTableInEditor = await page.locator('.editor-body table').count()
check(hasTableInEditor > 0, '正文编辑器可插入表格')

await page.getByRole('button', { name: '保存草稿' }).click()
await page.waitForURL('**/admin/products')
await page.waitForTimeout(600)
const row = page.locator('tr', { hasText: NAME }).first()
check(await row.count() > 0, '草稿保存成功并回到列表')

await row.getByRole('button', { name: '编辑' }).click()
await page.waitForURL(/\/admin\/products\/\d+$/)
await page.waitForTimeout(500)
const specValues = await page.locator('.spec-table tbody tr').first().locator('input').evaluateAll((els) => els.map((e) => e.value))
check(specValues.join('|') === 'Structure & Dimensions|Mesh Size|25x25|mm', '重新打开后规格行回显', JSON.stringify(specValues))
check((await page.locator('.editor-body table').count()) > 0, '重新打开后正文表格回显')

await page.getByRole('button', { name: '保存并发布' }).click()
await page.waitForURL('**/admin/products')
await page.waitForTimeout(800)

const products = await page.evaluate(async () => {
  const token = localStorage.getItem('yqmetals_token')
  const res = await fetch('/api/products/admin/list', { headers: { Authorization: 'Bearer ' + token } })
  return res.json()
})
const created = products.find((p) => p.name === NAME)
check(!!created, '产品已发布')
if (created) {
  check(!!created.contentHtml && created.contentHtml.includes('<table'), '后端保存正文表格 HTML')
  await page.goto(BASE + `/products/${created.categorySlug}/${created.slug}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  check((await page.locator('.product-content table').count()) > 0, '前台产品详情渲染正文表格')
  const groupNames = await page.locator('.yq-table .group th').allTextContents()
  check(groupNames.includes('Structure & Dimensions'), '前台按后台分组渲染规格', JSON.stringify(groupNames))

  await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' })
  const target = page.locator('tr', { hasText: NAME }).first()
  await target.getByRole('button', { name: '删除' }).click()
  await page.locator('.btn-confirm').click()
  await page.waitForTimeout(1200)
  await page.reload({ waitUntil: 'networkidle' })
  check((await page.locator('tr', { hasText: NAME }).count()) === 0, '测试产品已清理')
}

await browser.close()
console.log(failures === 0 ? '==== P5.1 全部通过 ====' : `==== ${failures} 项失败 ====`)
process.exit(failures === 0 ? 0 : 1)
