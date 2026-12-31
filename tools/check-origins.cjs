'use strict'
// Exercise the generated offline client, with one disposable profile per opening.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { engines, launch } = require('./browser.cjs')
const G = require('../server/app/round.cjs')
const url = pathToFileURL(path.join(__dirname, '../docs/game.html')).href
const slot = 'wayfarers.realm.v1'

async function run(engine) {
  const browser = await launch(engine)
  const errors = []
  const start = async (suffix = '') => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(10000)
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto(url + suffix)
    await page.waitForSelector('[data-loaded]')
    return page
  }
  const tap = (p, op) => p.locator('[data-op="' + op + '"]').tap()
  const read = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k))?.s, slot)
  const play = async (p, op) => {
    await tap(p, op)
    await p.waitForFunction((k) => localStorage.getItem(k), slot)
    const game = await read(p)
    const { seed, size, land, count, cl, first, options } = game.settings
    assert.deepEqual(game, JSON.parse(JSON.stringify(G.start(seed, size, land, count, cl, first, options))))
    await p.reload()
    await p.waitForSelector('[data-loaded]')
    assert.deepEqual(await read(p), game)
    return game
  }
  const openSettings = async (p) => {
    await tap(p, 'configure')
    for (const id of ['courseRules', 'extras']) await p.locator('#' + id + ' > summary').tap()
  }
  try {
    const p = await start()
    const code = async () => (await p.locator('[data-op="coast"]').innerText()).split(' · ')[0].trim()
    const initial = await code()
    assert.match(initial, /-V$/)
    await tap(p, 'reroll')
    const fresh = await code()
    assert.match(fresh, /-V$/)
    assert.notEqual(initial, fresh)
    await openSettings(p)
    const number = await p.locator('#seed').inputValue()
    await tap(p, 'random')
    assert.notEqual(await p.locator('#seed').inputValue(), number)
    assert.equal(await p.locator('#roam').inputValue(), '2')
    await p.locator('#shape').selectOption('0')
    await p.locator('#size').selectOption('0')
    await p.locator('#seed').fill('44')
    assert.equal(await p.locator('#roam').inputValue(), '1')
    const oldCode = (await p.locator('#worldCode').innerText()).split(' · ').at(-1)
    assert(!oldCode.endsWith('-V'))
    await p.locator('#roam').selectOption('2')
    const newCode = (await p.locator('#worldCode').innerText()).split(' · ').at(-1)
    assert.equal(newCode, oldCode + '-V')
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, engine + '-starts.png') })
    const selected = await play(p, 'start')
    assert.equal(selected.startLayout, 1)
    assert.deepEqual(G.W(selected).homes, [105, 81])
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, engine + '-varied.png') })
    await p.close()

    const copy = await start('#map=' + newCode.toLowerCase())
    const replay = await play(copy, 'sail')
    assert.deepEqual(replay, selected)
    await copy.close()

    const legacy = await start()
    await tap(legacy, 'coast')
    await legacy.locator('#coastInput').fill(oldCode)
    await tap(legacy, 'import')
    const prior = await play(legacy, 'sail')
    assert.equal(prior.startLayout, undefined)
    assert.deepEqual(G.W(prior).homes, [48, 138])
    if (process.env.SHOTS)
      await legacy.screenshot({ path: path.join(process.env.SHOTS, engine + '-legacy.png') })
    await legacy.close()

    const pass = await start('?pass')
    await tap(pass, 'coast')
    await pass.locator('#coastInput').fill(newCode)
    await tap(pass, 'import')
    assert.match(await pass.locator('#issue').innerText(), /solo/)
    assert.equal(await read(pass), undefined)
    await pass.close()
    assert.deepEqual(errors, [])
    console.log(
      engine,
      'new and rerolled solo starts, old seed, varied code, replay, reload and pass guard passed'
    )
  } finally {
    await browser.close()
  }
}
;(async () => {
  for (const engine of engines) await run(engine)
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
