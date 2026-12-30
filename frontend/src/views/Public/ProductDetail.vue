<template>
  <div class="yq-main product-detail-page">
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




        <section v-if="showSpecSection && groups.length" class="spec-section">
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
          <div class="yq-prose" v-html="safeHtml" />
        </section>

        <GeoContentSections :sections="contentSections" />

        <section v-if="processSteps.length && processEnabled" class="detail-module process-section">
          <div class="module-banner"><h2>Technological Process</h2></div>
          <div class="process-grid">
            <article v-for="(step, index) in processSteps" :key="step.imageUrl + index" class="process-card">
              <div class="process-thumb" :style="moduleImageStyle(step.imageUrl)">
                <img :src="step.imageUrl" :alt="step.title" loading="lazy" @load="onModuleImageLoad($event, step.imageUrl)" />
              </div>
              <h3>{{ step.title }}</h3>
              <p v-if="step.description">{{ step.description }}</p>
            </article>
          </div>
        </section>

        <section v-if="packingItems.length && packingEnabled" class="detail-module packing-section">
          <div class="module-banner"><h2>Packing Transportation</h2></div>
          <div class="packing-grid">
            <article v-for="(item, index) in packingItems" :key="item.imageUrl + index" class="packing-card">
              <div class="packing-thumb" :style="moduleImageStyle(item.imageUrl)">
                <img :src="item.imageUrl" :alt="item.title" loading="lazy" @load="onModuleImageLoad($event, item.imageUrl)" />
              </div>
              <h3>{{ item.title }}</h3>
              <p v-if="item.description">{{ item.description }}</p>
            </article>
          </div>
        </section>

        <section v-if="installationFaqs.length && installationEnabled" class="detail-module installation-section">
          <div class="installation-inner">
            <h2 class="module-title">Installation Keynotes</h2>
            <div class="installation-list">
              <article v-for="(faq, index) in installationFaqs" :key="faq.question + index" class="installation-item">
                <div class="installation-q"><span class="q-badge">Q</span><span>{{ faq.question }}</span></div>
                <div class="installation-a"><span class="a-label">A:</span>{{ faq.answer }}</div>
              </article>
            </div>
          </div>
        </section>

        <section v-if="related.length" class="related">
          <h2 class="module-title">{{ s('productDetail.related', 'Related Products') }}</h2>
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

        <section v-if="relatedNews.length" class="related-news">
          <h2 class="module-title">Related News</h2>
          <div class="related-news-grid">
            <RouterLink v-for="item in relatedNews" :key="item.id" :to="`/news/${item.slug}`" class="related-news-card">
              <div class="related-news-thumb">
                <img v-if="item.coverImageUrl" :src="item.coverImageUrl" :alt="item.title" loading="lazy" />
              </div>
              <h3>{{ item.title }}</h3>
            </RouterLink>
          </div>
        </section>
      </template>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { sanitizeHtml } from '../../utils/sanitize'
import { parseDescription, descriptionPlainText } from '../../utils/description'
import { parseProcessSteps, parsePackingItems, parseInstallationFaqs } from '../../utils/detailSections'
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
import type { ProductDetailData } from '../../utils/productPreview'

const props = defineProps<{
  previewMode?: boolean
  previewData?: ProductDetailData | null
}>()

const route = useRoute()
const detailMissing = ref(false)
const showSpecSection = false
const previewInitial = props.previewMode && props.previewData ? props.previewData : null
const emptyDetail = (): ProductDetailData => ({ product: null, category: null, categoryParams: [], allProducts: [], relatedNews: [] })

