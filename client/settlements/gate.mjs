import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, costText, pic, teamPic } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { short } from '../economy/shortage.mjs'
import { roleArt } from '../setup/preset.mjs'

// Offer an existing, visible route. Selecting a crew never issues its move.
export function gateMove(t) {
  const g = session.game,
    p = session.player
  if (!t || g.reliefRule !== 1 || t.home !== p || t.p !== p || G.unit(g, t.at) || !G.siege(g, t)) return ''
  const vis = G.sight(g, p)
  const options = G.army(g, p).flatMap((u) => {
    if (u.patrol != null || u.done || u.moved) return []
    const move = G.field(g, u).find(
      (a) => a.k === 'go' && a.j === t.at && G.afford(g, a) && a.path.every((i) => vis.has(i))
    )
    return move ? [{ u, steps: move.path.length }] : []
  })
  const route = options.sort((a, b) => b.u.hp - a.u.hp || a.steps - b.steps)[0]
  if (!route) return ''
  const { u, steps } = route
  return btn(
    'select:' + u.at,
    `${pic(teamPic(u))}<strong>Select ${G.title(g, u)} · ${u.hp} HP<small class="sub">Tap ${t.name} next · ${steps} ${steps === 1 ? 'step' : 'steps'}</small></strong>`,
    'row gateMove'
  )
}

export function gateDefence(t, a) {
  const g = session.game,
    h = g.sides[session.player]
  const route = gateMove(t)
  const use = ['1 bed', '1 replacement', h.draft ? '1 recruit' : ''].filter(Boolean)
  const price = costText(a)
  const order = G.afford(g, a)
    ? btn('hire:' + a.v, `<strong>Hire Guard</strong><span>${price}</span>`, 'wide main payCrew')
    : `<p class="crewHint">Costs ${price}<br><b>Need ${short(a)}</b></p>`
  show(
    'train',
    'Defend ' + t.name,
    `<div class="placeLead">${pic(roleArt(session.player, a.v))}<div><b>Guard · ${G.roles[a.v][1]} HP</b><span>Protects the wall now. Can move or attack in round ${g.round + 1}.</span></div></div>
    <div class="hireGrowth"><b>One emergency hire per game</b>Uses the capital’s training turn.<br>${use.join(' · ')}.${a.relief ? ' The price includes 2 extra Food.' : ''}</div>
    ${order}${route ? '<h3>Or bring a crew home</h3>' + route : ''}`
  )
}
