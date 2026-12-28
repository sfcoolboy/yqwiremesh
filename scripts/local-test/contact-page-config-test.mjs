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
  check('分组 5 个', (await page.locator('.field-group').count()) === 5, String(await page.locator('.field-group').count()))
  const groupTitles = await page.locator('.field-group h3').allTextContents()
  check('分组顺序正确', JSON.stringify(groupTitles.map((t) => t.trim())) === JSON.stringify(['首屏 Banner', 'Direct Contact 左栏', 'Project Inquiry 右栏', 'Protecting 保障区', 'Contact SEO']), groupTitles.join('|'))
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

  const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await front.goto(UI + '/contact', { waitUntil: 'networkidle', timeout: 60000 })
  await front.waitForTimeout(500)
  const frontTitle = await front.locator('.contact-info .title').innerText()
  check('前台显示保存后的主标题', frontTitle.trim() === testTitle, frontTitle)
  check('前台保障条目 5 条', (await front.locator('.project-item').count()) === 5, String(await front.locator('.project-item').count()))
  await front.close()

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/contact-page-config-1440.png` })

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

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(UI + '/admin/page-config/contact', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.field-group', { timeout: 30000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${OUT}/contact-page-config-390.png`, fullPage: false })
} finally {
  const keys = ['contact.hero.title', 'contact.hero.desc', 'contact.banner.image', 'contact.banner.primaryLabel', 'contact.banner.primaryHref', 'contact.banner.mailLabel', 'contact.direct.subtitle', 'contact.direct.title', 'contact.intro', 'contact.factory.title', 'contact.form.subtitle', 'contact.form.title', 'contact.form.desc', 'contact.protecting.title', 'contact.protecting.items', 'seo.contact.title', 'seo.contact.description']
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
