import { ref } from 'vue'

// 全局询单弹窗开关（页头 CTA、浮动按钮共用）
const inquiryOpen = ref(false)

export function useInquiry() {
  return {
    inquiryOpen,
    openInquiry: () => {
      inquiryOpen.value = true
    },
    closeInquiry: () => {
      inquiryOpen.value = false
    },
  }
}
