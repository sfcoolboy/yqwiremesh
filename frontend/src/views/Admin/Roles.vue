<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>角色权限</h1>
        <button v-if="canManage" @click="openCreate()" class="btn-add">+ 新建角色</button>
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
            <th>询单数据范围</th>
            <th>分配资质</th>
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
            <td>{{ scopeLabel(r.dataScopes?.inquiry) }}</td>
            <td>{{ r.assignable ? '可作为负责人' : '—' }}</td>
            <td>
              <button v-if="canManage" @click="openEdit(r)" class="btn-edit">编辑</button>
              <button v-if="canManage" @click="openClone(r)" class="btn-edit">克隆</button>
              <button v-if="canManage && !r.systemRole" @click="deleteTarget = r" class="btn-del">删除</button>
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
          <div class="field checkbox-field">
            <label><input type="checkbox" v-model="form.assignable" /> 可作为询单负责人（可被分配询单）</label>
          </div>
          <div class="field checkbox-field">
            <label><input type="checkbox" v-model="form.requireWorkEmail" /> 该角色用户必须填写工作邮箱</label>
          </div>
          <div class="field checkbox-field" v-if="!isSuperAdminEditing">
            <label><input type="checkbox" v-model="form.active" /> 启用该角色</label>
          </div>

          <div class="field">
            <label>询单数据范围</label>
            <select v-model="form.inquiryScope">
              <option v-for="s in scopeOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </div>

          <div class="perm-section">
            <div class="perm-title">功能权限</div>
            <div v-for="group in permissionGroups" :key="group.menu.permissionCode" class="perm-group">
              <label class="perm-menu">
                <input
                  type="checkbox"
                  :checked="isChecked(group.menu.permissionCode)"
                  @change="togglePermission(group.menu.permissionCode, ($event.target as HTMLInputElement).checked)"
                />
                <strong>{{ group.menu.permissionName }}</strong>
              </label>
              <div class="perm-actions">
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
  userCount?: number
}

interface PermissionItem {
  id: number
  permissionCode: string
  permissionName: string
  permissionType: string
  parentCode?: string
}

const canManage = computed(() => hasPermission('role.manage'))
const roles = ref<RoleDetail[]>([])
const permissions = ref<PermissionItem[]>([])
const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const saveError = ref('')
const deleteTarget = ref<RoleDetail | null>(null)
const deleting = ref(false)

const scopeOptions = [
  { value: 'ALL', label: '全部询单（ALL）' },
  { value: 'ASSIGNED', label: '仅分配给本人（ASSIGNED）' },
  { value: 'OWN', label: '仅本人创建（OWN）' },
  { value: 'OWN_OR_ASSIGNED', label: '本人创建或分配（OWN_OR_ASSIGNED）' },
  { value: 'NONE', label: '不可见（NONE）' },
]

const form = ref({
  roleName: '',
  roleCode: '',
  description: '',
  assignable: false,
  requireWorkEmail: false,
  active: true,
  inquiryScope: 'NONE',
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

function scopeLabel(scope?: string): string {
  return scopeOptions.find((s) => s.value === scope)?.label || '—'
}

function isChecked(code: string): boolean {
  return form.value.permissions.includes(code)
}

function togglePermission(code: string, checked: boolean) {
  const set = new Set(form.value.permissions)
  if (checked) set.add(code)
  else set.delete(code)
  form.value.permissions = Array.from(set)
}

async function load() {
  roles.value = (await api.roles.list()) as RoleDetail[]
  permissions.value = (await api.roles.permissions()) as PermissionItem[]
}

function openCreate() {
  editingId.value = null
  form.value = {
    roleName: '',
    roleCode: '',
    description: '',
    assignable: false,
    requireWorkEmail: false,
    active: true,
    inquiryScope: 'NONE',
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
    assignable: !!role.assignable,
    requireWorkEmail: !!role.requireWorkEmail,
    active: role.active !== false,
    inquiryScope: role.dataScopes?.inquiry || 'NONE',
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
    assignable: !!role.assignable,
    requireWorkEmail: !!role.requireWorkEmail,
    active: true,
    inquiryScope: role.dataScopes?.inquiry || 'NONE',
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
  saving.value = true
  saveError.value = ''
  const payload = {
    roleName: form.value.roleName.trim(),
    roleCode: form.value.roleCode.trim() || null,
    description: form.value.description.trim(),
    assignable: form.value.assignable,
    requireWorkEmail: form.value.requireWorkEmail,
    active: form.value.active,
    permissions: form.value.permissions,
    dataScopes: { inquiry: form.value.inquiryScope },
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
.perm-title { font-size: 13px; font-weight: 700; margin-bottom: 8px; }
.perm-group { padding: 8px 0; border-bottom: 1px dashed var(--yq-gray-100); }
.perm-menu { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.perm-actions { display: flex; flex-wrap: wrap; gap: 12px; padding-left: 22px; margin-top: 6px; }
.perm-action { font-size: 12px; color: #555; display: flex; align-items: center; gap: 4px; }
.save-error { color: red; font-size: 13px; margin-top: 12px; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.btn-cancel { background: var(--yq-gray-200); border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
</style>
