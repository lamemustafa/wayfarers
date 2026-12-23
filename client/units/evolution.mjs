import { $, G, ic, panel } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, costText, pic } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { options } from '../orders/available.mjs'
import { calling, drillBenefit, playTip } from './skills.mjs'
import { short } from '../economy/shortage.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct } from '../runtime/mode.mjs'
import { evolutionText, skills } from './descriptions.mjs'
import { assetRoot } from '../assets/images.mjs'

function portStatus(t) {
  if (t.charter === 1) return G.supply(session.game, t).length + ' sites · +1 per resource type'
  if (t.charter === 2)
    return t.usedPilot === session.game.round ? 'Passage spent' : 'Two steps by sea, then gather on land'
  if (!session.game.charters) return 'Board a cutter here'
  return t.lvl ? 'Station a unit here to upgrade this port' : 'Grow to Town to upgrade this port'
}
// Each atlas has one tribe per row and one distinct kit per column.
function model(k, p = session.player) {
  const r = k % 10,
    c = G.clan(session.game, p),
    i = Math.floor(k / 10)
  return (
    '<span class="model" aria-hidden="true" style="--craft:url(' +
    assetRoot +
    'art/craft' +
    r +
    '.webp);--pos:' +
    i * 25 +
    '% ' +
    (c * 100) / 3 +
    '%"></span>'
  )
}
function evolutionMenu(which = -1) {
  const u = active(),
    x = v.mode === 'unit' && u?.p === session.player ? G.kind(session.game, u) : -1,
    role = which < 0 ? Math.max(0, x) : which % 10,
    here = x === role
  const chosen = here && G.evolved(session.game, u) ? G.variant(session.game, u) : null
  const paths = Array.from({ length: 5 }, (_, j) => j * 10 + role)
  const hero = here ? G.title(session.game, u) : G.roles[role][0]
  const ready = (k) =>
    here && canAct() && options().some((a) => a.k === 'evolve' && a.v === k && G.afford(session.game, a))
  const first =
    chosen ??
    (which >= 10
      ? which
      : (paths.find(ready) ??
        paths
          .slice()
          .sort(
            (a, b) =>
              G.ascents[a][1].filter((j) => !G.has(session.game, session.player, j)).length -
              G.ascents[b][1].filter((j) => !G.has(session.game, session.player, j)).length
          )[0]))
  const choices = paths
    .map((k) => {
      const known = G.ascents[k][1].every((j) => G.has(session.game, session.player, j))
      const status =
        chosen === k
          ? 'Chosen'
          : chosen !== null
            ? 'Other path'
            : ready(k)
              ? 'Ready'
              : !known
                ? 'Research'
                : !here
                  ? 'View'
                  : !canAct() || u.done || u.fast
                    ? 'Next round'
                    : !G.loc(session.game, session.player, u.at)
                      ? 'Near town'
                      : 'Need supplies'
      return btn(
        'pathPick:' + k,
        model(k) +
          '<b class="' +
          (G.ascents[k][0].split(' ').some((v) => v.length > 10) ? 'longName' : '') +
          '">' +
          G.ascents[k][0] +
          '</b><small>' +
          status +
          '</small>',
        'pathFace ' + (ready(k) ? 'usable' : ''),
        'aria-controls="pathInfo" aria-pressed="false"'
      )
    })
    .join('')
  const rest = here
    ? ''
    : '<details class="rosterSelect"><summary>Other units</summary><div class="roleShelf">' +
      G.roles
        .map(([n], j) => btn('guild:' + j, pic(roleArt(session.player, j)) + '<small>' + n + '</small>'))
        .join('') +
      '</div></details>'
  show(
    'guild',
    hero + (chosen !== null ? ' · trait' : here ? ' · choose a path' : ' · paths'),
    '<div class="pathGallery">' +
      choices +
      '</div><div id="pathInfo" aria-live="polite"></div>' +
      rest +
      '<div class="topicLinks">' +
      (here ? btn('unit', 'Unit details') : '') +
      btn('research', 'Research map') +
      '</div>'
  )
  selectEvolution(first)
}
function selectEvolution(k) {
  if (!panel.open || panel.dataset.kind !== 'guild') return
  const el = panel.querySelector('[data-op="pathPick:' + k + '"]')
  if (!el) return
  for (const b of panel.querySelectorAll('.pathFace')) b.setAttribute('aria-pressed', String(b === el))
  const u = active(),
    here = v.mode === 'unit' && u?.p === session.player && G.kind(session.game, u) === k % 10,
    chosen = here && G.evolved(session.game, u) ? G.variant(session.game, u) : null
  const [name, req] = G.ascents[k],
    missing = req.filter((j) => !G.has(session.game, session.player, j)),
    fee = G.tuition(session.game, session.player, k)
  const order = here && canAct() && options().find((a) => a.k === 'evolve' && a.v === k)
  let reason = '',
    confirm = ''
  if (chosen !== null)
    reason = chosen === k ? 'Already trained.' : 'This crew already chose ' + G.ascents[chosen][0] + '.'
  else if (!here) reason = 'Select your ' + G.roles[k % 10][0] + ' to train it.'
  else if (!canAct()) reason = 'You can choose on your next turn.'
  else if (u.done || u.fast) reason = 'Needs a fresh action next round.'
  else if (!G.loc(session.game, session.player, u.at)) reason = 'Move within reach of your town.'
  else if (order && !G.afford(session.game, order)) reason = 'Short by ' + short(order) + '.'
  else if (!missing.length && order)
    confirm = btn(
      'act:evolve:' + k,
      '<span>Become ' + name + '<small>Pay ' + (costText(order) || 'nothing') + '</small></span>',
      'wide main growInto'
    )
  else if (!missing.length) reason = 'This crew can’t train here.'
  const learn = missing.map((i) => btn('node:' + i, ic('lock', 15) + G.tech[i][0], 'needTech')).join('')
  $('pathInfo').innerHTML =
    '<div class="spot"><div class="feature">' +
    model(k) +
    '</div><div><h3>' +
    name +
    '</h3><strong>' +
    skills[k][0] +
    '</strong><p>' +
    evolutionText(k) +
    '</p></div></div>' +
    (chosen == null
      ? '<p class="price">' +
        (confirm ? 'Choose once · Uses this action' : (costText({ cost: fee }) || 'Free') + ' · One action') +
        '</p>'
      : '') +
    confirm +
    (reason ? '<p class="reason">' + reason + '</p>' : '') +
    (learn && chosen === null ? '<div class="prereq">Learn first ' + learn + '</div>' : '') +
    (here ? drillBenefit(u, k) : '') +
    calling(k) +
    playTip(k)
}

export { evolutionMenu, model, portStatus, selectEvolution }
