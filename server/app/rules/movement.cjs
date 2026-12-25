const { army, isShip, port, town, unit, clan, has, no, hp } = require('./pieces.cjs')
const { W, water } = require('./geography.cjs')
const { speed, marchSkill, sig, skill, rough } = require('./skills.cjs')
const { sight } = require('./vision.cjs')
const { yieldAt } = require('./income.cjs')
const { act } = require('./actions.cjs')
const { useRoad } = require('./roads.cjs')
// Only from an occupied friendly dock, through water onto a known harvestable beach.
function pilotOptions(s, u) {
  return travel(s, u, true)
    .filter((a) => a.pilot)
    .map((a) => a.j)
}

// Only the friendly kite guides a march. Extra steps remain inside its circle,
// cannot switch between land and sea, and always spend the action.
function tailwind(s, u) {
  if (!s.sides[u.p].raised || u.sky) return
  const sky = army(s, u.p).find((x) => x.sky)?.sky
  if (sky && W(s).dist(u.at, sky.aim) <= sky.range) return sky
}

// Pass `visible` when the caller already holds the seat's sight.
function travel(s, u, preview = false, visible = sight(s, u.p)) {
  const w = W(s),
    p = u.p,
    a = u.at,
    out = [],
    sea = isShip(s, u),
    base = speed(s, u),
    sky = tailwind(s, u),
    limit = base + (sky ? 2 : 0)
  const quay = s.charters && sea ? port(s, a) : null
  const assisted = quay?.p === p && (preview || quay.charter === 2) && quay.usedPilot !== s.round
  const visit = new Set([a]),
    q = [[a, []]],
    threat = s.units.filter((e) => e.p !== p && visible.has(e.at))
  for (const [x, path] of q) {
    if (path.length >= limit) continue
    for (const i of w.near[x]) {
      if (visit.has(i) || !visible.has(i)) continue
      const tile = w.map[i],
        wet = water(tile)
      if ((u.r === 9 && !wet) || (tile === 2 && clan(s, p) !== 1 && !has(s, p, 5)) || unit(s, i)) continue
      const t = town(s, i)
      if (t && t.p >= 0 && t.p !== p) continue
      const dock = wet && !sea ? port(s, i) : null
      const board =
        wet &&
        !sea &&
        (dock?.p === p || ((u.voyager || (has(s, p, 19) && [0, 7].includes(u.r))) && has(s, p, 4) && !dock))
      if (wet && !sea && !board && !(tile === 5 && has(s, p, 0))) continue
      const extra = path.length >= base
      if (
        extra &&
        (wet !== sea || w.dist(i, sky.aim) > sky.range || path.some((k) => w.dist(k, sky.aim) > sky.range))
      )
        continue
      visit.add(i)
      const steps = path.concat(i)
      const pilot = !!(
        assisted &&
        !wet &&
        !t &&
        steps.length === 2 &&
        water(w.map[steps[0]]) &&
        yieldAt(s, u, i) > 0 &&
        !threat.some((e) => w.dist(e.at, i) === 1)
      )
      const homeStride =
        s.style === 'dominion' &&
        !sea &&
        !wet &&
        steps.length === 2 &&
        ((clan(s, p) === 1 && [1, 5].includes(u.r) && [2, 7].includes(w.map[steps[0]])) ||
          (clan(s, p) === 3 && [0, 7].includes(u.r) && w.map[steps[0]] === 1))
      const special = marchSkill(s, u, i, steps, visible)
      const stride =
        special >= 0 ||
        homeStride ||
        (steps.length === 3 &&
          !sea &&
          ((u.r === 0 && sig(s, u) && has(s, p, 19)) || (u.r === 7 && sig(s, u)))) ||
        (steps.length === 2 &&
          (sea
            ? !wet && (has(s, p, 16) || has(s, p, 32))
            : (u.r === 0 && (sig(s, u) || has(s, p, 19))) ||
              u.r === 7 ||
              (u.r === 1 && has(s, p, 21) && army(s, p).some((v) => v !== u && w.dist(i, v.at) === 1))))
      out.push(
        act('go', a, i, 0, no, {
          path: steps,
          homeStride,
          ...(!extra && special >= 0 ? { special } : {}),
          ...(sea && !wet && skill(s, u) === 43 ? { rescue: Math.min(3, hp(u) - u.hp) } : {}),
          board: !!board,
          land: sea && !wet,
          wet,
          pilot: !extra && pilot,
          stride: !extra && stride,
          ...(extra ? { guided: true } : {}),
          stop:
            extra ||
            (steps.length > 1 &&
              !stride &&
              !pilot &&
              !(sea && tile === 5 && has(s, p, 4) && yieldAt(s, u, i) > 0)),
        })
      )
      const climb = s.style === 'dominion' && clan(s, p) === 1 && [1, 5].includes(u.r) && !sea
      if (
        wet !== sea ||
        t ||
        ((tile === 2 || tile === 7) && !climb && !rough(s, u, i) && !(u.r === 7 && has(s, p, 35))) ||
        (tile === 1 && !rough(s, u, i) && !((u.r === 0 && has(s, p, 3)) || u.r === 7)) ||
        (skill(s, u) !== 17 && !(u.r === 7 && has(s, p, 19)) && threat.some((e) => w.dist(e.at, i) === 1))
      )
        continue
      q.push([i, steps])
    }
  }
  if (!sea && s.style === 'dominion') useRoad(s, u, base, visible, threat, out)
  return out
}
module.exports = { pilotOptions, travel, tailwind }
