import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5175'
const API = 'http://localhost:8082/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})).json()
const auth = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const api = async (path, options = {}) => {
  const response = await fetch(API + path, { ...options, headers: { ...auth, ...(options.headers || {}) } })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const stamp = String(Date.now()).slice(-6)
const tableHtml = '<table><tbody><tr><th><p>H1</p></th><th><p>H2</p></th><th><p>H3</p></th></tr><tr><td><p>A1</p></td><td><p>A2</p></td><td><p>A3</p></td></tr><tr><td><p>B1</p></td><td><p>B2</p></td><td><p>B3</p></td></tr></tbody></table>'
const categories = (await api('/categories/admin/list/PRODUCT')).body || []
const mainCategory = categories.find((item) => item.parentId === null || item.parentId === 0) || categories[0]
const existingProducts = (await api('/products/admin/list')).body || []
const sourceImage = existingProducts.find((item) => item.imageUrl)?.imageUrl || ''
const created = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: 'RTE 表格测试 ' + stamp,
    status: 'PUBLISHED',
    categoryId: mainCategory.id,
    sort: 999,
    description: 'table test',
    imageUrl: sourceImage,
    galleryImages: '',
    keyFeatures: '',
    specs: '[]',
    contentHtml: tableHtml,
    contentSections: ''
  })
})
const productId = created.body?.id
const productSlug = created.body?.slug
check('创建表格测试产品', !!productId, String(created.status))


const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const editorHtml = () => page.locator('.rte-prosemirror').innerHTML()
const setSource = async (html) => {
  const sourceButton = page.locator('.rte-toolbar button[title="HTML 源码"]')
  if (await page.locator('.rte-source textarea').count()) {
    await page.locator('.rte-source textarea').fill(html)
  } else {
    await sourceButton.click()
    await page.locator('.rte-source textarea').fill(html)
  }
  await page.locator('.rte-source-actions button', { hasText: '应用源码' }).click()
  await page.waitForTimeout(250)
}
const openPanel = async () => {
  if (!(await page.locator('.rte-table-panel').count())) {
    await page.locator('.rte-toolbar button[title="表格"]').click()
    await page.waitForTimeout(150)
  }
}
const applySwatch = async (label, scope) => {
  await openPanel()
  await page.locator('select[aria-label="背景作用范围"]').selectOption(scope)
  await page.locator(`.rte-swatch[title^="${label}"]`).click()
  await page.waitForTimeout(200)
}
const clickCell = async (row, col) => {
  const cell = page.locator('.rte-prosemirror tr').nth(row).locator('td,th').nth(col)
  await cell.click()
  await page.waitForTimeout(100)
}

