// Optional self-hosting. Node 22+, one process per save directory.
'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const table=require('./server/api.cjs')
const files=path.join(__dirname,'docs')
const art=new Set(require('./docs/source/optical/routes.json').map(f=>'/source/'+f))
for(let i=0;i<10;i++)art.add('/art/craft'+i+'.webp')
function disk(dir){
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const file=code=>path.join(dir,code+'.json')
 return {
  load(code){try{return JSON.parse(fs.readFileSync(file(code),'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}},
  save(value,tag){
   const old=this.load(value.code)
   if((old?.tag??null)!==tag)return false
   const dest=file(value.code),tmp=dest+'.tmp'
   fs.writeFileSync(tmp,JSON.stringify({tag:crypto.randomUUID(),value}),{mode:0o600,flush:true})
   fs.renameSync(tmp,dest)
   return true
  }
 }
}
function open(dir,publicOrigin,previewPage){
 const store=disk(dir)
 return http.createServer(async(req,res)=>{
  const origin=publicOrigin||'http://127.0.0.1:'+req.socket.localPort
  const fail=n=>{res.writeHead(n);res.end()}
  try{
   if(req.headers.host!==new URL(origin).host)return fail(403)
   res.setHeader('referrer-policy','no-referrer')
   res.setHeader('x-content-type-options','nosniff')
   res.setHeader('x-frame-options','DENY')
   if(req.url==='/table'&&req.method==='POST'){
    const response=await table(new Request(origin+'/table',{method:'POST',headers:req.headers,body:req,duplex:'half'}),store)
    res.writeHead(response.status,Object.fromEntries(response.headers))
    return res.end(await response.text())
   }
   if(!['GET','HEAD'].includes(req.method))return fail(405)
   const url=new URL(req.url,origin).pathname
   const file=url==='/'?'/index.html':url
   const html=['/index.html','/game.html'].includes(file)
   if(!html&&!art.has(file))return fail(404)
   if(html&&previewPage){
    const page=await previewPage(file)
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    return res.end(req.method==='HEAD'?undefined:page)
   }
   const target=path.join(files,file)
   res.writeHead(200,{'Content-Type':html?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript; charset=utf-8':'image/webp','Cache-Control':html?'no-cache':'public, max-age=86400','Content-Length':fs.statSync(target).size})
   if(req.method==='HEAD')res.end()
   else fs.createReadStream(target).pipe(res)
  }catch{fail(500)}
 })
}
if(require.main===module){
 const port=Number(process.env.PORT||8472),origin=process.env.ORIGIN||'http://127.0.0.1:'+port
 open(process.env.SAVE_DIR||path.join(__dirname,'.games'),origin).listen(port,process.env.HOST||'127.0.0.1',()=>console.log(origin+'/'))
}
module.exports={open,disk}
