// 阶段五 5.1 预渲染构建接线：构建期拉取线上后端数据，逐路由 SSR 渲染并写入 dist，
// 使产出的 HTML 首字节即含真实 head 标签、结构化数据、body 内容与初始状态。
// 拉取线上数据失败或渲染健全检查不通过时硬失败退出，不静默兜底。
import { createServer } from 'vite'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDir, '..')
const distDir = resolve(frontendRoot, 'dist')
const indexHtmlPath = resolve(distDir, 'index.html')

// ---------- 1. 读取 vite build 产物，提取静态资源引用与静态 head 片段 ----------
if (!existsSync(indexHtmlPath)) {
  console.error('[prerender] 未找到 dist/index.html，请先执行 vite build。')
  process.exit(1)
}

const rawIndexHtml = readFileSync(indexHtmlPath, 'utf-8')

// 提取构建产物中的样式表与入口脚本引用，复用到每个路由的 HTML。
const assetCss = [...rawIndexHtml.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)]
  .map((match) => match[0])
  .join('\n    ')
const assetJs = [...rawIndexHtml.matchAll(/<script[^>]*type="module"[^>]*><\/script>/g)]
  .map((match) => match[0])
  .join('\n    ')

// 提取站点级 Organization 结构化数据与 noscript 兜底内容，保留到每个路由。
const orgJsonLdMatch = rawIndexHtml.match(
  /<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/
)
const orgJsonLd = orgJsonLdMatch ? orgJsonLdMatch[0] : ''
const noscriptMatch = rawIndexHtml.match(/<noscript>[\s\S]*?<\/noscript>/)
const noscript = noscriptMatch ? noscriptMatch[0] : ''

// 静态 head 标签：charset/viewport/favicon/robots/theme-color 由 unhead 不产出，需显式保留。
const staticHead = [
  '<meta charset="UTF-8" />',
  '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
  '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
  '<meta name="robots" content="index,follow,max-image-preview:large" />',
  '<meta name="theme-color" content="#14171A" />',
].join('\n    ')

// ---------- 2. 启动 Vite SSR，加载渲染入口与 API 层 ----------
const vite = await createServer({
  root: frontendRoot,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'warn',
})

