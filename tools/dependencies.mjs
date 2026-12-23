import { build } from 'esbuild'
import { pages, root } from './pages.mjs'
import { pathToFileURL } from 'node:url'

// Use the bundler's resolved paths. A text search also finds comments,
// JSDoc type references and string literals, none of which load a module.
export function dependencies(graph) {
  return new Map(
    Object.entries(graph.inputs).map(([name, entry]) => [
      name,
      entry.imports.filter((x) => !x.external).map((x) => x.path),
    ])
  )
}

// Trace disk and hosted entry points together. Leave browser-only restrictions
// on the separate client graph so a private import cannot hide in the union.
export async function serverDependencies() {
  const { metafile } = await build({
    absWorkingDir: root,
    entryPoints: ['serve.cjs', 'server/worker.mjs'],
    platform: 'node',
    bundle: true,
    write: false,
    outdir: 'generated',
    metafile: true,
  })
  return dependencies(metafile)
}
export function checkLayers(edges, { browser = true } = {}) {
  const active = new Set(),
    done = new Set()
  function walk(id) {
    if (active.has(id)) throw Error('Circular import ' + [...active, id].join(' → '))
    if (done.has(id)) return
    active.add(id)
    if (
      browser &&
      id.startsWith('server/') &&
      !/^server\/app\/(?:world|round|captain|(?:rules|ai)\/[a-z-]+)\.cjs$/.test(id)
    )
      throw Error('Private server module on the client ' + id)
    for (const target of edges.get(id) || []) {
      if (
        (id.startsWith('server/app/rules/') ||
          id === 'server/app/round.cjs' ||
          id === 'server/app/world.cjs') &&
        (target.startsWith('server/app/ai/') || target === 'server/app/captain.cjs')
      )
        throw Error('Rules import bot strategy ' + target)
      if (id.startsWith('server/') && target.startsWith('client/'))
        throw Error('Engine imports client ' + target)
      if (
        id.startsWith('client/render/') &&
        target.startsWith('client/') &&
        !target.startsWith('client/render/') &&
        !target.startsWith('client/assets/') &&
        !['client/settlements/models.mjs', 'client/people/customs.mjs', 'client/ui/glyphs.mjs'].includes(
          target
        )
      )
        throw Error('Painter imports application code ' + target)
      walk(target)
    }
    active.delete(id)
    done.add(id)
  }
  for (const module of edges.keys()) walk(module)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const client = dependencies((await pages()).graph)
  const server = await serverDependencies()
  checkLayers(client)
  checkLayers(server, { browser: false })
  const graph = new Map([...client, ...server])
  const id = process.argv[2]
  if (!id) {
    console.log(graph.size + ' build inputs. No import cycles. Pass a repo-relative file to list callers.')
  } else if (graph.has(id)) {
    console.log('Imports', graph.get(id))
    console.log(
      'Imported by',
      [...graph].filter(([, deps]) => deps.includes(id)).map(([k]) => k)
    )
  } else throw Error('Unknown input ' + id)
}
