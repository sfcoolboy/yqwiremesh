<template>
  <div class="yq-main">
    <PublicHeader />

    <!-- Hero -->
    <section class="hero" @mouseenter="pauseHero" @mouseleave="resumeHero">
      <div
        v-for="(slide, index) in slides"
        v-show="index === currentSlide"
        :key="slide.imageUrl + index"
        class="hero-bg"
        :style="{ backgroundImage: `url(${slide.imageUrl})` }"
      />
      <div v-if="!slides.length" class="hero-bg hero-bg-fallback" />
      <div class="hero-overlay" />
      <div class="yq-container hero-inner">
        <span class="hero-kicker">{{ s('home.hero.kicker', 'EST. 2005 · ANPING, CHINA') }}</span>
        <h1>{{ currentSlideData.title || heroTitle }}</h1>
        <p>{{ currentSlideData.subtitle || heroSubtitle }}</p>
      </div>
      <div v-if="slides.length > 1" class="hero-controls">
        <button aria-label="Previous slide" @click="prevSlide">‹</button>
        <div class="hero-dots">
          <button
            v-for="index in slides.length"
            :key="'dot-' + index"
            :class="{ active: index - 1 === currentSlide }"
            :aria-label="`Go to slide ${index}`"
            @click="goSlide(index - 1)"
          />
        </div>
        <button aria-label="Next slide" @click="nextSlide">›</button>
      </div>
    </section>

    <!-- Stats -->
    <section class="stats-band">
      <div class="yq-container stats-grid">
        <div v-for="item in stats" :key="item.label" class="stat-card">
          <strong>{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </div>
      </div>
    </section>

    <!-- Featured -->
    <section class="yq-band-lg featured-band">
      <div class="featured-inner">
        <div class="section-heading">
          <h2>{{ s('home.featured.title', 'Featured Solutions') }}</h2>
        </div>
        <div class="featured-grid">
          <RouterLink
            v-for="item in featuredCards"
            :key="item.key"
            :to="item.link"
            class="featured-card"
          >
            <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.title" loading="lazy" />
            <div v-else class="featured-placeholder" />
            <div class="featured-copy">
              <h3>{{ item.title }}</h3>
              <p>{{ item.subtitle }}</p>
              <span>{{ s('home.featured.button', 'Learn More') }} →</span>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- Industry Applications -->
    <section class="yq-band-lg applications-band">
      <div class="yq-container">
        <div class="section-heading">
          <h2>{{ s('home.applications.title', 'Industry Applications') }}</h2>
          <p v-if="s('home.applications.subtitle', '')">{{ s('home.applications.subtitle', '') }}</p>
        </div>
        <div class="application-grid">
          <div v-for="(app, index) in applications" :key="index" class="application-card">
            <img v-if="app.imageUrl" :src="app.imageUrl" :alt="app.title" loading="lazy" />
            <div v-else class="application-icon">{{ String(index + 1).padStart(2, '0') }}</div>
            <h3>{{ app.title }}</h3>
            <p>{{ app.desc }}</p>
            <RouterLink to="/products">{{ s('global.readMore', 'Read more') }} →</RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- About -->
    <section class="about-band">
      <div
        class="about-bg"
        :style="aboutImage ? { backgroundImage: `url(${aboutImage})` } : {}"
      />
      <div class="about-overlay" />
      <div class="about-inner">
        <div class="about-copy">
          <span class="about-kicker">{{ s('home.about.kicker', 'About YQ Wire Mesh') }}</span>
          <h2>{{ s('home.about.title', 'Manufacturing metal solutions since 2005') }}</h2>
          <p>{{ s('home.about.subtitle', s('home.about.p1', 'Based in Anping County, Hebei — the hometown of wire mesh in China — we produce steel grating and galvanized steel wire for construction and industrial projects worldwide.')) }}</p>
          <div v-if="aboutTags.length" class="about-tags">
            <span v-for="tag in aboutTags" :key="tag">{{ tag }}</span>
          </div>
          <RouterLink :to="s('home.about.link', '/about')" class="yq-btn about-btn">
            {{ s('home.about.cta', 'Learn More') }}
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- News -->
    <section class="yq-band-lg news-band">
      <div class="news-inner">
        <div class="section-heading">
          <h2>{{ s('home.news.title', 'News & Insights') }}</h2>
          <p v-if="s('home.news.subtitle', '')">{{ s('home.news.subtitle', '') }}</p>
        </div>
        <HomeNewsTabs v-if="homeNews.length >= 3" :tabs="homeNews" />
        <div v-else class="yq-empty">{{ s('home.news.empty', 'News is being updated. Please check back soon.') }}</div>
      </div>
    </section>

    <!-- Factory Display -->
    <section class="yq-band-lg factory-band">
      <div class="yq-container">
        <div class="section-heading">
          <h2>{{ s('home.factory.title', 'Factory Display') }}</h2>
        </div>
        <div v-if="factoryImages.length" class="factory-grid">
          <RouterLink v-for="(image, index) in factoryImages.slice(0, 4)" :key="image.id" to="/factory" class="factory-card">
            <img :src="image.imageUrl" :alt="image.caption || `Factory image ${index + 1}`" loading="lazy" />
            <span v-if="image.caption">{{ image.caption }}</span>
          </RouterLink>
        </div>
        <div class="factory-cta">
          <RouterLink to="/factory" class="yq-btn yq-btn-primary">{{ s('home.factory.cta', 'More Display') }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- Partners -->
    <section v-if="partners.length" class="yq-band partners-band">
      <div class="yq-container">
        <div class="section-heading">
          <h2>{{ s('home.partners.title', 'Our Partners') }}</h2>
        </div>
        <div class="partner-grid">
          <component
            :is="partner.linkUrl ? 'a' : 'div'"
            v-for="(partner, index) in partners.slice(0, 15)"
            :key="partner.id || index"
            :href="partner.linkUrl || undefined"
            class="partner-card"
            :target="partner.linkUrl ? '_blank' : undefined"
            :rel="partner.linkUrl ? 'noopener' : undefined"
          >
            <img v-if="partner.imageUrl" :src="partner.imageUrl" :alt="partner.title || `Partner ${index + 1}`" loading="lazy" />
            <span v-else>{{ partner.title || `Partner ${index + 1}` }}</span>
          </component>
        </div>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import HomeNewsTabs from '../../components/HomeNewsTabs.vue'
import { breadcrumb, organization } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

interface HomeNewsTab {
  newsId: number
  title: string
  slug: string
  images: Array<{ url: string; alt?: string }>
}

const { data: settings } = useSsrData<Record<string, string>>(
  'home.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)

const { data: homeImages } = useSsrData<{
  featured: any[]
  applications: any[]
  partners: any[]
  slides: any[]
}>(
  'home.assets',
  async () => {
    try {
      const [featured, applications, partners, slides] = await Promise.all([
        api.factoryImages.listByType('home-featured'),
        api.factoryImages.listByType('home-application'),
        api.factoryImages.listByType('home-partner'),
        api.factoryImages.listByType('home-slide'),
      ])
      return {
        featured: Array.isArray(featured) ? featured : [],
        applications: Array.isArray(applications) ? applications : [],
        partners: Array.isArray(partners) ? partners : [],
        slides: Array.isArray(slides) ? slides : [],
      }
    } catch {
      return { featured: [], applications: [], partners: [], slides: [] }
    }
  },
  { featured: [], applications: [], partners: [], slides: [] }
)

const { data: pageHeroes } = useSsrData<any[]>(
  'home.pageHeroes',
  async () => {
    try {
      const allPageHeroes = await api.pageHeroes.getAll()
      const homeImgs = await api.factoryImages.listByType('home-img')
      return allPageHeroes.concat(homeImgs)
    } catch {
      return []
    }
  },
  []
)

const { data: homeNews } = useSsrData<HomeNewsTab[]>(
  'home.newsTabs',
  async () => {
    try {
      const list = await api.homeNews.publicList()
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  },
  []
)

const { data: factoryImages } = useSsrData<any[]>(
  'home.factoryImages',
  async () => {
    try {
      return await api.factoryImages.forFactory()
    } catch {
      return []
    }
  },
  []
)

const s = (key: string, fallback: string) => settings.value[key] || fallback

const aboutImage = computed(() => {
  const configured = pageHeroes.value.find((p: any) => p.type === 'home-img' && p.page === 'about')
  return configured?.imageUrl || ''
})

const aboutTags = computed(() =>
  s('home.about.tags', '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
)

const slides = computed(() => {
  const configured = (homeImages.value.slides || []).filter((item: any) => item.imageUrl)
  if (configured.length) {
    return configured.map((item: any) => ({
      imageUrl: item.imageUrl,
      title: item.title || '',
      subtitle: item.subtitle || '',
      linkUrl: item.linkUrl || '',
    }))
  }
  const fallback = pageHeroes.value.find((p: any) => p.page === 'home')
  return fallback?.imageUrl
    ? [{ imageUrl: fallback.imageUrl, title: '', subtitle: '', linkUrl: '' }]
    : []
})

const activeSlide = ref(0)
const currentSlide = computed(() => {
  if (!slides.value.length) return 0
  return Math.min(activeSlide.value, slides.value.length - 1)
})
const currentSlideData = computed(() => slides.value[currentSlide.value] || { title: '', subtitle: '' })
const heroTitle = computed(() => settings.value['hero.title'] || 'Professional Metal Grating & Wire Mesh Solutions')
const heroSubtitle = computed(() => settings.value['hero.subtitle'] || 'Trusted by builders and contractors worldwide since 2005.')

let heroTimer: ReturnType<typeof setInterval> | null = null
let heroPaused = false

function goSlide(index: number) {
  if (!slides.value.length) return
  activeSlide.value = (index + slides.value.length) % slides.value.length
}
function prevSlide() {
  goSlide(currentSlide.value - 1)
}
function nextSlide() {
  goSlide(currentSlide.value + 1)
}
function pauseHero() {
  heroPaused = true
}
function resumeHero() {
  heroPaused = false
}
function startHeroTimer() {
  if (heroTimer) clearInterval(heroTimer)
  if (slides.value.length < 2) return
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const seconds = Math.max(3, Number(settings.value['home.hero.autoplaySeconds'] || 5))
  heroTimer = setInterval(() => {
    if (!heroPaused) nextSlide()
  }, seconds * 1000)
}

onMounted(startHeroTimer)
onUnmounted(() => {
  if (heroTimer) clearInterval(heroTimer)
})

const stats = computed(() => [
  { value: s('home.stats.years', '19+'), label: s('home.stats.years_label', 'Years of Experience') },
  { value: s('home.stats.area', '12h'), label: s('home.stats.area_label', 'Response Time') },
  { value: s('home.stats.countries', '150+'), label: s('home.stats.countries_label', 'Export Countries') },
  { value: s('home.stats.cert', '50GW'), label: s('home.stats.cert_label', 'Annual Capacity') },
])

const featuredCards = computed(() => {
  const images = homeImages.value.featured || []
  const fallback = [
    { title: 'Steel Grating', subtitle: 'Platforms, walkways and industrial flooring.', link: '/products/steel-grating' },
    { title: 'Galvanized Steel Wire', subtitle: 'Reliable wire for construction and energy projects.', link: '/products/galvanized-steel-wire' },
    { title: 'Accessories', subtitle: 'Supporting components for complete installations.', link: '/accessories' },
  ]
  return fallback.map((item, index) => {
    const image = images[index]
    return {
      key: image?.id || item.title,
      title: image?.title || item.title,
      subtitle: image?.subtitle || item.subtitle,
      imageUrl: image?.imageUrl || '',
      link: image?.linkUrl || item.link,
    }
  })
})

const applications = computed(() => {
  const images = homeImages.value.applications || []
  const fallback = [
    { title: 'Construction & Infrastructure', desc: 'Steel grating and galvanized wire for platforms, walkways and structural reinforcement.' },
    { title: 'Industrial Platforms', desc: 'Durable grating solutions for factories, power plants and processing facilities.' },
    { title: 'Fencing & Security', desc: 'Welded mesh and wire products for perimeter protection and enclosure systems.' },
    { title: 'Energy & Utility', desc: 'Corrosion-resistant metal products for demanding outdoor environments.' },
    { title: 'Transport & Municipal', desc: 'Custom fabricated solutions for public infrastructure and transport projects.' },
  ]
  return fallback.map((item, index) => ({
    title: s(`home.applications.${index + 1}.title`, item.title),
    desc: s(`home.applications.${index + 1}.desc`, item.desc),
    imageUrl: images[index]?.imageUrl || '',
  }))
})

const partners = computed(() => homeImages.value.partners || [])

useHead({
  title: () => s('seo.home.title', "Anping Yuanquan Metals Int'l Co., Ltd. | Steel Grating & Galvanized Wire"),
  meta: () => [{ name: 'description', content: s('seo.home.description', 'China-based manufacturer and exporter of steel grating and galvanized steel wire. Serving customers worldwide since 2005. ISO-certified quality, OEM/ODM support.') }],
  script: () => [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify([organization(settings.value), breadcrumb(['Home'], '/')]),
    },
  ],
})
</script>

<style scoped>
.media-placeholder { width: 100%; height: 100%; background: var(--color-bg-card); }

/* Hero */
.hero { position: relative; height: 640px; min-height: 520px; display: flex; align-items: center; overflow: hidden; background: var(--color-primary-deep); color: #fff; }
.hero-bg { position: absolute; inset: 0; background-size: cover; background-position: center; }
.hero-bg-fallback { background: linear-gradient(120deg, #002856, #005b9f 55%, #00a2e9); }
.hero-overlay { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0, 40, 86, .88) 0%, rgba(0, 40, 86, .52) 52%, rgba(0, 40, 86, .12) 100%); }
.hero-inner { position: relative; z-index: 2; padding: 80px 24px; }
.hero-kicker { display: inline-block; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: var(--color-primary-light); margin-bottom: 14px; }
.hero h1 { font-size: 48px; font-weight: 700; line-height: 1.25; color: #fff; max-width: 760px; margin-bottom: 16px; }
.hero p { font-size: 18px; line-height: 1.6; color: rgba(255, 255, 255, .84); max-width: 620px; margin: 0; }
.hero-controls { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); display: flex; align-items: center; gap: 18px; z-index: 3; }
.hero-controls > button { width: 38px; height: 38px; border: 1px solid rgba(255, 255, 255, .65); background: rgba(0, 0, 0, .16); color: #fff; font-size: 26px; line-height: 1; cursor: pointer; }
.hero-dots { display: flex; align-items: center; gap: 8px; }
.hero-dots button { width: 9px; height: 9px; border-radius: 50%; border: 1px solid #fff; background: transparent; padding: 0; cursor: pointer; }
.hero-dots button.active { background: #fff; width: 24px; border-radius: 5px; }

/* Section heading */
.section-heading { text-align: center; margin-bottom: 34px; }
.section-heading h2 { position: relative; display: inline-block; padding-bottom: 14px; font-size: 32px; line-height: 1.25; font-weight: 700; color: #002856; }
.section-heading h2::after { content: ''; position: absolute; left: 50%; bottom: 0; width: 58px; height: 3px; background: var(--color-primary); transform: translateX(-50%); }
.section-heading p { margin: 12px auto 0; max-width: 760px; color: var(--color-text-muted); font-size: 15px; line-height: 1.65; }

/* Stats */
.stats-band { background: #fff; border-bottom: 1px solid var(--color-border); padding: 30px 0; }
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); }
.stat-card { text-align: center; padding: 6px 12px; }
.stat-card strong { display: block; font-size: 34px; font-weight: 700; color: var(--color-primary-deep); line-height: 1.2; }
.stat-card span { display: block; margin-top: 4px; font-size: 13px; color: var(--color-text-muted); }

/* Featured */
.featured-band { padding-left: 0; padding-right: 0; }
.featured-inner { max-width: 1920px; margin: 0 auto; padding: 0 24px; }
.featured-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; }
.featured-card { position: relative; display: block; aspect-ratio: 4 / 3; overflow: hidden; background: #e9eef2; text-decoration: none; }
.featured-card img, .featured-placeholder { width: 100%; height: 100%; object-fit: cover; display: block; }
.featured-placeholder { background: linear-gradient(135deg, #1d4b70, #002856); }
.featured-card::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0, 40, 86, .06) 30%, rgba(0, 40, 86, .82) 100%); }
.featured-copy { position: absolute; z-index: 2; left: 24px; right: 24px; bottom: 22px; text-align: left; color: #fff; }
.featured-copy h3 { font-size: 24px; line-height: 1.25; color: #fff; margin-bottom: 8px; }
.featured-copy p { font-size: 14px; line-height: 1.55; color: rgba(255, 255, 255, .86); margin-bottom: 12px; }
.featured-copy span { font-size: 13px; color: #fff; border-bottom: 1px solid rgba(255, 255, 255, .7); padding-bottom: 2px; }

/* Applications */
.applications-band { background: linear-gradient(180deg, #f7f9fa 0%, #eef2f4 100%); }
.application-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 18px; }
.application-card { background: #fff; padding: 20px 18px 24px; min-height: 250px; display: flex; flex-direction: column; }
.application-card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; margin-bottom: 14px; }
.application-icon { width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; border: 1px solid #cfe5ef; color: var(--color-primary); font-weight: 700; margin-bottom: 16px; }
.application-card h3 { font-size: 18px; color: #002856; margin-bottom: 8px; }
.application-card p { font-size: 13px; line-height: 1.6; color: #6d7780; flex: 1; margin-bottom: 14px; }
.application-card a { font-size: 13px; color: var(--color-primary); text-decoration: none; }

/* About */
.about-band { position: relative; min-height: 480px; display: flex; align-items: center; overflow: hidden; background: #002856; color: #fff; }
.about-bg { position: absolute; inset: 0; background-size: cover; background-position: center; }
.about-overlay { position: absolute; inset: 0; background: rgba(0, 40, 86, .78); }
.about-inner { position: relative; z-index: 2; width: 100%; max-width: 1440px; margin: 0 auto; padding: 64px 24px; }
.about-copy { max-width: 660px; }
.about-kicker { font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: #8ed8ff; }
.about-copy h2 { font-size: 34px; line-height: 1.3; color: #fff; margin: 12px 0 18px; }
.about-copy p { font-size: 17px; line-height: 1.7; color: rgba(255, 255, 255, .84); margin-bottom: 18px; }
.about-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 22px; }
.about-tags span { border: 1px solid rgba(255, 255, 255, .4); padding: 6px 10px; font-size: 12px; color: #fff; }
.about-btn { background: #fff; color: #002856; }
.about-btn:hover { background: var(--color-primary); color: #fff; }

/* News */
.news-band { padding-left: 0; padding-right: 0; background: #fff; }
.news-inner { max-width: 1800px; margin: 0 auto; padding: 0 24px; }

/* Factory */
.factory-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
.factory-card { position: relative; display: block; aspect-ratio: 4 / 3; overflow: hidden; background: #eef2f4; text-decoration: none; }
.factory-card img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .45s ease; }
.factory-card:hover img { transform: scale(1.04); }
.factory-card span { position: absolute; left: 0; right: 0; bottom: 0; padding: 12px 14px; color: #fff; font-size: 13px; background: linear-gradient(0deg, rgba(0, 40, 86, .78), transparent); }
.factory-cta { text-align: center; margin-top: 28px; }

/* Partners */
.partners-band { background: #f7f9fa; }
.partner-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; }
.partner-card { min-height: 100px; border: 1px solid #e2e7ea; background: #fff; display: flex; align-items: center; justify-content: center; padding: 18px; text-decoration: none; color: #002856; font-size: 14px; text-align: center; }
.partner-card img { max-width: 100%; max-height: 58px; object-fit: contain; }

@media (max-width: 1200px) {
  .application-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .partner-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .featured-copy h3 { font-size: 20px; }
}
@media (max-width: 992px) {
  .hero { height: 540px; }
  .hero h1 { font-size: 38px; }
  .featured-grid { grid-template-columns: 1fr; }
  .featured-card { aspect-ratio: 16 / 9; }
  .application-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .factory-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .partner-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 768px) {
  .hero { height: auto; min-height: 480px; }
  .hero-inner { padding: 72px 16px 110px; }
  .hero h1 { font-size: 30px; }
  .hero p { font-size: 16px; }
  .stats-grid { grid-template-columns: 1fr 1fr; row-gap: 18px; }
  .section-heading h2 { font-size: 24px; }
  .featured-inner, .news-inner { padding: 0 16px; }
  .featured-card { aspect-ratio: 4 / 5; }
  .featured-copy { left: 20px; top: auto; bottom: 20px; text-align: left; }
  .application-grid, .factory-grid { grid-template-columns: 1fr; }
  .partner-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .about-copy h2 { font-size: 26px; }
  .about-copy p { font-size: 15px; }
  .about-inner { padding: 48px 16px; }
}
</style>
