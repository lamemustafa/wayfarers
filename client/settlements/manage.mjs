import { Pearward } from './visit.mjs'
import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, house, pic } from '../ui/components.mjs'
import { army, seat } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { growthLine, townPowers } from './benefits.mjs'
import { dockArt } from '../navy/dock-art.mjs'
import { portStatus } from '../units/evolution.mjs'
import { stationName } from '../research/combinations.mjs'
import { marchButton } from '../orders/march.mjs'
import { trainingStatus } from './recruitment.mjs'
import { muster } from './train.mjs'

function manage() {
  const t = seat()
  if (!t || t.p !== session.player) return
  const u = G.unit(session.game, t.at)
  let out = `<div class="line">${pic(house(t))}<div><strong>${G.tiers[t.lvl]} · Reach ${G.range(t)}</strong><br>Wall ${t.wall}/${G.maxwall(t)} · ${growthLine(t, true)}</div></div>`
  out +=
    '<p>The shield shows this settlement’s wall. A crew inside takes the first hit. An enemy who breaks the last wall point takes the settlement.</p>' +
    townPowers(t) +
    btn('growth', 'See town growth', 'wide main') +
    stationName(t)
  if (Pearward.isHome(session.game, t))
    out += btn('pearLive', 'Pearward story · Growth ' + t.grow, 'wide pearOpen')
  out +=
    '<div class="deeds"><b>' +
    t.deeds.length +
    '/4 deeds · +2 growth each</b>' +
    G.deeds
      .map((d, k) => '<div>' + (t.deeds.includes(k) ? ic('check', 16) : '○') + ' ' + d + '</div>')
      .join('') +
    '<small>Each applies once to the nearest town. Industries count where built.</small></div>'
  if (t.lvl === 3)
    out +=
      session.game.style === 'dominion'
        ? '<p>A Beacon can work land up to 5 tiles away.</p>'
        : '<p>Beacon · reach 5, 6 renown and stronger walls.</p>'
  if (session.game.style === 'dominion' && G.supplied(session.game, t))
    out += '<p><b>Fed by local farms</b> · Each land soldier costs 1 fewer log here. Protect your fields.</p>'
  if (t.lvl < 3)
    out +=
      '<p class="caption">Gather on new ground. A new kind gives 2 growth. Another plot of that kind gives 1. Build for 1 more.</p>'
  if (t.lvl >= 2)
    out +=
      '<p>' +
      (t.perk
        ? ['', 'Citadel', 'Academy'][t.perk] + ' · ' + Pearward.perkEffect(session.game.style, t.perk)
        : 'Station a unit here to add a Citadel or Academy.') +
      '</p>'
  if (t.wall < G.maxwall(t))
    out += '<p>Stand here with an action left and choose Repair. A Gatekeeper pays no materials.</p>'
  if (session.game.style === 'dominion') {
    const k = G.oath(session.game, session.player)
    out +=
      '<p>' +
      muster() +
      '</p>' +
      (k != null
        ? btn('node:' + k, G.tech[k][0] + ' · ' + G.tech[k][3], 'wide')
        : G.chartered(session.game, session.player)
          ? btn('pledges', 'Compare 4 traditions', 'wide gold')
          : '<p>A Town opens four traditions. Choose one for your whole realm.</p>')
  }
  if (session.game.style === 'dominion')
    out +=
      '<p><b>' +
      G.beds(session.game, t) +
      ' beds</b> here · 3 in reserve across your realm. Each settlement, level, port, port upgrade and City perk adds a bed. Citadels add another. Each extra settlement adds 1 or 2 insight per discovery.</p>' +
      marchButton(t.at)
  if (G.blockaded(session.game, t))
    out += '<p>A Galley is cutting off your port. Sink it or drive it away to restore trade and launches.</p>'
  if (t.port >= 0)
    out +=
      btn('fleet', 'Fleet & launch conditions', 'wide') +
      btn(
        'dock:' + t.port,
        pic(dockArt(t)) +
          '<strong>' +
          G.harborNames[t.charter || 0] +
          '<small class="sub">' +
          portStatus(t) +
          '</small></strong>' +
          ic('center', 22),
        'row charter'
      )
  if (G.alarm(session.game, t)) out += btn('posts:' + t.at, 'Inspect posts', 'wide gold')
  if (u?.p === session.player) out += btn('select:' + t.at, 'Select ' + G.title(session.game, u), 'wide main')
  if (v.opts.length) out += btn('train', 'Train a troop', 'wide')
  if (!v.opts.length)
    out +=
      '<p class="caption">' +
      (session.game.style === 'dominion'
        ? trainingStatus(t)
        : t.used
          ? 'Recruited this turn.'
          : session.game.style === 'dominion' && G.siege(session.game, t)
            ? 'Siege blocks recruitment.'
            : session.game.style === 'dominion' && !session.game.sides[session.player].draft && army().length
              ? 'Waiting for recruits.'
              : 'Army at capacity or no free ground.') +
      '</p>'
  show('town', t.name, out)
}

export { manage }
