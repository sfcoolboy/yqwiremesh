import { writeFileSync } from 'node:fs'
const API='http://localhost:8084/api'
const login=await (await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin123'})})).json()
const H={Authorization:'Bearer '+login.token}
const upload=async(name,bytes,type)=>{
  const form=new FormData(); form.append('file',new Blob([bytes],{type}),name)
  const r=await fetch(API+'/admin/uploads/image',{method:'POST',headers:H,body:form})
  return {status:r.status, body:await r.json().catch(()=>null)}
}
const gif=Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64')
const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"></svg>')
const webp=await (await import('node:fs/promises')).readFile('参考资料/images/1688-701731660249-05.webp').catch(()=>Buffer.alloc(0))
const png=(await import('node:fs/promises')).readdir('参考资料/images').then(async fs=>{const f=(await fs).find(x=>x.endsWith('.png')&&!x.includes('full'));return f?Buffer.from(await (await import('node:fs/promises')).readFile('参考资料/images/'+f)):Buffer.alloc(0)})
const jpgF=(await (await import('node:fs/promises')).readdir('参考资料/images')).find(x=>x.startsWith('news-')&&x.endsWith('.jpg'))
const jpg=jpgF?Buffer.from(await (await import('node:fs/promises')).readFile('参考资料/images/'+jpgF)):Buffer.alloc(0)
for(const [label,name,bytes,type] of [
  ['GIF伪装jpg','test-gif.jpg',gif,'image/jpeg'],
  ['SVG伪装jpg','test-svg.jpg',svg,'image/jpeg'],
  ['WebP直传','test.webp',webp,'image/webp'],
  ['PNG','test.png',await png,'image/png'],
  ['JPG','test.jpg',jpg,'image/jpeg']
]){
  if(!bytes.length){ console.log(label,'skip no file'); continue }
  const r=await upload(name,bytes,type)
  console.log(label,'=>',r.status, JSON.stringify(r.body).slice(0,120))
  if(r.body?.url) await fetch(API+'/admin/uploads/unused?url='+encodeURIComponent(r.body.url),{method:'DELETE',headers:H}).catch(()=>{})
}
