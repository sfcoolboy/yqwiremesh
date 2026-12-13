// 需求16 本地后端测试：新闻正文图引用 + 图片删除规则统一（图片管理 / 资料库共用引用校验）
// 用法：node scripts/local-test/req16-local-test.mjs
// 覆盖：新闻正文图被识别为已使用、资料库删文档后图因新闻引用保留、删新闻后图变未使用可删、被引用图拒绝删除
import { access } from 'node:fs/promises'
import { constants } from 'node:fs'
import path from 'node:path'

const BASE = 'http://localhost:8082/api'
const UPLOAD_DIR = 'L:/AI Project/international trade website/backend/uploads'
const ORIGINAL_DIR = 'L:/AI Project/international trade website/backend/uploads-original'
const ADMIN = { username: 'admin', password: 'admin123' }
const STAMP = Date.now().toString().slice(-8)
const DOC_NAME = `REQ16-测试资料-${STAMP}.md`
const NEWS_TITLE = `REQ16 测试新闻 ${STAMP}`
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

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
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = text
  }
  return { status: response.status, data }
}

async function login(username, password) {
  const { status, data } = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
  if (status !== 200) throw new Error(`登录失败 ${status}: ${JSON.stringify(data)}`)
  return data.token
}

async function fileExists(target) {
  try {
    await access(target, constants.F_OK)
    return true
  } catch {
    return false
  }
}

