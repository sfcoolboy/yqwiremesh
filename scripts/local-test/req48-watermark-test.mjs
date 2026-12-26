import { readFileSync } from 'node:fs'
const API = process.env.API_BASE || 'http://localhost:8083/api'
let pass=0,fail=0; const failures=[]
const check=(n,ok,e='')=>{ if(ok){pass++;console.log('PASS '+n+(e?' '+e:''))} else {fail++;failures.push(n);console.log('FAIL '+n+(e?' '+e:''))} }
const login=await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin123'})})).json()
const H={Authorization:'Bearer '+login.token}
const put=async(path,body)=>fetch(API+path,{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify(body)})
const upload=async(module)=>{
  const form=new FormData()
  const buf=readFileSync('docs/ours-ref/l3-top-home-390.png')
  form.append('file', new Blob([buf],{type:'image/png'}), 'req48-wm-'+Date.now().toString().slice(-5)+'.png')
  form.append('module', module)
  const res=await fetch(API+'/admin/uploads/image',{method:'POST',headers:H,body:form})
  return {status:res.status, body:await res.json().catch(()=>null)}
}
const { createHash } = await import('node:crypto')
const hashFile=(path)=>{ const buf=readFileSync(path); return createHash('md5').update(buf).digest('hex') }
const hashUrl=async(url)=>{ const res=await fetch('http://localhost:8083'+url); const buf=Buffer.from(await res.arrayBuffer()); return { md5: createHash('md5').update(buf).digest('hex'), status: res.status } }
try{
  await put('/admin/watermark/config/product/enabled',{enabled:true})
  const on=await upload('product')
  check('开启后上传成功', on.status===200, String(on.status))
  const url=on.body?.url
  const cur=await hashUrl(url)
  const orig={ md5: hashFile('backend/uploads-original/'+url.split('/').pop()) }
  check('新图带水印（与原文不同）', cur.md5!==orig.md5, cur.md5.slice(0,8)+'/'+orig.md5.slice(0,8))
  await put('/admin/watermark/config/product/enabled',{enabled:false})
  const off=await upload('product')
  const cur2=await hashUrl(off.body?.url)
  const orig2={ md5: hashFile('backend/uploads-original/'+off.body.url.split('/').pop()) }
  check('关闭后恢复原图（同字节）', cur2.md5===orig2.md5, cur2.md5.slice(0,8)+'/'+orig2.md5.slice(0,8))
  for(const u of [url, off.body.url]){ await fetch(API+'/admin/uploads/unused?url='+encodeURIComponent(u),{method:'DELETE',headers:H}).catch(()=>{}) }
}catch(e){ fail++; failures.push('EXCEPTION '+e.message); console.log('FAIL EXCEPTION '+e.message) }
console.log('\n==== 水印: '+pass+'/'+(pass+fail)+' 通过 ====')
if(failures.length) console.log('失败：'+failures.join(' / '))
if(fail) process.exitCode=1

