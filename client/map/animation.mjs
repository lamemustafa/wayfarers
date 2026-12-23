import { $, P } from '../runtime/core.mjs'
import { Stands } from '../online/spectator.mjs'
import { Film } from '../online/replay.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'

let lastFrame = 0
function frame(now) {
  if (
    !Stands.active &&
    !Film.active &&
    session.world &&
    !document.hidden &&
    !document.body.classList.contains('onQuay') &&
    !$('pear') &&
    (v.motion || v.fx || (!v.still && now - lastFrame > 46)) &&
    !session.dirty
  ) {
    P.weather(v, now)
    lastFrame = now
  }
  requestAnimationFrame(frame)
}

export { frame }
