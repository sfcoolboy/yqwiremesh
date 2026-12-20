<template>
  <header class="yq-header" :class="{ 'is-scrolled': scrolled }">
    <div class="util-bar">
      <div class="util-inner">
        <button class="burger" :aria-expanded="drawerOpen" aria-label="Open menu" @click="toggleDrawer">
          <span class="bar" /><span class="bar" /><span class="bar" />
        </button>
        <div class="util-right">
          <a :href="'mailto:' + email" class="util-ic" aria-label="Email us">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="1" /><path d="M3 7l9 6 9-6" /></svg>
          </a>
          <a v-if="phone" :href="'tel:' + phone.replace(/\s+/g, '')" class="util-ic" aria-label="Call us">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5c0-1 1-2 2-1l3 2-2 3a12 12 0 006 6l3-2 2 3c1 1 0 2-1 2A16 16 0 014 5z" /></svg>
          </a>
          <RouterLink to="/products" class="util-ic" aria-label="Search products">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
          </RouterLink>
          <RouterLink to="/" class="util-ic" aria-label="Home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>
          </RouterLink>
        </div>
      </div>
    </div>

    <div class="logo-row">
      <div class="logo-row-inner">
        <RouterLink to="/" class="logo" @click="drawerOpen = false">
          <img v-if="logoUrl" :src="logoUrl" alt="YQ Wire Mesh" class="logo-img" />
          <span v-else class="logo-mark">YQ<span class="logo-sub">Wire Mesh</span></span>
        </RouterLink>

        <nav class="main-nav" aria-label="Primary">
          <RouterLink to="/">{{ s('global.header.nav.home', 'Home') }}</RouterLink>
          <div class="nav-item has-drop">
            <RouterLink to="/products" class="nav-drop-trigger" aria-haspopup="true">
              {{ s('global.header.nav.products', 'Products') }}<span class="caret" aria-hidden="true"><i class="chev chev-up" /><i class="chev chev-down" /></span>
            </RouterLink>
            <div class="nav-drop">
              <RouterLink to="/products" class="drop-all">{{ s('global.footer.allProducts', 'All Products') }}</RouterLink>
              <div v-for="c in productCats" :key="c.id" class="drop-group">
                <RouterLink :to="`/products/${c.slug}`" class="drop-parent">{{ c.nameEn }}</RouterLink>
                <RouterLink
                  v-for="child in (c.children || [])"
                  :key="child.id"
                  :to="`/products/${child.slug}`"
                  class="drop-child"
                >{{ child.nameEn }}</RouterLink>
              </div>
            </div>
          </div>
          <RouterLink to="/factory">{{ s('global.header.nav.factory', 'Factory') }}</RouterLink>
          <RouterLink to="/news">{{ s('global.header.nav.news', 'News') }}</RouterLink>
          <RouterLink to="/about">{{ s('global.header.nav.about', 'About') }}</RouterLink>
          <RouterLink to="/about#contact">{{ s('global.header.nav.contact', 'Contact') }}</RouterLink>
        </nav>

        <button class="yq-btn yq-btn-primary head-cta" @click="openInquiry">{{ s('global.header.leaveMessage', 'Leave Your Message') }}</button>
      </div>
    </div>
  </header>

  <div v-if="drawerOpen" class="drawer-mask" @click="closeDrawer" />
  <aside class="drawer" :class="{ open: drawerOpen }" :aria-hidden="drawerOpen ? 'false' : 'true'" aria-label="Site navigation">
    <div class="drawer-head">
      <span class="drawer-title">{{ s('global.header.menu', 'Menu') }}</span>
      <button class="drawer-close" aria-label="Close menu" @click="closeDrawer">×</button>
    </div>
    <nav class="drawer-nav">
      <RouterLink to="/" @click="closeDrawer">{{ s('global.header.nav.home', 'Home') }}</RouterLink>
      <RouterLink to="/products" @click="closeDrawer">{{ s('global.header.nav.products', 'Products') }}</RouterLink>
      <div v-if="productCats.length" class="drawer-sub">
        <RouterLink v-for="c in productCats" :key="c.id" :to="`/products/${c.slug}`" @click="closeDrawer">{{ c.nameEn }}</RouterLink>
      </div>
      <RouterLink to="/factory" @click="closeDrawer">{{ s('global.header.nav.factory', 'Factory') }}</RouterLink>
      <RouterLink to="/news" @click="closeDrawer">{{ s('global.header.nav.news', 'News') }}</RouterLink>
      <RouterLink to="/about" @click="closeDrawer">{{ s('global.header.nav.about', 'About') }}</RouterLink>
      <RouterLink to="/about#contact" @click="closeDrawer">{{ s('global.header.nav.contact', 'Contact') }}</RouterLink>
    </nav>
    <div class="drawer-foot">
      <button class="yq-btn yq-btn-primary drawer-cta" @click="openInquiryInDrawer">{{ s('global.header.leaveMessage', 'Leave Your Message') }}</button>
      <a v-if="email" :href="'mailto:' + email">{{ email }}</a>
      <a v-if="phone" :href="'tel:' + phone.replace(/\s+/g, '')">{{ phone }}</a>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'
