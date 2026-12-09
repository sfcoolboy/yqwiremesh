/**
 * 终端来源识别：与后台询单管理的来源统计共用。
 * 优先按 UA 判断真实终端：部分移动端浏览器（如鸿蒙）视口宽度上报偏大，
 * 单靠 innerWidth 会误判为 PC，故先识别手机端 UA；UA 无法判断时再用视口宽度兜底，
 * 断点 768px 与项目移动端主断点保持一致。
 */
export type DeviceSource = 'mobile' | 'desktop' | 'other'

// 明确的手机端 UA 特征：Android 手机、iPhone/iPod、鸿蒙 HarmonyOS、ArkWeb、Windows Phone 等
const MOBILE_UA = /android(?=.*mobile)|iphone|ipod|harmonyos|arkweb|windows phone|iemobile|opera mini|mobile/i
// 平板 UA，视为大屏幕，归入 PC 端
const TABLET_UA = /ipad/i

export function getDeviceSource(): DeviceSource {
  if (typeof window === 'undefined' || typeof window.navigator === 'undefined') {
    return 'other'
  }
  const ua = window.navigator.userAgent || ''
  // 平板先判断：iPad 的 UA 同样带有 Mobile 标记，若放在手机判断之后会误判为移动端
  if (TABLET_UA.test(ua)) {
    return 'desktop'
  }
  if (MOBILE_UA.test(ua)) {
    return 'mobile'
  }
  // UA 无法判断时，用视口宽度兜底
  if (typeof window.innerWidth === 'number') {
    return window.innerWidth <= 768 ? 'mobile' : 'desktop'
  }
  return 'other'
}

const SOURCE_LABELS: Record<DeviceSource, string> = {
  mobile: '移动端',
  desktop: 'PC端',
  other: '其他',
}

export function sourceLabel(source?: string | null): string {
  if (!source || !(source in SOURCE_LABELS)) {
    return '其他'
  }
  return SOURCE_LABELS[source as DeviceSource]
}
