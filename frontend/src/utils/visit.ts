/**
 * 前台访问埋点：记录页面访问与终端来源，供管理后台流量统计使用。
 * 仅统计前台路由，跳过 /admin；使用 sendBeacon 上报，避免阻塞路由切换。
 */
import { getDeviceSource, type DeviceSource } from './device'

const VISITOR_COOKIE = 'yqmetals_visitor_id'
const COOKIE_MAX_AGE = 365 * 24 * 60 * 60 // 1 年，单位秒

function hasWindow(): boolean {
  return typeof window !== 'undefined'
}

function readCookie(name: string): string | null {
  if (!hasWindow()) return null
  const match = window.document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[1]) : null
}

function writeCookie(name: string, value: string): void {
  if (!hasWindow()) return
  const parts = [`${name}=${encodeURIComponent(value)}`, `max-age=${COOKIE_MAX_AGE}`, 'path=/']
  // 同站 cookie 默认 SameSite=Lax，足够承载埋点标识
  window.document.cookie = parts.join('; ')
}

/** 读取（不存在则生成）访客唯一标识，写入 1 年有效期的 cookie。 */
export function getVisitorId(): string {
  if (!hasWindow()) return ''
  let id = readCookie(VISITOR_COOKIE)
  if (!id) {
    id = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
    writeCookie(VISITOR_COOKIE, id)
  }
  return id
}

/**
 * 上报一次页面访问。
 * @param path 当前页面路径，仅前台页面调用（/admin 路由在调用方过滤）
 */
export function reportVisit(path: string): void {
  if (!hasWindow()) return
  if (!path || path.startsWith('/admin')) return
  const deviceType: DeviceSource = getDeviceSource()
  const referrer = hasWindow() && window.document.referrer ? window.document.referrer.slice(0, 500) : ''
  const body = JSON.stringify({
    path,
    visitorId: getVisitorId(),
    deviceType,
    referrer,
  })
  // sendBeacon 以 POST 发送，Content-Type 自动为 text/plain，Spring 侧按 JSON 解析需兼容
  const endpoint = '/api/visits/log'
  if (typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([body], { type: 'application/json' })
    const ok = navigator.sendBeacon(endpoint, blob)
    if (ok) return
  }
  // sendBeacon 不可用或队列满时兜底 fetch
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // 埋点失败静默处理，不影响业务
  })
}
