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

const products = (await api('/products/admin/list')).body || []
const target = products.find((p) => p.slug === 'hot-dip-galvanized-steel-grating') || products.find((p) => p.categoryId === 1)
if (!target) { console.log('FAIL 找不到目标产品'); process.exit(1) }
const stampSeed = Date.now()
const alphaRes = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: 'TierTwo Widget Alpha', slug: 'tier-two-widget-' + stampSeed, status: 'PUBLISHED',
    categoryId: target.categoryId, sort: 999, description: 'tier two product', imageUrl: target.imageUrl,
    galleryImages: '', keyFeatures: '', specs: '[]', contentHtml: '', contentSections: '',
  }),
})
const betaRes = await api('/products', {
  method: 'POST',
  body: JSON.stringify({
    name: 'TierThree Widget Beta', slug: 'tier-three-widget-' + stampSeed, status: 'PUBLISHED',
    categoryId: 2, sort: 999, description: 'tier three product', imageUrl: target.imageUrl,
    galleryImages: '', keyFeatures: '', specs: '[]', contentHtml: '', contentSections: '',
  }),
})
const other = betaRes.body
if (!alphaRes.body?.id || !other?.id) { console.log('FAIL 测试产品创建失败', JSON.stringify([alphaRes.status, betaRes.status])); process.exit(1) }
const alpha = alphaRes.body

const originalNews = (await api('/news/admin/list')).body || []
const stamp = Date.now()
const created = []
let hadFailure = false

async function createNews(title, content, summary = '') {
  const res = await api('/news', {
    method: 'POST',
    body: JSON.stringify({
      title, slug: 'related-news-test-' + stamp + '-' + created.length,
      summary, content, category: 'Industry News', status: 'PUBLISHED',
      publishDate: new Date().toISOString().slice(0, 19), author: 'QA', source: '',
      coverImageUrl: '',
    }),
  })
  if (res.body?.id) created.push(res.body)
  return res
}

async function setStatus(news, status) {
  return api('/news/' + news.id, { method: 'PUT', body: JSON.stringify({ ...news, status }) })
}

async function related() {
  return (await api('/products/' + target.slug + '/related-news?t=' + Date.now())).body || []
}

async function expectIds(label, expectedIds) {
  const list = await related()
  const ids = list.map((n) => n.id)
  const sameCount = ids.length === expectedIds.length
  const sameSet = expectedIds.every((id) => ids.includes(id)) && ids.every((id) => expectedIds.includes(id))
  check(label, sameCount && sameSet, JSON.stringify({ ids, titles: list.map((n) => n.title?.slice(0, 40)) }))
}

try {
  await createNews('TierOneZebra steel-grating for platforms', 'Lowercase slug phrase steel-grating must match Steel Grating.')
  await createNews('TierTwoZebra ' + alpha.name, 'Installation details for ' + alpha.name + '.')
  await createNews('TierThreeZebra ' + other.name, 'This year product news about ' + other.name + '.')
  await createNews('TierFallbackZebra unrelated', 'Nothing relevant here.')
  const [n1, n2, n3, n4] = created
  console.log('IDS', created.map((n) => n.id).join(','), 'n1', n1.id, 'n2', n2.id, 'target', target.slug)
  check('创建 4 条测试新闻', created.length === 4, String(created.length))
  if (created.length !== 4) throw new Error('news create failed')

  for (const news of originalNews) {
    if (news.id) await setStatus(news, 'DRAFT')
  }
  await setStatus(n2, 'DRAFT')
  await setStatus(n3, 'DRAFT')
  await setStatus(n4, 'DRAFT')
  await new Promise((r) => setTimeout(r, 300))

  await setStatus(n1, 'PUBLISHED')
  await expectIds('第1层：slug/类目短语（大小写与连字符）', [n1.id])

  await setStatus(n2, 'PUBLISHED')
  await expectIds('第1+2层：类目 + 本类产品名', [n1.id, n2.id])

  await setStatus(n1, 'DRAFT')
  await expectIds('第2层：仅本类产品名', [n2.id])

  await setStatus(n3, 'PUBLISHED')
  await expectIds('第2+3层：本类产品 + 今年其它产品', [n2.id, n3.id])

  await setStatus(n2, 'DRAFT')
  await setStatus(n3, 'DRAFT')
  await setStatus(n4, 'PUBLISHED')
  await expectIds('兜底：最新已发布新闻', [n4.id])

  const list = await related()
  check('返回字段完整', list.every((n) => n.id && n.title && n.slug !== undefined && 'publishDate' in n && 'coverImageUrl' in n))
} catch (e) {
  fail++
  hadFailure = true
  console.log('FAIL 异常 :: ' + e.message)
} finally {
  if (alpha?.id) await api('/products/' + alpha.id, { method: 'DELETE' }).catch(() => {})
  if (other?.id) await api('/products/' + other.id, { method: 'DELETE' }).catch(() => {})
  for (const news of created) {
    if (news.id) await api('/news/' + news.id, { method: 'DELETE' }).catch(() => {})
  }
  for (const news of originalNews) {
    if (!news.id) continue
    const current = (await api('/news/admin/list')).body?.find((n) => n.id === news.id)
    if (current && current.status !== news.status) await setStatus(current, news.status)
  }
  const remain = (await api('/news/admin/list')).body || []
  check('测试新闻已删除', !remain.some((n) => String(n.slug || '').startsWith('related-news-test-' + stamp)), String(remain.length))
  const restored = remain.filter((n) => originalNews.some((o) => o.id === n.id && o.status === n.status)).length
  check('原新闻状态已恢复', restored === originalNews.length, `${restored}/${originalNews.length}`)
  console.log('\n==== 相关新闻逻辑: ' + pass + '/' + (pass + fail) + ' 通过 ====')
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail || hadFailure) process.exitCode = 1
}