try {
  if (productId) {
    await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await page.fill('input[autocomplete="username"]', 'admin')
    await page.fill('input[autocomplete="current-password"]', 'admin123')
    await page.click('.a-login-form .a-btn-primary')
    await page.waitForURL('**/admin/dashboard')
    await page.goto(BASE + '/admin/products/' + productId, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.rte-prosemirror table', { timeout: 20000 })
    await page.waitForTimeout(400)

    check('表格 3×3 渲染', (await page.locator('.rte-prosemirror tr').count()) === 3 && (await page.locator('.rte-prosemirror tr').first().locator('td,th').count()) === 3)

    await page.locator('.rte-prosemirror table').first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    const tableBox = await page.locator('.rte-prosemirror table').first().boundingBox()
    const firstHeaderBox = await page.locator('.rte-prosemirror th').first().boundingBox()
    if (tableBox && firstHeaderBox) {
      const x = firstHeaderBox.x + firstHeaderBox.width - 1
      const y = firstHeaderBox.y + firstHeaderBox.height / 2
      await page.mouse.move(x - 2, y)
      await page.waitForTimeout(150)
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 80, y, { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(250)
    }
    check('列宽拖动产生 colwidth', (await editorHtml()).includes('data-colwidth'), (await editorHtml()).match(/data-colwidth="[^"]+"/)?.[0] || '')

    await openPanel()
    await page.locator('.rte-table-panel button', { hasText: '重置列宽' }).click()
    await page.waitForTimeout(200)
    check('重置列宽移除 colwidth', !(await editorHtml()).includes('data-colwidth'))

    await clickCell(1, 0)
    await page.locator('.rte-prosemirror tr').nth(1).scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    const row2 = await page.locator('.rte-prosemirror tr').nth(1).boundingBox()
    if (row2) {
      const y = row2.y + row2.height - 1
      const x = row2.x + 40
      await page.mouse.move(x, y - 3)
      await page.waitForTimeout(150)
      await page.mouse.down()
      await page.mouse.move(x, y + 40, { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(250)
    }
    check('行高拖动写入 tr 高度', /height:\s*\d+px/.test(await editorHtml()), (await editorHtml()).match(/height:\s*\d+px/)?.[0] || '')

    await openPanel()
    await page.locator('input[aria-label="行高"]').fill('120')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.waitForTimeout(200)
    check('行高数值输入 120px', (await editorHtml()).includes('height: 120px'), '')

    await page.locator('input[aria-label="行高"]').fill('10')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.waitForTimeout(200)
    check('行高下限钳制 24px', (await editorHtml()).includes('height: 24px'), (await editorHtml()).match(/height:\s*\d+px/)?.[0] || '')
    await page.locator('input[aria-label="行高"]').fill('999')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.waitForTimeout(200)
    check('行高上限钳制 800px', (await editorHtml()).includes('height: 800px'), (await editorHtml()).match(/height:\s*\d+px/)?.[0] || '')
    await page.locator('input[aria-label="行高"]').fill('80')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.waitForTimeout(200)


    await clickCell(1, 0)
    await applySwatch('浅黄', 'cell')
    const cells = page.locator('.rte-prosemirror td')
    check('单元格背景生效', (await cells.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor)) === 'rgb(255, 243, 191)')
    check('相邻单元格不受影响', (await cells.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor)) !== 'rgb(255, 243, 191)')

    await applySwatch('品牌浅蓝', 'row')
    const rowColors = await page.locator('.rte-prosemirror tr').nth(1).locator('td,th').evaluateAll((list) => list.map((el) => getComputedStyle(el).backgroundColor))
    check('整行背景生效', rowColors.length === 3 && rowColors.every((color) => color !== 'rgba(0, 0, 0, 0)'), rowColors.join(','))
    const otherRow = await page.locator('.rte-prosemirror tr').nth(2).locator('td').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    check('整行背景不影响其他行', otherRow !== 'rgb(229, 246, 253)', otherRow)

    await clickCell(0, 1)
    await applySwatch('浅绿', 'column')
    const columnColors = await page.locator('.rte-prosemirror tr').evaluateAll((rows) => rows.map((row) => getComputedStyle(row.children[1]).backgroundColor))
    check('整列背景生效', columnColors.every((color) => color !== 'rgba(0, 0, 0, 0)'), columnColors.join(','))

    await applySwatch('浅灰', 'table')
    const allCells = await page.locator('.rte-prosemirror td, .rte-prosemirror th').evaluateAll((list) => list.map((el) => getComputedStyle(el).backgroundColor))
    check('整表背景生效', allCells.every((color) => color === 'rgb(245, 247, 250)'), allCells[0])

    await openPanel()
    await page.locator('.rte-table-panel button', { hasText: '清除' }).click()
    await page.waitForTimeout(200)
    const cleared = await page.locator('.rte-prosemirror td, .rte-prosemirror th').evaluateAll((list) => list.map((el) => el.style.backgroundColor))
    check('清除背景', cleared.every((value) => !value), cleared.join(','))

    await setSource(tableHtml)
    await clickCell(1, 0)
    await page.keyboard.down('Shift')
    await page.locator('.rte-prosemirror tr').nth(1).locator('td').nth(1).click()
    await page.keyboard.up('Shift')
    await page.waitForTimeout(150)
    await applySwatch('浅橙', 'cell')
    check('Shift 框选批量背景', (await page.locator('.rte-prosemirror td').nth(0).evaluate((el) => getComputedStyle(el).backgroundColor)) === 'rgb(253, 235, 221)' &&
      (await page.locator('.rte-prosemirror td').nth(1).evaluate((el) => getComputedStyle(el).backgroundColor)) === 'rgb(253, 235, 221)')

    await openPanel()
    await page.locator('.rte-table-panel button', { hasText: '合并单元格' }).click()
    await page.waitForTimeout(200)
    check('框选合并单元格', /colspan="2"/.test(await editorHtml()), '')

    await page.locator('.rte-table-panel button', { hasText: '拆分单元格' }).click()
    await page.waitForTimeout(200)
    check('拆分单元格还原', !/colspan="2"/.test(await editorHtml()), '')

    await setSource(tableHtml + '<p>gap</p>' + tableHtml)
    check('多表格独立存在', (await page.locator('.rte-prosemirror table').count()) === 2)
    await clickCell(1, 1)
    await applySwatch('浅红', 'cell')
    const firstTableColors = await page.locator('.rte-prosemirror table').first().locator('td').evaluateAll((list) => list.length)
    const secondTableBorder = await page.locator('.rte-prosemirror table').nth(1).locator('td').first().evaluate((el) => el.style.backgroundColor)
    check('多表格互不影响', firstTableColors === 6 && secondTableBorder === '', secondTableBorder)

    await setSource(tableHtml)
    await clickCell(1, 0)
    await openPanel()
    check('单格时合并按钮禁用', await page.locator('.rte-table-panel button', { hasText: '合并单元格' }).isDisabled())
    await applySwatch('浅黄', 'cell')
    await clickCell(1, 0)
    await page.locator('.rte-prosemirror th').first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    const headerBox = await page.locator('.rte-prosemirror th').first().boundingBox()
    if (headerBox) {
      const edgeX = headerBox.x + headerBox.width - 1
      const edgeY = headerBox.y + headerBox.height / 2
      await page.mouse.move(edgeX - 2, edgeY)
      await page.waitForTimeout(150)
      await page.mouse.move(edgeX, edgeY)
      await page.mouse.down()
      await page.mouse.move(edgeX + 90, edgeY, { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(200)
    }
    check('保存前列宽已记录', (await editorHtml()).includes('data-colwidth') || (await editorHtml()).includes('width='), (await editorHtml()).match(/<col[^>]*>/)?.[0] || '')
    await openPanel()
    await page.locator('input[aria-label="行高"]').fill('80')
    await page.locator('.rte-table-panel button', { hasText: '应用行高' }).click()
    await page.locator('.rte-toolbar button[title="HTML 源码"]').click()
    const source = await page.locator('.rte-source textarea').inputValue()
    check('源码往返保留背景与行高', source.includes('background-color') && source.includes('height: 80px'), source.slice(0, 160))
    await page.locator('.rte-source textarea').fill(source.replace('</tbody>', '<tr><td><p>X</p></td><td><p style="background-color: url(javascript:alert(1))">Y</p></td><td><p>Z</p></td></tr></tbody>'))
    await page.locator('.rte-source-actions button', { hasText: '应用源码' }).click()
    await page.waitForTimeout(200)
    await page.locator('.a-sticky-actions button.a-btn-primary').click()
    await page.waitForTimeout(2500)

    const published = { body: ((await api('/products/admin/list')).body || []).find((item) => item.id === productId) }
    const publicHtml = published.body?.contentHtml || ''
    check('存储保留列宽', publicHtml.includes('width=') || publicHtml.includes('data-colwidth'), publicHtml.slice(0, 120))
    check('非法背景样式被剔除（存储层）', !publicHtml.includes('javascript:'), publicHtml.slice(0, 120))

    await page.goto(BASE + '/products/' + mainCategory.slug + '/' + productSlug, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.product-content .yq-prose table', { timeout: 15000 })
    const publicCell = await page.locator('.yq-prose td').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    const publicRowHeight = await page.locator('.yq-prose tr').nth(1).evaluate((el) => el.getAttribute('style') || '')
    check('前台渲染单元格背景', publicCell !== 'rgba(0, 0, 0, 0)', publicCell)
    check('前台渲染行高', /height/.test(publicRowHeight), publicRowHeight)
    const savedCols = await page.locator('.yq-prose tr').nth(1).locator('td').evaluateAll((list) => list.map((el) => Math.round(el.getBoundingClientRect().width)))
    check('前台列宽按保存宽度渲染', savedCols.length === 3 && savedCols[0] - savedCols[1] >= 30, savedCols.join(','))
    check('前台表格字号 16px', (await page.locator('.yq-prose td').first().evaluate((el) => getComputedStyle(el).fontSize)) === '16px')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(BASE + '/products/' + mainCategory.slug + '/' + productSlug, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.product-content .yq-prose table', { timeout: 15000 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    const tableOverflow = await page.locator('.yq-prose table').first().evaluate((el) => getComputedStyle(el).display)
    check('390 页面无横向溢出', overflow <= 1, String(overflow))
    check('390 表格可横向滚动', tableOverflow === 'block', tableOverflow)

    check('无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
  }
} finally {
  await browser.close()
  if (productId) {
    const removed = await api('/products/' + productId, { method: 'DELETE' })
    check('清理表格测试页面', removed.status === 200 || removed.status === 204, String(removed.status))
  }
  console.log(`\n==== 表格汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}











