import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
mkdirSync(OUT, { recursive: true })
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const longMessage = Array.from({ length: 8 }, (_, i) => `Line ${i + 1}: Detailed inquiry requirement with long specification text for clamping verification.`).join('\n')
const row = {
  id: 990001,
  createTime: '2026-12-29T10:00:00',
  name: 'Very Long Customer Name For Single Line Ellipsis Verification',
  company: 'A Very Long Company Name That Should Be Truncated With Ellipsis In One Line',
  email: 'very.long.customer.email.address@example-company-domain.com',
  country: 'United Arab Emirates',
  interestedProduct: 'Hot-Dip Galvanized Steel Grating With Custom Bearing Bar Pitch And Crossbar',
  phone: '+86 138 0000 0000 / WhatsApp: +86 138 0000 0001 / WeChat: long_wechat_identifier',
  whatsapp: '',
  wechat: '',
  message: longMessage,
  source: 'desktop',
  ip: '255.255.255.255',
  status: 'NEW',
  assignedTo: 1,
  categoryId: null,
}
const rows = [row, { ...row, id: 990002, name: 'Second Customer', assignedTo: null, message: 'Short message' }, { ...row, id: 990003, name: 'Third Customer' }, { ...row, id: 990004, name: 'Fourth Customer' }]

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()) })
  await page.route('**/api/inquiries**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/inquiries' && route.request().method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ records: rows, total: rows.length, size: 20, current: 1, pages: 1 }) })
      return
    }
    await route.continue()
  })
  await page.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })

  for (const [w, h] of [[1920, 1080], [1440, 1000], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto(BASE + '/admin/inquiries', { waitUntil: 'networkidle' })
    await page.waitForSelector('.a-table-fixed tbody tr', { timeout: 20000 })
    await page.waitForTimeout(500)
    const m = await page.evaluate(() => {
      const trs = Array.from(document.querySelectorAll('.a-table-fixed tbody tr'))
      const firstCells = Array.from(trs[0].querySelectorAll('td'))
      const cellStyles = firstCells.map((td) => {
        const st = getComputedStyle(td)
        return {
          cls: td.className,
          whiteSpace: st.whiteSpace,
          overflow: st.overflow,
          textOverflow: st.textOverflow,
        }
      })
      const msgEl = trs[0].querySelector('.message-text')
      const msgStyle = msgEl ? getComputedStyle(msgEl) : null
      const assignCell = trs[0].querySelector('.assign-cell')
      const assignName = trs[0].querySelector('.assign-name')
      const assignBtn = trs[0].querySelector('.assign-btn')
      const rectOf = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height } }
      const link = trs[0].querySelector('.a-link')
      return {
        rowCount: trs.length,
        cellCount: firstCells.length,
        cellStyles,
        msgDisplay: msgStyle?.display || '',
        msgClamp: msgStyle?.webkitLineClamp || msgStyle?.getPropertyValue('-webkit-line-clamp') || '',
        msgWhiteSpace: msgStyle?.whiteSpace || '',
        msgClientHeight: msgEl?.clientHeight || 0,
        msgScrollHeight: msgEl?.scrollHeight || 0,
        msgLineHeight: msgStyle ? parseFloat(msgStyle.lineHeight) : 0,
        msgTitle: trs[0].querySelector('.message-cell')?.getAttribute('title') || '',
        companyTitle: firstCells[3]?.getAttribute('title') || '',
        linkTitle: link?.getAttribute('title') || '',
        assignDirection: assignCell ? getComputedStyle(assignCell).flexDirection : '',
        assignNameRect: rectOf(assignName),
        assignBtnRect: rectOf(assignBtn),
        stickyPositions: Array.from(document.querySelectorAll('.a-table-fixed .sticky-col')).slice(0, 3).map((el) => getComputedStyle(el).position),
        overflow: document.documentElement.scrollWidth - innerWidth,
      }
    })
    const normalCells = m.cellStyles.filter((c) => !c.cls.includes('message-cell'))
    check(`${w} 4 条询单渲染`, m.rowCount === 4, String(m.rowCount))
    check(`${w} 普通单元格单行省略`, normalCells.every((c) => c.whiteSpace === 'nowrap' && c.overflow === 'hidden' && c.textOverflow === 'ellipsis'), JSON.stringify(normalCells.slice(0, 4)))
    check(`${w} 询单内容 3 行 clamp`, (m.msgDisplay === '-webkit-box' || m.msgDisplay === 'flow-root') && m.msgClamp === '3' && m.msgWhiteSpace === 'normal', `${m.msgDisplay}/${m.msgClamp}/${m.msgWhiteSpace}`)
    check(`${w} 长询单内容实际截断`, m.msgScrollHeight > m.msgClientHeight && m.msgClientHeight <= m.msgLineHeight * 3 + 2, `${m.msgClientHeight}/${m.msgScrollHeight}`)
    check(`${w} 询单内容 title 全文`, m.msgTitle === longMessage)
    check(`${w} 公司单元格 title 全文`, m.companyTitle.includes('A Very Long Company Name'), m.companyTitle)
    check(`${w} 邮箱链接 title 全文`, m.linkTitle.includes('very.long.customer.email'), m.linkTitle)
    check(`${w} 分配列横向单行`, m.assignDirection === 'row' && !!m.assignNameRect && !!m.assignBtnRect && Math.abs((m.assignNameRect.top + m.assignNameRect.height / 2) - (m.assignBtnRect.top + m.assignBtnRect.height / 2)) <= 2, `${m.assignDirection}/${JSON.stringify(m.assignNameRect)}/${JSON.stringify(m.assignBtnRect)}`)
    check(`${w} sticky 列保持`, m.stickyPositions.every((p) => p === 'sticky'), m.stickyPositions.join(','))
    check(`${w} 无页面横向溢出`, m.overflow <= 1, String(m.overflow))
    if (w === 1440) {
      await page.locator('.message-cell').first().click()
      await page.waitForTimeout(400)
      const detailText = await page.locator('.message-body').innerText()
      check(`${w} 详情弹窗显示询单全文`, detailText.trim() === longMessage)
      await page.locator('.a-modal-foot button', { hasText: '关闭' }).click()
      await page.waitForTimeout(200)
      await page.evaluate(() => { const wrap = document.querySelector('.a-table-wrap'); if (wrap) wrap.scrollLeft = 0 })
      await page.screenshot({ path: `${OUT}/inquiries-cells-1440.png` })
    }
    if (w === 390) {
      await page.evaluate(() => { const wrap = document.querySelector('.a-table-wrap'); if (wrap) wrap.scrollLeft = 0 })
      await page.screenshot({ path: `${OUT}/inquiries-cells-390.png` })
    }
  }
  check('无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} finally {
  await browser.close()
}

console.log(`\n==== 询单表格单元格专项: ${pass}/${pass + fail} 通过 ====`)
if (failures.length) console.log('失败：' + failures.join(' / '))
if (fail) process.exit(1)
