// build.mjs bundles the same engine and room API used by the Node server.
import table from './api.cjs'
import makeStore from './room-store.cjs'
const pages=__HOSTED_PAGES__
const headers={'content-type':'text/html; charset=utf-8','referrer-policy':'no-referrer','x-frame-options':'DENY','x-content-type-options':'nosniff','cache-control':'no-cache'}
export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/table')return table(request,makeStore(env.BUCKET))
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(Object.hasOwn(pages,path)&&['GET','HEAD'].includes(request.method))
   return new Response(request.method==='HEAD'?null:pages[path],{headers})
  return new Response('Not found',{status:404})
 }
}
