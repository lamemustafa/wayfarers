'use strict'
// Play protected rooms with random and bot orders, and check what must always hold.
// node tools/fuzz.cjs [seconds=30] [first seed=1]
// Four processes play different seeds at the same time.
// This is automated play. It finds broken rules, not a dull game.
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { load, orders, random, room, ticket } = require('./random-play.cjs')
const server = load(path.join(__dirname, '..'))
const { engine: E, view, captain } = server
const G = E.G
const lanes = 4

const seconds = Number(process.argv[2] || 30),
  first = Number(process.argv[3] || 1)
const end = Date.now() + seconds * 1000
const faults = new Map()
const total = { games: 0, finished: 0, rounds: 0, orders: 0 }
function fault(name, where) {
  const f = faults.get(name) || { times: 0, where }
  f.times++
  faults.set(name, f)
}

function board(s, where) {
  const on = new Set()
  for (const u of s.units) {
    if (!(u.hp > 0 && u.hp <= G.hp(u))) fault('health out of range', where)
    if (u.patrol == null && on.has(u.at)) fault('two crews on one tile', where)
    if (u.patrol == null) on.add(u.at)
    if (s.sides[u.p].dead) fault('a defeated side has crews', where)
  }
  if (new Set(s.units.map((u) => u.id)).size !== s.units.length) fault('repeated crew id', where)
  for (const h of s.sides) if (h.stock.some((n) => !Number.isInteger(n) || n < 0)) fault('bad stock', where)
  for (const t of s.towns) if (t.wall < 0 || t.wall > G.maxwall(t)) fault('wall out of range', where)
}

function seen(t, p, reply, where) {
  if (!reply.s || t.s.sides[p].dead || t.s.winner !== null) return
  const sight = G.sight(t.s, p)
  const hidden = new Set(t.s.units.filter((u) => u.p !== p && !sight.has(u.at)).map((u) => u.id))
  if (reply.s.units.some((u) => hidden.has(u.id))) fault('a reply shows a hidden crew', where)
  if ('seed' in reply.s) fault('a reply shows the map seed', where)
}

function game(seed) {
  const r = random(seed)
  const humans = 1 + r.below(4)
  const bots = humans === 1 ? 1 + r.below(3) : r.below(5 - humans)
  const box = room(server, r, { humans, bots, secure: true, size: r.below(3), land: r.below(5) })
  const clever = r.next()
  total.games++
  while (box.t.s.winner === null && Date.now() < end) {
    const s = box.t.s
    total.rounds++
    for (const p of E.people(s)) {
      if (box.t.s !== s) break
      const where = { seed, round: s.round, seat: p }
      const x = structuredClone(s)
      x.turn = p
      let done = []
      if (r.next() < clever) {
        for (const a of captain.plan(x)) {
          if (!G.execute(x, a)) fault('a planned order was refused', where)
          else done.push(a)
          if (x.winner !== null) break
        }
      } else done = orders(G, x, r, 14, (now) => board(now, where))
      const moves = done.map(E.simple)
      total.orders += moves.length
      const send = (q) => {
        const request = { ticket: ticket(p), version: box.t.version, ...q }
        const reply = box.run(request)
        const shown = reply && view.response(box.t, request, reply)
        if (shown) seen(box.t, p, shown, where)
      }
      if (moves.length && r.next() < 0.3) {
        send({ op: 'draft', groups: [moves] })
        for (let q = 0; q < s.count; q++)
          if (q !== p && r.next() < 0.5)
            send({ op: 'parley', other: q, action: r.next() < 0.6 ? 'offer' : 'accept' })
      }
      send({ op: 'end', moves })
      if (box.t.s === s && !box.t.plans[p]) {
        fault('a legal turn was refused', where)
        send({ op: 'end', moves: [] })
      }
      send({ op: 'look' })
    }
    if (box.t.s === s) return fault('the round never finished', { seed, round: s.round })
    board(box.t.s, { seed, round: s.round })
  }
  if (box.t.s.winner !== null) total.finished++
}

const lane = process.argv[4]
if (lane === undefined) parent()
else {
  for (let seed = first + Number(lane); Date.now() < end; seed += lanes) {
    try {
      game(seed)
    } catch (e) {
      fault(e.stack.split('\n').slice(0, 4).join(' '), { seed })
    }
  }
  process.stdout.write(JSON.stringify({ total, faults: [...faults] }))
}

async function parent() {
  const run = promisify(execFile)
  const parts = await Promise.all(
    Array.from({ length: lanes }, (_, i) =>
      run(process.execPath, [__filename, seconds, first, i].map(String))
    )
  )
  for (const { stdout } of parts) {
    const part = JSON.parse(stdout)
    for (const key in total) total[key] += part.total[key]
    for (const [name, f] of part.faults) {
      const all = faults.get(name) || { ...f, times: 0 }
      all.times += f.times
      faults.set(name, all)
    }
  }
  console.log(total)
  for (const [name, f] of faults) console.log('FAULT', name, f.times + '×, first at', JSON.stringify(f.where))
  if (faults.size) process.exitCode = 1
  else console.log('No faults')
}
