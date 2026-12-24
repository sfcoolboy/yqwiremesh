<template>
  <div class="yq-main">
    <PublicHeader />

    <section class="contact-hero">
      <div class="yq-container">
        <span class="yq-kicker">Contact Us</span>
        <h1>{{ title }}</h1>
        <p>{{ desc }}</p>
      </div>
    </section>

    <section class="yq-band-lg contact-main">
      <div class="yq-container contact-grid">
        <aside class="contact-info">
          <div class="info-head">
            <span>Direct Contact</span>
            <h2>We're ready when you are.</h2>
            <p>{{ intro }}</p>
          </div>

          <ul class="info-list">
            <li>
              <strong>Address</strong>
              <span>{{ address }}</span>
            </li>
            <li v-if="phone">
              <strong>Phone</strong>
              <a :href="`tel:${phone.replace(/\s+/g, '')}`">{{ phone }}</a>
            </li>
            <li>
              <strong>Email</strong>
              <a :href="`mailto:${email}`">{{ email }}</a>
            </li>
          </ul>

          <div class="map-block">
            <div class="map-title">Visit Our Factory In China</div>
            <a v-if="mapLink" :href="mapLink" target="_blank" rel="noopener" class="map-link">
              <img v-if="mapImage" :src="mapImage" :alt="mapAlt" />
              <div v-else class="map-placeholder">
                <span>Map image will be configured in the admin panel.</span>
              </div>
            </a>
            <div v-else class="map-link">
              <img v-if="mapImage" :src="mapImage" :alt="mapAlt" />
              <div v-else class="map-placeholder">
                <span>Map image will be configured in the admin panel.</span>
              </div>
            </div>
          </div>
        </aside>

        <div class="contact-form-wrap">
          <div class="form-head">
            <span>Project Inquiry</span>
            <h2>{{ formTitle }}</h2>
            <p>{{ formDesc }}</p>
          </div>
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
              <label>Country / Region</label>
              <input v-model="form.country" type="text" placeholder="Country / Region" />
            </div>
            <div class="field span-2">
              <label>Inquiry Message *</label>
              <textarea v-model="form.message" rows="5" required placeholder="Describe your requirements, specifications, quantity..."></textarea>
            </div>
            <p v-if="success" class="success-msg">Thank you! We will contact you shortly.</p>
            <p v-if="error" class="error-msg">{{ error }}</p>
            <button type="submit" class="yq-btn yq-btn-primary submit-btn" :disabled="submitting">
              {{ submitting ? 'Sending...' : 'Submit Inquiry' }}
            </button>
          </form>
        </div>
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useHead } from '@unhead/vue'
import PublicHeader from '../../components/PublicHeader.vue'
import PublicFooter from '../../components/PublicFooter.vue'
import { breadcrumb } from '../../composables/useMeta'
import { useSsrData } from '../../composables/useSsrData'
import { api } from '../../api'
import { useRoute } from 'vue-router'
import { getDeviceSource } from '../../utils/device'

const { data: settings } = useSsrData<Record<string, string>>(
  'contact.settings',
  async () => {
    try {
      return await api.settings.publicGet()
    } catch {
      return {}
    }
  },
  {}
)

const s = (key: string, fallback: string) => settings.value[key] || fallback
const route = useRoute()

const { data: mapImages } = useSsrData<any[]>(
  'contact.mapImages',
  async () => {
    try {
      const list = await api.factoryImages.listByType('contact-map')
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  },
  []
)

const mapImageSetting = computed(() => s('contact.map.image', ''))
const title = computed(() => s('contact.hero.title', 'Contact Us'))
const desc = computed(() => s('contact.hero.desc', 'Contact our global team for sales, samples and technical support.'))
const intro = computed(() => s('contact.intro', 'Tell us what you are building. Our team replies within 24 hours.'))
const address = computed(() => s('contact.address', s('company.address', 'No. 229, Chengnan Industrial Park, Anping County, Hebei, China')))
const phone = computed(() => s('contact.phone', s('company.phone', '')))
const email = computed(() => s('contact.email', s('company.email', 'sales@yqwiremesh.com')))
const mapImage = computed(() => {
  const first = mapImages.value[0]
  if (first && first.imageUrl) return first.imageUrl
  return mapImageSetting.value
})
const mapAlt = computed(() => {
  const first = mapImages.value[0]
  if (first && first.caption) return first.caption
  return s('contact.map.alt', `Map to ${address.value}`)
})
const mapLink = computed(() => {
  const first = mapImages.value[0]
  if (first && first.linkUrl) return first.linkUrl
  return s('contact.map.link', '')
})
const formTitle = computed(() => s('contact.form.title', "Tell us what you're building."))
const formDesc = computed(() => s('contact.form.desc', 'Share a few details and our team will get back to you within 24 hours.'))

const form = reactive({
  name: '',
  company: '',
  email: '',
  phone: '',
  whatsapp: '',
  wechat: '',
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
    await api.inquiries.publicSubmit({ ...form, source: getDeviceSource() })
    success.value = true
    form.name = ''
    form.company = ''
    form.email = ''
    form.phone = ''
    form.whatsapp = ''
    form.wechat = ''
    form.country = ''
    form.message = ''
  } catch (e: any) {
    error.value = e.message || 'Failed to submit. Please try again.'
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
        breadcrumb(['Home', 'Contact'], '/contact'),
      ]),
    },
  ],
})
</script>

