'use strict'
// Plays the generated page against a disposable local room server.
// Covers the states a unit test can't reach: dialogs, two tabs, a silent
// network and the online room menus. Pass a word to run matching cases only.
const A = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { engines, launch } = require('./browser.cjs')
const { open } = require('../serve.cjs')
const G = require('../server/app/round.cjs')

const HOUR = 3600000
const slot = 'wayfarers.realm.v1'
const seatKey = (code) => slot + '.sim.' + code
const player = (n) => String(n).repeat(32)

function campaign(mode, seed = 84) {
  const options = { mode, style: 'dominion', roam: true, humans: mode === 'pass' ? 2 : 1, rival: 1 }
  const s = G.start(seed, 0, 0, 2, 0, 0, options)
  const c = G.W(s).C[s.units[0].at]
  const cam = { x: c.X, y: c.Y, z: 1 }
  return JSON.stringify({ s, sel: s.units[0].at, cam, mode: 'unit', history: [], grid: false })
}

// Give seat 0 two more towns and enough stock for a crew in each.
function threeTowns(s) {
  s.sides[0].stock = [40, 40, 40, 10]
  s.sides[0].draft = 3
  for (const t of s.towns.filter((t) => t.p < 0)) {
    if (G.mine(s, 0).length === 3) break
    t.p = 0
    if (!G.city(s, t).some((a) => a.k === 'train')) t.p = -1
  }
  return s
}
// Train in every town from one sheet: open it once, then one press a town.
async function trainAll(page) {
  const names = []
  for (let left = 3; left; left--) {
    await page.waitForFunction(() => panel.open && panel.dataset.kind === 'train')
    names.push(await page.locator('#topic').innerText())
    A.equal(await page.locator('#panel .townChip').count(), 3)
    A.equal(await page.locator('#panel .townChip.ready').count(), left)
    await page.locator('#panel [data-op^="hire:"]').first().click()
    await page.waitForFunction(
      (x) => !panel.open || document.querySelector('#topic').innerText !== x,
      names.at(-1)
    )
  }
  await page.waitForTimeout(400)
  A.equal(new Set(names).size, 3, 'each press trained in another town')
  A.equal(await page.evaluate(() => panel.open), false, 'the sheet closes after the last town')
}

// Menu sections are folded, and a room opens on its briefing.
const unfold = (page) =>
  page.evaluate(() => document.querySelectorAll('#panel details').forEach((d) => (d.open = true)))
async function menu(page, op) {
  await page.locator('#menu').click()
  await unfold(page)
  await page
    .locator('#panel [data-op="' + op + '"]')
    .first()
    .click()
}
async function toBoard(page) {
  await page.locator('#panel [data-op="guide:skip"]').click()
  await page.waitForFunction(() => !document.querySelector('#panel').open)
}

