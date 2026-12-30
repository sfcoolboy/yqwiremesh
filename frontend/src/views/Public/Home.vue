<template>
  <div class="yq-main" :style="homeStyleVars">
    <PublicHeader />
    <h1 v-if="!showBlock('hero')" class="home-sr-only">{{ heroTitle }}</h1>

    <!-- Hero -->
    <section v-if="showBlock('hero')" class="hero" @mouseenter="pauseHero" @mouseleave="resumeHero">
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
    <section v-if="showBlock('stats')" class="stats-band">
      <div class="stats-wrap">
        <ul class="stats-grid">
          <li v-for="item in stats" :key="item.label" class="stat-card">
            <div class="stat-value">
              <strong>{{ item.number }}</strong><span class="stat-unit">{{ item.unit }}</span>
            </div>
            <div class="stat-label">{{ item.label }}</div>
          </li>
        </ul>
      </div>
    </section>

    <!-- Featured -->
    <section v-if="showBlock('featured')" class="yq-band-lg featured-band">
      <div class="featured-inner">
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
              <span>{{ s('home.featured.button', 'Learn More') }}</span>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- Industry Applications -->
    <section v-if="showBlock('applications')" class="applications-band">
      <div class="section-heading">
        <h2>{{ s('home.applications.title', 'Industry Applications') }}</h2>
        <p v-if="s('home.applications.subtitle', '')">{{ s('home.applications.subtitle', '') }}</p>
      </div>
      <div class="applications-wrap">
        <div class="application-grid">
          <RouterLink v-for="(app, index) in applications" :key="index" :to="app.link" class="application-card">
            <img v-if="app.imageUrl" :src="app.imageUrl" :alt="app.title" loading="lazy" />
            <div v-else class="application-empty" />
            <h3>{{ app.title }}</h3>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- About -->
    <section v-if="showBlock('about')" class="about-band">
      <div class="about-wrap">
        <div class="about-inner" :style="aboutImage ? { backgroundImage: `url(${aboutImage})` } : {}">
          <div class="about-copy">
            <h2 class="about-title">{{ s('home.about.kicker', 'About Us') }}<br /><span class="about-sub">{{ s('home.about.title', 'Protecting Every Energy Connection') }}</span></h2>
            <p v-for="(para, index) in aboutParagraphs" :key="index">{{ para }}</p>
            <p v-if="aboutTagsLine" class="about-cats">{{ aboutTagsLine }}</p>
            <RouterLink :to="s('home.about.link', '/about')" class="about-btn">
              {{ s('home.about.cta', 'Explore YQ →') }}
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Exhibitions -->
    <section v-if="showBlock('news')" class="yq-band-lg news-band">
      <div class="news-inner">
        <div class="section-heading">
          <h2>{{ s('home.exhibitions.title', 'Exhibitions') }}</h2>
        </div>
        <HomeNewsTabs v-if="homeNews.length >= 3" :tabs="homeNews" />
        <div v-else class="yq-empty">{{ s('home.exhibitions.empty', 'Exhibition updates are being prepared. Please check back soon.') }}</div>
      </div>
    </section>

    <!-- Factory Display -->
    <section v-if="showBlock('factory')" class="yq-band-lg factory-band">
      <div class="factory-inner">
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

    <!-- News (competitor "Where are we?" grid) -->
    <section v-if="showBlock('news')" class="yq-band-lg home-news-band">
      <div class="home-news-inner">
        <div class="section-heading">
          <h2>{{ s('home.news.title', 'News & Insights') }}</h2>
        </div>
        <HomeNewsGrid v-if="newsCards.length" :items="newsCards" :learn-more="s('home.news.more', 'Learn More')" />
        <div v-else class="yq-empty">{{ s('home.news.empty', 'News is being updated. Please check back soon.') }}</div>
      </div>
    </section>

    <!-- Partners -->
    <section v-if="showBlock('partners') && partners.length" class="yq-band partners-band">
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
import HomeNewsGrid, { type HomeNewsCard } from '../../components/HomeNewsGrid.vue'
import { breadcrumb, organization } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { HOME_VISIBLE_KEYS } from '../../composables/homeContentBlocks'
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
      return await api.factoryImages.forHome()
    } catch {
      return []
    }
  },
  []
)

