const { W, water } = require('./geography.cjs')
const { sight } = require('./vision.cjs')
const { travel } = require('./movement.cjs')
const { town, has, kind, clan, hp, port, army, mine, maxwall, unit, no } = require('./pieces.cjs')
const {
  reach,
  title,
  skill,
  native,
  evolved,
  high,
  shore,
  spec,
  melee,
  formation,
  sig,
  sentinel,
} = require('./skills.cjs')
const { ascents, roles } = require('./catalog.cjs')
const { district, peaceful } = require('./settlements.cjs')
const { watchPower } = require('./roads.cjs')
const { act } = require('./actions.cjs')
// Compare only legal beaches with the current view. No simulated survey.
// Forecast strikes only on a fully observed approach against a visible target.
function beaches(s, u) {
  if (
    s.style !== 'dominion' ||
    !u?.boat ||
    u.r === 9 ||
    s.turn !== u.p ||
    u.done ||
    u.moved ||
    s.winner != null ||
    !s.units.includes(u)
  )
    return []
  const w = W(s),
    p = u.p,
    vis = sight(s, p),
    foes = s.units.filter((v) => v.p !== p && vis.has(v.at))
  const reports = Object.values(s.sides[p].reports).filter(
    (t) => t.home === t.p && t.p >= 0 && t.p !== p && !s.sides[t.p].dead
  )
  return travel(s, u, false, vis)
    .filter((a) => a.land)
    .map((a) => {
      const j = a.j,
        crew = {
          ...u,
          hp: u.hp + (a.rescue || 0),
          at: j,
          prev: u.at,
          moved: true,
          boat: false,
          fast: a.path.length > 1 && !a.stride,
        }
      const mock = { ...s, units: s.units.map((v) => (v === u ? crew : v)) }
      const terrain = w.map[j],
        place = town(s, j),
        fort = s.works[j]
      const cover = Math.max(
        terrain === 2 ? 2 : [1, 7].includes(terrain) || place?.p === p ? 1 : 0,
        fort?.project === 2 && town(s, fort.town)?.p === p ? 2 : 0
      )
      const ranges = foes.filter((e) => w.dist(j, e.at) <= reach(s, { ...e, moved: false })).map((v) => v.at)
      const target = reports.slice().sort((a, b) => w.dist(j, a.at) - w.dist(j, b.at))[0]
      const distance = target ? w.dist(j, target.at) : null
      const shots = []
      if (!crew.fast)
        for (const i of w.disk(j, reach(mock, crew))) {
          if (!vis.has(i) || i === j) continue
          const d = w.dist(i, j)
          if (d > 1 && w.disk(j, d - 1).some((k) => w.dist(i, k) < d && !vis.has(k))) continue
          if ([0, 7].includes(crew.r) && has(s, p, 19) && w.near[i].some((k) => !vis.has(k))) continue
          const hit = fight(mock, crew, i)
          if (hit)
            shots.push({
              j: i,
              kill: hit.kill,
              wall: hit.wall,
              hit: hit.hit,
              before: hit.hp0,
              after: hit.hp0 - hit.hit,
              back: hit.back,
              support: hit.support,
              assault: hit.assault,
              forge: hit.forge,
            })
        }
      const value = (a) => Number(a.kill) * 12 + Number(a.wall) * 5 + a.hit + Number(a.j === target?.at) * 7
      const strike = shots.sort((a, b) => value(b) - value(a))[0]
      const score =
        (strike ? 40 + value(strike) : 0) +
        Number(!crew.fast) * 10 +
        cover * 3 -
        ranges.length * 4 -
        (distance == null ? 0 : distance * 3)
      return {
        a,
        cover,
        ranges,
        role: title(mock, crew),
        strike,
        distance,
        capital: target?.name,
        ready: !crew.fast,
        score,
      }
    })
    .sort((a, b) => b.score - a.score || a.a.j - b.a.j)
}

