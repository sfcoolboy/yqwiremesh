import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
mkdirSync(OUT, { recursive: true })

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const authHeaders = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const apiGet = async (path) => await (await fetch(API + path, { headers: authHeaders })).json()
const apiPut = async (path, body) => await fetch(API + path, { method: 'PUT', headers: authHeaders, body: JSON.stringify(body) })
const publicSettings = async () => await (await fetch(API + '/api/settings/public')).json()

const before = await apiGet('/api/admin/page-content/contact')
check('API 读取 Contact 配置', before && typeof before === 'object' && 'contact.hero.title' in before)
const fullBefore = await apiGet('/api/admin/settings')

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  const unknownRes = await apiPut('/api/admin/page-content/contact', { 'not.allowed.key': 'x' })
  check('API 拒绝非白名单字段', unknownRes.status === 400, String(unknownRes.status))
  const emptyTitleRes = await apiPut('/api/admin/page-content/contact', {
    'contact.protecting.items': JSON.stringify([{ title: '', desc: 'x' }]),
  })
  check('API 拒绝空保障条目标题', emptyTitleRes.status === 400, String(emptyTitleRes.status))
  const tooMany = Array.from({ length: 9 }, (_, i) => ({ title: 'Item ' + i, desc: '' }))
  const tooManyRes = await apiPut('/api/admin/page-content/contact', {
    'contact.protecting.items': JSON.stringify(tooMany),
  })
  check('API 拒绝超过 8 条保障条目', tooManyRes.status === 400, String(tooManyRes.status))
  const badJsonRes = await apiPut('/api/admin/page-content/contact', { 'contact.protecting.items': '{bad' })
  check('API 拒绝非法 JSON', badJsonRes.status === 400, String(badJsonRes.status))
  const tooManyCountries = await apiPut('/api/admin/page-content/contact', { 'global.inquiry.country.options': Array.from({ length: 201 }, (_, i) => 'Country' + i).join('\n') })
  check('API 拒绝超过 200 项国家/地区', tooManyCountries.status === 400, String(tooManyCountries.status))
  const longCountry = await apiPut('/api/admin/page-content/contact', { 'global.inquiry.country.options': 'x'.repeat(61) })
  check('API 拒绝单项超过 60 字符', longCountry.status === 400, String(longCountry.status))
  const dupCountry = await apiPut('/api/admin/page-content/contact', { 'global.inquiry.country.options': 'China\nchina' })
  check('API 拒绝重复国家/地区', dupCountry.status === 400, String(dupCountry.status))
  const longCountryPh = await apiPut('/api/admin/page-content/contact', { 'global.inquiry.country.ph': 'x'.repeat(101) })
  check('API 拒绝占位提示超过 100 字符', longCountryPh.status === 400, String(longCountryPh.status))

  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const jsErrors = []
  page.on('pageerror', (e) => jsErrors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

  await page.goto(UI + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  await page.goto(UI + '/admin/page-config/contact', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForTimeout(900)

  const navText = await page.locator('body').innerText()
  check('菜单含 Contact页配置', navText.includes('Contact页配置'))
  const h1 = await page.locator('h1').first().innerText()
  check('页面标题 Contact页配置', h1.includes('Contact页配置'), h1)
  check('分组 6 个', (await page.locator('.field-group').count()) === 6, String(await page.locator('.field-group').count()))
  const groupTitles = await page.locator('.field-group h3').allTextContents()
  check('分组顺序正确', JSON.stringify(groupTitles.map((t) => t.trim())) === JSON.stringify(['首屏 Banner', 'Direct Contact 左栏', 'Project Inquiry 右栏', '询单表单：国家/地区', 'Protecting 保障区', 'Contact SEO']), groupTitles.join('|'))
  check('联系方式只读 4 项', (await page.locator('.contact-company-info span').count()) === 5)
  check('保护条目默认 4 条', (await page.locator('.protect-item').count()) === 4, String(await page.locator('.protect-item').count()))
  check('页面无 JS 错误', jsErrors.length === 0, jsErrors.join('|'))

  const directGroup = page.locator('.field-group', { hasText: 'Direct Contact 左栏' }).first()
  const directTitleInput = directGroup.locator('.a-field', { hasText: '主标题' }).locator('input').first()
  const originalDirectTitle = await directTitleInput.inputValue()
  const testTitle = 'Ready To Support ' + String(Date.now()).slice(-5)
  await directTitleInput.fill(testTitle)
  await page.waitForTimeout(300)
  check('编辑后保存按钮启用', await page.locator('.btn-save').isEnabled())

  // ===== REQ-51 国家/地区占位 + 标签式可拖拽选项列表 =====
  const countryGroup = page.locator('.field-group', { hasText: '询单表单：国家/地区' }).first()
  const countryPhInput = countryGroup.locator('.a-field', { hasText: '国家/地区占位提示' }).locator('input').first()
  const countryPhMarker = 'Country / Region ' + String(Date.now()).slice(-4)
  await countryPhInput.fill(countryPhMarker)
  const tagRows = countryGroup.locator('.country-tag')
  const initialCountryCount = await tagRows.count()
  check('国家/地区选项默认 43 项', initialCountryCount === 43, String(initialCountryCount))
  const layoutMetrics = async () => countryGroup.locator('.country-tags').evaluate((box) => {
    const tags = Array.from(box.querySelectorAll('.country-tag'))
    const rects = tags.map((t) => t.getBoundingClientRect())
    const tops = Array.from(new Set(rects.map((r) => Math.round(r.top))))
    const firstTop = Math.min(...tops)
    const firstRowCount = rects.filter((r) => Math.round(r.top) === firstTop).length
    const boxRect = box.getBoundingClientRect()
    const texts = tags.map((t) => {
      const span = t.querySelector('.tag-text')
      return { text: span?.textContent || '', ok: span ? span.scrollWidth <= span.clientWidth + 1 && getComputedStyle(span).whiteSpace === 'nowrap' : false }
    })
    return {
      rows: tops.length,
      firstRowCount,
      height: Math.round(boxRect.height),
      scrollHeight: box.scrollHeight,
      clientHeight: box.clientHeight,
      maxHeight: getComputedStyle(box).maxHeight,
      chipHeights: Array.from(new Set(rects.map((r) => Math.round(r.height)))),
      allInside: rects.every((r) => r.top >= boxRect.top - 1 && r.bottom <= boxRect.bottom + 1 && r.left >= boxRect.left - 1 && r.right <= boxRect.right + 1),
      textsOk: texts.every((t) => t.ok),
      badTexts: texts.filter((t) => !t.ok).slice(0, 3).map((t) => t.text),
      uae: texts.find((t) => t.text === 'United Arab Emirates'),
    }
  })
  const m1440 = await layoutMetrics()
  check('1440 多标签一行多个并自动换行', m1440.rows >= 2 && m1440.rows <= 12 && m1440.firstRowCount >= 3, JSON.stringify({ rows: m1440.rows, firstRowCount: m1440.firstRowCount }))
  check('1440 标签高度保持 30px', JSON.stringify(m1440.chipHeights) === JSON.stringify([30]), JSON.stringify(m1440.chipHeights))
  check('1440 全量展开无内部纵向滚动（不限高）', m1440.maxHeight === 'none' && m1440.scrollHeight <= m1440.clientHeight + 2 && m1440.allInside && m1440.height > 100, JSON.stringify({ h: m1440.height, sh: m1440.scrollHeight, ch: m1440.clientHeight, maxH: m1440.maxHeight, inside: m1440.allInside }))
  check('1440 所有标签文字单行完整显示不截断', m1440.textsOk && Boolean(m1440.uae?.ok), JSON.stringify(m1440.badTexts))
  const removePos = await countryGroup.locator('.country-tag').first().evaluate((chip) => {
    const btn = chip.querySelector('.tag-remove')
    if (!btn) return null
    const c = chip.getBoundingClientRect()
    const b = btn.getBoundingClientRect()
    return { topOut: Math.round(c.top - b.top), rightOut: Math.round(b.right - c.right), w: Math.round(b.width), h: Math.round(b.height) }
  })
  check('× 位于标签外右上角', Boolean(removePos) && removePos.topOut >= 4 && removePos.rightOut >= 4, JSON.stringify(removePos))
  const addInput = countryGroup.locator('.country-add-input')
  await addInput.fill('Testland')
  await countryGroup.locator('.country-add button', { hasText: '添加' }).click()
  check('新增国家/地区标签', (await tagRows.count()) === 44, String(await tagRows.count()))
  await addInput.fill('testland')
  await countryGroup.locator('.country-add button', { hasText: '添加' }).click()
  check('重复国家/地区提示', (await countryGroup.locator('.country-error').innerText()).includes('选项已存在'))
  await addInput.fill('')
  const dispatchDrag = async (fromIdx, toIdx, side) => {
    await page.evaluate(({ fromIdx: fi, toIdx: ti, side: s }) => {
      const tags = Array.from(document.querySelectorAll('.country-tags .country-tag'))
      const from = tags[fi]
      const to = tags[ti]
      const r = to.getBoundingClientRect()
      const clientX = s === 'before' ? r.left + 2 : r.right - 2
      const clientY = r.top + r.height / 2
      const dt = new DataTransfer()
      from.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }))
      to.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX, clientY }))
      to.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX, clientY }))
      from.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }))
    }, { fromIdx, toIdx, side })
    await page.waitForTimeout(250)
  }
  await dispatchDrag(43, 0, 'before')
  check('拖拽跨行：末位到第 1 位', (await tagRows.first().locator('.tag-text').innerText()).trim() === 'Testland', await tagRows.first().locator('.tag-text').innerText())
  await dispatchDrag(0, 43, 'after')
  check('拖拽跨行：第 1 位到末位', (await tagRows.last().locator('.tag-text').innerText()).trim() === 'Testland', await tagRows.last().locator('.tag-text').innerText())
  await dispatchDrag(43, 0, 'before')
  check('拖拽跨行：末位回到第 1 位', (await tagRows.first().locator('.tag-text').innerText()).trim() === 'Testland')
  await tagRows.nth(1).locator('.tag-remove').click()
  check('点 × 移除国家/地区', (await tagRows.count()) === 43 && !(await countryGroup.locator('.tag-text').evaluateAll((els) => els.some((el) => el.textContent.trim() === 'Australia'))), String(await tagRows.count()))
  // 双击重命名：第 2 个 Bangladesh → Bangladesh Updated（点绿色 ✓ 保存）
  await tagRows.nth(1).locator('.tag-text').dblclick()
  await page.waitForSelector('.tag-edit-input', { timeout: 5000 })
  const renameInput = countryGroup.locator('.tag-edit-input')
  await renameInput.fill('Bangladesh Updated')
  await page.waitForTimeout(150)
  const saveBtnStyle = await countryGroup.locator('.tag-save').evaluate((btn) => {
    const cs = getComputedStyle(btn)
    const path = btn.querySelector('svg path')
    return { bg: cs.backgroundColor, radius: cs.borderRadius, stroke: path ? getComputedStyle(path).stroke : '' }
  })
  check('编辑态保存图标为绿色圆 + 白色对勾', saveBtnStyle.bg === 'rgb(34, 197, 94)' && saveBtnStyle.radius === '50%' && saveBtnStyle.stroke === 'rgb(255, 255, 255)', JSON.stringify(saveBtnStyle))
  const editBox = await renameInput.boundingBox()
  check('编辑态输入框随文字自适应且保存可用', Boolean(editBox) && editBox.width >= 110 && await countryGroup.locator('.tag-save').isEnabled(), JSON.stringify({ w: editBox?.width, enabled: await countryGroup.locator('.tag-save').isEnabled() }))
  await countryGroup.locator('.tag-save').click()
  await page.waitForTimeout(250)
  check('双击重命名并点 ✓ 保存成功', (await tagRows.nth(1).locator('.tag-text').innerText()).trim() === 'Bangladesh Updated', await tagRows.nth(1).locator('.tag-text').innerText())
  await tagRows.first().locator('.tag-text').dblclick()
  await countryGroup.locator('.tag-edit-input').fill('Bangladesh Updated')
  await page.waitForTimeout(150)
  check('重命名重复时保存图标禁用并提示', await countryGroup.locator('.tag-save').isDisabled() && (await countryGroup.locator('.country-error').innerText()).includes('选项已存在'))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  check('Esc 取消重命名保持原值', (await tagRows.first().locator('.tag-text').innerText()).trim() === 'Testland' && (await countryGroup.locator('.tag-edit-input').count()) === 0)

  const protectingGroup = page.locator('.field-group', { hasText: 'Protecting 保障区' }).first()
  const addButton = protectingGroup.locator('button', { hasText: '新增条目' }).first()
  await addButton.click()
  await page.waitForTimeout(200)
  check('新增保护条目', (await page.locator('.protect-item').count()) === 5, String(await page.locator('.protect-item').count()))
  const addedItem = page.locator('.protect-item').nth(4)
  await addedItem.locator('.protect-item-fields input').fill('Test Assurance')
  await addedItem.locator('.protect-item-fields textarea').fill('Temporary test item')
  await addedItem.locator('.protect-order button', { hasText: '上移' }).click()
  await page.waitForTimeout(200)
  await page.locator('.btn-save').click()
  await page.waitForSelector('.ok', { timeout: 20000 })

  const savedApi = await apiGet('/api/admin/page-content/contact')
  check('保存后 API 读取主标题', savedApi['contact.direct.title'] === testTitle, String(savedApi['contact.direct.title']))
  const savedItems = JSON.parse(savedApi['contact.protecting.items'] || '[]')
  check('保存后保障条目 5 条', savedItems.length === 5, String(savedItems.length))
  check('新增条目已上移并保存', savedItems[3]?.title === 'Test Assurance', String(savedItems[3]?.title))

  const pub = await publicSettings()
  check('公开接口返回新主标题', pub['contact.direct.title'] === testTitle, String(pub['contact.direct.title']))
  check('公开接口返回保障条目', pub['contact.protecting.items'] === savedApi['contact.protecting.items'])
  const savedCountry = savedApi['global.inquiry.country.options'] || ''
  const savedCountryLines = savedCountry.split('\n').filter(Boolean)
  check('公开接口返回国家/地区占位标记', pub['global.inquiry.country.ph'] === countryPhMarker, String(pub['global.inquiry.country.ph']))
  check('公开接口返回国家列表（43 项、Testland 第 1、移除 Australia、重命名更新）', pub['global.inquiry.country.options'] === savedCountry && savedCountryLines.length === 43 && savedCountryLines[0] === 'Testland' && savedCountryLines[1] === 'Bangladesh Updated' && !savedCountryLines.includes('Australia'), JSON.stringify(savedCountryLines.slice(0, 3)))

  const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await front.goto(UI + '/contact', { waitUntil: 'networkidle', timeout: 60000 })
  await front.waitForTimeout(500)
  const frontTitle = await front.locator('.contact-info .title').innerText()
  check('前台显示保存后的主标题', frontTitle.trim() === testTitle, frontTitle)
  check('前台保障条目 5 条', (await front.locator('.project-item').count()) === 5, String(await front.locator('.project-item').count()))
  const frontCountries = await front.locator('.contact-form select option').allTextContents()
  check('前台 Contact 国家下拉使用配置列表 + 占位', frontCountries.length === 44 && frontCountries[0].trim() === countryPhMarker && frontCountries[1].trim() === 'Testland' && frontCountries[2].trim() === 'Bangladesh Updated', JSON.stringify(frontCountries.slice(0, 4)))
  const floatCountries = await front.locator('.inq-form select option').allTextContents()
  check('悬浮询单国家下拉使用配置列表 + 占位', floatCountries.length === 44 && floatCountries[0].trim() === countryPhMarker && floatCountries[1].trim() === 'Testland', JSON.stringify(floatCountries.slice(0, 3)))
  await front.close()

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/contact-page-config-1440.png` })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  const m390 = await layoutMetrics()
  const pageOverflow390 = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('390 标签多行换行、文字完整单行且页面无横向滚动', m390.rows >= 2 && m390.textsOk && pageOverflow390 <= 1, JSON.stringify({ rows: m390.rows, overflow: pageOverflow390, bad: m390.badTexts }))
  await page.screenshot({ path: `${OUT}/contact-page-config-390.png`, fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })

  await page.evaluate((saved) => {
    const adminUser = JSON.parse(localStorage.getItem('yqmetals_user') || '{}')
    localStorage.setItem('yqmetals_user', JSON.stringify({ ...adminUser, superAdmin: false, permissions: ['settings.view', 'dashboard.view'] }))
    window.__adminUser = saved
  }, JSON.stringify(await page.evaluate(() => JSON.parse(localStorage.getItem('yqmetals_user') || '{}'))))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForTimeout(700)
  const readOnlyText = await page.locator('body').innerText()
  check('只读账号显示无保存权限', readOnlyText.includes('只读账号，无保存权限'))
  check('只读账号保存按钮禁用', !(await page.locator('.btn-save').isEnabled()))
  check('只读账号标签无 × 按钮且不可拖动', (await page.locator('.country-tag .tag-remove').count()) === 0 && await page.locator('.country-tag').first().getAttribute('draggable') === 'false')
  await page.locator('.country-tag .tag-text').first().dblclick()
  await page.waitForTimeout(250)
  check('只读账号双击不可重命名', (await page.locator('.tag-edit-input').count()) === 0)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(UI + '/admin/page-config/contact', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/contact-page-config-390.png`, fullPage: false })
} finally {
  const keys = ['contact.hero.title', 'contact.hero.desc', 'contact.banner.image', 'contact.banner.primaryLabel', 'contact.banner.primaryHref', 'contact.banner.mailLabel', 'contact.direct.subtitle', 'contact.direct.title', 'contact.intro', 'contact.factory.title', 'contact.form.subtitle', 'contact.form.title', 'contact.form.desc', 'contact.protecting.title', 'contact.protecting.items', 'seo.contact.title', 'seo.contact.description', 'global.inquiry.country.ph', 'global.inquiry.country.options']
  const restorePayload = {}
  for (const key of keys) restorePayload[key] = before[key] ?? ''
  await fetch(API + '/api/admin/page-content/contact', {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify(restorePayload),
  })
  await browser.close()
}

console.log(`\n==== Contact 配置汇总: ${pass}/${pass + fail} 通过 ====`)
if (fail) process.exit(1)
