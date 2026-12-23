import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.SITE_BASE || 'https://www.yqwiremesh.com'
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
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  for (const [w, h, tag] of [[1440, 1000, '1440'], [390, 844, '390']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    const errors = []
    page.on('pageerror', (e) => errors.push('JS: ' + e.message))
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/uploads/')) errors.push(res.status() + ' ' + res.url())
    })
    await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 90000 })
    await page.waitForTimeout(1200)

    const d = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.application-card')]
      const grid = document.querySelector('.application-grid')
      return {
        count: cards.length,
        h1: document.querySelectorAll('h1').length,
        pageScrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        gridScrollW: grid?.scrollWidth || 0,
        gridClientW: grid?.clientWidth || 0,
        cards: cards.map((card) => {
          const cb = card.getBoundingClientRect()
          const cs = getComputedStyle(card, '::after')
          const h3 = card.querySelector('h3')
          const tb = h3.getBoundingClientRect()
          const h3cs = getComputedStyle(h3)
          const afterH = parseFloat(cs.height) || 0
          return {
            cardH: Math.round(cb.height),
            afterH: Math.round(afterH),
            ratio: +(afterH / cb.height).toFixed(3),
            content: cs.content,
            bgImage: cs.backgroundImage,
            pointerEvents: cs.pointerEvents,
            titleTop: Math.round(tb.top),
            titleBottom: Math.round(tb.bottom),
            cardBottom: Math.round(cb.bottom),
            titleZ: h3cs.zIndex,
            titleFont: h3cs.fontSize,
            titleColor: h3cs.color,
            hasImg: !!card.querySelector('img'),
          }
        }),
      }
    })

    check(`${tag} 卡片数量 = 5`, d.count === 5, `count=${d.count}`)
    check(`${tag} H1 恰好 1 个`, d.h1 === 1, `h1=${d.h1}`)
    check(`${tag} 页面无横向滚动`, d.pageScrollW <= d.innerW, `scrollW=${d.pageScrollW} innerW=${d.innerW}`)
    check(`${tag} 5/5 卡片有渐变层`, d.cards.every((c) => c.content !== 'none'))
    check(`${tag} 5/5 渐变占比 ≈ 38%`, d.cards.every((c) => Math.abs(c.ratio - 0.38) <= 0.02), `ratios=${d.cards.map((c) => c.ratio).join(',')}`)
    check(`${tag} 5/5 渐变终点 #C0C0C0`, d.cards.every((c) => /192, 192, 192/.test(c.bgImage)), d.cards[0].bgImage.slice(0, 48))
    check(`${tag} 5/5 渐变不拦截点击`, d.cards.every((c) => c.pointerEvents === 'none'))
    check(`${tag} 5/5 标题在渐变之上`, d.cards.every((c) => c.titleZ === '2' && c.cardBottom - c.afterH <= c.titleTop))
    const expectFont = tag === '1440' ? '20px' : '17px'
    check(`${tag} 5/5 标题 ${expectFont} / #36A9E1`, d.cards.every((c) => c.titleFont === expectFont && c.titleColor === 'rgb(54, 169, 225)'), d.cards[0].titleFont)
    check(`${tag} 5/5 卡片有真实图片`, d.cards.every((c) => c.hasImg))
    if (tag === '1440') {
      check('1440 渐变 145px', d.cards.every((c) => Math.abs(c.afterH - 145) <= 1), `afterH=${d.cards.map((c) => c.afterH).join(',')}`)
    } else {
      check('390 应用区可横滑（5 卡超宽）', d.gridScrollW > d.gridClientW, `scrollW=${d.gridScrollW} clientW=${d.gridClientW}`)
      check('390 标题完整落在卡片内', d.cards.every((c) => c.titleBottom <= c.cardBottom))
    }

    const band = page.locator('.applications-band').first()
    await band.scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await band.screenshot({ path: `${OUT}/req44-online-${tag}.png` })
    check(`${tag} 无 JS/非 uploads 4xx`, errors.length === 0, errors.slice(0, 3).join(' | '))
    await page.close()
  }
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} ====`)
if (fail) {
  console.log('FAILED: ' + failures.join('; '))
  process.exitCode = 1
}
