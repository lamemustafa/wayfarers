import { Fieldbook } from '../people/fieldbook.mjs'
import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { pic, teamPic } from '../ui/components.mjs'
import { actionState } from '../orders/readiness.mjs'

const crewName = (u) => (u.patrol != null ? 'Town watch' : Fieldbook.name(session.game, u))
function crewLead(u, expanded = false) {
  const cl = G.clan(session.game, u.p),
    kind = G.kind(session.game, u),
    role = G.roles[kind][0]
  const aboard = u.boat && u.r !== 9
  const training = u.rank
    ? ['Edge ×' + u.might, 'Bulwark ×' + u.ward].filter((_, j) => (j ? u.ward : u.might)).join(' · ')
    : ''
  const honor = u.rank >= 2 ? 'Fully promoted' : u.xp >= 2 ? 'Promotion ready' : u.xp + '/2 XP to promote'
  const born = u.born != null ? 'Joined in round ' + u.born : 'First crew'
  const identity = crewName(u)
  const title = G.title(session.game, u)
  const top = expanded ? 'div' : 'button',
    attr = expanded ? '' : ' data-op="unit" aria-label="About ' + identity + ', ' + role + '"'
  const profession =
    role + (title !== role ? ' · ' + title : '') + (aboard ? ' · ' + G.roles[u.r][0] + ' aboard' : '')
  return (
    `<${top}${attr} class="crewLead">${pic(teamPic(u))}<span><b>${identity}</b><strong>${profession}</strong><small>${expanded ? born + ' · ' + honor : actionState(u)}</small></span>${expanded ? '' : ic('next', 18)}</${top}>` +
    (expanded
      ? `<blockquote class="hand">“${Fieldbook.voices[cl][u.r]}”</blockquote>
 <div class="drill"><b>${u.hp}/${G.hp(u)} HP</b> · Base move ${G.speed(session.game, u)} · Attack range ${G.reach(session.game, u)}<br>${actionState(u)}${training ? '<br>' + training : ''}
 ${!u.boat && u.voyager && session.game.style === 'dominion' ? '<br>' + (G.has(session.game, u.p, 4) ? 'Can board from open shores' : 'Learn Nets to board from open shores') : ''}
 ${G.postRide(session.game, u) ? '<br>Forest post · extra step this turn' : ''}${v.opts.some((a) => a.road) ? '<br>Road · two steps and an action' : ''}</div>`
      : '')
  )
}

export { crewLead, crewName }
