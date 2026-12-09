/**
 * 终端来源识别：与后台询单管理的来源统计共用。
 * 断点 768px 与项目移动端主断点保持一致。
 */
export type DeviceSource = 'mobile' | 'desktop' | 'other'

export function getDeviceSource(): DeviceSource {
  if (typeof window === 'undefined' || typeof window.innerWidth !== 'number') {
    return 'other'
  }
  return window.innerWidth <= 768 ? 'mobile' : 'desktop'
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
