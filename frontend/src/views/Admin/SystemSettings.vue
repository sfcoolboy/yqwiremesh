<template>
  <div class="a-page has-action-bar">
    <PageHeader title="系统设置" desc="维护后台品牌 Logo、菜单分组/名称/排序，以及系统信息与维护入口">
      <StatusTag v-if="!canAnyEdit" tone="neutral">只读账号，无编辑权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>
      <p v-if="notice" class="a-success-text ok" role="status">{{ notice }}</p>
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>

      <div class="sys-tabs a-groove">
        <button
          v-for="tab in visibleTabs"
          :key="tab.key"
          type="button"
          class="copy-tab"
          :class="{ active: activeTab === tab.key }"
          @click="switchTab(tab.key)"
        >{{ tab.label }}</button>
      </div>

      <!-- Logo 配置 -->
      <template v-if="activeTab === 'brand'">
        <section class="a-surface field-group">
          <div class="group-head">
            <h3>后台 Logo 与品牌</h3>
            <span v-if="brandDirty" class="group-dirty">有未保存修改</span>
          </div>
          <p class="group-desc">左上角图标显示在后台侧栏顶部（34×34）；后台名称/副标题显示在图标右侧；登录页图标留空时复用左上角图标；favicon 作用于后台/登录页标签页。留空使用默认值，上传后请点击「保存Logo配置」。</p>
          <div class="brand-grid">
            <div class="a-field">
              <span class="a-field-label">后台左上角图标</span>
              <div class="logo-row">
                <div class="logo-preview is-mark">
                  <img v-if="brandForm.railLogo" :src="brandForm.railLogo" alt="后台左上角图标预览" />
                  <template v-else><span class="default-dot" /></template>
                </div>
                <div class="logo-actions">
                  <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canSystemEdit || uploading }">
                    {{ uploading === 'railLogo' ? '上传中…' : '上传图标' }}
                    <input type="file" accept="image/*" :disabled="!canSystemEdit || !!uploading" @change="(e) => onBrandFile(e, 'railLogo')" />
                  </label>
                  <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canSystemEdit" @click="openPicker('railLogo')">图片库</button>
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit" @click="brandForm.railLogo = ''">恢复默认</button>
                </div>
              </div>
              <small class="a-field-hint">建议 96×96 PNG/WebP，透明或深色底；留空显示默认黑底绿点图形。</small>
            </div>

            <div class="a-field">
              <span class="a-field-label">登录页图标</span>
              <div class="logo-row">
                <div class="logo-preview is-login">
                  <img v-if="brandForm.loginLogo || brandForm.railLogo" :src="brandForm.loginLogo || brandForm.railLogo" alt="登录页图标预览" />
                  <template v-else><span>YQ</span></template>
                </div>
                <div class="logo-actions">
                  <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canSystemEdit || uploading }">
                    {{ uploading === 'loginLogo' ? '上传中…' : '上传图标' }}
                    <input type="file" accept="image/*" :disabled="!canSystemEdit || !!uploading" @change="(e) => onBrandFile(e, 'loginLogo')" />
                  </label>
                  <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canSystemEdit" @click="openPicker('loginLogo')">图片库</button>
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit" @click="brandForm.loginLogo = ''">恢复默认</button>
                </div>
              </div>
              <small class="a-field-hint">留空复用后台左上角图标；两者都为空时登录页显示默认「YQ」标记。</small>
            </div>

            <label class="a-field">
              <span class="a-field-label">后台名称</span>
              <input v-model="brandForm.brandName" class="a-input" type="text" maxlength="20" placeholder="源钧泉" :disabled="!canSystemEdit" />
              <small class="a-field-hint">显示在侧栏顶部图标右侧，最多 20 个字符；留空恢复「源钧泉」。</small>
            </label>

            <label class="a-field">
              <span class="a-field-label">后台副标题</span>
              <input v-model="brandForm.brandSub" class="a-input" type="text" maxlength="30" placeholder="管理后台 v1.0" :disabled="!canSystemEdit" />
              <small class="a-field-hint">显示在后台名称下方，最多 30 个字符；留空恢复「管理后台 v1.0」。</small>
            </label>

            <div class="a-field is-wide">
              <span class="a-field-label">后台 / 登录页 favicon</span>
              <div class="logo-row">
                <div class="logo-preview is-favicon">
                  <img v-if="brandForm.favicon" :src="brandForm.favicon" alt="favicon 预览" />
                </div>
                <div class="logo-actions">
                  <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canSystemEdit || uploading }">
                    {{ uploading === 'favicon' ? '上传中…' : '上传 favicon' }}
                    <input type="file" accept="image/*" :disabled="!canSystemEdit || !!uploading" @change="(e) => onBrandFile(e, 'favicon')" />
                  </label>
                  <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canSystemEdit" @click="openPicker('favicon')">图片库</button>
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit" @click="brandForm.favicon = '/favicon.svg'">恢复默认</button>
                </div>
              </div>
              <small class="a-field-hint">建议 64×64 PNG；默认 /favicon.svg；仅作用于后台与登录页，不影响前台官网。</small>
            </div>
          </div>
        </section>
      </template>

      <!-- 菜单配置 -->
      <template v-if="activeTab === 'menu'">
        <section class="a-surface field-group">
          <div class="group-head">
            <div>
              <h3>菜单分组与菜单项配置</h3>
              <p class="group-desc">可修改分组名称/排序、新增分组、删除空分组；可修改菜单名称、所属分组与排序。保存后侧栏与顶部面包屑即时生效；仅影响菜单展示，不改变菜单权限与路由守卫。系统分组与系统设置菜单不可删除/隐藏。</p>
            </div>
            <div class="menu-head-actions">
              <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canSystemEdit" @click="addGroup">新增分组</button>
              <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canSystemEdit" @click="resetMenuDefaults">恢复默认</button>
            </div>
          </div>

          <div class="menu-group-list">
            <div v-for="(group, gi) in sortedDraftGroups" :key="group.id" class="menu-group-card">
              <div class="menu-group-head">
                <span class="menu-group-index">{{ gi + 1 }}</span>
                <input
                  v-model="group.label"
                  class="a-input menu-group-label"
                  type="text"
                  maxlength="20"
                  placeholder="分组名称"
                  :disabled="!canSystemEdit"
                />
                <label class="menu-order-label">排序
                  <input v-model.number="group.order" class="a-input menu-order-input" type="number" min="0" max="9999" :disabled="!canSystemEdit" />
                </label>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit || gi === 0" @click="moveGroup(group.id, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit || gi === sortedDraftGroups.length - 1" @click="moveGroup(group.id, 1)">下移</button>
                <button
                  type="button"
                  class="a-btn a-btn-text a-btn-sm is-danger"
                  :disabled="!canSystemEdit || group.id === 'system' || itemsOfGroup(group.id).length > 0"
                  @click="deleteGroup(group.id)"
                >删除</button>
                <span class="menu-group-count">{{ itemsOfGroup(group.id).length }} 项</span>
              </div>
              <div v-if="itemsOfGroup(group.id).length" class="menu-item-list">
                <div v-for="item in itemsOfGroup(group.id)" :key="item.path" class="menu-item-row">
                  <code class="menu-item-path">{{ item.path }}</code>
                  <input
                    v-model="menuDraft.items[item.path].label"
                    class="a-input menu-item-label"
                    type="text"
                    maxlength="20"
                    :disabled="!canSystemEdit"
                  />
                  <select v-model="menuDraft.items[item.path].group" class="a-select menu-item-group" :disabled="!canSystemEdit">
                    <option v-for="g in sortedDraftGroups" :key="g.id" :value="g.id">{{ g.label }}</option>
                  </select>
                  <input
                    v-model.number="menuDraft.items[item.path].order"
                    class="a-input menu-order-input"
                    type="number"
                    min="0"
                    max="9999"
                    :disabled="!canSystemEdit"
                  />
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit || item.orderIndex === 0" @click="moveItem(item.path, -1)">上移</button>
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canSystemEdit || item.orderIndex === itemsOfGroup(group.id).length - 1" @click="moveItem(item.path, 1)">下移</button>
                </div>
              </div>
              <div v-else class="menu-group-empty">该分组暂无菜单项；可删除空分组或把菜单项移动到本组。</div>
            </div>
          </div>
        </section>
      </template>

      <!-- 公司信息 / 全局文案（旧其他页面文案迁移） -->
      <template v-if="activeTab === 'company'">
        <PageCopyPanel :config="{ cards: COMPANY_COPY_CARDS }" save-label="保存公司信息" />
      </template>
      <template v-if="activeTab === 'global'">
        <PageCopyPanel :config="{ cards: GLOBAL_COPY_CARDS }" save-label="保存全局文案" />
      </template>

      <!-- 系统维护 -->
      <template v-if="activeTab === 'maintenance'">
        <section class="a-surface field-group">
          <h3>系统信息</h3>
          <p class="group-desc">后台版本与前台自动更新机制说明；不提供数据库恢复/清库等危险操作，生产备份由服务器脚本执行。</p>
          <div class="sys-info-grid">
            <div><span>后台版本</span><strong>{{ systemInfo.adminVersion || 'v1.0' }}</strong></div>
            <div><span>自动更新机制</span><strong>文案/图片/类目保存后自动排队重建</strong></div>
            <div class="is-wide"><span>说明</span><strong>{{ systemInfo.rebuildHint || '前台保存后约 2–10 分钟自动生效' }}</strong></div>
          </div>
          <div class="maintenance-actions">
            <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/audit-logs">系统日志</RouterLink>
            <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/email-settings">邮件通知</RouterLink>
          </div>
        </section>
        <section class="a-surface field-group">
          <div class="group-head">
            <h3>最近自动更新（重建）</h3>
            <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="loadRebuild">刷新状态</button>
          </div>
          <p class="group-desc">前台内容变更后由 GitHub Actions 自动重建并部署，通常约 2–10 分钟生效；失败时可手动重试。</p>
          <div v-if="rebuild" class="rebuild-card">
            <StatusTag :tone="rebuildTone">{{ rebuildLabel }}</StatusTag>
            <span class="rebuild-time">最近更新：{{ rebuildTime }}</span>
            <span v-if="rebuild.errorMessage" class="rebuild-error">{{ rebuild.errorMessage }}</span>
            <button
              v-if="rebuild.status === 'FAILED' && canSystemEdit"
              type="button"
              class="a-btn a-btn-primary a-btn-sm btn-retry-rebuild"
              :disabled="retrying"
              @click="retryRebuild"
            >{{ retrying ? '提交中…' : '重试重建' }}</button>
          </div>
          <div v-else class="rebuild-card">暂无更新记录</div>
        </section>
      </template>
    </div>

    <AdminActionBar v-if="activeTab === 'brand' && canSystemEdit">
      <button type="button" class="a-btn a-btn-primary btn-save-brand" :disabled="!brandDirty || brandSaving" @click="saveBrand">
        {{ brandSaving ? '保存中…' : '保存 Logo 配置' }}
      </button>
    </AdminActionBar>
    <AdminActionBar v-if="activeTab === 'menu' && canSystemEdit">
      <button type="button" class="a-btn a-btn-primary btn-save-menu" :disabled="!menuDirty || menuSaving" @click="saveMenu">
        {{ menuSaving ? '保存中…' : '保存菜单配置' }}
      </button>
    </AdminActionBar>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import {
  adminBrand,
  adminMenuConfig,
  applyBrand,
  defaultMenuConfig,
  normalizeMenuConfig,
  type AdminBrand,
  type AdminMenuConfig,
  type AdminMenuItemConfig,
} from '../../composables/adminUiConfig'
import { COMPANY_COPY_CARDS, GLOBAL_COPY_CARDS } from '../../composables/pageCopyConfig'
import PageHeader from '../../components/Admin/PageHeader.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import PageCopyPanel from '../../components/Admin/PageCopyPanel.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

interface SysTab { key: string; label: string }
const route = useRoute()
const router = useRouter()

const canSystemView = computed(() => hasPermission('system.view'))
const canSystemEdit = computed(() => hasPermission('system.edit'))
const canSettingsView = computed(() => hasPermission('settings.view'))
const canSettingsEdit = computed(() => hasPermission('settings.edit'))

const visibleTabs = computed<SysTab[]>(() => {
  const list: SysTab[] = []
  if (canSystemView.value) {
    list.push({ key: 'brand', label: 'Logo配置' })
    list.push({ key: 'menu', label: '菜单配置' })
  }
  if (canSettingsView.value) {
    list.push({ key: 'company', label: '公司信息' })
    list.push({ key: 'global', label: '全局文案' })
  }
  if (canSystemView.value) {
    list.push({ key: 'maintenance', label: '系统维护' })
  }
  return list
})
const canAnyEdit = computed(() => canSystemEdit.value || canSettingsEdit.value)
const initialTab = (): string => {
  const queryTab = typeof route.query.tab === 'string' ? route.query.tab : ''
  const keys = visibleTabs.value.map((t) => t.key)
  if (keys.includes(queryTab)) return queryTab
  return keys[0] || 'company'
}
const activeTab = ref(initialTab())
function switchTab(key: string): void {
  if (activeTab.value === key) return
  notice.value = ''
  saveError.value = ''
  activeTab.value = key
  router.replace({ path: '/admin/system', query: { tab: key } }).catch(() => {})
}

const notice = ref('')
const saveError = ref('')
const loadError = ref('')
const uploading = ref('')
const brandSaving = ref(false)
const menuSaving = ref(false)
const pickerVisible = ref(false)
const pickerTarget = ref<keyof Pick<AdminBrand, 'railLogo' | 'loginLogo' | 'favicon'>>('railLogo')
const systemInfo = ref<Record<string, string>>({})
const knownMenus = ref<any[]>([])
const rebuild = ref<any>(null)
const retrying = ref(false)

const brandForm = reactive<AdminBrand>({ ...adminBrand })
const brandSnapshot = ref('')
const brandDirty = computed(() => JSON.stringify(brandForm) !== brandSnapshot.value)

const menuDraft = reactive<AdminMenuConfig>({ groups: [], items: {} })
const menuDefaults = ref<AdminMenuConfig>(defaultMenuConfig())
const menuSnapshot = ref('')
const menuDirty = computed(() => JSON.stringify(menuDraft) !== menuSnapshot.value)

function brandSnapshotValue(): string {
  return JSON.stringify({ railLogo: brandForm.railLogo || '', brandName: brandForm.brandName || '', brandSub: brandForm.brandSub || '', loginLogo: brandForm.loginLogo || '', favicon: brandForm.favicon || '' })
}
function menuSnapshotValue(): string {
  return JSON.stringify({ groups: menuDraft.groups, items: menuDraft.items })
}
function cloneMenu(config: AdminMenuConfig): AdminMenuConfig {
  return normalizeMenuConfig(JSON.parse(JSON.stringify(config)))
}
function applyMenuToDraft(config: AdminMenuConfig): void {
  const next = cloneMenu(config)
  menuDraft.groups = next.groups
  menuDraft.items = next.items
  menuSnapshot.value = menuSnapshotValue()
}
function applyBrandToForm(brand: Partial<AdminBrand>): void {
  brandForm.railLogo = brand.railLogo || ''
  brandForm.brandName = brand.brandName || adminBrand.brandName
  brandForm.brandSub = brand.brandSub || adminBrand.brandSub
  brandForm.loginLogo = brand.loginLogo || ''
  brandForm.favicon = brand.favicon || '/favicon.svg'
  brandSnapshot.value = brandSnapshotValue()
}

async function loadSystemSettings(): Promise<void> {
  if (!canSystemView.value) return
  loadError.value = ''
  try {
    const data = (await api.adminUi.getSystemSettings()) || {}
    const brand = (data.brand || {}) as Partial<AdminBrand>
    applyBrand(brand)
    applyBrandToForm(adminBrand)
    const menu = data.menu || {}
    const defaults = normalizeMenuConfig((menu.defaults || menu) as AdminMenuConfig)
    menuDefaults.value = defaults
    applyMenuToDraft({ groups: (menu.groups || defaults.groups) as any, items: (menu.items || defaults.items) as any })
    adminMenuConfig.value = normalizeMenuConfig({ groups: menuDraft.groups, items: menuDraft.items })
    systemInfo.value = (data.systemInfo || {}) as Record<string, string>
    knownMenus.value = Array.isArray(data.knownMenus) ? data.knownMenus : []
  } catch (err: unknown) {
    loadError.value = '加载系统设置失败：' + (err instanceof Error ? err.message : String(err))
  }
}

async function saveBrand(): Promise<void> {
  if (!canSystemEdit.value || brandSaving.value) return
  saveError.value = ''
  notice.value = ''
  if (brandForm.brandName.trim().length > 20) { saveError.value = '后台名称不能超过 20 个字符'; return }
  if (brandForm.brandSub.trim().length > 30) { saveError.value = '后台副标题不能超过 30 个字符'; return }
  brandSaving.value = true
  try {
    const saved = (await api.adminUi.saveBrand({
      'admin.brand.logo': brandForm.railLogo.trim(),
      'admin.brand.name': brandForm.brandName.trim(),
      'admin.brand.sub': brandForm.brandSub.trim(),
      'admin.login.logo': brandForm.loginLogo.trim(),
      'admin.brand.favicon': brandForm.favicon.trim(),
    })) as Partial<AdminBrand>
    applyBrand(saved)
    applyBrandToForm(adminBrand)
    notice.value = 'Logo 配置已保存，侧栏/登录页即时生效'
  } catch (err: unknown) {
    saveError.value = '保存Logo配置失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    brandSaving.value = false
  }
}

function openPicker(target: keyof Pick<AdminBrand, 'railLogo' | 'loginLogo' | 'favicon'>): void {
  if (!canSystemEdit.value) return
  pickerTarget.value = target
  pickerVisible.value = true
}
function onPickImage(url: string): void {
  pickerVisible.value = false
  if (!url) return
  if (pickerTarget.value === 'railLogo') brandForm.railLogo = url
  else if (pickerTarget.value === 'loginLogo') brandForm.loginLogo = url
  else brandForm.favicon = url
}
async function onBrandFile(event: Event, target: keyof Pick<AdminBrand, 'railLogo' | 'loginLogo' | 'favicon'>): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canSystemEdit.value) return
  uploading.value = target
  saveError.value = ''
  try {
    const res = await api.upload.image(file, 'logo')
    if (res && typeof res.url === 'string') {
      if (target === 'railLogo') brandForm.railLogo = res.url
      else if (target === 'loginLogo') brandForm.loginLogo = res.url
      else brandForm.favicon = res.url
    }
  } catch (err: unknown) {
    saveError.value = '上传失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    uploading.value = ''
  }
}