try {
  const { render } = await vite.ssrLoadModule('/src/entry-server.ts')
  const { api } = await vite.ssrLoadModule('/src/api/index.ts')

  // ---------- 3. 构建期拉取线上后端数据，获取动态路由的 slug 清单（硬失败） ----------
  let products
  let news
  let categories
  let navigation = []
  let customPages = []
  try {
    products = await api.products.list()
    news = await api.news.list()
    categories = await api.categories.listByType('PRODUCT')
  } catch (err) {
    console.error('[prerender] 拉取线上后端数据失败，构建中止：')
    console.error(err)
    process.exit(1)
  }
  try {
    navigation = await api.navigation.tree()
  } catch {
    navigation = []
  }
  try {
    customPages = await api.pages.publicList()
  } catch {
    customPages = []
  }

  if (!Array.isArray(products) || !Array.isArray(news) || !Array.isArray(categories)) {
    console.error('[prerender] 线上后端返回数据格式异常（products/news/categories 非数组），构建中止。')
    process.exit(1)
  }

  // ---------- 4. 组装预渲染路由清单 ----------
  const routes = [
    { path: '/', check: null },
    { path: '/products', check: null },
    { path: '/factory', check: null },
    { path: '/news', check: null },
    { path: '/about', check: null },
    { path: '/contact', check: null },
    { path: '/about/faq', check: 'FAQ' },
  ]

  for (const product of products) {
    if (!product?.categorySlug || !product?.slug) {
      console.error('[prerender] 产品缺少 categorySlug/slug，无法构建详情页路由，构建中止。')
      process.exit(1)
    }
    routes.push({
      path: `/products/${product.categorySlug}/${product.slug}`,
      check: product.name,
    })
  }

  // 分类落地页：为每个产品分类的 slug 产出 /products/<slug> 静态页，扩充收录面。
  const seenCategorySlugs = new Set()
  for (const cat of categories) {
    if (!cat?.slug) {
      console.error('[prerender] 分类缺少 slug，无法构建分类落地页路由，构建中止。')
      process.exit(1)
    }
    if (seenCategorySlugs.has(cat.slug)) continue
    seenCategorySlugs.add(cat.slug)
    routes.push({
      path: `/products/${cat.slug}`,
      check: cat.nameEn,
    })
  }

  for (const item of news) {
    if (!item?.slug) {
      console.error('[prerender] 新闻缺少 slug，无法构建详情页路由，构建中止。')
      process.exit(1)
    }
    routes.push({ path: `/news/${item.slug}`, check: item.title })
  }

  for (const page of Array.isArray(customPages) ? customPages : []) {
    if (page?.slug && page.slug !== 'faq') {
      routes.push({ path: `/about/${page.slug}`, check: page.title })
    }
  }

  for (const menu of Array.isArray(navigation) ? navigation : []) {
    if (menu?.itemType === 'GROUP' && menu?.groupSlug) {
      routes.push({ path: `/${menu.groupSlug}`, check: menu.label })
    }
  }

  // ---------- 5. 逐路由渲染、健全检查、写盘 ----------
  // 去标签并解码常见 HTML 实体，用于详情页预期标题比对。
  function stripTagsAndDecode(html) {
    return html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  // 将路由路径映射为 dist 内的输出文件路径。
  function resolveOutputPath(routePath) {
    if (routePath === '/') return resolve(distDir, 'index.html')
    const cleanPath = routePath.replace(/^\//, '').replace(/\/+$/, '')
    return resolve(distDir, cleanPath, 'index.html')
  }

  // 组装完整 HTML 文档：静态 head + 站点结构化数据 + 路由 head 标签 + 资源引用，
  // body 内注入预渲染内容、初始状态脚本与 noscript 兜底。
  function assembleHtml({ html, headTags, stateScript }) {
    const lines = [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    ' + staticHead,
    ]
    if (orgJsonLd) lines.push('    ' + orgJsonLd)
    lines.push('    ' + headTags)
    if (assetCss) lines.push('    ' + assetCss)
    lines.push('  </head>')
    lines.push('  <body>')
    lines.push('    <div id="app">' + html + '</div>')
    if (stateScript) lines.push(stateScript)
    if (noscript) lines.push(noscript)
    if (assetJs) lines.push('    ' + assetJs)
    lines.push('  </body>')
    lines.push('</html>')
    lines.push('')
    return lines.join('\n')
  }

  let renderedCount = 0
  for (const route of routes) {
    const { html, headTags, stateScript } = await render(route.path)

    // 健全检查：body 内容长度阈值。
    const bodyLength = html ? html.length : 0
    if (bodyLength < 300) {
      console.error(`[prerender] 路由 ${route.path} 渲染内容过短（${bodyLength} 字符），构建中止。`)
      process.exit(1)
    }

    // 详情页健全检查：预期标题文本应出现在 body 中。
    if (route.check) {
      const bodyText = stripTagsAndDecode(html)
      if (!bodyText.includes(route.check)) {
        console.error(`[prerender] 路由 ${route.path} 渲染内容未包含预期标题“${route.check}”，构建中止。`)
        process.exit(1)
      }
    }

    const outputPath = resolveOutputPath(route.path)
    mkdirSync(dirname(outputPath), { recursive: true })
    const fullHtml = assembleHtml({ html, headTags, stateScript })

    // 每个路由只允许一个 H1。noscript 兜底文案不能再用 H1，否则预渲染原始 HTML
    // 会与页面主 H1 重复；这里把守门检查前置到构建期，避免问题扩散到全站。
    const h1Count = (fullHtml.match(/<h1[\s>]/g) || []).length
    if (h1Count !== 1) {
      console.error(`[prerender] 路由 ${route.path} 的 H1 数量为 ${h1Count}，要求恰好 1 个，构建中止。`)
      process.exit(1)
    }

    writeFileSync(outputPath, fullHtml, 'utf-8')
    renderedCount++
    console.log(`[prerender] ${route.path} -> ${outputPath.replace(distDir, 'dist')}`)
  }

  console.log(`\n[prerender] 预渲染完成，共 ${renderedCount} 个路由写入 dist。`)
} catch (err) {
  console.error('[prerender] 预渲染过程出错，构建中止：')
  console.error(err)
  process.exit(1)
} finally {
  await vite.close()
}
