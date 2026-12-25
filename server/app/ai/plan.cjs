const { approach, posture } = require('./strategy.cjs')
const { research } = require('./research.cjs')
const { G } = require('./common.cjs')
const { pilot } = require('./pilot.cjs')
const { orders, build } = require('./orders.cjs')
function* plan(s, request, preference = 0) {
  if (request === 'idle' || s.winner !== null) return
  const p = s.turn,
    style = request || approach(s, p)
  const intent = s.style === 'dominion' && style === 'grow' ? posture(s, p) : null
  // Pay from the same stock as a player, before spending on research.
  if (s.reliefRule === 1) {
    const home = G.mine(s, p).find((t) => t.home === p)
    if (home && G.siege(s, home)) {
      const guard = G.city(s, home).find((a) => a.reliefGuard && G.afford(s, a))
      if (guard) yield guard
    }
  }
  const a = research(s, style, intent)
  if (a) yield a
  const navy = s.style === 'dominion' || G.wake(s) ? pilot(s, p, intent) : null
  const troops = G.army(s, p).sort(
    (a, b) => Number(b.r === 4) - Number(a.r === 4) || Number(b.r === 2) - Number(a.r === 2)
  )
  if (s.style === 'dominion' && s.land === 2 && s.size >= 2) {
    // Empty a berth before crews waiting on land try to board.
    const priority = (u) => (u.r === 9 ? 4 : u.boat ? 3 : u.r === 4 ? 2 : u.r === 2 ? 1 : 0)
    troops.sort((a, b) => priority(b) - priority(a))
  }
  if (G.wake(s)) {
    const score = (u) => {
      const b = G.lamp(s, u.at),
        ops = G.field(s, u),
        shot = ops.some((a) => a.k === 'hit')
      if (ops.some((a) => a.raid && G.afford(s, a))) return u.r === 1 ? 150 : 120
      if (ops.some((a) => a.k === 'perk')) return 140
      if (b && b.p !== p && ops.some((a) => a.k === 'light' && G.afford(s, a))) return 110
      if (!u.boat && !G.crowned(s, p) && G.mine(s, p).some((t) => t.lvl >= 2 && G.W(s).dist(u.at, t.at) <= 2))
        return 90
      if (shot) return 91
      if (b && b.p === p && G.claim(s, p)) return -20
      if (u.r === 4 && !u.boat && !G.cityBuilt(s, p)) return 70
      return (
        (u.boat ? 54 : u.voyager ? 49 : 35) -
        Math.min(...s.lights.filter((t) => t.p !== p).map((t) => G.W(s).dist(u.at, t.at)), 29) +
        ((u.id + s.round) % 3) * 6
      )
    }
    const pri = troops.map((u) => [u, score(u)])
    pri.sort((a, b) => b[1] - a[1])
    troops.splice(0, troops.length, ...pri.map((row) => row[0]))
  }
  for (const u of troops)
    for (let n = 0; n < 4; n++) {
      if (s.winner !== null || s.turn !== p || !s.units.includes(u)) break
      const action = navy ? navy.order(u, style) : orders(s, u, style, preference)
      if (!action) break
      yield action
    }
  if (s.winner !== null) return
  for (const t of G.mine(s, p).sort(
    (a, b) => Number(G.siege(s, b)) - Number(G.siege(s, a)) || (navy ? navy.supply(a, b) : 0)
  )) {
    if (s.style === 'dominion') {
      const r = G.alarm(s, t),
        call = r && G.watch(s, t, r)
      if (call && G.afford(s, call) && G.regular(s, p) > 1) {
        const w = G.W(s),
          targets = r.foes.length ? r.foes : r.missed
        const d = (i) => Math.min(...targets.map((k) => w.dist(i, k)))
        const probe = {
          at: call.j,
          p,
          id: s.next,
          r: 1,
          hp: 8,
          rank: 0,
          xp: 0,
          ward: 0,
          might: 0,
          boat: false,
          moved: false,
          done: false,
          patrol: t.at,
        }
        const vis = G.sight(s, p),
          ghost = { ...s, units: [...s.units.filter((u) => u.p === p || vis.has(u.at)), probe] }
        // A provisional order may use known ground, never new sight gained by a hypothetical unit.
        const approach = G.field(ghost, probe).some(
          (a) => a.k === 'go' && a.path.every((i) => vis.has(i)) && d(a.j) <= 1
        )
        // Don't strip the training turn from a defended post to
        // scratch a passing army. Break occupations, finish wounded
        // raiders, or cover a district without a fighting garrison.
        const garrison = G.army(s, p).some((v) => !v.boat && v.r !== 4 && v.r !== 8 && d(v.at) <= 2)
        const rescue = !garrison || r.foes.some((j) => G.unit(s, j).hp <= 3)
        if (rescue && (d(call.j) <= 1 || approach || (r.missed.length && d(call.j) <= 2))) {
          yield call
          const u = G.unit(s, call.j)
          for (let k = 0; u && k < 2; k++) {
            const ops = G.field(s, u),
              hit = ops
                .filter((a) => a.k === 'hit')
                .sort((a, b) => Number(b.kill) - Number(a.kill) || b.hit - a.hit)[0]
            if (hit) {
              yield hit
              break
            }
            const go = ops.filter((a) => a.k === 'go' && d(a.j) < d(u.at)).sort((a, b) => d(a.j) - d(b.j))[0]
            if (!go) break
            yield go
          }
          continue
        }
      }
    }
    const a = navy ? navy.train(t, style) : build(s, t, style)
    if (a) {
      yield a
      if (t.second && G.vacancies(s.sides[p])) {
        const extra = navy.train(t, style)
        if (extra) yield extra
      }
    }
  }
}
module.exports = { plan }
