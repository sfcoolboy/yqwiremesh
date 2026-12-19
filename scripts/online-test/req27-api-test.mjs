// 需求27 线上后端测试：资料库单份下载（纯文字 md / 含图 zip）+ 下载权限
import zlib from 'node:zlib'

const API = process.env.REQ27_API || 'https://www.yqwiremesh.com'
const STAMP = Date.now()
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
let pass = 0
let fail = 0
const created = []
const uploaded = []
let token = ''

function check(name, ok, detail = '') {
  if (ok) { pass++; console.log('PASS  ' + name) }
  else { fail++; console.log('FAIL  ' + name + (detail ? ' :: ' + detail : '')) }
}

async function api(path, { method = 'GET', body, auth = true, raw = false } = {}) {
  const headers = {}
  if (auth) headers.Authorization = 'Bearer ' + token
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'
  const res = await fetch(API + path, {
    method,
    headers,
    body: body === undefined ? undefined : (body instanceof FormData ? body : JSON.stringify(body)),
  })
  if (raw) return { status: res.status, headers: res.headers, buf: Buffer.from(await res.arrayBuffer()) }
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}

async function download(id, tok = token) {
  const res = await fetch(API + '/api/admin/docs/' + id + '/download', {
    headers: tok ? { Authorization: 'Bearer ' + tok } : {},
  })
  return { status: res.status, headers: res.headers, buf: Buffer.from(await res.arrayBuffer()) }
}

async function uploadPng(label) {
  const form = new FormData()
  form.append('file', new Blob([PNG], { type: 'image/png' }), `req27-${label}-${STAMP}.png`)
  form.append('module', 'docs')
  const res = await api('/api/admin/uploads/image', { method: 'POST', body: form })
  if (res.data?.url) uploaded.push(res.data.url)
  return res
}

async function createDoc(name, content, images = []) {
  const res = await api('/api/admin/docs', {
    method: 'POST',
    body: { fileName: name, content, images },
  })
  if (res.status === 200 && res.data?.id) created.push(res.data.id)
  return res
}

function readZipEntries(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('不是合法的 ZIP 文件')
  const count = buf.readUInt16LE(eocd + 10)
  let offset = buf.readUInt32LE(eocd + 16)
  const entries = []
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) throw new Error('中央目录损坏')
    const method = buf.readUInt16LE(offset + 10)
    const compSize = buf.readUInt32LE(offset + 20)
    const nameLen = buf.readUInt16LE(offset + 28)
    const extraLen = buf.readUInt16LE(offset + 30)
    const commentLen = buf.readUInt16LE(offset + 32)
    const localOffset = buf.readUInt32LE(offset + 42)
    const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen)
    const localNameLen = buf.readUInt16LE(localOffset + 26)
    const localExtraLen = buf.readUInt16LE(localOffset + 28)
    const start = localOffset + 30 + localNameLen + localExtraLen
    const raw = buf.subarray(start, start + compSize)
    const data = method === 0 ? raw : zlib.inflateRawSync(raw)
    entries.push({ name, data })
    offset += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

