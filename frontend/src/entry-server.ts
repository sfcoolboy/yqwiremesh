import { createSSRApp } from 'vue'
import { renderToString, type SSRContext } from '@vue/server-renderer'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import { createMemoryHistory } from 'vue-router'
import { createHead } from '@unhead/vue/server'
import { renderSSRHead } from 'unhead/server'
import App from './App.vue'
import { createAppRouter } from './router'
import './style.css'

export interface SSRRenderResult {
  html: string
  headTags: string
  stateScript: string
}

// SSR 渲染入口：用 createSSRApp + memory history 在构建期渲染指定路由，
// 返回预渲染的 body HTML 与 unhead 收集的 head 标签字符串。
export async function render(url: string): Promise<SSRRenderResult> {
  const app = createSSRApp(App)
  const router = createAppRouter(createMemoryHistory())
  const head = createHead()
  app.use(head)
  app.use(createPinia())
  app.use(router)
  app.use(ElementPlus, { size: 'default', zIndex: 3000 })

  for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
  }

  await router.push(url)
  await router.isReady()

  const context: SSRContext = {}
  const html = await renderToString(app, context)
  // renderSSRHead 内部已渲染标签，直接返回含 headTags 字符串的对象。
  const headTags = renderSSRHead(head).headTags

  // 将 onServerPrefetch 写入上下文的数据序列化为 window.__INITIAL_STATE__，
  // 注入 HTML 供客户端水合复用，避免水合期重复请求与内容不一致。
  let stateScript = ''
  const ssrData = (context as { data?: Record<string, unknown> }).data
  if (ssrData && Object.keys(ssrData).length > 0) {
    const json = JSON.stringify(ssrData).replace(/</g, '\\u003c')
    stateScript = `<script>window.__INITIAL_STATE__=${json}</script>`
  }

  return { html, headTags, stateScript }
}
