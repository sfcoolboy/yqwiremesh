<template>
  <section v-if="sections" class="geo-content">
    <div v-if="sections.definition" class="geo-block geo-definition">
      <h2>Overview</h2>
      <p>{{ sections.definition }}</p>
    </div>

    <div v-if="guideHtml" class="geo-block">
      <h2>Selection guide</h2>
      <div class="geo-markdown" v-html="guideHtml" />
    </div>

    <div v-if="sections.standards.length" class="geo-block">
      <h2>Applicable standards</h2>
      <div class="geo-table-wrap">
        <table class="geo-table">
          <thead>
            <tr>
              <th>Standard</th>
              <th>Scope</th>
              <th>Market</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="standard in sections.standards" :key="standard.code">
              <td>{{ standard.code }}</td>
              <td>{{ standard.scope || '—' }}</td>
              <td>{{ standard.market || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="sections.proofPoints.length" class="geo-block">
      <h2>Why choose YQ Wire Mesh</h2>
      <div class="geo-proof-grid">
        <div v-for="point in sections.proofPoints" :key="point.label" class="geo-proof">
          <span class="geo-proof-label">{{ point.label }}</span>
          <strong class="geo-proof-value">{{ point.value }}</strong>
        </div>
      </div>
    </div>

    <div v-if="sections.faqs.length" class="geo-block">
      <h2>Frequently asked questions</h2>
      <div class="geo-faq-list">
        <article v-for="faq in sections.faqs" :key="faq.q" class="geo-faq">
          <h3>{{ faq.q }}</h3>
          <p>{{ faq.a }}</p>
        </article>
      </div>
    </div>

    <p v-if="reviewedText" class="geo-reviewed">{{ reviewedText }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ContentSections } from '../composables/contentSections'
import { renderMarkdown } from '../composables/contentSections'

const props = defineProps<{ sections: ContentSections | null }>()

const guideHtml = computed(() => (props.sections ? renderMarkdown(props.sections.selectionGuide) : ''))

const reviewedText = computed(() => {
  const sections = props.sections
  if (!sections) return ''
  if (sections.reviewedBy && sections.reviewedAt) {
    return `Reviewed by ${sections.reviewedBy} on ${sections.reviewedAt}`
  }
  if (sections.reviewedBy) return `Reviewed by ${sections.reviewedBy}`
  if (sections.reviewedAt) return `Last reviewed on ${sections.reviewedAt}`
  return ''
})
</script>

<style scoped>
.geo-content { width: 100%; margin-top: 48px; border-top: 1px solid var(--yq-gray-200); padding-top: 36px; }
.geo-block { margin-bottom: 36px; }
.geo-block h2 { font-size: 24px; line-height: 1.3; margin: 0 0 14px; color: var(--yq-gray-900); }
.geo-definition p { font-size: 15px; line-height: 1.75; color: var(--yq-gray-700); margin: 0; max-width: 900px; }
.geo-markdown { font-size: 15px; line-height: 1.75; color: var(--yq-gray-700); }
.geo-markdown :deep(h2) { font-size: 20px; margin: 24px 0 10px; color: var(--yq-gray-900); }
.geo-markdown :deep(h3) { font-size: 17px; margin: 20px 0 8px; color: var(--yq-gray-900); }
.geo-markdown :deep(p) { margin: 0 0 12px; }
.geo-markdown :deep(ul), .geo-markdown :deep(ol) { margin: 0 0 14px; padding-left: 22px; }
.geo-markdown :deep(li) { margin-bottom: 6px; }
.geo-markdown :deep(a) { color: var(--yq-red); }
.geo-markdown :deep(table) { width: 100%; border-collapse: collapse; margin: 12px 0 16px; font-size: 14px; }
.geo-markdown :deep(th), .geo-markdown :deep(td) { border: 1px solid var(--yq-gray-200); padding: 8px 10px; text-align: left; vertical-align: top; }
.geo-table-wrap { overflow-x: auto; }
.geo-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.geo-table th, .geo-table td { border: 1px solid var(--yq-gray-200); padding: 10px 12px; text-align: left; vertical-align: top; }
.geo-table th { background: var(--yq-gray-50); color: var(--yq-gray-800); font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
.geo-table td:first-child { font-weight: 600; color: var(--yq-gray-900); white-space: nowrap; }
.geo-proof-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.geo-proof { border: 1px solid var(--yq-gray-200); border-radius: 4px; padding: 16px; background: #fff; }
.geo-proof-label { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--yq-gray-500); margin-bottom: 6px; }
.geo-proof-value { display: block; font-size: 16px; line-height: 1.4; color: var(--yq-gray-900); }
.geo-faq-list { border-top: 1px solid var(--yq-gray-200); }
.geo-faq { padding: 16px 0; border-bottom: 1px solid var(--yq-gray-200); }
.geo-faq h3 { font-size: 16px; line-height: 1.45; margin: 0 0 6px; color: var(--yq-gray-900); }
.geo-faq p { font-size: 14px; line-height: 1.7; color: var(--yq-gray-700); margin: 0; }
.geo-reviewed { font-size: 13px; color: var(--yq-gray-500); margin: 8px 0 0; }
@media (max-width: 900px) {
  .geo-proof-grid { grid-template-columns: 1fr; }
  .geo-content { margin-top: 32px; padding-top: 28px; }
  .geo-block h2 { font-size: 21px; }
}
</style>
