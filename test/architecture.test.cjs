const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, readdirSync } = require('node:fs')
const { join } = require('node:path')

test('All feature modules ship in the public pages with no cycles, private services or renderer-to-app imports', async () => {
  const { pages, root } = await import('../tools/pages.mjs')
  const { checkLayers, dependencies } = await import('../tools/dependencies.mjs')
  const { graph } = await pages()
  const edges = dependencies(graph)
  checkLayers(edges)
  for (const path of readdirSync(join(root, 'client'), { recursive: true })) {
    if (path.endsWith('.mjs'))
      assert(edges.has('client/' + path.replaceAll('\\', '/')), path + ' is not in either page')
  }
  const shared = ['rules', 'ai'].flatMap((dir) =>
    readdirSync(join(root, 'server/app', dir))
      .filter((file) => file.endsWith('.cjs'))
      .map((file) => 'server/app/' + dir + '/' + file)
  )
  assert.deepEqual(
    [...edges.keys()].filter((x) => x.startsWith('server/')).sort(),
    [...shared, 'server/app/captain.cjs', 'server/app/round.cjs', 'server/app/world.cjs'].sort()
  )
  assert.throws(
    () => checkLayers(new Map([['server/app/rules/combat.cjs', ['server/app/ai/plan.cjs']]])),
    /Rules import bot/
  )
  assert.throws(
    () =>
      checkLayers(
        new Map([
          ['a', ['b']],
          ['b', ['a']],
        ])
      ),
    /Circular import/
  )
  assert.throws(() => checkLayers(new Map([['client/main.mjs', ['server/api.cjs']]])), /Private server/)
  assert.throws(
    () => checkLayers(new Map([['client/render/board.mjs', ['client/transport.mjs']]])),
    /Painter imports/
  )
})
test('Bundled web pages embed every original atlas and reference the same files on both hosts', async () => {
  const { pages } = await import('../tools/pages.mjs')
  const base = 'https://example.invalid/art-root/'
  const local = (await pages()).pages,
    hosted = (await pages(base)).pages
  const { readFileSync } = require('node:fs')
  const { createHash } = require('node:crypto')
  for (const k of ['marks', 'overview']) {
    const data = readFileSync(join(__dirname, '../client/assets/' + k + '.webp')).toString('base64')
    for (const pair of [local, hosted]) assert(pair['/game.html'].includes(data), k)
  }
  for (const file of require('../docs/source/optical/routes.json')) {
    if (!file.startsWith('optical/')) continue
    const hash = createHash('sha256')
      .update(readFileSync(join(__dirname, '../docs/source', file)))
      .digest('base64')
    assert(hosted['/game.html'].includes('sha256-' + hash), file)
  }
  for (const page of ['/game.html', '/index.html']) {
    assert(hosted[page].includes(base))
    assert(!local[page].includes(base))
  }
})

test('Both production adapters have a traceable dependency graph independent of the UI', async () => {
  const { serverDependencies, checkLayers } = await import('../tools/dependencies.mjs')
  const graph = await serverDependencies()
  checkLayers(graph, { browser: false })
  for (const entry of ['serve.cjs', 'server/worker.mjs']) {
    assert(graph.get(entry).includes('server/api.cjs'))
  }
  for (const file of readdirSync(join(__dirname, '../server'), { recursive: true })) {
    if (/\.[cm]js$/.test(file)) assert(graph.has('server/' + file.replaceAll('\\', '/')), file)
  }
  assert.throws(
    () => checkLayers(new Map([['server/api.cjs', ['client/main.mjs']]]), { browser: false }),
    /Engine imports client/
  )
})

test('Every button drawn in the game has a handler', async () => {
  const { answersFor, buttons, local } = await import('../tools/buttons.mjs')
  const { codes } = buttons()
  const drawn = [...codes].filter(([, use]) => use.drawn.size).map(([code]) => code)
  assert(drawn.length > 150, 'The button scan found only ' + drawn.length)
  assert.deepEqual(
    drawn.filter((code) => !answersFor(codes, code).length),
    [],
    'Add a handler in client/commands/, or name the local listener in tools/buttons.mjs'
  )
  assert.deepEqual(
    Object.keys(local).filter((code) => !codes.get(code)?.drawn.size),
    [],
    'Remove codes that no button uses from the local list'
  )
})

test('Browsers open only through the silent launcher', () => {
  const root = join(__dirname, '..')
  const files = ['tools', 'test'].flatMap((dir) => readdirSync(join(root, dir)).map((file) => join(dir, file)))
  const direct = files.filter((file) =>
    /[.]launch(?:PersistentContext|Server)?[(]|connectOverCDP[(]|playwright\[/.test(
      readFileSync(join(root, file), 'utf8')
    )
  )
  assert.deepEqual(direct, [join('tools', 'browser.cjs')])
})
