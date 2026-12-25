export function createTap({
  $,
  G,
  Guide,
  Tactics,
  active,
  aim,
  canAct,
  cancel,
  catalog,
  center,
  commit,
  inView,
  lookAt,
  looking,
  manage,
  obstruction,
  over,
  panel,
  planning,
  preview,
  markMove,
  save,
  seat,
  select,
  session,
  toast,
  v,
}) {
  function tap(i, x, y) {
    if (v.busy || panel.open) return
    if (looking()) {
      if (v.cam.z < 0.48) {
        center(i, true, 0.98)
        return
      }
      if (i === v.sel && v.mode === 'unit' && inView(i) && seat()?.p === session.player)
        return lookAt(i, 'town')
      return lookAt(i)
    }
    if (!canAct() && !over()) return
    if (planning && canAct() && inView(i)) {
      const rival = G.unit(session.game, i)?.p ?? G.town(session.game, i)?.p
      if (G.peaceful(session.game, session.player, rival)) {
        const n = Math.max(
          session.game.quiet,
          session.game.pacts[G.pairKey(session.player, rival)]?.until || 0
        )
        toast('At peace through round ' + n + '. Tap the flag for diplomacy.', 3200)
        return
      }
    }
    $('toast').hidden = true
    if (v.cam.z < 0.48 && !v.aim) {
      center(i, true, 0.98)
      save()
      return
    }
    if (v.aim) {
      const hit = v.opts.find((o) => o.k === 'hit' && o.j === i && G.legal(session.game, o))
      if (hit) return aim(hit)
      cancel()
      return
    }
    const t = G.town(session.game, i),
      u = G.unit(session.game, i),
      a = v.opts.find((a) => a.j === i && ['go', 'hit'].includes(a.k))
    if (Guide.picked(i)) return
    if (a?.k === 'go') {
      if (session.checkStep) return preview(i)
      if (session.previewMoves && !markMove(a)) return
      return commit(a)
    }
    // The practice voyage teaches the strike from the crew panel, not the target picker.
    if (a?.k === 'hit') {
      return session.tutorial ? aim(a) : Tactics.open('attack', i)
    }
    if (v.mode === 'unit' && i === v.sel && u?.p === session.player && !t) {
      catalog()
      return
    }
    if (u?.p === session.player && !(v.mode === 'unit' && i === v.sel && t?.p === session.player)) {
      select(i, 'unit')
      return
    }
    if (t?.p === session.player) {
      if (i === v.sel && v.mode === 'town') manage()
      else select(i, 'town')
      return
    }

    const actor = v.mode === 'unit' && !session.tutorial && canAct() && active()
    const problem =
      actor?.p === session.player && actor.at !== i ? { actor, why: obstruction(actor, i), j: i } : null
    select(i, 'land', null, false, problem)
  }
  return tap
}