// Skills that modify a fight operate on the same forecast used for execution.
// An escort outside the attacker's field of view never lends hidden armour.
function clashSkills(s, u, i, e, t, d, ground) {
  const w = W(s),
    a = skill(s, u),
    b = skill(s, e),
    crew = kind(s, u),
    ship = !!e?.boat
  const additions = [],
    defences = []
  function plus(n) {
    if (n) additions.push([ascents[a][0], n])
  }
  function shield(n, key = b) {
    if (n) defences.push([ascents[key][0], n])
  }
  const personal =
    b === 21
      ? d > 1
        ? 2
        : Number(t?.p === e.p)
      : b === 22 && (native(s, e) || town(s, s.works[i]?.town)?.p === e.p)
        ? 2
        : b === 23 && u.boat
          ? 1
          : b === 24 && t?.p === e.p
            ? 2
            : b === 26 && crew === 2
              ? 2
              : b === 29 && u.boat && w.map[i] === 4
                ? 1
                : 0
  shield(personal)
  if (e) {
    let best = 0,
      who,
      vis
    for (const v of s.units) {
      if (v === e || v.p !== e.p || !evolved(s, v) || w.dist(i, v.at) !== 1) continue
      const q = skill(s, v),
        n =
          q === 25 && ([0, 7].includes(crew) || (crew === 1 && clan(s, v.p) === 1 && high(w.map[v.at])))
            ? 2
            : (q === 23 && u.boat && !ship) || (q === 28 && d > 1)
              ? 1
              : 0
      if (n > best && (vis ??= sight(s, u.p)).has(v.at)) {
        best = n
        who = q
      }
    }
    shield(best, who)
  }
  if (a === 26 && t && e && t.p === e.p) plus(ground)
  if (a === 30 && u.moved && e && (shore(w, u.at) || native(s, u))) plus(2)
  if (a === 31 && !e && shore(w, i)) plus(1)
  if (a === 32 && e) {
    if (ship) plus(2)
    if (ground && shore(w, u.at)) plus(1)
  }
  if (a === 33 && ship && e.hp < hp(e)) plus(1)
  if (a === 35 && ship) plus(3)
  if (a === 36 && ship) plus(2)
  if (a === 37 && e) plus(port(s, i) || (s.works[i] && shore(w, i)) ? 3 : w.map[i] === 5 ? 2 : 0)
  if (a === 39 && t && t.port >= 0 && army(s, u.p).some((v) => kind(s, v) === 3 && w.dist(i, v.at) <= 2))
    plus(2)
  const safe = e && ((a === 20 && u.moved) || (a === 17 && kind(s, e) === 2) || (a === 35 && ship))
  const brace = b === 27 && d === 1 && e.hp === hp(e)
  const total = (rows) => rows.reduce((sum, r) => sum + r[1], 0)
  return { additions, defences, attack: total(additions), protection: total(defences), safe, brace }
}

function relief(s, p) {
  const w = W(s),
    all = army(s, p),
    healers = all.filter((v) => kind(s, v) === 8 || [44, 46, 49].includes(skill(s, v)))
  const gates = mine(s, p).flatMap((t) => district(s, t, 3))
  return all.map((u) => {
    const k = skill(s, u),
      t = town(s, u.at)
    let aid = 0,
      source = null
    for (const v of healers) {
      if (u === v) continue
      const d = w.dist(v.at, u.at),
        h = skill(s, v)
      if (d > 2) continue
      let n = kind(s, v) === 8 && d === 1 ? (h === 8 ? 4 : 2) : 0
      if (h === 38 && u.boat) n = 3
      if (h === 48 && d === 2 && !u.boat) n = has(s, p, 34) ? 2 : 1
      if (d === 1) {
        if (h === 44 && !u.boat && ([1, 3].includes(w.map[v.at]) || native(s, v))) n = 2
        if ((h === 46 && (u.boat || kind(s, u) === 6)) || (h === 49 && !u.boat)) n = 3
      }
      if (n > aid) {
        aid = n
        source = v
      }
    }
    const ward = k === 41 && t?.p === p ? Math.min(maxwall(t) - t.wall, has(s, p, 33) ? 2 : 1) : 0
    const self = spec(s, u) === 4 ? 2 : 0,
      gate = gates.some((i) => w.dist(i, u.at) <= 2) ? 2 : 0
    return { u, aid, source, self, gate, ward, t, amount: Math.min(hp(u) - u.hp, self + aid + gate) }
  })
}

