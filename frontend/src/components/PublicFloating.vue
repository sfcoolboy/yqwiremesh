<template>
  <div class="yq-float">
    <!-- 右侧竖排 rail -->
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

    <!-- 右下角询单按钮 -->
    <button class="float-cta" @click="openInquiry">{{ s('global.floating.cta', 'Leave Your Message') }}</button>

    <!-- 询单弹窗 -->
    <div v-if="inquiryOpen" class="inq-mask" @click.self="closeInquiry">
      <div class="inq-panel" role="dialog" aria-modal="true" aria-label="Leave your message">
        <button class="inq-close" aria-label="Close" @click="closeInquiry">×</button>
        <h3 class="inq-title">{{ s('global.inquiry.title', 'Leave Your Message') }}</h3>
        <p class="inq-desc">{{ s('global.inquiry.desc', "Tell us your requirements and we'll reply within 24 hours.") }}</p>
        <form class="inq-form" @submit.prevent="submit">
          <input v-model="form.name" type="text" :placeholder="s('global.inquiry.name.ph', 'Your name *')" required />
          <input v-model="form.company" type="text" :placeholder="s('global.inquiry.company.ph', 'Company')" />
          <input v-model="form.email" type="email" :placeholder="s('global.inquiry.email.ph', 'Email *')" required />
          <input v-model="form.phone" type="text" :placeholder="s('global.inquiry.phone.ph', 'Phone')" />
          <input v-model="form.whatsapp" type="text" :placeholder="s('global.inquiry.whatsapp.ph', 'WhatsApp')" />
          <input v-model="form.wechat" type="text" :placeholder="s('global.inquiry.wechat.ph', 'WeChat')" />
          <textarea v-model="form.message" rows="4" :placeholder="s('global.inquiry.message.ph', 'Specifications, quantity, standard, lead time *')" required></textarea>
          <p v-if="success" class="inq-ok">{{ s('global.inquiry.success', 'Thank you! We will contact you shortly.') }}</p>
          <p v-if="error" class="inq-err">{{ error }}</p>
          <button type="submit" class="yq-btn yq-btn-primary inq-submit" :disabled="submitting">
            {{ submitting ? s('global.inquiry.sending', 'Sending...') : s('global.inquiry.submit', 'Submit') }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { api } from '../api'
import { getDeviceSource } from '../utils/device'
import { useInquiry } from '../composables/useInquiry'

const { inquiryOpen, openInquiry, closeInquiry } = useInquiry()
const settings = ref<Record<string, string>>({})
const s = (key: string, fallback: string) => settings.value[key] || fallback

const email = computed(() => settings.value['company.email'] || settings.value['global.footer.email'] || 'sales@yqwiremesh.com')
const phone = computed(() => settings.value['company.phone'] || '')
const wa = computed(() => {
  const digits = phone.value.replace(/[^\d]/g, '')
  return digits ? 'https://wa.me/' + digits : ''
})

const form = reactive({ name: '', company: '', email: '', phone: '', whatsapp: '', wechat: '', message: '' })
const submitting = ref(false)
const success = ref(false)
const error = ref('')

function resetForm() {
  form.name = ''
  form.company = ''
  form.email = ''
  form.phone = ''
  form.whatsapp = ''
  form.wechat = ''
  form.message = ''
}

async function submit() {
  submitting.value = true
  success.value = false
  error.value = ''
  try {
    await api.inquiries.publicSubmit({ ...form, source: getDeviceSource() })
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
  if (typeof document === 'undefined') return
  document.body.style.overflow = v ? 'hidden' : ''
  if (v) success.value = false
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
  if (typeof document !== 'undefined') document.body.style.overflow = ''
})
</script>

<style scoped>
.yq-float { pointer-events: none; }
.float-rail { position: fixed; right: 14px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 8px; z-index: 900; pointer-events: auto; }
.rail-btn { width: 40px; height: 40px; border-radius: 50%; background: var(--color-primary); color: #fff; display: flex; align-items: center; justify-content: center; border: 0; cursor: pointer; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15); text-decoration: none; }
.rail-btn svg { width: 20px; height: 20px; }
.rail-btn:hover { background: var(--color-primary-deep); }
.float-cta { position: fixed; right: 0; bottom: 0; z-index: 900; pointer-events: auto; background: var(--color-primary); color: #fff; border: 0; border-radius: 0; padding: 14px 26px; font-size: 15px; font-weight: 600; cursor: pointer; box-shadow: 0 -2px 10px rgba(0, 0, 0, .12); }
.float-cta:hover { background: var(--color-primary-deep); }
.inq-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45); z-index: 1000; display: flex; align-items: flex-end; justify-content: flex-end; pointer-events: auto; }
.inq-panel { background: #fff; width: 100%; max-width: 100%; max-height: 86vh; overflow: auto; padding: 28px 24px calc(24px + env(safe-area-inset-bottom)); position: relative; border-radius: 0; box-sizing: border-box; }
.inq-title, .inq-desc, .inq-form { width: 1100px; max-width: 100%; margin-left: auto; margin-right: auto; }
@media (max-width: 767px) { .inq-panel { max-height: 90vh; padding: 22px 16px calc(20px + env(safe-area-inset-bottom)); } }
.inq-close { position: absolute; top: 10px; right: 12px; border: 0; background: none; font-size: 24px; line-height: 1; cursor: pointer; color: #666; }
.inq-title { font-size: 20px; font-weight: 700; margin-bottom: 4px; color: var(--color-text-heading); }
.inq-desc { font-size: 13px; color: var(--color-text-muted); margin-bottom: 16px; }
.inq-form { display: flex; flex-direction: column; gap: 12px; }
.inq-form input, .inq-form textarea { border: 1px solid var(--color-border); background: #fff; padding: 10px 12px; font-size: 14px; border-radius: 0; font-family: inherit; }
.inq-form input:focus, .inq-form textarea:focus { outline: none; border-color: var(--color-primary); }
.inq-submit { width: 100%; }
.inq-ok { color: #1a7f37; font-size: 13px; }
.inq-err { color: #c62828; font-size: 13px; }
@media (max-width: 560px) { .float-rail { right: 8px; } .float-cta { right: 10px; padding: 10px 16px; font-size: 13px; } }
</style>

