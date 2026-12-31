<template>
  <div class="admin-shell" :class="{ 'is-mobile-open': mobileOpen }">
    <aside class="a-rail">
      <div class="a-rail-brand">
        <span class="a-brand-mark" aria-hidden="true"><span class="a-brand-dot" /></span>
        <div class="a-brand-text">
          <div class="a-brand-name">源钧泉</div>
          <div class="a-brand-sub">管理后台 v1.0</div>
        </div>
      </div>

      <nav ref="navRef" class="a-rail-nav" aria-label="主导航">
        <span ref="thumbRef" class="a-nav-thumb a-pill" aria-hidden="true" />
        <div v-for="group in navGroups" :key="group.label" class="a-nav-group">
          <div class="a-nav-group-title">{{ group.label }}</div>
          <template v-for="item in group.items" :key="item.path">
            <div v-if="item.children && item.children.length">
              <button
                type="button"
                class="a-nav-item"
                :class="{ 'is-active': isGroupActive(item) }"
                :aria-expanded="isOpen(item)"
                @click="toggleGroup(item.path)"
              >
                <span v-if="item.icon" class="a-nav-ico" :style="{ '--icon-url': `url(${item.icon})` }" aria-hidden="true" />
                <span class="a-nav-label">{{ item.label }}</span>
                <span class="a-nav-caret" :class="{ 'is-open': isOpen(item) }">▾</span>
              </button>
              <div v-show="isOpen(item)" class="a-nav-children">
                <RouterLink
                  v-for="child in visibleChildren(item)"
                  :key="child.path"
                  :to="child.path"
                  class="a-nav-item"
                  :class="{ 'is-active': isActive(child.path) }"
                >
                  <span class="a-nav-label">{{ child.label }}</span>
                </RouterLink>
              </div>
            </div>
            <RouterLink
              v-else
              :to="item.path"
              class="a-nav-item"
              :class="{ 'is-active': isActive(item.path) }"
            >
              <span v-if="item.icon" class="a-nav-ico" :style="{ '--icon-url': `url(${item.icon})` }" aria-hidden="true" />
              <span class="a-nav-label">{{ item.label }}</span>
            </RouterLink>
          </template>
        </div>
      </nav>

      <div class="a-rail-foot">
        <span>v1.0</span>
        <RouterLink to="/">返回官网</RouterLink>
      </div>
    </aside>

    <div v-if="mobileOpen" class="a-rail-scrim" aria-hidden="true" @click="mobileOpen = false" />

    <div class="a-workspace">
      <header class="a-topbar">
        <button type="button" class="a-icon-btn a-topbar-toggle" aria-label="打开导航" @click="mobileOpen = true">
          <span aria-hidden="true">☰</span>
        </button>
        <div class="a-crumbs" aria-label="当前位置">
          <span>{{ currentGroup }}</span>
          <span class="a-crumb-sep" aria-hidden="true">›</span>
          <template v-if="currentChild">
            <span>{{ currentLabel }}</span>
            <span class="a-crumb-sep" aria-hidden="true">›</span>
            <span class="a-crumb-current">{{ currentChild.label }}</span>
          </template>
          <span v-else class="a-crumb-current">{{ currentLabel }}</span>
        </div>
        <div class="a-topbar-spacer" />
        <button
          ref="chipRef"
          type="button"
          class="a-user-chip"
          aria-haspopup="menu"
          :aria-expanded="menuOpen"
          @click="toggleMenu"
        >
          <span class="a-avatar" aria-hidden="true">{{ initial }}</span>
          <span class="a-user-meta">
            <span class="a-user-name">{{ user?.displayName || user?.username }}</span>
            <span class="a-user-role">{{ roleLabel }}</span>
          </span>
          <span style="color: var(--ink-soft); font-size: 11px" aria-hidden="true">▾</span>
        </button>

        <div v-if="menuOpen" ref="popRef" class="a-menu-pop a-float" role="menu">
          <div class="a-menu-head">
            <div style="font-weight: 680">{{ user?.displayName || user?.username }}</div>
            <div class="soft" style="font-size: 12px">@{{ user?.username }} · {{ roleLabel }}</div>
          </div>
          <RouterLink to="/" class="a-menu-item" role="menuitem">返回官网</RouterLink>
          <button type="button" class="a-menu-item is-danger" role="menuitem" @click="logout">退出登录</button>
        </div>
      </header>

      <main class="a-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import '../styles/admin/index.css'
import { api, clearToken } from '../api'
import {
  ADMIN_MENUS,
  canSeeMenu,
  clearCurrentUser,
  getCurrentUser,
  saveCurrentUser,
  visibleChildren,
  type AdminMenuItem,
  type AuthUser,
} from '../utils/auth'

const router = useRouter()
const route = useRoute()

const user = computed(() => getCurrentUser())
const roleLabel = computed(() => user.value?.roleName || user.value?.role || '')
const initial = computed(() => {
  const name = user.value?.displayName || user.value?.username || '?'
  return name.trim().slice(0, 1).toUpperCase()
})

const menus = computed(() => ADMIN_MENUS.filter((item) => canSeeMenu(item)))

