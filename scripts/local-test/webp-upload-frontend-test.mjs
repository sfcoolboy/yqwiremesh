import { createRequire } from 'node:module'
const require=createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium }=require('playwright')
const BASE='http://localhost:5178', API='http://localhost:8082/api'
let pass=0,fail=0; const failures=[]
const check=(n,ok,e='')=>{ if(ok){pass++;console.log('PASS '+n+(e?' '+e:''))} else {fail++;failures.push(n);console.log('FAIL '+n+(e?' '+e:''))} }
const login=await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin123'})})).json()
const H={'Content-Type':'application/json',Authorization:'Bearer '+login.token}
const api=async(p,o={})=>{const r=await fetch(API+p,{...o,headers:{...H,...(o.headers||{})}});const t=await r.text();return t?JSON.parse(t):null}
const prods=await api('/products/admin/list'); const cats=await api('/categories/admin/list/PRODUCT'); const cat=cats.find(c=>c.parentId===null)||cats[0]
const img=prods.find(p=>p.imageUrl)?.imageUrl
const created=await api('/products',{method:'POST',body:JSON.stringify({name:'REQ-WEBP '+Date.now().toString().slice(-5),status:'DRAFT',categoryId:cat.id,sort:999,description:'x',imageUrl:img,galleryImages:'',keyFeatures:'',specs:'[]',contentHtml:'',contentSections:''})})
const id=created.id
const browser=await chromium.launch({executablePath:'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe'})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
let uploadStatus=0,uploadUrl=''
page.on('response',async r=>{ if(r.url().includes('/admin/uploads/image')){ uploadStatus=r.status(); try{const j=await r.json(); uploadUrl=j.url||''}catch{} } })
try{
  await page.goto(BASE+'/admin/login',{waitUntil:'domcontentloaded'})
  await page.fill('input[autocomplete="username"]','admin'); await page.fill('input[autocomplete="current-password"]','admin123'); await page.click('.a-login-form .a-btn-primary'); await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE+'/admin/products/'+id,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.gallery-admin',{timeout:20000}); await page.waitForTimeout(600)
  await page.locator('.gallery-admin .image-file-input').setInputFiles('参考资料/images/1688-701731660249-05.webp')
  await page.waitForTimeout(2500)
  check('WebP 前端转 JPG 上传 200',uploadStatus===200,String(uploadStatus))
  check('返回文件扩展名 .jpg',/\.jpg$/.test(uploadUrl),uploadUrl)
  check('附图已出现在编辑页',(await page.locator('.gallery-admin-item').count())===1,String(await page.locator('.gallery-admin-item').count()))
  await page.locator('.a-sticky-actions button.a-btn-primary').click(); await page.waitForTimeout(2000)
  const saved=(await api('/products/admin/list')).find(p=>p.id===id)
  check('附图已保存',(saved?.galleryImages||'').includes('.jpg'),saved?.galleryImages)
}finally{
  await browser.close()
  if(id) await api('/products/'+id,{method:'DELETE'})
  if(uploadUrl) await fetch(API+'/admin/uploads/unused?url='+encodeURIComponent(uploadUrl),{method:'DELETE',headers:H}).catch(()=>{})
  console.log('\n==== WebP上传: '+pass+'/'+(pass+fail)+' 通过 ====')
  if(failures.length) console.log('失败：'+failures.join(' / '))
  if(fail) process.exitCode=1
}