const cases = {
  async 'cover: Escape cannot remove the pass and play cover'({ visit }) {
    const { page } = await visit('/game.html', { [slot]: campaign('pass') })
    const covered = () =>
      page.evaluate(() => [
        document.body.classList.contains('covered'),
        document.querySelector('#panel').open,
      ])
    A.deepEqual(await covered(), [true, true])
    const before = await page.evaluate((k) => localStorage.getItem(k), slot)
    for (let i = 0; i < 4; i++) await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    A.deepEqual(await covered(), [true, true], 'the cover and its button are both on screen')
    A.equal(await page.evaluate((k) => localStorage.getItem(k), slot), before)
    await page.locator('[data-op=reveal]').click()
    await page.waitForTimeout(250)
    A.deepEqual(await covered(), [false, false], 'Begin turn still opens the board')
  },

  async 'lobby: Escape leaves the setup page usable'({ visit }) {
    const { page } = await visit('/game.html')
    const kind = () => page.evaluate(() => [panel.open, panel.dataset.kind])
    A.deepEqual(await kind(), [true, 'lobby'])
    for (let i = 0; i < 4; i++) await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    A.deepEqual(await kind(), [true, 'lobby'])
    await page.locator('[data-op=sail]').click()
    await page.waitForFunction(() => !document.querySelector('#panel').open)
    await page.waitForTimeout(250)
    A.equal(await page.evaluate(() => panel.open), false, 'the match opens without the dialog returning')
  },

  async 'harbour: Escape leaves the room page usable'({ visit }) {
    const { page } = await visit('/game.html#host')
    for (let i = 0; i < 4; i++) await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    A.deepEqual(await page.evaluate(() => [panel.open, panel.dataset.kind]), [true, 'harbour'])
  },

  async 'tabs: an old tab cannot overwrite newer progress'({ visit }) {
    const { page: old, context } = await visit('/game.html', { [slot]: campaign('solo') })
    const page = await context.newPage()
    await page.goto(old.url())
    await page.waitForSelector('[data-loaded]')
    const round = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).s.round, slot)
    async function endTurn(p) {
      await p.locator('#end').click()
      const sure = p.locator('[data-op=confirm]')
      if (await sure.isVisible().catch(() => false)) await sure.click()
    }
    // Two rounds here, so the old tab's save would differ from this one.
    for (const next of [2, 3]) {
      await endTurn(page)
      await page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).s.round === n, [slot, next])
      await page.waitForTimeout(1000)
    }
    const latest = await page.evaluate((k) => localStorage.getItem(k), slot)
    await old.bringToFront()
    await old.locator('#cities').click()
    await old.keyboard.press('Escape')
    await endTurn(old)
    await old.waitForTimeout(2500)
    A.equal(await page.evaluate((k) => localStorage.getItem(k), slot), latest, 'the newer save is intact')
    A.match(await old.locator('body').innerText(), /another tab/i, 'the old tab says why')
    await old.reload()
    await old.waitForSelector('[data-loaded]')
    A.equal(await round(), 3)
    await endTurn(old)
    await old.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).s.round === 4, slot)
  },

  async 'tabs: a new match may replace the saved one'({ visit }) {
    const { page, context } = await visit('/game.html', { [slot]: campaign('solo') })
    const other = await context.newPage()
    await other.goto(page.url())
    await other.waitForSelector('[data-loaded]')
    await other.evaluate((k) => {
      const z = JSON.parse(localStorage.getItem(k))
      z.grid = !z.grid
      localStorage.setItem(k, JSON.stringify(z))
    }, slot)
    await menu(page, 'new')
    await page.locator('[data-op=configure]').click()
    await unfold(page)
    await page.locator('#seed').fill('4242')
    await page.locator('[data-op=start]').click()
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).s.seed === 4242, slot)
  },

  async 'storage: one failed write does not end saving'({ visit }) {
    const { page } = await visit('/game.html', { [slot]: campaign('solo') })
    await page.evaluate(() => {
      const real = Storage.prototype.setItem
      window.full = true
      Storage.prototype.setItem = function (...a) {
        if (window.full) throw new DOMException('full', 'QuotaExceededError')
        return real.apply(this, a)
      }
    })
    const grid = () => menu(page, 'grid')
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).grid, slot)
    await grid()
    A.equal(await saved(), false)
    await page.evaluate(() => (window.full = false))
    await grid()
    await grid()
    A.equal(await saved(), true)
  },

  async 'network: joining a silent server gives a way back'({ visit }) {
    const { page } = await visit('/game.html#join=' + player(7), {}, { silent: true, wait: false })
    await page.waitForFunction(() => /reach the room/.test(document.body.innerText), null, { timeout: 16000 })
    A(await page.locator('[data-op="har:reload"]').isVisible())
  },

  async 'network: creating a room on a silent server gives the button back'({ visit }) {
    const { page } = await visit('/game.html#host', {}, { silent: true })
    await page
      .locator('[data-op^="har:pick"]')
      .first()
      .click()
      .catch(() => {})
    const join = page.locator('[data-op="har:join"]')
    await join.click()
    await page.waitForFunction(() => /reach the game server/.test(document.body.innerText), null, {
      timeout: 16000,
    })
    A(await join.isEnabled())
  },

  async 'room: a bot covers a missing player'({ visit, room }) {
    const game = await room()
    const { page } = await visit(game.url, game.seat(0))
    await toBoard(page)
    await game.call(0, 'end', { moves: [] })
    await page.waitForFunction(() => /locked/i.test(document.querySelector('#end').innerText))
    A.equal(await page.locator('[data-op=cover]').count(), 0, 'not in the first hour')
    game.age(HOUR + 1000)
    await page.reload()
    await page.waitForSelector('[data-loaded]')
    if (await page.locator('#panel [data-op="guide:skip"]').isVisible()) await toBoard(page)
    await menu(page, 'council')
    await page.locator('#panel [data-op=cover]').click()
    await page.waitForFunction(() => !document.querySelector('#panel').open)
    A.equal((await game.board(0)).round, 2)
  },

  async 'room: a player can leave for good'({ visit, room }) {
    const game = await room()
    const { page } = await visit(game.url, game.seat(0))
    await toBoard(page)
    await menu(page, 'council')
    await page.locator('#panel [data-op=resign]').click()
    await page.locator('#panel [data-op="resign:yes"]').click()
    await page.waitForFunction(() => /You left this game/.test(document.body.innerText))
    await page.reload()
    await page.waitForFunction(() => /You left this game/.test(document.body.innerText))
    await game.call(1, 'end', { moves: [] })
    A.equal((await game.board(1)).round, 2, 'the other player is not held up')
  },

  async 'room: the first press on Review counts after a round plays'({ visit, room }) {
    const game = await room()
    const { page } = await visit(game.url, game.seat(0))
    await toBoard(page)
    const label = (locked) =>
      page.waitForFunction((x) => /locked/i.test(document.querySelector('#end').innerText) === x, locked)
    await page.locator('#end').click()
    await page.locator('#panel [data-op=seal]').click()
    await label(true)
    await game.call(1, 'end', { moves: [] })
    await label(false)
    await page.waitForTimeout(600)
    await page.locator('#end').click()
    await page.waitForTimeout(250)
    A.deepEqual(await page.evaluate(() => [panel.open, panel.dataset.kind]), [true, 'sendPlan'])
  },

  async 'room: the first press on the crew count works after a round plays'({ visit, room }) {
    const game = await room()
    const { page } = await visit(game.url, game.seat(0))
    await toBoard(page)
    const label = (locked) =>
      page.waitForFunction((x) => /locked/i.test(document.querySelector('#end').innerText) === x, locked)
    await page.locator('#end').click()
    await page.locator('#panel [data-op=seal]').click()
    await label(true)
    await game.call(1, 'end', { moves: [] })
    await label(false)
    await page.waitForTimeout(600)
    A(await page.locator('#activation.turnArrived').count(), 'the new-round notice is showing')
    const box = await page.locator('#activation').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(90)
    await page.mouse.up()
    await page.waitForTimeout(250)
    A.deepEqual(await page.evaluate(() => [panel.open, panel.dataset.kind]), [true, 'crews'])
  },

  async 'training: one sheet trains in every town'({ visit }) {
    const saved = JSON.parse(campaign('solo'))
    threeTowns(saved.s)
    const { page } = await visit('/game.html', { [slot]: JSON.stringify(saved) })
    await page.locator('#cities').click()
    await page.locator('#panel .townHire').first().click()
    await trainAll(page)
  },

  async 'training: one sheet trains in every town in a room'({ visit, room }) {
    const game = await room()
    game.edit((value) => threeTowns(value.game || value.s))
    const { page } = await visit(game.url, game.seat(0))
    await toBoard(page)
    await page.locator('#cities').click()
    await page.locator('#panel .townHire').first().click()
    await trainAll(page)
  },

  async 'forms: the one a crew can take now comes first'({ visit }) {
    const saved = JSON.parse(campaign('solo')),
      side = saved.s.sides[0]
    side.stock = [40, 40, 40, 40]
    side.learned |= (1 << 25) | (1 << 3)
    const { page } = await visit('/game.html', { [slot]: JSON.stringify(saved) })
    await page.locator('#research').click()
    await page.locator('#panel [data-op="guild"]').first().click()
    const near = page.locator('#panel .pathGallery .pathFace')
    A.equal(await near.count(), 2)
    A.match(await near.first().innerText(), /Cataphract[^]*Ready now/)
    A.equal(await near.first().getAttribute('aria-pressed'), 'true')
    const more = page.locator('#panel .pathRows .pathFace')
    A.equal(await more.count(), 3)
    A.equal(await more.first().isVisible(), false, 'the other forms wait behind one press')
    await page.locator('#panel .morePaths summary').click()
    const name = await more.last().locator('b').innerText()
    await more.last().click()
    A.equal(await page.locator('#pathInfo h3').innerText(), name)
    await near.first().click()
    await page.locator('#pathInfo .growInto').click()
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).s.units[0].done, slot)
  },

  async 'sound: a test page never reaches the speakers'({ visit }) {
    const { page, context } = await visit('/game.html', { [slot]: campaign('solo') })
    await context.addInitScript(() => {
      if (location.protocol === 'http:') localStorage.setItem('starwake.score.v1', '{"music":true,"fx":true}')
    })
    await page.reload()
    await page.waitForSelector('[data-loaded]')
    await page.locator('#end').click()
    // The game connects its music and effects to the speakers. Each attempt is held back.
    await page.waitForFunction(() => window.keptSilent > 0)
    const popup = await context.newPage()
    await popup.goto(page.url())
    A.equal(await popup.evaluate(() => typeof window.keptSilent), 'number', 'later tabs are silent too')
  },

  async 'room: a second tab hears that other orders were locked'({ visit, room }) {
    const game = await room()
    const { page } = await visit(game.url, game.seat(0))
    await toBoard(page)
    await page.route('**/table', async (route) => {
      const body = route.request().postDataJSON()
      if (body.op !== 'end') return route.abort()
      const s = await game.board(0)
      const u = G.army(s, 0)[0]
      const { k, i, j, v } = G.field(s, u).find((x) => x.k === 'go')
      await game.call(0, 'end', { moves: [{ k, i, j, v }] })
      await route.continue()
    })
    await page.locator('#end').click()
    await page.locator('#panel [data-op=seal]').click()
    await page.waitForFunction(() => /already locked other orders/.test(document.body.innerText))
  },
}

