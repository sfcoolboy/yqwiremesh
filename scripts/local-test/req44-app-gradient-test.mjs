import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.SITE_BASE || 'http://localhost:5173'
const OUT = 'L:/AI Project/international trade website/docs/ours-ref'

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) {
    pass++
    console.log(`PASS ${name}${extra ? ' ' + extra : ''}`)
  } else {
    fail++
    failures.push(name)
    console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`)
  }
}

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push('JS: ' + e.message))
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/uploads/')) errors.push(res.status() + ' ' + res.url())
  })
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)

  const probe = () => page.evaluate(() => {
    const bands = [...document.querySelectorAll('.applications-band')]
    const band = bands[0]
    const cards = [...document.querySelectorAll('.application-card')]
    const read = cards.map((card) => {
      const cb = card.getBoundingClientRect()
      const cs = getComputedStyle(card, '::after')
      const h3 = card.querySelector('h3')
      const tb = h3.getBoundingClientRect()
      const h3cs = getComputedStyle(h3)
      const afterH = parseFloat(cs.height) || 0
      return {
        cardW: Math.round(cb.width),
        cardH: Math.round(cb.height),
        afterTop: Math.round(cb.bottom - afterH),
        afterH: Math.round(afterH),
        ratio: +(afterH / cb.height).toFixed(3),
        content: cs.content,
        position: cs.position,
        bgImage: cs.backgroundImage,
        pointerEvents: cs.pointerEvents,
        zIndex: cs.zIndex,
        titleTop: Math.round(tb.top),
        titleZ: h3cs.zIndex,
        titleColor: h3cs.color,
        titleFont: h3cs.fontSize,
      }
    })
    return {
      count: cards.length,
      bandTop: band ? Math.round(band.getBoundingClientRect().top) : -1,
      cards: read,
      h1: document.querySelectorAll('h1').length,
      pageScrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      gridScrollW: document.querySelector('.application-grid')?.scrollWidth || 0,
      gridClientW: document.querySelector('.application-grid')?.clientWidth || 0,
    }
  })

  const d = await probe()
  check('1440 卡片数量 = 5', d.count === 5, `count=${d.count}`)
  check('H1 恰好 1 个', d.h1 === 1, `h1=${d.h1}`)
  check('页面无横向滚动', d.pageScrollW <= d.innerW, `scrollW=${d.pageScrollW} innerW=${d.innerW}`)
  check('5/5 卡片有 ::after 渐变层', d.cards.every((c) => c.content !== 'none'), `content=${d.cards[0].content}`)
  check('5/5 渐变层绝对定位', d.cards.every((c) => c.position === 'absolute'))
  check('5/5 渐变层不拦截点击', d.cards.every((c) => c.pointerEvents === 'none'))
  check('5/5 渐变高度占比 ≈ 38%', d.cards.every((c) => Math.abs(c.ratio - 0.38) <= 0.02), `ratios=${d.cards.map((c) => c.ratio).join(',')}`)
  check('5/5 渐变终点 #C0C0C0', d.cards.every((c) => /192, 192, 192/.test(c.bgImage)), d.cards[0].bgImage)
  check('5/5 渐变向上淡出', d.cards.every((c) => /to top|0deg/.test(c.bgImage)), d.cards[0].bgImage)
  check('5/5 标题层级在渐变之上', d.cards.every((c) => c.titleZ === '2' && c.afterTop <= c.titleTop), `afterTop=${d.cards[0].afterTop} titleTop=${d.cards[0].titleTop}`)
  check('标题样式未被改动（20px / #36A9E1）', d.cards.every((c) => c.titleFont === '20px' && c.titleColor === 'rgb(54, 169, 225)'), `${d.cards[0].titleFont} ${d.cards[0].titleColor}`)

  const band = page.locator('.applications-band').first()
  await band.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  await band.screenshot({ path: OUT + '/req44-applications-1440.png' })

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobile.goto(UI + '/', { waitUntil: 'networkidle' })
  await mobile.waitForTimeout(800)
  const m = await mobile.evaluate(() => {
    const cards = [...document.querySelectorAll('.application-card')]
    const grid = document.querySelector('.application-grid')
    const c = cards[0]
    const cb = c.getBoundingClientRect()
    const cs = getComputedStyle(c, '::after')
    const h3 = c.querySelector('h3').getBoundingClientRect()
    return {
      count: cards.length,
      cardW: Math.round(cb.width),
      cardH: Math.round(cb.height),
      ratio: +(parseFloat(cs.height) / cb.height).toFixed(3),
      bgImage: cs.backgroundImage,
      titleBottom: Math.round(h3.bottom),
      cardBottom: Math.round(cb.bottom),
      gridScrollW: grid.scrollWidth,
      gridClientW: grid.clientWidth,
      pageScrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }
  })
  check('390 卡片数量 = 5', m.count === 5, `count=${m.count}`)
  check('390 渐变占比 ≈ 38%', Math.abs(m.ratio - 0.38) <= 0.02, `ratio=${m.ratio}`)
  check('390 渐变仍为 #C0C0C0', /192, 192, 192/.test(m.bgImage), m.bgImage)
  check('390 标题完整落在卡片内', m.titleBottom <= m.cardBottom, `titleBottom=${m.titleBottom} cardBottom=${m.cardBottom}`)
  check('390 页面无横向滚动', m.pageScrollW <= m.innerW, `scrollW=${m.pageScrollW} innerW=${m.innerW}`)
  check('390 应用区可横滑（5 卡超宽）', m.gridScrollW > m.gridClientW, `scrollW=${m.gridScrollW} clientW=${m.gridClientW}`)

  const mband = mobile.locator('.applications-band').first()
  await mband.scrollIntoViewIfNeeded()
  await mobile.waitForTimeout(500)
  await mband.screenshot({ path: OUT + '/req44-applications-390.png' })

  check('无控制台错误', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
