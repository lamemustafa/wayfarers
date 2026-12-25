import { DurableObject } from 'cloudflare:workers'
import { allowed, handoffs } from './handoff.mjs'
import table from '../server/api.cjs'
import { withWaits } from './waits.mjs'
import { sqlStore } from './sql-store.mjs'

// One shared coordinator keeps the game logic inside the Durable Object.
// Intended for small groups. The existing online site has a separate store.
export class WayfarersRooms extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    // The device relay has its own object identity and no storage.
    if (ctx.id.equals(env.ROOMS.idFromName('wayfarers-pair-v1'))) this.relay = handoffs()
    else this.store = withWaits(sqlStore(ctx.storage.sql))
  }
  fetch(request) {
    if (this.relay) return this.relay(request)
    return table(request, this.store)
  }
}
export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (allowed(request)) return env.ROOMS.getByName('wayfarers-pair-v1').fetch(request)
    if (url.pathname === '/table') {
      if (request.method !== 'POST' || request.headers.get('origin') !== url.origin)
        return new Response(null, { status: 403 })
      return env.ROOMS.getByName('wayfarers-v1').fetch(request)
    }
    if (url.pathname === '/' && ['GET', 'HEAD'].includes(request.method)) {
      url.pathname = '/index.html'
      return env.ASSETS.fetch(new Request(url, request))
    }
    return new Response('Not found', { status: 404 })
  },
}
