import { $ } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { save } from '../persistence/local.mjs'
import { sync } from '../runtime/selection.mjs'

function aim(a) {
  if (!a) return
  $('toast').hidden = true
  if (!v.aim) session.previewCam = { ...v.cam }
  v.aim = a
  v.fx = null
  const p = session.world.C[a.i],
    q = session.world.C[a.j],
    d = Math.abs(p.X - q.X),
    e = Math.abs(p.Y - q.Y)
  v.cam = {
    x: (p.X + q.X) / 2,
    y: (p.Y + q.Y) / 2,
    z: Math.max(0.62, Math.min(1.36, v.width / (d + 150), (v.height - 120) / (e + 130))),
  }
  sync()
}
function cancel() {
  if (v.aim) {
    v.cam = { ...session.previewCam }
    v.aim = null
    sync()
    save()
  }
}

export { aim, cancel }
