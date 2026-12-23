const { W } = require('./geography.cjs')
const { army, hp, mine } = require('./pieces.cjs')
const { hasHearth, wake, freeze, raceValue } = require('./lights.cjs')
const { relief } = require('./combat.cjs')
const { barrage } = require('./campaign.cjs')
const { claim } = require('./victory.cjs')
const { win } = require('./resolution.cjs')
const { ledger } = require('./income.cjs')
const { regular } = require('./training.cjs')
const { harvest } = require('./research.cjs')
const { reserve } = require('./settlements.cjs')
const { survey } = require('./vision.cjs')
function end(s) {
  if (s.winner !== null) return
  const w = W(s),
    p = s.turn
  if (s.sides[p].watchUsed) {
    s.units = s.units.filter((u) => u.patrol == null || u.p !== p)
    delete s.sides[p].watchUsed
  }
  for (const u of army(s, p))
    if (!u.done && !u.moved)
      u.hp = Math.min(
        hp(u),
        u.hp + (hasHearth(s, p, u.at) || mine(s, p).some((t) => w.dist(u.at, t.at) <= 1) ? 3 : 1)
      )
  for (const item of relief(s, p)) {
    item.u.hp += item.amount
    if (item.ward) item.t.wall += item.ward
  }
  do {
    s.turn = (s.turn + 1) % s.count
    if (s.turn === s.first) {
      if (s.style === 'dominion') {
        barrage(s)
        if (s.winner !== null) return
      }
      if (wake(s)) freeze(s)
      const held = s.sides
        .map((h, i) => i)
        .filter((i) => s.pending.includes(i) && claim(s, i))
        .sort((a, b) => raceValue(s, b) - raceValue(s, a))
      if (held.length && (held.length === 1 || raceValue(s, held[0]) > raceValue(s, held[1]))) {
        win(s, held[0], wake(s) ? 'alignment' : 'crown')
        return
      }
      s.pending = s.sides.map((h, i) => i).filter((i) => claim(s, i))
      if (s.style !== 'dominion' && s.round >= s.limit) {
        const ranks = s.sides
          .map((h, p) => ({ p, n: h.dead ? -1 : raceValue(s, p) }))
          .sort((a, b) => b.n - a.n)
        win(s, ranks[0].n === ranks[1].n ? -1 : ranks[0].p, 'time')
        return
      }
      s.round++
    }
  } while (s.sides[s.turn].dead)
  const q = s.turn,
    h = s.sides[q]

  const payment = ledger(s, q),
    gain = payment.total
  if (s.style === 'dominion') {
    delete h.older
    delete h.slip
    if (h.lostAfloat >= 2) h.slip = true
    delete h.lostAfloat
    if (h.fresh) {
      h.older = h.fresh
      delete h.fresh
    }
    if (h.pendingLoss) {
      if (h.pendingLoss >= 2 || !regular(s, q)) h.fresh = h.pendingLoss
      delete h.pendingLoss
    }
    const missed = [...new Set(payment.out.filter((d) => d.blocked).map((d) => d.i))]
    if (missed.length && s.round > 1) h.missed = missed
    else delete h.missed
  }
  if (s.round > 1) {
    h.paid = gain
    h.stock = h.stock.map((v, i) => v + gain[i])
  }
  if (
    s.style === 'dominion' &&
    s.round > 1 &&
    (harvest(s, q) || (s.round - 1) % (s.round > W(s).limit ? 3 : 2) === 0)
  )
    h.draft = Math.min(reserve(s, q), h.draft + 1)
  delete h.raised
  h.study = false
  if (wake(s)) h.calls = []
  for (const t of mine(s, q)) {
    t.used = false
    delete t.second
  }
  for (const u of army(s, q)) {
    u.done = u.moved = u.fast = false
    delete u.piloted
    delete u.sky
  }
  survey(s, q)
}

function finishSeat(s, p) {
  const w = W(s)
  if (s.sides[p].watchUsed) {
    s.units = s.units.filter((u) => u.patrol == null || u.p !== p)
    delete s.sides[p].watchUsed
  }
  for (const u of army(s, p))
    if (!u.done && !u.moved)
      u.hp = Math.min(
        hp(u),
        u.hp + (hasHearth(s, p, u.at) || mine(s, p).some((t) => w.dist(u.at, t.at) <= 1) ? 3 : 1)
      )
  for (const item of relief(s, p)) {
    item.u.hp += item.amount
    if (item.ward) item.t.wall += item.ward
  }
}

function dusk(s) {
  const w = W(s)
  if (s.style === 'dominion') {
    barrage(s)
    if (s.winner !== null) return
  }
  if (wake(s)) freeze(s)
  const held = s.sides
    .map((h, i) => i)
    .filter((i) => s.pending.includes(i) && claim(s, i))
    .sort((a, b) => raceValue(s, b) - raceValue(s, a))
  if (held.length && (held.length === 1 || raceValue(s, held[0]) > raceValue(s, held[1]))) {
    win(s, held[0], wake(s) ? 'alignment' : 'crown')
    return
  }
  s.pending = s.sides.map((h, i) => i).filter((i) => claim(s, i))
  if (s.style !== 'dominion' && s.round >= s.limit) {
    const ranks = s.sides.map((h, p) => ({ p, n: h.dead ? -1 : raceValue(s, p) })).sort((a, b) => b.n - a.n)
    win(s, ranks[0].n === ranks[1].n ? -1 : ranks[0].p, 'time')
    return
  }
  s.round++
}

function beginSeat(s, q) {
  const w = W(s),
    h = s.sides[q]
  const payment = ledger(s, q),
    gain = payment.total
  if (s.style === 'dominion') {
    delete h.older
    delete h.slip
    if (h.lostAfloat >= 2) h.slip = true
    delete h.lostAfloat
    if (h.fresh) {
      h.older = h.fresh
      delete h.fresh
    }
    if (h.pendingLoss) {
      if (h.pendingLoss >= 2 || !regular(s, q)) h.fresh = h.pendingLoss
      delete h.pendingLoss
    }
    const missed = [...new Set(payment.out.filter((d) => d.blocked).map((d) => d.i))]
    if (missed.length && s.round > 1) h.missed = missed
    else delete h.missed
  }
  if (s.round > 1) {
    h.paid = gain
    h.stock = h.stock.map((v, i) => v + gain[i])
  }
  if (
    s.style === 'dominion' &&
    s.round > 1 &&
    (harvest(s, q) || (s.round - 1) % (s.round > W(s).limit ? 3 : 2) === 0)
  )
    h.draft = Math.min(reserve(s, q), h.draft + 1)
  delete h.raised
  h.study = false
  if (wake(s)) h.calls = []
  for (const t of mine(s, q)) {
    t.used = false
    delete t.second
  }
  for (const u of army(s, q)) {
    u.done = u.moved = u.fast = false
    delete u.piloted
    delete u.sky
  }
  survey(s, q)
}
module.exports = { finishSeat, dusk, beginSeat, end }
