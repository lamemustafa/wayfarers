'use strict'
// Compare an old release from a trusted local Git revision and the candidate directly
// using a new, disposable browser context for each, sharing only the
// checked-out static assets. No existing profiles, rooms or saves are touched.
const assert = require('node:assert/strict')
const child = require('node:child_process'),
  fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path')
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const repo = path.resolve(__dirname, '..')
const oldRev = process.env.OLD_REV || '4341c8d'
assert.match(oldRev, /^[a-f0-9]{7,40}$/, 'Use a trusted release commit hash')
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'wayfarers-compat-'))
console.log('Browser report:', out)
const binaries = { chromium: process.env.CHROMIUM_PATH, webkit: process.env.WEBKIT_PATH }
const show = (file) =>
  child.execFileSync('git', ['-C', repo, 'show', oldRev + ':' + file], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  })
const oldHtml = show('docs/game.html')
const sourcesAtRevision = child
  .execFileSync('git', ['-C', repo, 'ls-tree', '-r', '--name-only', oldRev, '--', 'server/app'], {
    encoding: 'utf8',
  })
  .trim()
  .split('\n')
for (const name of sourcesAtRevision) {
  if (!/^server\/app\/(?:world|round|captain|(?:rules|ai)\/[a-z-]+)\.cjs$/.test(name)) continue
  const file = path.join(out, name.slice('server/app/'.length))
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, show(name))
}
const G = require(path.join(out, 'round.cjs'))
const Captain = require(path.join(out, 'captain.cjs'))
function type(file) {
  return file.endsWith('.html')
    ? 'text/html; charset=utf-8'
    : file.endsWith('.js') || file.endsWith('.mjs')
      ? 'text/javascript'
      : file.endsWith('.webp')
        ? 'image/webp'
        : file.endsWith('.svg')
          ? 'image/svg+xml'
          : 'application/octet-stream'
}
function startServer() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]),
      parts = url.split('/').filter(Boolean),
      edition = parts.shift()
    let page = parts.join('/') || 'game.html'
    if (!['old', 'new'].includes(edition)) {
      res.writeHead(404)
      return res.end('not found')
    }
    if (page === 'game.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      return res.end(edition === 'old' ? oldHtml : fs.readFileSync(path.join(repo, 'docs/game.html')))
    }
    const file = path.resolve(repo, 'docs', page)
    if (
      !file.startsWith(path.join(repo, 'docs') + path.sep) ||
      !fs.existsSync(file) ||
      !fs.statSync(file).isFile()
    ) {
      res.writeHead(404)
      return res.end('not found')
    }
    res.writeHead(200, { 'content-type': type(file), 'cache-control': 'no-store' })
    res.end(fs.readFileSync(file))
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}
// Generate a real, serialized old-engine game rather than hand-writing a save.
// Seed 1 reaches two legal enemy strikes for seat 0 at round 10.
function legacySave(mode) {
  const s = G.start(1, 1, 0, 2, 0, 0, {
    mode,
    humans: mode === 'pass' ? 2 : undefined,
    style: 'dominion',
    rival: 1,
    roam: true,
  })
  let found
  for (let step = 0; step < 80 && !found; step++) {
    if (s.turn === 0)
      for (const unit of G.army(s, 0)) {
        const hits = G.field(s, unit).filter((a) => a.k === 'hit' && G.unit(s, a.j))
        if (hits.length >= 2) {
          found = { unit, hits }
          break
        }
      }
    if (found) break
    for (const order of Captain.plan(s)) {
      assert.ok(G.execute(s, order), 'old engine rejected bot order')
      if (s.winner !== null) break
    }
    if (s.winner === null) G.end(s)
  }
  assert.ok(found, 'old engine no longer creates the fixture')
  const c = G.W(s).C[found.unit.at]
  return {
    s,
    unit: found.unit,
    hits: found.hits,
    raw: JSON.stringify({
      s,
      parked: [],
      routes: {},
      pins: {},
      swift: false,
      notes: [],
      history: [],
      sel: found.unit.at,
      mode: 'unit',
      target: null,
      cam: { x: c.X, y: c.Y, z: 1 },
      grid: false,
    }),
  }
}
const storage = (mode) => 'wayfarers.realm.v1' + (mode === 'pass' ? '.pass' : '')
const read = (page, mode) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storage(mode))
async function revealIfNeeded(page, mode) {
  if (mode !== 'pass') return
  await page.waitForSelector('dialog[open][data-kind=veil]')
  await page.locator('[data-op=reveal]:visible').tap()
}
async function finishTurn(page, mode, before) {
  await page.locator('#end:visible').tap()
  if (await page.locator('dialog[open][data-kind=confirm]').count())
    await page.locator('dialog[open] [data-op=confirm]').tap()
  if (mode === 'pass') {
    await page.waitForSelector('dialog[open][data-kind=veil]')
    const state = await read(page, mode)
    assert.equal(state.s.turn, 1, 'pass play did not hand off to the next human')
    assert.equal(state.s.round, before.s.round, 'pass play unexpectedly advanced a full round')
    return state
  }
  await page.waitForFunction(
    ([key, round]) => JSON.parse(localStorage.getItem(key)).s.round > round,
    [storage(mode), before.s.round],
    { timeout: 18000 }
  )
  const state = await read(page, mode)
  assert.equal(state.s.turn, 0, 'solo did not return to the human after bots')
  return state
}
async function run(engine, edition, mode, base) {
  const fixture = legacySave(mode),
    browser = await pw[engine].launch({ headless: true, executablePath: binaries[engine] })
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  const errors = [],
    offOrigin = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (!r.url().startsWith(base)) offOrigin.push(r.url())
  })
  const url = base + '/' + edition + '/game.html' + (mode === 'pass' ? '?pass' : '')
  try {
    await page.addInitScript(
      ([key, value]) => {
        if (localStorage.getItem(key) == null) localStorage.setItem(key, value)
      },
      [storage(mode), fixture.raw]
    )
    await page.goto(url)
    await page.waitForSelector('[data-loaded]')
    await revealIfNeeded(page, mode)
    let saved = await read(page, mode)
    assert.equal(saved.s.seed, 1)
    assert.equal(saved.s.round, fixture.s.round)
    assert.equal(saved.s.units.length, fixture.s.units.length)
    await page.screenshot({
      path: path.join(out, engine + '-' + edition + '-' + mode + '-loaded.png'),
      scale: 'css',
    })
    await page.locator('[data-op=aim]:visible').tap()
    await page.waitForSelector('#tactics[open]')
    assert.equal(
      await page.locator('#tactics .targetRail [data-tact]:visible').count(),
      2,
      'old save no longer exposes both legal attacks'
    )
    await page.locator('#tactics .targetRail [data-tact="1"]').tap()
    await page.locator('#tactics [data-tact=commit]').tap()
    await page.waitForFunction(
      (key) => JSON.parse(localStorage.getItem(key)).history.length === 1,
      storage(mode)
    )
    const struck = await read(page, mode),
      order = struck.history[0].order
    assert.deepEqual(
      { k: order.k, i: order.i, j: order.j },
      { k: 'hit', i: fixture.unit.at, j: fixture.hits[1].j }
    )
    const target = struck.s.units.find((u) => u.at === fixture.hits[1].j)
    assert.ok(target && target.hp < fixture.hits[1].hp0, 'strike did not alter the selected target')
    await page.screenshot({
      path: path.join(out, engine + '-' + edition + '-' + mode + '-struck.png'),
      scale: 'css',
    })
    // Reload the same browser storage. Pass-and-play correctly re-covers the
    // screen; reveal it again before checking the persisted attack result.
    await page.reload()
    await page.waitForSelector('[data-loaded]')
    await revealIfNeeded(page, mode)
    const restored = await read(page, mode),
      restoredTarget = restored.s.units.find((u) => u.at === fixture.hits[1].j)
    assert.equal(restoredTarget?.hp, target.hp, 'reload lost the post-attack state')
    assert.equal(restored.s.round, struck.s.round, 'reload changed the saved round')
    await page.screenshot({
      path: path.join(out, engine + '-' + edition + '-' + mode + '-reloaded.png'),
      scale: 'css',
    })
    const progressed = await finishTurn(page, mode, restored)
    assert.deepEqual(errors, [], 'browser errors')
    assert.deepEqual(offOrigin, [], 'non-loopback requests')
    return {
      engine,
      edition,
      mode,
      seed: fixture.s.seed,
      openedRound: fixture.s.round,
      targets: fixture.hits.map((a) => a.j),
      attack: order,
      restoredTargetHP: restoredTarget.hp,
      after: { round: progressed.s.round, turn: progressed.s.turn },
      errors,
      offOrigin,
    }
  } finally {
    await page.close()
    await browser.close()
  }
}
;(async () => {
  const server = await startServer(),
    base = 'http://127.0.0.1:' + server.address().port,
    report = []
  try {
    for (const engine of Object.keys(binaries))
      for (const edition of ['old', 'new'])
        for (const mode of ['solo', 'pass']) report.push(await run(engine, edition, mode, base))
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
  for (const entry of report.filter((x) => x.edition === 'new')) {
    const baseline = report.find(
      (x) => x.engine === entry.engine && x.mode === entry.mode && x.edition === 'old'
    )
    assert.deepEqual(entry, { ...baseline, edition: 'new' })
  }
  fs.writeFileSync(
    path.join(out, 'save-continuity.json'),
    JSON.stringify(
      {
        oldRev,
        candidate: require('node:crypto')
          .createHash('sha256')
          .update(fs.readFileSync(path.join(repo, 'docs/game.html')))
          .digest('hex'),
        report,
      },
      null,
      2
    ) + '\n'
  )
  console.log(report.length, 'browser runs passed, matching attacks and saved turns in both editions')
})().catch((error) => {
  console.error(error.stack || error)
  process.exitCode = 1
})
