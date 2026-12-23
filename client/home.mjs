import { recentRoomsKey, localSlot } from './persistence/keys.mjs'

const root =
  location.host === 'lamemustafa.github.io' ? 'https://wayfarers.outercoconut256.chatgpt.site/' : './'
document.getElementById('host').href = root + 'game.html#host'
try {
  const list = JSON.parse(localStorage.getItem(recentRoomsKey) || '[]')
  const names = ['Veyra', 'Keld', 'Orra', 'Neris']
  for (const item of list) {
    if (!/^[a-f0-9]{32}$/.test(item.code) || !Number.isInteger(item.clan) || !names[item.clan]) continue
    const a = document.createElement('a'),
      img = document.createElement('img'),
      name = document.createElement('span'),
      note = document.createElement('small')
    a.href = root + 'game.html#join=' + item.code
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