const sortedDraftGroups = computed(() => {
  return [...menuDraft.groups].sort((a, b) => Number(a.order || 0) - Number(b.order || 0) || a.id.localeCompare(b.id))
})
function itemsOfGroup(groupId: string): Array<AdminMenuItemConfig & { path: string; orderIndex: number }> {
  const list = Object.entries(menuDraft.items)
    .filter(([, item]) => item.group === groupId)
    .map(([path, item]) => ({ ...item, path }))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0) || a.path.localeCompare(b.path))
  return list.map((item, index) => ({ ...item, orderIndex: index }))
}
function addGroup(): void {
  if (!canSystemEdit.value) return
  if (menuDraft.groups.length >= 12) { saveError.value = '菜单分组最多 12 个'; return }
  const maxOrder = Math.max(0, ...menuDraft.groups.map((g) => Number(g.order || 0)))
  menuDraft.groups.push({ id: 'custom-' + Date.now().toString(36), label: '新分组', order: maxOrder + 1 })
}
function deleteGroup(groupId: string): void {
  if (!canSystemEdit.value || groupId === 'system' || itemsOfGroup(groupId).length > 0) return
  const index = menuDraft.groups.findIndex((g) => g.id === groupId)
  if (index >= 0) menuDraft.groups.splice(index, 1)
}
function moveGroup(groupId: string, delta: number): void {
  if (!canSystemEdit.value) return
  const sorted = sortedDraftGroups.value
  const index = sorted.findIndex((g) => g.id === groupId)
  const target = index + delta
  if (index < 0 || target < 0 || target >= sorted.length) return
  const a = sorted[index]
  const b = sorted[target]
  const tmp = a.order
  a.order = b.order
  b.order = tmp
  if (a.order === b.order) {
    sorted.forEach((g, i) => { g.order = i + 1 })
  }
}
function moveItem(path: string, delta: number): void {
  if (!canSystemEdit.value) return
  const item = menuDraft.items[path]
  if (!item) return
  const siblings = itemsOfGroup(item.group)
  const index = siblings.findIndex((s) => s.path === path)
  const target = index + delta
  if (index < 0 || target < 0 || target >= siblings.length) return
  const a = menuDraft.items[siblings[index].path]
  const b = menuDraft.items[siblings[target].path]
  const tmp = a.order
  a.order = b.order
  b.order = tmp
  if (a.order === b.order) {
    siblings.forEach((s, i) => { menuDraft.items[s.path].order = i + 1 })
  }
}
function resetMenuDefaults(): void {
  if (!canSystemEdit.value) return
  const next = cloneMenu(menuDefaults.value)
  menuDraft.groups = next.groups
  menuDraft.items = next.items
}
async function saveMenu(): Promise<void> {
  if (!canSystemEdit.value || menuSaving.value) return
  saveError.value = ''
  notice.value = ''
  for (const g of menuDraft.groups) {
    if (!g.label.trim()) { saveError.value = '菜单分组名称不能为空'; return }
    if (!Number.isInteger(Number(g.order)) || Number(g.order) < 0) { saveError.value = '菜单分组排序必须是非负整数'; return }
  }
  for (const [path, item] of Object.entries(menuDraft.items)) {
    if (!item.label.trim()) { saveError.value = '菜单名称不能为空：' + path; return }
    if (!Number.isInteger(Number(item.order)) || Number(item.order) < 0) { saveError.value = '菜单排序必须是非负整数：' + path; return }
  }
  menuSaving.value = true
  try {
    const saved = await api.adminUi.saveMenu({ groups: menuDraft.groups, items: menuDraft.items })
    const normalized = normalizeMenuConfig(saved)
    adminMenuConfig.value = normalized
    applyMenuToDraft(normalized)
    notice.value = '菜单配置已保存，侧栏与面包屑即时生效'
  } catch (err: unknown) {
    saveError.value = '保存菜单配置失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    menuSaving.value = false
  }
}

