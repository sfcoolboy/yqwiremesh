import { createRequire } from 'module'
import { mkdirSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const UI = process.env.REQ38_UI || 'http://localhost:5173'
const API = process.env.REQ38_API || 'http://localhost:8082'
const SHOT = 'scripts/local-test/ui-redesign-shots'
mkdirSync(SHOT, { recursive: true })

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS ${name}`) }
  else { failed++; console.log(`FAIL ${name} ${detail}`) }
}

async function apiJson(path) {
  const res = await fetch(API + path)
  if (!res.ok) throw new Error(`${path} -> ${res.status}`)
  return res.json()
}

const homeNews = await apiJson('/api/public/home-news')
check('public home-news returns 3-4 slots', homeNews.length >= 3 && homeNews.length <= 4, 'len=' + homeNews.length)
check('public home-news slots carry 3-4 images', homeNews.every((slot) => slot.images.length >= 3 && slot.images.length <= 4))

const browser = await chromium.launch({
  executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  headless: true,
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
})

try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(20000)
    const errors = []
    const badResponses = []
    // 非 5173 端口调试时后端 CORS 白名单不含当前源，/api/visits/log 会 403，属环境差异不计入失败
    const isEnvNoise = (text) => text.includes('/api/visits/log') || text.includes('status of 403')
    page.on('console', (message) => {
      if (message.type() === 'error' && !isEnvNoise(message.text())) errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push('PAGEERROR ' + error.message))
    page.on('response', (response) => {
      if (response.status() >= 400 && !response.url().includes('/api/visits/log')) {
        badResponses.push(response.status() + ' ' + response.url())
      }
    })

    await page.goto(UI + '/', { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)

    const metrics = await page.evaluate(() => {
      const has = (selector) => document.querySelectorAll(selector).length
      return {
        h1: has('h1'),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        hero: has('.hero'),
        stats: has('.stats-band .stat-card'),
        featured: has('.featured-band .featured-card'),
        applications: has('.applications-band .application-card'),
        about: has('.about-band'),
        news: has('.news-band'),
        newsTabs: has('.home-news-tabs .tab-button'),
        newsImages: has('.home-news-tabs .news-image img'),
        factory: has('.factory-band .factory-card'),
        subscribe: has('.subscribe-band'),
        socials: has('.subscribe-band .social-link'),
        footerCols: has('.footer-col'),
        statsText: Array.from(document.querySelectorAll('.stat-card strong')).map((node) => node.textContent.trim()).join(','),
        headingUnderline: getComputedStyle(document.querySelector('.news-band .section-heading h2'), '::after').width,
      }
    })

    check(`${width} single h1`, metrics.h1 === 1, 'h1=' + metrics.h1)
    check(`${width} no horizontal overflow`, metrics.overflow <= 1, 'overflow=' + metrics.overflow)
    check(`${width} hero present`, metrics.hero === 1)
    check(`${width} stats has 4 cards`, metrics.stats === 4, 'cards=' + metrics.stats)
    check(`${width} stats default 19+/12h/150+/50GW`, metrics.statsText === '19+,12h,150+,50GW', metrics.statsText)
    check(`${width} featured has 3 cards`, metrics.featured === 3, 'cards=' + metrics.featured)
    check(`${width} applications has 5 cards`, metrics.applications === 5, 'cards=' + metrics.applications)
    check(`${width} about band present`, metrics.about === 1)
    check(`${width} news band present`, metrics.news === 1)
    check(`${width} news tabs >= 3`, metrics.newsTabs >= 3, 'tabs=' + metrics.newsTabs)
    check(`${width} news tab images rendered`, metrics.newsImages >= 3, 'images=' + metrics.newsImages)
    check(`${width} factory band present`, metrics.factory >= 1)
    check(`${width} subscribe band present`, metrics.subscribe === 1)
    check(`${width} subscribe socials rendered`, metrics.socials >= 3, 'socials=' + metrics.socials)
    check(`${width} footer has 4 columns`, metrics.footerCols === 4, 'cols=' + metrics.footerCols)
    check(`${width} news heading has blue underline`, metrics.headingUnderline !== '0px', metrics.headingUnderline)

    await page.locator('.news-band').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    const imagesLoaded = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('.home-news-tabs .news-image img'))
      return { total: imgs.length, loaded: imgs.filter((img) => img.complete && img.naturalWidth > 0).length }
    })
    check(`${width} news images loaded`, imagesLoaded.loaded === imagesLoaded.total, `${imagesLoaded.loaded}/${imagesLoaded.total}`)

    const tabs = page.locator('.home-news-tabs .tab-button')
    const firstTitle = await tabs.nth(0).innerText()
    const secondImageSrc = await page.locator('.home-news-tabs .news-image img').nth(0).getAttribute('src')
    await tabs.nth(1).click()
    await page.waitForTimeout(400)
    const activeTitle = await tabs.nth(1).innerText()
    const switchedSrc = await page.locator('.home-news-tabs .news-image img').nth(0).getAttribute('src')
    check(`${width} tab click switches active tab`, activeTitle === (await tabs.nth(1).innerText()) && !(await tabs.nth(0).evaluate((node) => node.classList.contains('active'))), firstTitle)
    check(`${width} tab click switches images`, switchedSrc !== secondImageSrc, `${secondImageSrc} -> ${switchedSrc}`)

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${SHOT}/req38-home-${width}.png`, fullPage: true })
    check(`${width} console clean`, errors.length === 0, errors.slice(0, 3).join(' | '))
    check(`${width} no failed requests`, badResponses.length === 0, badResponses.slice(0, 5).join(' | '))
    await page.close()
  }
} finally {
  await browser.close()
}

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
