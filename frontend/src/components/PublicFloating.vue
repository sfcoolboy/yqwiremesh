<template>
  <div class="yq-float" :class="{ 'panel-open': inquiryOpen }">
    <div class="float-rail">
      <a :href="'mailto:' + email" class="rail-btn" aria-label="Email us">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="1" /><path d="M3 7l9 6 9-6" /></svg>
      </a>
      <a v-if="wa" :href="wa" target="_blank" rel="noopener" class="rail-btn" aria-label="WhatsApp">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1012 2zm0 18a8 8 0 01-4-1.1l-.3-.2-2.8.7.7-2.7-.2-.3A8 8 0 1112 20zm4.4-5.9c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.1-.3.2-.5.1a6.5 6.5 0 01-3.2-2.8c-.2-.4 0-.5.1-.6l.4-.5c.1-.2.1-.3 0-.5l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 00-.7.3c-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.7 2.7 4.2 3.7 2 .8 2.4.7 2.9.6.4 0 1.4-.5 1.6-1.1.2-.5.2-1 .1-1.1 0-.1-.2-.2-.5-.3z" /></svg>
      </a>
      <button class="rail-btn" :aria-label="s('global.backToTop', 'Back to top')" @click="toTop">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 15l6-6 6 6" /></svg>
      </button>
    </div>

    <div class="inq-dock" :class="{ open: inquiryOpen }">
      <button class="float-cta" :aria-expanded="inquiryOpen" @click="toggle">
        <span>{{ panelTitle }}</span>
        <svg class="cta-chev" :class="{ down: inquiryOpen }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6" /></svg>
      </button>
      <div v-show="inquiryOpen" class="inq-panel" role="dialog" :aria-label="panelTitle">
        <div class="inq-body">
          <form class="inq-form" :class="{ focused }" @submit.prevent="submit" @focusin="focused = true" @focusout="onFocusOut">
            <p v-if="success" class="inq-ok">{{ s('global.inquiry.success', 'Thank you! We will contact you shortly.') }}</p>
            <template v-else>
              <input v-model="form.name" class="req" type="text" required :placeholder="s('global.inquiry.name.ph', '* Name')" />
              <input v-model="form.email" class="req" type="email" required :placeholder="s('global.inquiry.email.ph', '* Email (We reply within 24 hours)')" />
              <input v-model="form.contact" type="text" :placeholder="contactPlaceholder" />
              <select v-model="form.country" :aria-label="s('global.inquiry.country.label', 'Country')">
                <option value="">{{ countryPlaceholder }}</option>
                <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
              </select>
              <input v-model="form.company" type="text" :placeholder="s('global.inquiry.company.ph', 'Company Name')" />
              <textarea v-model="form.message" class="req" rows="4" required :placeholder="s('global.inquiry.message.ph', '* Your question (for a specific product so that we can reply accurately in the first time)')"></textarea>
              <p v-if="error" class="inq-err">{{ error }}</p>
              <button type="submit" class="inq-submit" :disabled="submitting">
                <span>{{ submitting ? s('global.inquiry.sending', 'Sending...') : s('global.inquiry.submit', 'Send') }}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
              </button>
            </template>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { api } from '../api'
import { getDeviceSource } from '../utils/device'
import { useInquiry } from '../composables/useInquiry'
import { COUNTRY_OPTIONS_KEY, parseCountryOptions } from '../constants/countries'

const { inquiryOpen, openInquiry, closeInquiry } = useInquiry()
const settings = ref<Record<string, string>>({})
const s = (key: string, fallback: string) => settings.value[key] || fallback

const panelTitle = computed(() => s('global.inquiry.title', s('global.header.leaveMessage', 'Leave Your Message')))
const contactPlaceholder = computed(() => s('global.inquiry.contact.ph', 'Phone / WhatsApp / WeChat (Very important)'))
const countryPlaceholder = computed(() => s('global.inquiry.country.ph', 'Country (optional)'))
const countries = computed(() => parseCountryOptions(settings.value[COUNTRY_OPTIONS_KEY]))

const email = computed(() => settings.value['company.email'] || settings.value['global.footer.email'] || 'sales@yqwiremesh.com')
const phone = computed(() => settings.value['company.phone'] || '')
const wa = computed(() => {
  const digits = phone.value.replace(/[^\d]/g, '')
  return digits ? 'https://wa.me/' + digits : ''
})

const form = reactive({ name: '', email: '', contact: '', country: '', company: '', message: '' })
const submitting = ref(false)
const success = ref(false)
const error = ref('')
const focused = ref(false)

function resetForm() {
  form.name = ''
  form.email = ''
  form.contact = ''
  form.country = ''
  form.company = ''
  form.message = ''
}

function onFocusOut(e: FocusEvent) {
  const next = e.relatedTarget as HTMLElement | null
  if (!next || !(e.currentTarget as HTMLElement).contains(next)) focused.value = false
}

