import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}
const near = (actual, expected, tol = 1) => Math.abs(Number(actual) - Number(expected)) <= tol
const ORANGE = 'rgb(255, 144, 85)'
const WHITE = 'rgb(255, 255, 255)'

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })

async function openAndPrepare(width) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } })
  const jsErrors = []
  page.on('pageerror', (e) => jsErrors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })
  await page.goto(BASE + '/about', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#about-vision', { timeout: 20000 })
  await page.waitForFunction(() => document.fonts && document.fonts.status === 'loaded', { timeout: 15000 }).catch(() => {})
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    const total = document.documentElement.scrollHeight
    for (let y = 0; y <= total; y += 600) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    const strength = document.getElementById('about-strength')
    if (strength) { strength.scrollIntoView(); await new Promise((r) => setTimeout(r, 700)) }
    const strip = document.querySelector('.about-strength-list')
    if (strip && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = strip.scrollWidth
      await new Promise((r) => setTimeout(r, 700))
      strip.scrollLeft = 0
      await new Promise((r) => setTimeout(r, 400))
    }
    const cert = document.getElementById('about-certifications')
    if (cert) { cert.scrollIntoView(); await new Promise((r) => setTimeout(r, 900)) }
    window.scrollTo(0, 0)
    await new Promise((r) => setTimeout(r, 700))
  })
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0), { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(500)
  return { page, jsErrors }
}

