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
          <RouterLink to="/" class="util-ic" aria-label="Home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>
          </RouterLink>
        </div>
      </div>
    </div>

    <div class="logo-row" @mouseleave="scheduleClose">
      <div class="logo-row-inner">
        <RouterLink to="/" class="logo" aria-label="YQ Wire Mesh home" @click="closePanels">
          <img v-if="logoUrl" :src="logoUrl" :alt="brandText" class="logo-img" />
          <span v-if="logoUrl" class="brand-text">{{ brandText }}</span>
          <span v-else class="logo-mark">{{ brandText }}</span>
        </RouterLink>

        <nav class="main-nav" aria-label="Primary">
          <div
            v-for="menu in navMenus"
            :key="menu.id"
            class="nav-item"
            :class="{ 'has-panel': !!menu.categories || (menu.children && menu.children.length) }"
            @mouseenter="openMenu(menu)"
            @mouseleave="scheduleClose"
            @focusin="openMenu(menu)"
            @focusout="scheduleClose"
          >
            <RouterLink
              :to="menu.path || '/'"
              class="nav-link"
              :class="{ active: isActive(menu), 'is-open': panelOpenId === menu.id, 'is-clicking': clickingId === menu.id }"
              :aria-expanded="hasPanel(menu) ? panelOpenId === menu.id : undefined"
              @click="handleNavClick($event, menu)"
            >
              {{ menu.label }}
              <svg v-if="hasPanel(menu)" class="nav-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M4.5 7.5 10 13l5.5-5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </RouterLink>

            <div
              v-if="panelOpenId === menu.id && (menu.categories || (menu.children && menu.children.length))"
              class="mega-panel"
              :class="{ 'is-links': menu.itemType !== 'GROUP' }"
              @mouseenter="cancelClose"
              @mouseleave="scheduleClose"
            >
              <div
                v-if="menu.itemType === 'GROUP'"
                class="mega-inner mega-inner--products"
              >
                <div v-if="menu.categories && menu.categories.length" class="mega-grid">
                  <div v-for="category in menu.categories" :key="category.id" class="mega-col">
                    <RouterLink :to="`/products/${category.slug}`" class="mega-cat" @click="closePanels">
                      <NavIcon :name="groupIcon(menu.groupSlug)" class="mega-icon" />
                      <span>{{ category.name }}</span>
                    </RouterLink>
                    <RouterLink
                      v-for="product in category.products"
                      :key="product.id"
                      :to="`/products/${product.categorySlug || category.slug}/${product.slug}`"
                      class="mega-product"
                      @click="closePanels"
                    >{{ product.name }}</RouterLink>
                  </div>
                </div>
                <div v-else class="mega-empty">{{ s('navigation.empty', 'Products coming soon.') }}</div>
                <p v-if="menu.panelNote" class="mega-note">{{ menu.panelNote }}</p>
              </div>

              <div v-else class="mega-inner mega-inner--links">
                <RouterLink
                  v-for="child in menu.children"
                  :key="child.id"
                  :to="child.path || '/'"
                  class="mega-link"
                  @click="closePanels"
                >
                  <NavIcon :name="child.icon" class="mega-link-icon" />
                  <span>{{ child.label }}</span>
                </RouterLink>
              </div>
            </div>
          </div>
        </nav>

        <RouterLink :to="ctaUrl" class="yq-btn yq-btn-primary head-cta">{{ s('global.header.cta', 'Contact Us') }}</RouterLink>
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
      <div v-for="menu in navMenus" :key="menu.id" class="drawer-group">
        <RouterLink :to="menu.path || '/'" class="drawer-top" @click="closeDrawer">{{ menu.label }}</RouterLink>
        <div v-if="menu.categories && menu.categories.length" class="drawer-sub">
          <div v-for="category in menu.categories" :key="category.id" class="drawer-cat">
            <RouterLink :to="`/products/${category.slug}`" class="drawer-cat-title" @click="closeDrawer">{{ category.name }}</RouterLink>
            <RouterLink
              v-for="product in category.products"
              :key="product.id"
              :to="`/products/${product.categorySlug || category.slug}/${product.slug}`"
              class="drawer-product"
              @click="closeDrawer"
            >{{ product.name }}</RouterLink>
          </div>
        </div>
        <div v-else-if="menu.children && menu.children.length" class="drawer-sub">
          <RouterLink
            v-for="child in menu.children"
            :key="child.id"
            :to="child.path || '/'"
            class="drawer-child"
            @click="closeDrawer"
          >{{ child.label }}</RouterLink>
        </div>
      </div>
    </nav>
    <div class="drawer-foot">
      <button class="yq-btn yq-btn-primary drawer-cta" @click="openInquiryInDrawer">{{ s('global.header.leaveMessage', 'Leave Your Message') }}</button>
      <a v-if="email" :href="'mailto:' + email">{{ email }}</a>
      <a v-if="phone" :href="'tel:' + phone.replace(/\s+/g, '')">{{ phone }}</a>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useInquiry } from '../composables/useInquiry'
