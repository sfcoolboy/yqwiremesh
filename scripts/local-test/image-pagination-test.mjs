import { createRequire } from 'node:module'
const require=createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium }=require('playwright')
const BASE='http://localhost:5178', API='http://localhost:8083/api'
let pass=0,fail=0; const failures=[]
const check=(n,ok,e='')=>{ if(ok){pass++;console.log('PASS '+n+(e?' '+e:''))} else {fail++;failures.push(n);console.log('FAIL '+n+(e?' '+e:''))} }
const login=await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin123'})})).json()
const H={'Content-Type':'application/json',Authorization:'Bearer '+login.token}
const api=async(p,o={})=>{const r=await fetch(API+p,{...o,headers:{...H,...(o.headers||{})}});const t=await r.text();return {s:r.status,b:t?JSON.parse(t):null}}
const all=(await api('/admin/factory-images/all')).b||[]
const factoryList=(await api('/admin/factory-images')).b||[]
const factory=factoryList.filter(i=>i.type==='factory')
const extra=Math.max(0, 28 - factory.length)
const created=[]
const pool=all.map(i=>i.url).filter(Boolean)
for(let i=0;i<extra;i++){ const r=await api('/admin/factory-images',{method:'POST',body:JSON.stringify({type:'factory',imageUrl:pool[i%pool.length],caption:'REQ24 '+i,sort:999})}); if(r.b?.id) created.push(r.b.id) }
const browser=await chromium.launch({executablePath:'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe'})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
try{
  await page.goto(BASE+'/admin/login',{waitUntil:'domcontentloaded'})
  await page.fill('input[autocomplete="username"]','admin'); await page.fill('input[autocomplete="current-password"]','admin123'); await page.click('.a-login-form .a-btn-primary'); await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE+'/admin/image-manager',{waitUntil:'domcontentloaded'}); await page.waitForTimeout(1200)
  await page.locator('.block-tab',{hasText:'所有图片'}).click(); await page.waitForTimeout(600)
  const total=all.length
  const pages=Math.ceil(total/24)
  check('所有图片第1页 24 张',(await page.locator('.media-card').count())===24,String(await page.locator('.media-card').count()))
  const pager=await page.locator('.a-pager-info').first().innerText().catch(()=> '')
  check('所有图片页数正确',pager.includes('/ '+pages)||pages===1,`${pages} | ${pager.replace(/\n/g,' ')}`)
  if(pages>1){ await page.locator('button',{hasText:'下一页'}).click(); await page.waitForTimeout(500); check('所有图片第2页 24 张',(await page.locator('.media-card').count())===24,String(await page.locator('.media-card').count())); const p2=await page.locator('.a-pager-info').first().innerText(); check('所有图片页码切到 2',p2.includes('第 2 / '+pages),p2.replace(/\n/g,' ')) }
  await page.locator('.block-tab',{hasText:'工厂图片'}).click(); await page.waitForTimeout(800)
  check('工厂图片第1页 24 张',(await page.locator('.media-card').count())===24,String(await page.locator('.media-card').count()))
  const fpager=await page.locator('.a-pager-info').first().innerText().catch(()=> '')
  check('工厂图片页数正确',fpager.includes('/ 2'),fpager.replace(/\n/g,' '))
  await page.locator('button',{hasText:'下一页'}).click(); await page.waitForTimeout(400)
  check('工厂图片第2页 4 张',(await page.locator('.media-card').count())===4,String(await page.locator('.media-card').count()))
  await page.setViewportSize({width:390,height:844}); await page.waitForTimeout(300)
  check('390 无横向溢出',(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))<=1)
}finally{
  await browser.close()
  for(const id of created){ await api('/admin/factory-images/'+id,{method:'DELETE'}) }
  const after=(await api('/admin/factory-images')).b||[]
  check('临时工厂图片已清理',after.filter(i=>i.type==='factory').length===factory.length,String(after.filter(i=>i.type==='factory').length))
  console.log('\n==== 分页: '+pass+'/'+(pass+fail)+' 通过 ====')
  if(failures.length) console.log('失败：'+failures.join(' / '))
  if(fail) process.exitCode=1
}


