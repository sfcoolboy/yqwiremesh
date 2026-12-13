<template>
  <div class="admin-layout">
    <aside class="sidebar">
      <div class="sidebar-logo">源钧泉管理后台v1.0</div>
      <nav class="sidebar-nav">
        <RouterLink to="/admin/dashboard" class="nav-item" :class="{ active: $route.path === '/admin/dashboard' }">数据看板</RouterLink>
        <RouterLink to="/admin/inquiries" class="nav-item" :class="{ active: $route.path.startsWith('/admin/inquiries') }">询单管理</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/categories" class="nav-item" :class="{ active: $route.path.startsWith('/admin/categories') }">类目管理</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/products" class="nav-item" :class="{ active: $route.path.startsWith('/admin/products') }">产品管理</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/news" class="nav-item" :class="{ active: $route.path.startsWith('/admin/news') }">新闻管理</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/image-manager" class="nav-item" :class="{ active: $route.path.startsWith('/admin/image-manager') }">图片管理</RouterLink>
        <RouterLink to="/admin/docs" class="nav-item" :class="{ active: $route.path.startsWith('/admin/docs') }">资料库</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/users" class="nav-item" :class="{ active: $route.path.startsWith('/admin/users') }">用户管理</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/settings" class="nav-item" :class="{ active: $route.path.startsWith('/admin/settings') }">系统设置</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/email-settings" class="nav-item" :class="{ active: $route.path.startsWith('/admin/email-settings') }">邮件通知</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin/audit-logs" class="nav-item" :class="{ active: $route.path.startsWith('/admin/audit-logs') }">系统日志</RouterLink>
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
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { getToken, clearToken } from '../api'

const router = useRouter()
const token = getToken()
const isAdmin = computed(() => !token || localStorage.getItem('yqmetals_role') === 'ADMIN')
const user = computed(() => JSON.parse(localStorage.getItem('yqmetals_user') || 'null'))
const roleLabel = computed(() => (user.value?.role === 'ADMIN' ? '管理员' : user.value?.role === 'SALES' ? '业务员' : ''))

function logout() {
  clearToken()
  localStorage.removeItem('yqmetals_user')
  localStorage.removeItem('yqmetals_role')
  router.push('/admin/login')
}
</script>

<style scoped>
.admin-layout { display: block; min-height: 100vh; }
.sidebar { position: fixed; top: 0; left: 0; bottom: 0; width: 220px; background: var(--yq-red); color: #fff; padding: 20px 0; display: flex; flex-direction: column; }
.sidebar-logo { font-size: 18px; font-weight: 700; color: #fff; padding: 0 20px 20px; border-bottom: 1px solid rgba(255,255,255,0.25); }
.sidebar-nav { flex: 1; padding: 12px 0; overflow-y: auto; }
.nav-item { display: block; padding: 10px 20px; color: rgba(255,255,255,0.85); text-decoration: none; font-size: 14px; transition: all 0.15s; }
.nav-item:hover, .nav-item.active { background: rgba(255,255,255,0.15); color: #fff; }
.nav-item.active { border-left: 3px solid #fff; }
.sidebar-footer { padding: 16px 20px; border-top: 1px solid rgba(255,255,255,0.25); font-size: 12px; color: rgba(255,255,255,0.9); }
.sidebar-footer span { display: block; margin-bottom: 8px; }
.logout-btn { background: transparent; border: 1px solid rgba(255,255,255,0.5); color: #fff; padding: 4px 12px; border-radius: 4px; font-size: 12px; cursor: pointer; }
.logout-btn:hover { background: rgba(255,255,255,0.2); border-color: #fff; }
/* 有界 flex 列（需求 13）：页面名称区固定，内容区在页面内部独立滚动 */
.main-content { background: var(--yq-gray-50); padding: 0; margin-left: 220px; height: 100vh; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
@media (max-width: 768px) { .sidebar { display: none; } .main-content { margin-left: 0; padding: 16px; } }
</style>