import { useInquiry } from '../composables/useInquiry'

const drawerOpen = ref(false)
const logoUrl = ref('')
const scrolled = ref(false)
const settings = ref<Record<string, string>>({})
const productCats = ref<any[]>([])
const { openInquiry } = useInquiry()

const email = computed(() => settings.value['company.email'] || settings.value['global.footer.email'] || 'sales@yqwiremesh.com')
const phone = computed(() => settings.value['company.phone'] || '')
const s = (key: string, fallback: string) => settings.value[key] || fallback

function toggleDrawer() {
  drawerOpen.value = !drawerOpen.value
}
function closeDrawer() {
  drawerOpen.value = false
}
function openInquiryInDrawer() {
  closeDrawer()
  openInquiry()
}
function onScroll() {
  scrolled.value = window.scrollY > 10
}
function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeDrawer()
}

watch(drawerOpen, (v) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = v ? 'hidden' : ''
})

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('keydown', onKeyDown)
})
onMounted(async () => {
  try { settings.value = await api.settings.publicGet() } catch { settings.value = {} }
})
onMounted(async () => {
  try { const l = await api.factoryImages.listByType('logo'); if (l.length) logoUrl.value = l[0].imageUrl } catch {}
})
onMounted(async () => {
  try { const t = await api.categories.tree(); productCats.value = (t || []).filter((c: any) => !c.parentId) } catch { productCats.value = [] }
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('keydown', onKeyDown)
  if (typeof document !== 'undefined') document.body.style.overflow = ''
})
</script>

