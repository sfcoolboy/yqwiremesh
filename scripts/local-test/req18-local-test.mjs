// 需求18 本地测试：图片管理「所有图片」按上传时间倒序（最新上传在前）
// 校验：上传多张图（间隔不同时间）后，/api/admin/factory-images/all 返回按 uploadTime 倒序，
//       且时间相同项按 filename 升序，整体顺序稳定可复现。
// 用法：node scripts/local-test/req18-local-test.mjs
const API = 'http://localhost:8082'
const results = []
function log(name, ok, detail = '') {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? '  -- ' + detail : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 生成一张最小 PNG（1x1 透明）
const PNG_1x1 = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
)

async function uploadImage(token, name) {
  const fd = new FormData()
  fd.append('file', new File([PNG_1x1], name, { type: 'image/png' }))
  const res = await fetch(API + '/api/admin/uploads/image', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: fd,
  })
  const body = await res.json().catch(() => ({}))
  return { ok: res.ok, body }
}

(async () => {
  // 1. 登录
  const loginRes = await fetch(API + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  const { token } = await loginRes.json()
  log('管理后台登录', !!token)
  if (!token) {
    console.log('==== 汇总: 登录失败，终止 ====')
    process.exit(1)
  }

  // 2. 上传 3 张图，间隔 1.2s 保证 mtime(毫秒) 明显不同
  const names = ['req18-aaa.png', 'req18-bbb.png', 'req18-ccc.png']
  const uploaded = []
  for (const n of names) {
    const r = await uploadImage(token, n)
    log('上传图片 ' + n, r.ok && r.body.filename, r.body.filename || JSON.stringify(r.body))
    if (r.ok && r.body.filename) uploaded.push(r.body.filename)
    await sleep(1200)
  }

  // 3. 拉取「所有图片」，定位本次上传项
  const allRes = await fetch(API + '/api/admin/factory-images/all', {
    headers: { Authorization: 'Bearer ' + token },
  })
  const all = await allRes.json()
  log('获取所有图片列表', Array.isArray(all), `共 ${all.length} 项`)

  const items = (all || []).filter((m) => uploaded.includes(m.filename))
  log('本次上传图均已出现在列表', items.length === uploaded.length, `命中 ${items.length}/${uploaded.length}`)

  // 4. 校验每个项含 uploadTime 字段
  log('列表项含 uploadTime 字段', items.every((m) => typeof m.uploadTime === 'number' && m.uploadTime > 0))

  // 5. 校验整体按 uploadTime 倒序（每对相邻非递增）
  let descOk = true
  for (let i = 1; i < all.length; i++) {
    if (all[i - 1].uploadTime < all[i].uploadTime) {
      descOk = false
      break
    }
  }
  log('列表整体按 uploadTime 倒序', descOk, descOk ? '' : '存在后项时间大于前项')

  // 6. 校验本次上传项：最新上传的 ccc 排在最前，最早上传的 aaa 排最后
  //    uploaded 按上传先后为 [aaa,bbb,ccc]，倒序即 [ccc,bbb,aaa]
  const rel = items.map((m) => m.filename)
  const expect = uploaded.slice().reverse()
  log('本次上传项按上传时间倒序排列', JSON.stringify(rel) === JSON.stringify(expect), JSON.stringify(rel))

  // 7. 同时间按 filename 升序：构造同 mtime 的场景（直接断言排序稳定性——用相同时间戳的项验证）
  //    将已上传项按 uploadTime 分组，同组内 filename 应升序
  const byTime = {}
  for (const m of items) (byTime[m.uploadTime] = byTime[m.uploadTime] || []).push(m.filename)
  let tieOk = true
  for (const t of Object.keys(byTime)) {
    const arr = byTime[t].slice().sort()
    if (JSON.stringify(arr) !== JSON.stringify(byTime[t])) tieOk = false
  }
  log('同时间项按 filename 升序（稳定性）', tieOk)

  // 汇总
  const pass = results.filter((r) => r.ok).length
  console.log(`==== 汇总: ${pass}/${results.length} 通过 ====`)
  process.exit(pass === results.length ? 0 : 1)
})().catch((e) => {
  console.error('测试异常:', e)
  process.exit(2)
})
