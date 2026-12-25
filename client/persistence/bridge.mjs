import { previous, primary } from './keys.mjs'
import { collect, receiveGames } from './transfer.mjs'

const channel = 'wayfarers.transfer.v1'
const source = previous.find((p) => p.url === location.origin + location.pathname)
const originOf = (site) => new URL(site.url).origin

// A separate top-level window can see the same browser storage the player used.
// Only answer the actual opener on the canonical secure domain, never an iframe.
export function sending() {
  if (!source || location.hash !== '#bring-games' || window.top !== window || !window.opener) return false
  const target = window.opener
  const main = document.querySelector('main')
  const line = document.createElement('p')
  line.textContent = 'Checking this browser for saved games. This window will close when the check finishes.'
  main.replaceChildren(main.querySelector('.scene'), main.querySelector('h1'), line)
  function request(event) {
    if (
      event.origin !== primary ||
      event.source !== target ||
      event.data?.channel !== channel ||
      event.data.kind !== 'request' ||
      event.data.site !== source.id
    )
      return
    window.removeEventListener('message', request)
    const reply = { channel, kind: 'result', site: source.id, nonce: event.data.nonce }
    try {
      reply.payload = collect(localStorage, source.id)
    } catch {
      reply.unavailable = true
    }
    target.postMessage(reply, primary)
  }
  window.addEventListener('message', request)
  target.postMessage({ channel, kind: 'ready', site: source.id }, primary)
  return true
}

export function bringGames(button, status, refresh) {
  if (location.origin !== primary || window.top !== window) return
  button.onclick = () => {
    if (button.disabled) return
    const popup = window.open('about:blank', '_blank', 'popup,width=450,height=540')
    if (!popup) {
      status.textContent = 'Allow pop-ups for Wayfarers, then try again. No games have changed.'
      return
    }
    button.disabled = true
    let timer,
      closing,
      i = -1,
      done = false,
      saving = false,
      nonce,
      requested
    const total = { added: 0, existing: 0, failed: 0 }
    const skipped = []
    function finish() {
      if (done) return
      done = true
      clearTimeout(timer)
      clearInterval(closing)
      window.removeEventListener('message', listen)
      window.removeEventListener('pagehide', finish)
      try {
        popup.close()
      } catch {}
      button.disabled = false
      const count = total.added
      const result = count
        ? 'Added ' + count + (count === 1 ? ' game.' : ' games.')
        : total.existing
          ? 'Your games are already here.'
          : skipped.length || total.failed
            ? ''
            : 'No games found. Try the browser you played in.'
      status.textContent = [
        result,
        skipped.length ? 'Couldn’t check ' + skipped.join(', ') + '. Try again.' : '',
        total.failed
          ? 'Some games couldn’t be copied. Check free space and try again. Originals are safe.'
          : '',
      ]
        .filter(Boolean)
        .join(' ')
      refresh()
    }
    function next() {
      if (done) return
      clearTimeout(timer)
      if (++i === previous.length) return finish()
      const site = previous[i]
      if (popup.closed) {
        skipped.push(...previous.slice(i).map((p) => p.name))
        return finish()
      }
      nonce = crypto.randomUUID()
      requested = false
      status.textContent = 'Checking ' + site.name + '…'
      timer = setTimeout(() => {
        skipped.push(site.name)
        next()
      }, 16000)
      try {
        popup.location.replace(site.url + '#bring-games')
      } catch {
        skipped.push(site.name)
        next()
      }
    }
    async function listen(event) {
      const site = previous[i]
      if (done || saving || !site || event.source !== popup || event.origin !== originOf(site)) return
      const msg = event.data
      if (msg?.channel !== channel || msg.site !== site.id) return
      if (msg.kind === 'ready' && !requested) {
        requested = true
        popup.postMessage({ channel, kind: 'request', site: site.id, nonce }, event.origin)
        return
      }
      if (msg.kind !== 'result' || !requested || msg.nonce !== nonce) return
      saving = true
      clearTimeout(timer)
      try {
        const copied = await receiveGames(localStorage, site.id, msg.payload)
        for (const k in total) total[k] += copied[k]
      } catch {
        skipped.push(site.name)
      }
      saving = false
      next()
    }
    window.addEventListener('message', listen)
    window.addEventListener('pagehide', finish, { once: true })
    closing = setInterval(() => {
      if (popup.closed && !saving && !done) {
        skipped.push(...previous.slice(i).map((p) => p.name))
        finish()
      }
    }, 600)
    next()
  }
}