const rebuildTime = computed(() => {
  const t = rebuild.value?.finishedAt || rebuild.value?.startedAt || rebuild.value?.createdAt
  return t ? String(t).replace('T', ' ').slice(0, 16) : '-'
})
const rebuildLabel = computed(() => {
  const status = rebuild.value?.status
  if (status === 'PENDING') return '已排队，等待自动更新'
  if (status === 'BUILDING') return '构建中'
  if (status === 'BUILD_SUCCESS' || status === 'DEPLOYING') return '部署中'
  if (status === 'SUCCESS') return '更新成功'
  if (status === 'FAILED') return '更新失败'
  return '暂无更新记录'
})
const rebuildTone = computed(() => rebuild.value?.status === 'FAILED' ? 'danger' : (rebuild.value?.status === 'SUCCESS' ? 'ok' : 'neutral'))

async function loadRebuild(): Promise<void> {
  try { rebuild.value = await api.rebuild.latest() } catch { rebuild.value = null }
}
async function retryRebuild(): Promise<void> {
  if (!canSystemEdit.value || retrying.value) return
  retrying.value = true
  saveError.value = ''
  notice.value = ''
  try {
    await api.rebuild.trigger('系统维护手动重试')
    notice.value = '已提交重建任务，请稍后刷新状态'
    window.setTimeout(loadRebuild, 1200)
  } catch (err: unknown) {
    saveError.value = '重试失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    retrying.value = false
  }
}

