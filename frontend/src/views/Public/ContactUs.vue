<template>
  <div class="yq-main contact-us-page">
    <PublicHeader />

    <h1 v-if="!showBanner" class="contact-sr-only">{{ title }}</h1>

    <section v-if="showBanner" class="contact-banner">
      <img class="banner-bg" :src="bannerImage" alt="" />
      <div class="contact-banner-inner">
        <div class="banner-copy">
          <h1 class="item-title">{{ title }}</h1>
          <p class="item-desc">{{ desc }}</p>
          <div class="item-btn">
            <a class="anchor-href" :href="primaryHref" @click="onPrimaryClick">{{ primaryLabel }}</a>
            <a class="btn-mail" :href="mailtoHref">{{ mailButtonLabel }}</a>
          </div>
        </div>
        <ul class="number-items">
          <li v-for="item in stats" :key="item.key" class="number-item">
            <span class="item-left">{{ item.value }}</span>
            <span class="item-right">{{ item.label }}</span>
          </li>
        </ul>
      </div>
    </section>

    <nav class="contact-breadcrumb" aria-label="Breadcrumb">
      <ol class="inner">
        <li><RouterLink to="/">Home</RouterLink></li>
        <li class="sep" aria-hidden="true">&gt;</li>
        <li class="current" aria-current="page">Contact Us</li>
      </ol>
    </nav>

    <section v-if="showDirect || showForm" class="contact-form-section">
      <h2 class="contact-title">Contact Us</h2>
      <div class="contact-wrap">
        <aside v-if="showDirect" class="contact-info">
          <div class="title-bar">
            <span class="tit-sub"><i></i>{{ directSubtitle }}</span>
            <h2 class="title">{{ directTitle }}</h2>
            <p class="desc">{{ intro }}</p>
          </div>

          <ul class="contact-lists">
            <li v-if="email">
              <i class="item-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6">
                  <rect x="3" y="5" width="18" height="14" rx="1" />
                  <path d="m3.5 6 8.5 7 8.5-7" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </i>
              <div class="item-val">
                <div class="val-title">Email</div>
                <a :href="mailtoHref" :title="email" :aria-label="email">{{ email }}</a>
              </div>
            </li>
            <li v-if="phone">
              <i class="item-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6">
                  <path d="M6.6 3.5h2.7l1.3 4-1.9 1.4a12.4 12.4 0 0 0 6.4 6.4l1.4-1.9 4 1.3v2.7A2.1 2.1 0 0 1 18.4 19C10.9 18.5 5.5 13.1 5 5.6a2.1 2.1 0 0 1 1.6-2.1Z" stroke-linejoin="round" />
                </svg>
              </i>
              <div class="item-val">
                <div class="val-title">Phone</div>
                <a :href="`tel:${phone.replace(/\s+/g, '')}`" :title="phone" :aria-label="phone">{{ phone }}</a>
              </div>
            </li>
            <li v-if="hours">
              <i class="item-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6">
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M12 7.5V12l3 2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </i>
              <div class="item-val">
                <div class="val-title">Business Hours</div>
                <span>{{ hours }}</span>
              </div>
            </li>
          </ul>

          <div class="map-block contact-factory">
            <div class="map-title">{{ factoryTitle }}</div>
            <p>{{ address }}</p>
          </div>
        </aside>

        <div v-if="showForm" class="contact-right">
          <div class="title-bar">
            <span class="tit-sub"><i></i>{{ formSubtitle }}</span>
            <h2 class="title">{{ formTitle }}</h2>
            <p class="desc">{{ formDesc }}</p>
          </div>

          <div class="form-box">
            <form id="contact-form" class="contact-form" @submit.prevent="submit">
              <div class="field">
                <label>Full Name *</label>
                <input v-model="form.name" type="text" required placeholder="Your name" />
              </div>
              <div class="field">
                <label>Company</label>
                <input v-model="form.company" type="text" placeholder="Company name" />
              </div>
              <div class="field">
                <label>Email *</label>
                <input v-model="form.email" type="email" required placeholder="your@email.com" />
              </div>
              <div class="field">
                <label>Phone / WhatsApp / WeChat</label>
                <input v-model="form.contact" type="text" :placeholder="contactPlaceholder" />
              </div>
              <div class="field">
                <label>Country / Region</label>
                <select v-model="form.country">
                  <option value="">{{ countryPlaceholder }}</option>
                  <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="field span-2">
                <label>Inquiry Message *</label>
                <textarea v-model="form.message" rows="5" required placeholder="Describe your requirements, specifications, quantity..."></textarea>
              </div>
              <p v-if="success" class="success-msg">Thank you! We will contact you shortly.</p>
              <p v-if="error" class="error-msg">{{ error }}</p>
              <button type="submit" class="submit-btn" :disabled="submitting">
                {{ submitting ? 'Sending...' : 'Submit Inquiry' }}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>

    <section v-if="showProtecting" class="page_project">
      <div class="project-wrap">
        <div class="project-inner">
          <h2 class="project-title">{{ protectingTitle }}</h2>
          <ul class="project-items">
            <li v-for="(item, index) in protectingItems" :key="index" class="project-item">
              <div class="item-inner">
                <span class="item-number">{{ String(index + 1).padStart(2, '0') }}</span>
                <div class="item-top">
                  <div class="item-icon">
                    <img :src="item.icon || fallbackIcon(index)" :alt="item.title" loading="lazy" />
                  </div>
                  <h3 class="item-title">{{ item.title }}</h3>
                </div>
                <div class="item-desc">{{ item.desc }}</div>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { breadcrumb } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import {
  CONTACT_PROTECTING_KEY,
  CONTACT_VISIBLE_KEYS,
  DEFAULT_PROTECTING_ICONS,
  parseProtectingItems,
} from '../../composables/contactPageConfig'
import { api } from '../../api'
import { COUNTRY_OPTIONS_KEY, parseCountryOptions } from '../../constants/countries'
import { getDeviceSource } from '../../utils/device'

