// 需求17 线上一体化后端功能测试（token 方式，不占用用户浏览器，不污染询单数据）
const BASE = 'https://www.yqwiremesh.com'
const suffix = Date.now().toString(36)
const roleCode = 'REQ17ON_' + suffix.toUpperCase()
const username = 'req17on_' + suffix
let pass = 0
let fail = 0
const failures = []
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log('PASS  ' + name) }
  else { fail++; failures.push(name); console.log('FAIL  ' + name + (detail ? ' :: ' + detail : '')) }
}
async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}
const login = (u, p) => api('/api/auth/login', { method: 'POST', body: { username: u, password: p } })

const admin = await login('admin', 'admin123')
check('admin 登录成功', admin.status === 200)
const adminToken = admin.data?.token
check('admin 为超级管理员', admin.data?.user?.role === 'SUPER_ADMIN')
check('登录返回权限含 role.manage', admin.data?.user?.permissions?.includes('role.create'))
check('登录返回询单数据范围 ALL', admin.data?.user?.dataScopes?.inquiry === 'ALL')

const roles = await api('/api/admin/roles', { token: adminToken })
check('获取角色列表', roles.status === 200 && roles.data.length >= 3)
const superRole = roles.data.find((r) => r.roleCode === 'SUPER_ADMIN')
const salesRole = roles.data.find((r) => r.roleCode === 'SALES')
const adminRole = roles.data.find((r) => r.roleCode === 'ADMIN')
check('三系统角色就位', !!superRole && !!salesRole && !!adminRole)
check('SUPER_ADMIN 系统角色', superRole?.systemRole === true)
check('ADMIN 不含角色管理', !adminRole?.permissions?.includes('role.create'))
check('SALES 询单 ASSIGNED', salesRole?.dataScopes?.inquiry === 'ASSIGNED')

const perms = await api('/api/admin/roles/permissions', { token: adminToken })
check('权限目录可用', perms.status === 200 && perms.data.length >= 24)
check('审批权限未启用', !perms.data.some((p) => p.permissionType === 'APPROVAL' && p.active))
check('权限目录无幽灵权限', !perms.data.some((p) =>
  ['image.manage', 'docs.manage', 'user.manage', 'role.manage', 'settings.manage', 'email.manage', 'factory.manage', 'pagehero.manage', 'homeimage.manage'].includes(p.permissionCode)))
check('编辑权限已重命名为管理权限', perms.data.find((p) => p.permissionCode === 'category.edit')?.permissionName === '编辑类目')

const created = await api('/api/admin/roles', {
  method: 'POST', token: adminToken,
  body: { roleName: '线上测试角色', roleCode, permissions: ['dashboard.view', 'inquiry.view', 'inquiry.assign'], dataScopes: { inquiry: 'ASSIGNED' }, assignable: true, active: true },
})
check('创建自定义角色', created.status === 200 && created.data?.roleCode === roleCode, JSON.stringify(created.data))
const roleId = created.data?.id

const bad = await api('/api/admin/roles', { method: 'POST', token: adminToken, body: { roleName: '非法', roleCode: 'bad code', permissions: ['dashboard.view'] } })
check('非法角色编码被拒绝', bad.status === 400)

const uc = await api('/api/admin/users', { method: 'POST', token: adminToken, body: { username, password: 'Test@123456', displayName: '线上测试员', workEmail: username + '@yqwiremesh.com', roleId, active: true } })
check('创建角色用户', uc.status === 200 && uc.data?.id, JSON.stringify(uc.data))
const userId = uc.data?.id

const tester = await login(username, 'Test@123456')
check('新用户登录', tester.status === 200)
const tToken = tester.data?.token
check('新用户权限正确', tester.data?.user?.permissions?.includes('inquiry.assign'))
check('新用户范围 ASSIGNED', tester.data?.user?.dataScopes?.inquiry === 'ASSIGNED')

const list = await api('/api/inquiries?size=100', { token: tToken })
const recs = list.data?.records || []
check('ASSIGNED 列表仅本人被分配数据', list.status === 200 && recs.every((r) => r.assignedTo === userId), `count=${recs.length}`)

check('可取分配候选人', (await api('/api/inquiries/assignable-users', { token: tToken })).status === 200)
check('统计接口按范围返回', (await api('/api/inquiries/stats', { token: tToken })).status === 200)
check('普通角色访问角色管理被拒 403', (await api('/api/admin/roles', { token: tToken })).status === 403)

const roleOptions = await api('/api/admin/users/role-options', { token: adminToken })
check('用户角色下拉含新角色', roleOptions.status === 200 && roleOptions.data.some((r) => r.id === roleId))

const upd = await api('/api/admin/roles/' + roleId, {
  method: 'PUT', token: adminToken,
  body: { roleName: '线上测试角色', permissions: ['dashboard.view', 'inquiry.view'], dataScopes: { inquiry: 'ASSIGNED' }, assignable: true, active: true },
})
check('更新角色移除 inquiry.assign', upd.status === 200)
check('权限变更对旧 token 立即生效 403', (await api('/api/inquiries/assignable-users', { token: tToken })).status === 403)

check('有用户的角色不可删除', (await api('/api/admin/roles/' + roleId, { method: 'DELETE', token: adminToken })).status === 400)

const changed = await api('/api/admin/users/' + userId, { method: 'PUT', token: adminToken, body: { roleId: salesRole.id, role: 'SALES' } })
check('管理员可变更用户角色', changed.status === 200, JSON.stringify(changed.data))
check('改角色后旧 token 失效 401', (await api('/api/inquiries', { token: tToken })).status === 401)
const again = await login(username, 'Test@123456')
check('改角色后重新登录', again.status === 200 && again.data?.user?.role === 'SALES')

check('删除测试用户', (await api('/api/admin/users/' + userId, { method: 'DELETE', token: adminToken })).status === 200)
check('迁移用户后可删除自定义角色', (await api('/api/admin/roles/' + roleId, { method: 'DELETE', token: adminToken })).status === 200)
check('系统角色不可删除', (await api('/api/admin/roles/' + superRole.id, { method: 'DELETE', token: adminToken })).status === 400)
const strip = await api('/api/admin/roles/' + superRole.id, {
  method: 'PUT', token: adminToken,
  body: { roleName: '超级管理员', permissions: superRole.permissions.filter((p) => p !== 'role.create'), dataScopes: { inquiry: 'ALL' } },
})
check('超级管理员不能移除角色新增权限', strip.status === 400)
check('审计日志记录创建角色', (await api('/api/admin/audit-logs?action=' + encodeURIComponent('创建角色') + '&size=50', { token: adminToken })).data?.records?.length > 0)

console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
if (failures.length) console.log('失败项: ' + failures.join(' | '))
process.exit(fail === 0 ? 0 : 1)
