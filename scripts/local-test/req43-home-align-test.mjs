import { createRequire } from 'node:module'

const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.SITE_BASE || 'http://localhost:5173'
const API = process.env.API_BASE || 'http://localhost:8082'
const USER = process.env.ADMIN_USER || 'admin'
const PASS = process.env.ADMIN_PASS || 'admin123'

let pass = 0
let fail = 0
const failures = []
function check(name, ok, extra = '') {
  if (ok) {
    pass++
    console.log(`PASS ${name} ${extra}`)
  } else {
    fail++
    failures.push(name + (extra ? ' ' + extra : ''))
    console.log(`FAIL ${name} ${extra}`)
  }
}

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(UI + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)

  const app = await page.evaluate(() => {
    const r = (el) => {
      const b = el.getBoundingClientRect()
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
    }
    const band = document.querySelector('.applications-band')
    const cards = [...document.querySelectorAll('.application-card')]
    const grid = document.querySelector('.application-grid')
    const first = cards[0]
    const second = cards[1]
    return {
      band: r(band),
      cards: cards.map(r),
      gap: second ? Math.round(second.getBoundingClientRect().left - first.getBoundingClientRect().right) : -1,
      scrollW: grid.scrollWidth,
      clientW: grid.clientWidth,
      arrows: document.querySelectorAll('.application-swiper, .swiper-arrow').length,
      title: (() => {
        const el = document.querySelector('.application-card h3')
        const c = getComputedStyle(el)
        return { size: c.fontSize, color: c.color, weight: c.fontWeight, padding: c.padding, bottom: c.bottom }
      })(),
    }
  })

  check('A1 行业应用满宽 1440', app.band.w === 1440 && app.band.x === 0, JSON.stringify(app.band))
  check('A2 5 张全部显示', app.cards.length === 5 && app.cards[4].x + app.cards[4].w === 1440, JSON.stringify(app.cards.map((c) => [c.x, c.w])))
  check('A3 单卡 268×381', app.cards.every((c) => c.w === 268 && c.h === 381), JSON.stringify([app.cards[0].w, app.cards[0].h]))
  check('A4 卡片间距 25', app.gap === 25, String(app.gap))
  check('A5 无横向滚动/无箭头', app.scrollW === app.clientW && app.arrows === 0, JSON.stringify([app.scrollW, app.clientW, app.arrows]))
  check('A6 标题样式 20/#36A9E1/500/padding25px 8%', app.title.size === '20px' && app.title.color === 'rgb(54, 169, 225)' && app.title.weight === '500' && app.title.padding.startsWith('25px') && Math.abs(parseFloat(app.title.padding.split(' ')[1]) - 21.44) < 1, JSON.stringify(app.title))

  const about = await page.evaluate(() => {
    const r = (el) => {
      const b = el.getBoundingClientRect()
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
    }
    const inner = document.querySelector('.about-inner')
    const copy = document.querySelector('.about-copy')
    const title = document.querySelector('.about-title')
    const sub = document.querySelector('.about-sub')
    const p = document.querySelector('.about-copy p')
    const btn = document.querySelector('.about-btn')
    const c = (el) => getComputedStyle(el)
    const before = getComputedStyle(inner, '::before')
    return {
      inner: r(inner),
      copy: r(copy),
      title: r(title),
      titleStyle: { size: c(title).fontSize, lh: c(title).lineHeight, color: c(title).color },
      sub: r(sub),
      subStyle: { size: c(sub).fontSize, lh: c(sub).lineHeight },
      p: r(p),
      pStyle: { size: c(p).fontSize, lh: c(p).lineHeight, color: c(p).color, margin: c(p).margin },
      btn: r(btn),
      btnStyle: { size: c(btn).fontSize, lh: c(btn).lineHeight, radius: c(btn).borderRadius },
      bg: { pos: c(inner).backgroundPosition, size: c(inner).backgroundSize },
      gradient: before.backgroundImage,
      gradientPos: before.position,
    }
  })

  check('B1 About 容器 1200×980', about.inner.w === 1200 && about.inner.h === 980 && about.inner.x === 120, JSON.stringify(about.inner))
  check('B2 文字区 576 且撑满高度', about.copy.w === 576 && about.copy.h === 980, JSON.stringify(about.copy))
  check('B3 主标题 64/70.4/#36A9E1', about.titleStyle.size === '64px' && about.titleStyle.lh === '70.4px' && about.titleStyle.color === 'rgb(54, 169, 225)', JSON.stringify(about.titleStyle))
  check('B4 副标题 24/26.4', about.subStyle.size === '24px' && about.subStyle.lh === '26.4px', JSON.stringify(about.subStyle))
  check('B5 正文 21/31.5/#333/40-60', about.pStyle.size === '21px' && about.pStyle.lh === '31.5px' && about.pStyle.color === 'rgb(51, 51, 51)' && about.pStyle.margin === '40px 0px 60px', JSON.stringify(about.pStyle))
  check('B6 按钮 255×57/21/600/直角', about.btn.w === 255 && about.btn.h === 57 && about.btnStyle.size === '21px' && about.btnStyle.lh === '55px' && about.btnStyle.radius === '0px', JSON.stringify({ rect: about.btn, style: about.btnStyle }))
  check('B7 背景 cover + left top', (about.bg.pos === '0% 0%' || about.bg.pos === '0px 0px') && about.bg.size === 'cover', JSON.stringify(about.bg))
  check('B8 全块渐变覆盖', about.gradientPos === 'absolute' && about.gradient.includes('linear-gradient') && about.gradient.includes('62%'), about.gradient)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const mobile = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.application-card')].slice(0, 2)
    const b = cards.map((el) => {
      const r = el.getBoundingClientRect()
      return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height) }
    })
    return { cards: b, gap: Math.round(cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().right) }
  })
  check('C1 移动端单卡 390×555，间距 12', mobile.cards[0].w === 390 && Math.abs(mobile.cards[0].h - 555) <= 2 && mobile.gap === 12, JSON.stringify(mobile))

  const admin = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await admin.goto(UI + '/admin/login', { waitUntil: 'load' })
  await admin.fill('input[type=text]', USER)
  await admin.fill('input[type=password]', PASS)
  await admin.keyboard.press('Enter')
  await admin.waitForTimeout(2200)
  await admin.goto(UI + '/admin/inquiries', { waitUntil: 'load' })
  await admin.waitForTimeout(1600)

  const dock = await admin.evaluate(() => {
    const d = document.querySelector('.hscroll-dock')
    if (!d) return null
    const t = document.querySelector('.hscroll-track')
    const th = document.querySelector('.hscroll-thumb')
    const w = document.querySelector('.a-table-wrap')
    const rd = d.getBoundingClientRect()
    return {
      h: Math.round(rd.height),
      bottom: Math.round(rd.bottom),
      vh: window.innerHeight,
      trackW: Math.round(t.getBoundingClientRect().width),
      thumbW: Math.round(th.getBoundingClientRect().width),
      overflow: w.scrollWidth > w.clientWidth,
    }
  })
  check('D1 吸底滚动条存在且高 18', !!dock && dock.h === 18, JSON.stringify(dock))
  check('D2 固定在视口底部', !!dock && dock.bottom === dock.vh, dock ? `${dock.bottom}/${dock.vh}` : '')

  await admin.evaluate(() => { document.querySelector('.a-content').scrollTop = 99999 })
  await admin.waitForTimeout(250)
  const afterScroll = await admin.evaluate(() => {
    const d = document.querySelector('.hscroll-dock')
    const r = d?.getBoundingClientRect()
    return { exists: !!d, bottom: r ? Math.round(r.bottom) : null, vh: window.innerHeight }
  })
  check('D3 页面滚动后仍吸底', afterScroll.exists && afterScroll.bottom === afterScroll.vh, JSON.stringify(afterScroll))

  const box = await admin.locator('.hscroll-thumb').boundingBox()
  const before = await admin.evaluate(() => document.querySelector('.a-table-wrap').scrollLeft)
  if (box) {
    await admin.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await admin.mouse.down()
    await admin.mouse.move(box.x + box.width / 2 + 200, box.y + box.height / 2, { steps: 10 })
    await admin.mouse.up()
  }
  await admin.waitForTimeout(250)
  const after = await admin.evaluate(() => document.querySelector('.a-table-wrap').scrollLeft)
  check('D4 拖动滑块联动表格', before === 0 && after > 0, `${before} -> ${after}`)

  await admin.evaluate(() => { document.querySelector('.a-table-wrap').scrollLeft = 0 })
  await admin.waitForTimeout(200)
  const thumbLeftBefore = await admin.evaluate(() => Math.round(document.querySelector('.hscroll-thumb').getBoundingClientRect().x))
  await admin.evaluate(() => { document.querySelector('.a-table-wrap').scrollLeft = 300 })
  await admin.waitForTimeout(200)
  const thumbLeftAfter = await admin.evaluate(() => Math.round(document.querySelector('.hscroll-thumb').getBoundingClientRect().x))
  check('D5 表格滚动联动滑块', thumbLeftAfter > thumbLeftBefore, `${thumbLeftBefore} -> ${thumbLeftAfter}`)
} finally {
  await browser.close()
}

console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`)
if (fail) {
  console.log('失败项: ' + failures.join('; '))
  process.exit(1)
}
