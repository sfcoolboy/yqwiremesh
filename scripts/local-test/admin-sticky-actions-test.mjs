import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
mkdirSync(OUT, { recursive: true })
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const login = await (await fetch(API + '/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const auth = { Authorization: 'Bearer ' + login.token }
let detailPath = null
try {
  const cats = await (await fetch(API + '/api/categories/admin/list/PRODUCT', { headers: auth })).json()
  const list = Array.isArray(cats) ? cats : (cats.records || cats.content || [])
  const first = list.find((c) => c && c.id)
  if (first) detailPath = '/admin/categories/' + first.id + '/detail-config'
} catch {}
const PAGES = [
  ['/admin/categories', true, '类目管理'],
  ['/admin/categories/params', true, '产品参数设置'],
  ...(detailPath ? [[detailPath, true, '产品详情配置']] : []),
  ['/admin/navigation', true, '导航管理'],
  ['/admin/faq', true, 'FAQ页配置'],
  ['/admin/products', true, '产品管理'],
  ['/admin/products/new', true, '添加产品'],
  ['/admin/news', true, '新闻动态'],
  ['/admin/news/new', true, '添加新闻'],
  ['/admin/image-manager', true, '图片管理'],
  ['/admin/docs', true, '资料库'],
  ['/admin/users', true, '用户管理'],
  ['/admin/roles', true, '角色权限设置'],
  ['/admin/content/home', true, '首页配置'],
  ['/admin/page-config/about', true, 'About页配置'],
  ['/admin/page-config/contact', true, 'Contact页配置'],
  ['/admin/page-config/news', true, 'News页配置'],
  ['/admin/settings', true, '其他页面文案'],
  ['/admin/email-settings', true, '邮件通知'],
  ['/admin/dashboard', false, '数据概览'],
  ['/admin/inquiries', false, '询单管理'],
  ['/admin/audit-logs', false, '系统日志'],
]

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()) })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await page.waitForTimeout(700)

  for (const [path, expectBar, name] of PAGES) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(550)
    const info = await page.evaluate(() => {
      const pageEl = document.querySelector('.a-page')
      const bar = document.querySelector('.a-sticky-actions')
      const head = document.querySelector('.a-page-head')
      return {
        pageHas: !!pageEl?.classList.contains('has-action-bar'),
        barCount: document.querySelectorAll('.a-sticky-actions').length,
        barParentIsPage: !!bar && bar.parentElement === pageEl,
        visibleBarButtons: bar ? Array.from(bar.querySelectorAll('button, a.a-btn')).filter((el) => {
          const st = getComputedStyle(el)
          const r = el.getBoundingClientRect()
          return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0
        }).length : 0,
        headerPrimary: head ? head.querySelectorAll('.a-btn-primary').length : 0,
        headerButtons: head ? Array.from(head.querySelectorAll('button')).map((el) => el.textContent.trim()) : [],
        searchButtons: document.querySelectorAll('.a-search-form .a-search-actions button').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }
    })
    if (expectBar) {
      check(`${name} 页根有 has-action-bar`, info.pageHas)
      check(`${name} 唯一吸底操作条`, info.barCount === 1, String(info.barCount))
      check(`${name} 操作条为 a-page 直接子级`, info.barParentIsPage)
      check(`${name} 操作条有可见按钮`, info.visibleBarButtons >= 1, String(info.visibleBarButtons))
      check(`${name} 页头无主按钮`, info.headerPrimary === 0, info.headerButtons.join('|'))
    } else {
      check(`${name} 无操作条`, info.barCount === 0, String(info.barCount))
      check(`${name} 页头无主按钮`, info.headerPrimary === 0, info.headerButtons.join('|'))
    }
    check(`${name} 无页面横向溢出`, info.overflow <= 1, String(info.overflow))
    if (path === '/admin/inquiries' || path === '/admin/audit-logs' || path === '/admin/categories/params') {
      check(`${name} 搜索区按钮保留`, info.searchButtons >= 1, String(info.searchButtons))
    }
  }

  for (const [w, h] of [[1440, 900], [390, 844]]) {
    for (const path of ['/admin/content/home', '/admin/page-config/contact', '/admin/news/new', '/admin/products/new']) {
      const gp = await browser.newPage({ viewport: { width: w, height: h } })
      await gp.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
      await gp.fill('input[autocomplete="username"]', 'admin')
      await gp.fill('input[autocomplete="current-password"]', 'admin123')
      await gp.click('.a-login-form .a-btn-primary')
      await gp.waitForURL('**/admin/dashboard', { timeout: 30000 })
      await gp.goto(BASE + path, { waitUntil: 'networkidle' })
      await gp.waitForTimeout(700)
      const shot = async () => {
        const max = await gp.evaluate(() => {
          const c = document.querySelector('.a-content')
          return c ? c.scrollHeight - c.clientHeight : 0
        })
        const positions = [0, Math.round(max / 2), max]
        const rects = []
        for (const pos of positions) {
          await gp.evaluate((y) => {
            const c = document.querySelector('.a-content')
            if (c) c.scrollTop = y
          }, pos)
          await gp.waitForTimeout(120)
          const m = await gp.evaluate(() => {
            const bar = document.querySelector('.a-sticky-actions')
            const stack = document.querySelector('.a-page.has-action-bar > .a-stack')
            const last = stack ? stack.lastElementChild : null
            const br = bar.getBoundingClientRect()
            const lr = last ? last.getBoundingClientRect() : null
            return {
              left: +br.left.toFixed(1), right: +br.right.toFixed(1), width: +br.width.toFixed(1), bottom: +br.bottom.toFixed(1), top: +br.top.toFixed(1),
              lastBottom: lr ? +lr.bottom.toFixed(1) : null,
              visible: Array.from(bar.querySelectorAll('button, a.a-btn')).filter((el) => {
                const r = el.getBoundingClientRect()
                return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1
              }).length,
              overflow: document.documentElement.scrollWidth - innerWidth,
            }
          })
          rects.push(m)
        }
        const base = rects[0]
        const drift = Math.max(...rects.map((r) => Math.max(Math.abs(r.left - base.left), Math.abs(r.right - base.right), Math.abs(r.width - base.width), Math.abs(r.bottom - base.bottom))))
        const atBottom = rects[rects.length - 1]
        return {
          drift,
          visible: rects.every((r) => r.visible >= 1),
          overlap: atBottom.lastBottom === null ? 0 : +(atBottom.lastBottom - atBottom.top).toFixed(1),
          overflow: Math.max(...rects.map((r) => r.overflow)),
          rects,
        }
      }
      const geo = await shot()
      check(`${w} ${path} 操作条滚动零位移`, geo.drift <= 1, JSON.stringify(geo.rects.map((r) => ({ l: r.left, r: r.right, w: r.width, b: r.bottom }))))
      check(`${w} ${path} 按钮始终可见`, geo.visible)
      check(`${w} ${path} 底部内容不被遮挡`, geo.overlap <= 2, String(geo.overlap))
      check(`${w} ${path} 无横向溢出`, geo.overflow <= 1, String(geo.overflow))
      if (w === 1440 && path === '/admin/page-config/contact') await gp.screenshot({ path: `${OUT}/sticky-actions-1440.png` })
      if (w === 390 && path === '/admin/page-config/contact') await gp.screenshot({ path: `${OUT}/sticky-actions-390.png` })
      await gp.close()
    }
  }
  check('无 JS 错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`\n==== 吸底操作条专项: ${pass}/${pass + fail} 通过 ====`)
if (failures.length) console.log('失败：' + failures.join(' / '))
if (fail) process.exit(1)
