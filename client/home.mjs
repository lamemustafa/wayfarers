import { devices } from './persistence/device.mjs'
import {
  copyPrefix,
  isCopy,
  localSlot,
  previous,
  primary,
  recentRoomsKey,
  roomQuery,
  validId,
} from './persistence/keys.mjs'
import { bringGames, sending } from './persistence/bridge.mjs'
import { copyInfo } from './persistence/transfer.mjs'

const [worker, github, original] = previous
const onGithub = location.origin === new URL(github.url).origin
const onPrimary = location.origin === primary
const game = onPrimary ? 'game' : 'game.html'
const saved = document.getElementById('saved')
const recent = document.querySelector('.recent')
const names = ['Veyra', 'Keld', 'Orra', 'Neris']

function entry(href, title, subtitle, clan) {
  const a = document.createElement('a')
  a.href = href
  if (Number.isInteger(clan) && names[clan]) {
    const img = document.createElement('img')
    img.src = __ASSET_ROOT__ + 'source/assets/roots' + clan + '.webp'
    img.alt = ''
    a.append(img)
  }
  const name = document.createElement('span')
  name.textContent = title
  const note = document.createElement('small')
  note.textContent = subtitle
  name.append(note)
  a.append(name)
  recent.append(a)
}

function games(expand) {
  recent.replaceChildren()
  try {
    for (const id of ['solo', 'pass']) {
      if (localStorage.getItem(localSlot(id === 'pass')))
        document.getElementById(id).firstChild.nodeValue =
          id === 'solo' ? 'Continue solo' : 'Continue pass & play'
    }
    if (onPrimary)
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (!key?.startsWith(copyPrefix)) continue
        const tag = key.slice(copyPrefix.length)
        if (!isCopy(tag)) continue
        const [from, mode] = tag.split('-')
        const pass = mode === 'pass'
        try {
          const { round, seed, ended, watch, clan, pass: isPass } = copyInfo(localStorage.getItem(key))
          const label = previous.find((p) => p.id === from)?.name || 'Another device'
          entry(
            game + '?' + (pass ? 'pass&' : '') + 'save=' + tag,
            (isPass ? 'Pass & play' : watch ? 'Watch bots' : 'Solo') +
              ' · ' +
              (ended ? 'Finished' : 'Round ' + round),
            label + (seed ? ' · Map ' + seed : ''),
            clan
          )
        } catch {}
      }
    const list = JSON.parse(localStorage.getItem(recentRoomsKey) || '[]')
    for (const item of list) {
      if (!validId(item?.code) || (item.clan !== null && (!Number.isInteger(item.clan) || !names[item.clan])))
        continue
      const target = onGithub ? original.url + 'game.html' : game + (onPrimary ? roomQuery(item) : '')
      entry(
        target + '#join=' + item.code,
        (names[item.clan] || 'Earlier invitation') + (item.seed ? ' · Map ' + item.seed : ' · Online'),
        (item.clan === null
          ? 'Check my seat'
          : item.end
            ? 'Final standings'
            : item.round
              ? 'Saved at round ' + item.round
              : 'Lobby') + (item.archive ? ' · Original site' : item.linked ? ' · Other seat' : ''),
        item.clan
      )
    }
  } catch {}
  saved.hidden = !recent.childElementCount
  if (expand && !saved.hidden) {
    saved.open = true
    saved.scrollIntoView({ block: 'nearest' })
  }
}

function home() {
  const host = document.getElementById('host')
  if (onPrimary) {
    for (const a of document.querySelectorAll('a[href^="game.html"]')) a.pathname = '/game'
    devices(names, () => games(true))
    const earlier = document.createElement('details')
    earlier.className = 'earlierGames'
    earlier.innerHTML = `<summary>Find games from an older link</summary>
      <p>Use the browser you played in. We’ll open one window to copy saved games and private player keys from the three earlier sites. Only do this on a device you trust.</p>
      <button type="button" id="bring">Find my games</button>
      <p role="status" aria-live="polite"></p>
      <details><summary>Open an original instead</summary>
        <a href="${worker.url}">Previous Cloudflare site</a>
        <a href="${original.url}">Original site · ChatGPT</a>
        <a href="${github.url}">GitHub Pages</a>
      </details>`
    document.querySelector('footer').before(earlier)
    bringGames(earlier.querySelector('button'), earlier.querySelector('[role=status]'), () => games(true))
    earlier.open = location.hash === '#recover'
    if (earlier.open) earlier.scrollIntoView({ block: 'nearest' })
  } else if (sourceSite()) {
    host.href = primary + '/game#host'
    // Keep old campaigns in place. New games use one address everywhere.
    try {
      for (const id of ['solo', 'pass'])
        if (!localStorage.getItem(localSlot(id === 'pass')))
          document.getElementById(id).closest('a').href = primary + '/game' + (id === 'pass' ? '?pass' : '')
    } catch {}
    const link = document.createElement('a')
    link.href = primary + '/#recover'
    link.className = 'originalGames'
    link.textContent = 'Bring my games to the new Wayfarers link'
    document.querySelector('footer').before(link)
  }
  games(location.hash === '#saves')
}
function sourceSite() {
  return previous.some((p) => location.origin === new URL(p.url).origin)
}

if (!sending()) home()
