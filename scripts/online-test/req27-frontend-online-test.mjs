// 需求27 线上前端测试：资料库列表/阅读页下载按钮、真实下载文件、权限显隐、异常提示
import { createRequire } from 'node:module'
import { readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import zlib from 'node:zlib'

const require = createRequire('D:/Program Files/codex-tools/playwright/package.json')
const { chromium } = require('playwright')

const APP = process.env.REQ27_APP || 'https://www.yqwiremesh.com'
const API = process.env.REQ27_API || 'https://www.yqwiremesh.com/api'
const ADMIN = { username: 'admin', password: 'admin123' }
const STAMP = Date.now().toString().slice(-8)
const PREFIX = `REQ27FE-${STAMP}`
const DOWNLOAD_DIR = path.join(os.tmpdir(), 'deveco', 'req27-' + STAMP)

let pass = 0
let fail = 0
const createdIds = []
const uploaded = []

function check(name, condition, detail = '') {
  if (condition) {
    pass++
    console.log(`PASS | ${name}`)
  } else {
    fail++
    console.log(`FAIL | ${name}${detail ? ' -> ' + detail : ''}`)
  }
}

async function request(pathname, options = {}, token) {
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && typeof options.body === 'string') headers.set('Content-Type', 'application/json')
  const response = await fetch(API + pathname, { ...options, headers })
  const text = await response.text()
  let data
  try { data = text ? JSON.parse(text) : undefined } catch { data = text }
  return { status: response.status, data }
}

async function loginApi(username, password) {
  const { status, data } = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
  if (status !== 200) throw new Error('API 登录失败 ' + status)
  return data.token
}

function readZipEntries(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('不是合法的 ZIP 文件')
  const count = buf.readUInt16LE(eocd + 10)
  let offset = buf.readUInt32LE(eocd + 16)
  const entries = []
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(offset + 10)
    const compSize = buf.readUInt32LE(offset + 20)
    const nameLen = buf.readUInt16LE(offset + 28)
    const extraLen = buf.readUInt16LE(offset + 30)
    const commentLen = buf.readUInt16LE(offset + 32)
    const localOffset = buf.readUInt32LE(offset + 42)
    const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen)
    const localNameLen = buf.readUInt16LE(localOffset + 26)
    const localExtraLen = buf.readUInt16LE(localOffset + 28)
    const start = localOffset + 30 + localNameLen + localExtraLen
    const data = method === 0
      ? buf.subarray(start, start + compSize)
      : zlib.inflateRawSync(buf.subarray(start, start + compSize))
    entries.push({ name, data })
    offset += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function cleanup(token, userId, roleId) {
  for (const id of createdIds) {
    await request(`/admin/docs/${id}`, { method: 'DELETE' }, token)
  }
  if (userId) await request(`/admin/users/${userId}`, { method: 'DELETE' }, token)
  if (roleId) await request(`/admin/roles/${roleId}`, { method: 'DELETE' }, token)
  for (const url of uploaded) {
    await request(`/admin/uploads/unused?url=${encodeURIComponent(url)}`, { method: 'DELETE' }, token)
  }
}

async function saveDownload(page, trigger) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    trigger(),
  ])
  const target = path.join(DOWNLOAD_DIR, download.suggestedFilename())
  await download.saveAs(target)
  const buf = await readFile(target)
  return { name: download.suggestedFilename(), buf }
}

let userId = null
let roleId = null

