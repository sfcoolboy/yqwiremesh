<template>
  <div class="yq-main about-page">
    <PublicHeader />

    <h1 class="about-sr-only">{{ heroTitle }}</h1>

    <section class="about-banner" aria-label="About YQ Wire Mesh banner">
      <img class="about-banner-img" :src="heroImage" alt="YQ Wire Mesh factory in Anping, Hebei" />
    </section>

    <nav class="about-crumb" aria-label="Breadcrumb">
      <ol class="about-container">
        <li><RouterLink to="/">{{ homeLabel }}</RouterLink></li>
        <li class="sep" aria-hidden="true">&gt;</li>
        <li class="current" aria-current="page">{{ crumbLabel }}</li>
      </ol>
    </nav>

    <section id="about-counter" class="about-counter" :style="bgStyle(counterImage)">
      <div class="about-container">
        <div class="about-counter-content">
          <h2 class="about-title">{{ counterTitle }}</h2>
          <p class="about-counter-sub">{{ counterSub }}</p>
          <ul class="about-counter-list">
            <li v-for="(item, index) in counterItems" :key="index">
              <span class="about-counter-num">{{ item.value }}<em v-if="item.suffix">{{ item.suffix }}</em></span>
              <span class="about-counter-label">{{ item.label }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section id="about-vision" class="about-vision" :style="bgStyle(visionImage)">
      <div class="about-container">
        <h2 class="about-title">{{ visionTitle }}</h2>
        <ul class="about-vision-list">
          <li v-for="(item, index) in visionItems" :key="index">
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
          </li>
        </ul>
      </div>
    </section>

    <section id="about-brand" class="about-brand" :style="bgStyle(brandImage)">
      <div class="about-container">
        <div class="about-brand-content">
          <h2 class="about-title">{{ brandTitle }}</h2>
          <p>{{ brandDesc }}</p>
        </div>
      </div>
    </section>

    <section id="about-strength" class="about-strength" :style="bgStyle(strengthImage)">
      <div class="about-container">
        <h2 class="about-title is-center">{{ strengthTitle }}</h2>
        <p class="about-strength-desc">{{ strengthDesc }}</p>
        <ul class="about-strength-list">
          <li v-for="(item, index) in strengthItems" :key="index">
            <div class="about-strength-img">
              <img :src="item.image || fallbackStrengthImage(index)" :alt="item.title" loading="lazy" />
            </div>
            <h3>{{ item.title }}</h3>
          </li>
        </ul>
      </div>
    </section>

    <section id="about-capabilities" class="about-capabilities" :style="bgStyle(capabilitiesImage)">
      <div class="about-container">
        <div class="about-cap-content">
          <h2 class="about-title">{{ capabilitiesTitle }}</h2>
          <ul class="about-cap-list">
            <li v-for="(item, index) in capabilityItems" :key="index">
              <span class="about-cap-gt" aria-hidden="true">&gt;</span> {{ item }}
            </li>
          </ul>
          <p class="about-cap-desc">{{ capabilitiesDesc }}</p>
        </div>
      </div>
    </section>

    <section id="about-certifications" class="about-cert">
      <div class="about-container about-cert-inner">
        <div class="about-cert-left">
          <img :src="certImage" alt="YQ Wire Mesh certifications and quality inspection" loading="lazy" />
        </div>
        <div class="about-cert-right">
          <h2 class="about-title">{{ certTitle }}</h2>
          <ul class="about-cert-list">
            <li v-for="(item, index) in certItems" :key="index">&gt; {{ item }}</li>
          </ul>
          <ul v-if="logoItems.length" class="about-cert-logos">
            <li v-for="(item, index) in logoItems" :key="index">
              <img :src="item.image" :alt="certTitle + ' logo ' + (index + 1)" loading="lazy" />
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section id="about-cta" class="about-cta" :style="bgStyle(ctaImage)">
      <div class="about-container about-cta-inner">
        <ul v-if="socials.length" class="about-cta-social" aria-label="Social media">
          <li v-for="social in socials" :key="social.key">
            <a :href="social.href" target="_blank" rel="noopener" :aria-label="social.key">
              <svg v-if="social.key === 'facebook'" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.7V4.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.4V14h2.7v8h3.4Z"/></svg>
              <svg v-else-if="social.key === 'youtube'" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8ZM10 15.2V8.8L15.5 12 10 15.2Z"/></svg>
              <svg v-else-if="social.key === 'linkedin'" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6.5 8.8H3.2V21h3.3V8.8ZM4.9 3.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8ZM21 14.1c0-3.4-1.8-5.5-4.5-5.5-1.5 0-2.5.8-3 1.7V8.8H10V21h3.3v-6.2c0-1.4.5-2.5 2-2.5s1.9 1.1 1.9 2.5V21H21v-6.9Z"/></svg>
              <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="12" r="8.7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7.2v5.1l3.4 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            </a>
          </li>
        </ul>
        <div class="about-cta-content">
          <h2 class="about-cta-title">{{ ctaTitle }}</h2>
          <p class="about-cta-desc">{{ ctaDesc }}</p>
          <RouterLink v-if="ctaIsInternal" class="about-cta-btn" :to="ctaHref">{{ ctaBtnLabel }}</RouterLink>
          <a v-else class="about-cta-btn" :href="ctaHref" target="_blank" rel="noopener">{{ ctaBtnLabel }}</a>
        </div>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useHead } from '@unhead/vue'
import { RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { breadcrumb, localBusiness } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'
import {
  ABOUT_CAPABILITIES_KEY,
  ABOUT_CERT_ITEMS_KEY,
  ABOUT_COUNTER_KEY,
  ABOUT_DEFAULTS,
  ABOUT_LOGOS_KEY,
  ABOUT_STRENGTH_KEY,
  ABOUT_VISION_KEY,
  aboutFallbackStrengthImage,
  parseCapabilitiesItems,
  parseCertItems,
  parseCounterItems,
  parseLogos,
  parseStrengthItems,
  parseVisionItems,
} from '../../composables/aboutPageConfig'

const { data: settings } = useSsrData<Record<string, string>>(
  'about.page.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {},
)

onMounted(async () => {
  try {
    settings.value = await api.settings.publicGet()
  } catch {
    return
  }
})

const a = (key: string, fallback?: string): string => {
  const value = settings.value[key]
  if (typeof value === 'string' && value.trim()) return value
  return ABOUT_DEFAULTS[key] || fallback || ''
}

const bgStyle = (url: string): Record<string, string> => ({
  backgroundImage: `url("${url}")`,
})

const homeLabel = computed(() => a('global.breadcrumb.home', 'Home'))
const heroTitle = computed(() => a('about.page.hero.title'))
const heroImage = computed(() => a('about.page.hero.image'))
const crumbLabel = computed(() => a('about.page.breadcrumb.label'))

const counterImage = computed(() => a('about.page.counter.image'))
const counterTitle = computed(() => a('about.page.counter.title'))
const counterSub = computed(() => a('about.page.counter.subtitle'))
const counterItems = computed(() => parseCounterItems(settings.value[ABOUT_COUNTER_KEY]))

const visionImage = computed(() => a('about.page.vision.image'))
const visionTitle = computed(() => a('about.page.vision.title'))
const visionItems = computed(() => parseVisionItems(settings.value[ABOUT_VISION_KEY]))

const brandImage = computed(() => a('about.page.brand.image'))
const brandTitle = computed(() => a('about.page.brand.title'))
const brandDesc = computed(() => a('about.page.brand.desc'))

const strengthImage = computed(() => a('about.page.strength.image'))
const strengthTitle = computed(() => a('about.page.strength.title'))
const strengthDesc = computed(() => a('about.page.strength.desc'))
const strengthItems = computed(() => parseStrengthItems(settings.value[ABOUT_STRENGTH_KEY]))

const capabilitiesImage = computed(() => a('about.page.capabilities.image'))
const capabilitiesTitle = computed(() => a('about.page.capabilities.title'))
const capabilitiesDesc = computed(() => a('about.page.capabilities.desc'))
const capabilityItems = computed(() => parseCapabilitiesItems(settings.value[ABOUT_CAPABILITIES_KEY]))

const certImage = computed(() => a('about.page.certifications.image'))
const certTitle = computed(() => a('about.page.certifications.title'))
const certItems = computed(() => parseCertItems(settings.value[ABOUT_CERT_ITEMS_KEY]))
const logoItems = computed(() => parseLogos(settings.value[ABOUT_LOGOS_KEY]))

const ctaImage = computed(() => a('about.page.cta.image'))
const ctaTitle = computed(() => a('about.page.cta.title'))
const ctaDesc = computed(() => a('about.page.cta.desc'))
const ctaBtnLabel = computed(() => a('about.page.cta.btnLabel'))
const ctaHref = computed(() => a('about.page.cta.btnHref', '/contact'))
const ctaIsInternal = computed(() => ctaHref.value.startsWith('/'))

function fallbackStrengthImage(index: number): string {
  return aboutFallbackStrengthImage(index)
}

interface AboutSocialLink {
  key: string
  href: string
}

function isSocialEnabled(key: string): boolean {
  const value = settings.value[key]
  return value === 'true' || value === '1'
}

const socials = computed<AboutSocialLink[]>(() => {
  const result: AboutSocialLink[] = []
  for (const key of ['facebook', 'youtube', 'linkedin']) {
    if (isSocialEnabled(`home.social.${key}.enabled`)) {
      const href = a(`home.social.${key}.url`, '')
      if (href) result.push({ key, href })
    }
  }
  return result
})

useHead({
  title: () => a('seo.about.title'),
  meta: () => [{ name: 'description', content: a('seo.about.description') }],
  link: () => [{ rel: 'canonical', href: 'https://www.yqwiremesh.com/about' }],
  script: () => [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify([
        localBusiness(settings.value),
        breadcrumb([homeLabel.value, crumbLabel.value], '/about'),
      ]),
    },
  ],
})
</script>

