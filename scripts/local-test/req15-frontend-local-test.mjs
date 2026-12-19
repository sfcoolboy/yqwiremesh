import { createRequire } from 'node:module'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

const require = createRequire('D:/Program Files/codex-tools/playwright/package.json')
const { chromium } = require('playwright')

const APP = 'http://localhost:5173'
const API = 'http://localhost:8082/api'
const ADMIN = { username: 'admin', password: 'admin123' }
const STAMP = Date.now().toString().slice(-8)
const PREFIX = `REQ15FE-${STAMP}`

let pass = 0
let fail = 0
const failures = []
const createdIds = []

function check(name, condition, detail = '') {
  if (condition) {
    pass++
    console.log(`PASS | ${name}`)
  } else {
    fail++
    failures.push(name + (detail ? ` -> ${detail}` : ''))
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

async function loginApi() {
  const { status, data } = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(ADMIN),
  })
  if (status !== 200) throw new Error('API 登录失败 ' + status)
  return data.token
}

async function cleanup(token) {
  const list = await request(`/admin/docs?page=1&size=100&keyword=${encodeURIComponent(PREFIX)}`, {}, token)
  for (const doc of list.data?.records || []) {
    await request(`/admin/docs/${doc.id}`, { method: 'DELETE' }, token)
  }
}

