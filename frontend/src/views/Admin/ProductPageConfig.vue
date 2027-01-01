<template>
  <div class="product-copy-config">
    <p class="copy-tip">维护前台产品列表页（/products）、分类页与产品详情页的通用文案与 SEO；留空时使用页面默认值。按类目的「详情配置」（工艺/包装/安装问答）仍在「类目管理 → 产品类目 → 详情配置」维护。</p>
    <PageCopyPanel :config="PRODUCT_COPY_CONFIG" save-label="保存列表页文案" />
  </div>
</template>

<script setup lang="ts">
import PageCopyPanel from '../../components/Admin/PageCopyPanel.vue'
import { PRODUCT_COPY_CONFIG } from '../../composables/pageCopyConfig'
</script>

<style scoped>
.copy-tip { margin: 0 0 14px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
</style>