import { useSsrData } from '../composables/useSsrData'
import NavIcon from './NavIcon.vue'

const route = useRoute()
const router = useRouter()
const drawerOpen = ref(false)
const logoUrl = ref('')
const scrolled = ref(false)
const settings = ref<Record<string, string>>({})
const panelOpenId = ref<number | null>(null)
const clickingId = ref<number | null>(null)
let closeTimer: ReturnType<typeof setTimeout> | null = null
let clickTimer: ReturnType<typeof setTimeout> | null = null
const { openInquiry } = useInquiry()

const fallbackMenus = [
  { id: 1, label: 'Cable', itemType: 'GROUP', path: '/cable', groupSlug: 'cable', categories: [] },
  { id: 2, label: 'Steel Member', itemType: 'GROUP', path: '/steel-member', groupSlug: 'steel-member', categories: [] },
  { id: 3, label: 'Accessories', itemType: 'GROUP', path: '/accessories', groupSlug: 'accessories', categories: [] },
  { id: 4, label: 'About Us', itemType: 'LINK', path: '/about', children: [
    { id: 41, label: 'Company Environment', path: '/factory', icon: 'company' },
    { id: 42, label: 'FAQ', path: '/about/faq', icon: 'faq' },
    { id: 43, label: 'News', path: '/news', icon: 'news' },
    { id: 44, label: 'Contact', path: '/contact', icon: 'contact' },
  ] },
]

