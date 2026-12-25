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
  const env = {
    GAME: {
      fetch(request) {
        calls.push(request)
        return new Response('ok')
      },
    },
  }
  const post = (origin = root, url = root + '/table') =>
    new Request(url, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{}' })
  const req = post()
  A.equal((await onRequest({ request: req, env })).status, 200)
  A.equal(calls[0], req)
  A.equal(await calls[0].text(), '{}')
  const preview = 'https://preview.wayfarers-play.pages.dev'
  for (const request of [
    new Request(root + '/table'),
    post('https://unrelated.invalid'),
    post('null'),
    post(preview, preview + '/table'),
    post(root, root + '/game'),
  ])
    A.equal((await onRequest({ request, env })).status, 403)
  A.equal((await onRequest({ request: post(), env: {} })).status, 503)
  A.equal(calls.length, 1)
})

test('A shared link shows the name, a line about the game and a picture', () => {
  const docs = path.join(__dirname, '..', 'docs')
  for (const page of ['index.html', 'game.html']) {
    const head = fs.readFileSync(path.join(docs, page), 'utf8').split('</head>')[0]
    const tag = (name) =>
      head.match(new RegExp('<meta (?:property|name)="' + name + '" content="([^"]+)">'))?.[1]
    for (const name of ['description', 'og:title', 'og:description', 'og:url'])
      A.ok(tag(name), page + ' ' + name)
    A.equal(tag('twitter:card'), 'summary_large_image')
    // Link previews need an absolute address, and the file must ship with the site.
    const picture = tag('og:image')
    A.ok(picture.startsWith(root + '/'), page)
    const data = fs.readFileSync(path.join(docs, picture.slice(root.length + 1)))
    A.equal(data.readUInt16BE(0), 0xffd8)
    A.ok(data.length < 300_000, 'Some chat apps skip large pictures')
  }
})
