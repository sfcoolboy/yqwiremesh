const BASE = (process.env.YQ_ONLINE_BASE || 'https://www.yqwiremesh.com') + '/api'
const ADMIN = { username: 'admin', password: 'admin123' }
const STAMP = Date.now().toString().slice(-8)
const PREFIX = `REQ15ON-${STAMP}`

let pass = 0
let fail = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) {
    pass++
    console.log(`PASS | ${name}`)
  } else {
    fail++
    failures.push(name + (detail ? ` -> ${detail}` : ''))
    console.log(`FAIL | ${name}${detail ? ' -> ' + detail : ''}`)
  }
}

async function request(pathname, options = {}, token) {
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(BASE + pathname, { ...options, headers })
  const text = await response.text()
  let data
  try { data = text ? JSON.parse(text) : undefined } catch { data = text }
  return { status: response.status, data }
}

async function cleanup(token) {
  const list = await request(`/admin/docs?page=1&size=100&keyword=${encodeURIComponent(PREFIX)}`, {}, token)
  for (const doc of list.data?.records || []) {
    await request(`/admin/docs/${doc.id}`, { method: 'DELETE' }, token)
  }
}

async function main() {
  const login = await request('/auth/login', { method: 'POST', body: JSON.stringify(ADMIN) })
  check('管理员登录', login.status === 200 && !!login.data?.token, JSON.stringify(login.data))
  const token = login.data?.token
  if (!token) throw new Error('登录失败')

  await cleanup(token)

  const config = await request('/admin/watermark/config', {}, token)
  const docsModule = (config.data?.modules || []).find((m) => m.moduleCode === 'docs')
  check('水印模块包含资料库', !!docsModule)
  check('资料库默认无水印', !!docsModule?.config && docsModule.config.enabled === false)

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), `${PREFIX}.png`)
  form.append('module', 'docs')
  const imageRes = await request('/admin/uploads/image', { method: 'POST', body: form }, token)
  check('资料库图片上传', imageRes.status === 200 && !!imageRes.data?.url, JSON.stringify(imageRes.data))
  const imageUrl = imageRes.data?.url

  const markdown = `# 线上资料\n\n## 第一节\n\n![图](images/pic.png)\n\n## 第二节\n\n正文\n`
  const createRes = await request(
    '/admin/docs',
    {
      method: 'POST',
      body: JSON.stringify({
        fileName: `${PREFIX}-资料.md`,
        content: markdown,
        images: [{ originalPath: 'images/pic.png', url: imageUrl }],
      }),
    },
    token,
  )
  check('上传资料成功', createRes.status === 200 && !!createRes.data?.id, JSON.stringify(createRes.data))
  const docId = createRes.data?.id

  const sourceAccess = await fetch(
    (process.env.YQ_ONLINE_BASE || 'https://www.yqwiremesh.com') + '/uploads/' + createRes.data.storedPath,
  )
  check('Markdown 原文禁止静态下载', sourceAccess.status !== 200, String(sourceAccess.status))

  const listRes = await request(`/admin/docs?page=1&size=20&keyword=${encodeURIComponent(PREFIX)}`, {}, token)
  check('按文件名搜索命中', (listRes.data?.records || []).some((d) => d.id === docId))
  check('分页结构完整', ['records', 'total', 'pages'].every((k) => k in (listRes.data || {})))

  const detailRes = await request(`/admin/docs/${docId}`, {}, token)
  check('读取详情并重写图片链接', detailRes.status === 200 && (detailRes.data?.content || '').includes(imageUrl))

  const allRes = await request('/admin/factory-images/all', {}, token)
  const imageItem = (allRes.data || []).find((img) => img.url === imageUrl)
  check('图片进入所有图片', !!imageItem)
  check('图片标记资料库分类', !!imageItem?.categories?.includes('docs'))
  check('图片标记已使用', !!imageItem?.used)

  const deleteRes = await request(`/admin/docs/${docId}`, { method: 'DELETE' }, token)
  check('删除资料成功', deleteRes.status === 200, JSON.stringify(deleteRes.data))
  const detailAfter = await request(`/admin/docs/${docId}`, {}, token)
  check('删除后详情 404', detailAfter.status === 404)
  const allAfter = await request('/admin/factory-images/all', {}, token)
  const keptImage = (allAfter.data || []).find((img) => img.url === imageUrl)
  // 需求20 起：删除资料只删资料本身，图片保留在图片库并变为未使用
  check('删除资料后图片仍保留', !!keptImage)
  check('删除资料后图片变为未使用', keptImage?.used === false)

  const auditUpload = await request('/admin/audit-logs?page=1&size=20&action=上传资料', {}, token)
  check('审计日志记录上传资料', (auditUpload.data?.records || []).some((r) => r.action === '上传资料'))
  const auditDelete = await request('/admin/audit-logs?page=1&size=20&action=删除资料', {}, token)
  check('审计日志记录删除资料', (auditDelete.data?.records || []).some((r) => r.action === '删除资料'))

  const bigRes = await request(
    '/admin/docs',
    {
      method: 'POST',
      body: JSON.stringify({ fileName: `${PREFIX}-big.md`, content: 'A'.repeat(5 * 1024 * 1024 + 10), images: [] }),
    },
    token,
  )
  check('超过5MB被拒绝', bigRes.status === 400)

  await cleanup(token)
  console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) {
    console.log('失败项：')
    for (const item of failures) console.log(' - ' + item)
  }
  process.exitCode = fail ? 1 : 0
}

main().catch((error) => {
  console.error('测试异常：', error)
  process.exitCode = 1
})
