<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>角色权限设置</h1>
        <button v-if="canCreate" @click="openCreate()" class="btn-add">+ 新建角色</button>
      </div>
    </div>
    <div class="page-body">
      <table class="data-table">
        <thead>
          <tr>
            <th>角色名称</th>
            <th>角色编码</th>
            <th>类型</th>
            <th>用户数</th>
            <th>功能权限</th>
            <th>数据范围</th>
            <th>负责人能力</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in roles" :key="r.id">
            <td>{{ r.roleName }}</td>
            <td class="code-cell">{{ r.roleCode }}</td>
            <td>
              <span class="badge" :class="r.systemRole ? 'system' : 'custom'">{{ r.systemRole ? '系统角色' : '自定义角色' }}</span>
            </td>
            <td>{{ r.userCount }}</td>
            <td>{{ r.permissions?.length || 0 }} 项</td>
            <td>{{ dataScopeText(r) }}</td>
            <td>{{ assignableText(r) }}</td>
            <td>
              <button v-if="canView" @click="openView(r)" class="btn-edit">查看</button>
              <button v-if="canEdit" @click="openEdit(r)" class="btn-edit">编辑</button>
              <button v-if="canCreate" @click="openClone(r)" class="btn-edit">克隆</button>
              <button v-if="canDelete && !r.systemRole" @click="deleteTarget = r" class="btn-del">删除</button>
            </td>
          </tr>
          <tr v-if="!roles.length"><td colspan="8" class="empty">暂无角色</td></tr>
        </tbody>
      </table>
    </div>

    <div v-if="modalOpen" class="modal-overlay">
      <div class="modal form-modal">
        <div class="modal-header">
          <h2>{{ editingId ? '编辑角色' : '新建角色' }}</h2>
        </div>
        <div class="modal-body">
          <div class="field"><label>角色名称 *</label><input v-model="form.roleName" maxlength="100" /></div>
          <div class="field">
            <label>角色编码{{ editingId ? '（不可修改）' : '（留空自动生成）' }}</label>
            <input v-model="form.roleCode" :disabled="!!editingId" maxlength="50" placeholder="如 SALES_ASSISTANT" />
          </div>
          <div class="field"><label>描述</label><input v-model="form.description" maxlength="200" /></div>
          <div class="field checkbox-field" v-if="!isSuperAdminEditing">
            <label><input type="checkbox" v-model="form.active" /> 启用该角色</label>
          </div>

          <div class="perm-section">
            <div class="perm-title">数据权限</div>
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
                    <select v-model="form.dataScopes[m.moduleCode]" class="matrix-select">
                      <option v-for="code in moduleScopeOptions(m)" :key="code" :value="code">
                        {{ scopeText(code) }}
                      </option>
                    </select>
                  </td>
                  <template v-if="m.supportAssignee">
                    <td class="matrix-cell">
                      <input type="checkbox" v-model="form.capabilities[m.moduleCode].assignable" />
                    </td>
                    <td class="matrix-cell">
                      <input
                        type="checkbox"
                        v-model="form.capabilities[m.moduleCode].requireWorkEmail"
                        :disabled="!form.capabilities[m.moduleCode].assignable"
                      />
                    </td>
                  </template>
                </tr>
                <tr v-if="!modules.length"><td colspan="4" class="empty">暂无已注册的数据模块</td></tr>
              </tbody>
            </table>
          </div>

          <div class="perm-section">
            <div class="perm-title">功能权限</div>
            <div v-for="group in permissionGroups" :key="group.menu.permissionCode" class="perm-group">
              <label class="perm-menu">
                <input
                  type="checkbox"
                  :checked="isGroupAllChecked(group)"
                  :indeterminate="isGroupIndeterminate(group)"
                  @change="toggleGroup(group, ($event.target as HTMLInputElement).checked)"
                />
                <strong>{{ group.menu.permissionName }}</strong>
              </label>
              <div class="perm-actions">
                <label class="perm-action">
                  <input
                    type="checkbox"
                    :checked="isChecked(group.menu.permissionCode)"
                    @change="togglePermission(group.menu.permissionCode, ($event.target as HTMLInputElement).checked)"
                  />
                  查询
                </label>
                <label v-for="action in group.actions" :key="action.permissionCode" class="perm-action">
                  <input
                    type="checkbox"
                    :checked="isChecked(action.permissionCode)"
                    @change="togglePermission(action.permissionCode, ($event.target as HTMLInputElement).checked)"
                  />
                  {{ action.permissionName }}
                </label>
              </div>
            </div>
          </div>
          <div v-if="saveError" class="save-error">{{ saveError }}</div>
        </div>
        <div class="modal-footer">
          <div class="actions">
            <button @click="save" class="btn-save" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</button>
            <button @click="modalOpen = false" class="btn-cancel">取消</button>
          </div>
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
        <div v-for="group in permissionGroups" :key="group.menu.permissionCode" class="perm-view-group">
          <div class="perm-view-module">{{ group.menu.permissionName }}</div>
          <label class="perm-view-child">
            <input type="checkbox" disabled :checked="roleChecked(group.menu.permissionCode)" />
            查询
          </label>
          <label v-for="action in group.actions" :key="action.permissionCode" class="perm-view-child">
            <input type="checkbox" disabled :checked="roleChecked(action.permissionCode)" />
            {{ action.permissionName }}
          </label>
        </div>
      </div>
    </DetailDialog>
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除角色"
      :message="`确定要删除角色「${deleteTarget?.roleName || ''}」吗？删除前必须先迁移该角色下的用户。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'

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
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.header { display: flex; justify-content: space-between; align-items: center; }
h1 { font-size: 22px; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; overflow: hidden; }
.data-table th { text-align: left; padding: 10px 12px; border-bottom: 2px solid var(--yq-gray-200); font-size: 12px; color: #888; }
.data-table td { padding: 10px 12px; border-bottom: 1px solid var(--yq-gray-100); }
.code-cell { font-family: monospace; color: #555; }
.badge { padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600; }
.badge.system { background: #e8f0ff; color: #2b4d9e; }
.badge.custom { background: #eef3ee; color: #2f6b2f; }
.btn-edit, .btn-del { padding: 4px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; margin-right: 4px; }
.btn-del { color: red; border-color: #fcc; }
.empty { text-align: center; color: #999; padding: 20px !important; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 100; display: flex; align-items: center; justify-content: center; }
.modal { background: #fff; border-radius: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15); width: 680px; max-width: 92vw; }
.form-modal { display: flex; flex-direction: column; max-height: calc(100vh - 32px); padding: 0; }
.form-modal .modal-header { background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 20px; flex-shrink: 0; }
.form-modal .modal-header h2 { margin: 0; font-size: 16px; }
.form-modal .modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px; }
.form-modal .modal-footer { border-top: 1px solid #eef3ee; padding: 12px 20px; flex-shrink: 0; }
.form-modal .actions { display: flex; gap: 8px; justify-content: flex-end; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.field input, .field select { width: 100%; padding: 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 14px; }
.checkbox-field label { font-weight: 400; display: flex; align-items: center; gap: 6px; }
.checkbox-field input { width: auto; }
.perm-section { margin-top: 16px; border-top: 1px solid var(--yq-gray-100); padding-top: 12px; }
.matrix-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.matrix-table th { text-align: left; padding: 6px 8px; font-size: 12px; color: #888; border-bottom: 1px solid var(--yq-gray-200); font-weight: 600; }
.matrix-table td { padding: 6px 8px; border-bottom: 1px solid var(--yq-gray-100); vertical-align: middle; }
.matrix-select { width: 100%; padding: 6px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; background: #fff; }
.matrix-cell { text-align: center; width: 110px; }
.matrix-cell input[type='checkbox'] { width: auto; }
.perm-title { font-size: 13px; font-weight: 700; margin-bottom: 8px; }
.perm-group { padding: 8px 0; border-bottom: 1px dashed var(--yq-gray-100); }
.perm-menu { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.perm-actions { display: flex; flex-wrap: wrap; gap: 12px; padding-left: 22px; margin-top: 6px; }
.perm-action { font-size: 12px; color: #555; display: flex; align-items: center; gap: 4px; }
.save-error { color: red; font-size: 13px; margin-top: 12px; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.btn-cancel { background: var(--yq-gray-200); border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.perm-view { margin-top: 14px; border-top: 1px solid #eef3ee; padding-top: 12px; }
.perm-view-title { font-size: 13px; font-weight: 700; margin-bottom: 8px; color: #2b3440; }
.perm-view-group { margin-bottom: 10px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
.perm-view-module { flex-basis: 100%; font-size: 13px; font-weight: 600; color: #3d4a5a; margin-bottom: 2px; }
.perm-view-child { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #5b6b7c; line-height: 1.8; }
.perm-view-child input { margin: 0; }
</style>