<style scoped>
.yq-header { position: sticky; top: 0; z-index: 100; background: #fff; }
.yq-header.is-scrolled { box-shadow: 0 1px 8px rgba(0, 0, 0, 0.08); }
.util-bar { background: #1a1a1a; color: #fff; height: 40px; }
.util-inner { max-width: var(--yq-container); margin: 0 auto; padding: 0 24px; height: 40px; display: flex; align-items: center; justify-content: space-between; }
.burger { display: none; flex-direction: column; gap: 4px; width: 26px; height: 20px; justify-content: center; background: none; border: 0; cursor: pointer; padding: 0; }
.burger .bar { display: block; width: 22px; height: 2px; background: #fff; }
.util-right { display: flex; align-items: center; gap: 16px; margin-left: auto; }
.util-ic { width: 20px; height: 20px; color: #fff; display: inline-flex; align-items: center; justify-content: center; }
.util-ic svg { width: 18px; height: 18px; }
.util-ic:hover { color: var(--color-primary-light); }
.logo-row { background: #fff; border-bottom: 1px solid var(--color-border); }
.logo-row-inner { max-width: var(--yq-container); margin: 0 auto; padding: 0 24px; min-height: 80px; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 20px; }
.logo { display: inline-flex; align-items: center; gap: 10px; justify-self: start; text-decoration: none; }
.logo-img { height: 48px; width: auto; object-fit: contain; }
.logo-mark { font-family: var(--font-display); font-weight: 700; font-size: 24px; color: var(--color-primary-deep); display: inline-flex; align-items: baseline; gap: 6px; }
.logo-mark .logo-sub { font-size: 15px; color: var(--color-text-heading); font-weight: 600; }
.head-cta { justify-self: end; padding: 10px 18px; font-size: 12px; white-space: nowrap; }

/* 桌面主导航 + 悬停下拉 */
.main-nav { display: flex; align-items: center; justify-content: center; gap: 26px; }
.main-nav > a, .nav-drop-trigger { position: relative; display: inline-flex; align-items: center; gap: 4px; font-size: 16px; color: var(--color-text-heading); text-decoration: none; padding: 29px 0; }
.main-nav > a:hover, .nav-drop-trigger:hover { color: var(--color-primary); }
.nav-item.has-drop { position: relative; }
.caret { position: relative; width: 10px; height: 14px; display: inline-block; margin-left: 2px; transition: transform 0.28s ease; }
.chev { position: absolute; left: 50%; width: 6px; height: 6px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; }
.chev-up { top: 1px; transform: translateX(-50%) rotate(-135deg); }
.chev-down { bottom: 1px; transform: translateX(-50%) rotate(45deg); }
.nav-drop-trigger:hover .caret, .has-drop:hover .caret, .has-drop:focus-within .caret { transform: rotate(180deg); }
.nav-drop { position: absolute; top: 100%; left: 50%; transform: translateX(-50%) translateY(10px); min-width: 230px; max-width: 320px; background: #fff; border: 1px solid var(--color-border); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1); padding: 10px 0; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 0.26s ease, transform 0.26s cubic-bezier(0.22, 0.61, 0.36, 1), visibility 0.26s; z-index: 120; }
.has-drop:hover .nav-drop, .has-drop:focus-within .nav-drop { opacity: 1; visibility: visible; pointer-events: auto; transform: translateX(-50%) translateY(0); }
.nav-drop a { display: block; padding: 7px 18px; font-size: 14px; color: var(--color-text); text-decoration: none; }
.nav-drop a:hover { color: var(--color-primary); background: var(--color-bg-subtle); }
.nav-drop .drop-all { font-weight: 700; color: var(--color-primary-deep); }
.drop-group { border-top: 1px solid var(--color-bg-subtle); margin-top: 4px; padding-top: 4px; }
.drop-parent { font-weight: 700; }
.drop-child { padding-left: 30px !important; font-size: 13px !important; color: var(--color-text-muted) !important; }

@media (max-width: 900px) {
  .burger { display: flex; }
  .main-nav { display: none; }
  .logo-row-inner { grid-template-columns: 1fr auto; }
  .logo { justify-self: start; }
}
@media (max-width: 560px) { .head-cta { padding: 8px 12px; font-size: 11px; } .logo-mark { font-size: 20px; } }
.drawer-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 1090; }
.drawer { position: fixed; top: 0; left: 0; bottom: 0; width: 300px; max-width: 84vw; background: #fff; z-index: 1100; transform: translateX(-100%); transition: transform 0.25s ease; display: flex; flex-direction: column; }
.drawer.open { transform: translateX(0); }
.drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--color-border); }
.drawer-title { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-text-muted); }
.drawer-close { border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: #333; }
.drawer-nav { display: flex; flex-direction: column; padding: 8px 0; overflow-y: auto; flex: 1; }
.drawer-nav > a { padding: 14px 20px; font-size: 15px; color: var(--color-text); text-decoration: none; border-bottom: 1px solid var(--color-bg-subtle); }
.drawer-nav > a:hover { color: var(--color-primary); }
.drawer-sub { display: flex; flex-direction: column; padding: 4px 0 4px 20px; background: var(--color-bg-subtle); }
.drawer-sub a { padding: 8px 16px; font-size: 14px; color: var(--color-text-muted); text-decoration: none; }
.drawer-sub a:hover { color: var(--color-primary); }
.drawer-foot { padding: 16px 20px calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid var(--color-border); display: flex; flex-direction: column; gap: 10px; }
.drawer-cta { width: 100%; text-transform: none; letter-spacing: 0; }
.drawer-foot a { font-size: 13px; color: var(--color-text-muted); text-decoration: none; }
.drawer-foot a:hover { color: var(--color-primary); }
</style>
