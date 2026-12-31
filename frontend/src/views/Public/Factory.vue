<template>
  <div class="yq-main company-env-page">
    <PublicHeader />

    <section class="env-hero" aria-label="Company Environment banner">
      <img :src="heroImage" alt="Company Environment" @error="onHeroError" />
    </section>

    <nav class="env-path-bar" aria-label="Breadcrumb">
      <ol class="env-layout env-path-list">
        <li><RouterLink to="/">{{ s('global.breadcrumb.home', 'Home') }}</RouterLink></li>
        <li><RouterLink to="/about">{{ crumbAbout }}</RouterLink></li>
        <li class="is-current"><span aria-current="page">{{ pageTitle }}</span></li>
      </ol>
    </nav>

    <section class="env-main">
      <div class="env-layout">
        <h1 class="env-page-title">{{ pageTitle }}</h1>
        <article v-if="categories.length" class="env-entry">
          <section v-for="cat in categories" :key="cat.id" class="env-category">
            <h2 class="env-category-title">{{ cat.nameEn }}</h2>
            <div class="env-gallery">
              <figure v-for="img in cat.images" :key="img.id" class="env-img-item">
                <button
                  type="button"
                  class="env-img-btn"
                  :aria-label="'View ' + (img.caption || cat.nameEn)"
                  @click="openImage(img)"
                >
                  <img :src="img.imageUrl" :alt="img.caption || cat.nameEn" loading="lazy" />
                </button>
              </figure>
            </div>
          </section>
        </article>
        <div v-else class="env-empty">{{ emptyText }}</div>
      </div>
    </section>

    <PublicFooter />

    <div v-if="lightboxIndex !== null" class="env-lightbox" role="dialog" aria-modal="true" aria-label="Image preview" @click="closeLightbox">
      <img :src="flatImages[lightboxIndex]?.imageUrl" :alt="flatImages[lightboxIndex]?.caption || ''" @click.stop />
      <button type="button" class="env-lightbox-close" aria-label="Close" @click.stop="closeLightbox">&times;</button>
      <button v-if="flatImages.length > 1" type="button" class="env-lightbox-nav prev" aria-label="Previous image" @click.stop="prevImage">&#8249;</button>
      <button v-if="flatImages.length > 1" type="button" class="env-lightbox-nav next" aria-label="Next image" @click.stop="nextImage">&#8250;</button>
      <span v-if="flatImages.length > 1" class="env-lightbox-count">{{ lightboxIndex + 1 }} / {{ flatImages.length }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

const DEFAULT_HERO = '/images/about/about-banner.jpg'

interface CompanyEnvImage {
  id: number
  imageUrl: string
  caption?: string
  sort?: number
}

interface CompanyEnvCategory {
  id: number
  nameEn: string
  slug?: string
  sort?: number
  images: CompanyEnvImage[]
}

interface CompanyPageData {
  heroImage?: string
  categories?: CompanyEnvCategory[]
}

const { data: settings } = useSsrData<Record<string, string>>(
  'companyPage.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: pageData } = useSsrData<CompanyPageData>(
  'companyPage.data',
  async () => {
    try {
      return await api.companyPage.publicGet()
    } catch {
      return { categories: [] }
    }
  },
  { categories: [] }
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const pageTitle = computed(() => s('company.page.title', 'Company Environment'))
const crumbAbout = computed(() => s('company.page.breadcrumb.about', 'About Us'))
const emptyText = computed(() => s('company.page.empty', 'Company environment photos are being updated. Please check back soon.'))

const heroFailed = ref(false)
watch(pageData, () => { heroFailed.value = false })
const heroImage = computed(() => {
  if (heroFailed.value) return DEFAULT_HERO
  const configured = (pageData.value.heroImage || '').trim()
  return configured || DEFAULT_HERO
})
function onHeroError(): void {
  heroFailed.value = true
}

const categories = computed<CompanyEnvCategory[]>(() => {
  const list = Array.isArray(pageData.value.categories) ? pageData.value.categories : []
  return list
    .filter((cat) => cat && Array.isArray(cat.images) && cat.images.length > 0)
    .slice()
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0) || Number(a.id || 0) - Number(b.id || 0))
    .map((cat) => ({
      ...cat,
      nameEn: cat.nameEn || '',
      images: cat.images
        .filter((img) => img && img.imageUrl)
        .slice()
        .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0) || Number(a.id || 0) - Number(b.id || 0)),
    }))
})
const flatImages = computed<CompanyEnvImage[]>(() => categories.value.flatMap((cat) => cat.images))

