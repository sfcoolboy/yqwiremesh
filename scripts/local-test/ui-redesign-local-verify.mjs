import { createRequire } from 'module'
import { mkdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5173'
const SHOT = 'scripts/local-test/ui-redesign-shots'
mkdirSync(SHOT, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
})

const routes = [
  '/',
  '/products',
  '/products/steel-grating',
  '/products/steel-grating/hot-dip-galvanized-steel-grating',
  '/news',
  '/news/yq-new-galvanizing-line',
  '/about',
  '/factory',
]
let failures = 0

for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('/api/visits/log')) errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push('PAGEERROR ' + err.message))

  for (const path of routes) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    const metrics = await page.evaluate(() => ({
      h1: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      title: document.querySelector('h1')?.textContent?.trim() || '',
      navLinks: document.querySelectorAll('.drawer-nav a').length,
      footerCols: document.querySelectorAll('.footer-col').length,
    }))
    const ok = metrics.h1 === 1 && metrics.overflow <= 1
    if (!ok) failures += 1
    console.log(
      `${ok ? 'PASS' : 'FAIL'} ${width} ${path} h1=${metrics.h1} overflow=${metrics.overflow} footerCols=${metrics.footerCols} title="${metrics.title}"`
    )
    const name = path === '/' ? 'home' : path.replace(/\//g, '')
    await page.screenshot({ path: `${SHOT}/${name}-${width}.png`, fullPage: true })

    if (path === '/' && width > 900) {
      const navLinks = page.locator('.main-nav .nav-link')
      const trigger = page.locator('.nav-item', { hasText: 'Cable' }).locator('.nav-link')
      const drop = page.locator('.mega-panel')
      const triggerCount = await trigger.count()
      const navCount = await navLinks.count()
      if (navCount !== 4) { failures += 1; console.log('FAIL primary nav item count=' + navCount) }
      if (triggerCount === 0) {
        failures += 1
        console.log('FAIL desktop nav dropdown trigger missing')
      } else {
        await trigger.hover()
        await page.waitForTimeout(300)
        const visible = await drop.isVisible()
        if (!visible) failures += 1
        console.log(`${visible ? 'PASS' : 'FAIL'} desktop nav hover dropdown visible=${visible}`)
        await page.screenshot({ path: `${SHOT}/home-nav-hover-${width}.png`, fullPage: false })
      }
    }
  }
  if (errors.length) {
    failures += 1
    console.log(`CONSOLE ERRORS ${width}: ${errors.slice(0, 5).join(' | ')}`)
  } else {
    console.log(`CONSOLE CLEAN ${width}`)
  }
  await page.close()
}

await browser.close()
console.log(failures === 0 ? '==== 鍏ㄩ儴閫氳繃 ====' : `==== ${failures} 椤瑰け璐?====`)
process.exit(failures === 0 ? 0 : 1)

