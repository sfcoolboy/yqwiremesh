<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="s('factory.hero.title', 'Our Factory')"
      :desc="s('factory.hero.desc', 'See where quality metal products are made — Anping, Hebei, China.')"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <!-- Capabilities -->
    <section class="yq-band-lg">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('factory.capabilities.title', 'Manufacturing Capabilities') }}</h2>
        </div>
        <div class="cap-grid">
          <div v-for="(c, i) in capabilities" :key="i" class="cap-card">
            <div class="cap-icon" aria-hidden="true">
              <svg v-if="i === 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6" /></svg>
              <svg v-else-if="i === 1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" /></svg>
              <svg v-else-if="i === 2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 8-4.5-.5-8-3-8-8V7l8-4z" /><path d="M9 12l2 2 4-4" /></svg>
            </div>
            <h3>{{ c.title }}</h3>
            <p>{{ c.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Gallery -->
    <section class="yq-band-lg yq-band-subtle">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('factory.gallery.title', 'Inside the Facility') }}</h2>
        </div>
        <div v-if="loading" class="yq-loading">{{ s('global.loading', 'Loading...') }}</div>
        <div v-else-if="photos.length" class="yq-grid-3 gallery">
          <div v-for="(photo, i) in photos" :key="i" class="gallery-item" @click="openLightbox(i)">
            <img :src="photo.imageUrl" :alt="photo.caption || s('factory.gallery.title', 'Inside the Facility')" loading="lazy" />
            <div v-if="photo.caption" class="gallery-caption">{{ photo.caption }}</div>
          </div>
        </div>
        <div v-else class="yq-empty">{{ s('factory.empty', 'Factory photos are being updated. Please check back soon.') }}</div>
      </div>
    </section>

    <!-- Certifications -->
    <section v-if="certList.length" class="yq-band">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('factory.cert.title', 'Certifications & Standards') }}</h2>
        </div>
        <ul class="cert-list">
          <li v-for="c in certList" :key="c">{{ c }}</li>
        </ul>
      </div>
    </section>

    <!-- CTA -->
    <section class="yq-cta-band">
      <div class="yq-container yq-cta-inner">
        <div>
          <h2>{{ s('factory.cta.title', 'Want to visit our factory?') }}</h2>
          <p>{{ s('factory.cta.desc', 'Contact us to arrange a tour or request the latest production video.') }}</p>
        </div>
        <RouterLink to="/about#contact" class="yq-btn factory-cta">{{ s('factory.cta.button', 'Contact Us') }}</RouterLink>
      </div>
    </section>

    <div v-if="lightboxIdx !== null" class="lightbox" @click="lightboxIdx = null">
      <img :src="photos[lightboxIdx].imageUrl" :alt="photos[lightboxIdx].caption" />
      <span class="lightbox-close" aria-label="Close">&times;</span>
      <button class="lb-nav" @click.stop="prev()" aria-label="Previous">&#8249;</button>
      <button class="lb-nav right" @click.stop="next()" aria-label="Next">&#8250;</button>
    </div>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const { data: settings } = useSsrData<Record<string, string>>(
  'factory.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: photoData, loading } = useSsrData<any[]>(
  'factory.photos',
  async () => {
    try {
      const list = await api.factoryImages.forFactory()
      return list.filter((p: any) => p.imageUrl).map((p: any) => ({ imageUrl: p.imageUrl, caption: p.caption || '' }))
    } catch {
      return []
    }
  },
  []
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const photos = computed(() => photoData.value)
const certList = computed(() =>
  String(settings.value['company.certifications'] || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item)
)

const capabilities = computed(() => [
  { title: s('factory.cap.1.title', 'CNC Cutting'), desc: s('factory.cap.1.desc', 'Precision cutting of grating and mesh panels to project dimensions.') },
  { title: s('factory.cap.2.title', 'Automated Welding'), desc: s('factory.cap.2.desc', 'Consistent weld quality on high-volume production lines.') },
  { title: s('factory.cap.3.title', 'Hot-dip Galvanizing'), desc: s('factory.cap.3.desc', 'Corrosion-resistant zinc coating for long outdoor service life.') },
  { title: s('factory.cap.4.title', 'Quality Inspection'), desc: s('factory.cap.4.desc', 'Dimensional, coating and load checks on every production batch.') },
])

const lightboxIdx = ref<number | null>(null)
const prev = () => {
  if (lightboxIdx.value !== null) lightboxIdx.value = (lightboxIdx.value - 1 + photos.value.length) % photos.value.length
}
const next = () => {
  if (lightboxIdx.value !== null) lightboxIdx.value = (lightboxIdx.value + 1) % photos.value.length
}
const openLightbox = (i: number) => {
  lightboxIdx.value = i
}

function onClose(e: KeyboardEvent) {
  if (e.key === 'Escape') lightboxIdx.value = null
}
onMounted(() => document.addEventListener('keydown', onClose))
onUnmounted(() => document.removeEventListener('keydown', onClose))

useHead({
  title: () => s('seo.factory.title', 'Our Factory | Manufacturing Facility Tour - YQ Wire Mesh'),
  meta: () => [{ name: 'description', content: s('seo.factory.description', 'Tour our 20,000 m2 production facility No. 229, Chengnan Industrial Park, Anping County, Hebei. CNC cutting, automated welding, and hot-dip galvanizing capabilities.') }],
})
</script>

<style scoped>
.cap-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
.cap-card { border: 1px solid var(--color-border); padding: 24px 20px; background: #fff; }
.cap-icon { width: 44px; height: 44px; border: 1px solid var(--color-border); color: var(--color-primary); display: flex; align-items: center; justify-content: center; margin-bottom: 14px; }
.cap-icon svg { width: 24px; height: 24px; }
.cap-card h3 { font-size: 18px; font-weight: 700; margin-bottom: 6px; color: var(--color-text-heading); }
.cap-card p { font-size: 14px; line-height: 1.65; color: var(--color-text-muted); }
.gallery { gap: 20px; }
.gallery-item { position: relative; aspect-ratio: 4 / 3; overflow: hidden; background: var(--color-bg-card); cursor: pointer; }
.gallery-item img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
.gallery-item:hover img { transform: scale(1.05); }
.gallery-caption { position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 12px; background: rgba(0, 40, 86, 0.75); color: #fff; font-size: 13px; }
.cert-list { list-style: none; display: flex; flex-wrap: wrap; gap: 10px; }
.cert-list li { border: 1px solid var(--color-border); background: var(--color-bg-subtle); padding: 8px 16px; font-size: 14px; color: var(--color-primary-deep); }
.factory-cta { background: #fff; color: var(--color-primary-deep); flex-shrink: 0; }
.factory-cta:hover { background: var(--color-primary); color: #fff; }
.lightbox { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.9); z-index: 1001; display: flex; align-items: center; justify-content: center; }
.lightbox img { max-width: 90vw; max-height: 85vh; }
.lightbox-close { position: absolute; top: 20px; right: 28px; color: #fff; font-size: 36px; cursor: pointer; }
.lb-nav { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(255, 255, 255, 0.15); border: none; color: #fff; font-size: 32px; width: 48px; height: 48px; cursor: pointer; }
.lb-nav.right { right: 20px; }
.lb-nav:not(.right) { left: 20px; }
@media (max-width: 992px) {
  .cap-grid { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 768px) {
  .cap-grid { grid-template-columns: 1fr; }
}
</style>
