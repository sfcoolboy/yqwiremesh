<template>
  <div class="yq-main">
    <PublicHeader />

    <!-- Hero -->
    <section class="hero">
      <div class="hero-bg" :style="heroImage ? { backgroundImage: `url(${heroImage})` } : {}"></div>
      <div class="hero-overlay"></div>
      <div class="yq-container hero-inner">
        <span class="hero-kicker">{{ s('home.hero.kicker', 'EST. 2005 · ANPING, CHINA') }}</span>
        <h1>{{ heroTitle }}</h1>
        <p>{{ heroSubtitle }}</p>
        <div class="hero-actions">
          <RouterLink to="/products" class="yq-btn yq-btn-primary">{{ s('home.hero.primaryCta', 'Explore Products') }}</RouterLink>
          <RouterLink to="/about#contact" class="yq-btn hero-ghost">{{ s('home.hero.secondaryCta', 'Request a Quote') }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- Stats band -->
    <section class="stats-band">
      <div class="yq-container stats-grid">
        <div v-for="item in stats" :key="item.label" class="stat-card">
          <strong>{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </div>
      </div>
    </section>

    <!-- Products -->
    <section class="yq-band-lg">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('home.products.title', 'Featured Products') }}</h2>
          <RouterLink to="/products" class="yq-more">{{ s('home.products.cta', 'View All Products') }} ›</RouterLink>
        </div>
        <div v-if="homeProducts.length" class="yq-grid-4">
          <RouterLink
            v-for="p in homeProducts"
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
        <div v-else class="yq-empty">{{ s('home.products.empty', 'Products are being updated. Please check back soon.') }}</div>
      </div>
    </section>

    <!-- Applications -->
    <section class="yq-band-lg yq-band-subtle">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('home.apps.title', 'Industry Applications') }}</h2>
        </div>
        <div class="app-grid">
          <div v-for="(app, i) in applications" :key="i" class="app-card">
            <div class="app-icon" aria-hidden="true">
              <svg v-if="i === 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" /></svg>
              <svg v-else-if="i === 1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 20h20M4 20V9l4-4h8l4 4v11M8 9h8M8 13h8" /></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" /></svg>
            </div>
            <h3>{{ app.title }}</h3>
            <p>{{ app.desc }}</p>
            <RouterLink to="/products" class="yq-more">{{ s('global.readMore', 'Read more') }} ›</RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- About -->
    <section class="yq-band-lg">
      <div class="yq-container about-grid">
        <div class="about-media yq-zoom-media">
          <img v-if="aboutImage" :src="aboutImage" alt="YQ Wire Mesh production facility" loading="lazy" />
          <div v-else class="media-placeholder"></div>
        </div>
        <div class="about-copy">
          <span class="yq-kicker">{{ s('home.about.kicker', 'About YQ Wire Mesh') }}</span>
          <h2>{{ s('home.about.title', 'Manufacturing metal solutions since 2005') }}</h2>
          <p>{{ s('home.about.p1', 'Based in Anping County, Hebei — the hometown of wire mesh in China — we produce steel grating and galvanized steel wire for construction and industrial projects worldwide.') }}</p>
          <p>{{ s('home.about.p2', 'Our 20,000 m² facility combines CNC cutting, automated welding and hot-dip galvanizing with in-house quality control on every batch.') }}</p>
          <RouterLink to="/about" class="yq-btn yq-btn-outline">{{ s('home.about.cta', 'Learn More') }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- Strength / Quality -->
    <section class="quality-band">
      <div class="quality-bg" :style="qualityImage ? { backgroundImage: `url(${qualityImage})` } : {}"></div>
      <div class="quality-overlay"></div>
      <div class="yq-container quality-inner">
        <div>
          <span class="quality-kicker">{{ s('home.quality.kicker', 'Quality Control') }}</span>
          <h2>{{ s('home.quality.title', 'Quality first. Service foremost.') }}</h2>
          <p>{{ s('home.quality.desc', 'Delivering high-quality metal products is the heart of what we do. Every batch passes dimensional, coating and load checks before shipment, backed by full traceability from raw material to delivery.') }}</p>
        </div>
        <RouterLink to="/factory" class="yq-btn quality-btn">{{ s('home.quality.cta', 'View Our Factory') }}</RouterLink>
      </div>
    </section>

    <!-- News -->
    <section class="yq-band-lg">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('home.news.title', 'News & Insights') }}</h2>
          <RouterLink to="/news" class="yq-more">{{ s('home.news.cta', 'View All News') }} ›</RouterLink>
        </div>
        <div v-if="recentNews.length" class="news-grid">
          <RouterLink v-for="n in recentNews" :key="n.id" :to="`/news/${n.slug}`" class="home-news-card">
            <div class="thumb yq-zoom-media">
              <img v-if="n.coverImageUrl" :src="n.coverImageUrl" :alt="n.title" loading="lazy" />
              <div v-else class="media-placeholder"></div>
            </div>
            <div class="body">
              <span class="date">{{ formatDate(n.publishDate) }}</span>
              <h3>{{ n.title }}</h3>
              <span class="yq-more">{{ s('global.readMore', 'Read more') }} ›</span>
            </div>
          </RouterLink>
        </div>
        <div v-else class="yq-empty">{{ s('home.news.empty', 'News is being updated. Please check back soon.') }}</div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="yq-band-lg yq-band-subtle">
      <div class="yq-container faq-grid">
        <div>
          <span class="yq-kicker">{{ s('home.faq.kicker', 'FAQ') }}</span>
          <h2 class="faq-title">{{ s('home.faq.title', 'Frequently Asked Questions') }}</h2>
        </div>
        <div class="faq-list">
          <details v-for="(f, i) in faqs" :key="i" class="faq-item">
            <summary>{{ f.q }}</summary>
            <p>{{ f.a }}</p>
          </details>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="yq-cta-band">
      <div class="yq-container yq-cta-inner">
        <div>
          <h2>{{ s('home.cta.title', 'Ready to work with us?') }}</h2>
          <p>{{ s('home.cta.desc', 'Send your specification and quantity — our team replies within 24 hours.') }}</p>
        </div>
        <RouterLink to="/about#contact" class="yq-btn cta-btn">{{ s('home.cta.button', 'Get a Quote') }}</RouterLink>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { breadcrumb, faqPage, organization } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'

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
const { data: products } = useSsrData<any[]>(
  'home.productsList',
  async () => {
    try {
      return await api.products.list()
    } catch {
      return []
    }
  },
  []
)
const { data: recentNews } = useSsrData<any[]>(
  'home.recentNews',
  async () => {
    try {
      return (await api.news.list()).slice(0, 3)
    } catch {
      return []
    }
  },
  []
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

const s = (key: string, fallback: string) => settings.value[key] || fallback

const heroImage = computed(() => {
  const h = pageHeroes.value.find((p: any) => p.page === 'home')
  return h?.imageUrl || ''
})
const heroTitle = computed(() => settings.value['hero.title'] || 'Professional Metal Grating & Wire Mesh Solutions')
const heroSubtitle = computed(() => settings.value['hero.subtitle'] || 'Trusted by builders and contractors worldwide since 2005.')

const homeProducts = computed(() => products.value.filter((p: any) => p.imageUrl).slice(0, 6))

const applications = computed(() => [
  {
    title: s('home.apps.1.title', 'Construction & Infrastructure'),
    desc: s('home.apps.1.desc', 'Steel grating and galvanized wire for platforms, walkways and structural reinforcement.'),
  },
  {
    title: s('home.apps.2.title', 'Industrial Platforms'),
    desc: s('home.apps.2.desc', 'Durable grating solutions for factories, power plants and processing facilities.'),
  },
  {
    title: s('home.apps.3.title', 'Fencing & Security'),
    desc: s('home.apps.3.desc', 'Welded mesh and wire products for perimeter protection and enclosure systems.'),
  },
])

const aboutImage = computed(() => {
  const h = pageHeroes.value.find((p: any) => p.type === 'home-img' && p.page === 'about')
  return h?.imageUrl || ''
})
const qualityImage = computed(() => {
  const configured = pageHeroes.value.find((p: any) => p.type === 'home-img' && p.page === 'quality')
  return configured?.imageUrl || settings.value['home.quality.image'] || ''
})

const stats = computed(() => [
  { value: s('home.stats.years', '18+'), label: s('home.stats.years_label', 'Years of Experience') },
  { value: s('home.stats.area', '20K m²'), label: s('home.stats.area_label', 'Production Area') },
  { value: s('home.stats.countries', '50+'), label: s('home.stats.countries_label', 'Export Countries') },
  { value: s('home.stats.cert', 'ISO'), label: s('home.stats.cert_label', 'Quality System') },
])

const faqs = computed(() => [
  { q: s('home.faq.1.q', 'Where is your factory located?'), a: s('home.faq.1.a', 'Our factory is in No. 229, Chengnan Industrial Park, Anping County, Hebei, China — the hometown of wire mesh.') },
  { q: s('home.faq.2.q', 'What products do you manufacture?'), a: s('home.faq.2.a', 'We manufacture steel grating and galvanized steel wire, plus custom sizes on request.') },
  { q: s('home.faq.3.q', 'How do you control quality?'), a: s('home.faq.3.a', 'Every batch goes through dimensional, coating and load inspection before packing and shipment.') },
  { q: s('home.faq.4.q', 'Can you support custom specifications?'), a: s('home.faq.4.a', 'Yes. Send drawings or samples and we will confirm material, finish, tolerance and lead time.') },
])

useHead({
  title: () => s('seo.home.title', "Anping Yuanquan Metals Int'l Co., Ltd. | Steel Grating & Galvanized Wire"),
  meta: () => [{ name: 'description', content: s('seo.home.description', 'China-based manufacturer and exporter of steel grating and galvanized steel wire. Serving customers worldwide since 2005. ISO-certified quality, OEM/ODM support.') }],
  script: () => [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify([organization(settings.value), faqPage(faqs.value), breadcrumb(['Home'], '/')]),
    },
  ],
})

