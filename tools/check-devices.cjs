'use strict'
// Offline only. Two independent profiles share only the intercepted service.
// Do not log room identifiers, pairing digits, game bodies or private keys.
const A = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const G = require('../server/app/round.cjs')
const table = require('../server/api.cjs')
const root = 'https://wayfarers-play.pages.dev'
const docs = path.resolve(__dirname, '../docs')
const privateId = () => crypto.randomUUID().replaceAll('-', '')
const fields = 'wayfarers.realm.v1'
function solo(seed) {
  const s = G.start(seed, 4, 0, 2, 0, 0, { mode: 'solo', style: 'dominion', roam: true, rival: 1 })
  const sel = s.units[0].at,
    spot = G.W(s).C[sel]
  return JSON.stringify({ s, sel, mode: 'unit', cam: { x: spot.X, y: spot.Y, z: 1 }, history: [] })
}
async function exercise(engine) {
  const { handoffs } = await import('../deploy/handoff.mjs')
  const relay = handoffs(),
    board = new Map()
  const store = {
    async load(code) {
      return structuredClone(board.get(code))
    },
    async save(room, tag) {
      if ((board.get(room.code)?.tag ?? null) !== tag) return false
      board.set(room.code, { tag: (tag || 0) + 1, value: structuredClone(room) })
      return true
    },
  }
  const post = (url, data) =>
    new Request(url, {
      method: 'POST',
      body: data,
      headers: { origin: root, 'content-type': 'application/json' },
    })
  const ticket = privateId(),
    guest = privateId()
  let code, version
  async function command(key, op, extra = {}) {
    const reply = await table(
      post(root + '/table', JSON.stringify({ op, code, version, ticket: key, ...extra })),
      store
    )
    A.equal(reply.status, 200)
    const data = await reply.json()
    if (data.version) version = data.version
    return data
  }
  code = (await command(ticket, 'host', { clan: 0 })).code
  await command(guest, 'join', { clan: 1 })
  await command(ticket, 'bot', { clan: 2 })
  const open = await command(ticket, 'start')
  A(open.s.chart.terrain.includes(null))
  A(!(await command(privateId(), 'look')).s)
  const slot = fields + '.sim.' + code
  const privateSeats = { [slot]: ticket, 'wayfarers.games': JSON.stringify([{ code, clan: 0, round: 1 }]) }
  const browser = await pw[engine].launch({ executablePath: process.env[engine.toUpperCase() + '_PATH'] })
  const errors = []
  let received = 0,
    uploads = 0
  async function profile(data, width, height) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      isMobile: width < 600,
      reducedMotion: 'reduce',
      storageState: {
        cookies: [],
        origins: [
          { origin: root, localStorage: Object.entries(data).map(([name, value]) => ({ name, value })) },
        ],
      },
    })
    await ctx.route('**/*', async (route) => {
      const r = route.request(),
        url = new URL(r.url())
      if (url.origin !== root || [ticket, guest].some((id) => r.url().includes(id))) {
        errors.push('origin')
        return route.abort()
      }
      if (r.method() === 'POST' && ['/table', '/handoff'].includes(url.pathname)) {
        const req = new Request(r.url(), {
          method: r.method(),
          headers: r.headers(),
          body: r.postDataBuffer(),
        })
        const result = url.pathname === '/table' ? await table(req, store) : await relay(req)
        if (r.postDataJSON().op === 'upload') uploads++
        const body = await result.text()
        if (url.pathname === '/table' && width < 600) {
          const data = JSON.parse(body)
          if (data.s && data.seat === 0 && data.s.chart?.terrain.includes(null)) received++
        }
        return route.fulfill({ status: result.status, body, contentType: 'application/json' })
      }
      const name = url.pathname.slice(1) || 'index.html'
      const file = path.resolve(docs, name === 'game' ? 'game.html' : name)
      if (!file.startsWith(docs + path.sep) || !fs.existsSync(file)) return route.abort()
      return route.fulfill({ path: file })
    })
    const p = await ctx.newPage()
    p.setDefaultTimeout(18000)
    p.on('pageerror', (e) => errors.push([e.name, new URL(p.url()).pathname, width]))
    await p.goto(root)
    return p
  }
  let src, dst
  try {
    const initial = solo(44),
      prior = solo(91)
    src = await profile({ [fields]: initial, ...privateSeats }, 1152, 810)
    dst = await profile({ [fields]: prior }, engine === 'webkit' ? 320 : 390, engine === 'webkit' ? 600 : 844)
    async function travel(kind) {
      await src.locator('#devices').click()
      await src.locator('#sendGame').click()
      await src.locator('.gameOption').filter({ hasText: kind }).first().click()
      const codeText = await src.locator('.device output').innerText()
      const before = uploads
      await dst.locator('#devices').tap()
      if (process.env.DEVICE_PROOF)
        await dst.screenshot({ path: path.join(process.env.DEVICE_PROOF, engine + '-switch.png') })
      await dst.locator('#getGame').tap()
      if (process.env.DEVICE_PROOF)
        await dst.screenshot({ path: path.join(process.env.DEVICE_PROOF, engine + '-receive.png') })
      await dst.locator('#pairCode').fill(codeText.toLowerCase())
      await dst.locator('.device form button').tap()
      const pin = await dst.locator('.device output').innerText()
      await src.locator('#pairPin').waitFor()
      A.equal(before, uploads)
      A(await dst.evaluate((k) => !localStorage.getItem(k), slot))
      await src.locator('#pairPin').fill(pin)
      await src.locator('.device form button').click()
      await dst.locator('#playCopy').waitFor()
      await src.getByRole('button', { name: 'Done', exact: true }).click()
      A.equal(uploads, before + 1)
      A((await dst.evaluate((k) => localStorage.getItem(k) === null, slot)) === (kind === 'Solo'))
      A(await dst.evaluate(([k, v]) => localStorage.getItem(k) === v, [fields, prior]))
      A(await src.evaluate(([k, v]) => localStorage.getItem(k) === v, [fields, after]))
      A(await dst.locator('.device').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      if (process.env.DEVICE_PROOF)
        await dst.screenshot({ path: path.join(process.env.DEVICE_PROOF, engine + '-' + kind + '.png') })
      await dst.locator('#playCopy').tap()
    }
    // Use the actual campaign controls first, then verify history and a
    // successful transfer followed by a reload in the receiving profile.
    await src.locator('#solo').click()
    await src.waitForSelector('[data-loaded]')
    const gather = src.locator('[data-op^="act:gather"]:visible').first()
    if (await gather.count()) {
      await gather.click()
      await src.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).history.length > 0, fields)
    }
    const after = await src.evaluate((k) => localStorage.getItem(k), fields)
    A(JSON.parse(after).history.length > 0)
    await src.goto(root)
    await travel('Solo')
    await dst.waitForSelector('[data-loaded]')
    await dst.waitForFunction(() => document.readyState === 'complete')
    await dst.waitForTimeout(500)
    await dst.reload()
    await dst.waitForSelector('[data-loaded]')
    const resumed = await dst.evaluate(
      (k) => JSON.parse(localStorage.getItem(k + '.copy.' + new URL(location).searchParams.get('save'))),
      fields
    )
    A.deepEqual(resumed.s, JSON.parse(after).s)
    A.equal(resumed.history.length, JSON.parse(after).history.length)
    await dst.locator('#research').tap()
    A.equal(await dst.locator('[data-island]').count(), 40)
    await dst.locator('.island.selected').waitFor()
    await dst.locator('#close').tap()
    await dst.goto(root)
    await travel('Online')
    await dst.waitForFunction(
      () => document.body.dataset.loaded && !document.body.classList.contains('onQuay')
    )
    await dst.waitForFunction(() => document.readyState === 'complete')
    await dst.waitForTimeout(500)
    await dst.reload()
    await dst.waitForFunction(
      () => document.body.dataset.loaded && !document.body.classList.contains('onQuay')
    )
    A(received >= 2)
    A(await dst.evaluate(([k, v]) => localStorage.getItem(k) === v, [slot, ticket]))
    A.deepEqual(errors, [])
    console.log(
      engine,
      'PASS independent desktop and touch profiles, Ultimate save + reload, same protected online seat + reload, other save intact, no upload before approval'
    )
  } catch (e) {
    const heading = (p) =>
      p
        ?.locator('.device[open] h2')
        .allTextContents()
        .catch(() => []) || []
    console.error(
      engine,
      'stage',
      await heading(src),
      await heading(dst),
      errors,
      e.name,
      e.stack?.split('\n').find((x) => x.includes('check-devices.cjs'))
    )
    process.exitCode = 1
  } finally {
    await browser.close()
  }
}
;(async () => {
  for (const engine of ['chromium', 'webkit']) await exercise(engine)
})().catch((e) => {
  console.error(e.name)
  process.exitCode = 1
})
