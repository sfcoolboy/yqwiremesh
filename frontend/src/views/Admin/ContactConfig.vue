<template>
  <div class="a-page has-action-bar">
    <PageHeader
      title="Contact页配置"
      desc="维护 Contact 页首屏、左右栏、Protecting 保障区与 SEO；样式与排版按竞品固定，保存后前台自动重建"
    >
      <StatusTag v-if="!canEdit" tone="neutral">只读账号，无保存权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>
      <p v-if="saveSuccess" class="a-success-text ok" role="status">已保存，前台将在约 2-10 分钟内自动更新</p>
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>

      <div class="contact-company a-surface">
        <div class="contact-company-info">
          <span class="contact-company-title">联系方式（全站统一，只读）</span>
          <span>邮箱：{{ company.email || '未填写' }}</span>
          <span>电话：{{ company.phone || '未填写' }}</span>
          <span>营业时间：{{ company.hours || '未填写' }}</span>
          <span>地址：{{ company.address || '未填写' }}</span>
        </div>
        <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/system?tab=company">前往系统设置 › 公司信息</RouterLink>
      </div>

      <section v-for="group in groups" :key="group.title" class="field-group a-surface">
        <div class="group-head">
          <h3>{{ group.title }}</h3>
          <label v-if="group.visibleKey" class="group-visible-switch" :class="{ disabled: !canEdit }">
            <input
              v-model="forms[group.visibleKey]"
              type="checkbox"
              true-value="true"
              false-value="false"
              :disabled="!canEdit"
            />
            前台显示
          </label>
        </div>
        <p v-if="group.desc" class="group-desc">{{ group.desc }}</p>

        <div class="a-form-grid">
          <template v-for="field in group.fields" :key="field.key">
            <div v-if="field.key === COUNTRY_OPTIONS_KEY" class="a-field is-wide country-field">
              <span class="a-field-label">{{ field.label }}</span>
              <CountryListEditor v-model="countryItems" :disabled="!canEdit" />
              <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
              <button
                type="button"
                class="a-btn a-btn-text reset-field"
                :disabled="!canEdit"
                @click="resetField(field)"
              >恢复默认</button>
            </div>
            <label
              v-else
              class="a-field"
              :class="{ 'is-wide': field.type === 'textarea' || field.type === 'url' }"
            >
              <span class="a-field-label">{{ field.label }}</span>
              <textarea
                v-if="field.type === 'textarea'"
                v-model="forms[field.key]"
                class="a-textarea"
                :rows="field.rows || 2"
                :placeholder="field.placeholder || ''"
                :disabled="!canEdit"
              />
              <template v-else-if="field.type === 'url'">
                <div class="image-field-row">
                  <div class="image-preview">
                    <img :src="forms[field.key] || DEFAULT_BANNER_IMAGE" alt="首屏背景图预览" />
                  </div>
                  <div class="image-field-actions">
                    <input
                      v-model="forms[field.key]"
                      class="a-input"
                      type="text"
                      :placeholder="field.placeholder || ''"
                      :disabled="!canEdit"
                    />
                    <div class="image-buttons">
                      <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingBanner }">
                        {{ uploadingBanner ? '上传中…' : '上传图片' }}
                        <input
                          type="file"
                          accept="image/*"
                          :disabled="!canEdit || uploadingBanner"
                          @change="onBannerFileSelect"
                        />
                      </label>
                      <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit" @click="resetField(field)">恢复默认</button>
                    </div>
                  </div>
                </div>
              </template>
              <input
                v-else
                v-model="forms[field.key]"
                class="a-input"
                type="text"
                :placeholder="field.placeholder || ''"
                :disabled="!canEdit"
              />
              <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
              <button
                v-if="field.type !== 'url'"
                type="button"
                class="a-btn a-btn-text reset-field"
                :disabled="!canEdit"
                @click="resetField(field)"
              >恢复默认</button>
            </label>
          </template>
        </div>

        <div v-if="group.title === 'Protecting 保障区'" class="protect-editor">
          <div class="protect-head">
            <div>
              <h4>保障条目（{{ protectingItems.length }}/{{ CONTACT_MAX_PROTECTING_ITEMS }}）</h4>
              <p class="group-desc">编号按排序自动生成 01、02…；悬停翻转图标为固定动效，前台按 4 列展示并在移动端自动收窄。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || protectingItems.length >= CONTACT_MAX_PROTECTING_ITEMS"
              @click="addProtectingItem"
            >新增条目</button>
          </div>

          <div v-for="(item, index) in protectingItems" :key="index" class="protect-item">
            <div class="protect-item-top">
              <span class="protect-number">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="protect-icon-preview">
                <img :src="item.icon || fallbackIcon(index)" alt="" />
              </div>
              <div class="protect-icon-actions">
                <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingIndex === index }">
                  {{ uploadingIndex === index ? '上传中…' : '上传图标' }}
                  <input
                    type="file"
                    accept="image/*"
                    :disabled="!canEdit || uploadingIndex === index"
                    @change="(event) => onItemIconSelect(event, index)"
                  />
                </label>
                <button
                  v-if="item.icon"
                  type="button"
                  class="a-btn a-btn-text a-btn-sm"
                  :disabled="!canEdit"
                  @click="clearItemIcon(index)"
                >恢复默认图标</button>
              </div>
              <div class="protect-order">
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveItem(index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === protectingItems.length - 1" @click="moveItem(index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || protectingItems.length <= 1" @click="removeItem(index)">删除</button>
              </div>
            </div>
            <div class="protect-item-fields">
              <label class="a-field">
                <span class="a-field-label">标题</span>
                <input v-model="item.title" class="a-input" type="text" placeholder="例如 Application Support" :disabled="!canEdit" />
              </label>
              <label class="a-field">
                <span class="a-field-label">说明</span>
                <textarea v-model="item.desc" class="a-textarea" rows="2" placeholder="简短说明" :disabled="!canEdit" />
              </label>
            </div>
          </div>
        </div>
      </section>

    </div>

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />

    <AdminActionBar>
      <RouterLink class="a-btn a-btn-secondary" to="/contact" target="_blank" rel="noopener">查看前台 Contact</RouterLink>
      <button type="button" class="a-btn a-btn-secondary" @click="reload">重新加载</button>
      <button type="button" class="a-btn a-btn-primary btn-save" :disabled="!canEdit || saving || !dirty" @click="save">
        {{ saving ? '保存中…' : '保存 Contact 页配置' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRouter } from 'vue-router'
import { api } from '../../api'
import {
  COUNTRY_OPTIONS_KEY,
  parseCountryOptions,
  serializeCountryOptions,
} from '../../constants/countries'
import {
  CONTACT_GROUPS,
  CONTACT_MAX_PROTECTING_ITEMS,
  CONTACT_PROTECTING_KEY,
  DEFAULT_PROTECTING_ICONS,
  contactDefaults,
  parseProtectingItems,
  serializeProtectingItems,
  type ContactField,
  type ContactProtectingItem,
} from '../../composables/contactPageConfig'
import { hasPermission } from '../../utils/auth'
import CountryListEditor from '../../components/Admin/CountryListEditor.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'

const DEFAULT_BANNER_IMAGE = '/images/contact-banner.png'
const groups = CONTACT_GROUPS
const router = useRouter()
const canEdit = computed(() => hasPermission('settings.edit'))

const forms = reactive<Record<string, string>>(contactDefaults())
const protectingItems = ref<ContactProtectingItem[]>(parseProtectingItems(''))
const countryItems = ref<string[]>(parseCountryOptions(''))
watch(countryItems, (list) => {
  forms[COUNTRY_OPTIONS_KEY] = serializeCountryOptions(list)
}, { deep: true })
const company = reactive({ email: '', phone: '', hours: '', address: '' })
const snapshot = ref('')
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const saveSuccess = ref(false)
const uploadingBanner = ref(false)
const uploadingIndex = ref(-1)
const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

function payloadSnapshot(): string {
  const fieldValues: Record<string, string> = {}
  for (const group of groups) {
    if (group.visibleKey) fieldValues[group.visibleKey] = forms[group.visibleKey] ?? 'true'
    for (const field of group.fields) fieldValues[field.key] = forms[field.key] ?? ''
  }
  return JSON.stringify({ fieldValues, items: serializeProtectingItems(protectingItems.value) })
}

const dirty = computed(() => payloadSnapshot() !== snapshot.value)

function fallbackIcon(index: number): string {
  return DEFAULT_PROTECTING_ICONS[index % DEFAULT_PROTECTING_ICONS.length]
}

function normalizeItems(): void {
  protectingItems.value = protectingItems.value.slice(0, CONTACT_MAX_PROTECTING_ITEMS).map((item) => ({
    icon: typeof item.icon === 'string' ? item.icon : '',
    title: typeof item.title === 'string' ? item.title : '',
    desc: typeof item.desc === 'string' ? item.desc : '',
  }))
  if (!protectingItems.value.length) {
    protectingItems.value = parseProtectingItems('')
  }
}

async function load(): Promise<void> {
  loadError.value = ''
  try {
    const [data, allSettings] = await Promise.all([
      api.pageContent.getContact().catch(() => ({}) as Record<string, string>),
      api.settings.get().catch(() => ({}) as Record<string, string>),
    ])
    const defaults = contactDefaults()
    for (const group of groups) {
      if (group.visibleKey) {
        const visibleValue = (data as Record<string, string>)[group.visibleKey]
        forms[group.visibleKey] = visibleValue === 'false' ? 'false' : 'true'
      }
      for (const field of group.fields) {
        const value = (data as Record<string, string>)[field.key]
        forms[field.key] = value !== undefined ? value : defaults[field.key]
      }
    }
    const rawItems = (data as Record<string, string>)[CONTACT_PROTECTING_KEY]
    protectingItems.value = parseProtectingItems(rawItems || defaults[CONTACT_PROTECTING_KEY])
    normalizeItems()
    countryItems.value = parseCountryOptions(forms[COUNTRY_OPTIONS_KEY])
    forms[COUNTRY_OPTIONS_KEY] = serializeCountryOptions(countryItems.value)
    const settingsMap = (allSettings || {}) as Record<string, string>
    company.email = settingsMap['company.email'] || settingsMap['contact.email'] || ''
    company.phone = settingsMap['company.phone'] || settingsMap['contact.phone'] || ''
    company.hours = settingsMap['company.hours'] || ''
    company.address = settingsMap['company.address'] || settingsMap['contact.address'] || ''
    snapshot.value = payloadSnapshot()
    saveError.value = ''
    saveSuccess.value = false
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误'
    loadError.value = '加载失败：' + message
  }
}

function reload(): void {
  load()
}

function resetField(field: ContactField): void {
  if (!canEdit.value) return
  if (field.key === COUNTRY_OPTIONS_KEY) {
    countryItems.value = parseCountryOptions('')
    forms[COUNTRY_OPTIONS_KEY] = serializeCountryOptions(countryItems.value)
    return
  }
  forms[field.key] = field.default
}

function addProtectingItem(): void {
  if (!canEdit.value || protectingItems.value.length >= CONTACT_MAX_PROTECTING_ITEMS) return
  protectingItems.value = [...protectingItems.value, { icon: '', title: '', desc: '' }]
}

function removeItem(index: number): void {
  if (!canEdit.value || protectingItems.value.length <= 1) return
  protectingItems.value = protectingItems.value.filter((_, i) => i !== index)
}

function moveItem(index: number, delta: number): void {
  if (!canEdit.value) return
  const target = index + delta
  if (target < 0 || target >= protectingItems.value.length) return
  const next = [...protectingItems.value]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  protectingItems.value = next
}

function clearItemIcon(index: number): void {
  if (!canEdit.value) return
  protectingItems.value[index] = { ...protectingItems.value[index], icon: '' }
}

async function onBannerFileSelect(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingBanner.value = true
  saveError.value = ''
  try {
    const res = await api.upload.image(file, 'contact')
    if (res && typeof res.url === 'string') forms['contact.banner.image'] = res.url
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = '首屏图片上传失败：' + message
  } finally {
    uploadingBanner.value = false
  }
}

async function onItemIconSelect(event: Event, index: number): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingIndex.value = index
  saveError.value = ''
  try {
    const res = await api.upload.image(file, 'contact')
    if (res && typeof res.url === 'string') {
      const next = [...protectingItems.value]
      next[index] = { ...next[index], icon: res.url }
      protectingItems.value = next
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = '图标上传失败：' + message
  } finally {
    uploadingIndex.value = -1
  }
}

async function save(): Promise<void> {
  if (!canEdit.value) return
  saveError.value = ''
  saveSuccess.value = false
  if (!protectingItems.value.length) {
    saveError.value = 'Protecting 保障区至少保留 1 条'
    return
  }
  if (protectingItems.value.some((item) => !item.title.trim())) {
    saveError.value = '请填写每条保障条目的标题'
    return
  }
  saving.value = true
  try {
    const payload: Record<string, string> = {}
    for (const group of groups) {
      if (group.visibleKey) payload[group.visibleKey] = forms[group.visibleKey] === 'false' ? 'false' : 'true'
      for (const field of group.fields) payload[field.key] = forms[field.key] ?? ''
    }
    payload[CONTACT_PROTECTING_KEY] = serializeProtectingItems(protectingItems.value)
    const saved = await api.pageContent.saveContact(payload)
    const savedMap = (saved || {}) as Record<string, string>
    for (const group of groups) {
      if (group.visibleKey) {
        const visibleValue = savedMap[group.visibleKey]
        forms[group.visibleKey] = visibleValue === 'false' ? 'false' : 'true'
      }
      for (const field of group.fields) {
        const value = savedMap[field.key]
        forms[field.key] = value !== undefined ? value : (forms[field.key] ?? '')
      }
    }
    if (savedMap[CONTACT_PROTECTING_KEY] !== undefined) {
      protectingItems.value = parseProtectingItems(savedMap[CONTACT_PROTECTING_KEY])
      normalizeItems()
    }
    if (savedMap[COUNTRY_OPTIONS_KEY] !== undefined) {
      forms[COUNTRY_OPTIONS_KEY] = savedMap[COUNTRY_OPTIONS_KEY]
      countryItems.value = parseCountryOptions(savedMap[COUNTRY_OPTIONS_KEY])
      forms[COUNTRY_OPTIONS_KEY] = serializeCountryOptions(countryItems.value)
    }
    snapshot.value = payloadSnapshot()
    saveSuccess.value = true
    window.setTimeout(() => { saveSuccess.value = false }, 3000)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误'
    saveError.value = '保存失败：' + message
  } finally {
    saving.value = false
  }
}

function cancelLeave(): void {
  leaveVisible.value = false
  pendingLeave.value = null
}

function confirmLeave(): void {
  leaveVisible.value = false
  snapshot.value = payloadSnapshot()
  const target = pendingLeave.value
  pendingLeave.value = null
  if (target) router.push(target)
}

onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  pendingLeave.value = to.fullPath
  leaveVisible.value = true
  return false
})

function beforeUnload(event: BeforeUnloadEvent): void {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  load()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
.contact-company { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 18px; flex-wrap: wrap; }
.contact-company-info { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; color: var(--ink-muted); font-size: 12.5px; }
.contact-company-title { color: var(--ink); font-weight: 600; }
.field-group { padding: 18px; }
.field-group h3 { margin: 0 0 4px; font-size: 14px; }
.group-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.group-visible-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink); cursor: pointer; }
.group-visible-switch.disabled { opacity: .55; cursor: not-allowed; }
.group-desc { margin: 0 0 12px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.field-group .a-field { margin-bottom: 0; }
.reset-field { margin-top: 6px; }
.image-field-row { display: flex; gap: 12px; align-items: flex-start; }
.image-preview { width: 180px; flex: 0 0 180px; aspect-ratio: 16 / 9; background: #eef3f7; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; }
.image-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.image-field-actions { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.image-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.upload-btn { position: relative; overflow: hidden; cursor: pointer; }
.upload-btn input[type='file'] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.upload-btn.disabled { opacity: .55; pointer-events: none; }
.protect-editor { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
.protect-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.protect-head h4 { margin: 0 0 4px; font-size: 13px; }
.protect-item { margin-top: 12px; padding: 12px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-solid); }
.protect-item-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.protect-number { font-family: var(--font-mono, monospace); font-size: 12px; color: var(--blue); font-weight: 700; }
.protect-icon-preview { width: 46px; height: 46px; border-radius: 50%; background: linear-gradient(90deg, #0580ef, #00a2e9); display: flex; align-items: center; justify-content: center; overflow: hidden; flex: 0 0 46px; }
.protect-icon-preview img { width: 26px; height: 26px; object-fit: contain; display: block; }
.protect-icon-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.protect-order { margin-left: auto; display: flex; align-items: center; gap: 4px; }
.danger { color: var(--red-text); }
.protect-item-fields { margin-top: 10px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 10px; }

@media (max-width: 800px) {
  .image-field-row { flex-direction: column; }
  .image-preview { width: 100%; flex-basis: auto; }
  .protect-item-fields { grid-template-columns: 1fr; }
}
</style>
