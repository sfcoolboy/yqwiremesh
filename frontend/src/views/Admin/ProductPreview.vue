<template>
  <div class="product-preview-route">
    <div v-if="invalid" class="preview-invalid">
      <h1>预览草稿已失效</h1>
      <p>请返回产品编辑页，重新点击“预览”。</p>
      <button type="button" class="preview-invalid-btn" @click="goBack">返回编辑</button>
    </div>
    <div v-else-if="!previewData" class="preview-loading">正在加载预览…</div>
    <ProductDetail v-else preview-mode :preview-data="previewData" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ProductDetail from '../Public/ProductDetail.vue'
import { api } from '../../api'
import { readProductPreviewDraft } from '../../utils/productPreview'
import type { ProductDetailData } from '../../utils/productPreview'

const route = useRoute()
const router = useRouter()
const invalid = ref(false)
const previewData = ref<ProductDetailData | null>(null)

function parseJson(value: unknown): any {
  if (!value) return null
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function goBack() {
  const categoryId = previewData.value?.product?.categoryId
  router.push(categoryId ? `/admin/products/${previewData.value?.product?.id || 'new'}` : '/admin/products')
}

async function loadPreview() {
  const token = String(route.query.token || '')
  const draft = readProductPreviewDraft(token)
  if (!draft) {
    invalid.value = true
    return
  }
  const product = draft.product
  try {
    const [settings, categories, allProducts, relatedNews] = await Promise.all([
      api.settings.publicGet().catch(() => ({})),
      api.categories.listByType('PRODUCT').catch(() => []),
      api.products.list().catch(() => []),
      product.slug ? api.products.relatedNews(String(product.slug)).catch(() => []) : Promise.resolve([]),
    ])
    const categoryItem = (Array.isArray(categories) ? categories : []).find((item: any) => item.id === product.categoryId) || null
    const definitions = parseJson(categoryItem?.specs)
    previewData.value = {
      product,
      category: categoryItem,
      categoryParams: Array.isArray(definitions) ? definitions : [],
      allProducts: Array.isArray(allProducts) ? allProducts : [],
      relatedNews: Array.isArray(relatedNews) ? relatedNews : [],
      settings: settings && typeof settings === 'object' ? settings : {},
    }
  } catch {
    invalid.value = true
  }
}

onMounted(() => {
  loadPreview()
  if (typeof document !== 'undefined') {
    document.querySelectorAll('link[rel="canonical"]').forEach((el) => el.remove())
    let robots = document.querySelector('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.setAttribute('name', 'robots')
      document.head.appendChild(robots)
    }
    robots.setAttribute('content', 'noindex, nofollow')
  }
})
</script>

<style scoped>
.product-preview-route { min-height: 100vh; background: #fff; }
.preview-loading { padding: 80px 24px; text-align: center; color: #666; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.preview-invalid { padding: 96px 24px; text-align: center; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.preview-invalid h1 { font-size: 28px; font-weight: 600; margin-bottom: 12px; color: #111; }
.preview-invalid p { color: #666; margin-bottom: 24px; }
.preview-invalid-btn { height: 40px; padding: 0 20px; border: 0; background: #00A2E9; color: #fff; font-size: 14px; cursor: pointer; }
</style>