async function run(browser, engine, name, only) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarers-play-'))
  const server = open(dir)
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const root = 'http://127.0.0.1:' + server.address().port
  const contexts = [],
    errors = []
  async function visit(url, saved = {}, { silent = false, wait = true } = {}) {
    const context = await browser.newContext({
      viewport: { width: 1060, height: 740 },
      reducedMotion: 'reduce',
      storageState: {
        cookies: [],
        origins: [
          { origin: root, localStorage: Object.entries(saved).map(([name, value]) => ({ name, value })) },
        ],
      },
    })
    contexts.push(context)
    context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
    await context.route('**/*', (route) => {
      if (!route.request().url().startsWith(root)) return route.abort()
      if (silent && route.request().method() === 'POST') return
      return route.continue()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    await page.goto(root + url)
    if (wait) await page.waitForSelector('[data-loaded]')
    return { page, context }
  }
  // Two people, no clock, no bots. The page under test takes seat 0.
  async function room() {
    let code, version
    async function call(seat, op, more = {}) {
      const reply = await fetch(root + '/table', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: root },
        body: JSON.stringify({ op, code, version, ticket: player(seat + 1), ...more }),
      })
      A.equal(reply.status, 200, op)
      const data = await reply.json()
      if (data.version) version = data.version
      return data
    }
    const first = await call(0, 'host', { clan: 0 })
    code = first.code
    const joined = await call(1, 'join', { clan: 1 })
    await call(0, 'world', { config: { ...joined.config, seed: 7 }, policy: { quiet: 0, pace: 0 } })
    await call(0, 'start')
    return {
      call,
      // Without a version the server always sends the board, never just 'same'.
      board: async (seat) => (await call(seat, 'read', { version: undefined })).s,
      url: '/game.html#join=' + code,
      seat: (n) => ({ [seatKey(code)]: player(n + 1) }),
      edit(change) {
        const file = path.join(dir, code + '.json')
        const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
        change(saved.value)
        fs.writeFileSync(file, JSON.stringify(saved))
      },
      // Let time pass: move the stored lock times back instead of waiting.
      age(ms) {
        const file = path.join(dir, code + '.json')
        const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
        for (const p of Object.keys(saved.value.since || {}))
          if (saved.value.since[p]) saved.value.since[p] -= ms
        if (typeof saved.value.since === 'number') saved.value.since -= ms
        fs.writeFileSync(file, JSON.stringify(saved))
      },
    }
  }
  try {
    await cases[name]({ visit, room })
    A.deepEqual(errors, [])
    console.log('pass', engine, name)
    return true
  } catch (err) {
    console.log(
      'FAIL',
      engine,
      name + '\n     ' + String(err.message).split('\n').slice(0, 6).join('\n     ')
    )
    if (process.env.SHOTS)
      for (const [i, c] of contexts.entries())
        for (const [j, p] of c.pages().entries())
          await p
            .screenshot({
              path: path.join(
                process.env.SHOTS,
                [engine, name.replace(/\W+/g, '-'), i, j].join('_') + '.png'
              ),
            })
            .catch(() => {})
    return false
  } finally {
    for (const c of contexts) await c.close()
    server.closeAllConnections()
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
;(async () => {
  const word = process.argv[2] || ''
  const names = Object.keys(cases).filter((name) => name.includes(word))
  A(names.length, 'No case matches ' + word)
  const results = await Promise.all(
    engines.map(async (engine) => {
      const browser = await launch(engine)
      const passed = []
      try {
        const queue = [...names]
        await Promise.all(
          Array.from({ length: 3 }, async () => {
            while (queue.length) passed.push(await run(browser, engine, queue.shift()))
          })
        )
      } finally {
        await browser.close()
      }
      return passed
    })
  )
  const all = results.flat()
  console.log(all.filter(Boolean).length + ' of ' + all.length + ' passed')
  if (!all.every(Boolean)) process.exitCode = 1
})().catch((err) => {
  console.error(err.stack)
  process.exitCode = 1
})
