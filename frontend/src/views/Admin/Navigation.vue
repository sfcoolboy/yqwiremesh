<template>
  <div class="a-page has-action-bar">
    <PageHeader title="导航管理" desc="维护前台主导航、下拉子项与产品分组落地页" />

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <div class="nav-tabs a-groove">
        <button type="button" :class="['nav-tab', { active: tab === 'menu' }]" @click="tab = 'menu'">导航结构</button>
        <button type="button" :class="['nav-tab', { active: tab === 'group' }]" @click="tab = 'group'">导航分组</button>
      </div>

      <Panel flush v-if="tab === 'menu'" title="导航结构" :meta="'共 ' + menus.length + ' 个一级项'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>类型</th>
                <th>分组 / 链接</th>
                <th>排序</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="menu in menus" :key="menu.id">
                <tr>
                  <td><span class="menu-name">{{ menu.label }}</span></td>
                  <td><StatusTag :tone="menu.itemType === 'GROUP' ? 'info' : 'neutral'">{{ menu.itemType === 'GROUP' ? '产品分组' : '普通链接' }}</StatusTag></td>
                  <td class="mono ellipsis" style="max-width: 320px">{{ menu.itemType === 'GROUP' ? (menu.groupSlug || menu.groupName || '-') : menu.linkUrl }}</td>
                  <td class="tnum">{{ menu.sort }}</td>
                  <td><StatusTag :tone="contentStateTone(menu)">{{ contentStateLabel(menu) }}</StatusTag></td>
                  <td class="col-actions">
                    <div class="a-row-actions">
                      <button v-if="canManage && menu.itemType === 'LINK'" type="button" class="a-btn a-btn-text" @click="openMenuForm(undefined, menu)">加子项</button>
                      <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="openMenuForm(menu)">编辑</button>
                      <button v-if="canManage" type="button" class="a-btn a-btn-text is-danger" @click="requestDeleteMenu(menu)">删除</button>
                    </div>
                  </td>
                </tr>
                <tr v-for="child in (menu.children || [])" :key="child.id" class="child-row">
                  <td><span class="child-name"><span class="child-indent" aria-hidden="true">└</span>{{ child.label }}</span></td>
                  <td><StatusTag tone="neutral">子项</StatusTag></td>
                  <td class="mono ellipsis" style="max-width: 320px">{{ child.linkUrl }}</td>
                  <td class="tnum">{{ child.sort }}</td>
                  <td><StatusTag :tone="contentStateTone(child)">{{ contentStateLabel(child) }}</StatusTag></td>
                  <td class="col-actions">
                    <div class="a-row-actions">
                      <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="openMenuForm(child, menu)">编辑</button>
                      <button v-if="canManage" type="button" class="a-btn a-btn-text is-danger" @click="requestDeleteMenu(child)">删除</button>
                    </div>
                  </td>
                </tr>
              </template>
              <tr v-if="!menus.length">
                <td colspan="6"><EmptyState title="暂无导航" desc="点右下角「新增一级导航」开始" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel flush v-else title="导航分组" :meta="'共 ' + groups.length + ' 个'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>Slug</th>
                <th>排序</th>
                <th>介绍</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="group in groups" :key="group.id">
                <td>{{ group.name }}</td>
                <td class="mono">/{{ group.slug }}</td>
                <td class="tnum">{{ group.sort }}</td>
                <td><span class="ellipsis" style="max-width: 320px">{{ group.description || '—' }}</span></td>
                <td><StatusTag :tone="contentStateTone(group)">{{ contentStateLabel(group) }}</StatusTag></td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="openGroupForm(group)">编辑</button>
                    <button v-if="canManage" type="button" class="a-btn a-btn-text is-danger" @click="requestDeleteGroup(group)">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!groups.length">
                <td colspan="6"><EmptyState title="暂无导航分组" desc="点右下角「新增导航分组」开始" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>

    <div v-if="menuModalOpen" class="a-modal-overlay" @click.self="closeMenuForm">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="nav-menu-title">
        <div class="a-modal-head">
          <h2 id="nav-menu-title" class="a-modal-title">{{ menuEditing?.id ? '编辑导航' : (menuParent ? '新增子项' : '新增导航') }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field is-wide">
              <span class="a-field-label">显示文字 <span class="req">*</span></span>
              <input ref="menuLabelRef" v-model="menuForm.label" class="a-input" maxlength="60" placeholder="如 Cable" />
            </label>
            <label class="a-field">
              <span class="a-field-label">类型 <span class="req">*</span></span>
              <select v-model="menuForm.itemType" class="a-select" :disabled="!!menuParent">
                <option value="GROUP">产品分组</option>
                <option value="LINK">普通链接</option>
              </select>
            </label>
            <label v-if="menuForm.itemType === 'GROUP'" class="a-field">
              <span class="a-field-label">所属导航分组 <span class="req">*</span></span>
              <select v-model.number="menuForm.groupId" class="a-select">
                <option :value="null">请选择</option>
                <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
              </select>
            </label>
            <label v-else class="a-field">
              <span class="a-field-label">链接地址 <span class="req">*</span></span>
              <input v-model="menuForm.linkUrl" class="a-input" placeholder="/factory 或 https://..." />
            </label>
            <label v-if="menuForm.itemType === 'LINK'" class="a-field">
              <span class="a-field-label">图标（可选）</span>
              <select v-model="menuForm.icon" class="a-select">
                <option value="">无</option>
                <option value="company">Company</option>
                <option value="news">News</option>
                <option value="contact">Contact</option>
                <option value="faq">FAQ</option>
                <option value="certification">Certification</option>
                <option value="datasheet">Datasheet</option>
                <option value="exhibition">Exhibition</option>
                <option value="page">Page</option>
                <option value="cable">Cable</option>
                <option value="member">Steel Member</option>
                <option value="accessory">Accessory</option>
              </select>
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">下拉底部说明（可选）</span>
              <textarea v-model="menuForm.panelNote" class="a-textarea" rows="2" maxlength="500" />
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="menuForm.sort" class="a-input" type="number" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <select v-model="menuForm.status" class="a-select"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
            </label>
          </div>
          <p v-if="menuError" ref="menuErrorRef" class="a-field-error" role="alert">{{ menuError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="closeMenuForm">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="saveMenu">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="groupModalOpen" class="a-modal-overlay" @click.self="closeGroupForm">
      <div class="a-modal a-modal-lg" role="dialog" aria-modal="true" aria-labelledby="nav-group-title">
        <div class="a-modal-head">
          <h2 id="nav-group-title" class="a-modal-title">{{ groupEditing?.id ? '编辑导航分组' : '新增导航分组' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">分组名称 <span class="req">*</span></span>
              <input v-model="groupForm.name" class="a-input" maxlength="100" placeholder="如 Cable" />
            </label>
            <label class="a-field">
              <span class="a-field-label">URL Slug</span>
              <input v-model="groupForm.slug" class="a-input" maxlength="120" placeholder="留空自动生成，如 cable" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">分组介绍</span>
              <textarea v-model="groupForm.description" class="a-textarea" rows="3" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">下拉底部说明</span>
              <textarea v-model="groupForm.panelNote" class="a-textarea" rows="2" maxlength="500" />
            </label>
            <div class="a-field is-wide">
              <span class="a-field-label">分组图片</span>
              <div class="image-row">
                <input v-model="groupForm.imageUrl" class="a-input" placeholder="/uploads/..." />
                <button type="button" class="a-btn a-btn-secondary" @click="pickerVisible = true">从图片库选择</button>
              </div>
              <img v-if="groupForm.imageUrl" :src="groupForm.imageUrl" class="preview" alt="分组图片预览" />
            </div>
            <label class="a-field">
              <span class="a-field-label">SEO 标题</span>
              <input v-model="groupForm.seoTitle" class="a-input" maxlength="200" />
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="groupForm.sort" class="a-input" type="number" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">SEO 描述</span>
              <textarea v-model="groupForm.seoDescription" class="a-textarea" rows="2" maxlength="500" />
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <select v-model="groupForm.status" class="a-select"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
            </label>
          </div>
          <p v-if="groupError" class="a-field-error" role="alert">{{ groupError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="closeGroupForm">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="saveGroup">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除确认"
      :message="deleteMessage"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
    <ConfirmDialog
      :visible="offlineConfirmVisible"
      :title="offlineConfirmTitle"
      :message="offlineConfirmMessage"
      confirm-text="确认下线并保存"
      :loading="saving"
      @cancel="cancelOffline"
      @confirm="confirmOffline"
    />
    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
    <AdminActionBar v-if="canManage">
      <button type="button" class="a-btn a-btn-secondary" @click="openGroupForm()">新增导航分组</button>
      <button type="button" class="a-btn a-btn-primary" @click="openMenuForm()">新增一级导航</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, nextTick } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import { contentStateLabel, contentStateTone, isOfflineTransition } from '../../utils/contentStatus'
import ImagePicker from '../../components/ImagePicker.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

const canManage = hasPermission('navigation.manage')
const loading = ref(true)
const tab = ref('menu')
const saving = ref(false)
const deleting = ref(false)
const pageError = ref('')
const pageNotice = ref('')
const offlineConfirmVisible = ref(false)
const offlineConfirmTitle = ref('下线导航')
const offlineConfirmMessage = ref('')
let pendingOfflineAction: (() => Promise<void>) | null = null
const deleteTarget = ref<{ type: 'menu' | 'group'; item: any } | null>(null)
const menus = ref<any[]>([])
const groups = ref<any[]>([])
const menuModalOpen = ref(false)
const menuEditing = ref<any>(null)
const menuParent = ref<any>(null)
const menuError = ref('')
const menuLabelRef = ref<HTMLInputElement | null>(null)
const menuErrorRef = ref<HTMLElement | null>(null)
const groupModalOpen = ref(false)
const groupEditing = ref<any>(null)
const groupError = ref('')
const pickerVisible = ref(false)

const menuForm = ref<any>({ label: '', itemType: 'GROUP', groupId: null, linkUrl: '', icon: '', panelNote: '', sort: 0, status: 'PUBLISHED' })
const groupForm = ref<any>({ name: '', slug: '', description: '', panelNote: '', imageUrl: '', seoTitle: '', seoDescription: '', sort: 0, status: 'PUBLISHED' })

async function load() {
  loading.value = true
  try {
    const [menuData, groupData] = await Promise.all([api.navigation.adminList(), api.navigation.groups.list()])
    menus.value = Array.isArray(menuData) ? menuData : []
    groups.value = Array.isArray(groupData) ? groupData : []
  } catch (err: any) {
    pageError.value = '加载失败：' + (err?.message || '')
  } finally {
    loading.value = false
  }
}

function showMenuError(message: string) {
  menuError.value = message
  nextTick(() => {
    menuErrorRef.value?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}
function openMenuForm(menu?: any, parent?: any) {
  menuError.value = ''
  menuEditing.value = menu || null
  menuParent.value = parent || null
  menuForm.value = menu
    ? { label: menu.label, itemType: menu.itemType, groupId: menu.groupId, linkUrl: menu.linkUrl || '', icon: menu.icon || '', panelNote: menu.panelNote || '', sort: menu.sort || 0, status: menu.status || 'PUBLISHED' }
    : { label: '', itemType: parent ? 'LINK' : 'GROUP', groupId: null, linkUrl: '', icon: '', panelNote: '', sort: 0, status: 'PUBLISHED' }
  menuModalOpen.value = true
  nextTick(() => menuLabelRef.value?.focus())
}
function closeMenuForm() { menuModalOpen.value = false }
function askOffline(title: string, message: string, action: () => Promise<void>) {
  offlineConfirmTitle.value = title
  offlineConfirmMessage.value = message
  pendingOfflineAction = action
  offlineConfirmVisible.value = true
}

function cancelOffline() {
  if (saving.value) return
  offlineConfirmVisible.value = false
  pendingOfflineAction = null
}

async function confirmOffline() {
  if (!pendingOfflineAction) return
  const action = pendingOfflineAction
  pendingOfflineAction = null
  try {
    await action()
    offlineConfirmVisible.value = false
  } finally {
    if (saving.value) saving.value = false
  }
}

async function persistMenu() {
  saving.value = true
  try {
    const payload = { ...menuForm.value, parentId: menuParent.value?.id || menuEditing.value?.parentId || null }
    if (menuEditing.value?.id) await api.navigation.update(menuEditing.value.id, payload)
    else await api.navigation.create(payload)
    menuModalOpen.value = false
    pageNotice.value = '导航已保存'
    await load()
  } catch (err: any) {
    menuError.value = err?.message || '保存失败'
  } finally { saving.value = false }
}

async function saveMenu() {
  menuError.value = ''
  if (!menuForm.value.label.trim()) { showMenuError('请填写显示文字'); return }
  if (menuForm.value.itemType === 'GROUP' && !menuForm.value.groupId) { showMenuError('请选择导航分组'); return }
  if (menuForm.value.itemType === 'LINK' && !menuForm.value.linkUrl.trim()) { showMenuError('请填写链接地址'); return }
  if (isOfflineTransition(menuEditing.value, menuForm.value.status)) {
    askOffline(
      '下线导航',
      `确定将导航「${menuForm.value.label}」下线并保存吗？下线后前台主导航将不再展示该项；网站约 2–10 分钟后更新。`,
      persistMenu,
    )
    return
  }
  await persistMenu()
}
function requestDeleteMenu(menu: any) {
  deleteTarget.value = { type: 'menu', item: menu }
}
function requestDeleteGroup(group: any) {
  deleteTarget.value = { type: 'group', item: group }
}
const deleteMessage = computed(() => deleteTarget.value
  ? `确定删除${deleteTarget.value.type === 'menu' ? '导航' : '导航分组'}「${deleteTarget.value.item.label || deleteTarget.value.item.name}」吗？删除后不可恢复。`
  : '')
async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  pageError.value = ''
  pageNotice.value = ''
  try {
    if (deleteTarget.value.type === 'menu') await api.navigation.delete(deleteTarget.value.item.id)
    else await api.navigation.groups.delete(deleteTarget.value.item.id)
    deleteTarget.value = null
    pageNotice.value = '已删除'
    await load()
  } catch (err: any) {
    pageError.value = '删除失败：' + (err?.message || '')
    deleteTarget.value = null
  } finally {
    deleting.value = false
  }
}

function openGroupForm(group?: any) {
  groupError.value = ''
  groupEditing.value = group || null
  groupForm.value = group
    ? { name: group.name, slug: group.slug, description: group.description || '', panelNote: group.panelNote || '', imageUrl: group.imageUrl || '', seoTitle: group.seoTitle || '', seoDescription: group.seoDescription || '', sort: group.sort || 0, status: group.status || 'PUBLISHED' }
    : { name: '', slug: '', description: '', panelNote: '', imageUrl: '', seoTitle: '', seoDescription: '', sort: 0, status: 'PUBLISHED' }
  groupModalOpen.value = true
}
function closeGroupForm() { groupModalOpen.value = false }
async function persistGroup() {
  saving.value = true
  try {
    if (groupEditing.value?.id) await api.navigation.groups.update(groupEditing.value.id, groupForm.value)
    else await api.navigation.groups.create(groupForm.value)
    groupModalOpen.value = false
    pageNotice.value = '导航分组已保存'
    await load()
  } catch (err: any) {
    groupError.value = err?.message || '保存失败'
  } finally { saving.value = false }
}

async function saveGroup() {
  groupError.value = ''
  if (!groupForm.value.name.trim()) { groupError.value = '请填写分组名称'; return }
  if (isOfflineTransition(groupEditing.value, groupForm.value.status)) {
    askOffline(
      '下线导航分组',
      `确定将导航分组「${groupForm.value.name}」下线并保存吗？下线后对应前台导航分组将不再展示；网站约 2–10 分钟后更新。`,
      persistGroup,
    )
    return
  }
  await persistGroup()
}
function onPickImage(url: string) {
  groupForm.value.imageUrl = url
  pickerVisible.value = false
}

onMounted(load)
</script>

<style scoped>
.nav-tabs { display: inline-flex; align-self: flex-start; padding: 3px; border-radius: var(--r-sm); gap: 2px; }
.nav-tab { height: 30px; padding: 0 16px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); }
.nav-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.menu-name { font-weight: 600; }
.child-name { display: inline-flex; align-items: center; gap: 6px; color: var(--ink-2); padding-left: 14px; }
.child-indent { color: var(--ink-faint); }
.child-row td { background: var(--surface-solid); }
.image-row { display: flex; align-items: center; gap: 8px; }
.preview { width: 120px; height: 120px; object-fit: cover; border-radius: var(--r-sm); border: 1px solid var(--line); display: block; margin-top: 10px; }
</style>
