<template>
  <div>
    <PublicHeader />
    <div class="container section" v-if="product">
      <RouterLink to="/products" class="back">{{ s("productDetail.back", "← Back to Products") }}</RouterLink>
      <div class="detail-grid">
        <div class="detail-media-frame">
          <div
            class="detail-img yq-zoom-bg"
            v-if="product.imageUrl"
            :style="{ '--yq-zoom-image': `url(${product.imageUrl})` }"
          ></div>
          <div class="detail-img empty" v-else></div>
        </div>
        <div class="detail-info">
          <h1>{{ product.name }}</h1>
          <div class="title-divider" />
          <div class="specs" v-if="specs.length">
            <h3>{{ s("productDetail.specs.title", "Product Specifications") }}</h3>
            <div class="spec-list">
              <div v-for="s in specs" :key="s.key" class="spec-row">
                <span class="spec-label">{{ s.label }}</span>
                <span class="spec-value">{{ s.value }}</span>
              </div>
            </div>
          </div>
          <RouterLink to="/about#contact" class="btn-primary">{{ s("productDetail.quote", "Request a Quote") }}</RouterLink>
        </div>
      </div>
      <GeoContentSections :sections="contentSections" />
    </div>
    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import GeoContentSections from '../../components/GeoContentSections.vue'
import { parseContentSections } from '../../composables/contentSections'
import { productSchema } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'

const { data: settings } = useSsrData<Record<string, string>>("productDetail.settings", async () => await api.settings.publicGet(), {})
const s = (k: string, fallback: string) => settings.value[k] || fallback
import { api } from '../../api'

const route = useRoute()

interface ProductDetailData {
  product: any
  category: any
  categoryParams: any[]
}

const { data: detailData } = useSsrData<ProductDetailData>(
  "productDetail",
  async () => {
    try {
      const [detail, categories] = await Promise.all([
        api.products.get(route.params.productSlug as string),
        api.categories.listByType('PRODUCT'),
      ])
      const categoryItem = categories.find((item: any) => item.id === detail.categoryId)
      const definitions = parseJson(categoryItem?.specs)
      return {
        product: detail,
        category: categoryItem || null,
        categoryParams: Array.isArray(definitions) ? definitions : [],
      }
    } catch {
      return { product: null, category: null, categoryParams: [] }
    }
  },
  { product: null, category: null, categoryParams: [] }
)

const product = computed(() => detailData.value.product)
const category = computed(() => detailData.value.category)
const categoryParams = computed(() => detailData.value.categoryParams)
const contentSections = computed(() => parseContentSections(product.value?.contentSections))

const specs = computed(() => {
  const raw = parseJson(product.value?.specs)
  const values: Record<string, { value: any; name?: string; unit?: string }> = {}
  const legacyItems: any[] = []

  if (Array.isArray(raw)) {
    raw.forEach((item: any) => {
      if (!item) return
      legacyItems.push(item)
      if (item.id !== undefined) values[String(item.id)] = item
      if (item.name) values[item.name] = item
    })
  } else if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([key, value]) => {
      values[key] = { value }
    })
  }

  const rows = categoryParams.value
    .filter((item: any) => item && item.enabled !== false)
    .map((item: any) => {
      const match = values[String(item.id)] ?? values[item.name]
      return {
        key: String(item.id ?? item.name),
        label: item.name,
        value: formatSpecValue(match?.value, item.unit ?? match?.unit),
      }
    })
    .filter((item: any) => item.label && item.value)

  legacyItems.forEach((item: any, index: number) => {
    if (!item.name || !formatSpecValue(item.value, item.unit)) return
    if (rows.some((row: any) => row.label === item.name)) return
    rows.push({
      key: `legacy-${item.id ?? item.name ?? index}`,
      label: item.name,
      value: formatSpecValue(item.value, item.unit),
    })
  })

  if (!categoryParams.value.length) {
    Object.entries(values).forEach(([key, item]: [string, any]) => {
      if (!item.name && !item.value) return
      const label = item.name || key
      if (rows.some((row: any) => row.label === label)) return
      rows.push({
        key,
        label,
        value: formatSpecValue(item.value, item.unit),
      })
    })
  }

  return rows
})

function parseJson(value: any): any {
  if (!value) return null
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function formatSpecValue(value: any, unit?: string): string {
  if (value === undefined || value === null || value === '') return ''
  const text = String(value).trim()
  if (!unit || !text) return text
  return text.toLowerCase().includes(String(unit).toLowerCase())
    ? text
    : `${text} ${unit}`
}

// 数据驱动的结构化数据：SSR/CSR 下统一由 unhead 注入，产品数据就绪后才产出。
useHead({
  title: () =>
    product.value?.name
      ? `${product.value.name} | YQ Wire Mesh`
      : 'Product Details | YQ Wire Mesh',
  meta: () =>
    product.value?.name
      ? [
          { property: 'og:title', content: `${product.value.name} | YQ Wire Mesh` },
          { name: 'twitter:title', content: `${product.value.name} | YQ Wire Mesh` },
        ]
      : [],
  script: () =>
    product.value
      ? [
          {
            type: 'application/ld+json',
            innerHTML: JSON.stringify(productSchema(product.value, category.value)),
          },
        ]
      : [],
})
</script>

<style scoped>
.section { width: min(1200px, calc(100% - 48px)); padding: 32px 0 72px; margin: 0 auto; }
.back { display: inline-block; color: var(--yq-red); text-decoration: none; font-size: 14px; margin-bottom: 16px; }
.detail-grid { display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 64px; align-items: start; }
.detail-media-frame { padding: 8px; background: #fff; border: 1px solid #dce7dc; border-radius: 6px; transition: border-color 0.25s ease; }
.detail-media-frame:hover { border-color: #c9d9cc; }
.detail-img { width: 100%; aspect-ratio: 4/3; background: var(--yq-gray-200); border-radius: 3px; }
.detail-img.empty { background: repeating-linear-gradient(45deg, var(--yq-gray-100), var(--yq-gray-100) 10px, var(--yq-gray-200) 10px, var(--yq-gray-200) 20px); }
.detail-info { min-width: 0; padding-right: 8px; }
.detail-info h1 { font-size: 28px; line-height: 1.3; margin-bottom: 14px; color: var(--yq-gray-900); }
.title-divider { width: 56px; height: 3px; background: var(--yq-red); margin-bottom: 24px; }
.specs h3 { font-size: 18px; margin-bottom: 12px; color: var(--yq-gray-900); }
.spec-list { border-top: 1px solid var(--yq-gray-200); margin-bottom: 28px; }
.spec-row { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 32px; padding: 12px 0; border-bottom: 1px solid var(--yq-gray-200); font-size: 14px; white-space: nowrap; }
.spec-label { font-weight: 600; color: var(--yq-gray-800); white-space: nowrap; }
.spec-value { color: #555; text-align: right; white-space: nowrap; }
.btn-primary { display: inline-block; background: var(--yq-red); color: #fff; padding: 12px 28px; border-radius: 4px; text-decoration: none; font-weight: 600; font-size: 14px; }
.btn-primary:hover { background: var(--yq-red-light); }
@media (max-width: 900px) {
  .detail-grid { grid-template-columns: 1fr; gap: 32px; }
  .detail-media-frame { width: 100%; max-width: 496px; }
  .detail-info { padding-right: 0; }
  .spec-row { grid-template-columns: 1fr; gap: 4px; white-space: normal; }
  .spec-label, .spec-value { white-space: normal; }
  .spec-value { text-align: left; }
}
@media (max-width: 600px) {
  .section { width: calc(100% - 32px); }
}
</style>