const { data: newsGrid } = useSsrData<any[]>(
  'home.newsGrid',
  async () => {
    try {
      const list = await api.news.list()
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  },
  []
)

const newsCards = computed<HomeNewsCard[]>(() => {
  const list = [...newsGrid.value]
  list.sort((a: any, b: any) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime())
  return list
    .filter((n: any) => n && n.slug && n.title)
    .slice(0, 6)
    .map((n: any) => ({
      id: Number(n.id) || 0,
      slug: String(n.slug),
      title: String(n.title),
      cover: String(n.coverImageUrl || ''),
      date: formatCardDate(n.publishDate),
    }))
})

function formatCardDate(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const yy = String(date.getFullYear()).slice(2)
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

const s = (key: string, fallback: string) => settings.value[key] || fallback
function showBlock(key: keyof typeof HOME_VISIBLE_KEYS): boolean {
  const value = settings.value[HOME_VISIBLE_KEYS[key]]
  return value === undefined || value === '' || value === 'true'
}

function hexToRgb(hex: string): string {
  const value = (hex || '').trim().replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return '245, 246, 247'
  return `${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)}`
}

function clampNumber(value: string, fallback: number, min: number, max: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

const STYLE_BASES: Array<[string, string]> = [
  ['--hero-kicker', 'home.hero.kicker'],
  ['--hero-title', 'home.hero.title'],
  ['--hero-sub', 'home.hero.subtitle'],
  ['--ft-title', 'home.featured.title'],
  ['--ft-sub', 'home.featured.subtitle'],
  ['--ft-button', 'home.featured.button'],
  ['--app-title', 'home.applications.cardTitle'],
  ['--factory-caption', 'home.factory.caption'],
  ['--about-kicker', 'home.about.kicker'],
  ['--about-title', 'home.about.title'],
  ['--about-body', 'home.about.body'],
  ['--about-tags', 'home.about.tags'],
  ['--about-button', 'home.about.button'],
]

const homeStyleVars = computed(() => {
  const out: Record<string, string> = {}
  for (const [cssVar, prefix] of STYLE_BASES) {
    const size = (settings.value[prefix + 'Size'] || '').trim()
    if (/^\d+$/.test(size)) out[cssVar + '-size'] = size + 'px'
    const color = (settings.value[prefix + 'Color'] || '').trim()
    if (color) out[cssVar + '-color'] = color
    const weight = (settings.value[prefix + 'Weight'] || '').trim()
    if (weight) out[cssVar + '-weight'] = weight
  }
  const legacyEndColor = (settings.value['home.applications.overlayColor'] || '#e8e8e8').trim()
  const legacyEndOpacity = (settings.value['home.applications.overlayOpacity'] || '100').trim()
  const endColor = (settings.value['home.applications.overlayEndColor'] || '').trim() || legacyEndColor
  const endOpacity = (settings.value['home.applications.overlayEndOpacity'] || '').trim() || legacyEndOpacity
  const startColor = (settings.value['home.applications.overlayStartColor'] || '#ffffff').trim()
  const startOpacity = (settings.value['home.applications.overlayStartOpacity'] || '0').trim()
  out['--app-overlay-start-rgb'] = hexToRgb(startColor)
  out['--app-overlay-start-opacity'] = String(clampNumber(startOpacity, 0, 0, 100) / 100)
  out['--app-overlay-end-rgb'] = hexToRgb(endColor)
  out['--app-overlay-end-opacity'] = String(clampNumber(endOpacity, 100, 0, 100) / 100)
  out['--app-overlay-height'] = clampNumber(s('home.applications.overlayHeight', '30'), 30, 20, 70) + '%'
  return out
})

const aboutImage = computed(() => {
  const configured = pageHeroes.value.find((p: any) => p.type === 'home-img' && p.page === 'about')
  return configured?.imageUrl || ''
})

const aboutParagraphs = computed(() =>
  [
    s('home.about.p1', 'Based in Anping County, Hebei — the hometown of wire mesh in China — we produce steel grating and galvanized steel wire for construction and industrial projects worldwide.'),
    s('home.about.p2', ''),
  ].filter((text) => text.trim())
)

const aboutTagsLine = computed(() =>
  s('home.about.tags', '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .join(' · ')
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

onMounted(async () => {
  startHeroTimer()
  // 预渲染页会复用构建期数据；挂载后重新拉取首页全部数据，后台改完刷新即可生效。
  const [freshSettings, assets, heroes, homeImgs, tabs, grid, factoryList] = await Promise.all([
    api.settings.publicGet().catch(() => null),
    Promise.all([
      api.factoryImages.listByType('home-featured'),
      api.factoryImages.listByType('home-application'),
      api.factoryImages.listByType('home-partner'),
      api.factoryImages.listByType('home-slide'),
    ]).catch(() => null),
    api.pageHeroes.getAll().catch(() => null),
    api.factoryImages.listByType('home-img').catch(() => null),
    api.homeNews.publicList().catch(() => null),
    api.news.list().catch(() => null),
    api.factoryImages.forHome().catch(() => null),
  ])
  if (freshSettings && Object.keys(freshSettings).length) {
    settings.value = freshSettings as Record<string, string>
    if (heroTimer) clearInterval(heroTimer)
    startHeroTimer()
  }
  if (Array.isArray(assets)) {
    homeImages.value = {
      featured: Array.isArray(assets[0]) ? assets[0] : [],
      applications: Array.isArray(assets[1]) ? assets[1] : [],
      partners: Array.isArray(assets[2]) ? assets[2] : [],
      slides: Array.isArray(assets[3]) ? assets[3] : [],
    }
  }
  if (Array.isArray(heroes)) {
    pageHeroes.value = heroes.concat(Array.isArray(homeImgs) ? homeImgs : [])
  }
  if (Array.isArray(tabs)) homeNews.value = tabs
  if (Array.isArray(grid)) newsGrid.value = grid
  if (Array.isArray(factoryList)) factoryImages.value = factoryList
})
onUnmounted(() => {
  if (heroTimer) clearInterval(heroTimer)
})

function splitStat(raw: string): { number: string; unit: string } {
  const value = (raw || '').trim()
  const matched = value.match(/^([0-9.,]+)\s*(.*)$/)
  if (!matched) return { number: value, unit: '' }
  return { number: matched[1], unit: matched[2] }
}

const stats = computed(() => {
  const rows = [
    { value: s('home.stats.years', '19+'), label: s('home.stats.years_label', 'Years Of Manufacturing') },
    { value: s('home.stats.area', '12h'), label: s('home.stats.area_label', 'Typical Reply Time') },
    { value: s('home.stats.countries', '150+'), label: s('home.stats.countries_label', 'Countries Project Support') },
    { value: s('home.stats.cert', '50GW'), label: s('home.stats.cert_label', 'Cumulative') },
  ]
  return rows.map((row) => ({ ...splitStat(row.value), label: row.label }))
})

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
    title: images[index]?.title || s(`home.applications.${index + 1}.title`, item.title),
    desc: s(`home.applications.${index + 1}.desc`, item.desc),
    imageUrl: images[index]?.imageUrl || '',
    link: images[index]?.linkUrl || '/products',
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
.home-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.media-placeholder { width: 100%; height: 100%; background: var(--color-bg-card); }

/* Hero */
.hero { position: relative; height: 640px; min-height: 520px; display: flex; align-items: center; overflow: hidden; background: var(--color-primary-deep); color: #fff; }
.hero-bg { position: absolute; inset: 0; background-size: cover; background-position: center; }
.hero-bg-fallback { background: linear-gradient(120deg, #002856, #005b9f 55%, #00a2e9); }
.hero-overlay { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0, 40, 86, .88) 0%, rgba(0, 40, 86, .52) 52%, rgba(0, 40, 86, .12) 100%); }
.hero-inner { position: relative; z-index: 2; padding: 80px 24px; }
.hero-kicker { display: inline-block; font-size: calc(var(--hero-kicker-size, 12px) * var(--hero-kicker-scale, 1)); font-weight: var(--hero-kicker-weight, 400); letter-spacing: .16em; text-transform: uppercase; color: var(--hero-kicker-color, var(--color-primary-light)); margin-bottom: 14px; }
.hero h1 { font-size: calc(var(--hero-title-size, 48px) * var(--hero-title-scale, 1)); font-weight: var(--hero-title-weight, 700); line-height: 1.25; color: var(--hero-title-color, #fff); max-width: 760px; margin-bottom: 16px; }
.hero p { font-size: calc(var(--hero-sub-size, 18px) * var(--hero-sub-scale, 1)); font-weight: var(--hero-sub-weight, 400); line-height: 1.6; color: var(--hero-sub-color, rgba(255, 255, 255, .84)); max-width: 620px; margin: 0; }
.hero-controls { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); display: flex; align-items: center; gap: 18px; z-index: 3; }
.hero-controls > button { width: 38px; height: 38px; border: 1px solid rgba(255, 255, 255, .65); background: rgba(0, 0, 0, .16); color: #fff; font-size: 26px; line-height: 1; cursor: pointer; }
.hero-dots { display: flex; align-items: center; gap: 8px; }
.hero-dots button { width: 9px; height: 9px; border-radius: 50%; border: 1px solid #fff; background: transparent; padding: 0; cursor: pointer; }
.hero-dots button.active { background: #fff; width: 24px; border-radius: 5px; }

/* Section heading */
.section-heading { text-align: center; margin-bottom: 0; }
.section-heading h2 { position: relative; display: block; font-size: 64px; line-height: 1.1; font-weight: 400; color: #29364E; }
.section-heading h2::after { content: ''; display: block; width: 90px; height: 2px; margin: 20px auto 0; background: #00a2e9; }
.section-heading p { margin: 16px auto 0; max-width: 760px; color: #797979; font-size: 15px; line-height: 1.65; }

/* Stats */
.stats-band { background: #fff; padding: 40px 0; }
.stats-wrap { width: var(--yq-container); max-width: 100%; margin: 0 auto; padding: 0; box-sizing: border-box; }
.stats-grid { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: space-between; }
.stat-card { width: 24%; display: flex; align-items: flex-end; gap: 22px; padding: 35px 20px 31px; box-sizing: border-box; }
.stat-card:not(:last-of-type) { border-right: 1px solid rgba(0, 0, 0, .29); }
.stat-card:not(:first-of-type) { justify-content: center; }
.stat-value { display: flex; align-items: center; font-size: 40px; line-height: 1.1; font-weight: 700; color: #36A9E1; }
.stat-unit { font-size: 40px; line-height: 1.1; font-weight: 700; color: #36A9E1; }
.stat-label { font-size: 18px; line-height: 1.25; font-weight: 600; color: rgba(0, 0, 0, .52); text-transform: uppercase; min-width: 0; overflow-wrap: anywhere; }

/* Featured */
.featured-band { padding: 60px 0; }
.featured-inner { width: 100%; max-width: none; margin: 0; padding: 0; }
.featured-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.featured-card { position: relative; display: block; aspect-ratio: 5 / 4; overflow: hidden; background: #f2f4f5; text-decoration: none; text-align: right; }
.featured-card img, .featured-placeholder { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .35s ease; }
.featured-card:hover img { transform: scale(1.1); }
.featured-placeholder { background: #eef1f3; }
.featured-copy { position: absolute; z-index: 2; top: 0; left: 0; width: 100%; padding: 40px 30px 20px; box-sizing: border-box; text-align: right; }
.featured-copy h3 { font-size: calc(var(--ft-title-size, 26px) * var(--ft-title-scale, 1)); line-height: 1.2; font-weight: var(--ft-title-weight, 500); color: var(--ft-title-color, #000); margin-bottom: 5px; }
.featured-copy p { font-size: calc(var(--ft-sub-size, 21px) * var(--ft-sub-scale, 1)); font-weight: var(--ft-sub-weight, 400); line-height: 1.35; color: var(--ft-sub-color, #000); margin: 0 0 10px; }
.featured-copy span { width: 150px; height: 37px; line-height: 35px; font-size: calc(var(--ft-button-size, 21px) * var(--ft-button-scale, 1)); font-weight: var(--ft-button-weight, 400); color: var(--ft-button-color, #fff); background-color: #36A9E1; border: 1px solid #36A9E1; display: inline-block; text-align: center; box-sizing: border-box; transition: background-color .35s ease, color .35s ease; }
.featured-card:hover .featured-copy span { background-color: transparent; color: #36A9E1; }

/* Applications */
.applications-band { margin: 30px 0; background: #fff; }
.applications-wrap { width: 100%; max-width: none; margin: 0; }
.application-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 30px; margin-top: 55px; width: 100%; }
.application-card { position: relative; display: block; overflow: hidden; background: #f5f6f7; text-decoration: none; aspect-ratio: 268 / 381; }
.application-card img, .application-empty { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .35s ease; }
.application-card:hover img { transform: scale(1.1); }
.application-empty { background: #eef1f3; }
.application-card::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: var(--app-overlay-height, 30%); background: linear-gradient(to top, rgba(var(--app-overlay-end-rgb, 232, 232, 232), var(--app-overlay-end-opacity, 1)) 0%, rgba(var(--app-overlay-end-rgb, 232, 232, 232), calc(var(--app-overlay-end-opacity, 1) * .75)) 45%, rgba(var(--app-overlay-start-rgb, 255, 255, 255), var(--app-overlay-start-opacity, 0)) 100%); pointer-events: none; z-index: 1; }
.application-card h3 { position: absolute; left: 0; bottom: 0; width: 100%; padding: 25px 8%; margin: 0; box-sizing: border-box; z-index: 2; font-size: calc(var(--app-title-size, 20px) * var(--app-title-scale, 1)); line-height: 1.3; font-weight: var(--app-title-weight, 400); color: var(--app-title-color, #36A9E1); text-shadow: none; text-transform: capitalize; transition: bottom .35s ease; }
.application-card:hover h3 { bottom: 10px; }

/* About */
.about-band { margin: 130px 0 165px; }
.about-wrap { width: var(--yq-container); max-width: 100%; margin: 0 auto; padding: 0; box-sizing: border-box; }
.about-inner { position: relative; background-color: #eef1f3; background-repeat: no-repeat; background-size: cover; background-position: left top; min-height: 980px; overflow: hidden; }
.about-inner::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(255, 255, 255, .55) 0%, rgba(255, 255, 255, .5) 38%, rgba(255, 255, 255, 0) 62%); pointer-events: none; z-index: 0; }
.about-copy { position: relative; z-index: 1; max-width: 48%; height: 100%; min-height: 980px; padding: 90px 90px 80px 60px; box-sizing: border-box; }
.about-title { font-size: calc(var(--about-kicker-size, 64px) * var(--about-kicker-scale, 1)); line-height: 1.1; font-weight: var(--about-kicker-weight, 400); color: var(--about-kicker-color, #36A9E1); margin: 0; }
.about-sub { display: inline; font-size: calc(var(--about-title-size, 24px) * var(--about-title-scale, 1)); font-weight: var(--about-title-weight, 400); line-height: 26.4px; color: var(--about-title-color, #36A9E1); padding-top: 10px; }
.about-title::after { content: ''; display: block; width: 90px; height: 2px; background: #36A9E1; margin: 5px 0 0; }
.about-copy p { max-width: 426px; font-size: calc(var(--about-body-size, 21px) * var(--about-body-scale, 1)); font-weight: var(--about-body-weight, 400); line-height: 1.5; color: var(--about-body-color, #333); margin: 40px 0 60px; }
.about-copy p.about-cats { font-size: calc(var(--about-tags-size, 21px) * var(--about-tags-scale, 1)); font-weight: var(--about-tags-weight, 700); line-height: 1.5; color: var(--about-tags-color, #00A0E9); margin: 40px 0 60px; }
.about-btn { display: inline-flex; align-items: center; justify-content: center; width: 255px; height: 57px; line-height: 55px; padding: 0; font-size: calc(var(--about-button-size, 21px) * var(--about-button-scale, 1)); font-weight: var(--about-button-weight, 600); color: var(--about-button-color, #fff); background: #00a2e9; border: 1px solid #00a2e9; border-radius: 0; text-align: center; text-decoration: none; white-space: nowrap; }
.about-btn:hover { background: transparent; color: #00a2e9; }

/* News */
.news-band { padding-left: 0; padding-right: 0; background: #fff; }
.news-inner { width: 100%; max-width: none; margin: 0; padding: 0; box-sizing: border-box; }
.home-news-band { padding-left: 0; padding-right: 0; background: #fff; margin-bottom: 60px; }
.home-news-inner { width: var(--yq-container); max-width: 100%; margin: 0 auto; padding: 0; box-sizing: border-box; }
.home-news-inner :deep(.news-grid) { margin-top: 70px; }

@media (max-width: 1200px) { .home-news-inner { padding: 0 24px; } .home-news-inner :deep(.news-grid) { margin-top: 40px; } }

/* Factory */
.factory-band { padding: 30px 0 50px; }
.factory-inner { width: 100%; max-width: none; margin: 0; padding: 0; box-sizing: border-box; }
.factory-band .section-heading { margin-bottom: 100px; }
.factory-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
.factory-card { position: relative; display: block; aspect-ratio: 4 / 3; overflow: hidden; background: #eef1f3; text-decoration: none; }
.factory-card img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .35s ease; }
.factory-card:hover img { transform: scale(1.1); }
.factory-card span { position: absolute; left: 0; bottom: 0; width: 100%; padding: 15px 25px; color: var(--factory-caption-color, #fff); font-size: calc(var(--factory-caption-size, 20px) * var(--factory-caption-scale, 1)); font-weight: var(--factory-caption-weight, 400); line-height: 1.3; text-align: left; background: linear-gradient(0deg, rgba(0, 0, 0, .55), transparent); }
.factory-cta { text-align: center; margin-top: 40px; }
.factory-cta .yq-btn { width: 196px; height: 49px; line-height: 47px; padding: 0; font-size: 18px; text-transform: uppercase; background: #00a2e9; border: 1px solid #00a2e9; color: #fff; }
.factory-cta .yq-btn:hover { background: transparent; color: #00a2e9; }

/* Partners */
.partners-band { background: #fff; padding: 40px 0; }
.partner-grid { display: flex; flex-wrap: wrap; justify-content: center; margin-top: 20px; }
.partner-card { width: 20%; min-height: 110px; border-right: 1px dashed #666; margin: 30px 0; padding: 30px 10px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; text-decoration: none; color: #333; font-size: 14px; text-align: center; }
.partner-card:nth-child(5n) { border-right: 0; }
.partner-card img { max-width: 100%; max-height: 58px; object-fit: contain; }

@media (max-width: 1680px) {
  
}
@media (max-width: 1440px) {
  
}
@media (max-width: 1366px) {
  
}
@media (max-width: 1200px) {
  .section-heading h2 { font-size: 44px; }
  .stat-card { width: 50%; justify-content: flex-start !important; padding: 20px 15px; }
  .stat-card:not(:last-of-type) { border-right: 0; }
  .application-grid { gap: 20px; }
  .partner-card { width: 25%; }
  .partner-card:nth-child(5n) { border-right: 1px dashed #666; }
  .partner-card:nth-child(4n) { border-right: 0; }
  .featured-copy { --ft-title-scale: .846; --ft-sub-scale: .81; }
  .about-wrap { width: 98%; }
  .about-band { --about-kicker-scale: .625; --about-body-scale: .857; }
  .about-copy { max-width: 58%; min-height: 0; height: auto; padding: 60px 40px; }
  .about-inner { min-height: 760px; }
  .factory-band .section-heading { margin-bottom: 60px; }
}
@media (max-width: 992px) {
  .hero { height: 540px; }
  .hero { --hero-title-scale: .792; }
  .featured-grid { grid-template-columns: 1fr; }
  .featured-card { aspect-ratio: 16 / 9; }
  .application-grid { gap: 18px; }
  .factory-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .partner-card { width: 33.333%; }
  .partner-card:nth-child(4n) { border-right: 1px dashed #666; }
  .partner-card:nth-child(3n) { border-right: 0; }
  .about-band { margin: 60px 0; }
  .about-copy { max-width: 100%; min-height: 0; height: auto; padding: 40px 24px; }
  .about-inner { min-height: 0; }
  .about-band { --about-kicker-scale: .5; }
}
@media (max-width: 768px) {
  .hero { height: auto; min-height: 480px; }
  .hero-inner { padding: 72px 16px 110px; }
  .hero { --hero-title-scale: .625; --hero-sub-scale: .889; }
  .section-heading h2 { font-size: 28px; }
  .section-heading h2::after { margin-top: 14px; }
  .stats-band { padding: 20px 0; }
  .stats-wrap, .about-wrap { padding: 0 16px; }
  .stat-card { width: 50%; gap: 10px; padding: 16px 8px; flex-wrap: wrap; }
  .stat-value, .stat-unit { font-size: 30px; }
  .stat-label { font-size: 13px; }
  .featured-inner, .news-inner, .factory-inner { padding: 0 16px; }
  .featured-card { aspect-ratio: 4 / 5; }
  .featured-copy { padding: 20px; }
  .featured-copy { --ft-title-scale: .769; --ft-sub-scale: .714; }
  .factory-grid { grid-template-columns: 1fr; }
  .application-grid { display: flex; gap: 12px; margin-top: 32px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .application-grid::-webkit-scrollbar { display: none; }
  .application-card { flex: 0 0 100%; scroll-snap-align: start; --app-title-scale: .85; }
  .application-card h3 { padding: 15px 6%; }
  .factory-card { --factory-caption-scale: .8; }
  .factory-card span { padding: 10px 15px; }
  .partner-card { width: 50%; min-height: 90px; margin: 10px 0; padding: 15px 8px; }
  .partner-card:nth-child(3n) { border-right: 1px dashed #666; }
  .partner-card:nth-child(2n) { border-right: 0; }
  .about-copy { max-width: 90%; padding: 30px 20px; }
  .about-band { --about-kicker-scale: .3125; --about-title-scale: .583; --about-body-scale: .667; --about-tags-scale: .667; --about-button-scale: .667; }
  .about-copy p, .about-cats { max-width: 100%; margin: 15px 0 20px; }
  .about-btn { width: 130px; height: 40px; line-height: 38px; }
}
</style>