const { data: remoteMenus } = useSsrData<any[]>(
  'public.navigation',
  async () => {
    try {
      const list = await api.navigation.tree()
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  },
  [],
)
const navMenus = ref<any[]>(fallbackMenus)
watch(remoteMenus, (value) => {
  if (Array.isArray(value) && value.length) navMenus.value = value
}, { immediate: true })

const email = ref('sales@yqwiremesh.com')
const phone = ref('')
const s = (key: string, fallback: string) => settings.value[key] || fallback
const brandText = computed(() => s('global.header.brandText', 'YQ Wire Mesh'))
const ctaUrl = computed(() => {
  const value = s('global.header.ctaUrl', '/contact')
  return value.startsWith('/') ? value : '/contact'
})

function hasPanel(menu: any): boolean {
  return !!(menu.categories || (menu.children && menu.children.length))
}
function handleNavClick(event: MouseEvent, menu: any) {
  if (!hasPanel(menu)) return
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (clickingId.value !== null) return
  const target = menu.path || '/'
  const reduceMotion = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduceMotion || target === route.path) {
    closePanels()
    if (target !== route.path) router.push(target)
    return
  }
  clickingId.value = menu.id
  clickTimer = setTimeout(() => {
    clickingId.value = null
    clickTimer = null
    router.push(target)
  }, 200)
}
function openMenu(menu: any) {
  cancelClose()
  if (menu.categories || (menu.children && menu.children.length)) panelOpenId.value = menu.id
}
function scheduleClose() {
  cancelClose()
  closeTimer = setTimeout(() => { panelOpenId.value = null }, 150)
}
function cancelClose() {
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null }
}
function closePanels() {
  panelOpenId.value = null
}
function isActive(menu: any): boolean {
  if (!menu.path) return false
  if (menu.children && menu.children.length) {
    return menu.children.some((child: any) => route.path === child.path || route.path.startsWith((child.path || '') + '/'))
  }
  return route.path === menu.path || route.path.startsWith(menu.path + '/')
}
function groupIcon(slug?: string): string {
  if (slug === 'cable') return 'cable'
  if (slug === 'steel-member') return 'member'
  if (slug === 'accessories') return 'accessory'
  return 'default'
}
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
  if (e.key === 'Escape') { closeDrawer(); closePanels() }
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
  try {
    settings.value = await api.settings.publicGet()
    email.value = settings.value['company.email'] || settings.value['global.footer.email'] || 'sales@yqwiremesh.com'
    phone.value = settings.value['company.phone'] || ''
  } catch { settings.value = {} }
})
onMounted(async () => {
  try { const l = await api.factoryImages.listByType('logo'); if (l.length) logoUrl.value = l[0].imageUrl } catch {}
})
onMounted(async () => {
  try {
    const list = await api.navigation.tree()
    if (Array.isArray(list) && list.length) navMenus.value = list
  } catch {}
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('keydown', onKeyDown)
  if (closeTimer) clearTimeout(closeTimer)
  if (clickTimer) clearTimeout(clickTimer)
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
.logo-row { position: relative; background: #fff; border-bottom: 1px solid var(--color-border); }
.logo-row-inner { max-width: 1464px; margin: 0 auto; padding: 0; min-height: 96px; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 20px; }
@media (max-width: 1680px) { .logo-row-inner { max-width: 1300px; } }
@media (max-width: 1200px) { .logo-row-inner { padding: 0 20px; min-height: 80px; } }
.logo { display: inline-flex; align-items: center; gap: 10px; justify-self: start; text-decoration: none; }
.logo-img { height: 48px; width: auto; object-fit: contain; }
.logo-mark { font-family: var(--font-display); font-weight: 700; font-size: 24px; color: var(--color-primary-deep); display: inline-flex; align-items: baseline; gap: 6px; }
.logo-mark .logo-sub { font-size: 15px; color: var(--color-text-heading); font-weight: 600; }
.brand-text { font-family: var(--font-display); font-weight: 700; font-size: 22px; color: var(--color-primary-deep); white-space: nowrap; }
.head-cta { justify-self: end; width: 133px; height: 36px; line-height: 34px; padding: 0; font-size: 18px; text-align: center; white-space: nowrap; transition: background .35s ease-in-out, border-color .35s ease-in-out, color .35s ease-in-out; }
.head-cta:hover { background: transparent; border-color: var(--color-primary); color: var(--color-primary); }

.main-nav { display: flex; align-items: center; justify-content: center; gap: 32px; }
.nav-item { position: static; }
.nav-link { position: relative; display: inline-flex; align-items: center; gap: 5px; height: 96px; font-size: 18px; color: #202020; text-decoration: none; white-space: nowrap; transition: color .3s ease-in-out; }
.nav-link::before { content: ''; position: absolute; left: 50%; bottom: 0; width: 0; height: 4px; background: #11a8ea; transition: all .3s ease-in-out; }
.nav-link:hover::before, .nav-link.active::before { width: 100%; left: 0; }
.nav-link:hover, .nav-link.active { color: #11a8ea; }
.nav-chevron { width: 19px; height: 19px; flex: 0 0 19px; margin-left: 2px; transition: transform 0.3s ease; }
.nav-link:hover .nav-chevron,
.nav-link:focus-visible .nav-chevron,
.nav-link.is-open .nav-chevron { transform: rotate(180deg); }
.nav-link.is-clicking .nav-chevron { animation: nav-chevron-click 0.2s ease; }
@keyframes nav-chevron-click {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(180deg); }
}
@media (prefers-reduced-motion: reduce) {
  .nav-chevron { transition: none; }
  .nav-link.is-clicking .nav-chevron { animation: none; }
}

.mega-panel { position: absolute; left: 0; right: 0; top: 100%; background: #fff; border-top: 1px solid var(--color-border); box-shadow: 0 12px 22px rgba(0, 0, 0, 0.1); z-index: 120; }
.mega-inner { max-width: var(--yq-container); margin: 0 auto; padding: 38px 24px 30px; }
.mega-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 26px 48px; }
.mega-col { min-width: 0; }
.mega-cat { display: flex; align-items: center; gap: 12px; font-size: 18px; font-weight: 700; color: var(--color-text-heading); text-decoration: none; margin-bottom: 16px; }
.mega-cat:hover { color: var(--color-primary); }
.mega-icon { width: 28px; height: 28px; color: var(--color-primary); flex: 0 0 28px; }
.mega-product { display: block; padding: 7px 0 7px 40px; font-size: 14px; line-height: 22px; color: var(--color-text); text-decoration: none; }
.mega-product:hover { color: var(--color-primary); }
.mega-empty { padding: 10px 0 10px 4px; font-size: 16px; color: var(--color-text-muted); }
.mega-note { margin: 42px auto 0; max-width: 940px; text-align: center; font-size: 16px; line-height: 26px; color: var(--color-text); }
.mega-inner--links { display: flex; align-items: center; justify-content: center; gap: 72px; padding-top: 32px; padding-bottom: 32px; }
.mega-link { display: inline-flex; align-items: center; gap: 12px; font-size: 16px; color: var(--color-text-heading); text-decoration: none; white-space: nowrap; }
.mega-link:hover { color: var(--color-primary); }
.mega-link-icon { width: 26px; height: 26px; color: var(--color-primary); }

@media (max-width: 1100px) {
  .main-nav { gap: 20px; }
  .nav-link { font-size: 15px; }
  .mega-inner--links { gap: 36px; }
}
@media (max-width: 900px) {
  .burger { display: flex; }
  .main-nav { display: none; }
  .logo-row-inner { grid-template-columns: 1fr auto; }
  .logo { justify-self: start; }
}
@media (max-width: 560px) { .head-cta { padding: 8px 12px; font-size: 11px; } .logo-mark { font-size: 20px; } }

.drawer-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); z-index: 1090; }
.drawer { position: fixed; top: 0; left: 0; bottom: 0; width: 320px; max-width: 86vw; background: #fff; z-index: 1100; transform: translateX(-100%); transition: transform 0.25s ease; display: flex; flex-direction: column; }
.drawer.open { transform: translateX(0); }
.drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--color-border); }
.drawer-title { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-text-muted); }
.drawer-close { border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: #333; }
.drawer-nav { display: flex; flex-direction: column; padding: 8px 0; overflow-y: auto; flex: 1; }
.drawer-top { display: block; padding: 14px 20px; font-size: 16px; color: var(--color-text-heading); text-decoration: none; border-bottom: 1px solid var(--color-bg-subtle); }
.drawer-top:hover { color: var(--color-primary); }
.drawer-sub { padding: 6px 0 10px 20px; background: var(--color-bg-subtle); }
.drawer-cat-title { display: block; padding: 7px 16px; font-size: 14px; font-weight: 700; color: var(--color-text-heading); text-decoration: none; }
.drawer-product, .drawer-child { display: block; padding: 7px 16px 7px 26px; font-size: 14px; color: var(--color-text-muted); text-decoration: none; }
.drawer-product:hover, .drawer-child:hover, .drawer-cat-title:hover { color: var(--color-primary); }
.drawer-foot { padding: 16px 20px calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid var(--color-border); display: flex; flex-direction: column; gap: 10px; }
.drawer-cta { width: 100%; text-transform: none; letter-spacing: 0; }
.drawer-foot a { font-size: 13px; color: var(--color-text-muted); text-decoration: none; }
.drawer-foot a:hover { color: var(--color-primary); }
</style>
