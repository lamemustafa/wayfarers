const { wake, available, working, breeze } = require('./lights.cjs')
const { W } = require('./geography.cjs')
const { mine, unit, no } = require('./pieces.cjs')
const { claim } = require('./victory.cjs')
function flights(s, u) {
  if (!wake(s) || u.moved || u.done || u.boat || u.fast || !available(s, u)) return []
  const p = u.p,
    w = W(s),
    near = (i) => w.dist(i, u.at) <= 1
  if (!mine(s, p).some((t) => near(t.at)) && !working(s, p).some((t) => near(t.at))) return []
  const cross = s.sides[p].breakUsed
    ? []
    : s.lights
        .filter((t) => t.p >= 0 && t.p !== p && s.pending.includes(t.p) && claim(s, t.p) && !unit(s, t.at))
        .map((t) =>
          act('fly', u.at, t.at, t.at, breeze(s, p).length ? no : [2, 0, 0, 0], { name: t.name, raid: true })
        )
  return cross.concat(
    breeze(s, p)
      .filter((t) => t.flown !== s.round && !unit(s, t.at) && !near(t.at))
      .map((t) => act('fly', u.at, t.at, t.at, no, { name: t.name }))
  )
}

const afford = (s, a) => a && a.cost.every((v, i) => v <= s.sides[s.turn].stock[i])

const act = (k, i, j = i, v = 0, cost = no, x = {}) => ({ k, i, j, v, cost, ...x })
module.exports = { act, flights, afford }
