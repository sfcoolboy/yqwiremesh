<template>
  <div class="admin-shell a-login">
    <div class="a-login-card a-surface">
      <div class="a-login-brand">
        <span class="a-login-mark" :class="{ 'has-logo': !!loginLogo }" aria-hidden="true">
          <img v-if="loginLogo" :src="loginLogo" alt="" />
          <template v-else>YQ</template>
        </span>
        <div>
          <h1 class="a-login-title">管理后台</h1>
          <div class="a-login-sub">Anping Yuanquan Metals Int&apos;l Co., Ltd.</div>
        </div>
      </div>

      <form class="a-login-form" @submit.prevent="login">
        <label class="a-field">
          <span class="a-field-label">用户名</span>
          <input
            v-model="username"
            class="a-input"
            type="text"
            required
            autofocus
            autocomplete="username"
            placeholder="请输入用户名"
          />
        </label>
        <label class="a-field">
          <span class="a-field-label">密码</span>
          <input
            v-model="password"
            class="a-input"
            type="password"
            required
            autocomplete="current-password"
            placeholder="请输入密码"
          />
        </label>

        <button type="submit" class="a-btn a-btn-primary a-btn-block" :disabled="loading">
          {{ loading ? '登录中…' : '登录' }}
        </button>
        <p v-if="error" class="a-error-text" role="alert">{{ error }}</p>

        <div class="a-login-actions">
          <RouterLink to="/" class="a-login-link">返回官网</RouterLink>
          <span class="a-login-link">仅限授权人员使用</span>
        </div>
      </form>

      <div class="a-login-foot">登录行为将被记录，用于安全审计</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import '../../styles/admin/index.css'
import { api, setToken } from '../../api'
import { saveCurrentUser, firstAllowedPath, type AuthUser } from '../../utils/auth'
import { loadAdminBranding, loginLogoSrc } from '../../composables/adminUiConfig'

const router = useRouter()
const route = useRoute()
const loginLogo = computed(() => loginLogoSrc())
onMounted(() => { loadAdminBranding() })
const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref(route.query.expired ? '登录状态已失效，请重新登录' : '')

async function login() {
  loading.value = true
  error.value = ''
  try {
    const res = await api.auth.login({ username: username.value, password: password.value })
    setToken(res.token)
    saveCurrentUser(res.user as AuthUser)
    router.push(firstAllowedPath())
  } catch (e) {
    const message = e instanceof Error ? e.message : ''
    error.value = message === 'HTTP 401' ? '用户名或密码错误' : '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>
