// Bundle the hosted server from the same sources as the standalone pages.
import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { pages, root } from './tools/pages.mjs'
const assetRoot = process.env.ART_ORIGIN || 'https://lamemustafa.github.io/wayfarers/'
if (!assetRoot.endsWith('/') || new URL(assetRoot).protocol !== 'https:')
  throw Error('ART_ORIGIN must be an HTTPS asset root ending in /')
const { pages: html } = await pages(assetRoot)
const out = await build({
  absWorkingDir: root,
  entryPoints: ['server/worker.mjs'],
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  bundle: true,
  write: false,
  charset: 'utf8',
  legalComments: 'none',
  define: { __HOSTED_PAGES__: JSON.stringify(html) },
})
writeFileSync(process.argv[2] || 'worker.js', out.outputFiles[0].contents)