const lightboxIndex = ref<number | null>(null)
function openImage(img: CompanyEnvImage): void {
  const index = flatImages.value.findIndex((item) => item.id === img.id && item.imageUrl === img.imageUrl)
  lightboxIndex.value = index >= 0 ? index : 0
}
function closeLightbox(): void {
  lightboxIndex.value = null
}
function prevImage(): void {
  if (lightboxIndex.value === null || !flatImages.value.length) return
  lightboxIndex.value = (lightboxIndex.value - 1 + flatImages.value.length) % flatImages.value.length
}
function nextImage(): void {
  if (lightboxIndex.value === null || !flatImages.value.length) return
  lightboxIndex.value = (lightboxIndex.value + 1) % flatImages.value.length
}
function onKeydown(event: KeyboardEvent): void {
  if (lightboxIndex.value === null) return
  if (event.key === 'Escape') closeLightbox()
  if (event.key === 'ArrowLeft') prevImage()
  if (event.key === 'ArrowRight') nextImage()
}

onMounted(async () => {
  document.addEventListener('keydown', onKeydown)
  try {
    settings.value = await api.settings.publicGet()
  } catch {
    // keep SSR settings
  }
  try {
    pageData.value = await api.companyPage.publicGet()
  } catch {
    // keep SSR data
  }
})
onUnmounted(() => document.removeEventListener('keydown', onKeydown))

useHead({
  title: () => s('seo.factory.title', 'Company Environment | YQ Wire Mesh'),
  meta: () => [{
    name: 'description',
    content: s('seo.factory.description', 'Explore the manufacturing facility and laboratory environment of YQ Wire Mesh.'),
  }],
})
</script>

<style scoped>
.company-env-page { background: #fff; }
.env-layout { width: var(--yq-container); max-width: none; margin: 0 auto; padding: 0; }
.env-hero { width: 100%; background: #e9eef2; }
.env-hero img { display: block; width: 100%; height: clamp(240px, 20.833vw, 400px); object-fit: cover; }
.env-path-bar { background: #efefef; padding: 11px 0; }
.env-path-list { list-style: none; margin: 0 auto; padding: 0; font-size: 0; }
.env-path-list li { display: inline; letter-spacing: 0; }
.env-path-list li, .env-path-list li a { color: #ff9055; font-size: 18px; line-height: 38px; text-decoration: none; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.env-path-list li:first-child, .env-path-list li:first-child a { color: #202020; }
.env-path-list li + li::before { content: '>'; margin: 0 5px; vertical-align: baseline; color: #ff9055; font-size: 18px; line-height: 38px; }
.env-path-list a:hover { color: var(--color-primary); }
.env-main { background: #fff; }
.env-page-title { text-align: center; font-size: 32px; font-weight: 700; line-height: 48px; color: #212121; margin: 30px 0; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.env-entry { padding: 15px 0; color: #666; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.env-category-title { font-size: 20px; font-weight: 700; line-height: 30px; color: #666; margin: 0; text-align: left; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.env-gallery { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 20px; row-gap: 20px; padding: 8px 0; }
.env-category + .env-category { margin-top: 20px; }
.env-img-item { margin: 0; padding: 0; min-width: 0; }
.env-img-btn { display: block; width: 100%; margin: 0; padding: 0; border: 0; background: transparent; cursor: zoom-in; }
.env-img-item img { display: block; width: 100%; height: auto; max-width: 100%; }
.env-empty { padding: 40px 0 60px; text-align: center; font-size: 16px; color: #666; font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif; }
.env-lightbox { position: fixed; inset: 0; z-index: 1200; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, .9); }
.env-lightbox > img { max-width: 90vw; max-height: 85vh; width: auto; height: auto; }
.env-lightbox-close { position: absolute; top: 18px; right: 26px; width: 40px; height: 40px; border: 0; background: transparent; color: #fff; font-size: 36px; line-height: 1; cursor: pointer; }
.env-lightbox-nav { position: absolute; top: 50%; transform: translateY(-50%); width: 44px; height: 56px; border: 0; background: rgba(255, 255, 255, .14); color: #fff; font-size: 34px; line-height: 1; cursor: pointer; }
.env-lightbox-nav:hover { background: rgba(255, 255, 255, .28); }
.env-lightbox-nav.prev { left: 18px; }
.env-lightbox-nav.next { right: 18px; }
.env-lightbox-count { position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); color: #fff; font-size: 14px; letter-spacing: .04em; }
@media (max-width: 1280px) {
  .env-path-list li, .env-path-list li a, .env-path-list li + li::before { font-size: 16px; }
}
@media (max-width: 640px) {
  .env-gallery { grid-template-columns: 1fr; gap: 20px; }
  .env-page-title { font-size: 32px; }
}
</style>
