<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="pageTitle"
      :desc="pageDesc"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band products-band">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <div v-else class="catalog-layout">
        <div class="catalog-sidebar-wrap">
          <ProductCatalogSidebar
            :groups="groups"
            :active-group-slug="activeGroup?.slug || activeCategoryGroup?.slug || ''"
          />
        </div>

        <div class="catalog-main">
          <div v-if="pagedProducts.length" class="catalog-grid">
            <RouterLink
              v-for="p in pagedProducts"
              :key="p.id"
              :to="`/products/${p.categorySlug || 'products'}/${p.slug}`"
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
          <div v-else class="yq-empty">{{ s('products.empty', 'No products listed yet. Contact us for details.') }}</div>

          <ProductPagination v-if="filtered.length" :page="page" :pages="pages" @change="goPage" />
        </div>
      </div>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import ProductCatalogSidebar from '../../components/ProductCatalogSidebar.vue'
import ProductPagination from '../../components/ProductPagination.vue'
import { useSsrData } from '../../composables/useSsrData'
import { buildCatalogGroups, categoryIds } from '../../composables/productCatalog'
import { api } from '../../api'

const route = useRoute()

const { data: settings } = useSsrData<Record<string, string>>(
  'products.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: cats, loading: catsLoading } = useSsrData<any[]>(
  'products.categories',
  async () => {
    try {
      return await api.categories.tree()
    } catch {
      return []
    }
  },
  []
)
const { data: allProducts, loading: productsLoading } = useSsrData<any[]>(
  'products.all',
  async () => {
    try {
      return await api.products.list()
    } catch {
      return []
    }
  },
  []
)
const { data: navigation } = useSsrData<any[]>(
  'products.navigation',
  async () => {
    try {
      return await api.navigation.tree()
    } catch {
      return []
    }
  },
  []
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const loading = computed(() => catsLoading.value || productsLoading.value)

const groups = computed(() => buildCatalogGroups(navigation.value, cats.value))
const groupSlug = computed(() => (typeof route.query.group === 'string' ? route.query.group : ''))
const activeGroup = computed(() => groups.value.find((group) => group.slug === groupSlug.value) || null)

const legacyCategoryId = computed(() => (route.query.cat ? Number(route.query.cat) : null))
const activeCategoryGroup = computed(() => {
  if (!legacyCategoryId.value) return null
  return groups.value.find((group) => categoryIds(group.categories).includes(Number(legacyCategoryId.value))) || null
})

const pageTitle = computed(() => activeGroup.value?.label || s('products.hero.title', 'Products'))
const pageDesc = computed(() => activeGroup.value?.note || s('products.hero.desc', 'Explore our full range of metal grating and wire mesh solutions.'))

const filtered = computed(() => {
  if (activeGroup.value) {
    const ids = categoryIds(activeGroup.value.categories)
    return allProducts.value.filter((product: any) => ids.includes(Number(product.categoryId)))
  }
  if (legacyCategoryId.value) {
    return allProducts.value.filter((product: any) => Number(product.categoryId) === Number(legacyCategoryId.value))
  }
  return allProducts.value
})

const page = ref(1)
const PAGE_SIZE = 12
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const pagedProducts = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filtered.value.slice(start, start + PAGE_SIZE)
})

function goPage(target: number) {
  if (target < 1 || target > pages.value) return
  page.value = target
}

watch(
  () => [route.query.group, route.query.cat],
  () => { page.value = 1 }
)
watch(filtered, () => {
  if (page.value > pages.value) page.value = 1
})

useHead({
  title: () => s('seo.products.title', 'Products | Steel Grating & Wire Mesh - YQ Wire Mesh'),
  meta: () => [{ name: 'description', content: s('seo.products.description', 'Browse our full product range: steel grating and galvanized steel wire. Custom sizes and specifications available.') }],
})
</script>

<style scoped>
.products-band { min-width: 0; }
.catalog-layout { display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 40px; align-items: start; }
.catalog-sidebar-wrap { position: sticky; top: 24px; align-self: start; min-width: 0; }
.catalog-main { min-width: 0; }
.catalog-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; }
.catalog-main :deep(.yq-product-card .name) { min-height: 49px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
@media (max-width: 1200px) { .catalog-layout { grid-template-columns: 300px minmax(0, 1fr); gap: 24px; } .catalog-grid { gap: 22px; } }
@media (max-width: 900px) {
  .catalog-layout { grid-template-columns: 1fr; gap: 20px; }
  .catalog-sidebar-wrap { position: static; }
  .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
}
@media (max-width: 560px) { .catalog-grid { grid-template-columns: 1fr; } }
</style>
