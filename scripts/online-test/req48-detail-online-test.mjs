import { createRequire } from 'node:module'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')
const BASE='https://www.yqwiremesh.com'
const API=BASE+'/api'
let pass=0,fail=0; const failures=[]
const check=(n,ok,e='')=>{ if(ok){pass++;console.log('PASS '+n+(e?' '+e:''))} else {fail++;failures.push(n);console.log('FAIL '+n+(e?' '+e:''))} }
const login=await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin123'})})).json()
const H={'Content-Type':'application/json',Authorization:'Bearer '+login.token}
const api=async(p,o={})=>{const r=await fetch(API+p,{...o,headers:{...H,...(o.headers||{})}});const t=await r.text();return {status:r.status,body:t?JSON.parse(t):null}}
const products=(await api('/products/admin/list')).body||[]
const target=products.find(p=>p.status==='PUBLISHED'&&p.slug&&p.id===1)||products.find(p=>p.status==='PUBLISHED'&&p.slug)
const cats=(await api('/categories/admin/list/PRODUCT')).body||[]
const catSlug=(cats.find(c=>c.id===target.categoryId)?.slug)||cats[0].slug
const all=(await api('/admin/factory-images/all')).body||[]
const pool=[...new Set([target.imageUrl,...all.map(i=>i.url)].filter(Boolean))].slice(0,4)
check('素材 ≥4',pool.length>=4,String(pool.length))
const backup={galleryImages:target.galleryImages||'',keyFeatures:target.keyFeatures||''}
const heroList=(await api('/admin/factory-images')).body||[]
let hero=heroList.find(h=>h.type==='page-hero'&&h.page==='products')
let heroId=hero?.id||null, heroCreated=false
if(!heroId){ const c=await api('/admin/factory-images',{method:'POST',body:JSON.stringify({type:'page-hero',page:'products',imageUrl:pool[0],caption:'REQ48 online',sort:0})}); heroId=c.body?.id; heroCreated=Boolean(heroId) }
check('产品页 hero 就绪',Boolean(heroId),String(heroId))
await api('/products/'+target.id,{method:'PUT',body:JSON.stringify({galleryImages:JSON.stringify(pool.slice(1,4)),keyFeatures:JSON.stringify(['Feature one','Feature two','Feature three'])})})
const browser=await chromium.launch({executablePath:'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',args:['--proxy-server=direct://','--proxy-bypass-list=*']})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
const errors=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text())})
try{
  await page.goto(BASE+'/products',{waitUntil:'domcontentloaded'}); await page.waitForTimeout(1200)
  await page.locator('a.yq-product-card[href$="/'+target.slug+'"]').first().click()
  await page.waitForSelector('.detail-top',{timeout:30000})
  await page.waitForFunction(() => {
    const hero = document.querySelector('.detail-hero img')
    const thumbs = document.querySelectorAll('.gallery-thumbs button').length
    const features = document.querySelectorAll('.feature-list li').length
    return !!hero && thumbs >= 4 && features >= 3
  }, null, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(300)
  const heroBox=await page.locator('.detail-hero img').boundingBox().catch(()=>null)
  check('线上 hero 显示',Boolean(heroBox),heroBox?`${Math.round(heroBox.width)}x${Math.round(heroBox.height)}`:'none')
  check('线上 hero 宽=视口',heroBox?Math.abs(heroBox.width-1440)<=2:false,heroBox?String(Math.round(heroBox.width)):'none')
  check('线上 hero 高 360',heroBox?Math.abs(heroBox.height-360)<=2:false,heroBox?String(Math.round(heroBox.height)):'none')
  check('线上图库外框',(await page.locator('.gallery').evaluate(el=>getComputedStyle(el).borderTop)).includes('1px solid rgb(208, 208, 208)'))
  check('线上缩略图 4',(await page.locator('.gallery-thumbs button').count())===4,String(await page.locator('.gallery-thumbs button').count()))
  const gBox=await page.locator('.gallery').boundingBox(); const tBox=await page.locator('.gallery-thumbs button').first().boundingBox()
  check('线上缩略图左对齐留 10px',gBox&&tBox?Math.abs((tBox.x-gBox.x)-11)<=2:false,gBox&&tBox?String(Math.round(tBox.x-gBox.x)):'none')
  await page.locator('.main-img').hover(); await page.waitForTimeout(300)
  check('线上放大镜/窗',(await page.locator('.zoom-lens').count())===1&&(await page.locator('.zoom-window').count())===1)
  const info=await page.locator('.info').boundingBox(); const cta=await page.locator('.contact-btn').boundingBox()
  check('线上 CTA 等宽',info&&cta?Math.abs(info.width-cta.width)<=1:false,info&&cta?`${Math.round(info.width)}/${Math.round(cta.width)}`:'none')
  check('线上标题 45px',(await page.locator('.info h1').evaluate(el=>getComputedStyle(el).fontSize))==='45px')
  check('线上卖点 3 条',(await page.locator('.feature-list li').count())===3)
  const imgs=(await api('/admin/factory-images/all')).body||[]
  const used=pool.slice(1,4).filter(u=>{const f=u.split('/').pop();const it=imgs.find(i=>String(i.url||'').includes(f));return it&&it.used===true})
  check('线上附图 3/3 引用',used.length===3,`${used.length}/3`)
  await page.screenshot({path:'docs/ours-ref/req48-detail-online-1440.png',clip:{x:0,y:0,width:1440,height:1000}})
  await page.setViewportSize({width:390,height:844}); await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('.detail-top',{timeout:30000})
  await page.locator('.main-img').hover(); await page.waitForTimeout(200)
  check('线上 390 无放大窗',(await page.locator('.zoom-window').count())===0)
  check('线上 390 无横溢',(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))<=1)
  await page.screenshot({path:'docs/ours-ref/req48-detail-online-390.png',clip:{x:0,y:0,width:390,height:844}})
  check('线上无 JS 错误',errors.length===0,errors.slice(0,2).join(' | '))
} finally {
  await browser.close()
  await api('/products/'+target.id,{method:'PUT',body:JSON.stringify({galleryImages:backup.galleryImages,keyFeatures:backup.keyFeatures})})
  if(heroCreated&&heroId) await api('/admin/factory-images/'+heroId,{method:'DELETE'})
  const after=(await api('/products/admin/list')).body.find(p=>p.id===target.id)
  check('产品已恢复',(after.galleryImages||'')===backup.galleryImages&&(after.keyFeatures||'')===backup.keyFeatures)
  const heroes=(await api('/admin/factory-images')).body||[]
  check('临时 hero 已清理',!heroCreated||!heroes.some(h=>h.id===heroId))
  console.log('\n==== 线上详情: '+pass+'/'+(pass+fail)+' 通过 ====')
  if(failures.length) console.log('失败：'+failures.join(' / '))
  if(fail) process.exitCode=1
}




