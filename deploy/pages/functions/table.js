// Pass the original request to the existing game service. It checks the
// browser origin and seat ticket again before reading a private board.
export function onRequest({ request, env }) {
  const url = new URL(request.url)
  if (
    url.origin !== 'https://wayfarers-play.pages.dev' ||
    url.pathname !== '/table' ||
    request.method !== 'POST' ||
    request.headers.get('origin') !== url.origin
  ) return new Response(null, { status: 403 })
  if (!env.GAME) return new Response(null, { status: 503 })
  return env.GAME.fetch(request)
}
