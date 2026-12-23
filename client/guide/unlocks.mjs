import { Kin } from '../people/customs.mjs'
import { $, G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, costText, pic } from '../ui/components.mjs'
import { toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { repaint } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { select, sync } from '../runtime/selection.mjs'
import { commit } from '../orders/commit.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct } from '../runtime/mode.mjs'

// Context belongs to the current turn. A saved discovery reconstitutes the
// suggestion from legal orders. No destination is written to the campaign.

function clearLesson() {
  session.lessonDismissed = session.history.at(-1)
  session.lessonView = null
  v.lesson = null
  $('lesson').hidden = true
}
function overviewOrder() {
  const top = session.history.at(-1),
    a = top?.order
  if (
    !canAct() ||
    v.aim ||
    v.busy ||
    !top ||
    session.lessonDismissed === top ||
    a?.k !== 'study' ||
    a.v !== Kin.study(session.game, G.clan(session.game, session.player))
  )
    return null
  return top
}
function trialLabel(o, after = false) {
  const { a, role, fish, tech } = o
  if (!a) return [tech + ' · ' + role, o.reason]
  if (a.k === 'train') return [after ? 'Train ' + role : tech + ' · ' + role, costText(a)]
  if (a.k === 'gather')
    return [after ? 'Take ' + fish + ' Food' : tech + ' · ' + role, 'Fish here · +' + fish + ' Food']
  const count = a.path.length + ' steps'
  return [
    after ? (fish ? 'Sail ' : 'Move ') + role : tech + ' · ' + role,
    count + (fish ? ' · fish +' + fish + ' Food' : a.stop ? ' · ends action' : ' · keep action'),
  ]
}
function lessonButton(o) {
  if (!o) return ''
  const [title, line] = trialLabel(o)
  return btn(
    'tryStudy',
    ic('compass', 21) +
      '<span><strong>' +
      title +
      '</strong><small>' +
      line +
      '</small></span>' +
      (o.a ? ic('next', 16) : ''),
    'localPlan',
    o.a ? '' : 'disabled'
  )
}
function refreshLesson() {
  const top = overviewOrder(),
    bar = $('lesson')
  if (
    session.lessonView &&
    (session.lessonView.s !== session.game ||
      session.lessonView.top !== session.history.at(-1) ||
      v.aim ||
      !canAct() ||
      session.lessonView.at !== v.sel ||
      v.mode !== session.lessonView.mode)
  )
    session.lessonView = null
  const item = session.lessonView || top
  if (!item) {
    v.lesson = null
    bar.hidden = true
    session.observed = null
    return
  }
  const o =
    session.lessonView?.o ||
    (session.observed?.top === top ? session.observed.o : Kin.offer(session.game, session.parked))
  if (!o) {
    bar.hidden = true
    v.lesson = null
    return
  }
  session.observed = { top, o }
  const confirm = !!session.lessonView,
    [title, line] = trialLabel(o, confirm)
  const more = o.a && !confirm,
    lead = title
  bar.hidden = false
  bar.classList.toggle('confirm', confirm)
  bar.classList.toggle('blocked', !o.a)
  bar.dataset.tech = o.j
  const art = pic(roleArt(session.player, o.k)),
    html = art + '<span><strong>' + lead + '</strong><small>' + line + '</small></span>'
  bar.innerHTML =
    (o.a
      ? btn(
          confirm ? 'applyStudy' : 'tryStudy',
          html + (more ? ic('next', 15) : ''),
          'tryOrder',
          'aria-label="' + (more ? 'Preview ' : confirm ? o.tech + ' · ' : '') + lead + ' · ' + line + '"'
        )
      : '<div class="tryOrder">' + html + '</div>') +
    btn('dismissStudy', ic('close', 16), 'stopOrder', 'aria-label="Dismiss suggestion"')
  v.lesson = o.a ? { i: o.a.i, j: o.a.j, k: o.a.k, path: o.a.path, confirm } : null
}
function tryStudy() {
  if (!canAct() || v.busy || v.aim) return
  const o = Kin.offer(session.game, session.parked),
    a = o?.a
  if (!a || !G.legal(session.game, a)) {
    clearLesson()
    sync()
    toast(o?.reason || 'No order available')
    return
  }
  const prior = { sel: v.sel, mode: v.mode, cam: { ...v.cam }, target: v.target }
  close()
  select(a.i, a.k === 'train' ? 'town' : 'unit')
  session.lessonView = { s: session.game, top: session.history.at(-1), at: v.sel, mode: v.mode, o, prior }
  const path = [a.i, ...(a.path || [a.j])].map((i) => session.world.C[i])
  const xx = path.map((c) => c.X),
    yy = path.map((c) => c.Y)
  const left = Math.min(...xx),
    right = Math.max(...xx),
    above = Math.min(...yy),
    below = Math.max(...yy)
  const width = v.width - (v.wide ? Math.min(v.width * 0.28, 264) : 0),
    h = v.height
  const z = Math.max(
    0.5,
    Math.min(
      Math.max(v.cam.z, 0.91),
      (width - 30) / (right - left + 112),
      Math.max(130, h - 188) / (below - above + 115)
    )
  )
  v.cam = {
    x: (left + right) / 2 + (v.width - width) / 2 / z,
    y: (above + below) / 2 + (v.wide ? 9 : 33 / z),
    z,
  }
  v.fx = null
  sync()
  save()
  $('lesson').querySelector('.tryOrder')?.focus({ preventScroll: true })
}
function dismissStudy() {
  const prior = session.lessonView?.prior
  clearLesson()
  if (prior) {
    Object.assign(v, prior)
    sync()
    save()
  } else repaint()
}
function applyStudy() {
  if (!session.lessonView || !canAct() || v.busy || v.aim) return
  const { o, at, mode } = session.lessonView,
    a = G.legal(session.game, o.a)
  if (!a || v.sel !== at || v.mode !== mode || !G.afford(session.game, a)) {
    dismissStudy()
    return
  }
  session.lessonView = null
  commit(a)
}

export { applyStudy, clearLesson, dismissStudy, lessonButton, refreshLesson, tryStudy }
