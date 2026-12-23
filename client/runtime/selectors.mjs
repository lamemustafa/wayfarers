import { G, planning } from './core.mjs'

import { session } from './session.mjs'
import { v } from './preferences.mjs'

/** @type {typeof import("../online/planning.mjs").Sail} */
let Sail
export function bindRuntimeSelectors(ports) {
  ;({ Sail } = ports)
}

const over = () => session.game.winner !== null && !(planning && session.room && session.history.length),
  army = () => G.army(session.game, session.player),
  active = () => G.unit(session.game, v.sel),
  seat = () => G.town(session.game, v.sel)

const pin = () => (session.room ? Sail.goal() : session.pins[session.player])
const rally = () => (session.room ? null : session.routes[session.player])
const standby = (u) =>
  session.parked.includes(u.id) &&
  !session.game.units.some(
    (e) => e.p !== u.p && session.world.dist(u.at, e.at) <= 4 && G.sight(session.game, u.p).has(e.at)
  )
const moored = () =>
  army()
    .filter(standby)
    .map((u) => u.id)
const ready = () =>
  army().filter((u) => !standby(u) && G.field(session.game, u).some((a) => G.afford(session.game, a)))
const townReady = () =>
  G.mine(session.game, session.player).filter((t) =>
    G.city(session.game, t).some((a) => G.afford(session.game, a))
  )

export { active, army, moored, over, pin, rally, ready, seat, standby, townReady }