const measureExpr = () => {
  const pick = (sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const absTop = r.top + window.scrollY
    return {
      rect: { x: +r.x.toFixed(1), y: +absTop.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
      ff: s.fontFamily, fw: s.fontWeight, fs: s.fontSize, lh: s.lineHeight, color: s.color,
      bg: s.backgroundColor, padT: s.paddingTop, padR: s.paddingRight, padB: s.paddingBottom, padL: s.paddingLeft,
      mt: s.marginTop, mb: s.marginBottom, ta: s.textAlign, disp: s.display, fd: s.flexDirection,
      bdr: s.borderRadius, op: s.opacity, bgImg: s.backgroundImage, gap: s.gap,
    }
  }
  const rects = (sel) => Array.from(document.querySelectorAll(sel)).map((el) => { const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +(r.top + window.scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })
  return {
    fonts: {
      check600: document.fonts.check('600 42px MontserratDetail'),
      check500: document.fonts.check('500 21px MontserratDetail'),
      check400: document.fonts.check('400 18px MontserratDetail'),
    },
    h1Count: document.querySelectorAll('h1').length,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    brokenImages: Array.from(document.images).filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.getAttribute('src')),
    stylesheets: Array.from(document.styleSheets).length,
    sectionOrder: ['about-counter', 'about-vision', 'about-brand', 'about-strength', 'about-capabilities', 'about-certifications'].map((id) => ({ id, top: +(document.getElementById(id)?.getBoundingClientRect().top + window.scrollY || 0).toFixed(1) })),
    banner: pick('.about-banner'),
    container: pick('.about-counter .about-container'),
    crumb: pick('.about-crumb ol'), crumbLink: pick('.about-crumb a'), crumbCurrent: pick('.about-crumb .current'),
    counterBox: pick('.about-counter'), counterContent: pick('.about-counter-content'), counterTitle: pick('.about-counter .about-title'), counterSub: pick('.about-counter-sub'), counterList: pick('.about-counter-list'), counterNum: pick('.about-counter-num'), counterLabel: pick('.about-counter-label'), counterItems: rects('.about-counter-list li'),
    visionBox: pick('.about-vision'), visionBoxBefore: (() => { const el = document.querySelector('.about-vision'); if (!el) return null; const s = getComputedStyle(el, '::before'); return { bgImg: s.backgroundImage, content: s.content } })(), visionInner: pick('.about-vision-inner'), visionImages: rects('.about-vision-images li'), visionImagesBox: pick('.about-vision-images'), visionContent: pick('.about-vision-content'), visionTitle: pick('.about-vision .about-title'), visionList: pick('.about-vision-list'), visionItems: rects('.about-vision-list li'), visionH3: pick('.about-vision-list h3'), visionP: pick('.about-vision-list p'), ctaCount: document.querySelectorAll('#about-cta').length, subscribePresent: document.body.innerText.includes('Subscribe to Our Newsletter'),
    brandBox: pick('.about-brand'), brandContent: pick('.about-brand-content'), brandTitle: pick('.about-brand .about-title'), brandP: pick('.about-brand-content p'),
    strengthBox: pick('.about-strength'), strengthTitle: pick('.about-strength .about-title'), strengthDesc: pick('.about-strength-desc'), strengthList: pick('.about-strength-list'), strengthItems: rects('.about-strength-list li'), strengthImg: pick('.about-strength-img'), strengthH3: pick('.about-strength-list h3'),
    capBox: pick('.about-capabilities'), capContent: pick('.about-cap-content'), capTitle: pick('.about-capabilities .about-title'), capList: pick('.about-cap-list'), capItems: rects('.about-cap-list li'), capLi: pick('.about-cap-list li'), capDesc: pick('.about-cap-desc'),
    certBox: pick('.about-cert'), certInner: pick('.about-cert-inner'), certLeft: pick('.about-cert-left'), certLeftImg: pick('.about-cert-left img'), certRight: pick('.about-cert-right'), certTitle: pick('.about-cert .about-title'), certList: pick('.about-cert-list'), certLi: pick('.about-cert-list li'), certLogos: pick('.about-cert-logos'), certLogoItems: rects('.about-cert-logos li'),
    ctaBox: pick('.about-cta'), ctaInner: pick('.about-cta-inner'), ctaContent: pick('.about-cta-content'), ctaTitle: pick('.about-cta-title'), ctaDesc: pick('.about-cta-desc'), ctaBtn: pick('.about-cta-btn'),
    strengthScroll: (() => { const el = document.querySelector('.about-strength-list'); return el ? { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth } : null })(),
  }
}

async function shootSections(page, width) {
  for (const id of ['about-counter', 'about-vision', 'about-brand', 'about-strength', 'about-capabilities', 'about-certifications']) {
    const loc = page.locator('#' + id)
    await loc.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    await loc.screenshot({ path: `docs/ours-ref/about-after-${width}-${id.replace('about-', '')}.png` })
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
  await page.screenshot({ path: `docs/ours-ref/about-after-${width}-full.png`, fullPage: true })
  await page.screenshot({ path: `docs/ours-ref/about-after-${width}-top.png` })
}

try {
  // ================= 1440 =================
  {
    const width = 1440
    const { page, jsErrors } = await openAndPrepare(width)
    const d = await page.evaluate(measureExpr)
    check('1440 字体加载 600/500/400 均为 MontserratDetail', d.fonts.check600 && d.fonts.check500 && d.fonts.check400, JSON.stringify(d.fonts))
    check('1440 样式表 ≥4', d.stylesheets >= 4, String(d.stylesheets))
    check('1440 H1 恰好 1 个', d.h1Count === 1, String(d.h1Count))
    check('1440 无横向溢出', d.overflow <= 1, String(d.overflow))
    check('1440 图片全部加载成功', d.brokenImages.length === 0, d.brokenImages.join(','))
    const order = d.sectionOrder.map((x) => x.id)
    const sortedTops = d.sectionOrder.map((x) => x.top)
    check('1440 区块顺序正确', sortedTops.every((v, i) => i === 0 || v > sortedTops[i - 1]), order.join(' > '))

    check('1440 Banner 高 300', near(d.banner.rect.h, 300), String(d.banner.rect.h))
    check('1440 面包屑高 60/字号18/行高38/字重400', near(d.crumb.rect.h, 60) && d.crumb.fs === '18px' && d.crumb.lh === '38px' && d.crumb.fw === '400', JSON.stringify({ h: d.crumb.rect.h, fs: d.crumb.fs, lh: d.crumb.lh, fw: d.crumb.fw }))
    check('1440 面包屑颜色 #202020 当前项 #FF9055', d.crumbLink.color === 'rgb(32, 32, 32)' && d.crumbCurrent.color === ORANGE, `${d.crumbLink.color} / ${d.crumbCurrent.color}`)
    check('1440 面包屑字体 MontserratDetail', d.crumb.ff.startsWith('MontserratDetail'), d.crumb.ff)

    check('1440 容器 x=120 w=1200', near(d.container.rect.x, 120) && near(d.container.rect.w, 1200), JSON.stringify(d.container.rect))
    check('1440 Counter 内容宽 720 右对齐 x=600', near(d.counterContent.rect.w, 720) && near(d.counterContent.rect.x, 600), JSON.stringify(d.counterContent.rect))
    check('1440 Counter 整节高 521.4', near(d.counterBox.rect.h, 521.4, 3), String(d.counterBox.rect.h))
    check('1440 Counter padding 80 0 100', d.counterBox.padT === '80px' && d.counterBox.padB === '100px')
    check('1440 区块标题 42/50.4 600 #FF9055 MontserratDetail', d.counterTitle.fs === '42px' && d.counterTitle.lh === '50.4px' && d.counterTitle.fw === '600' && d.counterTitle.color === ORANGE && d.counterTitle.ff.startsWith('MontserratDetail'), JSON.stringify({ fs: d.counterTitle.fs, lh: d.counterTitle.lh, fw: d.counterTitle.fw, color: d.counterTitle.color, ff: d.counterTitle.ff }))
    check('1440 Counter 副标 24/36 500 白', d.counterSub.fs === '24px' && d.counterSub.lh === '36px' && d.counterSub.fw === '500' && d.counterSub.color === WHITE, JSON.stringify({ fs: d.counterSub.fs, lh: d.counterSub.lh, fw: d.counterSub.fw }))
    check('1440 Counter 胶囊 32/44 600 白字橙底 radius 0 10', d.counterNum.fs === '32px' && d.counterNum.lh === '44px' && d.counterNum.fw === '600' && d.counterNum.color === WHITE && d.counterNum.bg === ORANGE && d.counterNum.bdr === '0px 10px' && near(d.counterNum.rect.h, 44), JSON.stringify({ fs: d.counterNum.fs, lh: d.counterNum.lh, fw: d.counterNum.fw, bg: d.counterNum.bg, bdr: d.counterNum.bdr, h: d.counterNum.rect.h }))
    check('1440 Counter 标签 24 500 白', d.counterLabel.fs === '24px' && d.counterLabel.fw === '500' && d.counterLabel.color === WHITE, JSON.stringify({ fs: d.counterLabel.fs, fw: d.counterLabel.fw }))
    check('1440 Counter 4 行高 44 间距 11', d.counterItems.length === 4 && d.counterItems.every((r) => near(r.h, 44)) && near(d.counterItems[1].y - d.counterItems[0].y - d.counterItems[0].h, 11), JSON.stringify(d.counterItems))

    check('1440 Vision padding 120 0', d.visionBox.padT === '120px' && d.visionBox.padB === '120px', JSON.stringify({ t: d.visionBox.padT, b: d.visionBox.padB }))
    check('1440 Vision 背景深蓝且有深色遮罩', d.visionBox.bg === 'rgb(10, 63, 117)' && d.visionBoxBefore && d.visionBoxBefore.content !== 'none' && d.visionBoxBefore.bgImg.includes('gradient'), JSON.stringify({ bg: d.visionBox.bg, before: d.visionBoxBefore }))
    check('1440 Vision 左侧 4 张圆角图 2×2 加载成功', d.visionImages.length === 4 && near(d.visionImages[0].y, d.visionImages[1].y, 1) && d.visionImages[2].y > d.visionImages[0].y + 10 && near(d.visionImages[0].x, d.visionImages[2].x, 1) && d.visionImages[1].x > d.visionImages[0].x + 10, JSON.stringify(d.visionImages))
    const visionImgSpan = await page.evaluate(() => { const li = document.querySelector('.about-vision-images li'); const img = li?.querySelector('img'); return { radius: li ? getComputedStyle(li).borderTopLeftRadius : '', imgOk: Boolean(img && img.complete && img.naturalWidth > 0) } })
    check('1440 Vision 圆角图 radius 18px 且图片加载', visionImgSpan.radius === '18px' && visionImgSpan.imgOk, JSON.stringify(visionImgSpan))
    check('1440 Vision 图在左文在右', d.visionImagesBox.rect.x < d.visionContent.rect.x && d.visionImagesBox.rect.x + d.visionImagesBox.rect.w <= d.visionContent.rect.x && d.visionContent.rect.x + d.visionContent.rect.w <= 1320, JSON.stringify({ imgBox: d.visionImagesBox.rect, content: d.visionContent.rect }))
    check('1440 Vision 2 卡各宽 288 padding 10', d.visionItems.length === 2 && d.visionItems.every((r) => near(r.w, 288, 1)) && near(parseFloat(d.visionItems[0].w), 288, 1), JSON.stringify(d.visionItems))
    check('1440 Vision 列表 mt50', d.visionList.mt === '50px', d.visionList.mt)
    check('1440 Vision h3 26/39 600 白', d.visionH3.fs === '26px' && d.visionH3.lh === '39px' && d.visionH3.fw === '600' && d.visionH3.color === WHITE, JSON.stringify({ fs: d.visionH3.fs, lh: d.visionH3.lh, fw: d.visionH3.fw }))
    check('1440 Vision p 21/31.5 500 白 mt24', d.visionP.fs === '21px' && d.visionP.lh === '31.5px' && d.visionP.fw === '500' && d.visionP.color === WHITE && d.visionP.mt === '24px', JSON.stringify({ fs: d.visionP.fs, lh: d.visionP.lh, fw: d.visionP.fw, mt: d.visionP.mt }))

    check('1440 Brand padding 220 0', d.brandBox.padT === '220px' && d.brandBox.padB === '220px')
    check('1440 Brand 内容宽 580 左对齐 x=120', near(d.brandContent.rect.w, 580) && near(d.brandContent.rect.x, 120), JSON.stringify(d.brandContent.rect))
    check('1440 Brand p 21/31.5 500 白 mt40', d.brandP.fs === '21px' && d.brandP.lh === '31.5px' && d.brandP.fw === '500' && d.brandP.color === WHITE && d.brandP.mt === '40px', JSON.stringify({ fs: d.brandP.fs, lh: d.brandP.lh, fw: d.brandP.fw, mt: d.brandP.mt }))

    check('1440 Strength padding 80 0', d.strengthBox.padT === '80px' && d.strengthBox.padB === '80px')
    check('1440 Strength 标题居中', d.strengthTitle.ta === 'center', d.strengthTitle.ta)
    check('1440 Strength 描述 21/31.5 500 白居中', d.strengthDesc.fs === '21px' && d.strengthDesc.lh === '31.5px' && d.strengthDesc.fw === '500' && d.strengthDesc.color === WHITE && d.strengthDesc.ta === 'center', JSON.stringify({ fs: d.strengthDesc.fs, lh: d.strengthDesc.lh, fw: d.strengthDesc.fw, ta: d.strengthDesc.ta }))
    check('1440 Strength 4 列每列 277.5 间距 30', d.strengthItems.length === 4 && d.strengthItems.every((r) => near(r.w, 277.5)) && near(d.strengthItems[1].x - d.strengthItems[0].x - d.strengthItems[0].w, 30), JSON.stringify(d.strengthItems.map((r) => ({ x: r.x, w: r.w }))))
    check('1440 Strength 图比例 1.08:1（高≈256.3）', near(d.strengthImg.rect.w, 277.5) && near(d.strengthImg.rect.h, 256.3, 1.5), JSON.stringify(d.strengthImg.rect))
    check('1440 Strength 卡片标题 21/31.5 600 白居中 padding 15 0', d.strengthH3.fs === '21px' && d.strengthH3.lh === '31.5px' && d.strengthH3.fw === '600' && d.strengthH3.color === WHITE && d.strengthH3.ta === 'center' && d.strengthH3.padT === '15px' && d.strengthH3.padB === '15px', JSON.stringify({ fs: d.strengthH3.fs, lh: d.strengthH3.lh, fw: d.strengthH3.fw, ta: d.strengthH3.ta, padT: d.strengthH3.padT }))

    check('1440 Capabilities padding 100 0', d.capBox.padT === '100px' && d.capBox.padB === '100px')
    check('1440 Capabilities 内容最大 760', near(d.capContent.rect.w, 760), String(d.capContent.rect.w))
    check('1440 Capabilities 两列每列 364.8 x=120/515.2', d.capItems.length === 10 && near(d.capItems[0].w, 364.8) && near(d.capItems[0].x, 120) && near(d.capItems[1].x, 515.2) && near(d.capItems[1].w, 364.8), JSON.stringify(d.capItems.slice(0, 2)))
    check('1440 Capabilities 条目 21/31.5 600 白 padding 7 0', d.capLi.fs === '21px' && d.capLi.lh === '31.5px' && d.capLi.fw === '600' && d.capLi.color === WHITE && d.capLi.padT === '7px' && d.capLi.padB === '7px', JSON.stringify({ fs: d.capLi.fs, lh: d.capLi.lh, fw: d.capLi.fw, padT: d.capLi.padT }))
    check('1440 Capabilities 描述 21/31.5 500 白 mt50', d.capDesc.fs === '21px' && d.capDesc.lh === '31.5px' && d.capDesc.fw === '500' && d.capDesc.color === WHITE && d.capDesc.mt === '50px', JSON.stringify({ fs: d.capDesc.fs, lh: d.capDesc.lh, fw: d.capDesc.fw, mt: d.capDesc.mt }))

    check('1440 Certifications padding 100 0', d.certBox.padT === '100px' && d.certBox.padB === '100px')
    check('1440 Certifications 左右各 576', near(d.certLeft.rect.w, 576) && near(d.certRight.rect.w, 576) && near(d.certLeft.rect.x, 120) && near(d.certRight.rect.x, 744), JSON.stringify({ left: d.certLeft.rect, right: d.certRight.rect }))
    check('1440 Certifications 左图 576×553', near(d.certLeftImg.rect.w, 576) && near(d.certLeftImg.rect.h, 553), JSON.stringify(d.certLeftImg.rect))
    check('1440 Certifications 成就 21/31.5 500 黑 opacity .8', d.certLi.fs === '21px' && d.certLi.lh === '31.5px' && d.certLi.fw === '500' && d.certLi.color === 'rgb(0, 0, 0)' && d.certLi.op === '0.8', JSON.stringify({ fs: d.certLi.fs, lh: d.certLi.lh, fw: d.certLi.fw, color: d.certLi.color, op: d.certLi.op }))
    check('1440 Certifications Logo 95×95', d.certLogoItems.length === 1 && near(d.certLogoItems[0].w, 95) && near(d.certLogoItems[0].h, 95), JSON.stringify(d.certLogoItems))

    check('1440 CTA 区块已移除', d.ctaCount === 0 && !(await page.locator('body').innerText()).includes('Ready to discuss your project?'), String(d.ctaCount))
    check('1440 页脚 Subscribe 仍存在', d.subscribePresent)
    // Strength hover zoom
    await page.locator('.about-strength-list li').first().hover()
    await page.waitForTimeout(650)
    const hoverStyle = await page.evaluate(() => { const img = document.querySelector('.about-strength-list li .about-strength-img img'); if (!img) return null; const s = getComputedStyle(img); return { transform: s.transform, transition: s.transition } })
    const hoverScale = hoverStyle && hoverStyle.transform !== 'none' ? Number(hoverStyle.transform.split('(')[1].split(',')[0]) : 1
    await page.mouse.move(5, 5)
    await page.waitForTimeout(650)
    const restTransform = await page.evaluate(() => { const img = document.querySelector('.about-strength-list li .about-strength-img img'); return img ? getComputedStyle(img).transform : null })
    check('1440 Strength hover 图片放大≈1.08 且移出恢复', near(hoverScale, 1.08, 0.03) && hoverStyle.transition.includes('transform') && (restTransform === 'none' || restTransform === 'matrix(1, 0, 0, 1, 0, 0)'), JSON.stringify({ hoverStyle, hoverScale, restTransform }))
    check('1440 全部关键文字字体族为 MontserratDetail', [d.counterTitle, d.counterSub, d.counterNum, d.counterLabel, d.visionH3, d.visionP, d.brandP, d.strengthDesc, d.strengthH3, d.capLi, d.capDesc, d.certLi].every((x) => x && x.ff.startsWith('MontserratDetail')))
    check('1440 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
    await shootSections(page, width)
    await page.close()
  }

  // ================= 1920 =================
  {
    const width = 1920
    const { page, jsErrors } = await openAndPrepare(width)
    const d = await page.evaluate(measureExpr)
    check('1920 字体加载', d.fonts.check600 && d.fonts.check500 && d.fonts.check400)
    check('1920 H1 恰好 1 个', d.h1Count === 1, String(d.h1Count))
    check('1920 无横向溢出', d.overflow <= 1, String(d.overflow))
    check('1920 图片全部加载成功', d.brokenImages.length === 0, d.brokenImages.join(','))
    check('1920 容器 x=228 w=1464', near(d.container.rect.x, 228) && near(d.container.rect.w, 1464), JSON.stringify(d.container.rect))
    check('1920 Counter 内容最大 750 右对齐', near(d.counterContent.rect.w, 750) && near(d.counterContent.rect.x + d.counterContent.rect.w, 228 + 1464), JSON.stringify(d.counterContent.rect))
    check('1920 Brand 宽 580 左对齐 x=228', near(d.brandContent.rect.w, 580) && near(d.brandContent.rect.x, 228), JSON.stringify(d.brandContent.rect))
    check('1920 Strength 4 列', d.strengthItems.length === 4 && near(d.strengthItems[0].x, 228) && d.strengthItems[3].x + d.strengthItems[3].w <= 228 + 1464 + 1, JSON.stringify(d.strengthItems.map((r) => ({ x: r.x, w: r.w }))))
    check('1920 Capabilities 内容 760', near(d.capContent.rect.w, 760) && near(d.capContent.rect.x, 228), JSON.stringify(d.capContent.rect))
    check('1920 CTA 区块已移除', d.ctaCount === 0, String(d.ctaCount))
    check('1920 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
    await shootSections(page, width)
    await page.close()
  }

  // ================= 390 =================
  {
    const width = 390
    const { page, jsErrors } = await openAndPrepare(width)
    const d = await page.evaluate(measureExpr)
    check('390 字体加载', d.fonts.check600 && d.fonts.check500 && d.fonts.check400)
    check('390 H1 恰好 1 个', d.h1Count === 1, String(d.h1Count))
    check('390 无横向溢出', d.overflow <= 1, String(d.overflow))
    check('390 图片全部加载成功', d.brokenImages.length === 0, d.brokenImages.join(','))
    check('390 容器宽≈382.2 x≈3.9', near(d.container.rect.w, 382.2, 0.6) && near(d.container.rect.x, 3.9, 0.6), JSON.stringify(d.container.rect))
    check('390 面包屑字号 15/行高 32/字重 400', d.crumb.fs === '15px' && d.crumb.lh === '32px' && d.crumb.fw === '400', JSON.stringify({ fs: d.crumb.fs, lh: d.crumb.lh, fw: d.crumb.fw }))
    check('390 区块标题 20/24 600 #FF9055', d.counterTitle.fs === '20px' && d.counterTitle.lh === '24px' && d.counterTitle.fw === '600' && d.counterTitle.color === ORANGE, JSON.stringify({ fs: d.counterTitle.fs, lh: d.counterTitle.lh, fw: d.counterTitle.fw }))
    check('390 Counter padding 60 0，副标 16/24 500 白', d.counterBox.padT === '60px' && d.counterBox.padB === '60px' && d.counterSub.fs === '16px' && d.counterSub.lh === '24px' && d.counterSub.fw === '500' && d.counterSub.color === WHITE, JSON.stringify({ pt: d.counterBox.padT, fs: d.counterSub.fs, lh: d.counterSub.lh }))
    check('390 Counter 胶囊与标签同一行', near(d.counterNum.rect.y, d.counterLabel.rect.y, 6) && d.counterNum.fs === '16px' && d.counterLabel.fs === '15px', `${d.counterNum.rect.y}/${d.counterLabel.rect.y}`)
    check('390 Vision padding 100 0', d.visionBox.padT === '100px' && d.visionBox.padB === '100px')
    check('390 Vision 4 张圆角图 2×2 在上、文字在下', d.visionImages.length === 4 && near(d.visionImages[0].y, d.visionImages[1].y, 1) && d.visionImages[2].y > d.visionImages[0].y + 10 && d.visionContent.rect.y > d.visionImagesBox.rect.y + d.visionImagesBox.rect.h, JSON.stringify({ first: d.visionImages[0], second: d.visionImages[2], content: d.visionContent.rect }))
    check('390 Vision 两卡并排各≈191 宽', d.visionItems.length === 2 && d.visionItems.every((r) => near(r.w, 191.1, 1)) && near(d.visionItems[0].y, d.visionItems[1].y, 1), JSON.stringify(d.visionItems.map((r) => ({ x: r.x, y: r.y, w: r.w }))))
    check('390 Vision 正文 16/24 500 白，h3 18/27 600 白', d.visionP.fs === '16px' && d.visionP.lh === '24px' && d.visionP.fw === '500' && d.visionP.color === WHITE && d.visionH3.fs === '18px' && d.visionH3.lh === '27px' && d.visionH3.fw === '600', JSON.stringify({ pFs: d.visionP.fs, pLh: d.visionP.lh, h3Fs: d.visionH3.fs }))
    check('390 Brand 深色半透明底板 padding 40 10', d.brandContent.bg === 'rgba(18, 19, 19, 0.57)' && d.brandContent.padT === '40px' && d.brandContent.padB === '40px' && d.brandContent.padL === '10px' && d.brandContent.padR === '10px', JSON.stringify({ bg: d.brandContent.bg, padT: d.brandContent.padT, padL: d.brandContent.padL }))
    check('390 Brand 正文 16/24 500 白 mt40', d.brandP.fs === '16px' && d.brandP.lh === '24px' && d.brandP.fw === '500' && d.brandP.color === WHITE && d.brandP.mt === '40px', JSON.stringify({ fs: d.brandP.fs, lh: d.brandP.lh, mt: d.brandP.mt }))
    check('390 Strength 横向可滚且首卡宽≈382', d.strengthScroll && d.strengthScroll.scrollWidth > d.strengthScroll.clientWidth + 10 && near(d.strengthItems[0].w, 382.2, 0.8), JSON.stringify({ scroll: d.strengthScroll, w: d.strengthItems[0].w }))
    check('390 Strength 首卡高≈410，标题 18/27 600 白', near(d.strengthItems[0].h, 410, 3) && d.strengthH3.fs === '18px' && d.strengthH3.lh === '27px' && d.strengthH3.fw === '600' && d.strengthH3.color === WHITE, JSON.stringify({ h: d.strengthItems[0].h, fs: d.strengthH3.fs, lh: d.strengthH3.lh }))
    check('390 Strength 描述 16/24 500 白居中', d.strengthDesc.fs === '16px' && d.strengthDesc.lh === '24px' && d.strengthDesc.fw === '500' && d.strengthDesc.color === WHITE && d.strengthDesc.ta === 'center', JSON.stringify({ fs: d.strengthDesc.fs, lh: d.strengthDesc.lh }))
    check('390 Capabilities 单列条目 16/24 600 白', d.capItems.length === 10 && near(d.capItems[0].x, d.capItems[1].x, 0.5) && d.capItems.every((r) => near(r.w, 382.2, 0.6)) && d.capLi.fs === '16px' && d.capLi.lh === '24px' && d.capLi.fw === '600' && d.capLi.color === WHITE, JSON.stringify({ first: d.capItems[0], second: d.capItems[1], fs: d.capLi.fs, lh: d.capLi.lh }))
    check('390 Capabilities 描述 16/24 500 白 mt30', d.capDesc.fs === '16px' && d.capDesc.lh === '24px' && d.capDesc.fw === '500' && d.capDesc.color === WHITE && d.capDesc.mt === '30px', JSON.stringify({ fs: d.capDesc.fs, lh: d.capDesc.lh, mt: d.capDesc.mt }))
    check('390 Certifications 上图下字（纵向）', d.certInner.fd === 'column' && near(d.certLeft.rect.w, 382.2, 0.8) && d.certLeft.rect.y < d.certTitle.rect.y, JSON.stringify({ fd: d.certInner.fd, leftY: d.certLeft.rect.y, titleY: d.certTitle.rect.y }))
    check('390 Certifications 左图≈382×367', near(d.certLeftImg.rect.w, 382.2, 0.8) && near(d.certLeftImg.rect.h, 367.2, 2), JSON.stringify(d.certLeftImg.rect))
    check('390 Certifications 成就 16/24 500 黑 opacity .8', d.certLi.fs === '16px' && d.certLi.lh === '24px' && d.certLi.fw === '500' && d.certLi.color === 'rgb(0, 0, 0)' && d.certLi.op === '0.8', JSON.stringify({ fs: d.certLi.fs, lh: d.certLi.lh, color: d.certLi.color }))
    check('390 Certifications Logo 56×56', d.certLogoItems.length === 1 && near(d.certLogoItems[0].w, 56) && near(d.certLogoItems[0].h, 56), JSON.stringify(d.certLogoItems))
    check('390 CTA 区块已移除', d.ctaCount === 0 && !(await page.locator('body').innerText()).includes('Ready to discuss your project?'), String(d.ctaCount))
    check('390 页脚 Subscribe 仍存在', d.subscribePresent)
    check('390 全部关键文字字体族为 MontserratDetail', [d.crumb, d.counterTitle, d.counterSub, d.counterNum, d.visionH3, d.visionP, d.brandP, d.strengthDesc, d.strengthH3, d.capLi, d.capDesc, d.certLi].every((x) => x && x.ff.startsWith('MontserratDetail')))
    check('390 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
    await shootSections(page, width)
    await page.close()
  }
} finally {
  await browser.close()
  console.log(`\n==== About 前台版式/字体汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
