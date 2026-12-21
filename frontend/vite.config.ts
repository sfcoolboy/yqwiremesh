import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const apiTarget = process.env.YQ_DEV_API_TARGET || 'http://localhost:8082'

// 本地联调时浏览器同源（Vite）→ 后端，若继续透传 Origin，后端 CORS 白名单
// （默认只放行 http://localhost:5173）会拦截非 5173 端口下的 POST 预检。
// 这里统一移除 Origin/Referer，让后端按同源请求处理，避免端口漂移导致的 403。
const stripCorsHeaders = {
  configure: (proxy: any) => {
    proxy.on('proxyReq', (proxyReq: any) => {
      proxyReq.removeHeader('origin')
      proxyReq.removeHeader('referer')
    })
  },
}

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        ...stripCorsHeaders,
      },
      '/uploads': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/sitemap.xml': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
  build: { outDir: 'dist', sourcemap: false },
})
