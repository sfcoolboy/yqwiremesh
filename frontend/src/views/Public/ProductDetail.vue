<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="product?.name || s('productDetail.title', 'Product')"
      :crumbs="crumbs"
      :show-title="false"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band">
      <div v-if="detailMissing" class="detail-missing">
        <h1>{{ s('productDetail.notFound.title', 'Product Not Available') }}</h1>
        <p>{{ s('productDetail.notFound.desc', 'This product has been taken offline or does not exist.') }}</p>
        <RouterLink to="/products" class="yq-btn yq-btn-outline">{{ s('productDetail.notFound.back', 'Back to Products') }}</RouterLink>
      </div>
      <div v-else-if="!product" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <template v-else>
        <div class="detail-top">
          <div class="gallery">
            <div class="main-img">
              <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" />
              <div v-else class="img-empty" />
            </div>
          </div>

          <div class="info">
            <h1>{{ product.name }}</h1>
            <p v-if="product.description" class="short-desc">{{ product.description }}</p>
            <ul v-if="certList.length" class="badges">
              <li v-for="c in certList" :key="c">{{ c }}</li>
            </ul>
            <RouterLink :to="quoteLink" class="yq-btn yq-btn-primary quote-btn">{{ s('productDetail.quote', 'Request a Quote') }}</RouterLink>
            <ul class="quick-facts">
              <li v-if="category?.nameEn">
                <span>{{ s('productDetail.category', 'Category') }}</span>
                <RouterLink :to="`/products/${category.slug}`">{{ category.nameEn }}</RouterLink>
              </li>
              <li v-if="product.categorySlug">
                <span>{{ s('productDetail.model', 'Product') }}</span>
                <strong>{{ product.slug }}</strong>
              </li>
            </ul>
          </div>
        </div>

        <section v-if="groups.length" class="spec-section">
          <h2>{{ s('productDetail.specs.title', 'Product Specifications') }}</h2>
          <div class="yq-table-scroll">
            <table class="yq-table responsive">
              <caption class="sr-only">{{ s('productDetail.specs.title', 'Product Specifications') }}</caption>
              <tbody v-for="group in groups" :key="group.name">
                <tr class="group"><th colspan="2" scope="colgroup">{{ group.name }}</th></tr>
                <tr v-for="row in group.rows" :key="row.key">
                  <th scope="row">{{ row.label }}</th>
                  <td :data-label="row.label">{{ row.value }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="safeHtml" class="product-content">
          <h2>{{ s('productDetail.overview', 'Product Overview') }}</h2>
          <div class="yq-prose" v-html="safeHtml" />
        </section>

        <GeoContentSections :sections="contentSections" />

        <section v-if="related.length" class="related">
          <div class="yq-section-head">
            <h2>{{ s('productDetail.related', 'Related Products') }}</h2>
            <RouterLink to="/products" class="yq-more">{{ s('global.header.nav.products', 'Products') }} ›</RouterLink>
          </div>
          <div class="yq-grid-4">
            <RouterLink
              v-for="p in related"
              :key="p.id"
              :to="`/products/${p.categorySlug || 'products'}/${p.slug}`"
              class="yq-product-card"
            >
              <div class="thumb">
                <img v-if="p.imageUrl" :src="p.imageUrl" :alt="p.name" loading="lazy" />
              </div>
              <div class="name">{{ p.name }}</div>
              <span class="more">{{ s('global.more', 'MORE') }}</span>
            </RouterLink>
          </div>
        </section>
      </template>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import DOMPurify from 'dompurify'
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import GeoContentSections from '../../components/GeoContentSections.vue'
import { parseContentSections } from '../../composables/contentSections'
import { productSchema } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const route = useRoute()
const detailMissing = ref(false)

interface ProductDetailData {
  product: any
  category: any
  categoryParams: any[]
  allProducts: any[]
}

const { data: settings } = useSsrData<Record<string, string>>(
  'productDetail.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)

const { data: detailData } = useSsrData<ProductDetailData>(
  'productDetail',
  async () => {
    return loadDetail(String(route.params.productSlug || ''))
  },
  { product: null, category: null, categoryParams: [], allProducts: [] }
)

async function loadDetail(slug: string): Promise<ProductDetailData> {
  detailMissing.value = false
  try {
    const [detail, categories, allProducts] = await Promise.all([
      api.products.get(slug),
      api.categories.listByType('PRODUCT'),
      api.products.list(),
    ])
    if (!detail) {
      detailMissing.value = true
      return { product: null, category: null, categoryParams: [], allProducts: [] }
    }
    const categoryItem = categories.find((item: any) => item.id === detail.categoryId)
    const definitions = parseJson(categoryItem?.specs)
    return {
      product: detail,
      category: categoryItem || null,
      categoryParams: Array.isArray(definitions) ? definitions : [],
      allProducts: Array.isArray(allProducts) ? allProducts : [],
    }
  } catch {
    detailMissing.value = true
    return { product: null, category: null, categoryParams: [], allProducts: [] }
  }
}

const s = (key: string, fallback: string) => settings.value[key] || fallback
const product = computed(() => detailData.value.product)
const category = computed(() => detailData.value.category)
const categoryParams = computed(() => detailData.value.categoryParams)
const contentSections = computed(() => parseContentSections(product.value?.contentSections))

const crumbs = computed(() => [
  { label: s('global.breadcrumb.home', 'Home'), to: '/' },
  { label: s('global.header.nav.products', 'Products'), to: '/products' },
  category.value?.nameEn
    ? { label: category.value.nameEn, to: `/products/${category.value.slug}` }
    : { label: s('global.header.nav.products', 'Products'), to: '/products' },
  { label: product.value?.name || s('productDetail.title', 'Product') },
])

const quoteLink = computed(() =>
  product.value?.name
    ? `/about?product=${encodeURIComponent(product.value.name)}#contact`
    : '/about#contact'
)

const certList = computed(() =>
  String(settings.value['company.certifications'] || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item)
)

interface SpecRow {
  key: string
  label: string
  value: string
  group?: string
}
interface SpecGroup {
  name: string
  rows: SpecRow[]
}

const specRows = computed<SpecRow[]>(() => {
  const raw = parseJson(product.value?.specs)

  // 新后台（P5.1）按“分组/参数名/值/单位”逐行保存，前台直接按保存顺序使用。
  if (Array.isArray(raw) && raw.some((item: any) => item && item.name && item.value !== undefined)) {
    return raw
      .filter((item: any) => item && item.name && String(item.value ?? '').trim())
      .map((item: any, index: number) => ({
        key: `row-${index}`,
        label: String(item.name),
        value: formatSpecValue(item.value, item.unit),
        group: item.group ? String(item.group) : '',
      }))
  }

  const values: Record<string, { value: any; name?: string; unit?: string; group?: string }> = {}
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

  const rows: SpecRow[] = []
  const seen = new Set<string>()

  categoryParams.value
    .filter((item: any) => item && item.enabled !== false)
    .forEach((item: any) => {
      const match = values[String(item.id)] ?? values[item.name]
      const value = formatSpecValue(match?.value, item.unit ?? match?.unit)
      if (!item.name || !value) return
      seen.add(item.name)
      rows.push({ key: `p-${item.id ?? item.name}`, label: item.name, value, group: item.group || '' })
    })

  legacyItems.forEach((item: any, index: number) => {
    if (!item.name || !formatSpecValue(item.value, item.unit)) return
    if (seen.has(item.name)) return
    seen.add(item.name)
    rows.push({
      key: `legacy-${item.id ?? item.name ?? index}`,
      label: item.name,
      value: formatSpecValue(item.value, item.unit),
      group: item.group || '',
    })
  })

  if (!categoryParams.value.length) {
    Object.entries(values).forEach(([key, item]: [string, any]) => {
      if (!item.name && !item.value) return
      const label = item.name || key
      if (seen.has(label)) return
      seen.add(label)
      rows.push({ key, label, value: formatSpecValue(item.value, item.unit) })
    })
  }

  return rows
})

function groupOf(label: string): string {
  const text = label.toLowerCase()
  if (/(material|steel|grade|wire|zinc|coating|finish|surface|galvan)/.test(text)) return s('productDetail.group.material', 'Material & Finish')
  if (/(size|mesh|width|length|height|thickness|diameter|dimension|opening|pitch|aperture|bar|beam|strip|panel|type)/.test(text)) return s('productDetail.group.structure', 'Structure & Dimensions')
  if (/(load|strength|tensile|capacity|weight|pressure|temperature|performance)/.test(text)) return s('productDetail.group.performance', 'Performance')
  if (/(pack|package|delivery|moq|lead|shipment|container)/.test(text)) return s('productDetail.group.packing', 'Packaging & Delivery')
  return s('productDetail.group.other', 'Other Specifications')
}

const groups = computed<SpecGroup[]>(() => {
  const order = [
    s('productDetail.group.structure', 'Structure & Dimensions'),
    s('productDetail.group.material', 'Material & Finish'),
    s('productDetail.group.performance', 'Performance'),
    s('productDetail.group.packing', 'Packaging & Delivery'),
    s('productDetail.group.other', 'Other Specifications'),
  ]
  const map = new Map<string, SpecRow[]>()
  specRows.value.forEach((row) => {
    const name = row.group || groupOf(row.label)
    if (!map.has(name)) map.set(name, [])
    map.get(name)?.push(row)
  })
  const result: SpecGroup[] = []
  order.forEach((name) => {
    const rows = map.get(name)
    if (rows && rows.length) {
      result.push({ name, rows })
      map.delete(name)
    }
  })
  // 后台自定义的分组名不在默认顺序内时，按出现顺序追加。
  map.forEach((rows, name) => {
    if (rows.length) result.push({ name, rows })
  })
  return result
})

const safeHtml = computed(() => {
  const html = product.value?.contentHtml || ''
  if (!html) return ''
  if (typeof window === 'undefined') return html
  return DOMPurify.sanitize(html)
})

const related = computed(() => {
  const list = detailData.value.allProducts.filter((p: any) => p.slug !== product.value?.slug)
  const sameCat = list.filter((p: any) => p.categoryId === product.value?.categoryId)
  const rest = list.filter((p: any) => p.categoryId !== product.value?.categoryId)
  return [...sameCat, ...rest].slice(0, 3)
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
  return text.toLowerCase().includes(String(unit).toLowerCase()) ? text : `${text} ${unit}`
}

watch(
  () => route.params.productSlug,
  async (slug, previous) => {
    if (!slug || slug === previous) return
    detailData.value = await loadDetail(String(slug))
  }
)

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
.detail-top { display: grid; grid-template-columns: minmax(0, 400px) minmax(0, 1fr); gap: 40px; align-items: start; }
.detail-missing { padding: 72px 0 96px; text-align: center; }
.detail-missing h1 { font-size: 28px; font-weight: 700; margin-bottom: 12px; }
.detail-missing p { color: var(--color-text-muted); margin-bottom: 24px; }
.gallery { border: 1px solid var(--color-border); padding: 10px; background: #fff; }
.main-img { aspect-ratio: 1 / 1; background: var(--color-bg-card); display: flex; align-items: center; justify-content: center; overflow: hidden; }
.main-img img { width: 100%; height: 100%; object-fit: contain; }
.img-empty { width: 100%; height: 100%; background: var(--color-bg-card); }
.info h1 { font-size: 32px; font-weight: 700; line-height: 1.3; color: var(--color-text-heading); margin-bottom: 12px; }
.short-desc { font-size: 16px; line-height: 1.7; color: var(--color-text-muted); margin-bottom: 16px; }
.badges { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
.badges li { font-size: 12px; color: var(--color-primary-deep); border: 1px solid var(--color-border); padding: 4px 10px; background: var(--color-bg-subtle); }
.quote-btn { margin-bottom: 24px; }
.quick-facts { list-style: none; border-top: 1px solid var(--color-border); }
.quick-facts li { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--color-border); font-size: 14px; }
.quick-facts li span { color: var(--color-text-muted); }
.quick-facts li strong, .quick-facts li a { color: var(--color-text-heading); font-weight: 400; }
.quick-facts li a:hover { color: var(--color-primary); }
.spec-section { margin-top: 44px; }
.spec-section h2 { font-size: 20px; font-weight: 700; margin-bottom: 14px; }
.product-content { margin-top: 40px; padding-top: 28px; border-top: 1px solid var(--color-border); }
.product-content h2 { font-size: 20px; font-weight: 700; margin-bottom: 14px; }
.related { margin-top: 48px; padding-top: 32px; border-top: 1px solid var(--color-border); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 900px) {
  .detail-top { grid-template-columns: 1fr; gap: 24px; }
  .gallery { max-width: 420px; }
}
@media (max-width: 600px) {
  .info h1 { font-size: 24px; }
}
</style>
