const { ascents, tech } = require('./catalog.cjs')
const { has, mine, unit, kind, loc } = require('./pieces.cjs')
const { W } = require('./geography.cjs')
const { onDuty, price } = require('./settlements.cjs')
const { evolved } = require('./skills.cjs')
const { act } = require('./actions.cjs')
function tuition(s, p, k) {
  const base = ascents[k][2].slice()
  if ((k === 1 && has(s, p, 21)) || (k === 2 && has(s, p, 23))) base[2] = 0
  if (k === 4 && has(s, p, 22)) base[0] = base[1] = 0
  return base
}

const oath = (s, p) => [16, 17, 18, 19].find((j) => has(s, p, j))

const chartered = (s, p) => mine(s, p).some((t) => t.lvl >= 1)

const crop = (s, t) =>
  t.plots.some((i) => s.works[i]?.town === t.at && [0, 3].includes(W(s).map[i]) && onDuty(s, t, i))

const supplied = (s, t) => s.style === 'dominion' && t?.p >= 0 && has(s, t.p, 6) && crop(s, t)

const harvest = (s, p) =>
  has(s, p, 22) &&
  mine(s, p).some((t) =>
    t.plots.some(
      (i) => s.works[i]?.level === 2 && [0, 3].includes(W(s).map[i]) && (!unit(s, i) || unit(s, i).p === p)
    )
  )

function evolution(s, u, line = 0) {
  if (line && s.style !== 'dominion') return
  const k = kind(s, u) + 10 * line,
    [name, requires, cost, desc] = ascents[k],
    t = loc(s, u.p, u.at)
  if (evolved(s, u) || u.done || u.fast || !t || !requires.every((i) => has(s, u.p, i))) return
  return act('evolve', u.at, u.at, k, tuition(s, u.p, k), { town: t.at })
}

const choices = (s, p = s.turn) =>
  s.chart?.options && p === s.turn
    ? s.chart.options.study
    : tech.flatMap((t, j) =>
        (j >= 16 && (s.style !== 'dominion' || (j < 20 && (oath(s, p) != null || !chartered(s, p))))) ||
        has(s, p, j) ||
        s.sides[p].study ||
        !t[2].every((x) => has(s, p, x))
          ? []
          : [act('study', -1, -1, j, [0, 0, 0, price(s, p, j)])]
      )
module.exports = { evolution, supplied, choices, harvest, crop, tuition, oath, chartered }
