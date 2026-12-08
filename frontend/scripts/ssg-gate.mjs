// 阶段五 5.1 闸门验证：用 Vite SSR 加载 entry-server，渲染 /about，
// 校验产出 HTML 是否包含完整的 title / description / canonical / JSON-LD。
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'warn',
})

try {
  const { render } = await vite.ssrLoadModule('/src/entry-server.ts')
  const { html, headTags } = await render('/about')

  const checks = {
    title: headTags.includes('<title>') && headTags.includes('About Us'),
    description: headTags.includes('name="description"'),
    canonical: headTags.includes('canonical') && headTags.includes('https://www.yqwiremesh.com/about'),
    jsonLd: headTags.includes('application/ld+json'),
    bodyRendered: html.length > 100,
  }

  console.log('===== SSG 5.1 Gate =====')
  console.log('body html length:', html.length)
  console.log('--- head tags ---')
  console.log(headTags)
  console.log('--- checks ---')
  console.log(JSON.stringify(checks, null, 2))

  const ok = Object.values(checks).every(Boolean)
  console.log(ok ? '\nSSG GATE: PASS' : '\nSSG GATE: FAIL')
  process.exit(ok ? 0 : 1)
} catch (err) {
  console.error('SSG GATE ERROR:', err)
  process.exit(2)
} finally {
  await vite.close()
}
