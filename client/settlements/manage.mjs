import { Pearward } from './visit.mjs'
import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, house, pic } from '../ui/components.mjs'
import { seat } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { townPowers } from './benefits.mjs'
import { portStatus } from '../units/evolution.mjs'
import { stationName } from '../research/combinations.mjs'
import { marchButton } from '../orders/march.mjs'
import { trainingChoice } from './recruitment.mjs'
import { canAct } from '../runtime/mode.mjs'
import { sourceRows } from '../economy/sites.mjs'

function manage() {
  const t = seat(),
    g = session.game,
    p = session.player
  if (!t || t.p !== p || !canAct()) return
  const u = G.unit(g, t.at),
    inside = u?.p === p,
    war = g.style === 'dominion',
    choice = trainingChoice(t)
  const n = G.milestone(t),
    oath = war ? G.oath(g, p) : null
  const intro = `<div class="placeLead">${pic(house(t))}<div><b>${G.tiers[t.lvl]}${t.home === p ? ' · Capital' : ''}</b><span>Wall ${t.wall}/${G.maxwall(t)} · Works within ${G.range(t)} tiles</span></div></div>`
  const next = n ? { ...t, lvl: t.lvl + 1, grow: n } : null
  const outcome = next
    ? [
        'Local beds ' + G.beds(g, t) + ' → ' + G.beds(g, next),
        'Wall ' + G.maxwall(t) + ' → ' + G.maxwall(next),
        'Range ' + G.range(t) + ' → ' + G.range(next),
      ].join(' · ')
    : ''
  const progress = next
    ? `<div class="placeProgress"><div><b>${n - t.grow} growth to ${G.tiers[t.lvl + 1]}</b><span>${t.grow}/${n}</span></div><progress value="${t.grow}" max="${n}" aria-label="Growth"></progress><small>${outcome}</small><p>Gather on a fresh tile nearby for 1 growth, or 2 for a new resource type. A farm or yard adds 1.</p></div>`
    : '<p>Fully grown · ' + G.beds(g, t) + ' local beds</p>'
  let actions = choice.label ? btn('train', choice.label, choice.ready ? 'wide main' : 'wide') : ''
  if (inside) actions += btn('select:' + t.at, 'Select ' + G.title(g, u), 'wide')
  const details = (label, body) =>
    body ? '<details class="moreRules"><summary>' + label + '</summary>' + body + '</details>' : ''
  const damaged = t.wall < G.maxwall(t)
  const orders = inside ? G.field(g, u) : []
  const perk =
    t.lvl >= 2
      ? t.perk
        ? '<p><b>' +
          ['', 'Citadel', 'Academy'][t.perk] +
          '</b> · ' +
          Pearward.perkEffect(g.style, t.perk) +
          '</p>'
        : '<p>' +
          (orders.some((a) => a.k === 'perk')
            ? 'Select ' + G.title(g, u) + ' here to choose'
            : 'Bring a crew here with an action left to choose') +
          ' a Citadel or an Academy. You can build only one.</p>'
      : ''
  const plots = G.ledger(g, p).out.filter((o) => o.town === t.at)
  const siteRows = sourceRows(plots.filter((o) => o.i !== t.port))
  const projects = t.plots
    .filter((i) => g.works[i]?.project >= 2)
    .map((i) => {
      const [name, , , , text] = G.projects[g.works[i].project]
      return btn(
        'dock:' + i,
        '<strong>' + name + '<small class="sub">' + text + '</small></strong>' + ic('center', 18),
        'row'
      )
    })
    .join('')
  const port =
    t.port < 0
      ? ''
      : sourceRows(plots.filter((o) => o.i === t.port)) +
        '<p class="caption">' +
        portStatus(t) +
        '</p>' +
        btn('fleet', 'Check fleet & launches', 'wide')
  const local = siteRows + projects + port
  const deeds = G.deeds
    .map((d, k) => '<div>' + (t.deeds.includes(k) ? ic('check', 16) : '○') + ' ' + d + '</div>')
    .join('')
  const walls =
    '<p>A crew inside takes the first hit. A close fighter can capture the town by breaking its last wall point.</p>' +
    townPowers(t) +
    (war && G.supplied(g, t) ? '<p>Local farms save 1 Log on each land soldier.</p>' : '') +
    (war
      ? '<p>This settlement provides ' +
        G.beds(g, t) +
        ' beds. Your realm starts with 3 more. A port, a port upgrade and a City perk each add space.</p>'
      : '')
  const story =
    stationName(t) + (Pearward.isHome(g, t) ? btn('pearLive', 'Visit Pearward', 'wide pearOpen') : '')
  show(
    'town',
    t.name,
    intro +
      progress +
      (choice.reason ? '<p class="townReason">' + choice.reason + '</p>' : '') +
      (war && G.alarm(g, t) ? btn('posts:' + t.at, 'Check threatened sites', 'wide attack') : '') +
      (damaged ? '<p>Repair the wall with a crew standing here. A Gatekeeper pays no materials.</p>' : '') +
      perk +
      '<div class="placeLinks">' +
      actions +
      '</div>' +
      (war && oath == null && G.chartered(g, p)
        ? btn('pledges', 'Choose a tradition for all towns', 'wide gold')
        : '') +
      (G.blockaded(g, t) ? '<p>Drive the Galley away to reopen your port.</p>' : '') +
      (local ? '<h3>Buildings & income</h3>' + local : '') +
      btn('growth', n ? 'Preview town growth' : 'See earlier stages', 'wide') +
      details(
        war ? 'Defences, roads & beds' : 'Defences',
        walls +
          (war && oath != null ? btn('node:' + oath, G.tech[oath][0] + ' · Your tradition', 'wide') : '') +
          marchButton(t.at)
      ) +
      details(
        'Milestones · ' + t.deeds.length + '/4',
        deeds +
          '<p>Each gives the nearest settlement 2 growth once, up to 12. Buildings count for their own town.</p>'
      ) +
      details('Story of ' + t.name, story)
  )
}
export { manage }