async function main() {
  const adminToken = await login(ADMIN.username, ADMIN.password)
  check('管理员登录', !!adminToken)

  // 1. 上传一张测试图（返回 url 带 uuid 前缀，用返回 url 精确匹配）
  const imageForm = new FormData()
  imageForm.append('file', new Blob([PNG], { type: 'image/png' }), `req16-${STAMP}.png`)
  const imageRes = await request('/admin/uploads/image', { method: 'POST', body: imageForm }, adminToken)
  check('测试图片上传成功', imageRes.status === 200 && !!imageRes.data?.url, JSON.stringify(imageRes.data))
  const imageUrl = imageRes.data?.url
  const imageFilename = imageUrl?.split('/').pop()

  // 2. 创建新闻，正文中以 <img> 引用该图（news-content 引用，需求16核心）
  const newsContent = [
    '<p>需求16 测试新闻正文。</p>',
    `<img src="${imageUrl}" alt="测试" />`,
  ].join('')
  const newsRes = await request(
    '/news',
    {
      method: 'POST',
      body: JSON.stringify({
        title: NEWS_TITLE,
        content: newsContent,
        category: 'company',
        deleted: false,
      }),
    },
    adminToken,
  )
  check('创建新闻成功', newsRes.status === 200 && !!newsRes.data?.id, JSON.stringify(newsRes.data))
  const newsId = newsRes.data?.id

  // 3. 创建资料库文档，同样引用该图（docs 引用）
  const markdown = [
    '# 资料库测试文档',
    '',
    `![测试图片](images/test-${STAMP}.png)`,
    '',
  ].join('\n')
  const createRes = await request(
    '/admin/docs',
    {
      method: 'POST',
      body: JSON.stringify({
        fileName: DOC_NAME,
        content: markdown,
        images: [{ originalPath: `images/test-${STAMP}.png`, url: imageUrl }],
      }),
    },
    adminToken,
  )
  check('上传资料成功', createRes.status === 200 && !!createRes.data?.id, JSON.stringify(createRes.data))
  const docId = createRes.data?.id

  // 4. 所有图片：该图应被识别为已使用，且同时含新闻正文 + 资料库两类引用
  const allRes = await request('/admin/factory-images/all', {}, adminToken)
  const item = (allRes.data || []).find((img) => img.url === imageUrl)
  check('图片进入所有图片', !!item, JSON.stringify(allRes.data?.slice?.(0, 3)))
  check('图片标记为已使用', !!item && item.used === true, JSON.stringify(item))
  const refCats = (item?.references || []).map((r) => r.category)
  check('引用含新闻正文(news-content)', refCats.includes('news-content'), JSON.stringify(refCats))
  check('引用含资料库(docs)', refCats.includes('docs'), JSON.stringify(refCats))
  check('分类集合含 news-content 与 docs', !!item && item.categories?.includes('news-content') && item.categories?.includes('docs'), JSON.stringify(item?.categories))
  check('图片文件已落盘', !!imageFilename && (await fileExists(path.join(UPLOAD_DIR, imageFilename))))

  // 5. 删除资料库文档：图因被新闻正文引用而保留
  const delDoc = await request(`/admin/docs/${docId}`, { method: 'DELETE' }, adminToken)
  check('删除资料成功', delDoc.status === 200, JSON.stringify(delDoc.data))
  const allAfterDoc = await request('/admin/factory-images/all', {}, adminToken)
  const itemAfterDoc = (allAfterDoc.data || []).find((img) => img.url === imageUrl)
  check('删资料后图片仍在且仍被引用', !!itemAfterDoc && itemAfterDoc.used === true, JSON.stringify(itemAfterDoc))
  check('删资料后图片文件保留', !!imageFilename && (await fileExists(path.join(UPLOAD_DIR, imageFilename))))
  const refCatsAfterDoc = (itemAfterDoc?.references || []).map((r) => r.category)
  check('删资料后仅剩新闻正文引用', refCatsAfterDoc.includes('news-content') && !refCatsAfterDoc.includes('docs'), JSON.stringify(refCatsAfterDoc))

  // 6. 新闻仍引用该图时，图片管理删除应被拒绝
  const refuseDel = await request(`/admin/uploads/unused?url=${encodeURIComponent(imageUrl)}`, { method: 'DELETE' }, adminToken)
  check('被引用图拒绝删除', refuseDel.status === 400, String(refuseDel.status))

  // 7. 删除新闻：图失去唯一引用，变为未使用
  const delNews = await request(`/news/${newsId}`, { method: 'DELETE' }, adminToken)
  check('删除新闻成功', delNews.status === 200, String(delNews.status))
  const allAfterNews = await request('/admin/factory-images/all', {}, adminToken)
  const itemAfterNews = (allAfterNews.data || []).find((img) => img.url === imageUrl)
  check('删新闻后图片变为未使用', !!itemAfterNews && itemAfterNews.used === false, JSON.stringify(itemAfterNews))
  check('删新闻后图片文件仍存在(孤儿)', !!imageFilename && (await fileExists(path.join(UPLOAD_DIR, imageFilename))))

  // 8. 图已无引用，图片管理删除应成功并清理文件
  const delOk = await request(`/admin/uploads/unused?url=${encodeURIComponent(imageUrl)}`, { method: 'DELETE' }, adminToken)
  check('未使用图删除成功', delOk.status === 200, JSON.stringify(delOk.data))
  check('删除后图片文件已清理', !imageFilename || !(await fileExists(path.join(UPLOAD_DIR, imageFilename))))
  check('删除后原图已清理', !imageFilename || !(await fileExists(path.join(ORIGINAL_DIR, imageFilename))))

  // 9. 审计日志核对
  const auditDoc = await request('/admin/audit-logs?page=1&size=20&action=删除资料', {}, adminToken)
  check('审计日志记录删除资料', (auditDoc.data?.records || []).some((r) => r.action === '删除资料'), JSON.stringify(auditDoc.data?.records?.[0]))
  const auditNews = await request('/admin/audit-logs?page=1&size=20&action=删除新闻', {}, adminToken)
  check('审计日志记录删除新闻', (auditNews.data?.records || []).some((r) => r.action === '删除新闻'))
  const auditImg = await request('/admin/audit-logs?page=1&size=20&action=删除图片', {}, adminToken)
  check('审计日志记录删除图片', (auditImg.data?.records || []).some((r) => r.action === '删除图片'))

  console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) {
    console.log('失败项：')
    for (const f of failures) console.log(' - ' + f)
  }
  process.exitCode = fail ? 1 : 0
}

main().catch((error) => {
  console.error('测试异常：', error)
  process.exitCode = 1
})
