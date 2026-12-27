const API = process.env.YQ_API_BASE || 'http://localhost:8086/api'
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log('PASS ' + name + (extra ? ' ' + extra : '')) }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (extra ? ' ' + extra : '')) }
}

const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' }),
})).json()
const H = { Authorization: 'Bearer ' + login.token }
const HJ = { ...H, 'Content-Type': 'application/json' }
const api = async (p, o = {}) => {
  const r = await fetch(API + p, { ...o, headers: { ...HJ, ...(o.headers || {}) } })
  const text = await r.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch {}
  return { status: r.status, body }
}

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
async function upload(name) {
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), name)
  const r = await fetch(API + '/admin/uploads/image', { method: 'POST', headers: H, body: form })
  return { status: r.status, body: await r.json().catch(() => null) }
}

const cats = (await api('/categories/admin/list/PRODUCT')).body || []
const catA = cats.find((c) => c.slug === 'steel-grating') || cats[0]
const catB = cats.find((c) => c.slug === 'galvanized-steel-wire') || cats.find((c) => c.id !== catA.id)
const stamp = Date.now()
const uploaded = []
let originalA = null
let originalB = null

try {
  originalA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  originalB = (await api('/admin/categories/' + catB.id + '/detail-config')).body

  const images = []
  for (let i = 0; i < 4; i++) {
    const up = await upload(`cfg-test-${stamp}-${i}.png`)
    check('上传配置图 ' + i, up.status === 200 && !!up.body?.url)
    images.push(up.body?.url)
    uploaded.push(up.body?.url)
  }

  const processSteps = images.slice(0, 2).concat(images).slice(0, 6).map((url, i) => ({
    imageUrl: url || images[i % images.length],
    title: 'Step ' + (i + 1),
    description: i % 2 ? 'Desc ' + (i + 1) : '',
  }))
  while (processSteps.length < 6) {
    processSteps.push({ imageUrl: images[0], title: 'Step ' + (processSteps.length + 1), description: '' })
  }
  const packingItems = [0, 1, 2, 3, 0, 1].map((idx, i) => ({
    imageUrl: images[idx], title: 'Packing ' + (i + 1), description: 'Pack desc ' + (i + 1),
  }))
  const faqs = Array.from({ length: 10 }, (_, i) => ({ question: 'Question ' + (i + 1), answer: 'Answer line 1\nAnswer line 2 ' + (i + 1) }))

  const saveA = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps, packingItems, installationFaqs: faqs }),
  })
  check('保存 A 分类 6+6+10', saveA.status === 200, `status=${saveA.status}`)

  const getA = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  check('读取 A 分类配置完整', getA?.processSteps?.length === 6 && getA?.packingItems?.length === 6 && getA?.installationFaqs?.length === 10,
    JSON.stringify({ p: getA?.processSteps?.length, k: getA?.packingItems?.length, f: getA?.installationFaqs?.length }))

  const saveB = await api('/admin/categories/' + catB.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({
      processSteps: [{ imageUrl: images[0], title: 'B Step', description: 'B desc' }],
      packingItems: [{ imageUrl: images[1], title: 'B Packing', description: '' }],
      installationFaqs: [{ question: 'B Q?', answer: 'B A' }],
    }),
  })
  check('保存 B 分类 1+1+1', saveB.status === 200)

  const publicCats = (await api('/categories/list/PRODUCT')).body || []
  const pubA = publicCats.find((c) => c.id === catA.id)
  const pubB = publicCats.find((c) => c.id === catB.id)
  check('公开分类接口返回 A/B 不同配置',
    pubA?.processSteps?.includes('Step 6') && pubB?.processSteps?.includes('B Step') && !pubB?.processSteps?.includes('Step 6'))

  const tooManyProcess = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: Array.from({ length: 7 }, (_, i) => ({ imageUrl: images[0], title: 'S' + i })), packingItems: [], installationFaqs: [] }),
  })
  check('工艺第 7 项返回 400', tooManyProcess.status === 400 && String(tooManyProcess.body?.error || '').includes('6'),
    JSON.stringify(tooManyProcess.body))

  const tooManyPacking = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: [], packingItems: Array.from({ length: 7 }, (_, i) => ({ imageUrl: images[0], title: 'P' + i })), installationFaqs: [] }),
  })
  check('包装第 7 项返回 400', tooManyPacking.status === 400 && String(tooManyPacking.body?.error || '').includes('6'), JSON.stringify(tooManyPacking.body))

  const tooManyFaq = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: [], packingItems: [], installationFaqs: Array.from({ length: 11 }, (_, i) => ({ question: 'Q' + i, answer: 'A' + i })) }),
  })
  check('问答第 11 条返回 400', tooManyFaq.status === 400 && String(tooManyFaq.body?.error || '').includes('10'), JSON.stringify(tooManyFaq.body))

  const missingImage = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: [{ imageUrl: '', title: 'x' }], packingItems: [], installationFaqs: [] }),
  })
  check('缺图返回 400', missingImage.status === 400 && String(missingImage.body?.error || '').includes('上传图片'), JSON.stringify(missingImage.body))

  const longTitle = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: [{ imageUrl: images[0], title: 'x'.repeat(201) }], packingItems: [], installationFaqs: [] }),
  })
  check('标题超长返回 400', longTitle.status === 400 && String(longTitle.body?.error || '').includes('200'), JSON.stringify(longTitle.body))

  const allImages = (await api('/admin/factory-images/all')).body || []
  const referenced = allImages.filter((item) => images.includes(item.url) && item.used)
  check('配置图片全部标记为已引用', referenced.length === 4, JSON.stringify(referenced.map((r) => r.url)))

  const emptySave = await api('/admin/categories/' + catA.id + '/detail-config', {
    method: 'PUT', body: JSON.stringify({ processSteps: [], packingItems: [], installationFaqs: [] }),
  })
  check('清空配置成功', emptySave.status === 200)
} finally {
  if (originalA) {
    await api('/admin/categories/' + catA.id + '/detail-config', {
      method: 'PUT', body: JSON.stringify({ processSteps: originalA.processSteps || [], packingItems: originalA.packingItems || [], installationFaqs: originalA.installationFaqs || [] }),
    }).catch(() => {})
  }
  if (originalB) {
    await api('/admin/categories/' + catB.id + '/detail-config', {
      method: 'PUT', body: JSON.stringify({ processSteps: originalB.processSteps || [], packingItems: originalB.packingItems || [], installationFaqs: originalB.installationFaqs || [] }),
    }).catch(() => {})
  }
  for (const url of uploaded) {
    if (url) await fetch(API + '/admin/uploads/unused?url=' + encodeURIComponent(url), { method: 'DELETE', headers: H }).catch(() => {})
  }
  const after = (await api('/admin/categories/' + catA.id + '/detail-config')).body
  const remain = (after?.processSteps || []).length + (after?.packingItems || []).length + (after?.installationFaqs || []).length
  const originCount = (originalA?.processSteps || []).length + (originalA?.packingItems || []).length + (originalA?.installationFaqs || []).length
  check('A 配置已恢复', remain === originCount, `${remain}/${originCount}`)
  console.log('\n==== 分类详情配置 API: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail) process.exitCode = 1
}