const anyDirty = computed(() => (activeTab.value === 'brand' && brandDirty.value) || (activeTab.value === 'menu' && menuDirty.value))
const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)
function cancelLeave(): void {
  leaveVisible.value = false
  pendingLeave.value = null
}
function confirmLeave(): void {
  leaveVisible.value = false
  const target = pendingLeave.value
  pendingLeave.value = null
  if (activeTab.value === 'brand') brandSnapshot.value = brandSnapshotValue()
  if (activeTab.value === 'menu') menuSnapshot.value = menuSnapshotValue()
  if (target) router.push(target)
}
onBeforeRouteLeave((to) => {
  if (!anyDirty.value) return true
  pendingLeave.value = to.fullPath
  leaveVisible.value = true
  return false
})
function beforeUnload(event: BeforeUnloadEvent): void {
  if (!anyDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(async () => {
  window.addEventListener('beforeunload', beforeUnload)
  await loadSystemSettings()
  loadRebuild()
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>

<style scoped>
.sys-tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: var(--r-sm); align-self: flex-start; }
.copy-tab { height: 30px; padding: 0 14px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); white-space: nowrap; }
.copy-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.field-group { padding: 20px; }
.field-group h3 { margin: 0 0 4px; font-size: 14px; }
.group-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.group-dirty { color: var(--red-text); font-size: 12px; }
.group-desc { margin: 4px 0 14px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.brand-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.brand-grid .is-wide { grid-column: 1 / -1; }
.logo-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.logo-preview { flex: none; display: inline-flex; align-items: center; justify-content: center; overflow: hidden; background: #eef3f7; border: 1px solid var(--line); border-radius: var(--r-sm); }
.logo-preview img { width: 100%; height: 100%; object-fit: contain; display: block; }
.logo-preview.is-mark { width: 48px; height: 48px; background: #131619; border-radius: var(--r-sm); }
.logo-preview.is-mark .default-dot { width: 11px; height: 11px; border-radius: 999px; background: var(--lime); box-shadow: 0 0 0 4px rgba(130, 221, 45, .2), 0 0 12px rgba(130, 221, 45, .6); }
.logo-preview.is-login { width: 48px; height: 48px; background: #fff; font-weight: 700; color: var(--ink); }
.logo-preview.is-favicon { width: 36px; height: 36px; }
.logo-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.upload-btn { position: relative; overflow: hidden; cursor: pointer; }
.upload-btn input[type='file'] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.upload-btn.disabled { opacity: .55; pointer-events: none; }
.panel-save-row { display: flex; justify-content: flex-end; margin-top: 16px; }
.menu-head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.menu-group-list { display: flex; flex-direction: column; gap: 14px; }
.menu-group-card { border: 1px solid var(--line); border-radius: var(--r-sm); padding: 12px; background: var(--surface-solid); }
.menu-group-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.menu-group-index { width: 20px; height: 20px; border-radius: 999px; background: var(--blue-soft); color: var(--blue); font-size: 11.5px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
.menu-group-label { width: 180px; height: 30px; font-size: 12.5px; font-weight: 600; }
.menu-order-label { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--ink-muted); }
.menu-order-input { width: 72px; height: 28px; font-size: 12px; }
.menu-group-count { font-size: 12px; color: var(--ink-muted); margin-left: auto; }
.menu-item-list { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.menu-item-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 6px 8px; border: 1px solid var(--line); border-radius: var(--r-xs); background: #fff; }
.menu-item-path { width: 210px; font-size: 11px; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.menu-item-label { width: 160px; height: 28px; font-size: 12.5px; }
.menu-item-group { width: 150px; height: 28px; font-size: 12px; }
.menu-group-empty { margin-top: 8px; padding: 10px; text-align: center; font-size: 12px; color: var(--ink-muted); border: 1px dashed var(--line-strong); border-radius: var(--r-xs); }
.sys-info-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.sys-info-grid > div { border: 1px solid var(--line); border-radius: var(--r-xs); padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; background: var(--surface-solid); }
.sys-info-grid > div.is-wide { grid-column: 1 / -1; }
.sys-info-grid span { font-size: 11.5px; color: var(--ink-muted); }
.sys-info-grid strong { font-size: 13px; font-weight: 600; }
.maintenance-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
.rebuild-card { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-sm); font-size: 12.5px; background: var(--surface-solid); }
.rebuild-time { color: var(--ink-2); }
.rebuild-error { color: var(--red-text); }
@media (max-width: 900px) {
  .brand-grid, .sys-info-grid { grid-template-columns: 1fr; }
  .menu-item-path { width: 100%; }
}
</style>
