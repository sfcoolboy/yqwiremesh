import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const require = createRequire('D:\\Program Files\\codex-tools\\playwright\\')
const { chromium } = require('playwright')

const URL = process.argv[2] || 'https://www.slocable.com.cn/crimp-free-connector-solar-connector-product/'
const OUT_DIR = path.resolve('docs/competitor-ref')
const slug = URL.replace(/\/$/, '').split('/').pop() || 'page'
const OUT_JSON = path.join(OUT_DIR, 'slocable-product-typography-measured-' + slug + '.json')

const VIEWPORTS = [
  { name: '1920', width: 1920, height: 1080 },
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 }
]

const TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'td', 'th', 'strong', 'a', 'blockquote']

function measureScript(tags) {
  const px = (v) => {
    const n = parseFloat(v || '')
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
  }
  const sig = (cs) =>
    [
      `size=${px(cs.fontSize)}`,
      `weight=${cs.fontWeight}`,
      `lh=${cs.lineHeight === 'normal' ? 'normal' : px(cs.lineHeight)}`,
      `family=${cs.fontFamily.split(',')[0].replace(/["']/g, '')}`,
      `color=${cs.color}`,
      `mt=${px(cs.marginTop)}`,
      `mb=${px(cs.marginBottom)}`
    ].join(' ')

  const scope =
    document.querySelector('[class*="detail" i]') ||
    document.querySelector('[class*="content" i]') ||
    document.body

  const result = { scope: scope ? scope.className || scope.tagName : null, tags: {} }
  for (const tag of tags) {
    const buckets = new Map()
    const nodes = Array.from(document.querySelectorAll(tag))
    for (const el of nodes) {
      if (!el.textContent || !el.textContent.trim()) continue
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue
      const key = sig(cs)
      const bucket = buckets.get(key) || { count: 0, samples: [] }
      bucket.count += 1
      if (bucket.samples.length < 3) {
        bucket.samples.push(el.textContent.trim().replace(/\s+/g, ' ').slice(0, 48))
      }
      buckets.set(key, bucket)
    }
    result.tags[tag] = Array.from(buckets.entries())
      .map(([key, v]) => ({ style: key, count: v.count, samples: v.samples }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
  }
  return result
}

const browser = await chromium.launch({
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*']
})
const report = { url: URL, measuredAt: new Date().toISOString(), viewports: {} }

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({
    viewport: { width: vp.width, height: vp.height },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  })
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(5000)
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 60))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(600)
  report.viewports[vp.name] = await page.evaluate(measureScript, TAGS)
  await page.close()
}

mkdirSync(OUT_DIR, { recursive: true })
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2), 'utf8')

for (const [vp, data] of Object.entries(report.viewports)) {
  console.log(`\n===== viewport ${vp} =====`)
  for (const tag of TAGS) {
    const list = data.tags[tag] || []
    if (!list.length) continue
    console.log(`[${tag}] top=${list[0].count}`)
    for (const item of list) {
      console.log(`  ${item.style} | n=${item.count} | ${item.samples[0] || ''}`)
    }
  }
}
console.log(`\nJSON: ${OUT_JSON}`)
await browser.close()