async function main() {
  const token = await loginApi()
  await cleanup(token)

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

  for (let i = 1; i <= 20; i++) {
    const res = await request(
      '/admin/docs',
      {
        method: 'POST',
        body: JSON.stringify({
          fileName: `${PREFIX}-${i}.md`,
          content: `# 资料 ${i}\n\n## 章节 A\n\n内容 ${i}\n\n## 章节 B\n\n更多内容 ${i}\n`,
          images: [],
        }),
      },
      token,
    )
    if (res.status === 200) createdIds.push(res.data.id)
  }
  const latest = await request(
    '/admin/docs',
    {
      method: 'POST',
      body: JSON.stringify({
        fileName: `${PREFIX}-图书-with-image.md`,
        content: `# 图文资料\n\n## 第一部分\n\n正文\n\n![测试图](images/pic.png)\n\n## 第二部分\n\n结尾\n`,
        images: [{ originalPath: 'images/pic.png', url: imageUrl }],
      }),
    },
    token,
  )
  if (latest.status !== 200) throw new Error('图文资料创建失败')
  const latestDoc = latest.data

  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

  try {
    await page.goto(APP + '/admin/login')
    await page.fill('input[type="text"]', ADMIN.username)
    await page.fill('input[type="password"]', ADMIN.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/admin/dashboard', { timeout: 15000 })

    await page.goto(APP + '/admin/docs')
    await page.waitForSelector('.book-card', { timeout: 15000 })

    check('菜单存在资料库入口', (await page.locator('.nav-item', { hasText: '资料库' }).count()) === 1)
    check('页面标题为资料库', (await page.locator('.page-header h1').textContent())?.trim() === '资料库')
    check('上传按钮存在', (await page.locator('.btn-add').textContent())?.includes('上传文件夹'))

    const cards = page.locator('.book-card')
    check('首屏每页20条', (await cards.count()) === 20, String(await cards.count()))
    check('最新上传排在第一', (await cards.first().locator('.book-title').textContent())?.trim() === latestDoc.fileName)
    const badge = (await cards.first().locator('.doc-no').textContent())?.trim()
    check('卡片显示固定资料编号', badge === 'No.' + String(latestDoc.seqNo ?? latestDoc.id).padStart(3, '0'), String(badge))

    await page.waitForTimeout(300)
    await cards.first().locator('.book-cover').click()
    await page.waitForURL(new RegExp(`/admin/docs/${latestDoc.id}$`), { timeout: 15000 })
    await page.waitForSelector('.markdown-body h1', { timeout: 15000 })
    check('阅读页标题正确', (await page.locator('.page-header h1').textContent())?.trim() === latestDoc.fileName)
    check('生成目录项', (await page.locator('.toc-item').count()) === 3, String(await page.locator('.toc-item').count()))
    check('Markdown 正文渲染', (await page.locator('.markdown-body h1').textContent())?.includes('图文资料'))
    check('Markdown 图片渲染', (await page.locator('.markdown-body img').count()) === 1)

    await page.locator('.markdown-body img').first().click()
    check('图片点击放大', await page.locator('.preview-overlay').isVisible())
    await page.locator('.preview-overlay').click()

    await page.locator('.btn-back').click()
    await page.waitForURL('**/admin/docs', { timeout: 15000 })
    await page.waitForSelector('.book-card', { timeout: 15000 })

    const keyword = `${PREFIX}-1`
    await page.fill('.search-input', keyword)
    await page.click('.btn-query')
    await page.waitForTimeout(800)
    const titles = await page.locator('.book-card .book-title').allTextContents()
    check('文件名关键字搜索命中', titles.length > 0 && titles.every((t) => t.includes(keyword)), JSON.stringify(titles))

    await page.click('.btn-reset')
    await page.waitForTimeout(800)
    check('重置后恢复全量分页', (await page.locator('.book-card').count()) === 20, String(await page.locator('.book-card').count()))

    const folder = path.join(os.tmpdir(), 'deveco', 'req15-' + STAMP)
    const folderDocName = `${PREFIX}-folder-upload.md`
    await mkdir(path.join(folder, 'images'), { recursive: true })
    await writeFile(
      path.join(folder, folderDocName),
      `# 文件夹上传资料\n\n## 图片章节\n\n![图片](images/pic.png)\n`,
    )
    await writeFile(path.join(folder, 'images', 'pic.png'), png)
    await page.setInputFiles('input[webkitdirectory]', folder)
    await page.waitForSelector('.success-bar', { timeout: 120000 })
    check('选择文件夹上传成功', (await page.locator('.success-bar').textContent())?.includes(folderDocName))
    await rm(folder, { recursive: true, force: true })

    await page.fill('.search-input', folderDocName.replace('.md', ''))
    await page.click('.btn-query')
    await page.waitForTimeout(800)
    check('文件夹上传资料可搜索', (await page.locator('.book-card').count()) === 1)
    await page.locator('.book-cover').first().click()
    await page.waitForURL(/\/admin\/docs\/\d+$/, { timeout: 15000 })
    await page.waitForSelector('.markdown-body img', { timeout: 15000 })
    check('文件夹上传图片已在正文显示', (await page.locator('.markdown-body img').count()) === 1)
    await page.locator('.btn-back').click()
    await page.waitForURL('**/admin/docs', { timeout: 15000 })

    await page.goto(APP + '/admin/image-manager')
    await page.waitForSelector('.tabs button', { timeout: 15000 })
    await page.locator('.tabs button', { hasText: '所有图片' }).click()
    await page.waitForSelector('.filter-bar button', { timeout: 15000 })
    const docChip = page.locator('.filter-bar button', { hasText: '资料库' })
    check('所有图片存在资料库页签', (await docChip.count()) === 1)
    await docChip.click()
    await page.waitForTimeout(800)
    const docImageCards = page.locator('.grid .card')
    const sources = await docImageCards.locator('img').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('src')))
    check('资料库页签展示文档图片', sources.some((src) => src === imageUrl), JSON.stringify(sources))
  } finally {
    await browser.close()
    await cleanup(token)
    const remaining = await request(`/admin/docs?page=1&size=100&keyword=${encodeURIComponent(PREFIX)}`, {}, token)
    check('测试数据已清理', (remaining.data?.records || []).length === 0)
  }

  console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) {
    console.log('失败项：')
    for (const item of failures) console.log(' - ' + item)
  }
  process.exitCode = fail ? 1 : 0
}

main().catch((error) => {
  console.error('测试异常：', error)
  process.exitCode = 1
})
