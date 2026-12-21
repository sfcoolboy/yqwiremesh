const BASE = process.env.REQ29_BASE || 'http://localhost:8082'
const UI = process.env.REQ29_UI || 'http://localhost:5173'
const suffix = Date.now().toString(36)
let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS ${name}`) }
  else { failed++; console.log(`FAIL ${name} ${detail}`) }
}
async function json(path, options = {}, token) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(BASE + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!res.ok) throw new Error(`${options.method || 'GET'} ${path} -> ${res.status} ${text}`)
  return data
}

const login = await json('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
const token = login.token
check('admin login', !!token)

let groupId = null
let categoryId = null
let menuId = null
try {
  const nav = await json('/api/public/navigation')
  check('public navigation returns four items', Array.isArray(nav) && nav.length === 4, JSON.stringify(nav?.map?.(n => n.label)))
  check('navigation contains Cable/Steel Member/Accessories/About Us',
    new Set(nav.map(n => n.label)).size === 4 && ['Cable', 'Steel Member', 'Accessories', 'About Us'].every((label) => nav.some((n) => n.label === label)))
  const about = nav.find(n => n.label === 'About Us')
  check('About Us has four children', about?.children?.length === 4, JSON.stringify(about?.children?.map?.(c => c.label)))
  check('About Us includes FAQ', about?.children?.some?.(c => c.label === 'FAQ' && c.path === '/about/faq'))
  const accessories = nav.find(n => n.label === 'Accessories')
  check('Accessories empty state data', Array.isArray(accessories?.categories) && accessories.categories.length === 0)
  const cable = nav.find(n => n.label === 'Cable')
  check('Cable group exposes products', cable?.categories?.[0]?.products?.length > 0)

  const publicGroups = await json('/api/public/nav-groups')
  check('public navigation groups endpoint', Array.isArray(publicGroups) && publicGroups.length >= 3)

  let invalidCategoryRejected = false
  try {
    await json('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ nameEn: 'Req29 Invalid Category ' + suffix, type: 'PRODUCT', status: 'PUBLISHED' }),
    }, token)
  } catch (err) {
    invalidCategoryRejected = String(err.message).includes('400')
  }
  check('published product category without nav group is rejected', invalidCategoryRejected)

  const group = await json('/api/admin/nav-groups', {
    method: 'POST',
    body: JSON.stringify({ name: 'Req29 Test Group ' + suffix, slug: 'req29-test-group-' + suffix, description: 'test', status: 'PUBLISHED', sort: 99 }),
  }, token)
  groupId = group.id
  check('admin creates navigation group', !!groupId)

  const category = await json('/api/categories', {
    method: 'POST',
    body: JSON.stringify({ nameEn: 'Req29 Test Category ' + suffix, type: 'PRODUCT', status: 'PUBLISHED', navGroupId: groupId, sort: 99 }),
  }, token)
  categoryId = category.id
  check('category can be assigned to navigation group', category.navGroupId === groupId)

  const menu = await json('/api/admin/navigation', {
    method: 'POST',
    body: JSON.stringify({ label: 'Req29 Test Menu ' + suffix, itemType: 'GROUP', groupId, status: 'PUBLISHED', sort: 99 }),
  }, token)
  menuId = menu.id
  check('admin creates group navigation item', !!menuId)

  const nav2 = await json('/api/public/navigation')
  const created = nav2.find(n => n.label === 'Req29 Test Menu ' + suffix)
  check('public navigation reflects new item', !!created)
  check('new group page lists assigned category', created?.categories?.some(c => c.id === categoryId))

  await json('/api/admin/navigation/' + menuId, {
    method: 'PUT',
    body: JSON.stringify({ label: 'Req29 Test Menu Updated ' + suffix, itemType: 'GROUP', groupId, status: 'PUBLISHED', sort: 99 }),
  }, token)
  const nav3 = await json('/api/public/navigation')
  check('navigation update is reflected publicly', nav3.some(n => n.label === 'Req29 Test Menu Updated ' + suffix))

  let blocked = false
  try {
    await json('/api/admin/nav-groups/' + groupId, { method: 'DELETE' }, token)
  } catch (err) {
    blocked = String(err.message).includes('409')
  }
  check('group delete is blocked while categories exist', blocked)
} finally {
  if (menuId) { try { await json('/api/admin/navigation/' + menuId, { method: 'DELETE' }, token) } catch {} }
  if (categoryId) { try { await json('/api/categories/' + categoryId, { method: 'DELETE' }, token) } catch {} }
  if (groupId) { try { await json('/api/admin/nav-groups/' + groupId, { method: 'DELETE' }, token) } catch {} }
}

const navFinal = await json('/api/public/navigation')
check('test data cleaned from public navigation', !navFinal.some(n => String(n.label).startsWith('Req29 Test')))

if (UI) {
  try {
    const res = await fetch(UI + '/cable')
    const html = await res.text()
    check('dev server serves /cable', res.ok, String(res.status))
  } catch (err) {
    check('dev server serves /cable', false, String(err))
  }
}

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
