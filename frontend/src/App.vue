<template>
  <router-view />
</template>

<script setup lang="ts">
import { useRouteMeta } from './composables/useMeta'

// 路由级 head 注入：SSR 与 CSR 下统一注入 title/description/canonical/og/twitter
// 与静态结构化数据。数据驱动的 schema（首页 FAQ、产品、新闻）由各页面组件自行注入。
useRouteMeta()
</script>
