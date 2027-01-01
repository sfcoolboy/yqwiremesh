import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'http://localhost:5190'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--proxy-server=direct://', '--proxy-bypass-list=*'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const measure = async () => {
  return await page.evaluate(() => {
    const groupHead = document.querySelector('.catalog-group-head')
    const parent = document.querySelector('.catalog-list > li > .catalog-link:not(.is-child)')
    const child = document.querySelector('.catalog-sublist .catalog-link.is-child')
    const x = (el) => {
      if (!el) return null
      const range = document.createRange()
      range.selectNodeContents(el)
      return Math.round(range.getBoundingClientRect().left * 10) / 10
    }
    return {
      groupX: x(groupHead),
      parentX: x(parent),
      childX: x(child),
      parentFont: parent ? getComputedStyle(parent).fontSize : '',
      childFont: child ? getComputedStyle(child).fontSize : '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
}

try {
  // ===== 1440 桌面 =====
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.catalog-sidebar', { timeout: 20000 })
  await page.waitForTimeout(900)

  const groupCount = await page.locator('.catalog-group-head').count()
  check('1440 存在分类分组', groupCount > 0, String(groupCount))
  let opened = false
  for (let i = 0; i < groupCount; i += 1) {
    const head = page.locator('.catalog-group-head').nth(i)
    const groupEl = page.locator('.catalog-group').nth(i)
    const listVisible = await groupEl.locator('.catalog-list').first().isVisible().catch(() => false)
    if (!listVisible) await head.click()
    await page.waitForTimeout(250)
    if (await groupEl.locator('.catalog-link:not(.is-child)').first().isVisible().catch(() => false)) { opened = true; break }
  }
  check('1440 展开分组后显示分类链接', opened)
  if (opened) {
    await page.waitForTimeout(300)
    const m = await measure()
    check('1440 组标题与一级分类文字 x 存在', m.groupX !== null && m.parentX !== null, JSON.stringify(m))
    check('1440 一级分类比组标题右移 ≥15px', m.parentX - m.groupX >= 15, `${m.parentX}-${m.groupX}=${(m.parentX - m.groupX).toFixed(1)}`)
    check('1440 一级分类 14px', m.parentFont === '14px', m.parentFont)
    check('1440 无横向溢出', m.overflow <= 1, String(m.overflow))
    if (m.childX !== null) {
      check('1440 二级子类比一级分类右移 ≥15px', m.childX - m.parentX >= 15, `${m.childX}-${m.parentX}=${(m.childX - m.parentX).toFixed(1)}`)
      check('1440 子类 13px', m.childFont === '13px', m.childFont)
    } else {
      console.log('SKIP 1440 当前数据无二级子类（CSS .is-child margin/padding 规则保留）')
    }
  }

  // ===== 390 移动端 =====
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/products', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.catalog-sidebar', { timeout: 20000 })
  await page.waitForTimeout(800)
  check('390 显示移动端分类折叠头', await page.locator('.catalog-mobile-head').isVisible())
  await page.locator('.catalog-mobile-head').click()
  await page.waitForTimeout(400)
  const groupCount2 = await page.locator('.catalog-group-head').count()
  let opened2 = false
  for (let i = 0; i < groupCount2; i += 1) {
    const head = page.locator('.catalog-group-head').nth(i)
    const groupEl = page.locator('.catalog-group').nth(i)
    const listVisible = await groupEl.locator('.catalog-list').first().isVisible().catch(() => false)
    if (!listVisible) await head.click()
    await page.waitForTimeout(250)
    if (await groupEl.locator('.catalog-link:not(.is-child)').first().isVisible().catch(() => false)) { opened2 = true; break }
  }
  check('390 展开后显示分类链接', opened2)
  if (opened2) {
    await page.waitForTimeout(300)
    const m2 = await measure()
    check('390 一级分类比组标题右移 ≥15px', m2.parentX - m2.groupX >= 15, `${m2.parentX}-${m2.groupX}=${(m2.parentX - m2.groupX).toFixed(1)}`)
    check('390 无横向溢出', m2.overflow <= 1, String(m2.overflow))
    if (m2.childX !== null) {
      check('390 二级子类比一级分类右移 ≥15px', m2.childX - m2.parentX >= 15, `${m2.childX}-${m2.parentX}=${(m2.childX - m2.parentX).toFixed(1)}`)
    }
  }
  check('无 JS 错误', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (err) {
  console.error('TEST CRASH', err)
  fail++
  failures.push('crash')
} finally {
  await browser.close().catch(() => {})
  console.log(`\n==== 产品列表侧栏缩进专项: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
