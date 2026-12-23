import { Civic } from '../settlements/models.mjs'

import Game from '../../server/app/round.cjs'

/* Local customs. A view over existing civic growth, discoveries and site benefits.
   Hidden opponents' dictionaries, research and delivery ledgers are never read. */
const Kin = (() => {
  const G = Game
  const C = Civic
  const homes = [
    {
      place: 'The reef towns',
      animal: 'reed pony',
      craft: 4,
      job: 'Reef pilots',
      kit: 'folding sail',
      ground: 'shoal',
      story:
        'Iri stole the admiral’s ferry to save a village. When the tide turned, every boat in the bay flew her red sail.',
      verses: [
        'Iri sewed the ferry sail into the first roof.',
        'At dusk, the mast on the roof guides the last boat home.',
        'Pilots hang a spare sail in every doorway.',
        'At night, the ferry answers the tower with two lights.',
      ],
      choice: 'Take food from a shoal or build a port there. Its builder becomes a Cutter.',
      lesson:
        'Sail 2+ tiles to a fresh shoal and still fish. Crews that sailed before can board again away from ports.',
      active: 'With Nets, new land soldiers can step from shore into empty water away from ports.',
    },
    {
      place: 'The winter pass',
      animal: 'ibex',
      craft: 5,
      job: 'Winter watch',
      kit: 'skis and lantern',
      ground: 'peak or foothill',
      story:
        'Bryn’s family keeps the last hearth on the mountain road. Every winter a new household lends a keeper, even the royal house.',
      verses: [
        'Bryn carried one live coal over the pass.',
        'A stone hearth now warms strangers as well as kin.',
        'Bryn’s fire lights a chain of winter lodges.',
        'Even in a whiteout, the next keeper can find the pass.',
      ],
      choice:
        'Take ore now, or open a mine or quarry. The first working one per town also pays 1 Insight each turn.',
      lesson: 'Guards move two tiles. Cross a ridge and still act.',
      active: 'New land soldiers start with 1 extra battle XP.',
    },
    {
      place: 'The pear terraces',
      animal: 'orchard mule',
      craft: 6,
      job: 'Pear caravans',
      kit: 'striped panniers',
      ground: 'meadow or orchard',
      story:
        'Dara cut a branch from the king’s last pear tree. A hundred cuttings left the palace that night, each wrapped in a wet sleeve.',
      verses: [
        'Dara planted the first cutting by the kitchen door.',
        'The first fruit goes to the next village as seed.',
        'Fresh loaves travel farther than the ripe pears ever could.',
        'The bell rings once for every garden the cuttings reached.',
      ],
      choice: 'A meadow or orchard gives 2 extra Food now. A farm or fruit stand feeds the town every turn.',
      lesson: 'Stewards move two tiles. Towns with a working crop save 1 Log per land soldier.',
      active: 'New land soldiers cost 1 less Food here.',
    },
    {
      place: 'The canopy road',
      animal: 'forest stag',
      craft: 27,
      job: 'Canopy couriers',
      kit: 'feathered letter case',
      ground: 'grove',
      story:
        'When the causeway sank, Yen climbed into the canopy with a bag of letters. Her daughters still run the mail above the flood.',
      verses: [
        'Yen tied a dry pouch to the highest branch.',
        'The first letter across the rope walk was a birth notice.',
        'The first letters to cross the valley all arrive dry.',
        'A line of lanterns carries the news through the night.',
      ],
      choice:
        'Take 2 extra Logs from a grove, or build a yard. The first working yard per town also sends 1 Food each turn.',
      lesson: 'Train Runners to scout four tiles and strike after two steps.',
      active: 'New land soldiers get 1 extra step on their first active turn.',
    },
  ]
  const study = (s, c) => (c === 3 && s.style !== 'dominion' ? 7 : homes[c].craft)
  function clothes(c, k, e, l, m) {
    const i = k === 0 ? c : k === 4 ? 4 + c : -1
    if (m && i >= 0)
      return e
        ? 'honours' + (i + (l >= 2 ? 8 : 0))
        : l > 0
          ? 'guilds' + (i + (l >= 2 ? 8 : 0))
          : 'journeys' + i
    if (!l && !e && [0, 4, 1, 2].includes(k)) return 'roots' + ([0, 4, 1, 2].indexOf(k) * 4 + c)
    return C.attire(c, k, e, l)
  }
  function site(s, t) {
    const c = G.clan(s, t.p),
      w = G.W(s)
    if (!c) return t.port >= 0 ? t.port : null
    return (
      t.plots.find(
        (i) =>
          [[], [2, 7], [0, 3], [1]][c].includes(w.map[i]) &&
          s.works[i]?.town === t.at &&
          s.works[i].level &&
          s.works[i].project == null
      ) ?? null
    )
  }
  function path(s, t) {
    const c = G.clan(s, t.p),
      h = homes[c],
      j = study(s, c),
      trained = G.has(s, t.p, j),
      job = G.cityGift(s, t),
      built = site(s, t),
      age = t.lvl
    const [gift, work] = G.legacies[c],
      line = h.verses[age]
    const need =
      built == null
        ? 'Build a ' + work.toLowerCase() + ' on a ' + h.ground
        : age < 2
          ? 'Grow ' + t.name + ' to 7'
          : 'Restore delivery from the ' + work.toLowerCase()
    return { c, j, trained, age, line, h, gift, built, work, job, need }
  }
  // Count only ongoing plot deliveries. The growth award and research tax are shown separately.
  function output(s, a) {
    const town = G.town(s, a.town)
    const next = {
      ...s,
      works: { ...s.works, [a.i]: { level: a.v, town: a.town } },
      towns: s.towns.map((t) =>
        t === town && !t.plots.includes(a.i) ? { ...t, plots: t.plots.concat(a.i) } : t
      ),
    }
    const diff = [0, 0, 0, 0]
    for (const state of [s, next])
      for (const row of G.ledger(state, s.turn).out)
        if (row.town === a.town) diff[row.stock] += (state === s ? -1 : 1) * row.n
    return diff
  }
  // A single example, never an order queue. Only consider visible paths. Compare
  // against the same army without this discovery so roads and free stride bonuses
  // cannot masquerade as the benefit of learning it.
  function offer(s, parked = []) {
    const p = s.turn,
      c = G.clan(s, p),
      j = study(s, c),
      k = [3, 1, 4, j === 27 ? 7 : 2][c]
    if (!G.has(s, p, j) || s.winner !== null) return null
    const sight = G.sight(s, p),
      w = G.W(s),
      role = G.roles[k][0],
      tech = G.tech[j][0]
    const none = (reason) => ({ j, k, role, tech, reason })
    const before = {
      ...s,
      sides: s.sides.map((h, q) => (q !== p ? h : { ...h, learned: h.learned & ~(1 << j) })),
    }
    const option = (a, extra = {}) => ({ j, k, role, tech, a, ...extra })
    if (c === 3) {
      const candidates = G.mine(s, p)
        .filter((t) => sight.has(t.at))
        .flatMap((t) => G.city(s, t))
        .filter((a) => a.k === 'train' && a.v === k && sight.has(a.j))
      const yes = candidates.find((a) => G.legal(s, a))
      if (yes) return option(yes)
      if (candidates.length) {
        const cost = candidates[0].cost,
          bank = s.sides[p].stock
        const need = cost
          .map((n, i) => (n > bank[i] ? n - bank[i] + ' ' + ['Food', 'Logs', 'Ore', 'Insight'][i] : ''))
          .filter(Boolean)
        return none('Short ' + need.join(' + '))
      }
      if (G.regular(s, p) >= G.cap(s, p)) return none('No free beds')
      if (s.style === 'dominion' && !s.sides[p].draft && G.regular(s, p) && !G.vacancies(s.sides[p]))
        return none('No recruits left')
      return none('No open training site')
    }
    const crews = G.army(s, p).filter((u) => u.patrol == null && G.kind(s, u) === k)
    if (!crews.length) return none('No ' + role + ' in the field')
    const ready = crews.filter((u) => !u.done && !parked.includes(u.id))
    if (!ready.length)
      return none(crews.every((u) => u.done) ? role + ' already acted' : role + ' on standby')
    let best = null,
      score = -Infinity
    for (const u of ready) {
      const orders = G.field(s, u),
        old = G.field(before, u)
      if (!c && u.fast) {
        const fish = orders.find((a) => a.k === 'gather' && a.tile === 5 && G.legal(s, a))
        if (fish && !old.some((a) => a.k === 'gather')) return option(fish, { fish: fish.amount })
      }
      if (u.moved) continue
      const reached = new Set(old.filter((a) => a.k === 'go').map((a) => a.j))
      for (const a of orders) {
        if (a.k !== 'go' || a.guided || a.path.length < 2 || !a.path.every((i) => sight.has(i))) continue
        if (c === 0) {
          if (a.stop || a.land || !a.wet || w.map[a.j] !== 5) continue
          if (old.some((m) => m.k === 'go' && m.j === a.j && !m.stop)) continue
          // Nets permits fishing after a long sail only on a yielding shoal.
          const z = JSON.parse(JSON.stringify(s))
          if (!G.execute(z, a) || z.winner !== null) continue
          const fish = G.field(z, G.unit(z, a.j)).find(
            (o) => o.k === 'gather' && o.tile === 5 && G.legal(z, o)
          )
          if (!fish) continue
          const value = fish.amount * 10 - a.path.length
          if (value > score) {
            best = option(a, { fish: fish.amount })
            score = value
          }
        } else {
          if (a.board || a.wet || a.path.length !== 2 || reached.has(a.j)) continue
          const value =
            (a.homeStride ? 8 : a.stop ? 0 : 5) +
            (G.town(s, a.j)?.p === -1 ? 3 : 0) +
            (w.map[a.j] === 3 ? 1 : 0)
          if (value > score) {
            best = option(a)
            score = value
          }
        }
      }
    }
    if (best && G.legal(s, best.a)) return best
    if (ready.every((u) => u.moved)) return none(role + ' already moved')
    return none(c ? 'No new 2-step route' : 'No distant fishing spot')
  }

  return { homes, study, clothes, path, output, offer }
})()

export { Kin }
