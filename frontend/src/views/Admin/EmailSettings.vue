<template>
  <div class="a-page has-action-bar">
    <PageHeader title="邮件通知" desc="配置询盘通知的发件与收件信息；修改后点保存生效" />

    <div class="a-stack">
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>
      <p v-if="saved" class="a-success-text" role="status">已保存，新的邮件通知将使用此配置。</p>

      <Panel title="发件设置" meta="SMTP 服务器与账号">
        <p class="panel-hint">配置后，前台客户提交的询盘会自动通知到下方指定的收件邮箱。密码留空时不会真正发送邮件。</p>
        <div class="a-form-grid">
          <label class="a-field">
            <span class="a-field-label">SMTP 主机</span>
            <input v-model="form['mail.smtp.host']" class="a-input" placeholder="smtp.gmail.com" />
          </label>
          <label class="a-field">
            <span class="a-field-label">SMTP 端口</span>
            <input v-model="form['mail.smtp.port']" class="a-input" placeholder="587" />
          </label>
          <label class="a-field">
            <span class="a-field-label">发件邮箱</span>
            <input v-model="form['mail.smtp.username']" class="a-input" placeholder="sales@yqwiremesh.com" />
          </label>
          <label class="a-field">
            <span class="a-field-label">邮箱密码 / 授权码</span>
            <input v-model="form['mail.smtp.password']" class="a-input" type="password" placeholder="留空则不发送邮件" />
          </label>
          <label class="a-field is-wide">
            <span class="a-field-label">发件人（可选）</span>
            <input v-model="form['mail.from']" class="a-input" placeholder="留空时与发件邮箱相同" />
          </label>
          <div class="a-field is-wide">
            <span class="a-field-label">加密方式</span>
            <div class="mail-switches">
              <label class="a-check"><input v-model="form['mail.smtp.ssl']" type="checkbox" /><span>使用 SSL（SMTPS，通常端口 465）</span></label>
              <label class="a-check"><input v-model="form['mail.smtp.starttls']" type="checkbox" /><span>使用 STARTTLS（通常端口 587）</span></label>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="收件设置" meta="询盘通知接收邮箱">
        <p class="panel-hint">新询盘通知发送到的邮箱。当前功能只负责发送通知，不需要配置收信服务器。</p>
        <div class="a-form-grid">
          <label class="a-field is-wide">
            <span class="a-field-label">收件邮箱</span>
            <input v-model="form['mail.recipient']" class="a-input" placeholder="sales@yqwiremesh.com" />
          </label>
        </div>
      </Panel>
    </div>
    <AdminActionBar v-if="canEdit">
      <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save">
        {{ saving ? '保存中…' : '保存设置' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'

const form = ref<Record<string, any>>({
  'mail.smtp.host': '',
  'mail.smtp.port': '',
  'mail.smtp.username': '',
  'mail.smtp.password': '',
  'mail.from': '',
  'mail.smtp.ssl': false,
  'mail.smtp.starttls': true,
  'mail.recipient': '',
})
const canEdit = computed(() => hasPermission('email.edit'))
const saving = ref(false)
const saved = ref(false)
const saveError = ref('')
const loaded = ref(false)

/** 数据库里存的是字符串，checkbox 需要布尔值。 */
function normalizeBooleans() {
  ;['mail.smtp.ssl', 'mail.smtp.starttls'].forEach(key => {
    form.value[key] = String(form.value[key]).toLowerCase() === 'true'
  })
}

async function load() {
  try {
    const settings = await api.emailSettings.get()
    form.value = { ...form.value, ...settings }
    normalizeBooleans()
    loaded.value = true
  } catch (e: any) {
    saveError.value = '加载失败，请刷新页面后重试: ' + e.message
    loaded.value = false
  }
}

async function save() {
  if (!loaded.value) {
    saveError.value = '设置尚未加载成功，为避免覆盖已有配置，请刷新页面后重试'
    return
  }
  saving.value = true
  saved.value = false
  saveError.value = ''
  try {
    await api.emailSettings.save(form.value)
    saved.value = true
  } catch (e: any) {
    saveError.value = '保存失败: ' + e.message
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.panel-hint { margin: -2px 0 16px; color: var(--ink-muted); font-size: 12.5px; }
.mail-switches { display: flex; flex-wrap: wrap; gap: 10px 24px; }
.a-check { display: inline-flex; flex-direction: row; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-2); }
.a-check input { width: 16px; height: 16px; accent-color: var(--blue); }
</style>
