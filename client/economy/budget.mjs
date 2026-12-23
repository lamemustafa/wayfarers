import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { names } from '../ui/components.mjs'
import { short } from './shortage.mjs'

const material = (xs) =>
  xs
    .map((v, j) => (v ? v + ' ' + names[j].toLowerCase() : ''))
    .filter(Boolean)
    .join(', ')
function funds(a) {
  return material(a.cost) || 'Free'
}
function missingTip(a) {
  const h = session.game.sides[session.player],
    need = a.cost.findIndex((n, k) => n > h.stock[k])
  if (need < 0) return ''
  const rate = G.income(session.game, session.player)[need],
    wait = rate && Math.ceil((a.cost[need] - h.stock[need]) / rate)
  return (
    'Need ' +
    short(a) +
    '. ' +
    (rate
      ? 'At current income, ' +
        (wait === 1 ? 'next round.' : wait + ' rounds for ' + names[need].toLowerCase() + '.')
      : [
          'Gather on a meadow or orchard.',
          'Gather in a grove.',
          'Gather on a ridge or peak.',
          'Grow a Town for more insight.',
        ][need])
  )
}
function guidance() {
  if (G.wake(session.game))
    return (
      'Hold 3 lights and a City with a perk for two dusks. ' +
      G.working(session.game, session.player).length +
      '/3 lights · ' +
      (G.crowned(session.game, session.player)
        ? 'City ready'
        : G.cityBuilt(session.game, session.player)
          ? 'Choose a City perk'
          : 'Grow a City at 7') +
      '.'
    )
  if (session.game.style === 'crown')
    return (
      G.points(session.game, session.player) +
      '/' +
      session.world.goal +
      ' renown. Hold a Sunstone or rival capital too, for two round ends.'
    )
  if (session.game.style === 'season')
    return (
      G.points(session.game, session.player) +
      ' renown. Lead after round ' +
      session.game.limit +
      '. A Town is worth 2, a City 4.'
    )
  const reports = Object.values(session.game.sides[session.player].reports).filter(
    (t) => t.p === t.home && t.home >= 0 && t.p !== session.player && !session.game.sides[t.p].dead
  )
  return G.siege(session.game, G.town(session.game, session.world.homes[session.player]))
    ? 'Break the siege. Drive the rival away from your capital to recruit again.'
    : reports.length
      ? 'Capture the last wall point with a melee unit. Keep your own capital.'
      : 'Find the rival capitals and take them with land troops. Protect your own.'
}
function changeLine(before, after, p, a) {
  const items = [],
    delta = (x, y, k) => {
      if (x !== y) items.push(k + ' ' + x + ' → ' + y)
    }
  const spent = before.sides[p].stock,
    bank = after.sides[p].stock
  for (let i = 0; i < 4; i++) delta(spent[i], bank[i], names[i])
  const previous = G.income(before, p),
    gain = G.income(after, p)
  for (let i = 0; i < 4; i++) delta(previous[i], gain[i], names[i] + '/turn')
  if (a.k === 'repair' || a.k === 'perk')
    delta(G.town(before, a.i).wall, G.town(after, a.i).wall, G.town(after, a.i).name + ' wall')
  if (a.k === 'hit') {
    delta(a.hp0, a.hp0 - a.hit, a.wall ? 'Wall' : 'Target HP')
    delta(G.unit(before, a.i).hp, a.left, 'Your HP')
  }
  for (const t of G.mine(after, p)) {
    const was = G.town(before, t.at)
    if (!was || was.p !== p) {
      items.push(t.name + ' joined')
      continue
    }
    if (was.lvl < t.lvl) items.push(t.name + ' → ' + G.tiers[t.lvl])
    else delta(was.grow, t.grow, t.name + ' growth')
  }
  if (G.wake(after)) delta(G.working(before, p).length, G.working(after, p).length, 'Lights')
  if (after.style === 'dominion') delta(G.cap(before, p), G.cap(after, p), 'Army space')
  else delta(G.raceValue(before, p), G.raceValue(after, p), G.wake(after) ? 'Points' : 'Renown')
  return items
}

export { changeLine, funds, guidance, material, missingTip }
