<template>
  <div class="yq-main">
    <PublicHeader />
    <div v-if="heroImage" class="detail-hero"><img :src="heroImage" alt="" loading="lazy" /></div>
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
          <div class="gallery" :class="{ 'has-thumbs': galleryImages.length >= 1 }">
            <div class="main-img" @mouseenter="onZoomEnter" @mousemove="onZoomMove" @mouseleave="onZoomLeave">
              <img v-if="activeImage" ref="mainImageEl" :src="activeImage" :alt="product.name" />
              <div v-else class="img-empty" />
              <div v-if="zoom.active" class="zoom-lens" :style="zoom.lensStyle" />
            </div>
            <div v-if="zoom.active" class="zoom-window" :style="zoom.windowStyle" />
            <div v-if="galleryImages.length" class="gallery-thumbs">
              <button
                v-for="img in galleryImages"
                :key="img"
                type="button"
                :class="{ active: activeImage === img }"
                :aria-label="`View ${product.name} image`"
                @click="selectImage(img)"
              >
                <img :src="img" :alt="product.name" loading="lazy" />
              </button>
            </div>
          </div>

          <div class="info">
            <h1>{{ product.name }}</h1>
            <ul v-if="heroSpecs.length" class="hero-specs">
              <li v-for="row in heroSpecs" :key="row.key">
                <span class="hero-dot" aria-hidden="true" />
                <span class="hero-spec-name">{{ row.label }}</span>
                <span class="hero-spec-value">{{ row.value }}</span>
              </li>
            </ul>
            <ul v-if="keyFeatures.length" class="feature-list">
              <li v-for="feature in keyFeatures" :key="feature">{{ feature }}</li>
            </ul>
            <p v-if="heroDescriptionBlocks.length" class="short-desc">
              <template v-for="(line, index) in heroDescriptionBlocks" :key="index">
                <span v-if="line.kind === 'text'" class="desc-line">{{ line.text }}</span>
                <span v-else class="desc-gap" aria-hidden="true"></span>
              </template>
            </p>
            <RouterLink :to="contactLink" class="contact-btn">
              <span>{{ s('productDetail.contact', 'Contact Us') }}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M4 12h15M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </RouterLink>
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
import { sanitizeHtml } from '../../utils/sanitize'
import { parseDescription, descriptionPlainText } from '../../utils/description'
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

const activeImage = ref('')
const contactLink = computed(() =>
  product.value?.name
    ? `/contact?product=${encodeURIComponent(product.value.name)}#contact-form`
    : '/contact#contact-form'
)
const { data: heroData } = useSsrData<string | null>('productDetail.hero', async () => {
  const data = await api.pageHeroes.getByPage('products')
  return data && data.imageUrl ? data.imageUrl : null
}, null)
const heroImage = computed(() => heroData.value || '')

const mainImageEl = ref<HTMLImageElement | null>(null)
const ZOOM_SIZE = 420
const zoom = ref({ active: false, lensStyle: {} as Record<string, string>, windowStyle: {} as Record<string, string> })
function onZoomEnter() {
  if (typeof window !== 'undefined' && window.innerWidth < 1200) return
  zoom.value.active = true
}
function onZoomMove(event: MouseEvent) {
  const img = mainImageEl.value
  if (!img || !zoom.value.active) return
  const rect = img.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const lensW = rect.width * 0.4
  const lensH = rect.height * 0.4
  const x = Math.max(0, Math.min(rect.width - lensW, event.clientX - rect.left - lensW / 2))
  const y = Math.max(0, Math.min(rect.height - lensH, event.clientY - rect.top - lensH / 2))
  const scale = ZOOM_SIZE / lensW
  zoom.value.lensStyle = { left: x + 'px', top: y + 'px', width: lensW + 'px', height: lensH + 'px' }
  zoom.value.windowStyle = {
    width: ZOOM_SIZE + 'px',
    height: ZOOM_SIZE + 'px',
    backgroundImage: `url(${activeImage.value})`,
    backgroundSize: `${rect.width * scale}px ${rect.height * scale}px`,
    backgroundPosition: `${-x * scale}px ${-y * scale}px`
  }
}
function onZoomLeave() {
  zoom.value.active = false
}
function selectImage(image: string) {
  activeImage.value = image
  onZoomLeave()
}

