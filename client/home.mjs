import { recentRoomsKey, localSlot } from './persistence/keys.mjs'

// Never move a campaign or attach an old seat key to a different host.
const online = 'https://wayfarers-play.pages.dev/'
const earlierWorker = 'https://wayfarers-game.tapishkhandelwal13.workers.dev/'
const original = 'https://wayfarers.outercoconut256.chatgpt.site/'
const pages = 'https://lamemustafa.github.io/wayfarers/'
const onPages = location.origin === new URL(pages).origin
const onPrimary = location.origin === new URL(online).origin
const game = onPrimary ? 'game' : 'game.html'
// Pages serves HTML at extensionless paths. Keep the original URLs on
// other hosts and on disk, and preserve every mode's query or fragment.
if (onPrimary) {
  for (const a of document.querySelectorAll('a[href^="game.html"]')) a.pathname = '/game'
}
const host = document.getElementById('host')
host.href = (onPages ? online + 'game' : game) + '#host'
if (onPages) {
  host.querySelector('small').textContent = 'Invite friends on the multiplayer site'
  const saved = document.createElement('a')
  saved.href = original
  saved.className = 'originalGames'
  saved.textContent = 'Open saves on the original site'
  document.querySelector('footer').before(saved)
} else if (onPrimary || location.origin === new URL(earlierWorker).origin) {
  const earlier = document.createElement('details')
  earlier.className = 'earlierGames'
  earlier.innerHTML = `<summary>Looking for an earlier game?</summary>
    <p>Open the site where you started, in the same browser. For an online game you can also use your original invite.</p>
    ${onPrimary ? `<a href="${earlierWorker}">Previous Cloudflare site · workers.dev</a>` : ''}
    <a href="${original}">Original site · ChatGPT</a>
    <a href="${pages}">GitHub Pages · solo and pass &amp; play</a>`
  document.querySelector('footer').before(earlier)
}
try {
  const list = JSON.parse(localStorage.getItem(recentRoomsKey) || '[]')
  const names = ['Veyra', 'Keld', 'Orra', 'Neris']
  for (const item of list) {
    if (!/^[a-f0-9]{32}$/.test(item.code) || !Number.isInteger(item.clan) || !names[item.clan]) continue
    const a = document.createElement('a'),
      img = document.createElement('img'),
      name = document.createElement('span'),
      note = document.createElement('small')
    a.href = (onPages ? original + 'game.html' : game) + '#join=' + item.code
    img.src = __ASSET_ROOT__ + 'source/assets/roots' + item.clan + '.webp'
    img.alt = ''
    name.textContent = names[item.clan] + (item.seed ? ' · Map ' + item.seed : ' · Private map')
    note.textContent = item.end
      ? 'Final standings'
      : item.round
        ? 'Last seen in round ' + item.round
        : 'Lobby'
    name.append(note)
    a.append(img, name)
    document.querySelector('.recent').append(a)
    document.getElementById('saved').hidden = false
  }
  for (const id of ['solo', 'pass']) {
    const state = JSON.parse(localStorage.getItem(localSlot(id === 'pass')) || 'null')
    if (state)
      document.getElementById(id).firstChild.nodeValue =
        id === 'solo' ? 'Continue solo' : 'Continue pass & play'
  }
} catch {}
