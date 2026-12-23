import { build } from 'esbuild'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

export const root = fileURLToPath(new URL('../', import.meta.url))
const read = (file) => readFileSync(root + file, 'utf8')

// Only the cross-origin build needs SRI. The relative paths also work on file://.
function hashes() {
  const routes = JSON.parse(read('docs/source/optical/routes.json'))
  return Object.fromEntries(
    routes
      .filter((p) => p.startsWith('optical/'))
      .map((p) => [
        p.slice(8, -3),
        'sha256-' +
          createHash('sha256')
            .update(readFileSync(root + 'docs/source/' + p))
            .digest('base64'),
      ])
  )
}

function styles() {
  const dir = 'client/styles/'
  const order = JSON.parse(read(dir + 'order.json'))
  const files = readdirSync(root + dir).filter(
    (p) => p.endsWith('.css') && !['home.css', 'room-links.css'].includes(p)
  )
  if (files.length !== order.length || files.some((p) => !order.includes(p))) {
    throw Error('Each game stylesheet must appear exactly once in ' + dir + 'order.json')
  }
  return order.map((file) => read(dir + file)).join('')
}

// Fill named slots once. Never search or rewrite bundled JavaScript.
function html(file, slots) {
  return read('client/' + file).replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(slots, key)) throw Error('Unknown template field ' + key)
    return slots[key]
  })
}

export async function pages(assetRoot = '') {
  const built = await build({
    absWorkingDir: root,
    entryPoints: ['client/main.mjs', 'client/home.mjs'],
    outdir: 'generated',
    platform: 'browser',
    format: 'iife',
    bundle: true,
    write: false,
    metafile: true,
    target: ['es2022', 'safari16'],
    charset: 'utf8',
    legalComments: 'none',
    minifyWhitespace: true,
    loader: { '.webp': 'dataurl' },
    define: {
      __ASSET_ROOT__: JSON.stringify(assetRoot),
      __DETAIL_HASHES__: JSON.stringify(assetRoot ? hashes() : {}),
    },
  })
  const js = (name) => built.outputFiles.find((f) => f.path.endsWith('/' + name + '.js')).text
  const pages = {
    '/game.html': html('game.html', {
      assets: assetRoot,
      styles: styles(),
      links: read('client/styles/room-links.css'),
      script: js('main'),
    }),
    '/index.html': html('index.html', {
      assets: assetRoot,
      styles: read('client/styles/home.css').replaceAll('{{assets}}', assetRoot),
      script: js('home'),
    }),
  }
  return { pages, graph: built.metafile }
}

export async function sync(check = false) {
  const { pages: out } = await pages()
  for (const [path, data] of Object.entries(out)) {
    const file = 'docs' + path
    if (check) {
      if (read(file) !== data) throw Error(file + ' is stale. Run npm run build.')
    } else writeFileSync(root + file, data)
  }
}
