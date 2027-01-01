<template>
  <div class="a-page has-action-bar">
    <PageHeader title="角色权限设置" desc="按角色配置功能权限、数据范围与负责人能力" />

    <div class="a-stack">
      <Panel flush title="角色列表" :meta="'共 ' + roles.length + ' 条'">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>角色名称</th>
                <th>角色编码</th>
                <th>类型</th>
                <th>用户数</th>
                <th>功能权限</th>
                <th>数据范围</th>
                <th>负责人能力</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in roles" :key="r.id">
                <td>{{ r.roleName }}</td>
                <td class="mono">{{ r.roleCode }}</td>
                <td><StatusTag :tone="r.systemRole ? 'info' : 'neutral'">{{ r.systemRole ? '系统角色' : '自定义角色' }}</StatusTag></td>
                <td class="tnum">{{ r.userCount }}</td>
                <td>{{ r.permissions?.length || 0 }} 项</td>
                <td>{{ dataScopeText(r) }}</td>
                <td>{{ assignableText(r) }}</td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canView" type="button" class="a-btn a-btn-text" @click="openView(r)">查看</button>
                    <button v-if="canEdit" type="button" class="a-btn a-btn-text" @click="openEdit(r)">编辑</button>
                    <button v-if="canCreate" type="button" class="a-btn a-btn-text" @click="openClone(r)">克隆</button>
                    <button v-if="canDelete && !r.systemRole" type="button" class="a-btn a-btn-text is-danger" @click="deleteTarget = r">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!roles.length">
                <td colspan="8">
                  <EmptyState title="暂无角色" desc="点右下角「新建角色」开始" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>

    <div v-if="modalOpen" class="a-modal-overlay" @click.self="modalOpen = false">
      <div class="a-modal a-modal-lg" role="dialog" aria-modal="true" aria-labelledby="role-modal-title">
        <div class="a-modal-head">
          <h2 id="role-modal-title" class="a-modal-title">{{ editingId ? '编辑角色' : '新建角色' }}</h2>
          <p class="a-modal-sub">保存后立即生效；系统角色不可删除</p>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">角色名称 <span class="req">*</span></span>
              <input v-model="form.roleName" class="a-input" maxlength="100" />
            </label>
            <label class="a-field">
              <span class="a-field-label">角色编码{{ editingId ? '（不可修改）' : '（留空自动生成）' }}</span>
              <input v-model="form.roleCode" class="a-input" :disabled="!!editingId" maxlength="50" placeholder="如 SALES_ASSISTANT" />
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">描述</span>
              <input v-model="form.description" class="a-input" maxlength="200" />
            </label>
            <label v-if="!isSuperAdminEditing" class="a-field is-wide checkbox-field">
              <span class="a-field-label">状态</span>
              <span class="a-row" style="gap: 6px"><input type="checkbox" class="a-checkbox" v-model="form.active" /> 启用该角色</span>
            </label>
          </div>

          <div class="perm-section">
            <div class="perm-title">数据权限</div>
            <div class="matrix-wrap">
              <table class="matrix-table">
                <thead>
                  <tr>
                    <th>模块</th>
                    <th>数据范围</th>
                    <th v-if="hasAssigneeModule">可作为负责人</th>
                    <th v-if="hasAssigneeModule">必须填工作邮箱</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="m in modules" :key="m.moduleCode">
                    <td>{{ m.moduleName }}</td>
                    <td>
                      <select v-model="form.dataScopes[m.moduleCode]" class="a-select matrix-select">
                        <option v-for="code in moduleScopeOptions(m)" :key="code" :value="code">
                          {{ scopeText(code) }}
                        </option>
                      </select>
                    </td>
                    <template v-if="m.supportAssignee && form.capabilities[m.moduleCode]">
                      <td class="matrix-cell">
                        <input type="checkbox" class="a-checkbox" v-model="form.capabilities[m.moduleCode].assignable" />
                      </td>
                      <td class="matrix-cell">
                        <input
                          type="checkbox"
                          class="a-checkbox"
                          v-model="form.capabilities[m.moduleCode].requireWorkEmail"
                          :disabled="!form.capabilities[m.moduleCode].assignable"
                        />
                      </td>
                    </template>
                  </tr>
                  <tr v-if="!modules.length"><td colspan="4"><EmptyState title="暂无已注册的数据模块" /></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="perm-section">
            <div class="perm-title">功能权限</div>
            <template v-for="section in permissionSections" :key="section.title">
              <div class="perm-subtitle">{{ section.title }}</div>
              <div v-for="group in section.groups" :key="group.menu.permissionCode" class="perm-group">
              <label class="perm-menu">
                <input
                  type="checkbox"
                  class="a-checkbox"
                  :checked="isGroupAllChecked(group)"
                  :indeterminate="isGroupIndeterminate(group)"
                  @change="toggleGroup(group, ($event.target as HTMLInputElement).checked)"
                />
                <strong>{{ permissionLabel(group.menu) }}</strong>
              </label>
              <div class="perm-actions">
                <label class="perm-action">
                  <input
                    type="checkbox"
                    class="a-checkbox"
                    :checked="isChecked(group.menu.permissionCode)"
                    @change="togglePermission(group.menu.permissionCode, ($event.target as HTMLInputElement).checked)"
                  />
                  查询
                </label>
                <label v-for="action in group.actions" :key="action.permissionCode" class="perm-action">
                  <input
                    type="checkbox"
                    class="a-checkbox"
                    :checked="isChecked(action.permissionCode)"
                    @change="togglePermission(action.permissionCode, ($event.target as HTMLInputElement).checked)"
                  />
                  {{ action.permissionName }}
                </label>
              </div>
              </div>
            </template>
          </div>
          <p v-if="saveError" class="a-field-error" role="alert">{{ saveError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="modalOpen = false">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <DetailDialog
      :visible="!!viewTarget"
      title="角色详情"
      :fields="viewFields"
      @close="viewTarget = null"
    >
      <div class="perm-view">
        <div class="perm-view-title">功能权限</div>
        <template v-for="section in permissionSections" :key="section.title">
          <div class="perm-view-subtitle">{{ section.title }}</div>
          <div v-for="group in section.groups" :key="group.menu.permissionCode" class="perm-view-group">
          <div class="perm-view-module">{{ permissionLabel(group.menu) }}</div>
          <label class="perm-view-child">
            <input type="checkbox" disabled :checked="roleChecked(group.menu.permissionCode)" />
            查询
          </label>
          <label v-for="action in group.actions" :key="action.permissionCode" class="perm-view-child">
            <input type="checkbox" disabled :checked="roleChecked(action.permissionCode)" />
            {{ action.permissionName }}
          </label>
          </div>
        </template>
      </div>
    </DetailDialog>
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除角色"
      :message="'确定要删除角色「' + (deleteTarget?.roleName || '') + '」吗？删除前必须先迁移该角色下的用户。'"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
    <AdminActionBar v-if="canCreate">
      <button type="button" class="a-btn a-btn-primary" @click="openCreate()">新建角色</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

interface RoleDetail {
  id: number
  roleCode: string
  roleName: string
  description?: string
  systemRole?: boolean
  assignable?: boolean
  requireWorkEmail?: boolean
  active?: boolean
  permissions?: string[]
  dataScopes?: Record<string, string>
  moduleCapabilities?: ModuleCapabilityItem[]
  userCount?: number
}

interface ModuleCapabilityItem {
  moduleCode: string
  assignable?: boolean
  requireWorkEmail?: boolean
}

interface DataModuleItem {
  moduleCode: string
  moduleName: string
  scopeOptions: string
  supportAssignee?: boolean
}

interface PermissionItem {
  id: number
  permissionCode: string
  permissionName: string
  permissionType: string
  parentCode?: string
}

const canView = computed(() => hasPermission('role.view'))
const canCreate = computed(() => hasPermission('role.create'))
const canEdit = computed(() => hasPermission('role.edit'))
const canDelete = computed(() => hasPermission('role.delete'))
const roles = ref<RoleDetail[]>([])
const permissions = ref<PermissionItem[]>([])
const modules = ref<DataModuleItem[]>([])
const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const saveError = ref('')
const viewTarget = ref<RoleDetail | null>(null)
const viewFields = computed(() => {
  const r = viewTarget.value
  if (!r) return []
  return [
    { label: '角色名称', value: r.roleName },
    { label: '角色编码', value: r.roleCode },
    { label: '描述', value: r.description || '' },
    { label: '类型', value: r.systemRole ? '系统角色' : '自定义角色' },
    { label: '用户数', value: String(r.userCount ?? 0) },
    { label: '数据范围', value: dataScopeText(r) },
    { label: '负责人能力', value: assignableText(r) },
  ]
})
function roleChecked(code: string): boolean {
  return !!viewTarget.value?.permissions?.includes(code)
}
function openView(r: RoleDetail) {
  viewTarget.value = r
}
const deleteTarget = ref<RoleDetail | null>(null)
const deleting = ref(false)

const SCOPE_LABELS: Record<string, string> = {
  ALL: '全部',
  SELF: '仅本人创建/操作',
  ASSIGNED: '仅分配给本人',
  SELF_ASSIGNED: '本人创建或分配给本人',
  OWN: '仅本人创建',
  OWN_OR_ASSIGNED: '本人创建或分配',
  NONE: '无数据',
}

const hasAssigneeModule = computed(() => modules.value.some((m) => !!m.supportAssignee))

function emptyCapabilities(): Record<string, { assignable: boolean; requireWorkEmail: boolean }> {
  const result: Record<string, { assignable: boolean; requireWorkEmail: boolean }> = {}
  for (const m of modules.value) {
    result[m.moduleCode] = { assignable: false, requireWorkEmail: false }
  }
  return result
}

function emptyScopes(): Record<string, string> {
  const result: Record<string, string> = {}
  for (const m of modules.value) {
    const options = moduleScopeOptions(m)
    result[m.moduleCode] = options.includes('NONE') ? 'NONE' : (options[0] || 'NONE')
  }
  return result
}

function buildCapabilities(role?: RoleDetail) {
  const result = emptyCapabilities()
  for (const cap of role?.moduleCapabilities || []) {
    if (!result[cap.moduleCode]) continue
    result[cap.moduleCode] = {
      assignable: !!cap.assignable,
      requireWorkEmail: !!cap.requireWorkEmail,
    }
  }
  return result
}

function buildScopes(role?: RoleDetail) {
  const result = emptyScopes()
  for (const m of modules.value) {
    const scope = role?.dataScopes?.[m.moduleCode]
    if (scope) result[m.moduleCode] = scope
  }
  return result
}

function moduleScopeOptions(m: DataModuleItem): string[] {
  return (m.scopeOptions || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => !!s)
}

function scopeText(code?: string): string {
  if (!code) return '—'
  return `${SCOPE_LABELS[code] || code}（${code}）`
}

function dataScopeText(role: RoleDetail): string {
  const parts: string[] = []
  for (const m of modules.value) {
    const scope = role.dataScopes?.[m.moduleCode]
    if (!scope) continue
    parts.push(`${m.moduleName}：${scopeText(scope)}`)
  }
  return parts.length ? parts.join('；') : '—'
}

function assignableText(role: RoleDetail): string {
  const names: string[] = []
  for (const cap of role.moduleCapabilities || []) {
    if (!cap.assignable) continue
    const name = modules.value.find((m) => m.moduleCode === cap.moduleCode)?.moduleName
    if (name) names.push(name)
  }
  return names.length ? `可作为${names.join('/')}负责人` : '—'
}

const form = ref({
  roleName: '',
  roleCode: '',
  description: '',
  active: true,
  dataScopes: {} as Record<string, string>,
  capabilities: {} as Record<string, { assignable: boolean; requireWorkEmail: boolean }>,
  permissions: [] as string[],
})

const isSuperAdminEditing = computed(() => roles.value.find((r) => r.id === editingId.value)?.roleCode === 'SUPER_ADMIN')

const permissionGroups = computed(() => {
  const menus = permissions.value.filter((p) => p.permissionType === 'MENU')
  return menus.map((menu) => ({
    menu,
    actions: permissions.value.filter((p) => p.parentCode === menu.permissionCode),
  }))
})

const PAGE_CONFIG_ORDER = ['settings.view', 'faq.view', 'navigation.view', 'home.news.view']
const PAGE_CONFIG_LABELS: Record<string, string> = {
  'navigation.view': '导航管理',
  'settings.view': '首页/About/Contact/News/Company/系统设置（公司信息/全局文案）',
  'faq.view': 'FAQ页配置',
  'home.news.view': '首页展会配置',
}

function permissionLabel(menu: PermissionItem): string {
  return PAGE_CONFIG_LABELS[menu.permissionCode] || menu.permissionName
}

const pageConfigGroups = computed(() =>
  PAGE_CONFIG_ORDER.flatMap((code) => {
    const group = permissionGroups.value.find((item) => item.menu.permissionCode === code)
    return group ? [group] : []
  })
)
const permissionSections = computed(() => {
  const others = permissionGroups.value.filter((group) => !PAGE_CONFIG_ORDER.includes(group.menu.permissionCode) && group.menu.permissionCode !== 'page.view')
  return [
    { title: '页面', groups: pageConfigGroups.value },
    { title: '其他功能权限', groups: others },
  ].filter((section) => section.groups.length > 0)
})

function isChecked(code: string): boolean {
  return form.value.permissions.includes(code)
}

function groupCodes(group: { menu: PermissionItem; actions: PermissionItem[] }): string[] {
  return [group.menu.permissionCode, ...group.actions.map((a) => a.permissionCode)]
}

function isGroupAllChecked(group: { menu: PermissionItem; actions: PermissionItem[] }): boolean {
  return groupCodes(group).every(isChecked)
}

function isGroupIndeterminate(group: { menu: PermissionItem; actions: PermissionItem[] }): boolean {
  const checked = groupCodes(group).filter(isChecked).length
  return checked > 0 && checked < groupCodes(group).length
}

function togglePermission(code: string, checked: boolean) {
  const set = new Set(form.value.permissions)
  if (checked) set.add(code)
  else set.delete(code)
  form.value.permissions = Array.from(set)
}

function toggleGroup(group: { menu: PermissionItem; actions: PermissionItem[] }, checked: boolean) {
  const set = new Set(form.value.permissions)
  for (const code of groupCodes(group)) {
    if (checked) set.add(code)
    else set.delete(code)
  }
  form.value.permissions = Array.from(set)
}

async function load() {
  roles.value = (await api.roles.list()) as RoleDetail[]
  permissions.value = (await api.roles.permissions()) as PermissionItem[]
  modules.value = (await api.roles.modules()) as DataModuleItem[]
}

function openCreate() {
  editingId.value = null
  form.value = {
    roleName: '',
    roleCode: '',
    description: '',
    active: true,
    dataScopes: emptyScopes(),
    capabilities: emptyCapabilities(),
    permissions: [],
  }
  saveError.value = ''
  modalOpen.value = true
}

function openEdit(role: RoleDetail) {
  editingId.value = role.id
  form.value = {
    roleName: role.roleName,
    roleCode: role.roleCode,
    description: role.description || '',
    active: role.active !== false,
    dataScopes: buildScopes(role),
    capabilities: buildCapabilities(role),
    permissions: [...(role.permissions || [])],
  }
  saveError.value = ''
  modalOpen.value = true
}

function openClone(role: RoleDetail) {
  editingId.value = null
  form.value = {
    roleName: `${role.roleName}副本`,
    roleCode: '',
    description: role.description || '',
    active: true,
    dataScopes: buildScopes(role),
    capabilities: buildCapabilities(role),
    permissions: [...(role.permissions || [])],
  }
  saveError.value = ''
  modalOpen.value = true
}

watch(modules, (list) => {
  for (const item of list) {
    if (!form.value.capabilities[item.moduleCode]) {
      form.value.capabilities[item.moduleCode] = { assignable: false, requireWorkEmail: false }
    }
  }
})

async function save() {
  if (!form.value.roleName.trim()) {
    saveError.value = '请填写角色名称'
    return
  }
  if (!editingId.value && form.value.permissions.length === 0) {
    saveError.value = '请至少勾选一项功能权限'
    return
  }
  if (!modules.value.length) {
    saveError.value = '数据模块未加载，请刷新页面后重试'
    return
  }
  saving.value = true
  saveError.value = ''
  const moduleCapabilities = modules.value
    .filter((m) => !!m.supportAssignee)
    .map((m) => ({
      moduleCode: m.moduleCode,
      assignable: !!form.value.capabilities[m.moduleCode]?.assignable,
      requireWorkEmail: !!form.value.capabilities[m.moduleCode]?.requireWorkEmail,
    }))
  const payload = {
    roleName: form.value.roleName.trim(),
    roleCode: form.value.roleCode.trim() || null,
    description: form.value.description.trim(),
    active: form.value.active,
    permissions: form.value.permissions,
    dataScopes: { ...form.value.dataScopes },
    moduleCapabilities,
  }
  try {
    if (editingId.value) {
      await api.roles.update(editingId.value, payload)
    } else {
      await api.roles.create(payload)
    }
    modalOpen.value = false
    await load()
  } catch (err: any) {
    saveError.value = '保存失败: ' + err.message
  } finally {
    saving.value = false
  }
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.roles.delete(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    alert('删除失败: ' + err.message)
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.a-table { min-width: 1320px; }
.checkbox-field .a-field-label { margin-bottom: 2px; }
.perm-section { margin-top: 18px; border-top: 1px solid var(--line); padding-top: 14px; }
.perm-title { font-size: 13px; font-weight: 700; margin-bottom: 8px; }
.perm-subtitle { margin: 12px 0 4px; color: var(--blue); font-size: 12px; font-weight: 700; letter-spacing: .02em; }
.perm-subtitle:first-of-type { margin-top: 6px; }
.matrix-wrap { overflow-x: auto; }
.matrix-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.matrix-table th { text-align: left; padding: 6px 8px; font-size: 12px; color: var(--ink-soft); border-bottom: 1px solid var(--line-strong); font-weight: 600; }
.matrix-table td { padding: 6px 8px; border-bottom: 1px solid var(--line); vertical-align: middle; }
.matrix-select { height: var(--control-h-sm); padding: 0 28px 0 9px; font-size: 12.5px; border-radius: var(--r-xs); }
.matrix-cell { text-align: center; width: 110px; }
.perm-group { padding: 8px 0; border-bottom: 1px dashed var(--line); }
.perm-menu { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.perm-actions { display: flex; flex-wrap: wrap; gap: 12px; padding-left: 22px; margin-top: 6px; }
.perm-action { font-size: 12px; color: var(--ink-muted); display: flex; align-items: center; gap: 4px; }
.perm-view { margin-top: 14px; border-top: 1px solid var(--line); padding-top: 12px; }
.perm-view-title { font-size: 13px; font-weight: 700; margin-bottom: 8px; color: var(--ink); }
.perm-view-subtitle { margin: 10px 0 4px; color: var(--blue); font-size: 12px; font-weight: 700; }
.perm-view-group { margin-bottom: 10px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
.perm-view-module { flex-basis: 100%; font-size: 13px; font-weight: 600; color: var(--ink-muted); margin-bottom: 2px; }
.perm-view-child { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ink-soft); line-height: 1.8; }
.perm-view-child input { margin: 0; }
</style>


