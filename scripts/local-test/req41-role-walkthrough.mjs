import { createRequire } from 'node:module'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.UI_BASE || 'http://localhost:5173'
const STAMP = Date.now().toString().slice(-6)
const USER = `req41sales_${STAMP}`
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

mysql(`INSERT INTO sys_user (username, password, display_name, role, active, deleted, role_id, token_version) SELECT '${USER}', password, 'REQ41业务员', 'SALES', 1, 0, 3, 0 FROM sys_user WHERE username='admin'`)
const userId = Number(mysql(`SELECT id FROM sys_user WHERE username='${USER}'`).trim())

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(UI + '/admin/login', { waitUntil: 'load' })
  await page.fill('input[type=text]', USER)
  await page.fill('input[type=password]', 'admin123')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2500)
  const menuText = await page.locator('.sidebar-nav').textContent()
  check('L3.1 SALES 无「页面内容管理」菜单', !(menuText || '').includes('页面内容管理'), (menuText || '').slice(0, 80))
  await page.goto(UI + '/admin/content/home', { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  check('L3.2 SALES 直接访问被重定向', !page.url().endsWith('/admin/content/home'), page.url())
  const body = await page.locator('body').textContent()
  check('L3.3 SALES 看不到首页内容表单', !(body || '').includes('保存本区块'))

  // visitor walk
  const visitor = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  visitor.on('pageerror', (e) => errors.push(e.message))
  for (const route of ['/', '/products', '/news', '/about', '/contact']) {
    const res = await visitor.goto(UI + route, { waitUntil: 'networkidle' })
    const h1 = await visitor.locator('h1').count()
    check(`L3.4 访客 ${route} 正常`, res?.status() === 200 && h1 === 1, `status=${res?.status()} h1=${h1}`)
  }
  check('L3.5 访客无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
  await visitor.close()
  await page.close()
} finally {
  mysql(`DELETE FROM sys_user WHERE id=${userId}`)
  check('L3.6 测试账号已清理', mysql(`SELECT COUNT(*) FROM sys_user WHERE username='${USER}'`).trim() === '0')
  await browser.close()
  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (fail) console.log('失败项:', failures.join(' ; '))
  process.exit(fail ? 1 : 0)
}