<style scoped>
.about-page {
  --about-font: 'MontserratDetail', 'Montserrat', Arial, sans-serif;
  overflow-x: clip;
  background: #fff;
  color: #fff;
  font-family: var(--about-font);
}

.about-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.about-container {
  width: 100%;
  max-width: 1464px;
  margin: 0 auto;
  padding: 0;
  box-sizing: border-box;
}
@media (max-width: 1680px) { .about-container { max-width: 1300px; } }
@media (max-width: 1440px) { .about-container { max-width: 1200px; } }
@media (max-width: 1280px) { .about-container { max-width: 98%; } }

.about-title {
  margin: 0;
  padding: 0;
  font-family: var(--about-font);
  font-size: 42px;
  line-height: 1.2;
  font-weight: 600;
  color: #ff9055;
  text-align: left;
  letter-spacing: 0;
  text-transform: none;
}
.about-title.is-center { text-align: center; }

.about-banner {
  width: 100%;
  height: 300px;
  overflow: hidden;
  background: #0b4d85;
}
.about-banner-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.about-crumb { background: #fff; }
.about-crumb ol {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 auto;
  padding: 11px 0;
  list-style: none;
  font-family: var(--about-font);
  font-size: 18px;
  line-height: 38px;
  font-weight: 400;
  color: #202020;
}
.about-crumb a { color: #202020; text-decoration: none; }
.about-crumb a:hover { color: #00a2e9; }
.about-crumb .sep { color: #a9b0b6; }
.about-crumb .current { color: #ff9055; }

.about-counter {
  position: relative;
  padding: 80px 0 100px;
  background-color: #073863;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.about-counter::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(4, 28, 54, .42) 0%, rgba(4, 28, 54, .72) 55%, rgba(4, 28, 54, .86) 100%);
  pointer-events: none;
}
.about-counter .about-container { position: relative; z-index: 1; }
.about-counter-content {
  width: 60%;
  max-width: 750px;
  margin-left: auto;
}
.about-counter-sub {
  margin: 10px 0 0;
  font-family: var(--about-font);
  font-size: 24px;
  line-height: 36px;
  font-weight: 500;
  color: #fff;
  text-align: left;
}
.about-counter-list {
  margin: 25px 0 11px;
  padding: 0;
  list-style: none;
}
.about-counter-list li {
  display: flex;
  align-items: center;
  height: 44px;
  margin: 0 0 11px;
}
.about-counter-list li:last-child { margin-bottom: 0; }
.about-counter-num {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 12px;
  margin-right: 12px;
  background: #ff9055;
  border-radius: 0 10px;
  color: #fff;
  font-family: var(--about-font);
  font-size: 32px;
  line-height: 44px;
  font-weight: 600;
  white-space: nowrap;
}
.about-counter-num em {
  margin-left: 4px;
  font-style: normal;
  font-weight: 600;
}
.about-counter-label {
  font-family: var(--about-font);
  font-size: 24px;
  line-height: 1.2;
  font-weight: 500;
  color: #fff;
}

.about-vision {
  padding: 200px 0;
  background-color: #8ecdec;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.about-vision-list {
  display: flex;
  align-items: flex-start;
  margin: 50px 0 0;
  padding: 0;
  list-style: none;
}
.about-vision-list li {
  width: 300px;
  max-width: 25%;
  padding: 10px;
  box-sizing: border-box;
}
.about-vision-list h3 {
  margin: 0;
  font-family: var(--about-font);
  font-size: 26px;
  line-height: 39px;
  font-weight: 600;
  color: #fff;
  text-align: left;
}
.about-vision-list p {
  margin: 24px 0 0;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 500;
  color: #fff;
  text-align: left;
}

.about-brand {
  padding: 220px 0;
  background-color: #0a3f75;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.about-brand-content {
  width: 580px;
  max-width: 100%;
  margin-left: auto;
}
.about-brand-content p {
  margin: 40px 0 0;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 500;
  color: #fff;
  text-align: left;
}

.about-strength {
  position: relative;
  padding: 80px 0;
  background-color: #073863;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.about-strength::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(4, 28, 54, .58) 0%, rgba(4, 28, 54, .72) 100%);
  pointer-events: none;
}
.about-strength .about-container { position: relative; z-index: 1; }
.about-strength-desc {
  margin: 10px 0 0;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 500;
  color: #fff;
  text-align: center;
}
.about-strength-list {
  display: flex;
  align-items: flex-start;
  margin: 50px 0 0;
  padding: 0;
  list-style: none;
}
.about-strength-list li {
  width: calc((100% - 90px) / 4);
  margin-right: 30px;
  overflow: hidden;
  background: rgba(4, 28, 54, .35);
  box-sizing: border-box;
}
.about-strength-list li:last-child { margin-right: 0; }
.about-strength-img {
  width: 100%;
  aspect-ratio: 1.08 / 1;
  overflow: hidden;
  background: #0a4f8f;
}
.about-strength-img img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.about-strength-list h3 {
  margin: 0;
  padding: 15px 0;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 600;
  color: #fff;
  text-align: center;
}

.about-capabilities {
  position: relative;
  padding: 100px 0;
  background-color: #052c52;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.about-capabilities::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(3, 22, 43, .82) 0%, rgba(3, 22, 43, .58) 55%, rgba(3, 22, 43, .36) 100%);
  pointer-events: none;
}
.about-capabilities .about-container { position: relative; z-index: 1; }
.about-cap-content { max-width: 760px; }
.about-cap-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  margin: 50px 0 0;
  padding: 0;
  list-style: none;
}
.about-cap-list li {
  width: 48%;
  padding: 7px 0;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 600;
  color: #fff;
  text-align: left;
}
.about-cap-gt { margin-right: 4px; }
.about-cap-desc {
  margin: 50px 0 0;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 500;
  color: #fff;
  text-align: left;
}

.about-cert {
  padding: 100px 0;
  background: #f4f5f6;
}
.about-cert-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 48px;
}
.about-cert-left, .about-cert-right {
  width: 48%;
  min-width: 0;
}
.about-cert-left img {
  display: block;
  width: 100%;
  aspect-ratio: 576 / 553;
  height: auto;
  object-fit: cover;
  background: #e7eef4;
}
.about-cert-list {
  margin: 15px 0 0;
  padding: 0;
  list-style: none;
}
.about-cert-list li {
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 31.5px;
  font-weight: 500;
  color: #000;
  opacity: .8;
  text-align: left;
}
.about-cert-logos {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}
.about-cert-logos li {
  width: 95px;
  height: 95px;
  flex: 0 0 95px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border: 1px solid #e3e9ee;
  box-sizing: border-box;
}
.about-cert-logos img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.about-cta {
  padding: 50px 0;
  background-color: #0580ef;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.about-cta-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.about-cta-social {
  display: flex;
  align-items: center;
  gap: 30px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.about-cta-social li { width: 50px; height: 51px; }
.about-cta-social a {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 51px;
  border: 1px solid rgba(255, 255, 255, .55);
  border-radius: 50%;
  color: #fff;
  box-sizing: border-box;
  transition: background .25s ease, color .25s ease;
}
.about-cta-social a:hover { background: #fff; color: #0580ef; }
.about-cta-content {
  width: 600px;
  max-width: 50%;
  margin-left: auto;
  flex: 0 0 auto;
}
.about-cta-title {
  margin: 0;
  font-family: var(--about-font);
  font-size: 37px;
  line-height: 55.5px;
  font-weight: 500;
  color: #fff;
  text-align: left;
}
.about-cta-desc {
  margin: 5px 0 40px;
  font-family: var(--about-font);
  font-size: 18px;
  line-height: 27px;
  font-weight: 500;
  color: #fff;
  text-align: left;
}
.about-cta-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 196px;
  height: 50px;
  padding: 0;
  border: 1px solid #00a2e9;
  border-radius: 0;
  background: #00a2e9;
  color: #fff;
  font-family: var(--about-font);
  font-size: 21px;
  line-height: 50px;
  font-weight: 600;
  text-decoration: none;
  text-align: center;
  box-sizing: border-box;
  transition: background .25s ease, border-color .25s ease;
}
.about-cta-btn:hover { background: #0580ef; border-color: #0580ef; }

@media (max-width: 1000px) {
  .about-brand { padding: 160px 0; }
  .about-vision { padding: 160px 0; }
  .about-counter-content { width: 72%; }
}

@media (max-width: 650px) {
  .about-banner { height: 240px; }
  .about-crumb ol {
    padding: 8px 0;
    gap: 6px;
    font-size: 15px;
    line-height: 32px;
  }

  .about-title { font-size: 20px; line-height: 24px; }

  .about-counter { padding: 60px 0; }
  .about-counter::before { background: linear-gradient(180deg, rgba(4, 28, 54, .52) 0%, rgba(4, 28, 54, .78) 100%); }
  .about-counter-content { width: 100%; max-width: none; }
  .about-counter-sub { margin-top: 8px; font-size: 16px; line-height: 24px; }
  .about-counter-list { margin: 20px 0 0; }
  .about-counter-list li { height: auto; min-height: 30px; margin-bottom: 10px; }
  .about-counter-num { height: 30px; line-height: 30px; padding: 0 8px; margin-right: 10px; font-size: 16px; border-radius: 0 6px; }
  .about-counter-label { font-size: 15px; line-height: 22px; }

  .about-vision { padding: 100px 0; }
  .about-vision-list { margin-top: 30px; }
  .about-vision-list li { width: 50%; max-width: 50%; padding: 10px; }
  .about-vision-list h3 { font-size: 18px; line-height: 27px; }
  .about-vision-list p { margin-top: 14px; font-size: 16px; line-height: 24px; }

  .about-brand { padding: 100px 0; }
  .about-brand-content { width: 100%; padding: 40px 10px; background: rgba(18, 19, 19, .57); box-sizing: border-box; }
  .about-brand-content p { margin-top: 40px; font-size: 16px; line-height: 24px; }

  .about-strength { padding: 80px 0; }
  .about-strength-desc { font-size: 16px; line-height: 24px; }
  .about-strength-list {
    margin-top: 50px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }
  .about-strength-list::-webkit-scrollbar { display: none; }
  .about-strength-list li {
    flex: 0 0 100%;
    width: 100%;
    margin-right: 0;
    scroll-snap-align: start;
  }
  .about-strength-list h3 { padding: 14px 0; font-size: 18px; line-height: 27px; }

  .about-capabilities { padding: 100px 0; }
  .about-capabilities::before { background: linear-gradient(180deg, rgba(3, 22, 43, .74) 0%, rgba(3, 22, 43, .6) 100%); }
  .about-cap-content { max-width: none; }
  .about-cap-list { display: block; margin-top: 30px; }
  .about-cap-list li { width: 100%; padding: 7px 0; font-size: 16px; line-height: 24px; }
  .about-cap-desc { margin-top: 30px; font-size: 16px; line-height: 24px; }

  .about-cert { padding: 100px 0; }
  .about-cert-inner { flex-direction: column; align-items: stretch; gap: 30px; }
  .about-cert-left, .about-cert-right { width: 100%; }
  .about-cert-left img { aspect-ratio: 382 / 367; }
  .about-cert-list li { font-size: 16px; line-height: 24px; }
  .about-cert-logos { gap: 8px; margin-top: 20px; }
  .about-cert-logos li { width: 56px; height: 56px; flex: 0 0 56px; }

  .about-cta { padding: 50px 0; }
  .about-cta-inner { flex-direction: column; align-items: flex-start; gap: 24px; }
  .about-cta-social { gap: 20px; }
  .about-cta-content { width: 100%; max-width: 100%; margin-left: 0; flex: 0 0 auto; }
  .about-cta-title { font-size: 20px; line-height: 30px; }
  .about-cta-desc { margin: 5px 0 24px; font-size: 16px; line-height: 24px; }
  .about-cta-btn { width: 196px; height: 50px; font-size: 18px; line-height: 50px; }
}
</style>
