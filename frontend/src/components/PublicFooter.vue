<template>
  <footer class="yq-footer">
    <PublicSubscribe />
    <div class="footer-inner">
      <div class="footer-col">
        <h4>{{ s('global.footer.products.title', 'Products') }}</h4>
        <RouterLink v-for="cat in productCats" :key="cat.id" :to="`/products/${cat.slug}`">{{ cat.nameEn }}</RouterLink>
        <RouterLink v-if="!productCats.length" to="/products">{{ s('global.footer.allProducts', 'All Products') }}</RouterLink>
        <RouterLink v-else to="/products">{{ s('global.footer.allProducts', 'All Products') }}</RouterLink>
      </div>

      <div class="footer-col">
        <h4>{{ s('global.footer.company.title', 'Company') }}</h4>
        <RouterLink to="/">{{ s('global.header.nav.home', 'Home') }}</RouterLink>
        <RouterLink to="/about">{{ s('global.header.nav.about', 'About Us') }}</RouterLink>
        <RouterLink to="/factory">{{ s('global.header.nav.factory', 'Factory') }}</RouterLink>
        <RouterLink to="/news">{{ s('global.header.nav.news', 'News') }}</RouterLink>
      </div>

      <div class="footer-col">
        <h4>{{ s('global.footer.services.title', 'Services') }}</h4>
        <RouterLink to="/factory">{{ s('global.footer.services.quality', 'Quality Control') }}</RouterLink>
        <RouterLink to="/about">{{ s('global.footer.services.oem', 'OEM / ODM Support') }}</RouterLink>
        <RouterLink to="/factory">{{ s('global.footer.services.cert', 'Certifications') }}</RouterLink>
        <RouterLink to="/contact">{{ s('global.footer.services.contact', 'Contact Us') }}</RouterLink>
      </div>

      <div class="footer-col">
        <h4>{{ s('global.footer.contact.title', 'Contact') }}</h4>
        <span v-if="addressLines.length" class="footer-address">{{ addressLines[0] }}<br v-if="addressLines[1]" />{{ addressLines[1] }}</span>
        <a v-if="phone" :href="'tel:' + phone.replace(/\s+/g, '')">{{ s('global.footer.tel', 'Tel') }}: {{ phone }}</a>
        <a :href="'mailto:' + email">{{ s('global.footer.emailLabel', 'Email') }}: {{ email }}</a>
      </div>
    </div>
    <div class="footer-bottom">© {{ year }} {{ companyName }} · {{ s('global.footer.copyright', 'All rights reserved.') }}</div>
  </footer>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'
import PublicSubscribe from './PublicSubscribe.vue'

const settings = ref<Record<string, string>>({})
const categories = ref<any[]>([])
const year = new Date().getFullYear()

const addressLines = computed(() => {
  const full = (settings.value['company.address'] || 'No. 229, Chengnan Industrial Park, Anping County, Hebei, China').trim()
  const marker = ', Anping County'
  const idx = full.indexOf(marker)
  if (idx > 0) return [full.slice(0, idx + 1), full.slice(idx + 2)]
  return [full]
})
const phone = computed(() => settings.value['company.phone'] || '')
const email = computed(() => settings.value['company.email'] || settings.value['global.footer.email'] || 'sales@yqwiremesh.com')
const companyName = computed(() => settings.value['company.name'] || "Anping Yuanquan Metals Int'l Co., Ltd.")
const productCats = computed(() => categories.value.filter((c: any) => !c.parentId))
const s = (key: string, fallback: string) => settings.value[key] || fallback

onMounted(async () => {
  try { settings.value = await api.settings.publicGet() } catch { settings.value = {} }
  try { categories.value = await api.categories.tree() } catch { categories.value = [] }
})
</script>

<style scoped>
.yq-footer { background: #fff; border-top: 1px solid var(--color-border); color: var(--color-text); }
.footer-inner { width: 1464px; max-width: 100%; margin: 0 auto; padding: 98px 0 92px; display: grid; grid-template-columns: 1fr 1fr 1fr 1.3fr; box-sizing: border-box; }
.footer-col { padding: 0 40px; border-left: 1px solid #e5e5e5; }
.footer-col:first-child { border-left: 0; padding-left: 0; }
.footer-col h4 { font-size: 21px; line-height: 27px; font-weight: 600; color: #000; margin: 0 0 5px; text-transform: capitalize; }
.footer-col a, .footer-col span { display: block; font-size: 16px; line-height: 36px; color: #282828; padding: 0; text-decoration: none; word-break: break-word; }
.footer-col a:hover { color: #ff9055; }
.footer-bottom { border-top: 1px solid #b9b9b9; text-align: center; font-size: 14px; color: #282828; padding: 18px 24px; }
@media (max-width: 1680px) { .footer-inner { width: 1300px; } }
@media (max-width: 1440px) { .footer-inner { width: 1200px; } }
@media (max-width: 1280px) { .footer-inner { width: 98%; } }
@media (max-width: 1200px) { .footer-inner { padding: 50px 0 40px; } }
@media (max-width: 900px) {
  .footer-inner { grid-template-columns: 1fr 1fr; row-gap: 24px; padding: 40px 20px 30px; }
  .footer-col { border-left: 0; padding: 0; }
}
@media (max-width: 560px) {
  .footer-inner { grid-template-columns: 1fr; }
}
</style>
