import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, costText, pic, teamPic } from '../ui/components.mjs'
import { army } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { actionState } from '../orders/readiness.mjs'
import { dockArt } from './dock-art.mjs'
import { missingTip } from '../economy/budget.mjs'
import { firstPort, secondCoast } from '../guide/opening-plans.mjs'
import { muster } from '../settlements/train.mjs'

function fleetDesk() {
  const ships = army().filter((u) => u.boat),
    towns = G.mine(session.game, session.player),
    ports = towns.filter((t) => t.port >= 0),
    full = G.regular(session.game, session.player) >= G.cap(session.game, session.player),
    war = session.game.style === 'dominion'
  let out =
    '<div class="sum">' +
    ships.length +
    (ships.length === 1 ? ' ship · ' : ' ships · ') +
    ports.length +
    (ports.length === 1 ? ' port · ' : ' ports · ') +
    G.regular(session.game, session.player) +
    '/' +
    G.cap(session.game, session.player) +
    ' beds</div>'
  out +=
    '<p>Ships and land troops share space. ' +
    (war ? muster() + '. ' : '') +
    (full ? 'Grow a settlement or free a slot. ' : '') +
    (war && session.game.sides[session.player].slip
      ? 'After ship losses, one City or Beacon may launch another Cutter beside its new ship this turn.'
      : 'One launch per town each round.') +
    '</p>'
  for (const t of ports) {
    const occupant = G.unit(session.game, t.port),
      a = G.city(session.game, t).find((x) => x.v === 3),
      local = occupant?.p === session.player
    const why = a?.slip
      ? 'Second Cutter · ' + costText(a) + (missingTip(a) ? ' · ' + missingTip(a) : ' · tap to train')
      : G.blockaded(session.game, t)
        ? 'Blockaded. Drive off the adjacent Galley.'
        : war && G.siege(session.game, t)
          ? 'Under siege. Clear the town first.'
          : t.used && !a && !occupant
            ? 'Training closed here until next turn.'
            : full
              ? 'Army full. Grow a town first.'
              : war &&
                  !session.game.sides[session.player].draft &&
                  !a &&
                  !G.vacancies(session.game.sides[session.player]) &&
                  !occupant
                ? 'No recruits. ' + muster()
                : occupant
                  ? local
                    ? G.title(session.game, occupant) +
                      ' in berth. ' +
                      (occupant.done || occupant.moved
                        ? 'Move it next turn.'
                        : 'Sail it out before training.')
                    : 'A rival holds the berth.'
                  : !G.has(session.game, session.player, 0)
                    ? 'Learn Sails to use a captured port.'
                    : a
                      ? missingTip(a) ||
                        'Cutter · ' +
                          costText(a) +
                          (a.relief ? ' incl. replacement fee' : '') +
                          ' · acts next round.'
                      : 'Waiting for your turn.'
    out += btn(
      local && !a?.slip ? 'select:' + t.port : 'town:' + t.at,
      pic(dockArt(t)) +
        '<strong>' +
        t.name +
        '<small class="sub">' +
        why +
        '</small></strong>' +
        ic('next', 18),
      'row sailRow'
    )
  }
  if (!ports.length) out += firstPort()
  else out += secondCoast()
  const links = (ids) =>
    ids
      .filter((k) => !G.has(session.game, session.player, k))
      .map((k) => btn('node:' + k, 'See ' + G.tech[k][0], 'key'))
      .join(' ')
  const vessels = `<details class="moreRules"><summary>Ship roles & research</summary>${links(ports.length ? [0, 4, 8] : [4, 8])}`
  let help =
    vessels +
    '<h3>Cutter · 4 Food, 3 Logs</h3><p>A new Cutter carries a Guard. Land to take a town. Crews boarding at a port keep their role. Fire arrows give Bows +2 against ships. Armoured hull cancels that bonus.</p>'
  if (war) {
    help +=
      '<h3>Galley · 3 Food, 4 Logs</h3><p>Shoot up to 3 tiles and block an adjacent port. A Galley cannot land. Long guns lets it hit inland walls.</p>' +
      links([24]) +
      '<p>Tap Choose landing on a Cutter to compare beaches. You can attack after landing in one step. ' +
      (G.has(session.game, session.player, 16) || G.has(session.game, session.player, 32)
        ? 'Your crews can also act after landing in two steps.'
        : 'Tidebound or Landing craft lets you act after landing in two steps.') +
      '</p>' +
      links([32])
    if (G.clan(session.game, session.player) === 0)
      help +=
        '<p>Train land soldiers in a City with an open port. With Nets those soldiers can board from a clear shore.</p>'
  }
  if (ships.length)
    out +=
      '<h3>At sea</h3>' +
      ships
        .map((u) =>
          btn(
            'select:' + u.at,
            pic(teamPic(u)) +
              '<strong>' +
              G.title(session.game, u) +
              ' · ' +
              u.hp +
              ' HP<small class="sub">' +
              actionState(u) +
              '</small></strong>',
            'row sailRow'
          )
        )
        .join('')
  show('fleet', 'Fleet & ports', out + help + '</details>')
}

export { fleetDesk }
