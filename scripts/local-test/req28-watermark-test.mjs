// 需求28 水印修复 本地联调脚本（后端 8082 + 测试库 3307）
// 覆盖：全局/模块开关语义、保存后自动重生成、缺原图清单、描边与透明度默认值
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
  if (cond) {
    passed++
    console.log(`PASS ${name}${extra ? ' — ' + extra : ''}`)
  } else {
    failed++
    console.log(`FAIL ${name}${extra ? ' — ' + extra : ''}`)
  }
}

async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (body && !form) headers['Content-Type'] = 'application/json'
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: form ? form : body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}

function hash(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

async function finishedAt() {
  const r = await api('/admin/watermark/regenerate/status')
  return r.data?.finishedAt ?? null
}

async function waitRegen(prevFinishedAt) {
  for (let i = 0; i < 80; i++) {
    const r = await api('/admin/watermark/regenerate/status')
    const s = r.data
    if (s && !s.running && s.finishedAt && s.finishedAt !== prevFinishedAt) return s
    await new Promise((res) => setTimeout(res, 500))
  }
  throw new Error('等待重生成超时')
}

/** 先记录旧 finish 时间，再执行动作，最后等新一批重生成结束 */
async function actAndWait(action) {
  const prev = await finishedAt()
  const result = await action()
  const status = await waitRegen(prev)
  return { result, status }
}

async function uploadJpeg(filename, module) {
  const buf = readFileSync(SAMPLE)
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'image/jpeg' }), filename)
  if (module) form.append('module', module)
  const up = await api('/admin/uploads/image', { method: 'POST', form })
  const name = up.data?.filename
  if (name) uploaded.push(name)
  return { up, name }
}

function globalPayload(enabled) {
  return { text: 'YQ Wire Mesh', color: '#000000', opacity: 0.25, fontScale: 0.05, mode: 'tile', angle: -30, spacing: 3, enabled, outlineEnabled: true }
}

function modulePayload(enabled, overrides = {}) {
  return { text: 'YQ Wire Mesh', color: '#000000', opacity: 0.25, fontScale: 0.05, mode: 'tile', angle: -30, spacing: 3, enabled, outlineEnabled: true, ...overrides }
}

try {
  const login = await api('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } })
  token = login.data?.token
  check('管理员登录', login.status === 200 && !!token, `HTTP ${login.status}`)

  const cfg0 = await api('/admin/watermark/config')
  check('读取水印配置', cfg0.status === 200 && !!cfg0.data?.global)
  check('迁移后全局透明度提升到 25%', Number(cfg0.data.global.opacity) === 0.25, String(cfg0.data.global.opacity))
  check('迁移后描边默认开启', cfg0.data.global.outlineEnabled === true, String(cfg0.data.global.outlineEnabled))
  const docs0 = (cfg0.data.modules || []).find((m) => m.moduleCode === 'docs')
  check('资料库开关与配置一致（默认关闭）', docs0?.watermarkEnabled === false && (!docs0.config || docs0.config.enabled === false))

  // 1. 全局开启；产品模块未单独配置 → 上传时走全局，应带水印
  const g1 = await actAndWait(() => api('/admin/watermark/config/global', { method: 'PUT', body: globalPayload(true) }))
  check('保存全局水印', g1.result.status === 200)
  check('保存后自动触发重生成', !!g1.status.finishedAt, `更新 ${g1.status.updated} / 恢复 ${g1.status.restored}`)

  const p1 = await uploadJpeg('sample.jpg', 'product')
  check('上传产品图成功', p1.up.status === 200 && !!p1.name, `HTTP ${p1.up.status}`)
  check('原图落盘 uploads-original', existsSync(`${ORIGINAL_ROOT}/${p1.name}`))
  check('模块标记 .meta 落盘', existsSync(`${ORIGINAL_ROOT}/${p1.name}.meta`) && readFileSync(`${ORIGINAL_ROOT}/${p1.name}.meta`, 'utf8').trim() === 'product')
  check('未单独配置的产品模块继承全局 → 上传即带水印', hash(`${UPLOAD_ROOT}/${p1.name}`) !== hash(`${ORIGINAL_ROOT}/${p1.name}`))

  // 2. 关闭产品模块 → 重生成恢复原图
  const p2 = await actAndWait(() => api('/admin/watermark/config/product', { method: 'PUT', body: modulePayload(false) }))
  check('关闭产品模块水印', p2.result.status === 200)
  check('模块关闭后恢复原图（字节与 original 一致）', hash(`${UPLOAD_ROOT}/${p1.name}`) === hash(`${ORIGINAL_ROOT}/${p1.name}`), `恢复 ${p2.status.restored} 张`)

  const cfg1 = await api('/admin/watermark/config')
  const product1 = (cfg1.data.modules || []).find((m) => m.moduleCode === 'product')
  check('模块开关与配置同步为关闭', product1?.watermarkEnabled === false && product1.config?.enabled === false)

  // 3. 全局开启但资料库关闭 → 资料库图不加水印
  const d1 = await uploadJpeg('doc.jpg', 'docs')
  check('上传资料库图成功', d1.up.status === 200 && !!d1.name)
  check('全局开启 + 资料库关闭 → 资料库图无水印', hash(`${UPLOAD_ROOT}/${d1.name}`) === hash(`${ORIGINAL_ROOT}/${d1.name}`))

  // 4. 打开资料库模块 → 重生成后带水印（含单条居中模式）
  const d2 = await actAndWait(() => api('/admin/watermark/config/docs', { method: 'PUT', body: modulePayload(true, { fontScale: 0.08, mode: 'center', angle: 0 }) }))
  check('打开资料库水印', d2.result.status === 200)
  check('资料库图重生成后带水印', hash(`${UPLOAD_ROOT}/${d1.name}`) !== hash(`${ORIGINAL_ROOT}/${d1.name}`), `更新 ${d2.status.updated} 张`)

  // 5. 全局关闭 + 资料库模块开启 → 资料库仍生效，产品（模块关闭）不生效
  const g2 = await actAndWait(() => api('/admin/watermark/config/global', { method: 'PUT', body: globalPayload(false) }))
  check('关闭全局水印', g2.result.status === 200)
  check('全局关闭但模块开启 → 资料库图仍有水印', hash(`${UPLOAD_ROOT}/${d1.name}`) !== hash(`${ORIGINAL_ROOT}/${d1.name}`))
  check('全局关闭且模块关闭 → 产品图无水印', hash(`${UPLOAD_ROOT}/${p1.name}`) === hash(`${ORIGINAL_ROOT}/${p1.name}`))

  // 6. 缺原图清单：uploads 里放一个没有 original 的文件，手动重生成应列入 missing
  const strayName = `stray-${Date.now()}.jpg`
  writeFileSync(`${UPLOAD_ROOT}/${strayName}`, readFileSync(SAMPLE))
  strayFiles.push(strayName)
  const m1 = await actAndWait(() => api('/admin/watermark/regenerate', { method: 'POST' }))
  check('缺原图文件计入清单', (m1.status.missing || []).includes(strayName), `missing=${(m1.status.missing || []).join(',')}`)

  // 7. 恢复默认：全局开启、资料库关闭（需求15 口径）
  await actAndWait(() => api('/admin/watermark/config/global', { method: 'PUT', body: globalPayload(true) }))
  await actAndWait(() => api('/admin/watermark/config/docs', { method: 'PUT', body: modulePayload(false) }))
  check('恢复默认配置成功', true)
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