const galleryImages = computed<string[]>(() => {
  const raw = parseJson(product.value?.galleryImages)
  const extras = Array.isArray(raw)
    ? raw.filter((item: any) => typeof item === 'string' && item.trim()).map((item: string) => item.trim())
    : []
  return Array.from(new Set([product.value?.imageUrl, ...extras].filter((item: any) => typeof item === 'string' && item.trim()))).slice(0, 4) as string[]
})
const heroDescriptionBlocks = computed(() =>
  parseDescription(product.value?.description || contentSections.value?.definition || '')
)
const heroDescription = computed(() =>
  descriptionPlainText(product.value?.description || contentSections.value?.definition || '')
)
const keyFeatures = computed<string[]>(() => {
  const raw = parseJson(product.value?.keyFeatures)
  return Array.isArray(raw)
    ? raw.filter((item: any) => typeof item === 'string' && item.trim()).map((item: string) => item.trim()).slice(0, 8)
    : []
})

interface SpecRow {
  key: string
  label: string
  value: string
  group?: string
  featured?: boolean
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
        featured: item.featured === true,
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

const heroSpecs = computed<SpecRow[]>(() => {
  const featured = specRows.value.filter((row) => row.featured)
  return (featured.length ? featured : specRows.value.slice(0, 3)).slice(0, 5)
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

const safeHtml = computed(() => sanitizeHtml(product.value?.contentHtml))

const related = computed(() => {
  const list = detailData.value.allProducts.filter((p: any) => p.slug !== product.value?.slug)
  const sameCat = list.filter((p: any) => p.categoryId === product.value?.categoryId)
  const rest = list.filter((p: any) => p.categoryId !== product.value?.categoryId)
  return [...sameCat, ...rest].slice(0, 4)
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
  galleryImages,
  (images) => {
    if (!images.includes(activeImage.value)) activeImage.value = images[0] || ''
  },
  { immediate: true }
)

watch(
  () => route.params.productSlug,
  async (slug, previous) => {
    if (!slug || slug === previous) return
    detailData.value = await loadDetail(String(slug))
  }
)

const SITE_BASE = 'https://www.yqwiremesh.com'
function absoluteImage(url: string): string {
  if (!url) return ''
  return /^https?:/i.test(url) ? url : SITE_BASE + url
}

useHead({
  title: () =>
    product.value?.name
      ? `${product.value.name} | YQ Wire Mesh`
      : 'Product Details | YQ Wire Mesh',
  meta: () =>
    product.value?.name
      ? [
          { name: 'description', content: heroDescription.value || `View ${product.value.name} specifications and request a quote from YQ Wire Mesh.` },
          { property: 'og:title', content: `${product.value.name} | YQ Wire Mesh` },
          { property: 'og:description', content: heroDescription.value || `View ${product.value.name} specifications and request a quote from YQ Wire Mesh.` },
          { property: 'og:image', content: absoluteImage(product.value.imageUrl || '') },
          { property: 'og:type', content: 'product' },
          { name: 'twitter:title', content: `${product.value.name} | YQ Wire Mesh` },
          { name: 'twitter:description', content: heroDescription.value || `View ${product.value.name} specifications and request a quote from YQ Wire Mesh.` },
          { name: 'twitter:image', content: absoluteImage(product.value.imageUrl || '') },
          { name: 'twitter:card', content: 'summary_large_image' },
        ].filter((item) => item.content)
      : [],
  link: () => (product.value ? [{ rel: 'canonical', href: SITE_BASE + route.path }] : []),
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
.detail-hero img { display: block; width: 100%; height: 360px; object-fit: cover; }
@media (max-width: 1024px) { .detail-hero img { height: 320px; } }
@media (max-width: 768px) { .detail-hero img { height: 260px; } }
.detail-top { display: grid; grid-template-columns: minmax(0, 0.84fr) minmax(0, 1fr); gap: 40px; align-items: start; }
.detail-missing { padding: 72px 0 96px; text-align: center; }
.detail-missing h1 { font-size: 28px; font-weight: 700; margin-bottom: 12px; }
.detail-missing p { color: var(--color-text-muted); margin-bottom: 24px; }
.gallery { position: relative; border: 1px solid #D0D0D0; background: #fff; padding: 0 0 20px; }
.gallery:not(.has-thumbs) { padding-bottom: 0; }
.main-img { position: relative; aspect-ratio: 1 / 1; background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: crosshair; }
.zoom-lens { position: absolute; border: 1px solid #eee; background: rgba(0, 162, 233, .14); pointer-events: none; z-index: 2; }
.zoom-window { position: absolute; top: 0; left: calc(100% + 16px); z-index: 30; border: 1px solid #ddd; background-color: #fff; background-repeat: no-repeat; box-shadow: 0 8px 24px rgba(0, 0, 0, .12); pointer-events: none; }
.main-img img { width: 100%; height: 100%; object-fit: contain; }
.img-empty { width: 100%; height: 100%; background: #fff; }
.gallery-thumbs { display: flex; justify-content: flex-start; gap: 12px; margin-top: 20px; padding-left: 10px; }
.gallery-thumbs button { width: 87px; height: 87px; padding: 0; border: 1px solid #DDD; background: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.gallery-thumbs button.active { border-color: #00A2E9; }
.gallery-thumbs img { width: 85px; height: 85px; object-fit: contain; display: block; }
.info h1 { font-size: 45px; font-weight: 600; line-height: 1.2; color: #505050; margin-bottom: 12px; }
.hero-specs { list-style: none; margin: 25px 0 0; padding: 0; }
.hero-specs li { display: grid; grid-template-columns: 8px minmax(120px, max-content) minmax(0, 1fr); gap: 12px; align-items: start; margin-bottom: 10px; font-size: 18px; line-height: 1.6666; }
.hero-dot { width: 8px; height: 8px; margin-top: 12px; border-radius: 50%; background: #000; }
.hero-spec-name { color: rgba(0, 0, 0, .5); font-weight: 400; }
.hero-spec-value { color: #000; font-weight: 500; overflow-wrap: anywhere; }
.hero-divider { height: 1px; background: #E5E5E5; margin: 22px 0; }
.feature-list { list-style: none; margin: 25px 0 0; padding: 0; }
.feature-list li { position: relative; padding-left: 16px; font-size: 18px; line-height: 1.6666; color: #000; margin-bottom: 6px; }
.feature-list li::before { content: ''; position: absolute; left: 0; top: 10px; width: 8px; height: 8px; border-radius: 50%; background: #000; }
.short-desc { margin-top: 10px; padding-top: 20px; border-top: 1px solid #ccc; font-size: 16px; line-height: 1.7; color: #000; margin-bottom: 0; }
.desc-line { display: block; }
.desc-gap { display: block; height: 12px; }
.contact-btn { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; height: 44px; margin-top: 45px; padding: 0 20px; background: #FF9055; color: #fff; font-size: 18px; font-weight: 500; text-decoration: none; box-sizing: border-box; transition: background .2s ease; }
.contact-btn:hover { background: #000; color: #fff; }
.contact-btn svg { width: 18px; height: 18px; flex: none; }
.key-features { margin-top: 40px; padding-top: 28px; border-top: 1px solid var(--color-border); }
.key-features h2 { font-size: 20px; font-weight: 700; margin-bottom: 14px; }
.key-features ul { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 28px; }
.key-features li { display: flex; gap: 8px; font-size: 15px; line-height: 1.7; color: var(--color-text-body); }
.key-features li span { color: #FF9055; font-weight: 700; }
.spec-section { margin-top: 44px; }
.spec-section h2 { font-size: 20px; font-weight: 700; margin-bottom: 14px; }
.product-content { margin-top: 40px; padding-top: 28px; border-top: 1px solid var(--color-border); }
.product-content > h2 { font-size: 20px; font-weight: 700; margin-bottom: 14px; }
.related { margin-top: 48px; padding-top: 32px; border-top: 1px solid var(--color-border); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.zoom-off { display: none; }
@media (max-width: 1199px) { .zoom-window { display: none; } }
@media (max-width: 900px) {
  .detail-top { grid-template-columns: 1fr; gap: 24px; }
  .gallery { max-width: 100%; }
}
@media (max-width: 600px) {
  .info h1 { font-size: 30px; }
  .hero-specs li { grid-template-columns: 12px minmax(100px, max-content) minmax(0, 1fr); gap: 8px; font-size: 14px; }
  .contact-btn { width: 100%; }
  .key-features ul { grid-template-columns: 1fr; }
  .gallery-thumbs button { width: 62px; height: 62px; }
  .gallery-thumbs img { width: 60px; height: 60px; }
}
</style>









