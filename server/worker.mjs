// build.mjs bundles the same engine and room API used by the Node server.
import table from './api.cjs'
const pages=/*PAGES*/{}
const headers={'content-type':'text/html; charset=utf-8','referrer-policy':'no-referrer','x-frame-options':'DENY','x-content-type-options':'nosniff','cache-control':'no-cache'}
const roomKey=code=>'game/'+code+'.json'
function store(bucket){
 return {
  async load(code){
   const o=await bucket.get(roomKey(code))
   return o?{value:await o.json(),tag:o.etag}:null
  },
  async save(value,tag){
   // Conditional writes prevent two simultaneous locks overwriting each other.
   const onlyIf=tag===null?new Headers({'If-None-Match':'*'}):{etagMatches:tag}
   for(let i=0;;i++){
    try{return !!(await bucket.put(roomKey(value.code),JSON.stringify(value),{onlyIf}))}
    catch(e){
     if(i>=2||!/429|rate|TooMany/i.test(String(e)))throw e
     await new Promise(r=>setTimeout(r,700+i*450))
    }
   }
  }
 }
}
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/table')return table(request,store(env.BUCKET))
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(Object.hasOwn(pages,path)&&['GET','HEAD'].includes(request.method))
   return new Response(request.method==='HEAD'?null:pages[path],{headers})
  return new Response('Not found',{status:404})
 }
}