function fight(s, u, i) {
  const w = W(s),
    p = u.p,
    e = unit(s, i),
    t = town(s, i),
    role = kind(s, u),
    sea = !!u.boat,
    d = w.dist(u.at, i),
    ranged = !melee(role)
  if (peaceful(s, p, e?.p ?? t?.p)) return
  if (role === 6 && u.moved && !has(s, p, 37) && skill(s, u) !== 16) return
  if (!d || d > reach(s, u) || (e ? e.p === p : !t || t.p === p || t.p === -1)) return
  // A headland shields the walls, not the field army. Long guns can fire over it.
  if (
    !e &&
    sea &&
    s.style === 'dominion' &&
    !w.near[i].some((j) => water(w.map[j])) &&
    !(role === 9 && has(s, p, 36))
  )
    return
  const clear = (x, steps) =>
    steps === 1 || w.near[x].some((k) => w.dist(k, i) === steps - 1 && w.map[k] !== 2 && clear(k, steps - 1))
  if (!clear(u.at, d) && !(skill(s, u) === 19 && !u.moved)) return
  const k = w.map[u.at],
    b = w.map[i],
    victim = e ? kind(s, e) : -1,
    allies = formation(s, u)
  const hp0 = e ? e.hp : t.wall,
    ground = e
      ? Math.max(
          b === 2 ? 2 : [1, 7].includes(b) || t?.p === e.p ? 1 : 0,
          s.works[i]?.project === 2 && town(s, s.works[i].town)?.p === e.p ? 2 : 0
        )
      : 0
  const skillHit = clashSkills(s, u, i, e, t, d, ground)
  const cover = ground + skillHit.protection + Number(victim === 5 && [7, 2].includes(b) && role === 1)
  const support =
    !e &&
    !ranged &&
    army(s, p).some((v) => v.boat && w.dist(v.at, i) <= 2 && (has(s, p, 13) || (v.r === 9 && has(s, p, 32))))
  const fire = role === 2 && e?.boat && has(s, p, 15) && skill(s, e) !== 29
  const ambush = role === 2 && has(s, p, 19) && [1, 2].includes(k)
  const flank =
    role === 2 &&
    e &&
    has(s, p, 39) &&
    army(s, p).some((v) => v !== u && v.patrol == null && w.dist(v.at, i) === 1)
  const forge =
    role === 1 && has(s, p, 9)
      ? e
        ? Number(![1, 2, 7].includes(b))
        : !u.moved || allies || support
          ? 3
          : 0
      : 0

  const counter =
    role === 2 && victim === 1 && !e.boat
      ? 2
      : role === 5 && [0, 7].includes(victim)
        ? 3
        : [0, 7].includes(role) && [2, 6].includes(victim)
          ? 2
          : role === 9 && (!e || e.boat)
            ? 2
            : role === 6 && !e
              ? 4
              : role === 7 && ((has(s, p, 35) && [2, 7].includes(k)) || (has(s, p, 19) && k === 1))
                ? 2
                : 0
  const special = sig(s, u)
    ? (role === 1 && !e) || (role === 6 && !e) || (role === 9 && (!e || e.boat))
      ? 2
      : role === 2 || role === 3 || (role === 7 && e)
        ? 1
        : 0
    : 0
  const assault =
    s.style === 'dominion' &&
    !e &&
    !ranged &&
    w.near[i].some((j) => {
      const ally = unit(s, j)
      return ally && ally !== u && ally.patrol == null && ally.p === p && !ally.boat && melee(ally.r)
    })
  const isolated =
    s.style === 'dominion' &&
    [0, 7].includes(role) &&
    has(s, p, 19) &&
    !w.near[i].some((j) => unit(s, j)?.p === (e || t).p)
  const power =
    skillHit.attack +
    2 * Number(isolated) +
    2 * Number(assault) +
    roles[role][3] +
    2 * (u.might || 0) +
    counter +
    special +
    forge +
    Number(role === 3 && has(s, p, 8)) +
    Number((role === 5 && allies && has(s, p, 37)) || (role === 3 && !!e?.boat && has(s, p, 36))) +
    2 * (Number(ambush) + Number(support || !!fire) + Number(!!flank))
  const breach =
    !e &&
    (ranged || (role === 1 && u.moved && u.prev != null && w.dist(u.at, u.prev) > 1 && !allies && !support))
  const strength = !e ? watchPower(s, t) : 0
  const bypass = strength > 0 && (role === 6 || assault)
  const rawHit = power - cover - (e?.ward || 0),
    ceiling = hp0 - Number(breach)
  const raw = Math.min(ceiling, Math.max(1, rawHit - (bypass ? 0 : strength)))
  const saved = skillHit.brace && raw === hp0,
    hit = raw - Number(saved)
  const tower = Math.min(ceiling, Math.max(1, rawHit)) - raw
  if (hit <= 0) return
  const kill = hp0 === hit
  const back = Math.min(
    u.hp,
    kill || d > 1 || skillHit.safe
      ? 0
      : e
        ? sentinel(s, e)
          ? 4
          : victim === 1
            ? sig(s, e)
              ? 4
              : 2
            : victim === 5
              ? sig(s, e)
                ? 4
                : 2
              : 1
        : t.perk === 1
          ? 2
          : 1
  )
  const wave = sea && has(s, p, 20),
    splashPower = (wave && sig(s, u)) || (role === 2 && has(s, p, 23)) ? 2 : 1
  const splash =
    wave || (role === 2 && sig(s, u))
      ? w.near[i].filter((j) => {
          const foe = unit(s, j)
          return foe && foe.p !== p && !peaceful(s, p, foe.p) && foe.hp > 1 && sight(s, p).has(j)
        })
      : []
  const heal = kill && e && [1, 5].includes(role) && allies && has(s, p, 17) ? Math.min(hp(u) - u.hp, 2) : 0
  const haul = kill && e?.boat && skill(s, u) === 33
  return act('hit', u.at, i, 0, no, {
    ...(haul ? { haul: true } : {}),
    ...(saved ? { saved: true } : {}),
    ...(skillHit.additions.length ? { bonuses: skillHit.additions } : {}),
    ...(skillHit.defences.length ? { shields: skillHit.defences } : {}),
    ...(tower ? { tower } : bypass ? { bypass: true } : {}),
    isolated,
    assault,
    prize: !!(kill && e?.boat && sea && has(s, p, 28)),
    counter,
    forge,
    flank: !!flank,
    support,
    ambush,
    heal,
    splashPower,
    fire: !!fire,
    splash,
    hit,
    kill,
    hp0,
    back,
    left: u.hp - back + heal,
    cover,
    wall: !e,
    advance:
      kill &&
      !ranged &&
      !water(w.map[i]) &&
      (w.map[i] !== 2 || clan(s, p) === 1 || has(s, p, 5)) &&
      (!e || !t || t.p === -1 || t.p === p),
  })
}
module.exports = { fight, relief, beaches }
