import { writeFileSync, mkdirSync } from 'node:fs'

const API = 'https://www.yqwiremesh.com/api'
const login = await (await fetch(API + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin123' })
})).json()
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }
const pages = await (await fetch(API + '/admin/pages', { headers })).json()
const targets = (Array.isArray(pages) ? pages : []).filter((page) => String(page.title || '').includes('REQ45-P2'))
mkdirSync('backup', { recursive: true })
writeFileSync('backup/req45-p2-pages-backup-' + Date.now() + '.json', JSON.stringify(targets, null, 2), 'utf8')
console.log('匹配页：' + targets.map((page) => page.id + '/' + page.title).join(', ') || '无')
for (const page of targets) {
  const response = await fetch(API + '/admin/pages/' + page.id, { method: 'DELETE', headers })
  console.log('删除', page.id, response.status)
}
const after = await (await fetch(API + '/admin/pages', { headers })).json()
console.log('剩余页面：' + (Array.isArray(after) ? after.length : 'n/a'))
