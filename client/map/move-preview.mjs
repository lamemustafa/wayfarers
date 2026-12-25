import { harvestWait } from '../orders/readiness.mjs'
import { G, S, planning } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, cost, costText } from '../ui/components.mjs'
import { active, over } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { show } from '../ui/dialogs.mjs'
import { growthNote } from '../settlements/benefits.mjs'
import { lampState } from '../objectives/lights.mjs'
import { landingDesk } from '../navy/landing.mjs'
import { explain, label, siteGain } from '../orders/labels.mjs'
import { catalog } from './terrain.mjs'

/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
export function bindMapMovePreview(ports) {
  ;({ Guide } = ports)
}

// Transient help belongs to the selection. It is never a saved order.

function obstruction(u, i) {
  const d = session.world.dist(u.at, i),
    sight = G.sight(session.game, session.player),
    here = sight.has(i),
    k = session.world.map[i]
  const e = here && G.unit(session.game, i),
    t = here && G.town(session.game, i)
  const hostile = e ? e.p !== session.player : t && t.p >= 0 && t.p !== session.player
  if (u.done)
    return u.born === session.game.round ? 'New recruit · ready next turn' : 'Already acted · ready next turn'
  if (hostile) {
    if (u.fast) return 'Long move used your attack'
    if (
      u.r === 6 &&
      !u.boat &&
      u.moved &&
      !G.has(session.game, session.player, 37) &&
      G.skill(session.game, u) !== 16
    )
      return 'Cannot shoot after moving'
    if (
      !e &&
      u.boat &&
      session.game.style === 'dominion' &&
      !session.world.near[i].some((j) => S.water(session.world.map[j])) &&
      !(u.r === 9 && G.has(session.game, session.player, 36))
    )
      return 'Inland wall · land troops first'
    const n = G.reach(session.game, u)
    if (d > n) return d + ' tiles away · attack range ' + n
    return 'No clear attack from here'
  }
  if (u.moved)
    return u.fast
      ? 'Long move · no second move'
      : v.opts.some((a) => a.k === 'hit')
        ? 'Already moved · can still attack'
        : v.opts.some((a) => a.k !== 'promote' && G.afford(session.game, a))
          ? 'Already moved · action left'
          : 'Already moved · wait a turn'
  if (!here) return 'Out of sight · explore closer first'
  if (e) return 'Occupied by ' + G.title(session.game, e)
  if (u.r === 9 && !S.water(k)) return 'Galleys must stay on water'
  if (k === 2 && G.clan(session.game, session.player) !== 1 && !G.has(session.game, session.player, 5))
    return 'Learn Passes to climb peaks'
  if (S.water(k) && !G.isShip(session.game, u) && G.port(session.game, i)?.p !== session.player) {
    const board =
      !G.port(session.game, i) &&
      G.has(session.game, session.player, 4) &&
      (u.voyager || (G.has(session.game, session.player, 19) && [0, 7].includes(u.r)))
    if (!board && k === 4) return 'Board at a friendly port first'
    if (!board && k === 5 && !G.has(session.game, session.player, 0)) return 'Learn Sails to wade here'
  }
  const base = G.speed(session.game, u)
  const max = base + Math.max(G.tailwind(session.game, u) ? 2 : 0, G.roads(session.game, u).size ? 1 : 0)
  if (d > max) return d + ' tiles away · can move ' + max
  return 'Path blocked · try a marked tile'
}
function exposure(i) {
  // No future state or hidden unit is consulted. This is a distance check,
  // never a forecast of an enemy order. Cover is the basic terrain value.
  const view = G.sight(session.game, session.player),
    k = session.world.map[i],
    cover = k === 2 ? 2 : [1, 7].includes(k) ? 1 : 0
  const rivals = session.game.units.filter(
    (e) => view.has(e.at) && e.p !== session.player && !G.peaceful(session.game, session.player, e.p)
  )
  const close = rivals.filter((e) => session.world.dist(i, e.at) <= G.reach(session.game, e)).length
  const danger = close
    ? 'Inside the current attack range of ' + close + (close === 1 ? ' visible rival.' : ' visible rivals.')
    : rivals.length
      ? 'Outside visible attack ranges right now.'
      : 'No rivals in sight.'
  return (
    '<div class="shoreRead"><b>' +
    S.biomes[k] +
    ' · ' +
    (cover ? 'terrain blocks ' + cover + ' damage' : 'no protection from terrain') +
    '</b><br>' +
    danger +
    ' <span>Rivals can move. Fog hides crews.</span></div>'
  )
}
function preview(i) {
  const u = active(),
    visible = G.sight(session.game, session.player).has(i),
    known = session.game.sides[session.player].seen[i],
    k = session.world.map[i],
    t = session.game.sides[session.player].reports[i],
    e = visible && G.unit(session.game, i)
  if (G.lamp(session.game, i) && (!known || !visible)) {
    toast(G.lamp(session.game, i).name + ' · ' + lampState(G.lamp(session.game, i)))
    return
  }
  if (!known) {
    toast('Uncharted · move closer')
    return
  }
  if (!u || u.p !== session.player || v.mode !== 'unit' || over()) {
    toast(t?.name || S.biomes[k])
    return
  }
  if (i === u.at) {
    catalog()
    return
  }
  const a = v.opts.find((a) => a.j === i && (a.k === 'go' || a.k === 'hit'))
  if (a?.k === 'hit') {
    return Tactics.open('attack', i)
  }
  if (!a) {
    const why = obstruction(u, i)
    show(
      'route',
      G.lamp(session.game, i)?.name || t?.name || S.biomes[k],
      '<p>' +
        why +
        '</p>' +
        btn('close', 'Back to ' + G.title(session.game, u), 'wide main') +
        btn('legend', 'Movement key', 'wide')
    )
    return
  }
  if (a.land && session.game.style === 'dominion') {
    landingDesk(a.j)
    return
  }
  const copy = JSON.parse(JSON.stringify(session.game))
  G.execute(copy, a)
  const actor = G.unit(copy, i),
    jobs = G.field(copy, actor).filter((x) => !['go', 'hit', 'promote'].includes(x.k))
  const more = jobs
    .map((x) => {
      const work = x.k === 'build' || x.k === 'upgrade'
      const change = work
        ? siteGain(x, copy) + ' from next turn' + growthNote(x)
        : x.k === 'gather'
          ? 'Once, right away' + growthNote(x)
          : explain(x)
      return (
        '<div class="row"><strong>' +
        label(x, true) +
        '<small class="sub">' +
        change +
        '</small></strong><b class="hirePrice">' +
        (costText(x) ? 'Pay ' + costText(x) : work ? 'Free' : '') +
        '</b></div>'
      )
    })
    .join('')
  const delta =
    session.game.style === 'dominion'
      ? 0
      : G.points(copy, session.player) - G.points(session.game, session.player)
  const targets = G.field(copy, actor).filter(
    (x) => x.k === 'hit' && G.sight(session.game, session.player).has(x.j)
  ).length
  const after = actor.done
    ? 'This move ends this crew’s turn.'
    : actor.fast
      ? jobs.some((x) => x.k === 'gather')
        ? 'Only gathering is available after this move.'
        : harvestWait(copy, actor) || 'No work or attack until next turn.'
      : targets
        ? 'Tap Attack to strike once' + (jobs.length ? ' or choose one job below' : '') + '.'
        : jobs.length
          ? 'Choose one job after moving.'
          : 'No work or visible target here. A hidden rival may come into view.'
  show(
    'route',
    G.lamp(session.game, i)?.name || t?.name || S.biomes[k],
    `<p><b>${a.path.length} step${a.path.length > 1 ? 's' : ''}</b> · ${a.road ? '<b>Road from ' + G.town(session.game, a.via).name + '</b> · first step free · ' + (a.stop ? 'action spent' : 'keep your action') : a.guided ? 'Kite march · ends this turn' : a.special >= 0 ? G.ascents[a.special][0] + ' · keep your action' : a.homeStride ? 'Home terrain · keep your action' : a.path.length === 1 || a.stride ? 'Keep your action' : a.pilot ? 'Pilot · gather on landing' : jobs.length ? 'Long sail · fish only' : 'Action spent'}${a.land ? ' · land as ' + G.title(copy, actor) : a.board ? ' · board cutter' : ''}</p><p class="afterMove">${after}</p>${Guide.previewLine(a, copy)}${exposure(i)}${delta ? '<p class="impact">' + (delta > 0 ? '+' : '') + delta + ' renown' + (delta < 0 ? ' · leaving a Sunstone' : ' · occupying a Sunstone') + '</p>' : ''}${more}${!more && t?.p === -1 && actor.r !== 2 ? '<p>Settle next turn for ' + cost(G.fare(copy, session.player, actor)) + '</p>' : ''}` +
      btn('previewGo:' + i, 'Move here', 'wide main') +
      btn('close', 'Back', 'wide') +
      (planning && session.room ? Guide.routeButton() : '')
  )
}

export { obstruction, preview }