const formatDate = (d: string) => new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
</script>

<style scoped>
.media-placeholder { width: 100%; height: 100%; background: var(--color-bg-card); }

/* Hero */
.hero { position: relative; min-height: 480px; display: flex; align-items: center; overflow: hidden; background: var(--color-primary-deep); color: #fff; }
.hero-bg { position: absolute; inset: 0; background-size: cover; background-position: center; }
.hero-overlay { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0, 40, 86, 0.86) 0%, rgba(0, 40, 86, 0.5) 52%, rgba(0, 40, 86, 0.12) 100%); }
.hero-inner { position: relative; z-index: 2; padding: 80px 24px; }
.hero-kicker { display: inline-block; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--color-primary-light); margin-bottom: 14px; }
.hero h1 { font-size: 48px; font-weight: 700; line-height: 1.5; color: #fff; max-width: 720px; margin-bottom: 16px; }
.hero p { font-size: 18px; line-height: 27px; color: rgba(255, 255, 255, 0.8); max-width: 560px; margin-bottom: 28px; }
.hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.hero-ghost { border-color: rgba(255, 255, 255, 0.7); color: #fff; }
.hero-ghost:hover { background: #fff; color: var(--color-primary-deep); }

/* Stats */
.stats-band { background: #fff; border-bottom: 1px solid var(--color-border); padding: 30px 0; }
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); }
.stat-card { text-align: center; padding: 6px 12px; border-left: 1px solid var(--color-border); }
.stat-card:first-child { border-left: 0; }
.stat-card strong { display: block; font-size: 30px; font-weight: 700; color: var(--color-primary-deep); line-height: 1.2; }
.stat-card span { display: block; margin-top: 4px; font-size: 13px; color: var(--color-text-muted); }

/* Applications */
.app-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
.app-card { background: #fff; padding: 26px 24px; border: 1px solid var(--color-border); display: flex; flex-direction: column; align-items: flex-start; }
.app-icon { width: 42px; height: 42px; border: 1px solid var(--color-border); color: var(--color-primary); display: flex; align-items: center; justify-content: center; margin-bottom: 16px; }
.app-icon svg { width: 24px; height: 24px; }
.app-card h3 { font-size: 18px; font-weight: 700; margin-bottom: 8px; color: var(--color-text-heading); }
.app-card p { font-size: 14px; line-height: 1.65; color: var(--color-text-muted); margin-bottom: 14px; flex: 1; }

/* About */
.about-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: center; }
.about-media { aspect-ratio: 4 / 3; overflow: hidden; background: var(--color-bg-card); }
.about-media img { width: 100%; height: 100%; object-fit: cover; }
.about-copy h2 { font-size: 20px; font-weight: 700; margin: 10px 0 14px; }
.about-copy p { font-size: 18px; line-height: 27px; color: var(--color-text-muted); margin-bottom: 14px; }
.about-copy .yq-btn { margin-top: 8px; }

/* Quality */
.quality-band { position: relative; min-height: 320px; display: flex; align-items: center; overflow: hidden; background: var(--color-primary-deep); color: #fff; }
.quality-bg { position: absolute; inset: 0; background-size: cover; background-position: center; }
.quality-overlay { position: absolute; inset: 0; background: rgba(0, 40, 86, 0.82); }
.quality-inner { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 32px; padding: 60px 24px; }
.quality-kicker { font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--color-primary-light); }
.quality-inner h2 { color: #fff; font-size: 20px; font-weight: 700; margin: 10px 0 12px; }
.quality-inner p { color: rgba(255, 255, 255, 0.8); font-size: 18px; line-height: 27px; max-width: 620px; }
.quality-btn { background: #fff; color: var(--color-primary-deep); flex-shrink: 0; }
.quality-btn:hover { background: var(--color-primary); color: #fff; }

/* News */
.news-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
.home-news-card { display: flex; flex-direction: column; background: #fff; }
.home-news-card .thumb { aspect-ratio: 16 / 10; background: var(--color-bg-card); overflow: hidden; }
.home-news-card .thumb img { width: 100%; height: 100%; object-fit: cover; }
.home-news-card .body { padding: 14px 0 0; }
.home-news-card .date { font-size: 12px; color: var(--color-text-muted); }
.home-news-card h3 { font-size: 16px; font-weight: 400; line-height: 1.4; color: var(--color-text-heading); margin: 6px 0 8px; }

/* FAQ */
.faq-grid { display: grid; grid-template-columns: 0.8fr 1.2fr; gap: 48px; align-items: start; }
.faq-title { font-size: 20px; font-weight: 700; margin-top: 10px; }
.faq-list { border-top: 1px solid var(--color-border); }
.faq-item { border-bottom: 1px solid var(--color-border); }
.faq-item summary { cursor: pointer; padding: 16px 28px 16px 0; font-size: 16px; color: var(--color-text-heading); list-style: none; position: relative; }
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary::after { content: '+'; position: absolute; right: 0; top: 14px; color: var(--color-primary); font-size: 18px; }
.faq-item[open] summary::after { content: '\2212'; }
.faq-item p { padding: 0 0 16px; font-size: 14px; line-height: 1.7; color: var(--color-text-muted); }

/* CTA */
.cta-btn { background: #fff; color: var(--color-primary-deep); flex-shrink: 0; }
.cta-btn:hover { background: var(--color-primary); color: #fff; }

@media (max-width: 992px) {
  .app-grid, .news-grid { grid-template-columns: repeat(2, 1fr); }
  .about-grid, .faq-grid { grid-template-columns: 1fr; gap: 32px; }
}
@media (max-width: 768px) {
  .hero { min-height: 0; }
  .hero-inner { padding: 56px 16px; }
  .hero h1 { font-size: 30px; }
  .hero p { font-size: 16px; line-height: 24px; }
  .stats-grid { grid-template-columns: 1fr 1fr; row-gap: 18px; }
  .stat-card:nth-child(3) { border-left: 0; }
  .app-grid, .news-grid { grid-template-columns: 1fr; }
  .quality-inner { flex-direction: column; align-items: flex-start; padding: 40px 16px; }
  .about-copy h2, .faq-title, .quality-inner h2 { font-size: 21px; }
}
</style>
