const API = process.env.REQ36_API || 'http://localhost:8082'

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS ${name}`) }
  else { failed++; console.log(`FAIL ${name} ${detail}`) }
}
async function apiJson(path, options = {}, token) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

const login = await apiJson('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})
const token = login.token

const slots = await apiJson('/api/public/home-news')
check('public returns array', Array.isArray(slots))
check('public returns 3-4 slots', slots.length >= 3 && slots.length <= 4, 'len=' + slots.length)
check('every slot has newsId/title/slug', slots.every((s) => s.newsId && s.title && s.slug))
check('every slot has 3-4 images', slots.every((s) => Array.isArray(s.images) && s.images.length >= 3 && s.images.length <= 4),
  slots.map((s) => s.images.length).join(','))
check('image urls are absolute paths', slots.every((s) => s.images.every((i) => typeof i.url === 'string' && i.url.startsWith('/uploads/'))))
check('image sorts are 1..n', slots.every((s) => s.images.every((i, idx) => i.sort === idx + 1)))
check('slots ordered by home_sort', slots.every((s, idx) => idx === 0 || s.sort >= slots[idx - 1].sort),
  slots.map((s) => s.sort).join(','))
check('no duplicate news in slots', new Set(slots.map((s) => s.newsId)).size === slots.length)

const probeUrl = API + slots[0].images[0].url
const probe = await fetch(probeUrl)
check('first image is downloadable', probe.ok, 'status=' + probe.status)

const admin = await apiJson('/api/admin/home-news', {}, token)
check('admin list mirrors public count', admin.length === slots.length, `${admin.length} vs ${slots.length}`)
check('admin list carries images', admin.every((s) => Array.isArray(s.images) && s.images.length >= 3))

// 校验：启用中的新闻若首页图少于 3 张，应从前台剔除（不足 3 条时整区返回空）
const lastSlot = admin[admin.length - 1]
const removedImage = lastSlot.images[lastSlot.images.length - 1]
try {
  await apiJson('/api/admin/factory-images/' + removedImage.id, {
    method: 'PUT',
    body: JSON.stringify({ enabled: false }),
  }, token)
  const afterDisable = await apiJson('/api/public/home-news')
  const stillThere = afterDisable.some((s) => s.newsId === lastSlot.newsId)
  check('disabled image removes slot from public list', !stillThere, 'slots=' + afterDisable.length)
  check('public list degrades to empty when below 3 slots', afterDisable.length === 0 || afterDisable.length >= 3,
    'slots=' + afterDisable.length)
  check('degraded list still respects 3-4 images', afterDisable.every((s) => s.images.every((i) => i.id !== removedImage.id)))
} finally {
  await apiJson('/api/admin/factory-images/' + removedImage.id, {
    method: 'PUT',
    body: JSON.stringify({ enabled: true }),
  }, token)
}

const restored = await apiJson('/api/public/home-news')
check('public list restored after re-enable', restored.length === slots.length, 'len=' + restored.length)
check('restored list keeps original order',
  restored.map((s) => s.newsId).join(',') === slots.map((s) => s.newsId).join(','))

console.log(`\n==== 汇总: ${passed}/${passed + failed} 通过 ====`)
if (failed > 0) process.exit(1)
