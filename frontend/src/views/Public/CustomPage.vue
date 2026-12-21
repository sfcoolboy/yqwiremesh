<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="page?.title || 'Page not found'"
      :desc="page?.summary || ''"
      :crumbs="crumbs"
      variant="content"
    />

    <div class="yq-container yq-band">
      <div v-if="loading" class="yq-loading">Loading...</div>
      <template v-else-if="page">
        <div class="page-content yq-prose" v-html="safeContent" />
      </template>
      <div v-else class="yq-empty">
        <p>The requested page is not available.</p>
        <RouterLink to="/about" class="yq-btn yq-btn-outline">Back to About Us</RouterLink>
      </div>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink, useRoute } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import { api } from '../../api'
import { useSsrData } from '../../composables/useSsrData'
import { sanitizeHtml } from '../../utils/sanitize'

const route = useRoute()
const slug = String(route.params.pageSlug || '')
const { data, loading } = useSsrData<any>(
  'page.' + slug,
  async () => {
    try { return await api.pages.publicGet(slug) } catch { return null }
  },
  null,
)
const page = computed(() => data.value)

async function loadPage(nextSlug: string) {
  try { data.value = await api.pages.publicGet(nextSlug) } catch { data.value = null }
}

watch(() => route.params.pageSlug, (value) => {
  const next = String(value || '')
  if (next && next !== slug) loadPage(next)
})
onMounted(() => loadPage(slug))

const crumbs = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: page.value?.title || '' },
])
const safeContent = computed(() => sanitizeHtml(page.value?.contentHtml))

useHead({
  title: () => page.value?.seoTitle || (page.value ? `${page.value.title} | YQ Wire Mesh` : 'Page - YQ Wire Mesh'),
  meta: () => [
    { name: 'description', content: page.value?.seoDescription || page.value?.summary || '' },
  ],
})
</script>

<style scoped>
.page-content { font-size: 18px; line-height: 27px; color: var(--color-text); }
.page-content :deep(img) { max-width: 100%; height: auto; }
.page-content :deep(h2) { font-size: 20px; font-weight: 700; margin: 28px 0 12px; }
.page-content :deep(h3) { font-size: 18px; font-weight: 700; margin: 22px 0 10px; }
.page-content :deep(p) { margin: 0 0 14px; }
.page-content :deep(ul), .page-content :deep(ol) { margin: 0 0 14px 22px; }
.page-content :deep(a) { color: var(--color-primary); }
.page-content :deep(table) { width: 100%; border-collapse: collapse; margin: 16px 0; }
.page-content :deep(th), .page-content :deep(td) { border: 1px solid #ddd; padding: 8px 10px; }
@media (max-width: 767px) {
  .page-content { font-size: 16px; line-height: 24px; }
}
</style>
