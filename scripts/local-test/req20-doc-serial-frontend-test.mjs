// 需求20 前端：资料库永久编号、删除弹窗带编号且不提示删图片、删除后不重排
import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/package.json')
const { chromium } = require('playwright')

const UI = process.env.REQ20_UI || 'http://localhost:5173'
const API = process.env.REQ20_API || 'http://localhost:8082'
const STAMP = Date.now()

let pass = 0
let fail = 0
const ids = []
let token = ''
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log('PASS', name) }
  else { fail++; console.log('FAIL', name, detail) }
}

async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {}
  if (auth) headers.Authorization = 'Bearer ' + token
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(API + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  try { return { status: res.status, data: text ? JSON.parse(text) : null } } catch { return { status: res.status, data: text } }
}

function pad(n) {
  return String(n).padStart(3, '0')
}

async function main() {
  const admin = await api('/api/auth/login', { method: 'POST', auth: false, body: { username: 'admin', password: 'admin123' } })
  token = admin.data?.token

  const prefix = `req20-f-${STAMP}`
  const seqs = []
  for (const suffix of ['A', 'B', 'C']) {
    const r = await api('/api/admin/docs', {
      method: 'POST',
      body: { fileName: `${prefix}-${suffix}.md`, content: '# ' + suffix },
    })
    if (r.data?.id) ids.push(r.data.id)
    seqs.push(r.data?.seqNo)
  }
  const [seqA, seqB, seqC] = seqs

  const browser = await chromium.launch({
    executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    headless: true,
    args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))

  try {
    await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
    await page.locator('input[type="text"]').fill('admin')
    await page.locator('input[type="password"]').fill('admin123')
    await page.locator('button[type="submit"]').click()
    await page.waitForTimeout(2500)
    await page.goto(UI + '/admin/docs', { waitUntil: 'networkidle' })
    await page.waitForTimeout(3000)

    const cardA = page.locator('.book-card', { hasText: `${prefix}-A.md` }).first()
    const cardB = page.locator('.book-card', { hasText: `${prefix}-B.md` }).first()
    const cardC = page.locator('.book-card', { hasText: `${prefix}-C.md` }).first()
    const noA = (await cardA.locator('.doc-no').innerText()).trim()
    const noB = (await cardB.locator('.doc-no').innerText()).trim()
    const noC = (await cardC.locator('.doc-no').innerText()).trim()
    check('卡片显示持久编号 A', noA === 'No.' + pad(seqA), noA)
    check('卡片显示持久编号 B', noB === 'No.' + pad(seqB), noB)
    check('卡片显示持久编号 C', noC === 'No.' + pad(seqC), noC)
    check('最新上传编号最大且在最前',
      (await page.locator('.book-card .doc-no').first().innerText()).trim() === 'No.' + pad(seqC))

    await cardC.locator('.book-cover').click()
    await page.waitForTimeout(3000)
    const bodyText = await page.locator('body').innerText()
    check('详情页编号与列表一致', bodyText.includes('No.' + pad(seqC)), bodyText.slice(0, 160))
    check('详情页无页面运行时异常', errors.length === 0, errors.join(' || '))
    await page.goBack()
    await page.waitForTimeout(3000)

    await page.locator('.book-card', { hasText: `${prefix}-A.md` }).first().locator('button:has-text("删除")').click()
    const dialogText = (await page.locator('.confirm-message').innerText()).trim()
    check('删除弹窗带永久编号', dialogText.includes('No.' + pad(seqA)), dialogText)
    check('删除弹窗不再提示删图片', !dialogText.includes('一并删除') && !dialogText.includes('图片将'), dialogText)
    await page.locator('.a-modal-overlay .a-btn-danger').click()
    await page.waitForTimeout(2500)

    const afterTexts = await page.locator('.book-card .doc-no').allInnerTexts()
    check('删除后 B 编号不变', afterTexts.map((t) => t.trim()).includes('No.' + pad(seqB)), afterTexts.join('|'))
    check('删除后 C 编号不变', afterTexts.map((t) => t.trim()).includes('No.' + pad(seqC)), afterTexts.join('|'))
    check('删除后 A 卡片消失',
      (await page.locator('.book-card', { hasText: `${prefix}-A.md` }).count()) === 0)
    check('全程无页面运行时异常', errors.length === 0, errors.join(' || '))
  } finally {
    await browser.close()
    for (const id of ids) await api('/api/admin/docs/' + id, { method: 'DELETE' })
  }

  console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  process.exit(fail === 0 ? 0 : 1)
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
