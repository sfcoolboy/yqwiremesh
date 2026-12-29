import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.UI_BASE || 'http://localhost:5173'
const API = process.env.API_BASE || 'http://localhost:8082'
const MYSQL_BIN = 'D:/Program Files/MySQL/MySQL Server 8.0/bin'
const STAMP = Date.now().toString().slice(-6)
const MARK = `REQ41测试-${STAMP}`
const OUT_DIR = path.join(os.tmpdir(), 'req41-images')
const BACKUP = path.join(os.tmpdir(), `req41-factory-image-${STAMP}.sql`)
const TEST_TYPES = ['home-slide', 'home-featured', 'home-application', 'home-partner', 'home-img', 'factory']

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name} ${extra}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name} ${extra}`) }
}

async function api(pathname, options = {}, token) {
  const headers = { ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const res = await fetch(API + pathname, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}

async function login(username = 'admin', password = 'admin123') {
  const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
  return res.data?.token || ''
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function waitFor(fn, timeout = 20000, interval = 300) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await fn()) return true
    await sleep(interval)
  }
  return false
}

async function makeImages(browser, count) {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b']
  const page = await browser.newPage({ viewport: { width: 900, height: 675 } })
  const files = []
  for (let i = 0; i < count; i++) {
    await page.setContent(`<body style="margin:0"><div style="width:900px;height:675px;background:${colors[i % colors.length]};display:flex;align-items:center;justify-content:center;color:#fff;font-size:64px;font-family:sans-serif">REQ41 ${i + 1}</div></body>`)
    const file = path.join(OUT_DIR, `req41-${STAMP}-${i + 1}.png`)
    await page.screenshot({ path: file })
    files.push(file)
  }
  await page.close()
  return files
}

const mysql = (sql) => execFileSync(path.join(MYSQL_BIN, 'mysql.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals', '-N', '-B', '-e', sql],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, encoding: 'utf8' })

const typeList = TEST_TYPES.map((t) => `'${t}'`).join(',')
execFileSync(path.join(MYSQL_BIN, 'mysqldump.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', '--no-create-info', '--complete-insert', '--skip-extended-insert',
    `--where=type in (${typeList})`, 'yqmetals', 'factory_image'],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, stdio: ['ignore', fs.openSync(BACKUP, 'w'), 'inherit'] })
const baselineCounts = {}
for (const row of mysql(`SELECT type, COUNT(*) FROM factory_image WHERE type IN (${typeList}) GROUP BY type`).trim().split('\n')) {
  if (!row) continue
  const [type, count] = row.split('\t')
  baselineCounts[type] = Number(count)
}
mysql(`DELETE FROM factory_image WHERE type IN (${typeList})`)

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
})
const consoleErrors = []
const notFound = []
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
page.on('response', (res) => { if (res.status() === 404) notFound.push(res.url()) })

const token = await login()
const originalSettings = (await api('/api/admin/settings', {}, token)).data || {}
const usedSettingKeys = {}
let roRoleId = null
let roUserId = null

try {
  const images = await makeImages(browser, 6)

  // A1 menu + entry
  await page.goto(UI + '/admin/login', { waitUntil: 'load' })
  await page.fill('input[type=text]', 'admin')
  await page.fill('input[type=password]', 'admin123')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2500)
  check('A1.1 页面组含首页配置（无页面内容管理父级）', (await page.getByRole('link', { name: '首页配置', exact: true }).count()) === 1 && (await page.getByRole('button', { name: '页面内容管理' }).count()) === 0)
  const homeLink = page.getByRole('link', { name: '首页配置', exact: true })
  const otherLink = page.getByRole('link', { name: '其他页面文案', exact: true })
  check('A1.2 两个子菜单存在', (await homeLink.count()) === 1 && (await otherLink.count()) === 1)
  await homeLink.click()
  await page.waitForTimeout(1500)
  check('A1.3 进入首页内容', page.url().endsWith('/admin/content/home'), page.url())

  // A2 tabs
  const expectedTabs = ['首屏', '数据统计', '产品推荐', '行业应用', 'About 区', '新闻与展会', '工厂展示', '合作伙伴', '订阅与社交']
  const tabs = await page.locator('.block-tab').allTextContents()
  check('A2.1 页签 9 个且顺序正确', JSON.stringify(tabs.map((t) => t.replace('•', '').trim())) === JSON.stringify(expectedTabs), tabs.join('|'))

  // A3 all blocks save + reload
  const blockFields = [
    ['首屏', '主标题', 'hero.title'],
    ['数据统计', '第 1 项数值', 'home.stats.years'],
    ['产品推荐', '区块标题', 'home.featured.title'],
    ['行业应用', '区块标题', 'home.applications.title'],
    ['About 区', '主标题', 'home.about.title'],
    ['新闻与展会', '新闻区标题', 'home.news.title'],
    ['工厂展示', '区块标题', 'home.factory.title'],
    ['合作伙伴', '区块标题', 'home.partners.title'],
    ['订阅与社交', '订阅标题', 'home.subscribe.title'],
  ]
  let a3 = 0
  for (const [tabName, label, key] of blockFields) {
    await page.locator('.block-tab', { hasText: tabName }).first().click()
    await page.waitForTimeout(400)
    const value = `${MARK}-${key}`
    await page.locator('.fields .field', { hasText: label }).first().locator('input, textarea').first().fill(value)
    usedSettingKeys[key] = value
    await page.locator('.a-sticky-actions .btn-save').click()
    const ok = await waitFor(async () => (await page.locator('.a-stack .ok').count()) > 0)
    if (ok) a3++
    await page.reload({ waitUntil: 'load' })
    await page.waitForTimeout(1200)
    await page.locator('.block-tab', { hasText: tabName }).first().click()
    await page.waitForTimeout(400)
    const persisted = await page.locator('.fields .field', { hasText: label }).first().locator('input, textarea').first().inputValue()
    check(`A3 回读 ${tabName}`, persisted === value, persisted)
  }
  check('A3 9 个区块保存成功', a3 === 9, String(a3))

  // A3.b 展会区字段同样生效
  await page.locator('.block-tab', { hasText: '新闻与展会' }).first().click()
  await page.waitForTimeout(400)
  const exValue = `${MARK}-home.exhibitions.title`
  await page.locator('.fields .field', { hasText: '展会区标题' }).first().locator('input, textarea').first().fill(exValue)
  usedSettingKeys['home.exhibitions.title'] = exValue
  await page.locator('.a-sticky-actions .btn-save').click()
  await waitFor(async () => (await page.locator('.a-stack .ok').count()) > 0)
  const exSaved = (await api('/api/admin/page-content/home/news', {}, token)).data?.['home.exhibitions.title']
  check('A3.b 展会区标题保存生效', exSaved === exValue, String(exSaved || ''))

  // A4 slides 3
  await page.locator('.block-tab', { hasText: '首屏' }).first().click()
  await page.waitForTimeout(400)
  const slideInput = page.locator('.block-images input[type=file]').first()
  for (let i = 0; i < 3; i++) {
    await slideInput.setInputFiles(images[i])
    await waitFor(async () => (await page.locator('.block-images .image-row').count()) === i + 1)
  }
  check('A4.1 首屏上传 3 张 → 3 条', (await page.locator('.block-images .image-row').count()) === 3)
  for (let i = 0; i < 3; i++) {
    await page.locator('.block-images .image-row').nth(i).getByRole('button', { name: '编辑' }).click()
    await page.waitForTimeout(300)
    await page.locator('.block-images .modal input[type=text]').nth(0).fill(`${MARK}-slide-${i + 1}`)
    await page.locator('.block-images .modal input[type=text]').nth(2).fill('/products')
    await page.locator('.block-images .modal .btn-save').click()
    await waitFor(async () => (await page.locator('.block-images .modal').count()) === 0)
  }
  const slidesPublic = await api('/api/factory-images?type=home-slide')
  check('A4.2 公开接口 3 张首屏图', slidesPublic.data?.length === 3, String(slidesPublic.data?.length))
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  check('A4.3 前台轮播 3 个圆点', (await page.locator('.hero-dots button').count()) === 3, String(await page.locator('.hero-dots button').count()))
  const slideUrls = (slidesPublic.data || []).map((i) => i.imageUrl)

  // A5 delete middle slide
  await page.goto(UI + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  await page.locator('.block-tab', { hasText: '首屏' }).first().click()
  await page.waitForTimeout(400)
  await page.locator('.block-images .image-row').nth(1).getByRole('button', { name: '删除' }).click()
  await page.waitForTimeout(300)
  await page.locator('.confirm-footer button', { hasText: '确认删除' }).click()
  await waitFor(async () => (await page.locator('.block-images .image-row').count()) === 2)
  const remaining = await page.locator('.block-images .image-row .meta-title').allTextContents()
  check('A5 删除第 2 张 → 2 条且顺序正确', remaining.length === 2 && remaining[0] === `${MARK}-slide-1` && remaining[1] === `${MARK}-slide-3`, remaining.join('|'))

  // A6 featured 3 + limit
  await page.locator('.block-tab', { hasText: '产品推荐' }).first().click()
  await page.waitForTimeout(400)
  const featuredInput = page.locator('.block-images input[type=file]').first()
  for (let i = 0; i < 3; i++) {
    await featuredInput.setInputFiles(images[i + 3])
    await waitFor(async () => (await page.locator('.block-images .image-row').count()) === i + 1)
  }
  check('A6.1 产品推荐 3 张', (await page.locator('.block-images .image-row').count()) === 3)
  check('A6.2 上限提示与上传禁用', (await featuredInput.isDisabled()) && (await page.locator('.limit-tip').count()) === 1)

  // A7 applications 5
  await page.locator('.block-tab', { hasText: '行业应用' }).first().click()
  await page.waitForTimeout(400)
  const appInput = page.locator('.block-images input[type=file]').first()
  for (let i = 0; i < 5; i++) {
    await appInput.setInputFiles(images[i % images.length])
    await waitFor(async () => (await page.locator('.block-images .image-row').count()) === i + 1)
  }
  check('A7 行业应用 5 张', (await page.locator('.block-images .image-row').count()) === 5)

  // A8 about 1
  await page.locator('.block-tab', { hasText: 'About 区' }).first().click()
  await page.waitForTimeout(400)
  await page.locator('.block-images input[type=file]').first().setInputFiles(images[0])
  await waitFor(async () => (await page.locator('.block-images .image-row').count()) === 1)
  check('A8 About 区 1 张', (await page.locator('.block-images .image-row').count()) === 1)
  await page.locator('.block-images .image-row').first().getByRole('button', { name: '编辑' }).click()
  await page.waitForTimeout(300)
  await page.locator('.block-images .modal input[type=text]').nth(0).fill(`${MARK}-about`)
  await page.locator('.block-images .modal .btn-save').click()
  await waitFor(async () => (await page.locator('.block-images .modal').count()) === 0)
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  check('A8.2 前台 About 背景已应用', await page.locator('.about-inner').evaluate((el) => Boolean(el.style.backgroundImage)))

  // A9 partners 5 → disable 1
  await page.goto(UI + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  await page.locator('.block-tab', { hasText: '合作伙伴' }).first().click()
  await page.waitForTimeout(400)
  const partnerInput = page.locator('.block-images input[type=file]').first()
  for (let i = 0; i < 5; i++) {
    await partnerInput.setInputFiles(images[i % images.length])
    await waitFor(async () => (await page.locator('.block-images .image-row').count()) === i + 1)
  }
  check('A9.1 合作伙伴 5 个', (await page.locator('.block-images .image-row').count()) === 5)
  await page.locator('.block-images .image-row').nth(0).getByRole('button', { name: '编辑' }).click()
  await page.waitForTimeout(300)
  await page.locator('.block-images .modal .checkbox-row input').uncheck()
  await page.locator('.block-images .modal .btn-save').click()
  await waitFor(async () => (await page.locator('.block-images .modal').count()) === 0)
  const partnersPublic = await api('/api/factory-images?type=home-partner')
  check('A9.2 停用 1 个 → 4 个', partnersPublic.data?.length === 4, String(partnersPublic.data?.length))

  // A10 factory 5 create, 4 selected
  for (let i = 0; i < 5; i++) {
    await api('/api/admin/factory-images', {
      method: 'POST',
      body: JSON.stringify({
        imageUrl: slideUrls[i % slideUrls.length],
        caption: `${MARK}-factory-${i + 1}`,
        title: '', subtitle: '', linkUrl: '', enabled: true,
        sort: i + 1, page: 'home', type: 'factory',
        showOnFactory: true, showOnHome: i < 4,
      }),
    }, token)
  }
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(1200)
  await page.locator('.block-tab', { hasText: '工厂展示' }).first().click()
  await page.waitForTimeout(500)
  check('A10.1 已选 4 张', ((await page.locator('.factory-count').textContent()) || '').includes('4'))
  const boxes = page.locator('.factory-item input[type=checkbox]')
  let firstChecked = -1
  for (let i = 0; i < (await boxes.count()); i++) {
    if (await boxes.nth(i).isChecked()) { firstChecked = i; break }
  }
  await boxes.nth(firstChecked).uncheck()
  await page.waitForTimeout(400)
  check('A10.2 取消 1 张 → 3 张且保存可用', ((await page.locator('.factory-count').textContent()) || '').includes('3') && !(await page.locator('.a-sticky-actions .btn-save').isDisabled()))
  await page.locator('.a-sticky-actions .btn-save').click()
  await waitFor(async () => (await page.locator('.a-stack .ok').count()) > 0)
  const forHome = await api('/api/factory-images/for-home')
  check('A10.3 保存后首页接口 3 张', forHome.data?.length === 3, String(forHome.data?.length))

  // A11 invalid block/key
  check('A11.1 非法区块 400', (await api('/api/admin/page-content/home/nope', {}, token)).status === 400)
  check('A11.2 非法键 400', (await api('/api/admin/page-content/home/hero', { method: 'PUT', body: JSON.stringify({ 'foo.bar': 'x' }) }, token)).status === 400)

  // A12 readonly role/user
  mysql(`INSERT INTO sys_role (role_code, role_name, description, system_role, assignable, require_work_email, active, sort) VALUES ('REQ41_RO_${STAMP}', 'REQ41只读', 'test', 0, 1, 0, 1, 99)`)
  roRoleId = Number(mysql(`SELECT id FROM sys_role WHERE role_code='REQ41_RO_${STAMP}'`).trim())
  mysql(`INSERT INTO sys_role_permission (role_id, permission_id) VALUES (${roRoleId}, 10)`)
  mysql(`INSERT INTO sys_user (username, password, display_name, role, active, deleted, role_id, token_version) SELECT 'req41ro_${STAMP}', password, 'REQ41只读', 'ADMIN', 1, 0, ${roRoleId}, 0 FROM sys_user WHERE username='admin'`)
  roUserId = Number(mysql(`SELECT id FROM sys_user WHERE username='req41ro_${STAMP}'`).trim())
  const roToken = await login(`req41ro_${STAMP}`, 'admin123')
  check('A12.1 只读账号可登录', Boolean(roToken))
  check('A12.2 只读账号可查看区块', (await api('/api/admin/page-content/home/hero', {}, roToken)).status === 200)
  check('A12.3 只读账号保存 403', (await api('/api/admin/page-content/home/hero', { method: 'PUT', body: JSON.stringify({ 'hero.title': 'x' }) }, roToken)).status === 403)
  const roPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await roPage.goto(UI + '/admin/login', { waitUntil: 'load' })
  await roPage.fill('input[type=text]', `req41ro_${STAMP}`)
  await roPage.fill('input[type=password]', 'admin123')
  await roPage.keyboard.press('Enter')
  await roPage.waitForTimeout(2500)
  await roPage.goto(UI + '/admin/content/home', { waitUntil: 'load' })
  await roPage.waitForTimeout(1200)
  check('A12.4 只读提示可见', (await roPage.locator('.readonly').count()) === 1)
  check('A12.5 保存按钮禁用', await roPage.locator('.a-sticky-actions .btn-save').first().isDisabled())
  check('A13 无 image.create 时无上传按钮', (await roPage.locator('.block-images .btn-add').count()) === 0)
  await roPage.close()

  // A14 old entries removed
  await page.goto(UI + '/admin/image-manager', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  const imgTabs = await page.locator('.tabs button').allTextContents()
  check('A14.1 图片管理 4 页签且无首页图片', imgTabs.length === 4 && !imgTabs.some((t) => t.includes('首页图片')), imgTabs.join('|'))
  await page.goto(UI + '/admin/settings', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  check('A14.2 无首页文案页签', (await page.locator('.tab', { hasText: '首页文案' }).count()) === 0)
  check('A14.3 无首页分组卡片', (await page.locator('.card-title', { hasText: '首页' }).count()) === 0)
  check('A14.4 旧页面标题为其他页面文案', (await page.locator('.page-header h1').textContent()) === '其他页面文案', await page.locator('.page-header h1').textContent())

  const jsErrors = consoleErrors.filter((t) => !t.includes('Failed to load resource'))
  const own404 = notFound.filter((u) => !u.includes('/uploads/'))
  check('A15.0 无 JS 错误与异常 404', jsErrors.length === 0 && own404.length === 0, jsErrors.concat(own404).slice(0, 5).join(' | '))
} finally {
  // restore text settings
  const restore = {}
  for (const key of Object.keys(usedSettingKeys)) restore[key] = originalSettings[key] ?? ''
  if (Object.keys(restore).length) await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(restore) }, token)

  // restore image table from backup
  mysql(`DELETE FROM factory_image WHERE type IN (${typeList})`)
  execFileSync(path.join(MYSQL_BIN, 'mysql.exe'), ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals'],
    { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, input: fs.readFileSync(BACKUP), stdio: ['pipe', 'inherit', 'inherit'] })
  const afterCounts = {}
  for (const row of mysql(`SELECT type, COUNT(*) FROM factory_image WHERE type IN (${typeList}) GROUP BY type`).trim().split('\n')) {
    if (!row) continue
    const [type, count] = row.split('\t')
    afterCounts[type] = Number(count)
  }
  check('A15.1 图片数据恢复到测试前', JSON.stringify(afterCounts) === JSON.stringify(baselineCounts), JSON.stringify(afterCounts))

  const settingsAfter = (await api('/api/admin/settings', {}, token)).data || {}
  const residue = Object.keys(usedSettingKeys).filter((k) => (settingsAfter[k] || '') !== (originalSettings[k] || ''))
  check('A15.2 文案恢复到测试前', residue.length === 0, residue.join(','))

  if (roUserId) mysql(`DELETE FROM sys_user WHERE id=${roUserId}`)
  if (roRoleId) {
    mysql(`DELETE FROM sys_role_permission WHERE role_id=${roRoleId}`)
    mysql(`DELETE FROM sys_role WHERE id=${roRoleId}`)
  }
  check('A15.3 只读测试账号已清理', mysql(`SELECT COUNT(*) FROM sys_user WHERE username='req41ro_${STAMP}'`).trim() === '0')

  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}

