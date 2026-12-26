import { createRequire } from 'node:module'
const require=createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium }=require('playwright')
const BASE='https://www.yqwiremesh.com'
let pass=0,fail=0; const failures=[]
const check=(n,ok,e='')=>{ if(ok){pass++;console.log('PASS '+n+(e?' '+e:''))} else {fail++;failures.push(n);console.log('FAIL '+n+(e?' '+e:''))} }
const browser=await chromium.launch({executablePath:'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe',args:['--proxy-server=direct://','--proxy-bypass-list=*']})
const page=await browser.newPage({viewport:{width:1440,height:1000}})
try{
  await page.goto(BASE+'/admin/login',{waitUntil:'domcontentloaded'})
  await page.fill('input[autocomplete="username"]','admin'); await page.fill('input[autocomplete="current-password"]','admin123'); await page.click('.a-login-form .a-btn-primary'); await page.waitForURL('**/admin/dashboard')
  await page.goto(BASE+'/admin/image-manager',{waitUntil:'domcontentloaded'}); await page.waitForTimeout(2500)
  await page.locator('.block-tab',{hasText:'所有图片'}).click(); await page.waitForTimeout(1200)
  const allCards=await page.locator('.media-card').count()
  const pager=(await page.locator('.a-pager-info').innerText().catch(()=> '')).replace(/\n/g,' ')
  const m=pager.match(/共\s*(\d+)\s*条/)
  const total=m?Number(m[1]):0
  check('所有图片每页 24',allCards===Math.min(24,total)&&allCards>0,String(allCards))
  check('所有图片页数=ceil(total/24)',pager.includes('/ '+Math.ceil(total/24)),pager)
  await page.locator('.block-tab',{hasText:'工厂图片'}).click(); await page.waitForTimeout(1000)
  const fCards=await page.locator('.media-card').count()
  const fPager=await page.locator('.a-pager-info').count()? (await page.locator('.a-pager-info').innerText()).replace(/\n/g,' '):''
  const ft=m2=>0
  check('工厂图片每页 ≤24 且非空',fCards>0&&fCards<=24,String(fCards))
  if(fPager){ const fm=fPager.match(/共\s*(\d+)\s*条/); const ftotal=fm?Number(fm[1]):0; check('工厂图片每页 24',fCards===Math.min(24,ftotal),String(fCards)) }
  else check('工厂图片单页（≤24）',fCards<=24,String(fCards))
}finally{
  await browser.close()
  console.log('\n==== 线上分页: '+pass+'/'+(pass+fail)+' 通过 ====')
  if(failures.length) console.log('失败：'+failures.join(' / '))
  if(fail) process.exitCode=1
}
