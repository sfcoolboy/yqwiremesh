<template>
  <div class="admin-layout">
    <aside class="sidebar">
      <div class="sidebar-logo">源钧泉管理后台v1.0</div>
      <nav class="sidebar-nav">
        <RouterLink
          v-for="item in menus"
          :key="item.path"
          :to="item.path"
          class="nav-item"
          :class="{ active: isActive(item.path) }"
        >
          <img v-if="item.icon" :src="item.icon" :alt="item.label" class="nav-icon" />
          <span class="nav-label">{{ item.label }}</span>
        </RouterLink>
      </nav>
      <div class="sidebar-footer">
        <span>{{ user?.displayName }} ({{ roleLabel }})</span>
        <button @click="logout" class="logout-btn">退出登录</button>
      </div>
    </aside>
    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api, clearToken } from '../api'
import {
  ADMIN_MENUS,
  clearCurrentUser,
  getCurrentUser,
  hasPermission,
  saveCurrentUser,
  type AuthUser,
} from '../utils/auth'

const router = useRouter()
const user = computed(() => getCurrentUser())
const roleLabel = computed(() => user.value.roleName || user.value.role || '')
const menus = computed(() => ADMIN_MENUS.filter((item) => hasPermission(item.permission)))

function isActive(path: string): boolean {
  return router.currentRoute.value.path === path || router.currentRoute.value.path.startsWith(path + '/')
}

function logout() {
  clearToken()
  clearCurrentUser()
  router.push('/admin/login')
}

onMounted(async () => {
  // 升级兼容：旧登录态没有 permissions 字段时，用 /auth/me 刷新一次。
  const current = getCurrentUser()
  if (!current.permissions || !current.permissions.length) {
    try {
      const fresh = (await api.auth.me()) as AuthUser
      saveCurrentUser(fresh)
    } catch {
      // 401 时 request 层会跳转登录页。
    }
  }
})
</script>

<style scoped>
.admin-layout { display: block; min-height: 100vh; }
.sidebar { position: fixed; top: 0; left: 0; bottom: 0; width: 220px; background: var(--yq-red); color: #fff; padding: 20px 0; display: flex; flex-direction: column; }
.sidebar-logo { font-size: 18px; font-weight: 700; color: #fff; padding: 0 20px 20px; border-bottom: 1px solid rgba(255,255,255,0.25); }
.sidebar-nav { flex: 1; padding: 12px 0; overflow-y: auto; }
.nav-item { display: flex; align-items: center; gap: 10px; padding: 10px 20px; color: rgba(255,255,255,0.85); text-decoration: none; font-size: 14px; transition: all 0.15s; }
.nav-item:hover, .nav-item.active { background: rgba(255,255,255,0.15); color: #fff; }
.nav-item { position: relative; }
/* 激活态左侧指示条用伪元素绘制，不占布局，保证所有菜单文字左对齐一致 */
.nav-item.active::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: #fff; }
/* 图标列固定宽度，保证所有菜单文字起始位置左对齐一致，尺寸不随压缩变化 */
.nav-icon { flex: 0 0 18px; width: 18px; height: 18px; display: block; }
.nav-label { flex: 1; }
.sidebar-footer { padding: 16px 20px; border-top: 1px solid rgba(255,255,255,0.25); font-size: 12px; color: rgba(255,255,255,0.9); }
.sidebar-footer span { display: block; margin-bottom: 8px; }
.logout-btn { background: transparent; border: 1px solid rgba(255,255,255,0.5); color: #fff; padding: 4px 12px; border-radius: 4px; font-size: 12px; cursor: pointer; }
.logout-btn:hover { background: rgba(255,255,255,0.2); border-color: #fff; }
/* 有界 flex 列（需求 13）：页面名称区固定，内容区在页面内部独立滚动 */
.main-content { background: var(--yq-gray-50); padding: 0; margin-left: 220px; height: 100vh; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
@media (max-width: 768px) { .sidebar { display: none; } .main-content { margin-left: 0; padding: 16px; } }
</style>
