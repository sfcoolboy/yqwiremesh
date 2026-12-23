import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.SITE_BASE || 'http://localhost:5173'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('/uploads/')) errors.push('CONSOLE ' + m.text()) })

  await page.goto(UI + '/admin/login', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const login = await page.evaluate(() => {
    const card = document.querySelector('.a-login-card')
    const btn = document.querySelector('.a-login-form .a-btn-primary')
    const input = document.querySelector('.a-input')
    if (!card || !btn || !input) return null
    const r = card.getBoundingClientRect()
    const b = btn.getBoundingClientRect()
    const i = input.getBoundingClientRect()
    const cs = getComputedStyle(card)
    return {
      cardW: Math.round(r.width),
      centerDelta: Math.round(Math.abs((r.left + r.right) / 2 - window.innerWidth / 2)),
      btnH: Math.round(b.height),
      inputH: Math.round(i.height),
      radius: cs.borderRadius,
      bg: cs.backgroundImage,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }
  })
  check('登录页渲染', !!login)
  check('登录卡宽 400 且水平居中', !!login && login.cardW === 400 && login.centerDelta <= 2, JSON.stringify(login))
  check('登录按钮高 36', !!login && login.btnH === 36)
  check('登录输入高 36', !!login && login.inputH === 36)
  check('登录卡圆角 24', !!login && login.radius === '24px')
  check('登录页无横向滚动', !!login && login.scrollW <= login.innerW)
  await page.screenshot({ path: OUT + '/p0-login-1440.png' })

  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
  await page.waitForTimeout(1200)

  const shell = await page.evaluate(() => {
    const rail = document.querySelector('.a-rail')
    const top = document.querySelector('.a-topbar')
    const thumb = document.querySelector('.a-nav-thumb')
    const active = document.querySelector('.a-nav-item.is-active')
    const shellEl = document.querySelector('.admin-shell')
    const crumbs = document.querySelector('.a-crumbs')
    return {
      railW: rail ? Math.round(rail.getBoundingClientRect().width) : -1,
      topH: top ? Math.round(top.getBoundingClientRect().height) : -1,
      thumbOn: thumb ? thumb.classList.contains('is-on') : false,
      thumbH: thumb ? Math.round(thumb.getBoundingClientRect().height) : -1,
      active: active ? active.textContent.trim() : '',
      bg: shellEl ? getComputedStyle(shellEl).backgroundColor : '',
      crumbs: crumbs ? crumbs.textContent.replace(/\s+/g, ' ').trim() : '',
      groups: [...document.querySelectorAll('.a-nav-group-title')].map((g) => g.textContent.trim()),
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      contentScroll: !!document.querySelector('.a-content'),
    }
  })
  check('侧栏宽 232', shell.railW === 232, `railW=${shell.railW}`)
  check('顶栏高 64', shell.topH === 64, `topH=${shell.topH}`)
  check('导航选中块已定位', shell.thumbOn && shell.thumbH === 38, `h=${shell.thumbH}`)
  check('当前页高亮为数据看板', shell.active === '数据看板', shell.active)
  check('面包屑为「概览 › 数据看板」', shell.crumbs === '概览›数据看板', shell.crumbs)
  check('导航分组 5 组', shell.groups.join(',') === '概览,运营,内容,资源,系统', shell.groups.join(','))
  check('画布底色 #f6f8f7', shell.bg === 'rgb(246, 248, 247)', shell.bg)
  check('内容区独立滚动', shell.contentScroll)
  check('页面无横向滚动', shell.scrollW <= shell.innerW, `${shell.scrollW}/${shell.innerW}`)
  await page.screenshot({ path: OUT + '/p0-dashboard-1440.png' })

  await page.click('.a-user-chip')
  await page.waitForTimeout(200)
  const menuOpen = await page.locator('.a-menu-pop').count()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)
  const menuClosed = await page.locator('.a-menu-pop').count()
  check('用户菜单可打开', menuOpen === 1)
  check('Escape 关闭用户菜单', menuClosed === 0)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  const mobile = await page.evaluate(() => {
    const rail = document.querySelector('.a-rail')
    const toggle = document.querySelector('.a-topbar-toggle')
    return {
      railLeft: rail ? Math.round(rail.getBoundingClientRect().left) : 0,
      toggleVisible: toggle ? getComputedStyle(toggle).display !== 'none' : false,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }
  })
  check('390 侧栏默认收起', mobile.railLeft <= -200, `left=${mobile.railLeft}`)
  check('390 显示抽屉按钮', mobile.toggleVisible)
  check('390 页面无横向滚动', mobile.scrollW <= mobile.innerW)
  await page.click('.a-topbar-toggle')
  await page.waitForTimeout(500)
  const drawer = await page.evaluate(() => {
    const rail = document.querySelector('.a-rail')
    return {
      left: rail ? Math.round(rail.getBoundingClientRect().left) : -999,
      scrim: !!document.querySelector('.a-rail-scrim'),
    }
  })
  check('390 抽屉可打开且左侧贴边', drawer.left === 0, `left=${drawer.left}`)
  check('390 抽屉遮罩存在', drawer.scrim)
  await page.screenshot({ path: OUT + '/p0-dashboard-390.png' })
  await page.mouse.click(350, 400)
  await page.waitForTimeout(450)
  const closed = await page.evaluate(() => Math.round(document.querySelector('.a-rail').getBoundingClientRect().left))
  check('390 点遮罩关闭抽屉', closed <= -200, `left=${closed}`)

  check('无 JS / 控制台错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
