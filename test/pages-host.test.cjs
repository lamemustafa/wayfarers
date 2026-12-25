const { test } = require('node:test')
const A = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const folder = path.join(__dirname, '..', 'deploy', 'pages')
const config = (file) => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'))
const root = 'https://wayfarers-play.pages.dev'

test('Cloudflare Pages forwards only same-origin multiplayer to the existing production service', async () => {
  const host = config('wrangler.jsonc')
  const worker = config('../../wrangler.jsonc')
  A.equal(root, 'https://' + host.name + '.pages.dev')
  A.deepEqual(host.env.production.services, [{ binding: 'GAME', service: worker.name }])
  A.equal(host.services, undefined)
  A.equal(host.env.preview?.services, undefined)
  const { onRequest } = await import('../deploy/pages/functions/table.js')
  const calls = []
  const env = { GAME: { fetch(request) { calls.push(request); return new Response('ok') } } }
  const post = (origin = root, url = root + '/table') =>
    new Request(url, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{}' })
  const req = post()
  A.equal((await onRequest({ request: req, env })).status, 200)
  A.equal(calls[0], req)
  A.equal(await calls[0].text(), '{}')
  const preview = 'https://preview.wayfarers-play.pages.dev'
  for (const request of [
    new Request(root + '/table'), post('https://unrelated.invalid'), post('null'),
    post(preview, preview + '/table'), post(root, root + '/game'),
  ]) A.equal((await onRequest({ request, env })).status, 403)
  A.equal((await onRequest({ request: post(), env: {} })).status, 503)
  A.equal(calls.length, 1)
})
