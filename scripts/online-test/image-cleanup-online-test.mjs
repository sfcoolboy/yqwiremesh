const API = process.env.YQ_API_BASE || 'https://www.yqwiremesh.com/api'
const SITE = API.replace(/\/api$/, '')
let pass = 0
let fail = 0
const failures = []
const check = (n, ok, e = '') => {
  if (ok) { pass++; console.log('PASS ' + n + (e ? ' ' + e : '')) }
  else { fail++; failures.push(n); console.log('FAIL ' + n + (e ? ' ' + e : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token }
const HJSON = { ...H, 'Content-Type': 'application/json' }
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)
const fname = u => decodeURIComponent(String(u).split('/').pop())
async function fileStatus(u, expect = 200) {
  let status = 0
  for (let i = 0; i < 8; i++) {
    const url = SITE + u + (u.includes('?') ? '&' : '?') + 't=' + Date.now()
    status = await fetch(url, { cache: 'no-store' }).then(r => r.status).catch(() => 0)
    if (status === expect) break
    await new Promise(res => setTimeout(res, 1000))
  }
  return status
}

async function upload(name) {
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), name)
  const r = await fetch(API + '/admin/uploads/image', { method: 'POST', headers: H, body: form })
  return { status: r.status, body: await r.json().catch(() => null) }
}
async function cleanup(hours, dryRun, filenames) {
  const r = await fetch(API + '/admin/uploads/unused/batch', {
    method: 'POST', headers: HJSON, body: JSON.stringify({ olderThanHours: hours, dryRun, filenames }),
  })
  return { status: r.status, body: await r.json().catch(() => null) }
}

const stamp = Date.now()
const a = await upload(`online-cleanup-draft-${stamp}.png`)
const b = await upload(`online-cleanup-unused-${stamp}.png`)
check('线上上传2张测试图', a.status === 200 && b.status === 200, `A=${a.status} B=${b.status}`)
const fileA = fname(a.body?.url)
const fileB = fname(b.body?.url)

const cats = await (await fetch(API + '/categories/admin/list/PRODUCT', { headers: H })).json()
let productId = null
let batchId = null
try {
  const draft = await fetch(API + '/products', {
    method: 'POST', headers: HJSON,
    body: JSON.stringify({
      name: '线上清理测试草稿 ' + stamp,
      slug: 'online-cleanup-test-' + stamp,
      status: 'DRAFT',
      imageUrl: a.body.url,
      categoryId: cats[0]?.id,
      sort: 999,
    }),
  })
  const draftBody = await draft.json().catch(() => null)
  productId = draftBody?.id || null
  check('线上创建草稿产品引用图A', draft.status === 200 && !!productId, `status=${draft.status}`)

  const dry = await cleanup(0, true)
  const names = (dry.body?.preview || []).map(p => p.filename)
  check('线上预检包含未引用图B', dry.status === 200 && names.includes(fileB), JSON.stringify(names))
  check('线上预检排除草稿图A', !names.includes(fileA), JSON.stringify(names))

  const reject = await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(a.body.url), { method: 'DELETE', headers: H })
  check('线上单张删除草稿图被拒绝', reject.status === 400, `status=${reject.status}`)

  const exec = await cleanup(0, false, [fileB])
  batchId = exec.body?.batchId || null
  check('线上执行清理成功（仅目标文件）', exec.status === 200 && exec.body?.deleted === 1 && !!batchId,
    `deleted=${exec.body?.deleted} batch=${batchId}`)

  check('图B已移出线上 uploads', (await fileStatus(b.body.url, 404)) === 404)
  check('草稿图A仍在线', (await fileStatus(a.body.url)) === 200)

  const trash = await (await fetch(API + '/admin/uploads/trash', { headers: H })).json()
  check('线上回收站包含本次批次', trash.some(t => t.batchId === batchId), JSON.stringify(trash).slice(0, 150))

  const restore = await fetch(API + '/admin/uploads/trash/restore', {
    method: 'POST', headers: HJSON, body: JSON.stringify({ batchId }),
  })
  const restoreBody = await restore.json().catch(() => null)
  check('线上恢复批次成功', restore.status === 200 && restoreBody?.restored >= 1, JSON.stringify(restoreBody))
  check('图B恢复后可访问', (await fileStatus(b.body.url)) === 200)

  const audit = await (await fetch(API + '/admin/audit-logs?page=1&size=10&action=' + encodeURIComponent('清理未引用图片'), { headers: H })).json()
  const records = audit.records || audit.list || []
  check('线上审计记录已写入', Array.isArray(records) && records.length > 0)
} finally {
  if (batchId) {
    await fetch(API + '/admin/uploads/trash/restore', {
      method: 'POST', headers: HJSON, body: JSON.stringify({ batchId }),
    }).catch(() => {})
  }
  if (productId) await fetch(API + '/products/' + productId, { method: 'DELETE', headers: H }).catch(() => {})
  for (const url of [a.body?.url, b.body?.url]) {
    if (!url) continue
    await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE', headers: H }).catch(() => {})
  }
  console.log('\n==== 线上图片清理: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