<style scoped>
.contact-hero { background: #002856; color: #fff; padding: 54px 0 58px; }
.contact-hero .yq-kicker { color: #8ed8ff; }
.contact-hero h1 { font-size: 42px; line-height: 1.2; color: #fff; margin: 10px 0 12px; }
.contact-hero p { margin: 0; max-width: 720px; color: rgba(255, 255, 255, .82); font-size: 17px; line-height: 1.65; }
.contact-main { background: #f4f6f7; }
.contact-grid { display: grid; grid-template-columns: 38% 1fr; gap: 0; align-items: stretch; background: #fff; box-shadow: 0 12px 38px rgba(0, 0, 0, .08); }
.contact-info { background: linear-gradient(145deg, #00a2e9, #0580ef); color: #fff; padding: 46px 42px; }
.info-head > span, .form-head > span { text-transform: uppercase; letter-spacing: .12em; font-size: 12px; font-weight: 700; }
.info-head h2, .form-head h2 { font-size: 28px; line-height: 1.3; margin: 10px 0 10px; }
.info-head h2 { color: #fff; }
.info-head p { margin: 0 0 26px; color: rgba(255, 255, 255, .84); font-size: 15px; line-height: 1.6; }
.info-list { list-style: none; margin: 0 0 28px; padding: 0; display: flex; flex-direction: column; gap: 16px; }
.info-list li { display: flex; flex-direction: column; gap: 3px; }
.info-list strong { font-size: 13px; color: rgba(255, 255, 255, .7); font-weight: 500; }
.info-list span, .info-list a { color: #fff; font-size: 15px; line-height: 1.55; text-decoration: none; }
.map-title { font-size: 15px; font-weight: 600; margin-bottom: 10px; }
.map-link { display: block; background: rgba(255, 255, 255, .16); }
.map-link img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
.map-placeholder { aspect-ratio: 4 / 3; display: flex; align-items: center; justify-content: center; text-align: center; padding: 24px; border: 1px dashed rgba(255, 255, 255, .5); color: rgba(255, 255, 255, .75); font-size: 13px; }
.contact-form-wrap { padding: 46px 48px 50px; display: flex; flex-direction: column; }
.form-head > span { color: #00a2e9; }
.form-head h2 { color: #002856; }
.form-head p { margin: 0 0 26px; color: #7b858c; font-size: 15px; line-height: 1.6; }
.contact-form { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 18px; flex: 1; align-content: start; }
.contact-form .span-2 { grid-column: 1 / -1; }
.contact-form .span-2 textarea { min-height: 210px; resize: none; }
.field label { display: block; font-size: 12px; color: #7d878e; margin-bottom: 5px; }
.field input, .field textarea { width: 100%; border: 1px solid #dce3e7; background: #f9fbfc; padding: 11px 12px; font-size: 14px; font-family: inherit; color: #222; border-radius: 0; }
.field input:focus, .field textarea:focus { outline: none; border-color: #00a2e9; background: #fff; }
.submit-btn { grid-column: 1 / -1; width: 100%; margin-top: 4px; }
.success-msg, .error-msg { grid-column: 1 / -1; margin: 0; font-size: 14px; }
.success-msg { color: #1a7f37; }
.error-msg { color: #c62828; }
@media (max-width: 1000px) {
  .contact-grid { grid-template-columns: 1fr; }
  .contact-info { padding: 38px 28px; }
  .contact-form-wrap { padding: 36px 28px 40px; }
}
@media (max-width: 640px) {
  .contact-hero { padding: 40px 0 44px; }
  .contact-hero h1 { font-size: 30px; }
  .contact-hero p { font-size: 15px; }
  .contact-form { grid-template-columns: 1fr; }
  .contact-form .span-2 { grid-column: auto; }
  .contact-info, .contact-form-wrap { padding: 28px 18px; }
}
</style>
