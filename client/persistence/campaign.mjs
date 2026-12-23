// The on-disk snapshot is deliberately smaller than the browser session.
// Never include room tickets, transient controller state or rendering caches.
import Game from '../../server/app/round.cjs'

export function snapshot(session, view) {
  return {
    s: session.game,
    parked: session.parked,
    routes: session.routes,
    pins: session.pins,
    swift: session.swift,
    notes: session.notes,
    history: session.history,
    sel: view.sel,
    mode: view.mode,
    target: view.target,
    cam: view.aim ? session.previewCam : view.cam,
    grid: view.grid,
  }
}

export function readCampaign(raw) {
  const z = JSON.parse(raw)
  if (!z?.s || !Game.S.sizes[z.s.size] || !z.s.sides?.length || !z.cam || !Array.isArray(z.s.units)) {
    throw new Error('Invalid campaign')
  }
  // Finish validating and migrating the detached data before updating the UI.
  return {
    session: {
      game: Game.migrate(z.s),
      parked: z.parked || [],
      routes: z.routes || {},
      pins: z.pins || {},
      swift: !!z.swift,
      notes: (z.notes || []).filter((n) => !String(n).includes('Captured chart')),
      history: z.history || [],
    },
    view: { sel: z.sel, mode: z.mode, target: z.target, cam: z.cam, grid: z.grid },
  }
}

export function writeCampaign(store, slot, data) {
  try {
    store.setItem(slot, JSON.stringify(data))
    return 'saved'
  } catch {
    // The old quota fallback keeps the board even if the undo list won't fit.
    store.setItem(slot, JSON.stringify({ ...data, history: [] }))
    return 'compact'
  }
}