function toggle() {
  if (inquiryOpen.value) closeInquiry()
  else openInquiry()
}

async function submit() {
  submitting.value = true
  success.value = false
  error.value = ''
  try {
    await api.inquiries.publicSubmit({
      name: form.name,
      email: form.email,
      phone: form.contact,
      country: form.country,
      company: form.company,
      message: form.message,
      source: getDeviceSource()
    })
    success.value = true
    resetForm()
  } catch (e: any) {
    error.value = e.message || s('global.inquiry.error', 'Failed to submit. Please try again.')
  } finally {
    submitting.value = false
  }
}

function toTop() {
  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && inquiryOpen.value) closeInquiry()
}

watch(inquiryOpen, (v) => {
  if (v) success.value = false
  else focused.value = false
})

onMounted(async () => {
  document.addEventListener('keydown', onKeyDown)
  try {
    settings.value = await api.settings.publicGet()
  } catch {
    settings.value = {}
  }
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped>
.yq-float { pointer-events: none; }
.float-rail { position: fixed; right: 14px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 8px; z-index: 900; pointer-events: auto; transition: opacity .25s ease, visibility .25s ease; }
.yq-float.panel-open .float-rail { opacity: 0; visibility: hidden; pointer-events: none; }
.rail-btn { width: 40px; height: 40px; border-radius: 50%; background: var(--color-primary); color: #fff; display: flex; align-items: center; justify-content: center; border: 0; cursor: pointer; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15); text-decoration: none; }
.rail-btn svg { width: 20px; height: 20px; }
.rail-btn:hover { background: var(--color-primary-deep); }

.inq-dock { position: fixed; right: 20px; bottom: 0; z-index: 900; display: flex; flex-direction: column; align-items: stretch; pointer-events: auto; }
.float-cta { order: 1; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 340px; height: 46px; padding: 0 20px; background: var(--color-primary); color: #fff; border: 0; border-radius: 6px 6px 0 0; font-size: 15px; line-height: 1; cursor: pointer; transition: background .3s ease; }
.float-cta:hover { background: #0077b3; }
.cta-chev { width: 18px; height: 18px; flex: none; transition: transform .3s ease; }
.cta-chev.down { transform: rotate(180deg); }

.inq-panel { order: 2; width: 340px; background: #fff; border: 1px solid var(--color-primary); border-top: 0; border-bottom: 0; box-shadow: 0 -2px 18px rgba(0, 0, 0, .16); display: flex; flex-direction: column; max-height: min(640px, 78vh); overflow: hidden; transition: max-height .32s cubic-bezier(.22, .61, .36, 1), opacity .24s ease; }
.inq-dock:not(.open) .inq-panel { max-height: 0; opacity: 0; border-bottom: 0; }
.inq-body { padding: 20px 20px 18px; overflow-y: auto; }
.inq-form { display: flex; flex-direction: column; gap: 10px; margin: 0; }
.inq-form input,
.inq-form textarea,
.inq-form select { width: 100%; height: 39px; padding: 0 13px; border: 1px solid #e5e5e5; border-radius: 25px; background: #fff; color: #333; font-size: 12px; font-family: inherit; box-sizing: border-box; outline: none; transition: border-color .2s ease; }
.inq-form textarea { height: 95px; padding: 10px 15px; line-height: 1.45; resize: none; }
.inq-form select { padding-right: 34px; appearance: none; background-image: linear-gradient(45deg, transparent 50%, #999 50%), linear-gradient(135deg, #999 50%, transparent 50%); background-position: calc(100% - 18px) 17px, calc(100% - 13px) 17px; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; }
.inq-form input::placeholder,
.inq-form textarea::placeholder { color: #999; }
.inq-form input:focus,
.inq-form textarea:focus,
.inq-form select:focus { border-color: var(--color-primary); }
.inq-form.focused input.req:placeholder-shown,
.inq-form.focused textarea.req:placeholder-shown { border-color: #e60012; }
.inq-submit { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 34px; margin-top: 4px; border: 0; border-radius: 25px; background: #86c953; color: #fff; font-size: 13px; cursor: pointer; transition: background .3s ease; }
.inq-submit svg { width: 16px; height: 16px; transition: transform .3s ease; }
.inq-submit:hover { background: #74b545; }
.inq-submit:hover svg { transform: translateX(4px); }
.inq-submit:disabled { opacity: .7; cursor: default; }
.inq-ok { color: #1a7f37; font-size: 13px; margin: 8px 0; }
.inq-err { color: #c62828; font-size: 13px; margin: 0; }

@media (max-width: 560px) {
  .float-rail { right: 8px; }
  .inq-dock { right: 0; left: 0; }
  .float-cta { width: 100%; border-radius: 0; height: 48px; font-size: 15px; }
  .inq-panel { width: 100%; max-height: 82vh; }
}
</style>
