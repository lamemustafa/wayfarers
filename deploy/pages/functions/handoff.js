// The same Worker verifies the exact URL and the role on every request.
import { allowed } from '../../handoff.mjs'
export function onRequest({ request, env }) {
  if (!allowed(request)) return new Response(null, { status: 403 })
  if (!env.GAME) return new Response(null, { status: 503 })
  return env.GAME.fetch(request)
}