const GROUP_ORDER = ['概览', '运营', '页面', '资源', '系统']
const GROUP_OF: Record<string, string> = {
  '/admin/dashboard': '概览',
  '/admin/inquiries': '运营',
  '/admin/products': '运营',
  '/admin/news': '运营',
  '/admin/categories': '运营',
  '/admin/content/home': '页面',
  '/admin/page-config/about': '页面',
  '/admin/page-config/contact': '页面',
    '/admin/page-config/news': '页面',
    '/admin/page-config/company': '页面',
    '/admin/faq': '页面',
  '/admin/settings': '页面',
  '/admin/navigation': '页面',
  '/admin/image-manager': '资源',
  '/admin/docs': '资源',
  '/admin/users': '系统',
  '/admin/roles': '系统',
  '/admin/email-settings': '系统',
  '/admin/audit-logs': '系统',
}

const navGroups = computed(() => {
  const map = new Map<string, AdminMenuItem[]>()
  for (const item of menus.value) {
    const group = GROUP_OF[item.path] || '系统'
    const list = map.get(group) || []
    list.push(item)
    map.set(group, list)
  }
  return GROUP_ORDER.filter((label) => map.has(label)).map((label) => ({
    label,
    items: map.get(label) || [],
  }))
})

function menuForPath(path: string): AdminMenuItem | null {
  for (const item of ADMIN_MENUS) {
    if (path === item.path || path.startsWith(item.path + '/')) return item
    for (const child of item.children || []) {
      if (path === child.path || path.startsWith(child.path + '/')) return item
    }
  }
  return null
}

const currentMenu = computed(() => menuForPath(route.path))
const currentLabel = computed(() => currentMenu.value?.label || '管理后台')
const currentChild = computed(() => {
  const menu = currentMenu.value
  if (!menu?.children) return null
  return menu.children.find((child) => route.path === child.path || route.path.startsWith(child.path + '/')) || null
})
const currentGroup = computed(() => (currentMenu.value ? GROUP_OF[currentMenu.value.path] || '系统' : '系统'))

const expanded = ref<Record<string, boolean>>({})

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(path + '/')
}

function isGroupActive(item: AdminMenuItem): boolean {
  return Boolean(item.children?.some((child) => isActive(child.path)))
}

function isOpen(item: AdminMenuItem): boolean {
  return expanded.value[item.path] ?? isGroupActive(item)
}

function toggleGroup(path: string): void {
  expanded.value[path] = !expanded.value[path]
  nextTick(syncThumb)
}

const mobileOpen = ref(false)

const navRef = ref<HTMLElement | null>(null)
const thumbRef = ref<HTMLElement | null>(null)

function syncThumb(): void {
  const nav = navRef.value
  const thumb = thumbRef.value
  if (!nav || !thumb) return
  const active = nav.querySelector<HTMLElement>('.a-nav-item.is-active')
  if (!active) {
    thumb.classList.remove('is-on')
    return
  }
  const rect = active.getBoundingClientRect()
  const navRect = nav.getBoundingClientRect()
  const top = rect.top - navRect.top + nav.scrollTop
  thumb.style.transform = `translateY(${top}px)`
  thumb.style.height = `${rect.height}px`
  thumb.classList.add('is-on')
}

const chipRef = ref<HTMLElement | null>(null)
const popRef = ref<HTMLElement | null>(null)
const menuOpen = ref(false)

function openMenu(): void {
  menuOpen.value = true
  document.addEventListener('pointerdown', onOutside, true)
  document.addEventListener('keydown', onMenuKey)
}

function closeMenu(refocus = false): void {
  menuOpen.value = false
  document.removeEventListener('pointerdown', onOutside, true)
  document.removeEventListener('keydown', onMenuKey)
  if (refocus) chipRef.value?.focus()
}

function toggleMenu(): void {
  if (menuOpen.value) closeMenu()
  else openMenu()
}

function onOutside(event: PointerEvent): void {
  const target = event.target as Node
  if (chipRef.value?.contains(target) || popRef.value?.contains(target)) return
  closeMenu()
}

function onMenuKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeMenu(true)
}

let observer: ResizeObserver | null = null

watch(
  () => route.path,
  () => {
    mobileOpen.value = false
    closeMenu()
    for (const item of ADMIN_MENUS) {
      if (item.children?.some((child) => isActive(child.path))) expanded.value[item.path] = true
    }
    nextTick(syncThumb)
  },
  { immediate: true }
)

function logout(): void {
  closeMenu()
  clearToken()
  clearCurrentUser()
  router.push('/admin/login')
}

onMounted(async () => {
  const current = getCurrentUser()
  if (!current?.permissions || !current.permissions.length) {
    try {
      const fresh = (await api.auth.me()) as AuthUser
      saveCurrentUser(fresh)
    } catch {
      // 401 时请求层会跳转登录页
    }
  }
  nextTick(syncThumb)
  observer = new ResizeObserver(() => syncThumb())
  if (navRef.value) observer.observe(navRef.value)
  window.addEventListener('resize', syncThumb)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('resize', syncThumb)
  closeMenu()
})
</script>


