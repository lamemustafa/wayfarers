'use strict'
// Offline only. Drive four isolated origins with the same generated HTML,
// generated seats and synthetic campaigns. No request may escape this context.
const A = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const G = require('../server/app/round.cjs')
const assets = path.resolve(__dirname, '../docs')

function raw(seed, mode = 'solo') {
  const s = G.start(seed, 0, 0, 2, 0, 0, {
    mode,
    style: 'dominion',
    roam: true,
    humans: mode === 'pass' ? 2 : 1,
    rival: 1,
  })
  const sel = s.units[0].at,
    c = G.W(s).C[sel]
  return JSON.stringify({ s, sel, cam: { x: c.X, y: c.Y, z: 1 }, mode: 'unit', history: [], grid: false })
}

async function exercise(engine) {
  const { primary, previous, localSlot, seatSlot, recentRoomsKey, copyPrefix } =
    await import('../client/persistence/keys.mjs')
  const code = '4'.repeat(32),
    seat = seatSlot(code, true),
    pref = 'starwake.score.v1',
    here = raw(84),
    solo = raw(114),
    pass = raw(212, 'pass')
  const guest = '1'.repeat(32),
    owner = '2'.repeat(32),
    archive = '3'.repeat(32)
  const rooms = (ticket, clan) => ({
    [seat]: ticket,
    [recentRoomsKey]: JSON.stringify([{ code, clan, round: 4 }]),
  })
  const [worker, github, first] = previous.map((site) => new URL(site.url).origin)
  const origin = (site, data) => ({
    origin: site,
    localStorage: Object.entries(data).map(([name, value]) => ({ name, value })),
  })
  const origins = [
    origin(primary, { ...rooms(guest, 2), [localSlot(false)]: here }),
    origin(worker, { ...rooms(owner, 0), [localSlot(false)]: solo, [pref]: '{"music":false,"fx":false}' }),
    origin(github, { [localSlot(true)]: pass }),
    origin(first, rooms(archive, 1)),
  ]
  const browser = await pw[engine].launch({ executablePath: process.env[engine.toUpperCase() + '_PATH'] })
  try {
    const context = await browser.newContext({
      storageState: { cookies: [], origins },
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    const errors = []
    context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.name)))
    await context.route('**/*', (route) => {
      const request = route.request()
      const u = new URL(request.url())
      if (
        !origins.some((s) => s.origin === u.origin) ||
        request.method() !== 'GET' ||
        [guest, owner, archive].some((x) => u.href.includes(x))
      ) {
        errors.push('unexpected request')
        return route.abort()
      }
      const name = u.pathname.replace(/^\/wayfarers\//, '/').slice(1) || 'index.html'
      const file = path.join(assets, name === 'game' ? 'game.html' : name)
      if (!file.startsWith(assets + path.sep) || !fs.existsSync(file)) return route.abort()
      return route.fulfill({ path: file })
    })
    const p = await context.newPage()
    p.setDefaultTimeout(12000)
    const tap = (sel) => p.locator(sel).first().tap()
    const read = () => p.evaluate(() => ({ ...localStorage }))
    await p.goto(primary + '/#recover')
    // Cancellation and a blocked pop-up must leave the original slot untouched.
    await p.evaluate(() => {
      window.open = () => null
    })
    await tap('#bring')
    A.match(await p.locator('[role=status]').textContent(), /Allow pop-ups/)
    A.equal((await read())[localSlot(false)], here)
    await p.reload()
    await tap('#bring')
    await p.waitForSelector('#bring:enabled')
    A.match(await p.locator('[role=status]').textContent(), /Added 4 games/)
    const before = await read()
    A.equal(before[seat], guest)
    A.equal(before[seat + '.linked'], owner)
    A.equal(before[seat + '.original'], archive)
    A.equal(before[localSlot(false)], here)
    A.equal(JSON.parse(before[pref]).music, false)
    A.equal(await p.locator('.recent a').count(), 5)
    A.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
    await tap('#bring')
    await p.waitForSelector('#bring:enabled')
    A.match(await p.locator('[role=status]').textContent(), /already here/)
    A.deepEqual(await read(), before)
    for (const [source, expected, ready] of [
      ['coast-solo', solo, '[data-loaded]'],
      ['isles-pass', pass, 'dialog[open][data-kind=veil]'],
    ]) {
      await tap('a[href*="save=' + source + '"]')
      await p.waitForSelector(ready)
      await p.waitForSelector('[data-loaded]')
      await p.waitForLoadState('networkidle')
      const key = copyPrefix + new URL(p.url()).searchParams.get('save')
      await p.reload()
      await p.waitForSelector(ready)
      await p.waitForSelector('[data-loaded]')
      await p.waitForLoadState('networkidle')
      const after = await read()
      A.equal(after[localSlot(false)], here)
      A.deepEqual(JSON.parse(after[key]).s, JSON.parse(expected).s)
      await p.goto(primary + '/')
      await tap('#saved>summary')
    }
    const after = await context.storageState()
    for (const entry of origins.slice(1)) {
      const now = after.origins.find((x) => x.origin === entry.origin)
      for (const saved of entry.localStorage)
        A(now.localStorage.some((x) => x.name === saved.name && x.value === saved.value))
    }
    A.deepEqual(errors, [])
    console.log(
      engine,
      'passed · popup blocked, import, room conflicts, replay, solo and pass reload, old data retained'
    )
  } finally {
    await browser.close()
  }
}
;(async () => {
  for (const engine of ['chromium', 'webkit']) await exercise(engine)
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