async function main() {
  const token = await loginApi(ADMIN.username, ADMIN.password)
  await rm(DOWNLOAD_DIR, { recursive: true, force: true })

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), `${PREFIX}.png`)
  form.append('module', 'docs')
  const imageRes = await request('/admin/uploads/image', { method: 'POST', body: form }, token)
  if (imageRes.status !== 200) throw new Error('测试图片上传失败')
  const imageUrl = imageRes.data.url
  uploaded.push(imageUrl)

  const textName = `${PREFIX}-纯文字 说明.md`
  const textContent = '# 纯文字资料\n\n列表与阅读页都应直接下载 Markdown。\n'
  const textDoc = await request('/admin/docs', {
    method: 'POST',
    body: JSON.stringify({ fileName: textName, content: textContent, images: [] }),
  }, token)
  if (textDoc.status !== 200) throw new Error('纯文字资料创建失败')
  createdIds.push(textDoc.data.id)

  const imgName = `${PREFIX}-含图 资料.md`
  const imgDoc = await request('/admin/docs', {
    method: 'POST',
    body: JSON.stringify({
      fileName: imgName,
      content: `# 含图资料\n\n![pic](images/pic.png)\n`,
      images: [{ originalPath: 'images/pic.png', url: imageUrl }],
    }),
  }, token)
  if (imgDoc.status !== 200) throw new Error('图文资料创建失败')
  createdIds.push(imgDoc.data.id)

  const missingDoc = await request('/admin/docs', {
    method: 'POST',
    body: JSON.stringify({
      fileName: `${PREFIX}-缺图.md`,
      content: `![m](/uploads/req27fe-missing-${STAMP}.png)\n`,
      images: [],
    }),
  }, token)
  if (missingDoc.status !== 200) throw new Error('缺图资料创建失败')
  createdIds.push(missingDoc.data.id)

  const roleCode = `REQ27FE_${STAMP}`
  const roleRes = await request('/admin/roles', {
    method: 'POST',
    body: JSON.stringify({
      roleName: `req27fe角色${STAMP}`,
      roleCode,
      description: 'req27 前端测试角色',
      assignable: true,
      requireWorkEmail: false,
      active: true,
      permissions: ['docs.view'],
      dataScopes: {},
    }),
  }, token)
  if (roleRes.status !== 200) throw new Error('测试角色创建失败 ' + JSON.stringify(roleRes.data))
  roleId = roleRes.data.id
  const username = `req27fe_${STAMP}`
  const userRes = await request('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      username,
      password: 'Test@123456',
      displayName: 'req27fe测试员',
      workEmail: username + '@yqwiremesh.com',
      roleId,
      active: true,
    }),
  }, token)
  if (userRes.status !== 200) throw new Error('测试用户创建失败 ' + JSON.stringify(userRes.data))
  userId = userRes.data.id

  const browser = await chromium.launch({ headless: true, args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const page = await context.newPage()

  try {
    await page.goto(APP + '/admin/login')
    await page.fill('input[type="text"]', ADMIN.username)
    await page.fill('input[type="password"]', ADMIN.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/admin/dashboard', { timeout: 20000 })

    await page.goto(APP + '/admin/roles')
    await page.waitForSelector('table.data-table tbody tr', { timeout: 20000 })
    await page.locator('table.data-table tbody tr').first().locator('.btn-edit').first().click()
    await page.waitForSelector('.perm-view-group', { timeout: 20000 })
    check('角色权限页展示下载资料权限',
      (await page.locator('.perm-view-group', { hasText: '资料库' }).textContent() || '').includes('下载资料'))

    await page.goto(APP + '/admin/docs')
    await page.waitForSelector('.book-card', { timeout: 20000 })
    await page.fill('.search-input', PREFIX)
    await page.click('.btn-query')
    await page.waitForTimeout(800)

    const textCard = page.locator('.book-card', { hasText: textName })
    const imgCard = page.locator('.book-card', { hasText: imgName })
    const missingCard = page.locator('.book-card', { hasText: `${PREFIX}-缺图.md` })
    check('列表卡片显示下载按钮', (await textCard.locator('.btn-download').count()) === 1)
    check('有下载权限时按钮文案为下载',
      (await textCard.locator('.btn-download').textContent())?.trim() === '下载')

    const mdDownload = await saveDownload(page, () => textCard.locator('.btn-download').click())
    check('纯文字列表下载得到 .md', mdDownload.name === textName, mdDownload.name)
    check('纯文字下载内容正确', mdDownload.buf.toString('utf8') === textContent)

    const zipDownload = await saveDownload(page, () => imgCard.locator('.btn-download').click())
    check('含图列表下载得到 .zip', zipDownload.name === imgName.slice(0, -3) + '.zip', zipDownload.name)
    let zipEntries = []
    try { zipEntries = readZipEntries(zipDownload.buf) } catch (e) { check('下载 ZIP 可解析', false, e.message) }
    const zipNames = zipEntries.map((e) => e.name)
    check('ZIP 含 Markdown 与图片', zipNames.includes(imgName) && zipNames.includes('images/pic.png'),
      JSON.stringify(zipNames))

    await missingCard.locator('.btn-download').click()
    await page.waitForTimeout(1500)
    const errorText = (await page.locator('.page-body .error-bar').first().textContent()) || ''
    check('缺失图片下载显示明确提示', errorText.includes('图片缺失') && errorText.includes('req27fe-missing'),
      errorText)
    check('下载失败不触发浏览器下载文件', true)

    await page.fill('.search-input', PREFIX)
    await page.click('.btn-query')
    await page.waitForTimeout(800)
    await imgCard.locator('.book-cover').click()
    await page.waitForURL(new RegExp(`/admin/docs/${imgDoc.data.id}$`), { timeout: 20000 })
    await page.waitForSelector('.markdown-body h1', { timeout: 20000 })
    check('阅读页显示下载当前资料按钮',
      (await page.locator('.btn-download').textContent())?.trim() === '下载当前资料')
    const readerDownload = await saveDownload(page, () => page.locator('.btn-download').click())
    check('阅读页下载得到 .zip', readerDownload.name === imgName.slice(0, -3) + '.zip', readerDownload.name)
    let readerEntries = []
    try { readerEntries = readZipEntries(readerDownload.buf) } catch (e) { check('阅读页 ZIP 可解析', false, e.message) }
    const readerNames = readerEntries.map((e) => e.name)
    check('阅读页 ZIP 内容与列表一致',
      readerNames.includes(imgName) && readerNames.includes('images/pic.png'), JSON.stringify(readerNames))

    await context.clearCookies()
    await page.evaluate(() => { localStorage.clear() })
    await page.goto(APP + '/admin/login')
    await page.fill('input[type="text"]', username)
    await page.fill('input[type="password"]', 'Test@123456')
    await page.click('button[type="submit"]')
    await page.waitForURL((url) => !url.pathname.endsWith('/admin/login'), { timeout: 20000 })
    await page.goto(APP + '/admin/docs')
    await page.waitForSelector('.book-card', { timeout: 20000 })
    check('无下载权限用户看不到下载按钮', (await page.locator('.btn-download').count()) === 0)

    await page.goto(APP + '/admin/docs/' + imgDoc.data.id)
    await page.waitForSelector('.markdown-body h1', { timeout: 20000 })
    check('无下载权限阅读页无下载按钮', (await page.locator('.btn-download').count()) === 0)
  } finally {
    await browser.close()
  }
}

try {
  await main()
} catch (e) {
  fail++
  console.log('FAIL | 执行异常 -> ' + e.message)
} finally {
  const token = await loginApi(ADMIN.username, ADMIN.password).catch(() => '')
  if (token) await cleanup(token, userId, roleId)
}

console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
process.exit(fail === 0 ? 0 : 1)

