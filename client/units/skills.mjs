import { Fieldbook } from '../people/fieldbook.mjs'
import { G, S } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { army } from '../runtime/selectors.mjs'
import { portPrice } from '../navy/ports.mjs'

// Compare only the current ground, current research and known allies.
// End-of-turn help is capped by actual injuries. Moving changes the estimate.
function calling(k) {
  const special = G.customs[k],
    cl = G.clan(session.game, session.player)
  if ([10, 12, 15, 22, 30, 44, 45].includes(k))
    return '<div class="customLine"><b>' + G.peoples[cl][0] + ' home ground</b> ' + G.homeNames[cl] + '</div>'
  return special && special[0] === cl
    ? '<div class="customLine"><b>' +
        special[1] +
        '</b> ' +
        (k === 25 ? 'On a peak or hill, also protect friends from Guards.' : special[2]) +
        '</div>'
    : ''
}
function drillBenefit(u, k) {
  const spec = Math.floor(k / 10)
  if (!u || (G.evolved(session.game, u) && G.skill(session.game, u) !== k)) return ''
  const trained = G.skill(session.game, u) === k
  const v0 = trained ? u : u.boat ? { ...u, storm: true, deckPath: spec } : { ...u, evo: true, path: spec }
  const copy = trained
    ? session.game
    : { ...session.game, units: session.game.units.map((o) => (o === u ? v0 : o)) }
  const delta = [],
    before = G.speed(session.game, u),
    after = G.speed(copy, v0),
    sight = G.reach(session.game, u),
    range = G.reach(copy, v0)
  const at = u.at,
    tile = session.world.map[at],
    high = G.high(tile),
    coast = G.shore(session.world, at),
    home = G.native(session.game, u)
  const near = army().filter((x) => x !== u && x.patrol == null && session.world.dist(at, x.at) === 1)
  const post = G.town(session.game, at),
    own = post?.p === session.player
  if (after > before) delta.push('Move ' + before + ' → ' + after)
  if (range > sight) delta.push('Range ' + sight + ' → ' + range)
  if (G.hp(v0) > G.hp(u)) delta.push('Max HP ' + G.hp(u) + ' → ' + G.hp(v0))
  if (k === 8 && !trained) delta.push('Healing 2 → 4')
  if (k === 4 && !trained) delta.push('Repair 5 → 8')
  if (k === 12)
    delta.push(
      high || home
        ? u.moved
          ? 'Hold here until next turn'
          : 'Firing position'
        : 'Find high ground or ' + G.homeNames[G.clan(session.game, session.player)]
    )
  if (
    k === 13 &&
    G.clan(session.game, session.player) === 0 &&
    G.port(session.game, at)?.p === session.player
  )
    delta.push('At your port · 3 steps + fire')
  if (k === 14) {
    const t = G.loc(session.game, session.player, at)
    if (t && t.lvl < 3) {
      const visible = G.sight(session.game, session.player)
      const known = session.world
        .disk(t.at, G.range(t))
        .filter(
          (i) =>
            visible.has(i) &&
            G.loc(session.game, session.player, i)?.at === t.at &&
            !session.game.stamps[i] &&
            !G.town(session.game, i) &&
            !G.port(session.game, i) &&
            !session.game.works[i] &&
            S.good[session.world.map[i]] >= 0 &&
            !t.types.includes(session.world.map[i])
        )
      const types = [...new Set(known.map((i) => S.biomes[session.world.map[i]]))]
      if (types.length) delta.push(t.name + ' · new harvests from ' + types.join(', '))
    }
  }
  if (k === 18 && trained) delta.push(near.filter((x) => !x.boat).length + ' land allies in reach')
  if (k === 18 && !trained) {
    const n = near.filter((x) => !x.boat && !x.done && !x.moved && !G.signalMarch(session.game, x)).length
    delta.push(
      n ? n + (n === 1 ? ' crew gains' : ' crews gain') + ' a step here' : 'Stand beside a ready ally'
    )
  }
  if (k === 21 && own) delta.push('Close cover here')
  if (k === 22)
    delta.push(
      home || G.town(session.game, session.game.works[at]?.town)?.p === session.player
        ? 'Protected here'
        : 'No cover bonus here'
    )
  if (k === 24)
    delta.push(
      own
        ? post.wall === G.maxwall(post)
          ? 'Wall full · nothing to repair'
          : 'Here you can fix ' + Math.min(5, G.maxwall(post) - post.wall) + ' wall points'
        : 'Move into one of your towns'
    )
  if (k === 25 && G.clan(session.game, session.player) === 1)
    delta.push(high ? 'Also protects against Guards' : 'Go uphill to protect friends from Guards')
  if (k === 27) delta.push(u.hp === G.hp(u) ? 'Full health · can survive' : 'Heal to full first')
  if (k === 29) delta.push(tile === 4 ? 'Deep water · hull protected' : 'Find deep water for ship cover')
  if (k === 31 && G.has(session.game, session.player, 32)) delta.push('Landing craft · 3 steps + act')
  if (k === 16 && G.has(session.game, session.player, 37)) delta.push('Mobile siege · 2 steps + fire')
  if (k === 30)
    delta.push(
      coast || home
        ? u.moved
          ? 'Raid bonus here'
          : 'You need a running start'
        : 'Move onto shore or home ground'
    )
  if (k === 34 && !trained) delta.push('Port ' + portPrice(null) + ' → 1 Log')
  if (k === 36 && !coast) delta.push('No range bonus inland')
  if (k === 40)
    delta.push(
      'Next settlement · ' +
        G.fare(session.game, session.player, v0)[0] +
        ' Food + ' +
        G.fare(session.game, session.player, v0)[1] +
        ' Logs'
    )
  if (k === 45 && G.sentinel(copy, v0)) delta.push('Lookout active here')
  if (k === 41 && !own) delta.push('Stand inside a settlement')
  if (k >= 40 || [8, 38].includes(k)) {
    const rows = G.relief(copy, session.player),
      self = rows.find((r) => r.u === v0)
    const base = trained
      ? null
      : new Map(G.relief(session.game, session.player).map((r) => [r.u.id, r.amount]))
    const extra = rows
      .filter((r) => r.source === v0)
      .reduce((n, r) => n + Math.max(0, r.amount - (base?.get(r.u.id) ?? r.self + r.gate)), 0)
    if (extra) delta.push('Stay here · +' + extra + ' HP if allies act')
    if (self?.ward) delta.push('Hold here · +' + self.ward + ' wall')
    if (self?.self && self.amount) delta.push('You recover ' + self.amount + ' HP if you act here')
  }
  const ex = Fieldbook.compare(session.game, u, k)
  if (ex) {
    const target = G.unit(session.game, ex.target),
      name = target ? G.title(session.game, target) : G.town(session.game, ex.target).name
    delta.push(
      'Same position vs ' +
        name +
        ' (' +
        ex.hp +
        (target ? ' HP' : ' wall') +
        ') · damage ' +
        ex.old +
        ' → ' +
        ex.hit +
        (ex.was !== ex.back ? ' · return hit ' + ex.was + ' → ' + ex.back : '')
    )
  }
  return delta.length ? '<div class="drillResult">' + delta.join(' · ') + '</div>' : ''
}
function playTip(k, open = false) {
  return (
    '<details class="playTip"' +
    (open ? ' open' : '') +
    '><summary>How to use ' +
    G.ascents[k][0] +
    '</summary><p>' +
    (k === 24
      ? 'Move to the town. If its wall is damaged, tap Repair. You spend this turn’s action. The number on the shield belongs to the town.'
      : Fieldbook.plays[k]) +
    '</p><p class="trailText">Research · ' +
    G.ascents[k][1]
      .map((j) => G.tech[j][0] + (G.has(session.game, session.player, j) ? ' ✓' : ''))
      .join(' + ') +
    '</p></details>'
  )
}

export { calling, drillBenefit, playTip }