const { data: settings } = useSsrData<Record<string, string>>(
  'productDetail.settings',
  async () => {
    if (props.previewMode) return props.previewData?.settings || {}
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  previewInitial?.settings || {}
)

const { data: detailData } = useSsrData<ProductDetailData>(
  'productDetail',
  async () => {
    if (props.previewMode) return props.previewData || emptyDetail()
    return loadDetail(String(route.params.productSlug || ''))
  },
  previewInitial || emptyDetail()
)

async function loadDetail(slug: string): Promise<ProductDetailData> {
  detailMissing.value = false
  try {
    const [detail, categories, allProducts, relatedNews] = await Promise.all([
      api.products.get(slug),
      api.categories.listByType('PRODUCT'),
      api.products.list(),
      api.products.relatedNews(slug).catch(() => []),
    ])
    if (!detail) {
      detailMissing.value = true
      return { product: null, category: null, categoryParams: [], allProducts: [], relatedNews: [] }
    }
    const categoryItem = categories.find((item: any) => item.id === detail.categoryId)
    const definitions = parseJson(categoryItem?.specs)
    return {
      product: detail,
      category: categoryItem || null,
      categoryParams: Array.isArray(definitions) ? definitions : [],
      allProducts: Array.isArray(allProducts) ? allProducts : [],
      relatedNews: Array.isArray(relatedNews) ? relatedNews : [],
    }
  } catch {
    detailMissing.value = true
    return { product: null, category: null, categoryParams: [], allProducts: [], relatedNews: [] }
  }
}

const s = (key: string, fallback: string) => settings.value[key] || fallback
const product = computed(() => detailData.value.product)
const category = computed(() => detailData.value.category)
const categoryParams = computed(() => detailData.value.categoryParams)
const contentSections = computed(() => parseContentSections(product.value?.contentSections))
const processSteps = computed(() => parseProcessSteps(category.value?.processSteps))
const packingItems = computed(() => parsePackingItems(category.value?.packingItems))
const installationFaqs = computed(() => parseInstallationFaqs(category.value?.installationFaqs))
const processEnabled = computed(() => category.value?.processEnabled !== false)
const packingEnabled = computed(() => category.value?.packingEnabled !== false)
const installationEnabled = computed(() => category.value?.installationEnabled !== false)
const relatedNews = computed(() => (detailData.value.relatedNews || []).slice(0, 2))

const moduleImageRatios = ref<Record<string, string>>({})

function moduleImageStyle(url: string): Record<string, string> {
  const ratio = moduleImageRatios.value[url]
  return ratio ? { aspectRatio: ratio } : {}
}

function onModuleImageLoad(event: Event, url: string) {
  const img = event.target as HTMLImageElement | null
  if (!img || !img.naturalWidth || !img.naturalHeight) return
  moduleImageRatios.value = {
    ...moduleImageRatios.value,
    [url]: `${img.naturalWidth} / ${img.naturalHeight}`,
  }
}

async function refreshCategoryModules() {
  const current = category.value
  if (!current?.id) return
  try {
    const categories = await api.categories.listByType('PRODUCT')
    const fresh = Array.isArray(categories) ? categories.find((item: any) => item.id === current.id) : null
    if (!fresh) return
    detailData.value = {
      ...detailData.value,
      category: {
        ...detailData.value.category,
        processSteps: fresh.processSteps,
        packingItems: fresh.packingItems,
        installationFaqs: fresh.installationFaqs,
        processEnabled: fresh.processEnabled,
        packingEnabled: fresh.packingEnabled,
        installationEnabled: fresh.installationEnabled,
      },
    }
  } catch {
    // Keep SSR-provided module data when refresh fails.
  }
}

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
  return specRows.value.filter((row) => row.featured).slice(0, 5)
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

const relatedSeed = ref(0)

function seededShuffle<T>(list: T[], seed: number): T[] {
  const result = [...list]
  let state = seed >>> 0
  for (let i = result.length - 1; i > 0; i--) {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    const random = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    const j = Math.floor(random * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const related = computed(() => {
  const list = detailData.value.allProducts.filter((p: any) => p.slug !== product.value?.slug)
  const sameCat = list.filter((p: any) => p.categoryId === product.value?.categoryId)
  const rest = list.filter((p: any) => p.categoryId !== product.value?.categoryId)
  const orderedRest = relatedSeed.value ? seededShuffle(rest, relatedSeed.value) : rest
  return [...sameCat, ...orderedRest].slice(0, 4)
})

onMounted(() => {
  const key = 'yq-related-products-' + (product.value?.id || '')
  const last = sessionStorage.getItem(key)
  for (let attempt = 0; attempt < 8; attempt++) {
    relatedSeed.value = Math.floor(Math.random() * 0xffffffff)
    const ids = related.value.map((item: any) => item.id).join(',')
    if (ids && ids !== last) break
  }
  if (!props.previewMode) refreshCategoryModules()
})

watch(related, (items) => {
  if (!relatedSeed.value || !items.length) return
  const key = 'yq-related-products-' + (product.value?.id || '')
  sessionStorage.setItem(key, items.map((item: any) => item.id).join(','))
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
    if (props.previewMode || !slug || slug === previous) return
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
    props.previewMode
      ? '产品预览 | YQ Wire Mesh'
      : product.value?.name
        ? `${product.value.name} | YQ Wire Mesh`
        : 'Product Details | YQ Wire Mesh',
  meta: () =>
    props.previewMode
      ? [{ name: 'robots', content: 'noindex, nofollow' }]
      : product.value?.name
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
  link: () => (props.previewMode ? [] : product.value ? [{ rel: 'canonical', href: SITE_BASE + route.path }] : []),
  script: () =>
    props.previewMode
      ? []
      : product.value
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
.key-features h2 { font-size: 20px; font-weight: 600; margin-bottom: 14px; }
.key-features ul { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 28px; }
.key-features li { display: flex; gap: 8px; font-size: 15px; line-height: 1.7; color: var(--color-text-body); }
.key-features li span { color: #FF9055; font-weight: 700; }
.spec-section { margin-top: 44px; }
.spec-section h2 { font-size: 20px; font-weight: 600; margin-bottom: 14px; }
.spec-section .yq-table th { font-weight: 400; }
.product-content { margin-top: 40px; padding-top: 28px; border-top: 1px solid var(--color-border); }
.product-content > h2 { font-size: 20px; font-weight: 600; margin-bottom: 14px; }
.product-content .yq-prose h1,
.product-content .yq-prose h2,
.product-content .yq-prose h3,
.product-content .yq-prose h4 { font-weight: 600; }
.detail-module { margin-top: 56px; padding-top: 0; border-top: none; }
.product-detail-page { overflow-x: clip; }
.module-banner {
  position: relative;
  display: flex;
  align-items: center;
  width: 60%;
  height: 68px;
  margin-bottom: 32px;
  padding: 0 32px;
  overflow: hidden;
  background: url('/images/title-bar-bg.png') center / 100% 100% no-repeat;
  color: #fff;
}
.module-banner h2 { position: relative; z-index: 1; margin: 0; padding-left: 22px; font-size: 34px; font-weight: 700; line-height: 1; color: #fff; }
.module-banner h2::before { content: ''; position: absolute; left: 0; top: 50%; width: 4px; height: 34px; transform: translateY(-50%); background: #fff; }
.process-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px 24px; align-items: start; }
.process-card { min-width: 0; }
.process-thumb { width: 100%; overflow: hidden; border-radius: 8px; background: #f5f5f5; }
.process-thumb img { width: 100%; height: auto; display: block; }
.process-card h3 { margin: 12px 0 6px; text-align: center; font-size: 16px; font-weight: 700; line-height: 1.4; color: #1a1a1a; }
.process-card p { margin: 0; text-align: center; font-size: 14px; line-height: 1.7; color: #555; }
.packing-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 28px; align-items: start; }
.packing-card { min-width: 0; }
.packing-thumb { width: 100%; overflow: hidden; border-radius: 8px; background: #f5f5f5; }
.packing-thumb img { width: 100%; height: auto; display: block; }
.packing-card h3 { margin: 12px 0 6px; text-align: center; font-size: 16px; font-weight: 700; line-height: 1.4; color: #1a1a1a; }
.packing-card p { margin: 0; text-align: center; font-size: 14px; line-height: 1.7; color: #555; }
.installation-section {
  width: 100vw;
  margin-top: 64px;
  margin-left: calc(50% - 50vw);
  margin-right: calc(50% - 50vw);
  padding: 56px 0;
  background: #e9f1fd;
}
.installation-inner {
  width: 100%;
  max-width: var(--yq-container);
  margin: 0 auto;
  padding: 0 24px;
}
.module-title { margin: 0 0 50px; text-align: center; font-size: 48px; font-weight: 600; line-height: 1.2; color: #000; }
.installation-list { max-width: none; margin: 0; }
.installation-item { padding: 0; border-bottom: none; }
.installation-item + .installation-item { margin-top: 35px; }
.installation-q { display: flex; align-items: center; gap: 0; font-size: 26px; font-weight: 700; line-height: 1.4; color: #00A2E9; }
.q-badge { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 68px; height: 68px; margin-right: 30px; border-radius: 50%; background: #00A2E9; color: #fff; font-size: 35px; font-weight: 400; line-height: 1; text-transform: uppercase; }
.installation-a { margin-top: 20px; padding: 15px 7% 15px 25px; background: #fff; font-size: 18px; line-height: 1.6667; color: #333; white-space: pre-line; }
.a-label { display: inline-block; margin-right: 50px; font-weight: 400; font-style: normal; }
.related-news { margin-top: 64px; padding-top: 0; border-top: none; }
.related-news-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px; align-items: start; }
.related-news-card { display: block; min-width: 0; padding: 0; border: none; text-decoration: none; color: inherit; }
.related-news-thumb { width: 100%; overflow: hidden; border: 1px solid #ddd; background: #f5f5f5; }
.related-news-thumb img { width: 100%; height: auto; display: block; transition: transform .3s ease; }
.related-news-card:hover .related-news-thumb img { transform: scale(1.06); }
.related-news-card h3 { display: block; margin: 0; padding: 20px 5%; overflow: hidden; text-align: center; font-size: 26px; font-weight: 500; line-height: 1.35; color: #333; white-space: nowrap; text-overflow: ellipsis; }
.related-news-card:hover h3 { color: #00A2E9; }
@media (max-width: 1366px) {
  .module-title { font-size: 40px; }
}
@media (max-width: 1280px) {
  .module-title { font-size: 32px; }
  .installation-q { font-size: 22px; }
  .installation-a { font-size: 16px; }
  .related-news-card h3 { font-size: 22px; }
}
@media (max-width: 1024px) { .process-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) {
  .module-banner { width: 100%; height: 48px; margin-bottom: 22px; padding: 0 16px; }
  .module-banner h2 { padding-left: 14px; font-size: 22px; }
  .module-banner h2::before { width: 3px; height: 20px; }
  .process-grid, .packing-grid, .related-news-grid { grid-template-columns: 1fr; }
  .process-card h3, .process-card p { text-align: left; }
  .module-title { margin-bottom: 30px; font-size: 24px; }
  .installation-section { padding: 32px 0; }
  .installation-item + .installation-item { margin-top: 28px; }
  .installation-q { align-items: flex-start; font-size: 18px; }
  .q-badge { width: 40px; height: 40px; margin-right: 15px; font-size: 20px; }
  .installation-a { margin-top: 12px; padding: 10px 2%; font-size: 14px; line-height: 1.6; }
  .a-label { margin-right: 12px; }
  .related-news-card h3 { font-size: 18px; padding: 16px 4%; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .related .yq-product-card .name { padding: 10px 3% 0; font-size: 18px; }
}
.related { margin-top: 64px; padding-top: 0; border-top: none; }
.related .yq-product-card .name { padding: 10px 6% 0; color: #333; font-size: 21px; font-weight: 500; line-height: 1.35; }
@media (max-width: 700px) {
  .related .yq-product-card .name { padding: 10px 3% 0; font-size: 18px; }
}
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









