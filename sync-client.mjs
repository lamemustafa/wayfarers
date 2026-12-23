// Keep a single authoritative copy of the rules and network code, while
// preserving the downloadable, no-build HTML in docs/ for static hosting.
import {readFileSync,writeFileSync} from 'node:fs'
const here=p=>new URL(p,import.meta.url)
const page=here('docs/game.html'),original=readFileSync(page,'utf8')
let html=original
const parts=[
 ['server/app/world.cjs','const Sea=(()=>{','/* All actions, for people'],
 ['server/app/round.cjs','const Game=(()=>{','/* The four captains'],
 ['client/table.js','const Table=(()=>{','// Reuse the game painter'],
 ['client/harbour.js','const Harbour=(()=>{','function invite(){'],
 ['client/transport.js','async function sendTable(input,timeout=0){','// The report uses receipts']
]
for(const [file,start,end]of parts){
 const source=readFileSync(here(file),'utf8')
 const i=html.indexOf(start),j=html.indexOf(end,i),a=source.indexOf(start)
 if(i<0||j<=i||a<0||html.indexOf(start,i+1)>=0)throw Error('Check boundary for '+file)
 html=html.slice(0,i)+source.slice(a).trimEnd()+'\n\n'+html.slice(j)
}
if(process.argv.includes('--check')){
 if(html!==original)throw Error('Generated client is stale. Run node sync-client.mjs')
}else if(html!==original)writeFileSync(page,html)
