<template>
  <section class="subscribe-band">
    <div class="subscribe-inner">
      <div class="socials" aria-label="Social media">
        <a
          v-for="item in socials"
          :key="item.key"
          :href="item.url"
          target="_blank"
          rel="noopener"
          class="social-link"
          :aria-label="item.label"
        >{{ item.short }}</a>
      </div>
      <div class="subscribe-copy">
        <h2>{{ title }}</h2>
        <p>{{ subtitle }}</p>
        <RouterLink :to="ctaUrl" class="subscribe-cta">{{ ctaText }}</RouterLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'

const settings = ref<Record<string, string>>({})

const s = (key: string, fallback: string) => settings.value[key] || fallback
const title = computed(() => s('home.subscribe.title', 'Subscribe to Our Newsletter'))
const subtitle = computed(() => s('home.subscribe.subtitle', 'Product news, project cases and export updates from our factory.'))
const ctaText = computed(() => s('home.subscribe.ctaText', 'Contact Us'))
const ctaUrl = computed(() => s('home.subscribe.ctaUrl', '/contact'))

const socials = computed(() => {
  const items = [
    { key: 'facebook', label: 'Facebook', short: 'f', enabled: s('home.social.facebook.enabled', 'true'), url: s('home.social.facebook.url', 'https://www.facebook.com/') },
    { key: 'tiktok', label: 'TikTok', short: '♪', enabled: s('home.social.tiktok.enabled', 'true'), url: s('home.social.tiktok.url', 'https://www.tiktok.com/') },
    { key: 'youtube', label: 'YouTube', short: '▶', enabled: s('home.social.youtube.enabled', 'true'), url: s('home.social.youtube.url', 'https://www.youtube.com/') },
    { key: 'x', label: 'X', short: 'X', enabled: s('home.social.x.enabled', 'false'), url: s('home.social.x.url', '') },
    { key: 'instagram', label: 'Instagram', short: '◎', enabled: s('home.social.instagram.enabled', 'false'), url: s('home.social.instagram.url', '') },
    { key: 'linkedin', label: 'LinkedIn', short: 'in', enabled: s('home.social.linkedin.enabled', 'false'), url: s('home.social.linkedin.url', '') },
  ]
  return items.filter((item) => item.enabled === 'true' && item.url)
})

onMounted(async () => {
  try {
    settings.value = await api.settings.publicGet()
  } catch {
    settings.value = {}
  }
})
</script>

<style scoped>
.subscribe-band { background: linear-gradient(110deg, #00a2e9 0%, #0580ef 55%, #006ad0 100%); color: #fff; }
.subscribe-inner { max-width: var(--yq-container); margin: 0 auto; padding: 34px 24px; display: flex; align-items: center; justify-content: space-between; gap: 28px; }
.socials { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.social-link { width: 36px; height: 36px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, .65); color: #fff; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; font-size: 15px; font-weight: 700; }
.social-link:hover { background: #fff; color: #00a2e9; }
.subscribe-copy { display: flex; align-items: center; justify-content: flex-end; gap: 22px; flex: 1; }
.subscribe-copy h2 { font-size: 24px; line-height: 1.25; margin: 0; color: #fff; font-weight: 700; }
.subscribe-copy p { font-size: 14px; line-height: 1.5; margin: 0; color: rgba(255, 255, 255, .82); }
.subscribe-cta { display: inline-flex; align-items: center; justify-content: center; min-width: 150px; height: 42px; padding: 0 22px; background: #fff; color: #00a2e9; text-decoration: none; font-size: 14px; font-weight: 600; white-space: nowrap; }
.subscribe-cta:hover { background: #002856; color: #fff; }
@media (max-width: 900px) {
  .subscribe-inner { flex-direction: column; align-items: flex-start; }
  .subscribe-copy { flex-direction: column; align-items: flex-start; gap: 10px; }
}
@media (max-width: 560px) {
  .subscribe-inner { padding: 26px 16px; }
  .subscribe-copy h2 { font-size: 20px; }
}
</style>
