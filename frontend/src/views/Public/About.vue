<template>
  <div class="yq-main">
    <PublicHeader />
    <SubHead
      :title="s('about.hero.title', 'About YQ Wire Mesh')"
      :desc="s('about.hero.desc', 'Your trusted partner for steel grating and wire mesh solutions.')"
      :home-label="s('global.breadcrumb.home', 'Home')"
    />

    <!-- Intro -->
    <section class="yq-band-lg">
      <div class="yq-container intro-grid">
        <div class="intro-media">
          <img v-if="heroImage" :src="heroImage" alt="YQ Wire Mesh factory" loading="lazy" />
          <div v-else class="media-placeholder" />
        </div>
        <div class="intro-copy">
          <span class="yq-kicker">{{ s('about.who.kicker', 'Company Profile') }}</span>
          <h2>{{ s('about.who.title', 'Who We Are') }}</h2>
          <p>{{ s('about.who.p1', "Anping Yuanquan Metals Int'l Co., Ltd. is a professional manufacturer and exporter based in Anping County, Hebei Province — known as the 'Hometown of Wire Mesh' in China. Since 2005, we have been producing high-quality steel grating and galvanized steel wire products for clients around the world.") }}</p>
          <p>{{ s('about.who.p2', 'Our factory covers over 20,000 square meters with modern CNC cutting machines, automated welding lines, and hot-dip galvanizing facilities. Every product undergoes strict quality inspection before shipment.') }}</p>
          <RouterLink to="/factory" class="yq-btn yq-btn-outline">{{ s('about.factory.cta', 'View Our Factory') }}</RouterLink>
        </div>
      </div>
    </section>

    <!-- Why choose us -->
    <section class="yq-band-lg yq-band-subtle">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('about.why.title', 'Why Choose Us') }}</h2>
        </div>
        <div class="why-grid">
          <div v-for="(w, i) in whyItems" :key="i" class="why-card">
            <div class="why-icon" aria-hidden="true">
              <svg v-if="i === 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" /></svg>
              <svg v-else-if="i === 1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 8-4.5-.5-8-3-8-8V7l8-4z" /><path d="M9 12l2 2 4-4" /></svg>
              <svg v-else-if="i === 2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2l2.5 6.5L21 9l-5 4 2 7-6-3.5L6 20l2-7-5-4 6.5-.5L12 2z" /></svg>
            </div>
            <strong>{{ w.value }}</strong>
            <span>{{ w.label }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Capabilities -->
    <section v-if="capacity || factoryArea || certifications || products" class="yq-band-lg">
      <div class="yq-container">
        <div class="yq-section-head">
          <h2>{{ s('about.capabilities.title', 'Our Capabilities') }}</h2>
        </div>
        <p class="capability-lead">{{ s('about.capabilities.lead', 'Quantified capacity, scale, and certifications — designed for buyers who need verifiable numbers.') }}</p>
        <div class="capability-grid">
          <div class="capability-item" v-if="capacity"><strong>{{ capacity }}</strong><span>{{ s('about.capabilities.capacity.label', 'Annual Production Capacity') }}</span></div>
          <div class="capability-item" v-if="factoryArea"><strong>{{ factoryArea }}</strong><span>{{ s('about.capabilities.area.label', 'Factory Area') }}</span></div>
          <div class="capability-item" v-if="certifications"><strong>{{ certifications }}</strong><span>{{ s('about.capabilities.cert.label', 'Certifications & Standards') }}</span></div>
          <div class="capability-item" v-if="products"><strong>{{ products }}</strong><span>{{ s('about.capabilities.products.label', 'Main Products') }}</span></div>
        </div>
      </div>
    </section>

    <!-- Factory band -->
    <section class="factory-band">
      <div class="factory-inner yq-container">
        <div>
          <h2>{{ s('about.factory.title', 'A factory built for quality') }}</h2>
          <p>{{ s('about.factory.desc', 'CNC cutting, automated welding and hot-dip galvanizing under one roof, with in-house quality control on every batch.') }}</p>
        </div>
        <RouterLink to="/factory" class="yq-btn factory-btn">{{ s('about.factory.cta', 'View Our Factory') }}</RouterLink>
      </div>
    </section>

    <!-- Contact form -->
    <section id="contact" class="yq-band-lg contact-section">
      <div class="yq-container contact-wrap">
        <div class="contact-head">
          <h2>{{ s('about.contact.title', 'Contact Us') }}</h2>
          <p>{{ s('about.contact.desc', 'Send us your inquiry and our team will get back to you within 24 hours.') }}</p>
        </div>
        <form class="contact-form" @submit.prevent="submit">
          <div class="field">
            <label>{{ s('about.form.name', 'Full Name *') }}</label>
            <input v-model="form.name" type="text" required :placeholder="s('about.form.name.placeholder', 'Your name')" />
          </div>
          <div class="field">
            <label>{{ s('about.form.company', 'Company') }}</label>
            <input v-model="form.company" type="text" :placeholder="s('about.form.company.placeholder', 'Company name')" />
          </div>
          <div class="field">
            <label>{{ s('about.form.email', 'Email *') }}</label>
            <input v-model="form.email" type="email" required :placeholder="s('about.form.email.placeholder', 'your@email.com')" />
          </div>
          <div class="field">
            <label>Phone</label>
            <input v-model="form.phone" type="text" placeholder="+86 000 0000 0000" />
          </div>
          <div class="field">
            <label>WhatsApp</label>
            <input v-model="form.whatsapp" type="text" placeholder="WhatsApp number" />
          </div>
          <div class="field">
            <label>WeChat</label>
            <input v-model="form.wechat" type="text" placeholder="WeChat ID" />
          </div>
          <div class="field">
            <label>{{ s('about.form.country', 'Country / Region') }}</label>
            <select v-model="form.country">
              <option value="">{{ s('about.form.country.placeholder', 'Select a country / region...') }}</option>
              <optgroup v-for="group in countryGroups" :key="group.label" :label="group.label">
                <option v-for="c in group.countries" :key="c">{{ c }}</option>
              </optgroup>
            </select>
          </div>
          <div class="field">
            <label>{{ s('about.form.message', 'Inquiry Message *') }}</label>
            <textarea v-model="form.message" rows="5" required :placeholder="s('about.form.message.placeholder', 'Describe your requirements, specifications, quantity...')"></textarea>
          </div>
          <p v-if="success" class="success-msg">{{ s('about.form.success', 'Thank you! We will contact you shortly.') }}</p>
          <p v-if="error" class="error-msg">{{ error }}</p>
          <button type="submit" class="yq-btn yq-btn-primary submit-btn" :disabled="submitting">
            {{ submitting ? s('about.form.sending', 'Sending...') : s('about.form.submit', 'Submit Inquiry') }}
          </button>
        </form>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute, RouterLink } from 'vue-router'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import SubHead from '../../components/SubHead.vue'
