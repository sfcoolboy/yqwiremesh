import { createRequire } from 'node:module'
const require=createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium }=require('playwright')
const BASE='https://www.yqwiremesh.com', API=BASE+'/api'
let pass=0,fail=0; const failures=[]
const check=(n,ok,e='')=>{ if(ok){pass++;console.log('PASS '+n+(e?' '+e:''))} else {fail++;failures.push(n);console.log('FAIL '+n+(e?' '+e:''))} }
const login=await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin123'})})).json()
const H={'Content-Type':'application/json',Authorization:'Bearer '+login.token}
const api=async(p,o={})=>{const r=await fetch(API+p,{...o,headers:{...H,...(o.headers||{})}});const t=await r.text();try{return {s:r.status,b:t?JSON.parse(t):null}}catch{return {s:r.status,b:t.slice(0,80)}}}
const prods=(await api('/products/admin/list')).b||[]; const cats=(await api('/categories/admin/list/PRODUCT')).b||[]; const cat=cats.find(c=>c.parentId===null)||cats[0]
const img=prods.find(p=>p.imageUrl)?.imageUrl
const created=await api('/products',{method:'POST',body:JSON.stringify({name:'REQ-WEBP-ONLINE '+Date.now().toString().slice(-5),status:'DRAFT',categoryId:cat.id,sort:999,description:'x',imageUrl:img,galleryImages:'',keyFeatures:'',specs:'[]',contentHtml:'',contentSections:''})})
const id=created.b?.id
const browser=await chromium.launch({executablePath:'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',args:['--proxy-server=direct://','--proxy-bypass-list=*']})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
let upStatus=0,upUrl=''
page.on('response',async r=>{ if(r.url().includes('/admin/uploads/image')){ upStatus=r.status(); try{const j=await r.json(); upUrl=j.url||''}catch{} } })
try{
  await page.goto(BASE+'/admin/login',{waitUntil:'domcontentloaded'})
  await page.fill('input[autocomplete="username"]','admin'); await page.fill('input[autocomplete="current-password"]','admin123'); await page.click('.a-login-form .a-btn-primary'); await page.waitForURL('**/admin/dashboard',{timeout:30000})
  await page.goto(BASE+'/admin/products/'+id,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.gallery-admin',{timeout:30000}); await page.waitForTimeout(800)
  await page.locator('.gallery-admin .image-file-input').setInputFiles('参考资料/images/1688-701731660249-05.webp')
  await page.waitForTimeout(3000)
  check('线上 WebP 转 JPG 上传 200',upStatus===200,String(upStatus))
  check('线上返回 .jpg',/\.jpg$/.test(upUrl),upUrl)
  await page.locator('.a-sticky-actions button.a-btn-primary').click(); await page.waitForTimeout(2500)
  const saved=((await api('/products/admin/list')).b||[]).find(p=>p.id===id)
  check('线上附图保存',(saved?.galleryImages||'').includes('.jpg'),saved?.galleryImages)
}finally{
  await browser.close()
  const gif=Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64')
  const rawUpload=async(blob,name)=>{const f=new FormData();f.append('file',blob,name);const r=await fetch(API+'/admin/uploads/image',{method:'POST',headers:{Authorization:'Bearer '+login.token},body:f});const t=await r.text();return {s:r.status,b:t?JSON.parse(t):null}}
  const upGif=await rawUpload(new Blob([gif],{type:'image/jpeg'}),'gif-as.jpg')
  check('线上 GIF 伪装 jpg 200',upGif.s===200,JSON.stringify(upGif.b).slice(0,60))
  const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"></svg>')
  const upSvg=await rawUpload(new Blob([svg],{type:'image/jpeg'}),'svg-as.jpg')
  check('线上 SVG 返回友好 400',upSvg.s===400&&String(upSvg.b?.error||'').includes('格式不受支持'),JSON.stringify(upSvg.b).slice(0,80))
  const webp=Buffer.from([0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50])
  const upWebp=await rawUpload(new Blob([webp],{type:'image/webp'}),'x.webp')
  check('线上 WebP 直传提示友好',upWebp.s===400&&String(upWebp.b?.error||'').includes('WebP'),JSON.stringify(upWebp.b).slice(0,80))
  if(id) await api('/products/'+id,{method:'DELETE'})
  for(const u of [upUrl,upGif.b?.url]) if(u) await fetch(API+'/admin/uploads/unused?url='+encodeURIComponent(u),{method:'DELETE',headers:H}).catch(()=>{})
  const left=((await api('/products/admin/list')).b||[]).some(p=>p.id===id)
  check('临时产品已清理',!left)
  console.log('\n==== 线上上传兼容: '+pass+'/'+(pass+fail)+' 通过 ====')
  if(failures.length) console.log('失败：'+failures.join(' / '))
  if(fail) process.exitCode=1
}

