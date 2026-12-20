<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="category?.nameEn || s('productCategory.notFound.title', 'Category not found')"
      :desc="category?.description || ''"
      :crumbs="crumbs"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <template v-else-if="category">
        <div class="yq-tabs">
          <RouterLink
            v-for="cat in productCategories"
            :key="cat.id"
            :to="`/products/${cat.slug}`"
            :class="{ active: cat.id === category.id }"
          >{{ cat.nameEn }}</RouterLink>
        </div>

        <div v-if="pagedProducts.length" class="yq-grid-4">
          <RouterLink
            v-for="p in pagedProducts"
            :key="p.id"
            :to="`/products/${p.categorySlug || category.slug}/${p.slug}`"
            class="yq-product-card"
          >
            <div class="thumb">
              <img v-if="p.imageUrl" :src="p.imageUrl" :alt="p.name" loading="lazy" />
            </div>
            <div class="name">{{ p.name }}</div>
            <span class="more">{{ s('global.more', 'MORE') }}</span>
          </RouterLink>
        </div>
        <div v-else class="yq-empty">{{ s('productCategory.empty', 'No products listed in this category yet. Contact us for available specifications and quotes.') }}</div>

        <PublicPagination v-if="products.length" :page="page" :pages="pages" @change="goPage" />

        <div v-if="category.children?.length" class="subcats">
          <h2>{{ s('products.subcategories.title', 'Subcategories') }}</h2>
          <div class="yq-grid-4">
            <RouterLink v-for="sc in category.children" :key="sc.id" :to="`/products/${sc.slug}`" class="subcat-card">
              <div class="sc-img">
                <img v-if="sc.imageUrl" :src="sc.imageUrl" :alt="sc.nameEn" loading="lazy" />
              </div>
              <h3>{{ sc.nameEn }}</h3>
            </RouterLink>
          </div>
        </div>

        <GeoContentSections :sections="contentSections" />
      </template>
      <div v-else class="yq-empty">
        <p>{{ s('productCategory.notFound.desc', 'The requested product category is not available.') }}</p>
        <RouterLink to="/products" class="yq-btn yq-btn-outline notfound-btn">{{ s('productCategory.notFound.back', 'Back to Products') }}</RouterLink>
      </div>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import PublicPagination from '../../components/PublicPagination.vue'
import GeoContentSections from '../../components/GeoContentSections.vue'
import { parseContentSections } from '../../composables/contentSections'
import { categoryPageSchema } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const route = useRoute()

const { data: settings } = useSsrData<Record<string, string>>(
  'productCategory.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: productCategories } = useSsrData<any[]>(
  'productCategory.allCats',
  async () => {
    try {
      return await api.categories.listByType('PRODUCT')
    } catch {
      return []
    }
  },
  []
)

interface CategoryPageData {
  category: any
  products: any[]
}

const { data: pageData, loading } = useSsrData<CategoryPageData>(
  'categoryPage',
  async () => {
    try {
      const res = await api.categories.getBySlug(route.params.categorySlug as string)
      return {
        category: res?.category || null,
        products: Array.isArray(res?.products) ? res.products : [],
      }
    } catch {
      return { category: null, products: [] }
    }
  },
  { category: null, products: [] }
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const category = computed(() => pageData.value.category)
const products = computed(() => pageData.value.products)
const contentSections = computed(() => parseContentSections(category.value?.contentSections))

const crumbs = computed(() => [
  { label: s('global.breadcrumb.home', 'Home'), to: '/' },
  { label: s('global.header.nav.products', 'Products'), to: '/products' },
  { label: category.value?.nameEn || s('productCategory.notFound.title', 'Category not found') },
])

const page = ref(1)
const PAGE_SIZE = 9
const pages = computed(() => Math.max(1, Math.ceil(products.value.length / PAGE_SIZE)))
const pagedProducts = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return products.value.slice(start, start + PAGE_SIZE)
})
function goPage(target: number) {
  if (target < 1 || target > pages.value) return
  page.value = target
}

watch(
  () => route.params.categorySlug,
  async (slug, previous) => {
    if (!slug || slug === previous) return
    loading.value = true
    try {
      const res = await api.categories.getBySlug(String(slug))
      pageData.value = {
        category: res?.category || null,
        products: Array.isArray(res?.products) ? res.products : [],
      }
    } catch {
      pageData.value = { category: null, products: [] }
    } finally {
      page.value = 1
      loading.value = false
    }
  }
)

useHead({
  title: () =>
    category.value
      ? `${category.value.nameEn} - Products | YQ Wire Mesh`
      : 'Products Category - YQ Wire Mesh',
  meta: () =>
    category.value
      ? [
          {
            name: 'description',
            content:
              category.value.description ||
              `Browse ${category.value.nameEn || 'this category'} products from YQ Wire Mesh with full specifications.`,
          },
        ]
      : [],
  script: () =>
    category.value
      ? [
          {
            type: 'application/ld+json',
            innerHTML: JSON.stringify(categoryPageSchema(category.value, products.value)),
          },
        ]
      : [],
})
</script>

<style scoped>
.subcats { margin-top: 40px; }
.subcats h2 { font-size: 20px; font-weight: 700; margin-bottom: 16px; }
.subcat-card { display: block; text-align: center; }
.subcat-card .sc-img { aspect-ratio: 1 / 1; background: var(--color-bg-card); overflow: hidden; }
.subcat-card .sc-img img { width: 100%; height: 100%; object-fit: contain; }
.subcat-card h3 { font-size: 16px; color: var(--color-text-muted); padding: 10px 8px 2px; }
.notfound-btn { margin-top: 16px; }
</style>
