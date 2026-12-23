import { G } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { guardText } from '../settlements/benefits.mjs'
import { looking } from '../online/access.mjs'
import { waitingUnit } from '../online/waiting.mjs'
import { regionalMount } from '../orders/labels.mjs'
import { crewLead } from './summary.mjs'
import { calling, drillBenefit, playTip } from './skills.mjs'
import { canAct } from '../runtime/mode.mjs'
import { watchInfo } from '../settlements/defence.mjs'
import { rolesHelp } from '../settlements/train.mjs'
import { evolutionText } from './descriptions.mjs'

function unitInfo() {
  if (active()?.patrol != null) return watchInfo()
  const u = active()
  if (!u || u.p !== session.player) return
  const k = G.kind(session.game, u),
    cl = G.clan(session.game, u.p),
    ev = G.evolved(session.game, u),
    v0 = G.variant(session.game, u)
  const role = [
    'Riders hit Bows and Throwers for 2 extra damage. Trails lets them ride 3 steps and pass through groves.',
    guardText() + ' Passes raises movement to 2.',
    'Bows deal 2 extra against Guards. Peaks can block a shot. Rangers extend range to 3 from rest. Night hunt keeps that range after a step.',
    'Land to return to your role on foot. Ships can soften a wall but a melee crew must capture it.',
    'Gather 1 extra resource on land. Caravans raises movement to 2. A Steward can settle but cannot take a final wall.',
    ...rolesHelp,
  ][k]
  if (looking()) return waitingUnit(u, k, ev, role, v0)
  const about =
    (Tactics.support(u) && canAct() ? btn('healing', 'Check nearby wounds', 'wide') : '') +
    btn('guild:' + k, ev ? 'View ' + G.title(session.game, u) : 'Compare evolutions', 'wide main') +
    btn('ground', 'Terrain & work', 'wide')
  show(
    'unit',
    G.title(session.game, u) + (k === 0 ? ' · ' + regionalMount[cl] : ''),
    crewLead(u, true) +
      '<p>Move once. A footprint leaves one action. Choose work or attack. Tap a target in range, then Strike. Other crews won’t rush to defend you. A defender can hit back in close combat.</p><p>' +
      (ev ? '<strong>Base role</strong> · ' : '') +
      role +
      '</p>' +
      (ev
        ? '<p><strong>' +
          G.title(session.game, u) +
          '</strong> · ' +
          evolutionText(v0) +
          '</p>' +
          calling(v0) +
          drillBenefit(u, v0) +
          playTip(v0, true)
        : '') +
      (u.rank < 2 && u.xp >= 2 ? btn('rank', 'Choose a promotion', 'wide gold') : '') +
      about +
      '<p class="caption">Gold marks show where you can still act. Fight troops for XP. Skip movement and actions to rest.</p>' +
      btn('work', 'Back to orders', 'wide')
  )
}

export { unitInfo }
