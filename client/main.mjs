import { connectViews } from './runtime/connect.mjs'
import { connectTactics } from './combat/tactics.mjs'
import { connectTap } from './map/tap.mjs'
import { Optics } from './render/optics.mjs'
import { $, G, ic, put } from './runtime/core.mjs'
import { sharedDevice } from './runtime/preferences.mjs'
import { session } from './runtime/session.mjs'
import { over } from './runtime/selectors.mjs'
import { toast } from './ui/notifications.mjs'
import { dismiss } from './ui/dialogs.mjs'
import { restore } from './persistence/local.mjs'
import { resize } from './map/camera.mjs'
import { frame } from './map/animation.mjs'
import { sync } from './runtime/selection.mjs'
import { reply } from './runtime/turns.mjs'
import { parsePreset } from './setup/preset.mjs'
import { fresh, lobby } from './setup/options.mjs'
import { start } from './setup/start.mjs'
import { veil } from './setup/pass-play.mjs'
import { sharing, watching } from './runtime/mode.mjs'
import { stage } from './spectate/playback.mjs'
import { Harbour } from './harbour.mjs'
import { score } from './objectives/score.mjs'
import { learnStart } from './guide/practice.mjs'

// Initialise the game ports, install input listeners, then restore a session.
import './map/gestures.mjs'
import './transport.mjs'
import './runtime/inputs.mjs'

window.addEventListener('hashchange', () => {
  if (sharing() && /^#(join=|host$)/.test(location.hash)) return location.reload()
})
async function boot() {
  for (const [k, label] of Object.entries({
    home: '',
    close: '',
    fit: '',
    research: 'Research',
    next: 'Next',
    cities: 'Towns',
    map: 'Map',
  }))
    put(k, ic({ fit: 'center', research: 'tree', cities: 'town' }[k] || k) + label)
  put('menu', ic('compass', 30) + '<span>Wayfarers</span>')
  resize()
  await Optics.ready()
  requestAnimationFrame(frame)
  const hash = location.hash
  if (hash === '#host') {
    session.hasGame = false
    await Harbour.enter('host', '')
    document.body.dataset.loaded = 'true'
    return
  }
  const shared = sharing() && /^#(join)=([a-f0-9]{32})$/.exec(hash)
  if (shared) {
    session.hasGame = false
    await Harbour.enter(shared[1], shared[2])
    document.body.dataset.loaded = 'true'
    return
  }
  const stored = restore()
  session.hasGame = stored

  if (stored) {
    session.world = G.W(session.game)
    session.player = session.game.mode === 'solo' ? 0 : session.game.turn
    sync()
    if (over()) score()
    else if (session.game.mode === 'pass') veil()
    else if (session.game.mode === 'watch') stage()
    else if (session.game.turn) await reply()
  } else start()
  if (hash.startsWith('#map=') && !(stored && session.game.mode === 'pass')) {
    const c = parsePreset(hash.slice(5))
    if (c?.options.varied && sharedDevice) lobby(fresh())
    else if (c) {
      if (sharedDevice) Object.assign(c.options, { mode: 'pass', humans: 2 })
      document.body.classList.remove('covered')
      lobby(c)
    }
  } else if (!stored) lobby(fresh())
  if (hash === '#learn' && !session.room && !watching() && session.game.mode !== 'pass') learnStart()
  await Optics.firstView()
  document.body.dataset.loaded = 'true'
  if (!session.canSave) toast('Guest game · progress stays in this tab.', 3900)
}
connectTactics()
connectTap()
connectViews()
boot().catch((e) => {
  session.canSave = false
  dismiss()
  const box = $('rescue')
  box.hidden = false
  $('retry').onclick = () => location.reload()
  $('guest').onclick = () => {
    location.hash = 'guest'
    location.reload()
  }
  $('guest').hidden = location.hash === '#guest'
  $('launchError').textContent =
    e.message === 'Saved campaign could not be read'
      ? 'Your campaign could not be read. A guest voyage leaves the saved game untouched.'
      : 'Reload to try again. A guest voyage skips your saved game.'
  $('retry').focus()
})
