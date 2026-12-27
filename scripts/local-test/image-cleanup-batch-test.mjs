const API = process.env.YQ_API_BASE || 'http://localhost:8086/api'
let pass = 0
let fail = 0
const results = []
function check(label, ok, detail = '') {
  if (ok) { pass++; results.push(`PASS ${label}`) }
  else { fail++; results.push(`FAIL ${label} ${detail}`) }
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${ok ? '' : ' :: ' + detail}`)
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token }
const HJSON = { ...H, 'Content-Type': 'application/json' }

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

async function upload(name) {
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), name)
  const r = await fetch(API + '/admin/uploads/image', { method: 'POST', headers: H, body: form })
  const body = await r.json().catch(() => null)
  return { status: r.status, body }
}

async function cleanup(olderThanHours, dryRun) {
  const r = await fetch(API + '/admin/uploads/unused/batch', {
    method: 'POST',
    headers: HJSON,
    body: JSON.stringify({ olderThanHours, dryRun }),
  })
  return { status: r.status, body: await r.json().catch(() => null) }
}

function fname(url) {
  return decodeURIComponent(String(url).split('/').pop())
}

function fileExists(url) {
  return fetch(API.replace(/\/api$/, '') + url, { method: 'HEAD' }).then(r => r.status === 200).catch(() => false)
}

const createdFiles = []
let productId = null
let batchId = null

try {
  const stamp = Date.now()
  const nameA = `cleanup-draft-${stamp}.png`
  const nameB = `cleanup-unused-${stamp}.png`
  const nameC = `cleanup-fresh-${stamp}.png`

  const a = await upload(nameA)
  const b = await upload(nameB)
  const c = await upload(nameC)
  const fileA = fname(a.body.url)
  const fileB = fname(b.body.url)
  const fileC = fname(c.body.url)
  check('上传3张测试图', a.status === 200 && b.status === 200 && c.status === 200,
    JSON.stringify([a.status, b.status, c.status]))
  createdFiles.push(a.body?.url, b.body?.url, c.body?.url)

  const categories = await (await fetch(API + '/categories/admin/list/product', { headers: H })).json()
  const categoryId = categories[0]?.id
  const draft = await fetch(API + '/products', {
    method: 'POST',
    headers: HJSON,
    body: JSON.stringify({
      name: '清理测试草稿产品 ' + stamp,
      slug: 'cleanup-test-draft-' + stamp,
      status: 'DRAFT',
      imageUrl: a.body.url,
      categoryId,
      sort: 999,
    }),
  })
  const draftBody = await draft.json().catch(() => null)
  productId = draftBody?.id || null
  check('创建草稿产品引用图A', draft.status === 200 && !!productId, `status=${draft.status}`)

  const dry48 = await cleanup(48, true)
  const names48 = (dry48.body?.preview || []).map(p => p.filename)
  check('预检48小时：新上传不计入候选', dry48.status === 200 &&
    !names48.includes(fileA) && !names48.includes(fileB) && !names48.includes(fileC),
    JSON.stringify(dry48.body))

  const dryAll = await cleanup(0, true)
  const namesAll = (dryAll.body?.preview || []).map(p => p.filename)
  check('预检全部：包含未引用图B/C', dryAll.status === 200 &&
    namesAll.includes(fileB) && namesAll.includes(fileC),
    JSON.stringify(namesAll))
  check('预检全部：草稿引用的图A被排除', !namesAll.includes(fileA), JSON.stringify(namesAll))

  const beforeAll = await (await fetch(API + '/admin/factory-images/all', { headers: H })).json()
  const draftItem = beforeAll.find(x => x.filename === fileA)
  check('所有图片：草稿图标记为已引用', !!draftItem && draftItem.used === true,
    JSON.stringify(draftItem?.references))

  const reject = await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(a.body.url), {
    method: 'DELETE', headers: H,
  })
  check('单张删除：草稿图被拒绝', reject.status === 400, `status=${reject.status}`)

  const exec = await cleanup(0, false)
  check('执行清理成功', exec.status === 200 && exec.body?.deleted >= 2, JSON.stringify(exec.body))
  batchId = exec.body?.batchId || null
  check('执行后返回批次号', !!batchId, String(batchId))

  check('未引用图B已移出 uploads', !(await fileExists(b.body.url)))
  check('未引用图C已移出 uploads', !(await fileExists(c.body.url)))
  check('草稿图A保留在 uploads', await fileExists(a.body.url))

  const trash = await (await fetch(API + '/admin/uploads/trash', { headers: H })).json()
  const batch = trash.find(t => t.batchId === batchId)
  check('回收站包含本次批次', !!batch && batch.count >= 2, JSON.stringify(trash))

  const allAfter = await (await fetch(API + '/admin/factory-images/all', { headers: H })).json()
  check('所有图片不含 .trash 目录内容', allAfter.every(x => !String(x.filename).includes('.trash')))

  const restore = await fetch(API + '/admin/uploads/trash/restore', {
    method: 'POST', headers: HJSON, body: JSON.stringify({ batchId }),
  })
  const restoreBody = await restore.json().catch(() => null)
  check('恢复批次成功', restore.status === 200 && restoreBody?.restored >= 2, JSON.stringify(restoreBody))
  check('图B恢复到 uploads', await fileExists(b.body.url))
  check('图C恢复到 uploads', await fileExists(c.body.url))

  const trashAfter = await (await fetch(API + '/admin/uploads/trash', { headers: H })).json()
  check('恢复后批次从回收站移除', !trashAfter.some(t => t.batchId === batchId))

  const audit = await (await fetch(API + '/admin/audit-logs?page=1&size=20&action=' + encodeURIComponent('清理未引用图片'), { headers: H })).json()
  const records = audit.records || audit.list || []
  check('审计记录已写入', Array.isArray(records) && records.length > 0, JSON.stringify(audit).slice(0, 200))
} catch (e) {
  fail++
  console.log('FAIL 异常 :: ' + e.message)
} finally {
  for (const url of createdFiles) {
    if (!url) continue
    try {
      await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE', headers: H })
    } catch {}
  }
  if (productId) {
    try { await fetch(API + '/products/' + productId, { method: 'DELETE', headers: H }) } catch {}
  }
}

console.log(`\n==== 图片批量清理：${pass}/${pass + fail} 通过 ====`)
if (fail) {
  console.log(results.filter(r => r.startsWith('FAIL')).join('\n'))
  process.exit(1)
}
