// 需求28 水印修复 本地联调脚本（后端 8082 + 测试库 3307）
// 语义：模块开关默认关闭；开关即生效（立即持久化并重生成）；保存按钮只保存参数。
import { readFileSync, existsSync, writeFileSync, unlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'

const BASE = process.env.REQ28_BASE || 'http://127.0.0.1:8082/api'
const UPLOAD_ROOT = process.env.REQ28_UPLOAD_ROOT || 'C:/Users/Administrator/AppData/Local/Temp/deveco/wm-test/uploads'
const ORIGINAL_ROOT = process.env.REQ28_ORIGINAL_ROOT || 'C:/Users/Administrator/AppData/Local/Temp/deveco/wm-test/uploads-original'
const SAMPLE = process.env.REQ28_SAMPLE || 'L:/AI Project/international trade website/uploads/ef4d14e4-65e3-4976-88ab-3338c643c0aa.jpg'

let passed = 0
let failed = 0
let token
const uploaded = []
const strayFiles = []

function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`PASS ${name}${extra ? ' — ' + extra : ''}`) }
  else { failed++; console.log(`FAIL ${name}${extra ? ' — ' + extra : ''}`) }
}

async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (body && !form) headers['Content-Type'] = 'application/json'
  const res = await fetch(BASE + path, { method, headers, body: form ? form : body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}

function hash(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

async function finishedAt() {
  return (await api('/admin/watermark/regenerate/status')).data?.finishedAt ?? null
}

async function waitRegen(prev) {
  for (let i = 0; i < 80; i++) {
    const s = (await api('/admin/watermark/regenerate/status')).data
    if (s && !s.running && s.finishedAt && s.finishedAt !== prev) return s
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('等待重生成超时')
}

async function actAndWait(action) {
  const prev = await finishedAt()
  const result = await action()
  return { result, status: await waitRegen(prev) }
}

async function uploadJpeg(filename, module) {
  const form = new FormData()
  form.append('file', new Blob([readFileSync(SAMPLE)], { type: 'image/jpeg' }), filename)
  if (module) form.append('module', module)
  const up = await api('/admin/uploads/image', { method: 'POST', form })
  const name = up.data?.filename
  if (name) uploaded.push(name)
  return { up, name }
}

const PARAMS = { text: 'YQ Wire Mesh', color: '#000000', opacity: 0.25, fontScale: 0.05, mode: 'tile', angle: -30, spacing: 3, outlineEnabled: true }

async function moduleOf(code) {
  const cfg = (await api('/admin/watermark/config')).data
  return (cfg.modules || []).find((m) => m.moduleCode === code)
}

try {
  const login = await api('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } })
  token = login.data?.token
  check('管理员登录', login.status === 200 && !!token, `HTTP ${login.status}`)

  const cfg0 = (await api('/admin/watermark/config')).data
  check('读取水印配置', !!cfg0?.global)
  check('迁移后默认透明度为 25%', Number(cfg0.global.opacity) === 0.25, String(cfg0.global.opacity))
  check('描边默认开启', cfg0.global.outlineEnabled === true, String(cfg0.global.outlineEnabled))

  // 1. 未配置过的模块默认关闭
  const factory0 = await moduleOf('factory')
  check('未配置过的模块默认关闭', factory0 && factory0.watermarkEnabled === false && !factory0.config,
    `enabled=${factory0?.watermarkEnabled} config=${!!factory0?.config}`)

  // 2. 默认关闭时上传不加水印
  const f1 = await uploadJpeg('factory-off.jpg', 'factory')
  check('模块关闭时上传成功', f1.up.status === 200 && !!f1.name)
  check('模块关闭时上传不加水印', hash(`${UPLOAD_ROOT}/${f1.name}`) === hash(`${ORIGINAL_ROOT}/${f1.name}`))

  // 3. 开关即生效：开启 factory 后自动重生成，无需保存参数
  const on = await actAndWait(() => api('/admin/watermark/config/factory/enabled', { method: 'PUT', body: { enabled: true } }))
  check('开关接口可用', on.result.status === 200)
  check('开启后立即生成水印（无需保存）', hash(`${UPLOAD_ROOT}/${f1.name}`) !== hash(`${ORIGINAL_ROOT}/${f1.name}`), `更新 ${on.status.updated} 张`)
  const factory1 = await moduleOf('factory')
  check('首次开启自动生成模块配置（继承默认参数）', factory1?.config && factory1.config.enabled === true && Number(factory1.config.opacity) === 0.25)

  // 4. 开启后新上传同步带水印
  const f2 = await uploadJpeg('factory-on.jpg', 'factory')
  check('开启后新上传即带水印', hash(`${UPLOAD_ROOT}/${f2.name}`) !== hash(`${ORIGINAL_ROOT}/${f2.name}`))

  // 5. 保存参数（只改数据，不改变开关）
  const saved = await actAndWait(() => api('/admin/watermark/config/factory', { method: 'PUT', body: { ...PARAMS, text: 'FACTORY WM', enabled: true } }))
  check('保存模块参数成功', saved.result.status === 200)
  check('保存参数后重生成生效', hash(`${UPLOAD_ROOT}/${f2.name}`) !== hash(`${ORIGINAL_ROOT}/${f2.name}`), `更新 ${saved.status.updated} 张`)

  // 6. 关闭即恢复原图
  const off = await actAndWait(() => api('/admin/watermark/config/factory/enabled', { method: 'PUT', body: { enabled: false } }))
  check('关闭后恢复原图（字节与 original 一致）', hash(`${UPLOAD_ROOT}/${f2.name}`) === hash(`${ORIGINAL_ROOT}/${f2.name}`), `恢复 ${off.status.restored} 张`)

  // 7. 缺原图清单
  const strayName = `stray-${Date.now()}.jpg`
  writeFileSync(`${UPLOAD_ROOT}/${strayName}`, readFileSync(SAMPLE))
  strayFiles.push(strayName)
  const m1 = await actAndWait(() => api('/admin/watermark/regenerate', { method: 'POST' }))
  check('缺原图文件计入清单', (m1.status.missing || []).includes(strayName))
} catch (e) {
  failed++
  console.log('FAIL 脚本异常: ' + e.message)
} finally {
  for (const name of uploaded.filter(Boolean)) {
    const del = await api('/admin/uploads/unused?url=' + encodeURIComponent('/uploads/' + name), { method: 'DELETE' })
    if (del.status !== 200) console.log('清理失败: ' + name + ' HTTP ' + del.status)
  }
  for (const name of strayFiles) {
    try { unlinkSync(`${UPLOAD_ROOT}/${name}`) } catch { /* ignore */ }
  }
  console.log(`\n结果：${passed} 通过 / ${failed} 失败`)
  process.exit(failed === 0 ? 0 : 1)
}
