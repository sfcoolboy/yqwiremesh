import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'
mkdirSync(OUT, { recursive: true })
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const PASS_FILE = 'C:/Users/Administrator/AppData/Local/Temp/deveco/online_admin_pass.txt'
function resolveCreds() {
  if (process.env.ADMIN_PASSWORD) return { username: process.env.ADMIN_USERNAME || 'admin', password: process.env.ADMIN_PASSWORD }
  if (existsSync(PASS_FILE)) {
    const lines = readFileSync(PASS_FILE, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    if (lines.length > 1) return { username: lines[0], password: lines[1] }
    if (lines.length === 1) return { username: 'admin', password: lines[0] }
  }
  return { username: 'admin', password: 'admin123' }
}
const creds = resolveCreds()
const loginRes = await fetch(BASE + '/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(creds),
})
const login = await loginRes.json().catch(() => ({}))
const hasAdmin = loginRes.ok && typeof login.token === 'string' && login.token.length > 0
if (!hasAdmin) console.log('SKIP 线上管理员登录（凭据不可用，跳过后台写入与恢复）')
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const getContact = async () => await (await fetch(BASE + '/api/admin/page-content/contact', { headers })).json()
const putContact = async (body) => await fetch(BASE + '/api/admin/page-content/contact', { method: 'PUT', headers, body: JSON.stringify(body) })
const before = hasAdmin ? await getContact() : {}
const editKeys = ['contact.hero.title', 'contact.hero.desc', 'contact.banner.image', 'contact.banner.primaryLabel', 'contact.banner.primaryHref', 'contact.banner.mailLabel', 'contact.direct.subtitle', 'contact.direct.title', 'contact.intro', 'contact.factory.title', 'contact.form.subtitle', 'contact.form.title', 'contact.form.desc', 'contact.protecting.title', 'contact.protecting.items', 'seo.contact.title', 'seo.contact.description']

