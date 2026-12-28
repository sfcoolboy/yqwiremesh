<template>
  <router-view />
  <PublicFloating v-if="showFloating" />
</template>

<script setup lang="ts">
import { watch, computed } from 'vue'
import { useRoute } from 'vue-router'
import PublicFloating from './components/PublicFloating.vue'
import { useRouteMeta } from './composables/useMeta'
import { reportVisit } from './utils/visit'

// 路由级 head 注入：SSR 与 CSR 下统一注入 title/description/canonical/og/twitter
// 与静态结构化数据。数据驱动的 schema（首页 FAQ、产品、新闻）由各页面组件自行注入。
useRouteMeta()

// 访问埋点：路由切换（含首屏）上报一次页面访问，管理后台路径由 reportVisit 内部过滤。
const route = useRoute()
const showFloating = computed(() => !route.path.startsWith('/admin'))
watch(
  () => route.path,
  (path) => {
    if (route.name === 'AdminProductPreview') return
    reportVisit(path)
  },
  { immediate: true }
)
</script>
