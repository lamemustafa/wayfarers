// build.mjs bundles the same engine and room API used by the Node server.
import table from './api.cjs'
import makeStore from './room-store.cjs'
const pages=__HOSTED_PAGES__
const headers={'content-type':'text/html; charset=utf-8','referrer-policy':'no-referrer','x-frame-options':'DENY','x-content-type-options':'nosniff','cache-control':'no-cache'}
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/table'){
   const origin='https://wayfarers-play.pages.dev'
   if(request.headers.get('origin')!==origin)return table(request,makeStore(env.BUCKET))
   // Original rooms keep one authority. Only the canonical client can
   // reconnect from a different origin, using its own private ticket.
   const cors={'access-control-allow-origin':origin,'access-control-allow-methods':'POST',
    'access-control-allow-headers':'content-type','access-control-max-age':'600','vary':'Origin'}
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
   const result=await table(request,makeStore(env.BUCKET),origin)
   for(const [k,v] of Object.entries(cors))result.headers.set(k,v)
   return result
  }
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(Object.hasOwn(pages,path)&&['GET','HEAD'].includes(request.method))
   return new Response(request.method==='HEAD'?null:pages[path],{headers})
  return new Response('Not found',{status:404})
 }
}
