// 阶段五 5.3 闸门验证：用 Vite SSR 加载 entry-server，渲染 /about 与 /，
// 校验产出 HTML 的 head 标签完整，且 stateScript 正确注入 window.__INITIAL_STATE__ 与对应数据键。
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'warn',
})

try {
  const { render } = await vite.ssrLoadModule('/src/entry-server.ts')

  function extractState(stateScript) {
    if (!stateScript || !stateScript.includes('window.__INITIAL_STATE__')) return null
    const match = stateScript.match(/window\.__INITIAL_STATE__=([\s\S]*?)<\/script>/)
    if (!match) return null
    try {
      return JSON.parse(match[1])
    } catch {
      return null
    }
  }

  async function renderAndCheck(url, expectedKeys) {
    const { html, headTags, stateScript } = await render(url)
    const state = extractState(stateScript)

    const headChecks = {
      title: headTags.includes('<title>'),
      description: headTags.includes('name="description"'),
      canonical: headTags.includes('canonical'),
      jsonLd: headTags.includes('application/ld+json'),
      bodyRendered: html.length > 100,
    }

    const stateChecks = {
      hasStateScript: stateScript.includes('window.__INITIAL_STATE__'),
      stateParsed: state !== null,
    }
    if (state) {
      for (const key of expectedKeys) stateChecks['key:' + key] = key in state
    }

    console.log('===== SSG 5.3 Gate: ' + url + ' =====')
    console.log('body html length:', html.length)
    console.log('stateScript length:', stateScript.length)
    console.log('--- head tags ---')
    console.log(headTags)
    console.log('--- state keys ---')
    console.log(state ? Object.keys(state) : '(none)')
    console.log('--- checks ---')
    console.log(JSON.stringify({ headChecks, stateChecks }, null, 2))

    const ok =
      Object.values(headChecks).every(Boolean) &&
      stateChecks.hasStateScript &&
      stateChecks.stateParsed &&
      expectedKeys.every((k) => stateChecks['key:' + k])
    return ok
  }

  const aboutOk = await renderAndCheck('/about', ['about.settings', 'about.hero'])
  const homeOk = await renderAndCheck('/', ['home.settings', 'home.categories', 'home.recentNews', 'home.pageHeroes'])

  const ok = aboutOk && homeOk
  console.log(ok ? '\nSSG GATE: PASS' : '\nSSG GATE: FAIL')
  process.exit(ok ? 0 : 1)
} catch (err) {
  console.error('SSG GATE ERROR:', err)
  process.exit(2)
} finally {
  await vite.close()
}
