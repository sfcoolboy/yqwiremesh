// 需求28 水印修复 线上验证（只读为主 + 一次测试上传 + 一次重生成）
import { readFileSync } from 'node:fs'

const BASE = process.env.REQ28_ONLINE_BASE || 'https://www.yqwiremesh.com/api'
const SAMPLE = process.env.REQ28_SAMPLE || 'L:/AI Project/international trade website/uploads/ef4d14e4-65e3-4976-88ab-3338c643c0aa.jpg'

let passed = 0
let failed = 0
let token
const uploaded = []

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

async function waitRegen(prev) {
  for (let i = 0; i < 120; i++) {
    const r = await api('/admin/watermark/regenerate/status')
    const s = r.data
    if (s && !s.running && s.finishedAt && s.finishedAt !== prev) return s
    await new Promise((res) => setTimeout(res, 1000))
  }
  throw new Error('等待线上重生成超时')
}

try {
  const login = await api('/auth/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } })
  token = login.data?.token
  check('线上管理员登录', login.status === 200 && !!token, `HTTP ${login.status}`)

  const cfg = await api('/admin/watermark/config')
  check('线上读取水印配置', cfg.status === 200 && !!cfg.data?.global)
  check('线上全局透明度为 25%', Number(cfg.data.global.opacity) === 0.25, String(cfg.data.global.opacity))
  check('线上描边开关已存在且开启', cfg.data.global.outlineEnabled === true, String(cfg.data.global.outlineEnabled))
  const docs = (cfg.data.modules || []).find((m) => m.moduleCode === 'docs')
  check('线上资料库开关与配置一致', docs && docs.watermarkEnabled === Boolean(docs.config?.enabled ?? false))

  // 上传一张产品图（产品未单独配置 → 走全局）
  const buf = readFileSync(SAMPLE)
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'image/jpeg' }), 'online-check.jpg')
  form.append('module', 'product')
  const up = await api('/admin/uploads/image', { method: 'POST', form })
  const name = up.data?.filename
  if (name) uploaded.push(name)
  check('线上上传测试图成功', up.status === 200 && !!name, `HTTP ${up.status}`)
  if (name) {
    const img = await fetch('https://www.yqwiremesh.com/uploads/' + name)
    check('测试图可公开访问', img.status === 200, `HTTP ${img.status}`)
    console.log('UPLOADED_FILE=' + name)
  }

  // 手动触发生成一次（生产存量图缺原图的会进清单）
  const before = (await api('/admin/watermark/regenerate/status')).data?.finishedAt ?? null
  const regen = await api('/admin/watermark/regenerate', { method: 'POST' })
  check('线上重生成接口可用', regen.status === 202, `HTTP ${regen.status}`)
  const st = await waitRegen(before)
  check('线上重生成完成并返回统计', typeof st.total === 'number', `总数 ${st.total}，更新 ${st.updated}，恢复 ${st.restored}，缺原图 ${st.missing.length}，失败 ${st.failed}`)
  if (st.missing.length) console.log('MISSING_SAMPLE=' + st.missing.slice(0, 5).join(','))
} catch (e) {
  failed++
  console.log('FAIL 脚本异常: ' + e.message)
} finally {
  console.log(`\n结果：${passed} 通过 / ${failed} 失败`)
  if (uploaded.length) console.log('待清理文件：' + uploaded.join(','))
  process.exit(failed === 0 ? 0 : 1)
}