const DEFAULT_BANNER_IMAGE = '/images/contact-banner.png'

const { data: settings } = useSsrData<Record<string, string>>(
  'contact.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {},
)

const route = useRoute()
const s = (key: string, fallback: string) => settings.value[key] || fallback
const visible = (key: string): boolean => {
  const value = settings.value[key]
  return value === undefined || value === '' || value === 'true'
}
const showBanner = computed(() => visible(CONTACT_VISIBLE_KEYS.banner))
const showDirect = computed(() => visible(CONTACT_VISIBLE_KEYS.direct))
const showForm = computed(() => visible(CONTACT_VISIBLE_KEYS.form))
const showProtecting = computed(() => visible(CONTACT_VISIBLE_KEYS.protecting))
const pick = (...keys: string[]): string => {
  for (const key of keys) {
    const value = settings.value[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}
const countries = computed(() => parseCountryOptions(settings.value[COUNTRY_OPTIONS_KEY]))
const contactPlaceholder = computed(() => s('global.inquiry.contact.ph', 'Phone / WhatsApp / WeChat (Very important)'))
const countryPlaceholder = computed(() => s('global.inquiry.country.ph', 'Country (optional)'))

onMounted(async () => {
  try {
    settings.value = await api.settings.publicGet()
  } catch {
    return
  }
})

const title = computed(() => s('contact.hero.title', 'Contact Us'))
const desc = computed(() => s('contact.hero.desc', 'Contact our global team for sales, samples and technical support.'))
const bannerImage = computed(() => s('contact.banner.image', DEFAULT_BANNER_IMAGE))
const primaryLabel = computed(() => s('contact.banner.primaryLabel', 'Start A Conversation'))
const primaryHref = computed(() => s('contact.banner.primaryHref', '#contact-form'))
const email = computed(() => pick('company.email', 'contact.email') || 'sales@yqwiremesh.com')
const phone = computed(() => pick('company.phone', 'contact.phone'))
const hours = computed(() => pick('company.hours', 'contact.hours') || 'Mon-Sun 9:00-18:00')
const address = computed(() => pick('company.address', 'contact.address') || 'No. 229, Chengnan Industrial Park, Anping County, Hebei, China')
const mailtoHref = computed(() => `mailto:${email.value}`)
const mailButtonLabel = computed(() => s('contact.banner.mailLabel', '') || email.value)
const directSubtitle = computed(() => s('contact.direct.subtitle', 'Direct Contact'))
const directTitle = computed(() => s('contact.direct.title', "We're ready when you are."))
const intro = computed(() => s('contact.intro', 'Tell us what you are building. Our team replies within 24 hours.'))
const factoryTitle = computed(() => s('contact.factory.title', 'Visit Our Factory In China'))
const formSubtitle = computed(() => s('contact.form.subtitle', 'Project Inquiry'))
const formTitle = computed(() => s('contact.form.title', "Tell us what you're building."))
const formDesc = computed(() => s('contact.form.desc', 'Share a few details and our team will get back to you within 24 hours.'))
const protectingTitle = computed(() => s('contact.protecting.title', 'Protecting Every Energy Connection.'))
const protectingItems = computed(() => parseProtectingItems(settings.value[CONTACT_PROTECTING_KEY]))

function fallbackIcon(index: number): string {
  return DEFAULT_PROTECTING_ICONS[index % DEFAULT_PROTECTING_ICONS.length]
}

function splitStat(raw: string): string {
  return (raw || '').trim()
}

const stats = computed(() => [
  { key: 'years', value: splitStat(s('home.stats.years', '19+')), label: s('home.stats.years_label', 'Years Of Manufacturing') },
  { key: 'area', value: splitStat(s('home.stats.area', '12h')), label: s('home.stats.area_label', 'Typical Reply Time') },
  { key: 'countries', value: splitStat(s('home.stats.countries', '150+')), label: s('home.stats.countries_label', 'Countries Project Support') },
  { key: 'cert', value: splitStat(s('home.stats.cert', '50GW')), label: s('home.stats.cert_label', 'Cumulative') },
])

function onPrimaryClick(event: MouseEvent): void {
  const href = primaryHref.value
  if (!href.startsWith('#')) return
  const target = document.querySelector(href) as HTMLElement | null
  if (!target) return
  event.preventDefault()
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const form = reactive({
  name: '',
  company: '',
  email: '',
  contact: '',
  country: '',
  interestedProduct: '',
  message: '',
})
const submitting = ref(false)
watch(
  () => route.query.product,
  (value) => {
    form.interestedProduct = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)
const success = ref(false)
const error = ref('')

async function submit() {
  submitting.value = true
  success.value = false
  error.value = ''
  try {
    await api.inquiries.publicSubmit({
      name: form.name,
      company: form.company,
      email: form.email,
      phone: form.contact,
      whatsapp: '',
      wechat: '',
      country: form.country,
      interestedProduct: form.interestedProduct,
      message: form.message,
      source: getDeviceSource(),
    })
    success.value = true
    form.name = ''
    form.company = ''
    form.email = ''
    form.contact = ''
    form.country = ''
    form.message = ''
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Failed to submit. Please try again.'
  } finally {
    submitting.value = false
  }
}

useHead({
  title: () => s('seo.contact.title', 'Contact Us | Anping Yuanquan Metals'),
  meta: () => [{ name: 'description', content: s('seo.contact.description', 'Contact YQ Wire Mesh for steel grating, galvanized steel wire and custom metal solutions. Our team replies within 24 hours.') }],
  link: () => [{ rel: 'canonical', href: 'https://www.yqwiremesh.com/contact' }],
  script: () => [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify([
        {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: title.value,
          description: desc.value,
          url: 'https://www.yqwiremesh.com/contact',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'LocalBusiness',
          name: s('company.name', "Anping Yuanquan Metals Int'l Co., Ltd."),
          telephone: phone.value,
          email: email.value,
          address: {
            '@type': 'PostalAddress',
            streetAddress: address.value,
            addressCountry: 'CN',
          },
          url: 'https://www.yqwiremesh.com/contact',
        },
        breadcrumb(['Home', 'Contact Us'], '/contact'),
      ]),
    },
  ],
})
</script>

<style scoped>
.contact-us-page { overflow-x: clip; font-family: var(--font-sans); }
.contact-sr-only {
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

.contact-banner { position: relative; height: 540px; overflow: hidden; background: #002856; color: #fff; }
.contact-banner::after { content: ''; position: absolute; inset: 0; z-index: 1; background: linear-gradient(90deg, rgba(0, 40, 86, .94) 0%, rgba(0, 40, 86, .82) 30%, rgba(0, 40, 86, .32) 58%, rgba(0, 40, 86, .08) 100%); pointer-events: none; }
.banner-bg { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; }
.contact-banner-inner { position: absolute; inset: 0; z-index: 2; }
.banner-copy { position: absolute; left: 11.575%; width: 40%; bottom: 25%; color: #fff; }
.banner-copy .item-title { margin: 0; padding: 0 0 24px; font-family: var(--font-display); font-size: 66px; line-height: 1.181818; font-weight: 700; color: #fff; letter-spacing: 0; }
.banner-copy .item-desc { margin: 0; font-family: var(--font-sans); font-size: 16px; line-height: 1.25; font-weight: 300; color: rgba(255, 255, 255, .52); text-transform: uppercase; }
.banner-copy .item-btn { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 76px; }
.banner-copy .item-btn a { font-family: var(--font-display); font-size: 14px; line-height: 21px; font-weight: 700; color: #fff; text-decoration: none; box-sizing: border-box; transition: all .35s linear; }
.anchor-href { position: relative; display: block; height: 53px; padding: 15px 75px 15px 30px; border: 1px solid #ff9055; background-color: #ff9055; text-transform: uppercase; }
.anchor-href::after { content: '\203A'; position: absolute; top: 50%; right: 15%; transform: translateY(-50%); color: inherit; font-size: 20px; line-height: 1; transition: all .35s linear; }
.anchor-href:hover { background-color: transparent; color: #ff9055; }
.btn-mail { display: block; height: 53px; padding: 15px; border: 1px solid #fff; background-color: transparent; }
.btn-mail:hover { background-color: #fff; color: #ff9055; }

.number-items { position: absolute; left: 11.575%; bottom: 0; width: 76.85%; display: flex; flex-wrap: wrap; justify-content: space-between; list-style: none; margin: 0; padding: 0; color: #fff; border-top: 1px solid rgba(255, 255, 255, .29); }
.number-item { display: flex; align-items: flex-end; gap: 22px; width: 25%; padding: 35px 0 31px; box-sizing: border-box; }
.number-item:not(:first-of-type) { justify-content: center; }
.number-item:not(:last-of-type) { border-right: 1px solid rgba(255, 255, 255, .29); }
.item-left { font-family: var(--font-display); font-size: 40px; line-height: 1; font-weight: 700; color: #fff; white-space: nowrap; }
.item-right { padding-bottom: 2px; font-family: var(--font-sans); font-size: 14px; line-height: 1.35; font-weight: 400; color: rgba(255, 255, 255, .68); text-transform: uppercase; }

.contact-breadcrumb { background: #f4f5f6; }
.contact-breadcrumb .inner { max-width: 1200px; margin: 0 auto; padding: 11px 24px; display: flex; align-items: center; gap: 8px; list-style: none; font-size: 18px; line-height: 38px; color: #202020; }
.contact-breadcrumb a { color: #202020; text-decoration: none; }
.contact-breadcrumb a:hover { color: var(--color-primary); }
.contact-breadcrumb .sep { color: #a9b0b6; }
.contact-breadcrumb .current { color: #ff9055; }

.contact-form-section { background: #fff; padding: 80px 0 110px; }
.contact-title { margin: 0; font-family: var(--font-display); font-size: 54px; line-height: 78px; font-weight: 500; color: #000; text-align: center; text-transform: capitalize; }
.contact-wrap { display: flex; flex-wrap: wrap; width: min(1200px, calc(100% - 48px)); margin: 49px auto 0; background: #fff; box-shadow: 0 5px 37px rgba(0, 0, 0, .18); }
.contact-info { width: 36.35%; padding: 70px 62px 51px; background: linear-gradient(90deg, #00a2e9, #0580ef); color: #fff; }
.contact-right { width: 63.65%; padding: 70px 74px; }
.tit-sub { display: flex; align-items: center; gap: 18px; font-family: var(--font-display); font-size: 18px; font-weight: 600; line-height: 1.5; text-transform: uppercase; }
.tit-sub i { display: block; width: 43px; height: 2px; background: #fff; flex: 0 0 43px; }
.contact-info .tit-sub { color: #fff; }
.contact-right .tit-sub { color: #01a2e9; }
.contact-right .tit-sub i { background: #01a2e9; }
.title { margin: 0; padding: 25px 0; font-family: var(--font-display); font-size: 48px; line-height: 1.15; font-weight: 500; text-transform: capitalize; }
.contact-info .title { color: #fff; }
.contact-right .title { color: #0e273d; }
.desc { margin: 0; font-family: var(--font-display); font-size: 18px; font-weight: 600; line-height: 1.72222; }
.contact-info .desc { color: #6ec5f1; }
.contact-right .desc { color: rgba(14, 39, 61, .64); }

.contact-lists { list-style: none; margin: 38px 0 50px; padding: 0; border-top: 1px solid #6ec5f1; }
.contact-lists li { display: flex; flex-wrap: wrap; align-items: center; gap: 22px; padding: 29px 0 26px; border-bottom: 1px solid #6ec5f1; }
.contact-lists .item-icon { display: flex; width: 50px; height: 50px; flex: 0 0 50px; align-items: center; justify-content: center; border: 2px solid #6ec5f1; border-radius: 50%; color: #fff; }
.item-val { min-width: 0; transition: all .35s linear; }
.item-val:hover { transform: translateX(5px); }
.val-title { padding-bottom: 8px; font-family: var(--font-display); font-size: 14px; font-weight: 600; line-height: 1.5; color: #6ec5f1; text-transform: uppercase; }
.item-val a, .item-val span { display: block; font-family: var(--font-display); font-size: 17px; font-weight: 600; line-height: 1.72; color: #fff; text-decoration: none; overflow-wrap: anywhere; }
.item-val a:hover { text-decoration: underline; }
.contact-factory { padding-top: 0; }
.map-title { padding-bottom: 18px; font-family: var(--font-display); font-size: 14px; font-weight: 600; line-height: 1.5; color: #6ec5f1; text-transform: uppercase; }
.contact-factory p { margin: 0; font-family: var(--font-display); font-size: 16px; font-weight: 600; line-height: 1.65; color: #6ec5f1; }

.form-box { margin-top: 68px; }
.contact-form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 33px; row-gap: 24px; }
.contact-form .field { display: flex; flex-direction: column; min-width: 0; }
.contact-form .span-2 { grid-column: 1 / -1; }
.contact-form label { display: block; padding-bottom: 12px; font-family: var(--font-display); font-size: 14px; line-height: 1.5; font-weight: 600; color: #0e273d; text-transform: uppercase; }
.contact-form input, .contact-form textarea, .contact-form select { width: 100%; height: 56px; padding: 14px 0; border: 0; border-bottom: 2px solid #e1e7ea; border-radius: 0; background: transparent; font-family: var(--font-display); font-size: 16px; font-weight: 500; line-height: 1.5; color: #0e273d; outline: none; box-sizing: border-box; transition: border-color .2s ease; }
.contact-form input::placeholder, .contact-form textarea::placeholder { color: rgba(14, 39, 61, .64); }
.contact-form select { appearance: none; padding-right: 28px; background-image: linear-gradient(45deg, transparent 50%, rgba(14, 39, 61, .64) 50%), linear-gradient(135deg, rgba(14, 39, 61, .64) 50%, transparent 50%); background-position: calc(100% - 14px) 24px, calc(100% - 9px) 24px; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; cursor: pointer; }
.contact-form input:focus, .contact-form textarea:focus, .contact-form select:focus { border-bottom-color: #00a2e9; }
.contact-form textarea { min-height: 145px; padding-top: 12px; resize: vertical; }
.submit-btn { justify-self: end; min-width: 220px; padding: 15px 24px; border: 1px solid #ff9055; background: #ff9055; color: #fff; font-family: var(--font-display); font-size: 16px; font-weight: 600; line-height: 24px; text-transform: uppercase; cursor: pointer; transition: all .25s ease; }
.submit-btn:hover { background: #fff; border-color: #ff9055; color: #ff9055; }
.submit-btn:disabled { opacity: .6; cursor: not-allowed; }
.success-msg, .error-msg { grid-column: 1 / -1; margin: 0; font-size: 14px; }
.success-msg { color: #1a7f37; }
.error-msg { color: #c62828; }

.page_project { padding-bottom: 108px; background: #fff; }
.project-wrap { padding-top: 62px; background: linear-gradient(90deg, #0580ef, #00a2e9); }
.project-inner { width: min(1200px, 98%); margin: 0 auto; }
.project-title { margin: 0; font-family: var(--font-display); font-size: 54px; line-height: 1.42; font-weight: 500; color: #fff; text-align: center; }
.project-items { display: flex; flex-wrap: wrap; list-style: none; margin: 0; padding: 69px 0 65px; }
.project-item { width: 25%; padding: 0 20px 0 50px; box-sizing: border-box; }
.project-item:not(:last-of-type) { border-right: 2px solid #48b3ed; }
.project-item .item-inner { cursor: pointer; }
.project-item .item-number { display: block; font-family: var(--font-display); font-size: 14px; font-weight: 600; line-height: 1.5; color: #71c6f1; }
.project-item .item-top { display: flex; align-items: center; gap: 21px; padding-top: 23px; }
.project-item .item-icon { display: flex; width: 67px; height: 67px; flex: 0 0 67px; align-items: center; justify-content: center; border: 1px solid #fff; border-radius: 50%; background-color: rgba(255, 255, 255, .24); transition: all .35s linear; }
.project-item .item-inner:hover .item-icon { transform: rotateY(180deg); }
.project-item .item-icon img { width: 37px; height: 37px; object-fit: contain; }
.project-item .item-title { flex: 1; margin: 0; font-family: var(--font-display); font-size: 24px; line-height: 1; font-weight: 600; color: #fff; }
.project-item .item-desc { padding-top: 30px; font-family: var(--font-display); font-size: 16px; font-weight: 600; line-height: 1.5625; color: #71c6f1; }

@media (max-width: 1440px) {
  .banner-copy { left: 2%; }
  .number-items { left: 2%; width: 96%; }
}
@media (max-width: 1200px) {
  .contact-title { font-size: 42px; }
  .contact-wrap { width: calc(100% - 48px); }
  .contact-info { padding: 45px; }
  .contact-right { padding: 50px; }
  .title { font-size: 32px; }
  .desc { font-size: 14px; }
  .contact-form { column-gap: 24px; row-gap: 20px; }
}
@media (max-width: 1000px) {
  .contact-info, .contact-right { width: 100%; }
}
@media (max-width: 950px) {
  .page_project { padding-bottom: 80px; }
  .banner-copy { top: 20%; bottom: auto; }
  .banner-copy .item-title { font-size: 28px; }
  .banner-copy .item-desc, .banner-copy .item-btn a { font-size: 12px; }
  .banner-copy .item-btn { margin-top: 25px; }
  .number-item { width: 50%; justify-content: flex-start; }
  .number-item:not(:first-of-type) { justify-content: flex-start; }
  .number-item:not(:last-of-type) { border-right: none; }
  .item-left { font-size: 24px; }
  .project-title { font-size: 26px; }
  .project-items { padding: 35px 0; }
  .project-item { width: 50%; padding-bottom: 15px; }
  .project-item .item-title { font-size: 16px; }
  .project-item .item-desc { font-size: 12px; }
}
@media (max-width: 650px) {
  .contact-title { font-size: 32px; line-height: 1.44445; }
  .tit-sub { font-size: 12px; }
  .title { font-size: 24px; }
  .contact-wrap { width: 98%; }
  .contact-info, .contact-right { padding: 20px; }
  .form-box { margin-top: 30px; }
  .contact-form { grid-template-columns: 1fr; }
  .contact-form .span-2 { grid-column: auto; }
  .submit-btn { width: 100%; justify-self: stretch; }
  .project-title { font-size: 22px; }
  .project-item { width: 100%; padding: 0 10px 15px 30px; border-right: none; }
  .project-item .item-desc { font-size: 14px; padding-top: 15px; }
}
@media (max-width: 480px) {
  .banner-copy { top: 10%; left: 2%; width: 96%; }
  .banner-copy .item-title { font-size: 24px; }
  .banner-copy .item-btn a { font-size: 12px; }
  .anchor-href, .btn-mail { height: 40px; padding: 10px 25px; line-height: 18px; }
  .anchor-href::after { right: 2%; }
  .number-item { width: 100%; padding: 15px 0; }
  .item-left { font-size: 20px; }
  .item-right { font-size: 12px; }
  .contact-breadcrumb .inner { padding: 8px 16px; font-size: 15px; line-height: 32px; }
}
</style>
