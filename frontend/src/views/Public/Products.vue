<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="s('products.hero.title', 'Products')"
      :desc="s('products.hero.desc', 'Explore our full range of metal grating and wire mesh solutions.')"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <div class="yq-container yq-band">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <template v-else>
        <div class="yq-tabs">
          <button :class="{ active: selectedId === null }" @click="selectCategory(null)">{{ s('products.all', 'All Products') }}</button>
          <button
            v-for="cat in topCategories"
            :key="cat.id"
            :class="{ active: selectedId === cat.id }"
            @click="selectCategory(cat.id)"
          >{{ cat.nameEn }}</button>
        </div>

        <div v-if="pagedProducts.length" class="yq-grid-3">
          <RouterLink
            v-for="p in pagedProducts"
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
        <div v-else class="yq-empty">{{ s('products.empty', 'No products listed yet. Contact us for details.') }}</div>

        <PublicPagination v-if="filtered.length" :page="page" :pages="pages" @change="goPage" />

        <div v-if="selectedCat?.children?.length" class="subcats">
          <h2>{{ s('products.subcategories.title', 'Subcategories') }}</h2>
          <div class="yq-grid-3 subcat-grid">
            <RouterLink
              v-for="sc in selectedCat.children"
              :key="sc.id"
              :to="`/products/${sc.slug}`"
              class="subcat-card"
            >
              <div class="sc-img">
                <img v-if="sc.imageUrl" :src="sc.imageUrl" :alt="sc.nameEn" loading="lazy" />
              </div>
              <h3>{{ sc.nameEn }}</h3>
              <p v-if="sc.description">{{ sc.description }}</p>
            </RouterLink>
          </div>
        </div>
      </template>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import PublicPagination from '../../components/PublicPagination.vue'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const route = useRoute()
const router = useRouter()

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

const s = (key: string, fallback: string) => settings.value[key] || fallback
const loading = computed(() => catsLoading.value || productsLoading.value)

const initialCat = route.query.cat ? Number(route.query.cat) : null
const selectedId = ref<number | null>(initialCat)
const page = ref(1)
const PAGE_SIZE = 9

const topCategories = computed(() => cats.value.filter((c: any) => !c.parentId))
const selectedCat = computed(() => cats.value.find((c: any) => c.id === selectedId.value) || null)
const filtered = computed(() => {
  if (selectedId.value === null) return allProducts.value
  return allProducts.value.filter((p: any) => p.categoryId === selectedId.value)
})
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const pagedProducts = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filtered.value.slice(start, start + PAGE_SIZE)
})

function selectCategory(id: number | null) {
  selectedId.value = id
  page.value = 1
  router.replace({ path: '/products', query: id === null ? {} : { cat: String(id) } })
}

function goPage(target: number) {
  if (target < 1 || target > pages.value) return
  page.value = target
}

watch(
  () => route.query.cat,
  (value) => {
    const next = value ? Number(value) : null
    if (next === selectedId.value) return
    selectedId.value = next
    page.value = 1
  }
)

useHead({
  title: () => s('seo.products.title', 'Products | Steel Grating & Wire Mesh - YQ Wire Mesh'),
  meta: () => [{ name: 'description', content: s('seo.products.description', 'Browse our full product range: steel grating and galvanized steel wire. Custom sizes and specifications available.') }],
})
</script>

<style scoped>
.subcats { margin-top: 40px; }
.subcats h2 { font-size: 20px; font-weight: 700; margin-bottom: 16px; }
.subcat-grid { gap: 20px; }
.subcat-card { display: block; text-align: center; }
.subcat-card .sc-img { aspect-ratio: 1 / 1; background: var(--color-bg-card); overflow: hidden; }
.subcat-card .sc-img img { width: 100%; height: 100%; object-fit: contain; }
.subcat-card h3 { font-size: 16px; color: var(--color-text-muted); padding: 10px 8px 2px; }
.subcat-card p { font-size: 13px; line-height: 1.5; color: var(--color-text-muted); padding-bottom: 8px; }
</style>
