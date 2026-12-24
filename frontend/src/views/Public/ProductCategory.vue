<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      class="products-subhead"
      :title="category?.nameEn || s('productCategory.notFound.title', 'Category not found')"
      :desc="category?.description || ''"
      :crumbs="crumbs"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band category-band">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <template v-else-if="category">
        <div class="catalog-layout">
          <div class="catalog-sidebar-wrap">
            <ProductCatalogSidebar
              :groups="groups"
              :active-group-slug="activeGroup?.slug || ''"
              :active-category-slug="String(route.params.categorySlug || '')"
            />
          </div>

          <div class="catalog-main">
            <div v-if="pagedProducts.length" class="catalog-grid">
              <RouterLink
                v-for="p in pagedProducts"
                :key="p.id"
                :to="`/products/${p.categorySlug || category.slug}/${p.slug}`"
                class="yq-product-card"
              >
                <div class="product-card-inner">
                  <div class="thumb">
                    <img v-if="p.imageUrl" :src="p.imageUrl" :alt="p.name" loading="lazy" />
                  </div>
                  <div class="name">{{ p.name }}</div>
                  <span class="more">{{ s('global.more', 'MORE') }}</span>
                </div>
              </RouterLink>
            </div>
            <div v-else class="yq-empty">{{ s('productCategory.empty', 'No products listed in this category yet. Contact us for available specifications and quotes.') }}</div>

            <ProductPagination v-if="products.length" :page="page" :pages="pages" @change="goPage" />

            <GeoContentSections :sections="contentSections" />
          </div>
        </div>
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
import { computed, ref } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import ProductCatalogSidebar from '../../components/ProductCatalogSidebar.vue'
import ProductPagination from '../../components/ProductPagination.vue'
import GeoContentSections from '../../components/GeoContentSections.vue'
import { parseContentSections } from '../../composables/contentSections'
import { categoryIds, buildCatalogGroups } from '../../composables/productCatalog'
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
const { data: categories } = useSsrData<any[]>(
  'productCategory.categories',
  async () => {
    try {
      return await api.categories.tree()
    } catch {
      return []
    }
  },
  []
)
const { data: navigation } = useSsrData<any[]>(
  'productCategory.navigation',
  async () => {
    try {
      return await api.navigation.tree()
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

const groups = computed(() => buildCatalogGroups(navigation.value, categories.value))
const activeGroup = computed(() => {
  const current = category.value
  if (!current) return null
  const byId = groups.value.find((group) => categoryIds(group.categories).includes(Number(current.id)))
  if (byId) return byId
  return groups.value.find((group) => Number(group.id) === Number(current.navGroupId)) || null
})

const crumbs = computed(() => [
  { label: s('global.breadcrumb.home', 'Home'), to: '/' },
  { label: s('global.header.nav.products', 'Products'), to: '/products' },
  { label: category.value?.nameEn || s('productCategory.notFound.title', 'Category not found') },
])

const page = ref(1)
const PAGE_SIZE = 12
const pages = computed(() => Math.max(1, Math.ceil(products.value.length / PAGE_SIZE)))
const pagedProducts = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return products.value.slice(start, start + PAGE_SIZE)
})

function goPage(target: number) {
  if (target < 1 || target > pages.value) return
  page.value = target
}

useHead(() => ({
  title: category.value
    ? `${category.value.nameEn} - YQ Wire Mesh`
    : s('seo.products.title', 'Products | Steel Grating & Wire Mesh - YQ Wire Mesh'),
  meta: [{ name: 'description', content: category.value?.description || s('seo.products.description', 'Browse our full product range.') }],
  script: categoryPageSchema(category.value, products.value) as any,
}))
</script>

<style scoped>
.category-band { min-width: 0; max-width: var(--yq-container); padding: 40px 0; }
.products-subhead :deep(.yq-subhead) { padding: 34px 24px 6px; }
.products-subhead :deep(.yq-subhead .sub-title) { font-size: 37px; font-weight: 600; line-height: 1.2; }
.products-subhead :deep(.yq-subhead .sub-desc) { margin-top: 24px; font-size: 18px; line-height: 1.2; }
.catalog-layout { display: grid; grid-template-columns: 396px minmax(0, 1fr); gap: 68px; align-items: start; }
.catalog-sidebar-wrap { position: sticky; top: 24px; align-self: start; min-width: 0; }
.catalog-main { min-width: 0; }
.catalog-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 30px 26px; padding: 0 13px; }
.catalog-main :deep(.yq-product-card .name) { min-height: 40px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
@media (max-width: 1440px) {
  .products-subhead :deep(.yq-subhead .sub-title) { font-size: 28px; }
}
@media (max-width: 1366px) { .catalog-layout { grid-template-columns: 300px minmax(0, 1fr); gap: 20px; } }
@media (max-width: 1280px) {
  .products-subhead :deep(.yq-subhead .sub-title) { font-size: 24px; }
}
@media (max-width: 900px) {
  .category-band { padding: 30px 16px; }
  .catalog-layout { grid-template-columns: 1fr; gap: 20px; }
  .catalog-sidebar-wrap { position: static; }
  .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; padding: 0; }
}
@media (max-width: 560px) {
  .products-subhead :deep(.yq-subhead .sub-title) { font-size: 20px; }
  .catalog-grid { grid-template-columns: 1fr; }
}
</style>
