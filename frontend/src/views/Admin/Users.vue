<template>
  <div class="a-page has-action-bar">
    <PageHeader title="用户管理" desc="维护后台账号、角色与启用状态" />

    <div class="a-stack">
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>

      <Panel flush title="用户列表" :meta="`共 ${users.length} 条`">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>用户名</th>
                <th>姓名</th>
                <th>工号</th>
                <th>工作邮箱</th>
                <th>角色</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="u in pagedUsers" :key="u.id">
                <td>{{ u.username }}</td>
                <td>{{ u.displayName || '—' }}</td>
                <td>{{ u.employeeNumber || '—' }}</td>
                <td>
                  <a v-if="u.workEmail" :href="`mailto:${u.workEmail}`" class="a-link a-cell-ellipsis">{{ u.workEmail }}</a>
                  <span v-else class="soft">—</span>
                </td>
                <td>{{ u.roleName || roleLabel(u.role) }}</td>
                <td>
                  <StatusTag :tone="u.active ? 'ok' : 'danger'">{{ u.active ? '启用' : '禁用' }}</StatusTag>
                </td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canView" type="button" class="a-btn a-btn-text" @click="openView(u)">查看</button>
                    <button v-if="canEdit" type="button" class="a-btn a-btn-text" @click="openModal(u)">编辑</button>
                    <button v-if="canEdit && u.id !== currentUserId" type="button" class="a-btn a-btn-text" @click="openPwdModal(u)">重置密码</button>
                    <button v-if="canDelete && u.id !== currentUserId" type="button" class="a-btn a-btn-text is-danger" @click="requestDelete(u)">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!users.length">
                <td colspan="7">
                  <EmptyState title="还没有用户" desc="点右下角「新增用户」开始" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination :page="page" :pages="pages" :total="users.length" @prev="prevPage" @next="nextPage" />
      </Panel>
    </div>

    <div v-if="modalOpen" class="a-modal-overlay" @click.self="modalOpen = false">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
        <div class="a-modal-head">
          <h2 id="user-modal-title" class="a-modal-title">{{ editing?.id ? '编辑用户' : '新增用户' }}</h2>
          <p class="a-modal-sub">保存后立即生效</p>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">用户名 <span class="req">*</span></span>
              <input v-model="form.username" class="a-input" autocomplete="off" />
            </label>
            <label class="a-field">
              <span class="a-field-label">姓名</span>
              <input v-model="form.displayName" class="a-input" />
            </label>
            <label class="a-field">
              <span class="a-field-label">工号</span>
              <input v-model="form.employeeNumber" class="a-input" maxlength="50" />
            </label>
            <label class="a-field">
              <span class="a-field-label">工作邮箱{{ selectedRoleRequireEmail ? ' *' : '' }}</span>
              <input v-model="form.workEmail" class="a-input" type="email" maxlength="150" placeholder="name@yqwiremesh.com" />
            </label>
            <label class="a-field">
              <span class="a-field-label">角色</span>
              <select v-model="form.roleId" class="a-select">
                <option v-for="r in roleOptions" :key="r.id" :value="r.id">{{ r.roleName }}</option>
              </select>
            </label>
            <label class="a-field">
              <span class="a-field-label">状态</span>
              <select v-model="form.active" class="a-select">
                <option :value="true">启用</option>
                <option :value="false">禁用</option>
              </select>
            </label>
            <label class="a-field is-wide">
              <span class="a-field-label">密码{{ editing?.id ? '（留空不修改）' : ' *' }}</span>
              <input v-model="form.password" class="a-input" type="password" autocomplete="new-password" />
            </label>
          </div>
          <p v-if="saveError" class="a-field-error" role="alert">{{ saveError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="modalOpen = false">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="pwdModalOpen" class="a-modal-overlay" @click.self="closePwdModal">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="pwd-modal-title">
        <div class="a-modal-head">
          <h2 id="pwd-modal-title" class="a-modal-title">重置密码</h2>
          <p class="a-modal-sub">{{ pwdTarget?.displayName || pwdTarget?.username }}</p>
        </div>
        <div class="a-modal-body">
          <label class="a-field">
            <span class="a-field-label">新密码 <span class="req">*</span></span>
            <input v-model="newPassword" class="a-input" type="password" autocomplete="new-password" placeholder="至少 6 位" />
          </label>
          <label class="a-field" style="margin-top: 12px">
            <span class="a-field-label">确认新密码 <span class="req">*</span></span>
            <input v-model="confirmPassword" class="a-input" type="password" autocomplete="new-password" />
          </label>
          <p v-if="pwdError" class="a-field-error" role="alert">{{ pwdError }}</p>
          <p v-if="pwdSuccess" class="a-success-text">密码已重置</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closePwdModal">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="resetting" @click="confirmResetPassword">{{ resetting ? '处理中…' : '确定重置' }}</button>
        </div>
      </div>
    </div>

    <DetailDialog
      :visible="!!viewTarget"
      title="用户详情"
      :fields="viewFields"
      @close="viewTarget = null"
    />
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除用户"
      :message="`确定要删除用户「${deleteTarget?.displayName || deleteTarget?.username || ''}」吗？删除后不可恢复。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
    <AdminActionBar v-if="canCreate">
      <button type="button" class="a-btn a-btn-primary" @click="openModal()">新增用户</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import DetailDialog from '../../components/DetailDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'

const canCreate = computed(() => hasPermission('user.create'))
const canView = computed(() => hasPermission('user.view'))
const canEdit = computed(() => hasPermission('user.edit'))
const canDelete = computed(() => hasPermission('user.delete'))
const currentUserId = computed(() => JSON.parse(localStorage.getItem('yqmetals_user') || '{}').id)
const users = ref<any[]>([])
const { page, pages, paged: pagedUsers, prev: prevPage, next: nextPage, reset: resetPage } = usePagination(users, 20)
const modalOpen = ref(false)
const editing = ref<any>(null)
const saving = ref(false)
const saveError = ref('')
const pageError = ref('')
const deleteTarget = ref<any>(null)
const deleting = ref(false)
const viewTarget = ref<any>(null)
const viewFields = computed(() => {
  const u = viewTarget.value
  if (!u) return []
  return [
    { label: '用户名', value: u.username || '' },
    { label: '姓名', value: u.displayName || '' },
    { label: '工号', value: u.employeeNumber || '' },
    { label: '工作邮箱', value: u.workEmail || '' },
    { label: '角色', value: u.roleName || roleLabel(u.role) || '' },
    { label: '状态', value: u.active ? '启用' : '禁用' },
    { label: '创建时间', value: u.createTime || '' },
  ]
})
function openView(u: any) {
  viewTarget.value = u
}
const pwdModalOpen = ref(false)
const pwdTarget = ref<any>(null)
const newPassword = ref('')
const confirmPassword = ref('')
const pwdError = ref('')
const pwdSuccess = ref(false)
const resetting = ref(false)
const form = ref({ username: '', displayName: '', employeeNumber: '', workEmail: '', role: '', roleId: 0, password: '', active: true })
const roleOptions = ref<any[]>([])
const selectedRoleRequireEmail = computed(() => !!roleOptions.value.find((r: any) => r.id === form.value.roleId)?.requireWorkEmail)

async function load() {
  pageError.value = ''
  try {
    users.value = await api.users.list()
    roleOptions.value = await api.users.roleOptions()
    resetPage()
  } catch (err: any) {
    pageError.value = '加载失败：' + err.message
  }
}

function defaultRoleId(): number {
  const assignable = roleOptions.value.find((r: any) => r.roleCode === 'SALES')
  return assignable?.id || roleOptions.value[0]?.id || 0
}

function selectedRole() {
  return roleOptions.value.find((r: any) => r.id === form.value.roleId)
}

function openModal(u?: any) {
  editing.value = u
  form.value = u
    ? {
        username: u.username,
        displayName: u.displayName ?? '',
        employeeNumber: u.employeeNumber ?? '',
        workEmail: u.workEmail ?? '',
        role: u.role,
        roleId: u.roleId || roleOptions.value.find((r: any) => r.roleCode === u.role)?.id || 0,
        password: '',
        active: u.active ?? true,
      }
    : { username: '', displayName: '', employeeNumber: '', workEmail: '', role: '', roleId: defaultRoleId(), password: '', active: true }
  saveError.value = ''
  modalOpen.value = true
}

async function save() {
  saving.value = true
  saveError.value = ''
  try {
    const workEmail = form.value.workEmail.trim()
    if (selectedRole()?.requireWorkEmail && !workEmail) {
      saveError.value = '该角色必须填写工作邮箱'
      return
    }
    if (workEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail)) {
      saveError.value = '请输入有效的工作邮箱'
      return
    }
    const payload = {
      username: form.value.username.trim(),
      displayName: form.value.displayName.trim(),
      employeeNumber: form.value.employeeNumber.trim(),
      workEmail,
      role: selectedRole()?.roleCode || '',
      roleId: form.value.roleId,
      active: form.value.active,
    }
    if (editing.value?.id) {
      const data: any = { ...payload }
      if (form.value.password) data['password'] = form.value.password
      await api.users.update(editing.value.id, data)
    } else {
      await api.users.create({ ...payload, password: form.value.password })
    }
    modalOpen.value = false
    await load()
  } catch (err: any) {
    saveError.value = '保存失败: ' + err.message
  } finally {
    saving.value = false
  }
}

function requestDelete(u: any) {
  deleteTarget.value = u
}

function openPwdModal(u: any) {
  pwdTarget.value = u
  newPassword.value = ''
  confirmPassword.value = ''
  pwdError.value = ''
  pwdSuccess.value = false
  pwdModalOpen.value = true
}

function closePwdModal() {
  pwdModalOpen.value = false
  pwdTarget.value = null
  pwdSuccess.value = false
}

async function confirmResetPassword() {
  if (!newPassword.value || newPassword.value.length < 6) {
    pwdError.value = '密码至少 6 位'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    pwdError.value = '两次输入的密码不一致'
    return
  }
  resetting.value = true
  pwdError.value = ''
  try {
    await api.users.resetPassword(pwdTarget.value.id, newPassword.value)
    pwdSuccess.value = true
    setTimeout(() => closePwdModal(), 900)
  } catch (e: any) {
    pwdError.value = '重置失败: ' + e.message
  } finally {
    resetting.value = false
  }
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.users.delete(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    pageError.value = '删除失败: ' + err.message
    deleteTarget.value = null
  } finally {
    deleting.value = false
  }
}

function roleLabel(r: string) {
  const map: Record<string, string> = { ADMIN: '管理员', SALES: '业务员', SUPER_ADMIN: '超级管理员' }
  return map[r] || r
}

onMounted(load)
</script>
