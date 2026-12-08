import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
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

  const html = await renderToString(app)
  // renderSSRHead 内部已渲染标签，直接返回含 headTags 字符串的对象。
  const headTags = renderSSRHead(head).headTags

  return { html, headTags }
}