const onlinePublic = await (await fetch(BASE + '/api/settings/public')).json()
const expectedPhone = onlinePublic['company.phone'] || onlinePublic['contact.phone'] || ''
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
try {
  for (const [w, h] of [[1920, 1080], [1440, 1000], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(BASE + '/contact', { waitUntil: 'networkidle', timeout: 60000 })
    await page.waitForTimeout(700)
    const info = await page.evaluate(() => {
      const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +(r.y + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } }
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        h1: document.querySelectorAll('h1').length,
        banner: q('.contact-banner'),
        title: q('.contact-title'),
        wrap: q('.contact-wrap'),
        info: q('.contact-info'),
        right: q('.contact-right'),
        projectItems: document.querySelectorAll('.project-item').length,
        imgLoaded: Array.from(document.querySelectorAll('.contact-banner img, .project-item .item-icon img')).every((img) => img.complete && img.naturalWidth > 0),
        fields: document.querySelectorAll('.contact-form .field').length,
        inputs: document.querySelectorAll('.contact-form input').length,
        selects: document.querySelectorAll('.contact-form select').length,
        options: document.querySelectorAll('.contact-form select option').length,
        labels: Array.from(document.querySelectorAll('.contact-form label')).map((node) => node.textContent.trim()).join('|'),
        contactListText: document.querySelector('.contact-lists')?.textContent || '',
        statBorders: Array.from(document.querySelectorAll('.contact-banner .number-item')).map((node) => {
          const style = getComputedStyle(node)
          return { width: style.borderRightWidth, style: style.borderRightStyle, color: style.borderRightColor, justify: style.justifyContent }
        }),
      }
    })
    check(`${w} 无横向溢出`, info.overflow <= 1, String(info.overflow))
    check(`${w} 单 H1`, info.h1 === 1, String(info.h1))
    check(`${w} Banner 540`, Math.abs(info.banner.h - 540) <= 1, String(info.banner.h))
    check(`${w} 页面标题存在`, !!info.title && info.title.h > 0)
    check(`${w} 4 条保障条目`, info.projectItems === 4, String(info.projectItems))
    check(`${w} 图片加载完成`, info.imgLoaded)
    check(`${w} 表单 6 字段`, info.fields === 6, String(info.fields))
    check(`${w} 4 输入框 1 下拉 44 选项`, info.inputs === 4 && info.selects === 1 && info.options === 44, `${info.inputs}/${info.selects}/${info.options}`)
    check(`${w} 单联系字段标签`, info.labels.includes('Phone / WhatsApp / WeChat'), info.labels)
    if (expectedPhone) check(`${w} 左侧显示公司电话`, info.contactListText.includes(expectedPhone), info.contactListText.replace(/\s+/g, ' ').slice(0, 120))
    if (w === 390) {
      check('390 统计无竖线', info.statBorders.every((item) => item.width === '0px'), JSON.stringify(info.statBorders))
    } else {
      check(`${w} 统计前 3 项有竖线`, info.statBorders.slice(0, 3).every((item) => item.width === '1px' && item.style === 'solid' && item.color === 'rgba(255, 255, 255, 0.29)'), JSON.stringify(info.statBorders))
      check(`${w} 统计末项无竖线`, info.statBorders[3]?.width === '0px', JSON.stringify(info.statBorders[3]))
      check(`${w} 统计非首项居中`, info.statBorders.slice(1).every((item) => item.justify === 'center'), JSON.stringify(info.statBorders))
    }
    check(`${w} 无 JS 错误`, errors.length === 0, errors.join('|'))
    if (w === 1440) {
      check('1440 卡片宽 1200', Math.abs(info.wrap.w - 1200) <= 1, String(info.wrap.w))
      check('1440 左卡 436.2', Math.abs(info.info.w - 436.2) <= 1, String(info.info.w))
      check('1440 wrap y≈904', Math.abs(info.wrap.y - 904) <= 4, String(info.wrap.y))
      await page.screenshot({ path: `${OUT}/contact-online-1440-top.png` })
      await page.screenshot({ path: `${OUT}/contact-online-1440-full.png`, fullPage: true })
    }
    if (w === 390) {
      await page.screenshot({ path: `${OUT}/contact-online-390-full.png`, fullPage: true })
    }
    await page.close()
  }

  if (!hasAdmin) {
    const bundle = await (await fetch(BASE + '/contact', { headers: { Accept: 'text/html' } })).text()
    check('线上 Contact 页面可访问', bundle.includes('Contact') && bundle.length > 1000, String(bundle.length))
  }

  if (hasAdmin) {
  const admin = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await admin.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await admin.fill('input[autocomplete="username"]', creds.username)
  await admin.fill('input[autocomplete="current-password"]', creds.password)
  await admin.click('.a-login-form .a-btn-primary')
  await admin.waitForURL('**/admin/dashboard', { timeout: 30000 })
  const navText = await admin.locator('.a-rail-nav').evaluate((el) => el.textContent || '')
  check('线上菜单含 Contact页配置', navText.includes('Contact页配置'))
  await admin.goto(BASE + '/admin/page-config/contact', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await admin.waitForSelector('.field-group', { timeout: 30000 })
  await admin.waitForTimeout(900)
  check('线上 Contact 配置页标题', (await admin.locator('h1').first().innerText()).includes('Contact页配置'))
  check('线上 Contact 分组 5 个', (await admin.locator('.field-group').count()) === 5, String(await admin.locator('.field-group').count()))
  check('线上保护条目 4 条', (await admin.locator('.protect-item').count()) === 4, String(await admin.locator('.protect-item').count()))
  await admin.screenshot({ path: `${OUT}/contact-online-admin-1440.png` })
  await admin.close()

  const marker = 'Online Readiness ' + String(Date.now()).slice(-5)
  const writeRes = await putContact({ 'contact.direct.title': marker })
  check('线上写入 Contact 配置成功', writeRes.status === 200, String(writeRes.status))
  const afterWrite = await getContact()
  check('线上 API 读到写入值', afterWrite['contact.direct.title'] === marker, String(afterWrite['contact.direct.title']))
  const pub = await (await fetch(BASE + '/api/settings/public')).json()
  check('线上公开接口返回写入值', pub['contact.direct.title'] === marker, String(pub['contact.direct.title']))
  const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await front.goto(BASE + '/contact', { waitUntil: 'networkidle', timeout: 60000 })
  await front.waitForTimeout(800)
  check('线上前台显示写入值', (await front.locator('.contact-info .title').innerText()).trim() === marker)
  await front.close()
  }
} finally {
  if (hasAdmin) {
    const restorePayload = {}
    for (const key of editKeys) restorePayload[key] = before[key] ?? ''
    await putContact(restorePayload)
  }
  await browser.close()
}

console.log(`\n==== Contact 线上验收: ${pass}/${pass + fail} 通过 ====`)
if (failures.length) console.log('失败：' + failures.join(' / '))
if (fail) process.exit(1)