import { breadcrumb, localBusiness } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'
import { getDeviceSource } from '../../utils/device'

const route = useRoute()

const { data: settings } = useSsrData<Record<string, string>>(
  'about.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)
const { data: heroData } = useSsrData<string | null>(
  'about.hero',
  async () => {
    try {
      const data = await api.pageHeroes.getByPage('about')
      return data && data.imageUrl ? data.imageUrl : null
    } catch {
      return null
    }
  },
  null
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const heroImage = computed(() => heroData.value || '')
const capacity = computed(() => settings.value['company.annual.capacity'] || '')
const factoryArea = computed(() => settings.value['company.factory.area'] || '')
const certifications = computed(() => settings.value['company.certifications'] || '')
const products = computed(() => settings.value['company.products'] || '')

const whyItems = computed(() => [
  { value: s('about.why.1.value', '18+ Years'), label: s('about.why.1.label', 'of manufacturing experience') },
  { value: s('about.why.2.value', 'ISO Certified'), label: s('about.why.2.label', 'Quality management system') },
  { value: s('about.why.3.value', '50+ Countries'), label: s('about.why.3.label', 'Served worldwide') },
  { value: s('about.why.4.value', 'OEM/ODM'), label: s('about.why.4.label', 'Custom sizes and specs welcome') },
])

const prefilled = typeof route.query.product === 'string' ? route.query.product : ''
const form = ref({ name: '', company: '', email: '', phone: '', whatsapp: '', wechat: '', country: '', message: prefilled })
const submitting = ref(false)
const success = ref(false)
const error = ref('')

const countryGroups = [
  { label: 'Southeast Asia', countries: ['Vietnam', 'Thailand', 'Malaysia', 'Indonesia', 'Philippines', 'Singapore', 'Myanmar', 'Cambodia', 'Laos', 'Brunei'] },
  { label: 'Europe', countries: ['Germany', 'United Kingdom', 'France', 'Spain', 'Italy', 'Netherlands', 'Belgium', 'Switzerland', 'Austria', 'Sweden', 'Norway', 'Denmark', 'Finland', 'Poland', 'Czech Republic', 'Portugal', 'Greece', 'Ireland', 'Romania', 'Russia', 'Turkey'] },
  { label: 'North America', countries: ['United States', 'Canada', 'Mexico'] },
  { label: 'Oceania', countries: ['Australia', 'New Zealand'] },
  { label: 'Middle East', countries: ['Saudi Arabia', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Oman', 'Bahrain', 'Jordan', 'Iraq', 'Israel'] },
  { label: 'South Asia', countries: ['India', 'Pakistan', 'Bangladesh', 'Sri Lanka', 'Nepal'] },
  { label: 'East Asia', countries: ['Japan', 'South Korea', 'Mongolia'] },
  { label: 'South America', countries: ['Brazil', 'Argentina', 'Chile', 'Colombia', 'Peru', 'Ecuador', 'Uruguay'] },
  { label: 'Africa', countries: ['South Africa', 'Egypt', 'Nigeria', 'Kenya', 'Morocco', 'Algeria', 'Ghana', 'Tanzania', 'Ethiopia'] },
  { label: 'Other', countries: ['Other Countries / Regions'] },
]

useHead({
  title: () => s('seo.about.title', 'About Us | YQ Wire Mesh - Steel Grating Manufacturer Since 2005'),
  meta: () => [{ name: 'description', content: s('seo.about.description', "Learn about Anping Yuanquan Metals Int'l Co., Ltd. - a professional steel grating and wire mesh manufacturer and exporter based in Anping, China.") }],
  script: () => [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify([localBusiness(settings.value), breadcrumb(['Home', 'About'], '/about')]),
    },
  ],
})

async function submit() {
  submitting.value = true
  success.value = false
  error.value = ''
  try {
    await api.inquiries.publicSubmit({ ...form.value, source: getDeviceSource() })
    success.value = true
    form.value = { name: '', company: '', email: '', phone: '', whatsapp: '', wechat: '', country: '', message: '' }
  } catch (e: any) {
    error.value = e.message || s('global.inquiry.error', 'Failed to submit. Please try again.')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.media-placeholder { width: 100%; height: 100%; background: var(--color-bg-card); }
.intro-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: center; }
.intro-media { aspect-ratio: 4 / 3; overflow: hidden; background: var(--color-bg-card); }
.intro-media img { width: 100%; height: 100%; object-fit: cover; }
.intro-copy h2 { font-size: 20px; font-weight: 700; margin: 10px 0 14px; }
.intro-copy p { font-size: 18px; line-height: 27px; color: var(--color-text-muted); margin-bottom: 14px; }
.why-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
.why-card { background: #fff; border: 1px solid var(--color-border); padding: 24px 20px; text-align: center; }
.why-icon { width: 44px; height: 44px; margin: 0 auto 14px; border: 1px solid var(--color-border); color: var(--color-primary); display: flex; align-items: center; justify-content: center; }
.why-icon svg { width: 24px; height: 24px; }
.why-card strong { display: block; font-size: 18px; color: var(--color-primary-deep); margin-bottom: 4px; }
.why-card span { font-size: 13px; color: var(--color-text-muted); }
.capability-lead { font-size: 15px; color: var(--color-text-muted); margin-bottom: 20px; max-width: 720px; }
.capability-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
.capability-item { border: 1px solid var(--color-border); padding: 22px 18px; text-align: center; }
.capability-item strong { display: block; font-size: 22px; color: var(--color-primary-deep); margin-bottom: 6px; }
.capability-item span { font-size: 12px; color: var(--color-text-muted); }
.factory-band { background: var(--color-primary-deep); color: #fff; }
.factory-inner { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 40px 24px; }
.factory-inner h2 { color: #fff; font-size: 22px; font-weight: 700; margin-bottom: 6px; }
.factory-inner p { color: rgba(255, 255, 255, 0.78); font-size: 15px; max-width: 640px; }
.factory-btn { background: #fff; color: var(--color-primary-deep); flex-shrink: 0; }
.factory-btn:hover { background: var(--color-primary); color: #fff; }
.contact-wrap { max-width: 720px; }\n.contact-section { background: var(--color-bg-subtle); }
.contact-head { text-align: center; margin-bottom: 24px; }
.contact-head h2 { font-size: 20px; font-weight: 700; margin-bottom: 8px; }
.contact-head p { color: var(--color-text-muted); font-size: 16px; }
.contact-form { display: flex; flex-direction: column; gap: 14px; }
.field label { display: block; font-size: 13px; color: var(--color-text-muted); margin-bottom: 4px; }
.field input, .field select, .field textarea { width: 100%; padding: 10px 12px; background: #fff; border: 1px solid transparent; border-radius: 0; font-size: 15px; font-family: inherit; color: var(--color-text); }
.field input:focus, .field select:focus, .field textarea:focus { outline: none; border-color: var(--color-primary); }
.field select { border-color: var(--color-border); }
.submit-btn { width: 100%; margin-top: 4px; }
.success-msg { color: #1a7f37; font-size: 14px; }
.error-msg { color: #c62828; font-size: 14px; }
@media (max-width: 900px) {
  .intro-grid { grid-template-columns: 1fr; gap: 28px; }
  .why-grid, .capability-grid { grid-template-columns: 1fr 1fr; }
  .factory-inner { flex-direction: column; align-items: flex-start; }
}
@media (max-width: 767px) {
  .field input, .field select, .field textarea { border: 2px solid #CBCBCB; border-radius: 4px; }
}
@media (max-width: 560px) {
  .why-grid, .capability-grid { grid-template-columns: 1fr; }
}
</style>
