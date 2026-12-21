<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="s('faq.hero.title', 'FAQ')"
      :desc="s('faq.hero.desc', 'Answers to common questions about our products, services and ordering.')"
      :crumbs="crumbs"
      variant="content"
    />

    <div class="yq-container yq-band faq-page">
      <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
      <div v-else-if="categories.length" class="faq-groups">
        <section v-for="category in categories" :id="category.slug" :key="category.id" class="faq-group">
          <h2>{{ category.name }}</h2>
          <details v-for="item in category.items" :key="item.id" class="faq-item">
            <summary>
              <span class="faq-question">{{ item.question }}</span>
              <span class="faq-icon" aria-hidden="true" />
            </summary>
            <div class="faq-answer" v-html="answerHtml(item.answer)" />
          </details>
        </section>
      </div>
      <div v-else class="yq-empty">{{ s('faq.empty', 'FAQ content is being updated. Please check back soon or contact our team.') }}</div>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import { api } from '../../api'
import { useSsrData } from '../../composables/useSsrData'
import { sanitizeHtml } from '../../utils/sanitize'

const { data: settings } = useSsrData<Record<string, string>>(
  'faq.settings',
  async () => {
    try { return await api.settings.publicGet() } catch { return {} }
  },
  {},
)
const s = (key: string, fallback: string) => settings.value[key] || fallback

const { data: categories, loading } = useSsrData<any[]>(
  'faq.tree',
  async () => {
    try {
      const list = await api.faq.publicTree()
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  },
  [],
)

onMounted(async () => {
  try { settings.value = await api.settings.publicGet() } catch {}
  try {
    const list = await api.faq.publicTree()
    if (Array.isArray(list)) categories.value = list
  } catch {}
})

const crumbs = computed(() => [
  { label: s('global.breadcrumb.home', 'Home'), to: '/' },
  { label: s('faq.breadcrumb.about', 'About Us'), to: '/about' },
  { label: s('faq.hero.title', 'FAQ') },
])

function answerHtml(html: string | null | undefined): string {
  return sanitizeHtml(html)
}

const faqSchema = computed(() => {
  const mainEntity: Array<Record<string, unknown>> = []
  for (const category of categories.value) {
    for (const item of category.items || []) {
      mainEntity.push({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: String(item.answer || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        },
      })
    }
  }
  return mainEntity.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity,
      }
    : null
})

useHead({
  title: () => s('faq.seo.title', 'FAQ | YQ Wire Mesh'),
  meta: () => [
    {
      name: 'description',
      content: s('faq.seo.description', 'Frequently asked questions about YQ Wire Mesh products, specifications, services, delivery and ordering.'),
    },
  ],
  script: () => {
    const schema = faqSchema.value
    return schema
      ? [{ type: 'application/ld+json', innerHTML: JSON.stringify(schema) }]
      : []
  },
})
</script>

<style scoped>
.faq-page { max-width: var(--yq-container); }
.faq-groups { display: flex; flex-direction: column; gap: 34px; }
.faq-group h2 { font-size: 20px; font-weight: 700; margin: 0 0 14px; }
.faq-item { border: 1px solid #eeeeee; margin-bottom: 14px; padding: 0 24px; background: #fff; }
.faq-item summary { position: relative; display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 15px 0; cursor: pointer; list-style: none; font-size: 16px; line-height: 1.5; color: var(--color-text-heading); }
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary:hover { color: var(--color-primary); }
.faq-icon { position: relative; flex: 0 0 18px; width: 18px; height: 18px; margin-top: 3px; }
.faq-icon::before, .faq-icon::after { content: ''; position: absolute; background: currentColor; }
.faq-icon::before { left: 1px; right: 1px; top: 8px; height: 1.5px; }
.faq-icon::after { top: 1px; bottom: 1px; left: 8px; width: 1.5px; transition: transform 0.2s ease; }
.faq-item[open] .faq-icon::after { transform: scaleY(0); }
.faq-answer { margin: 0 0 24px; font-size: 18px; line-height: 27px; color: var(--color-text); }
.faq-answer :deep(p) { margin: 0 0 12px; }
.faq-answer :deep(p:last-child) { margin-bottom: 0; }
.faq-answer :deep(a) { color: var(--color-primary); }
.faq-answer :deep(ul), .faq-answer :deep(ol) { margin: 0 0 12px 20px; }
@media (min-width: 1200px) {
  .faq-item { margin-right: 64px; }
}
@media (max-width: 767px) {
  .faq-item { padding: 0 16px; }
  .faq-item summary { font-size: 16px; padding: 14px 0; }
  .faq-answer { font-size: 16px; line-height: 24px; }
}
</style>