function parseFileName(disposition) {
  if (!disposition) return ''
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (encoded) {
    try { return decodeURIComponent(encoded[1].trim()) } catch { return encoded[1].trim() }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  return plain ? plain[1].trim() : ''
}

const login = await api('/api/auth/login', {
  method: 'POST', auth: false,
  body: { username: 'admin', password: 'admin123' },
})
check('admin 登录成功', login.status === 200)
token = login.data?.token

const prefix = `req27-${STAMP}`
const imgA = await uploadPng('a')
const imgB = await uploadPng('b')
check('测试图片上传成功', imgA.status === 200 && !!imgA.data?.url && imgB.status === 200 && !!imgB.data?.url)
const fileA = imgA.data?.url?.split('/').pop()
const fileB = imgB.data?.url?.split('/').pop()

// 纯文字资料：直接下载 .md
const textName = `${prefix}-纯文字 说明.md`
const textContent = '# 纯文字资料\n\n没有图片，直接下载 Markdown。\n'
const docText = await createDoc(textName, textContent)
check('创建纯文字资料', docText.status === 200 && !!docText.data?.id)
const dlText = await download(docText.data?.id)
check('纯文字下载返回 200', dlText.status === 200, String(dlText.status))
check('纯文字 Content-Type 为 markdown',
  (dlText.headers.get('content-type') || '').startsWith('text/markdown'),
  dlText.headers.get('content-type') || '')
check('纯文字下载内容与原文一致', dlText.buf.toString('utf8') === textContent)
check('下载响应 no-store', (dlText.headers.get('cache-control') || '').includes('no-store'))
check('中文文件名解析正确', parseFileName(dlText.headers.get('content-disposition')) === textName,
  parseFileName(dlText.headers.get('content-disposition')))

// 含图资料：ZIP 打包 + 链接改写 + 未引用图片不打包
const imgName = `${prefix}-含图 资料.md`
const originalA = 'images/图片 one.png'
const originalB = 'img/pic2.png'
const imgContent = `# 含图资料\n\n![a](${originalA})\n\n<img src="${originalB}">\n\n![外部](https://example.com/x.png)\n`
const docImg = await createDoc(imgName, imgContent, [
  { originalPath: originalA, url: imgA.data.url },
  { originalPath: originalB, url: imgB.data.url },
])
check('创建含图资料', docImg.status === 200 && !!docImg.data?.id)
const dlImg = await download(docImg.data?.id)
check('含图下载返回 200', dlImg.status === 200, String(dlImg.status))
check('含图 Content-Type 为 zip',
  (dlImg.headers.get('content-type') || '').includes('zip'),
  dlImg.headers.get('content-type') || '')
check('ZIP 文件名带 .zip', parseFileName(dlImg.headers.get('content-disposition')) === `${imgName.slice(0, -3)}.zip`,
  parseFileName(dlImg.headers.get('content-disposition')))

let entries = []
try { entries = readZipEntries(dlImg.buf) } catch (e) { check('ZIP 结构可解析', false, e.message) }
const names = entries.map((e) => e.name)
check('ZIP 根目录含 Markdown 原文件', names.includes(imgName), JSON.stringify(names))
check('ZIP 含图片 A（保留中文子目录）', names.includes(originalA), JSON.stringify(names))
check('ZIP 含图片 B（保留原相对路径）', names.includes(originalB), JSON.stringify(names))
check('未引用图片不进入 ZIP', fileA && fileB && !names.some((n) => n.includes(fileB)) && entries.length === 3,
  JSON.stringify(names))

const mdEntry = entries.find((e) => e.name === imgName)
const packaged = mdEntry ? mdEntry.data.toString('utf8') : ''
check('Markdown 图片链接改写为包内路径',
  packaged.includes('](images/%E5%9B%BE%E7%89%87%20one.png)') && packaged.includes('src="img/pic2.png"'),
  packaged)
check('外部图片链接保持不变', packaged.includes('https://example.com/x.png'), packaged)

async function servedBytes(filename) {
  const res = await fetch(API + '/uploads/' + filename)
  return Buffer.from(await res.arrayBuffer())
}
const zipA = entries.find((e) => e.name === originalA)
const zipB = entries.find((e) => e.name === originalB)
const servedA = fileA ? await servedBytes(fileA) : Buffer.alloc(0)
const servedB = fileB ? await servedBytes(fileB) : Buffer.alloc(0)
check('ZIP 内图片 A 字节与站内文件一致', !!zipA && zipA.data.equals(servedA))
check('ZIP 内图片 B 字节与站内文件一致', !!zipB && zipB.data.equals(servedB))

// 缺失图片：409 且不生成坏包
const missingName = `req27-missing-${STAMP}.png`
const docMissing = await createDoc(`${prefix}-缺图.md`, `![m](/uploads/${missingName})\n`)
check('创建缺图资料', docMissing.status === 200 && !!docMissing.data?.id)
const dlMissing = await download(docMissing.data?.id)
check('缺失图片返回 409', dlMissing.status === 409, String(dlMissing.status))
let missingBody = null
try { missingBody = JSON.parse(dlMissing.buf.toString('utf8')) } catch { missingBody = null }
check('409 列出缺失图片名', Array.isArray(missingBody?.missingImages) && missingBody.missingImages.includes(missingName),
  dlMissing.buf.toString('utf8'))
check('409 不返回文件内容', !(dlMissing.headers.get('content-disposition') || '').includes('attachment'))

// 已删除资料：404
const tempDoc = await createDoc(`${prefix}-待删除.md`, '# 待删除\n')
const delRes = await api('/api/admin/docs/' + tempDoc.data?.id, { method: 'DELETE' })
check('删除测试资料成功', delRes.status === 200)
const dlDeleted = await download(tempDoc.data?.id)
check('已删除资料下载返回 404', dlDeleted.status === 404, String(dlDeleted.status))

// 权限：目录含 docs.download，原 docs.view 角色默认获得
const perms = await api('/api/admin/roles/permissions')
const permDownload = (perms.data || []).find((p) => p.permissionCode === 'docs.download')
check('权限目录含 docs.download', !!permDownload, JSON.stringify(permDownload))
check('docs.download 归属 docs.view', permDownload?.parentCode === 'docs.view', JSON.stringify(permDownload))
check('docs.download 名称正确', permDownload?.permissionName === '下载资料', JSON.stringify(permDownload))

const roles = await api('/api/admin/roles')
const adminRole = (roles.data || []).find((r) => r.roleCode === 'ADMIN')
check('原拥有 docs.view 的角色默认获得下载权限',
  !!adminRole && adminRole.permissions.includes('docs.view') && adminRole.permissions.includes('docs.download'),
  JSON.stringify(adminRole?.permissions))

// 无权限用户：仅 docs.view → 403；授予后 200；取消后 403
const roleCode = `REQ27_${STAMP}`
const username = `req27_${STAMP}`
const roleRes = await api('/api/admin/roles', {
  method: 'POST',
  body: {
    roleName: `req27下载角色${STAMP}`,
    roleCode,
    description: 'req27 本地测试角色',
    assignable: true,
    requireWorkEmail: false,
    active: true,
    permissions: ['docs.view'],
    dataScopes: {},
  },
})
check('创建仅 docs.view 角色', roleRes.status === 200 && !!roleRes.data?.id, JSON.stringify(roleRes.data))
const roleId = roleRes.data?.id
const userRes = await api('/api/admin/users', {
  method: 'POST',
  body: {
    username,
    password: 'Test@123456',
    displayName: 'req27测试员',
    workEmail: username + '@yqwiremesh.com',
    roleId,
    active: true,
  },
})
check('创建无下载权限用户', userRes.status === 200 && !!userRes.data?.id, JSON.stringify(userRes.data))
const userId = userRes.data?.id
const tester = await api('/api/auth/login', {
  method: 'POST', auth: false,
  body: { username, password: 'Test@123456' },
})
check('无下载权限用户登录成功', tester.status === 200)
const testerToken = tester.data?.token
const denied = await download(docText.data?.id, testerToken)
check('无 docs.download 下载返回 403', denied.status === 403, String(denied.status))

const grant = await api(`/api/admin/roles/${roleId}`, {
  method: 'PUT',
  body: {
    roleName: `req27下载角色${STAMP}`,
    description: 'req27 本地测试角色',
    assignable: true,
    requireWorkEmail: false,
    active: true,
    permissions: ['docs.view', 'docs.download'],
    dataScopes: {},
  },
})
check('授予下载权限成功', grant.status === 200, JSON.stringify(grant.data))
const allowed = await download(docText.data?.id, testerToken)
check('授予后旧 token 立即返回 200', allowed.status === 200, String(allowed.status))

const revoke = await api(`/api/admin/roles/${roleId}`, {
  method: 'PUT',
  body: {
    roleName: `req27下载角色${STAMP}`,
    description: 'req27 本地测试角色',
    assignable: true,
    requireWorkEmail: false,
    active: true,
    permissions: ['docs.view'],
    dataScopes: {},
  },
})
check('取消下载权限成功', revoke.status === 200)
const deniedAgain = await download(docText.data?.id, testerToken)
check('取消后下载再次 403', deniedAgain.status === 403, String(deniedAgain.status))

const unauth = await download(docText.data?.id, '')
check('未登录下载被拒绝', unauth.status === 401 || unauth.status === 403, String(unauth.status))

// 清理
for (const id of created.slice()) {
  await api('/api/admin/docs/' + id, { method: 'DELETE' })
}
await api('/api/admin/users/' + userId, { method: 'DELETE' })
await api('/api/admin/roles/' + roleId, { method: 'DELETE' })
for (const url of uploaded) {
  await api('/api/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE' })
}
const left = await api('/api/admin/docs?size=100&keyword=' + encodeURIComponent(prefix))
const leftDocs = (left.data?.records || []).filter((r) => (r.fileName || '').includes(prefix))
check('测试资料已清理', leftDocs.length === 0, JSON.stringify(leftDocs.map((d) => d.fileName)))
const leftRoles = await api('/api/admin/roles')
check('测试角色已清理', !(leftRoles.data || []).some((r) => r.roleCode === roleCode))

console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
process.exit(fail === 0 ? 0 : 1)

