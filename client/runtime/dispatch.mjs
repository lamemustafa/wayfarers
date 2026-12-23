import { Stands } from '../online/spectator.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Film } from '../online/replay.mjs'
import { handleRoom } from '../commands/room.mjs'
import { handleGuidance } from '../commands/guidance.mjs'
import { handleWaiting } from '../commands/waiting.mjs'
import { handleLobby } from '../commands/lobby.mjs'
import { handleReplay } from '../commands/replay.mjs'
import { handlePanels } from '../commands/panels.mjs'
import { handlePreferences } from '../commands/preferences.mjs'
import { handleBattle } from '../commands/battle.mjs'
import { handleOrders } from '../commands/orders.mjs'
import { handleCampaign } from '../commands/campaign.mjs'
import { unhandled } from '../commands/pass.mjs'

// The planning, privacy and animation guards must run before board actions.
const routes = [
  handleRoom,
  handleGuidance,
  handleWaiting,
  handleLobby,
  handleReplay,
  handlePanels,
  handlePreferences,
  handleBattle,
  handleOrders,
  handleCampaign,
]
export function op(code) {
  if (Film.active || Tactics.active) return
  if (Stands.active) return Stands.action(code)
  const [k, b] = code.split(':')
  const cmd = { code, k, b, j: Number(b) }
  for (const route of routes) {
    const result = route(cmd)
    if (result !== unhandled) return result
  }
}
