import { G, ic, panel, planning } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, house, pic } from '../ui/components.mjs'
import { townReady } from '../runtime/selectors.mjs'
import { trainingChoice } from './recruitment.mjs'

// Same order codes as the Towns list: online planning opens its own school.
const open = () => (planning && session.room ? 'schoolAt:' : 'localTrain:')

/** Every town in one row above the crews, so nobody returns to the map between hires. */
export function townStrip(here, done) {
  const towns = G.mine(session.game, session.player)
  if (towns.length < 2 || session.tutorial) return ''
  const chips = towns.map((t) => {
    const choice = trainingChoice(t),
      on = t.at === here.at,
      state = choice.ready ? (t.used ? 'Again' : 'Ready') : t.used ? 'Trained' : choice.reason
    const face = `${pic(house(t))}<span><b>${t.name}</b><small>${state}</small></span>`
    return choice.ready || choice.gate
      ? btn(open() + t.at, face, 'townChip ready', on ? 'aria-current="true"' : '')
      : `<div class="townChip"${on ? ' aria-current="true"' : ''}>${face}</div>`
  })
  const news = done ? `<p class="hireDone" role="status">${ic('check', 18)}${done}</p>` : ''
  return `${news}<div class="townStrip" role="group" aria-label="Train in another town">${chips.join('')}</div>`
}

/** The town the sheet moves to after a hire: the next unused one that can pay for a crew. */
export function nextSchool(at) {
  const towns = G.mine(session.game, session.player),
    ready = townReady().filter((t) => t.at !== at && !t.used),
    from = towns.findIndex((t) => t.at === at)
  const turn = (t) => (towns.indexOf(t) - from + towns.length) % towns.length
  return ready.sort((a, b) => turn(a) - turn(b))[0]
}

/** Bring the open town's chip into view after the sheet is drawn. */
export function showTown() {
  panel
    .querySelector('.townChip[aria-current]')
    ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' })
}
