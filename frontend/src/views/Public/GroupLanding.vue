<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="group?.name || s('navigation.notFound', 'Collection not found')"
      :desc="group?.description || ''"
      :crumbs="crumbs"
      :home-label="s('global.breadcrumb.home', 'Home')"
      variant="content"
    />

    <div class="yq-container yq-band">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <template v-else-if="group">
        <div v-if="categories.length" class="group-list">
          <section v-for="category in categories" :key="category.id" class="group-section">
            <div class="group-head">
              <h2>{{ category.name }}</h2>
              <RouterLink :to="`/products/${category.slug}`" class="yq-more">{{ s('global.readMore', 'Read more') }} ›</RouterLink>
            </div>
            <div v-if="category.products.length" class="yq-grid-4">
              <RouterLink
                v-for="product in category.products"
                :key="product.id"
                :to="`/products/${product.categorySlug || category.slug}/${product.slug}`"
                class="yq-product-card"
              >
                <div class="thumb">
                  <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" loading="lazy" />
                </div>
                <div class="name">{{ product.name }}</div>
                <span class="more">{{ s('global.more', 'MORE') }}</span>
              </RouterLink>
            </div>
            <div v-else class="yq-empty">{{ s('navigation.categoryEmpty', 'Products for this category are coming soon.') }}</div>
          </section>
        </div>
        <div v-else class="yq-empty">{{ s('navigation.empty', 'Products coming soon.') }}</div>
      </template>
      <div v-else class="yq-empty">
        <p>{{ s('navigation.notFoundDesc', 'The requested collection is not available.') }}</p>
        <RouterLink to="/products" class="yq-btn yq-btn-outline">{{ s('productCategory.notFound.back', 'Back to Products') }}</RouterLink>
      </div>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink, useRoute } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import { api } from '../../api'
import { useSsrData } from '../../composables/useSsrData'

const route = useRoute()
const slug = String(route.params.groupSlug || '')
const { data, loading } = useSsrData<any>(
  'group.' + slug,
  async () => {
    try { return await api.navigation.group(slug) } catch { return null }
  },
  null,
)
watch(() => route.params.groupSlug, async (value) => {
  const next = String(value || '')
  if (!next || next === slug) return
  try { data.value = await api.navigation.group(next) } catch { data.value = null }
})
const group = computed(() => data.value?.group || null)
const categories = computed(() => data.value?.categories || [])
const settings = ref<Record<string, string>>({})
const s = (key: string, fallback: string) => settings.value[key] || fallback
const crumbs = computed(() => [
  { label: s('global.breadcrumb.home', 'Home'), to: '/' },
  { label: group.value?.name || '' },
])

onMounted(async () => {
  try { settings.value = await api.settings.publicGet() } catch { settings.value = {} }
})

useHead({
  title: () => group.value?.seoTitle || (group.value ? `${group.value.name} | YQ Wire Mesh` : 'Collection - YQ Wire Mesh'),
  meta: () => [
    { name: 'description', content: group.value?.seoDescription || group.value?.description || '' },
  ],
})
</script>

<style scoped>
.group-list { display: flex; flex-direction: column; gap: 44px; }
.group-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 18px; }
.group-head h2 { font-size: 20px; font-weight: 700; }
</style>
