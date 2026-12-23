// Build a single Worker ES module without a runtime package manager.
import {readFileSync as read,writeFileSync} from 'node:fs'
import {resolve,dirname,relative} from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const root=dirname(fileURLToPath(import.meta.url))
const assetRoot=process.env.ART_ORIGIN || 'https://lamemustafa.github.io/wayfarers/'
const get=name=>read(resolve(root,name),'utf8')
const modules=new Map()
function bundle(file){
 const id=relative(root,file)
 if(modules.has(id))return id
 modules.set(id,null)
 const body=get(file).replace(/require\('(\.[^']+\.cjs)'\)/g,(_,child)=>'load('+JSON.stringify(bundle(resolve(dirname(file),child)))+')')
 modules.set(id,body)
 return id
}
const api=bundle(resolve(root,'server/api.cjs'))
const storage=bundle(resolve(root,'server/room-store.cjs'))
const data=get('docs/game.html')
const integrity={}
for(const file of JSON.parse(get('docs/source/optical/routes.json'))){
 if(file.startsWith('optical/'))integrity[file.slice(8,-3)]='sha256-'+createHash('sha256').update(read(resolve(root,'docs/source',file))).digest('base64')
}
const html=data.replace(/(["'])((?:source\/(?:optical\/|orchard\/|assets\/)|art\/craft))/g,'$1'+assetRoot+'$2')
 .replaceAll('url(art/craft','url('+assetRoot+'art/craft')
 .replace('el.src=StripURL+k', 'el.crossOrigin="anonymous";el.integrity=stripHashes[k];el.src=StripURL+k')
 .replace('const CloseArt=', 'const stripHashes='+JSON.stringify(integrity)+';const CloseArt=')
 .replace('const im=new Image();im.src=views','const im=new Image();im.crossOrigin="anonymous";im.src=views')
const home=get('docs/index.html').replaceAll('source/assets/',assetRoot+'source/assets/')
const pages={'/index.html':home,'/game.html':html}
const code=get('server/worker.mjs').replace("import table from './api.cjs'\nimport makeStore from './room-store.cjs'",()=>[
 'const modules={',
 ...[...modules].map(([id,b])=>JSON.stringify(id)+':function(module,load){\n'+b+'\n},'),
 '}, cache=new Map()',
 'function load(id){if(cache.has(id))return cache.get(id).exports;const m={exports:{}};cache.set(id,m);modules[id](m,load);return m.exports}',
 'const table=load('+JSON.stringify(api)+'),makeStore=load('+JSON.stringify(storage)+')'
].join('\n')).replace('/*PAGES*/{}',()=>JSON.stringify(pages))
writeFileSync(process.argv[2]||'worker.js',code)
