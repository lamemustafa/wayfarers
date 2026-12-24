import lobby from '../server/lobby.cjs'

// Only a seat's public status can wake it. Private drafts change the SQL
// revision and seq, so neither is suitable as a browser change token.
function marker(view) {
  return JSON.stringify([
    view.version, view.seat, view.locked, view.sealed, view.total,
    view.deadline, view.extended, view.neighbors, view.watching,
  ])
}

function remaining(room) {
  let ms = 22000
  for (const [p, time] of Object.entries(room.deadlines || {})) {
    if (time && !room.plans[p]) ms = Math.min(ms, time - Date.now())
  }
  return ms
}

function different(room, waiter) {
  const { query, cursor } = waiter
  if (room.version !== query.version || remaining(room) <= 0) return true
  const view = lobby.run(room, query, Date.now(), () => {})
  return !view?.same || marker(view) !== cursor
}

// Per-coordinator, short-lived notifications only. Never retain a board,
// a Response, a client plan or a database cursor across the sleep.
export function withWaits(store) {
  const rooms = new Map()
  let count = 0

  function untilChange(code, query, cursor, signal, ms) {
    const group = rooms.get(code) || new Set()
    if (count >= 512 || ms <= 0 || signal?.aborted) return
    if ([...group].filter((w) => w.query.ticket === query.ticket).length >= 2) return
    rooms.set(code, group)
    return new Promise((resolve) => {
      function wake() {
        if (!group.delete(waiter)) return
        clearTimeout(timer)
        signal?.removeEventListener('abort', wake)
        count--
        if (!group.size) rooms.delete(code)
        resolve()
      }
      const waiter = { query, cursor, wake }
      const timer = setTimeout(wake, ms)
      group.add(waiter)
      count++
      signal?.addEventListener('abort', wake, { once: true })
    })
  }

  return {
    load: store.load,
    save(room, tag) {
      // SQLite commits synchronously. A failed compare must not wake anyone.
      if (!store.save(room, tag)) return false
      for (const waiter of rooms.get(room.code) || []) {
        try {
          if (different(room, waiter)) waiter.wake()
        } catch {
          // A fresh authenticated read is always safe, including after a schema change.
          waiter.wake()
        }
      }
      return true
    },
    watch(room, input, view, signal, allowWait) {
      const { op, ticket, version, locked, onStand } = input
      if (!room.players.some((p) => p.ticket === ticket)) return
      const cursor = marker(view)
      view.cursor = cursor
      if (!allowWait || input.cursor !== cursor || version !== room.version) return
      const query = { op, ticket, version, locked: locked === true, onStand: onStand === true }
      return untilChange(room.code, query, cursor, signal, remaining(room))
    },
  }
}
