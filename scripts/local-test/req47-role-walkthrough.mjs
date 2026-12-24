import { createRequire } from 'node:module'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const UI = process.env.UI_BASE || 'http://localhost:5174'
const STAMP = Date.now().toString().slice(-6)
const USER = `req47sales_${STAMP}`
const MYSQL_BIN = 'D:/Program Files/MySQL/MySQL Server 8.0/bin'
const mysql = (sql) => execFileSync(path.join(MYSQL_BIN, 'mysql.exe'),
  ['-h', '127.0.0.1', '-P', '3307', '-u', 'root', 'yqmetals', '-N', '-B', '-e', sql],
  { env: { ...process.env, MYSQL_PWD: 'Root@123456' }, encoding: 'utf8' })

let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name} ${extra}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name} ${extra}`) }
}

let userId = null
const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
})
try {
  mysql(`INSERT INTO sys_user (username, password, display_name, role, active, deleted, role_id, token_version) SELECT '${USER}', password, 'REQ47业务员', 'SALES', 1, 0, 3, 0 FROM sys_user WHERE username='admin'`)
  userId = Number(mysql(`SELECT id FROM sys_user WHERE username='${USER}'`).trim())

  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await page.goto(UI + '/admin/login', { waitUntil: 'load' })
  await page.fill('input[autocomplete="username"]', USER)
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 20000 })
  const menuText = await page.locator('.a-rail-nav').innerText()
  check('SALES 登录成功', page.url().includes('/admin/dashboard'), page.url())
  check('SALES 无产品管理菜单', !menuText.includes('产品管理'), menuText.replace(/\s+/g, ' ').slice(0, 100))
  await page.goto(UI + '/admin/products', { waitUntil: 'load' })
  await page.waitForTimeout(800)
  check('SALES 直接访问产品管理被重定向', !page.url().endsWith('/admin/products'), page.url())
  await page.goto(UI + '/admin/products/1', { waitUntil: 'load' })
  await page.waitForTimeout(800)
  check('SALES 直接访问产品编辑被重定向', !page.url().match(/\/admin\/products\/1$/), page.url())

  const visitor = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  visitor.on('pageerror', (e) => errors.push(e.message))
  for (const route of ['/', '/products', '/news', '/about', '/contact']) {
    const res = await visitor.goto(UI + route, { waitUntil: 'load' })
    await visitor.waitForTimeout(800)
    const h1 = await visitor.locator('h1').count()
    check(`访客 ${route} 正常`, res?.status() === 200 && h1 === 1, `status=${res?.status()} h1=${h1}`)
  }
  check('访客无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
  await visitor.close()
  await page.close()
} catch (error) {
  fail++
  failures.push('EXCEPTION ' + error.message)
  console.log('FAIL EXCEPTION ' + error.message)
} finally {
  if (userId !== null) mysql(`DELETE FROM sys_user WHERE id=${userId}`)
  const left = userId === null ? '0' : mysql(`SELECT COUNT(*) FROM sys_user WHERE id=${userId}`).trim()
  check('测试账号已清理', left === '0')
  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}
