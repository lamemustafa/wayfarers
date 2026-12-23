import { $, G, planning } from '../runtime/core.mjs'
import { key } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { over } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { formatNames } from '../setup/preset.mjs'

// Reuse exactly the host's world constructor, including tribes and starting rules.
function startGap(G, c, tribes, humans) {
  const s = G.start(c.seed, c.size, c.land, tribes.length, tribes[0], c.first, {
    mode: 'room',
    style: c.style,
    humans,
    tribes,
    limit: c.limit,
    roam: c.roam,
    gift: c.gift,
    rival: tribes[1],
    shufflePeople: false,
  })
  const w = G.W(s)
  let near = Infinity,
    pair = Infinity
  for (let i = 0; i < w.homes.length; i++)
    for (let j = 0; j < i; j++) {
      const d = w.dist(w.homes[i], w.homes[j])
      near = Math.min(near, d)
      if (i < humans) pair = Math.min(pair, d)
    }
  return { seed: c.seed, near, pair: humans > 1 ? pair : near }
}
async function spreadWorld(d) {
  const input = $('cSeed'),
    msg = $('gapNote'),
    button = document.querySelector('[data-op="har:space"]')
  if (!d || !input || !msg || !button || button.disabled) return
  if (!input.checkValidity() || !+input.value) return input.reportValidity()
  const roster = [...d.players, ...d.bots]
  if (roster.length < 2) {
    msg.textContent = 'Add a player or bot first.'
    return
  }
  const val = (id) => +$(id).value
  const c = {
    seed: val('cSeed'),
    size: val('cSize'),
    land: val('cTerrain'),
    roam: !!val('cStart'),
    style: Object.keys(formatNames)[val('cMode')],
    first: val('cFirst') === 2 ? -1 : val('cFirst'),
    gift: val('cGift') ? 5 : 0,
    limit: val('cLimit'),
  }
  const first = startGap(G, c, roster, d.players.length)
  let best = first
  button.disabled = true
  msg.textContent = 'Checking starting distances…'
  try {
    for (let n = 1; n <= 12; n++) {
      await new Promise(requestAnimationFrame)
      if (!input.isConnected || !msg.textContent) return
      const v = startGap(G, { ...c, seed: ((c.seed + 7919 * n - 1) % 999999) + 1 }, roster, d.players.length)
      if (v.near < first.near || v.pair < first.pair) continue
      if (v.near + v.pair > best.near + best.pair) best = v
    }
    input.value = String(best.seed)
    msg.textContent =
      (first === best ? 'Kept this map. ' : 'New map. ') +
      'Closest capitals ' +
      first.near +
      ' → ' +
      best.near +
      ' tiles.' +
      (d.players.length > 1 && d.bots.length ? ' Players ' + first.pair + ' → ' + best.pair + '.' : '') +
      ' For this lineup. No truce.'
  } finally {
    button.disabled = false
  }
}

function openingSignal() {
  if (
    !session.room?.shared ||
    planning ||
    session.game.round !== 1 ||
    over() ||
    session.history.length ||
    session.room.hinted
  )
    return
  const storage = key + '.startTip.' + session.room.code + '.' + session.player
  session.room.hinted = true
  try {
    if (localStorage.getItem(storage)) return
    localStorage.setItem(storage, '1')
  } catch {}
  // Everyone gets the same category, including the host. No bearing, owner, town or tile.
  const shortest = Math.min(
    ...session.world.homes.flatMap((a, i) =>
      session.world.homes.slice(i + 1).map((b) => session.world.dist(a, b))
    )
  )
  toast(
    shortest <= 9
      ? 'Close starts on this map. Scout before spreading out.'
      : 'Wider starts on this map. Scout as you build.',
    4350
  )
}

export { openingSignal, spreadWorld }
