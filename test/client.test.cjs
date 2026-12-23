'use strict'
const test=require('node:test'),A=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {Script}=require('node:vm')
test('Standalone browser game includes the current rules and networking code and parses',()=>{
 const root=join(__dirname,'..')
 execFileSync(process.execPath,[join(root,'sync-client.mjs'),'--check'])
 const page=readFileSync(join(root,'docs/game.html'),'utf8')
 const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]
 A(scripts.length>=2)
 for(const [,body] of scripts)new Script(body)
})
