import { watchOption } from '../spectate/continuation.mjs'
import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { banner, btn, cost, folk, pic, teamPic } from '../ui/components.mjs'
import { active, army, over } from '../runtime/selectors.mjs'
import { gameTitle } from '../ui/notifications.mjs'
import { show } from '../ui/dialogs.mjs'
import { knownSide, liveRival } from './progress.mjs'
import { challenge } from '../setup/share.mjs'
import { explain, iconFor, label } from '../orders/labels.mjs'
import { options, orderKey } from '../orders/available.mjs'
import { canAct, watching } from '../runtime/mode.mjs'

// A tower's location is public. Only a live claim broadcasts open raid sites.
function hotSide() {
  return session.game.pending.find((p) => p !== session.player && G.claim(session.game, p))
}
function beKnown(b) {
  return b.p === session.player || over() || watching() || G.sight(session.game, session.player).has(b.at)
}
function flash(b) {
  return (
    b.p >= 0 &&
    b.p !== session.player &&
    session.game.pending.includes(b.p) &&
    G.claim(session.game, b.p) &&
    !G.unit(session.game, b.at)
  )
}
const lampArt = (b) => 'lights' + (beKnown(b) && b.p >= 0 ? b.kind * 4 + G.clan(session.game, b.p) : b.at % 4)
function lampState(b) {
  if (flash(b)) return 'Open to Skybreak'
  if (!beKnown(b)) return 'Scout to see the keeper'
  if (b.p < 0) return 'Stand here to relight'
  return (
    (b.p === session.player ? 'Your' : folk(b.p)[0]) +
    ' ' +
    (b.kind === 1 ? 'Hearth' : 'Skylift') +
    (G.lit(session.game, b, b.p) ? '' : ' · blocked')
  )
}
function lamps() {
  return [...session.game.lights]
    .sort(
      (a, b) =>
        Number(flash(b)) - Number(flash(a)) ||
        Number(a.p === session.player) - Number(b.p === session.player) ||
        session.world.dist(a.at, v.sel) - session.world.dist(b.at, v.sel)
    )
    .map((b) =>
      btn(
        'focus:' + b.at,
        pic(lampArt(b)) +
          '<strong>' +
          b.name +
          '<small class="sub">' +
          lampState(b) +
          '</small></strong><b>' +
          session.world.dist(b.at, v.sel) +
          ' hex</b>',
        'row chartJump'
      )
    )
    .join('')
}
function wakeGoal() {
  const count = G.working(session.game, session.player).length,
    regal = G.crowned(session.game, session.player),
    h = session.game.pending.includes(session.player) && G.claim(session.game, session.player),
    warn = hotSide() != null
  const opponent = liveRival()
  const text = over()
    ? gameTitle()
    : warn
      ? 'Break their hold!'
      : h
        ? 'Defend · 1 of 2'
        : G.claim(session.game, session.player)
          ? 'Hold at dusk'
          : regal
            ? 'Keep 3 lights'
            : G.cityBuilt(session.game, session.player)
              ? 'Choose City perk'
              : 'Grow a City'
  return (
    '<span class="raceLine"><small>R' +
    session.game.round +
    '/' +
    session.game.limit +
    '</small><b class="lit">' +
    ic('star', 17) +
    count +
    '/3</b>' +
    ic('crown', 16) +
    (regal ? '✓' : '○') +
    (opponent != null
      ? '<b class="rivalLight" style="color:' +
        folk(opponent)[3] +
        '">' +
        ic('guard', 14) +
        G.working(session.game, opponent).length +
        '</b>'
      : '') +
    '</span><span class="raceHint ' +
    (warn ? 'hot' : '') +
    '">' +
    text +
    '</span>'
  )
}
function compass() {
  if (!canAct()) return
  const hot = hotSide() != null
  const visible = G.sight(session.game, session.player)
  const risk = session.game.lights.find(
    (b) =>
      b.p === session.player &&
      G.lit(session.game, b, session.player) &&
      session.game.units.some(
        (u) => u.p !== session.player && visible.has(u.at) && session.world.dist(u.at, b.at) <= 2
      )
  )
  if (!hot && risk)
    return { i: risk.at, kind: 'sword', name: 'Defend', desc: risk.name + ' · visible rival within 2 tiles' }
  const target = session.game.lights
    .filter((b) => b.p !== session.player || !G.lit(session.game, b, session.player))
    .sort(
      (a, b) =>
        Number(flash(b)) - Number(flash(a)) ||
        session.world.dist(a.at, v.sel) - session.world.dist(b.at, v.sel)
    )[0]
  const city = G.mine(session.game, session.player).find((t) => t.lvl >= 2 && !t.perk)
  if (hot)
    return {
      kind: 'sword',
      name: 'Disrupt',
      desc: 'Find an open light',
      i: session.game.lights.find(flash)?.at ?? target?.at ?? v.sel,
    }
  if (city && !G.crowned(session.game, session.player))
    return {
      i: city.at,
      kind: 'crown',
      name: 'Crown',
      desc: 'Stand in ' + city.name + ' and choose Citadel or Academy',
    }
  if (G.claim(session.game, session.player))
    return {
      i: G.working(session.game, session.player).find((b) => !G.unit(session.game, b.at))?.at ?? v.sel,
      kind: 'guard',
      name: 'Defend',
      desc: 'Guard open towers to prevent a Skybreak',
    }
  if (target)
    return {
      i: target.at,
      kind: 'star',
      name: target.name,
      desc: 'Light ' + target.name + ' on foot · 2 logs or 1 ore',
    }
  return {
    i: session.world.homes[session.player],
    kind: 'town',
    name: 'Grow',
    desc: 'Gather on fresh ground to grow a City',
  }
}
function raids() {
  return army().flatMap((u) =>
    G.flights(session.game, u)
      .filter((a) => a.raid)
      .slice(0, 1)
      .map((a) => [u, a])
  )
}
function disrupt() {
  const options = raids(),
    b = session.game.lights.filter(flash)
  show(
    'break',
    'Break their hold',
    '<p>At dusk a rival can win. Leave them fewer than three lights or no crowned City. A fourth light protects against a single raid.</p>' +
      (session.game.sides[session.player].breakUsed
        ? '<p>You already used your Skybreak.</p>'
        : !b.length
          ? '<p>Every light is guarded. Attack a keeper, then land a crew.</p>'
          : '<p class="caption">One Skybreak per game. Fly a fresh crew from your town or light, or the land beside it. The landing cuts power immediately. Survive to relight it next turn.</p>' +
            (options.length
              ? options
                  .map(([u, a]) =>
                    btn(
                      'pickup:' + u.at,
                      pic(teamPic(u)) +
                        '<strong>' +
                        G.title(session.game, u) +
                        ' · ' +
                        u.hp +
                        ' HP<small class="sub">Pick a landing</small></strong>' +
                        (a.cost[0] ? cost(a.cost) : 'Free'),
                      'row'
                    )
                  )
                  .join('')
              : '<p>Keep a fresh land crew near a town or light. Save one crew for a landing.</p>')) +
      '<h3>Lights</h3>' +
      lamps()
  )
}
function flightDeck() {
  const u = active(),
    flights = options().filter((a) => a.k === 'fly')
  show(
    'flight',
    'Fly a ' + G.title(session.game, u),
    '<p class="caption">Landing ends this crew’s turn.</p>' +
      flights
        .map((a) =>
          btn(
            orderKey(a),
            pic(iconFor(a, u)) +
              '<strong>' +
              label(a) +
              '<small class="sub">' +
              explain(a) +
              '</small></strong>' +
              (a.cost[0] ? cost(a.cost) : '<b>Free</b>'),
            'row' + (G.afford(session.game, a) ? '' : ' need')
          )
        )
        .join('')
  )
}
function steer() {
  // Show one reversible first step. Score only legal movement and public landmarks.
  const u = active(),
    go = v.opts.filter((a) => a.k === 'go')
  if (!u || u.p !== session.player || !canAct()) return
  const target = session.signal?.i ?? v.sel
  const gain = (a) => session.world.dist(u.at, target) - session.world.dist(a.j, target)
  const best = go
    .filter((a) => gain(a) > 0)
    .sort((a, b) => gain(b) - gain(a) || Number(a.stop) - Number(b.stop))[0]
  const b = G.lamp(session.game, target),
    dock = G.mine(session.game, session.player).find((t) => t.port >= 0 && !G.unit(session.game, t.port))
  const port = session.world.bays[session.player],
    canBuild = G.field(session.game, G.unit(session.game, port)).find((a) => a.k === 'port')
  show(
    'course',
    'Set a course',
    '<p>' +
      (b
        ? 'Reach ' + b.name + ' on foot. Pay 2 logs for food and growth, or 1 ore to fly in help.'
        : session.signal?.desc || 'Explore the coast.') +
      '</p>' +
      (best
        ? btn(
            'previewGo:' + best.j,
            ic('foot', 25) +
              '<strong>Move ' +
              best.path.length +
              ' toward ' +
              (session.signal?.name || 'the light') +
              '<small class="sub">' +
              (best.stop
                ? 'Ends this crew’s turn'
                : best.pilot
                  ? 'Gather on arrival'
                  : best.path.length > 1 && !best.stride
                    ? 'Fish only'
                    : 'Keeps an action') +
              ' · ' +
              session.world.dist(best.j, target) +
              ' hex left</small></strong>',
            'row main'
          )
        : btn('focus:' + target, 'Look at ' + (session.signal?.name || 'the light'), 'wide')) +
      (u.boat
        ? ''
        : dock
          ? btn('focus:' + dock.port, 'Board at ' + dock.name + ' or train a Cutter', 'wide')
          : !G.has(session.game, session.player, 0)
            ? btn('node:0', 'Research Sails for open water', 'wide')
            : canBuild
              ? btn('select:' + port, 'Select your port builder', 'wide')
              : btn('focus:' + port, 'Find your home shoal', 'wide')) +
      '<h3>From this crew</h3>' +
      lamps()
  )
}
function wakeScore() {
  const done = over(),
    h = hotSide() != null,
    own = G.crowned(session.game, session.player),
    capital = G.town(session.game, session.world.homes[session.player])
  const ending =
    session.game.winner === -1
      ? 'The last tide ended in a tie.'
      : done
        ? folk(session.game.winner)[0] +
          (session.game.reason === 'alignment'
            ? ' kept three lights and a crowned City through two dusks. A completed hold beats points.'
            : session.game.reason === 'time'
              ? ' led on points at the last tide.'
              : session.game.reason === 'exile'
                ? ' captured your capital.'
                : ' took the last rival capital.')
        : ''
  const rows = session.game.sides
    .map((side, p) => p)
    .filter(knownSide)
    .sort(
      (a, b) =>
        Number(done && session.game.winner === b) - Number(done && session.game.winner === a) ||
        G.raceValue(session.game, b) - G.raceValue(session.game, a)
    )
    .map((p) => {
      const t = G.tally(session.game, p),
        n = G.working(session.game, p).length
      return (
        '<div class="standing"><div>' +
        banner(p) +
        (done && session.game.winner === p ? '<span class="winnerSeal">Won</span>' : '') +
        '<b>' +
        G.raceValue(session.game, p) +
        ' pts</b></div><strong>' +
        (session.game.sides[p].dead
          ? 'Fallen'
          : n +
            ' lights · ' +
            (G.crowned(session.game, p) ? 'Crowned' : G.cityBuilt(session.game, p) ? 'City' : 'No City') +
            ' · ' +
            (session.game.pending.includes(p) && G.claim(session.game, p)
              ? done && session.game.reason === 'alignment'
                ? 'Held twice'
                : 'Held once'
              : G.claim(session.game, p)
                ? 'Ready'
                : 'No hold')) +
        '</strong><small>Towns ' +
        t.settlements +
        ' · Ports ' +
        t.ports +
        ' · Stones ' +
        t.rocks * 3 +
        ' · Capitals ' +
        t.capitals * 2 +
        ' · Lights ' +
        4 * n +
        '</small></div>'
      )
    })
    .join('')
  show(
    'score',
    done ? gameTitle() : 'Race for the lights',
    '<div class="caption">Round ' +
      session.game.round +
      ' / ' +
      session.game.limit +
      ' · Map ' +
      session.game.seed +
      '</div>' +
      (done
        ? '<h3>' +
          ending +
          '</h3>' +
          watchOption(session, btn) +
          btn('tale', ic('map', 21) + ' Replay the voyage', 'wide main') +
          (session.room || session.defeatWatch
            ? ''
            : '<div class="actions">' +
              btn('repeat', 'Same coast', 'wide gold') +
              btn('new', 'New world', 'wide') +
              '</div>')
        : '<div class="ruleStrip">' +
          pic('lights' + (8 + G.clan(session.game, session.player))) +
          '<strong>Three lights and one crowned City<br><small>Keep both for two round ends.</small></strong></div>' +
          (h && canAct() ? btn('disrupt', 'Break their hold', 'wide attack') : '') +
          (!own && capital.p === session.player
            ? btn(
                'focus:' + capital.at,
                ic('town', 23) +
                  '<strong>' +
                  capital.name +
                  ' · ' +
                  capital.grow +
                  ' / 7<small class="sub">' +
                  (capital.lvl >= 2
                    ? 'Stand inside to pick Academy or Citadel'
                    : 'Gather or build on fresh tiles near home') +
                  '</small></strong>',
                'row'
              )
            : '') +
          '<p class="caption">Every crew can act each turn. A single step leaves its action ready.</p>') +
      rows +
      '<p class="caption">At the deadline, holds come first. Then highest points wins. Each working light adds 4 to renown. Tied leaders draw. Taking the final capital also wins.</p>' +
      (done ? challenge() : towerHelp() + lamps())
  )
}
function towerHelp() {
  return (
    '<h3>What to build</h3><div class="ruleStrip">' +
    pic('lights' + (4 + G.clan(session.game, session.player))) +
    '<span><b>Hearth · 2 logs</b><br>+1 food each turn. Rest within one hex to heal 3. Your first lighting here adds 2 growth if you choose Hearth.</span></div><div class="ruleStrip">' +
    pic('lights' + (8 + G.clan(session.game, session.player))) +
    '<span><b>Skylift · 1 ore</b><br>Fly a fresh land crew from a town or working light, or beside one. One arrival per lift each round.</span></div><p>Standing on a rival light cuts power. If a rival holds once, use your single Skybreak to land on their empty light for 2 food, free with a working Skylift.</p>'
  )
}

export {
  beKnown,
  compass,
  disrupt,
  flightDeck,
  hotSide,
  lampArt,
  lampState,
  lamps,
  steer,
  towerHelp,
  wakeGoal,
  wakeScore,
}
