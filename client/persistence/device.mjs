import { choices, pack, unpack, installGame } from './device-game.mjs'

const privateKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('')
async function request(session, op, extra = {}) {
  const body = JSON.stringify({ op, key: session.key, code: session.code, ...extra })
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 9500)
    try {
      const r = await fetch('/handoff', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
        body,
        signal: controller.signal,
      })
      if (!r.ok) throw Object.assign(Error(), { status: r.status })
      return await r.json()
    } catch (e) {
      if (attempt || e.status || session.stopped) throw e
    } finally {
      clearTimeout(timeout)
    }
  }
}

export function devices(names, refresh) {
  const open = document.createElement('button')
  open.id = 'devices'
  open.innerHTML =
    '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="5" width="23" height="16" rx="2"/><path d="M8 26h7m-3-5v5"/><rect x="18" y="12" width="12" height="17" rx="2" fill="#103f42"/><path d="M23 26h2"/></svg> Play on another device'
  document.getElementById('saved').after(open)
  const panel = document.createElement('dialog')
  panel.className = 'device'
  panel.setAttribute('aria-labelledby', 'pairTitle')
  panel.innerHTML =
    '<button class="dismiss" aria-label="Close">×</button><h2 id="pairTitle" tabindex="-1"></h2><div class="steps"></div><p class="message" aria-live="polite" aria-atomic="true"></p>'
  document.body.append(panel)
  const title = panel.querySelector('h2'),
    content = panel.querySelector('.steps'),
    note = panel.querySelector('.message')
  let current
  function stop() {
    const s = current
    if (!s) return
    current = null
    s.stopped = true
    clearTimeout(s.timer)
    if (s.code && s.bound && !s.complete) request(s, 'cancel').catch(() => {})
  }
  function page(heading, html) {
    title.textContent = heading
    content.innerHTML = html
    note.textContent = ''
    panel.scrollTop = 0
    title.focus({ preventScroll: true })
  }
  function reset() {
    stop()
    page(
      'Switch devices',
      '<p>Keep both devices nearby. Only connect a browser you trust.</p><button id="sendGame">Send from this device</button><button id="getGame" class="light">Receive a game</button>'
    )
    const outgoing = content.querySelector('#sendGame'),
      incoming = content.querySelector('#getGame')
    try {
      if (!choices(localStorage).length) {
        outgoing.className = 'light'
        incoming.className = ''
        outgoing.before(incoming)
      }
    } catch {}
    content.querySelector('#sendGame').onclick = send
    content.querySelector('#getGame').onclick = receive
  }
  function back() {
    const b = document.createElement('button')
    b.className = 'back'
    b.textContent = 'Start over'
    b.onclick = reset
    content.append(b)
  }
  function problem(s, e) {
    if (s !== current) return
    stop()
    page('Pair again', '<p></p>')
    content.querySelector('p').textContent =
      e.status === 409
        ? 'The six digits didn’t match. No game was sent.'
        : e.status === 429
          ? 'Too many requests. Wait a minute before trying again.'
          : s.saving
            ? 'Couldn’t add the game. Check your browser storage and make sure you don’t have someone else’s seat here.'
            : s.packing
              ? 'This save is too large or incompatible. Open it here and try again after the next turn.'
              : s.sent
                ? 'Couldn’t confirm delivery. Check My saved games on the other device before trying again.'
                : 'The code expired, was already used or couldn’t connect. Get a new code on the device with the game.'
    back()
  }
  function form(s, pin, submit) {
    const f = content.querySelector('form'),
      input = f.querySelector('input'),
      b = f.querySelector('button')
    f.onsubmit = async (event) => {
      event.preventDefault()
      if (b.disabled || current !== s) return
      const value = input.value.replace(/[\s-]/g, '').toUpperCase()
      if (!(pin ? /^\d{6}$/ : /^[A-HJ-NP-Z2-9]{8}$/).test(value)) {
        note.textContent = pin
          ? 'Enter the six digits shown on the receiving device.'
          : 'Enter the eight letters and numbers from your first device.'
        return
      }
      b.disabled = true
      input.readOnly = true
      note.textContent = 'Connecting…'
      try {
        await submit(value)
      } catch (e) {
        problem(s, e)
      }
    }
  }
  function follow(s) {
    clearTimeout(s.timer)
    const poll = async () => {
      if (current !== s) return
      if (Date.now() >= s.until) return problem(s, {})
      if (!document.hidden) {
        try {
          const { phase } = await request(s, 'status')
          if (current !== s) return
          if (phase === 'closed') return problem(s, {})
          if (s.send && phase === 'paired' && !s.confirming) {
            s.confirming = true
            page(
              'Check the other screen',
              `<p>Only send if you’re holding the other device. This gives it access to your game.</p><form><label for="pairPin">Six digits on the receiving device</label><input id="pairPin" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" required><button>Send game</button></form>`
            )
            form(s, true, async (check) => {
              await request(s, 'approve', { check })
              if (current !== s) return
              s.sent = true
              await request(s, 'upload', { data: s.data })
              if (current !== s) return
              delete s.data
              page('Sending your game', '<p>Keep both screens open while the other device saves it.</p>')
            })
          }
          if (s.send && phase === 'saved') {
            s.complete = true
            stop()
            page(
              'Game received',
              '<p>Your original is still here. Continue on the other device.</p><button>Done</button>'
            )
            content.querySelector('button').onclick = () => panel.close()
            return
          }
          if (!s.send && phase === 'sent') {
            const { data } = await request(s, 'read')
            const game = await unpack(data)
            if (current !== s) return
            s.saving = true
            const link = await installGame(localStorage, game)
            s.complete = true
            const result = await request(s, 'ack').catch(() => null)
            refresh()
            if (current !== s) return
            stop()
            page(
              'Ready to play',
              `<p>${game.type === 'seat' ? 'You have the same online seat. Play from one screen at a time.' : 'Your copy is in My saved games. Send it back to continue on the first device. Copies don’t sync.'}</p><a id="playCopy">Continue game</a>`
            )
            content.querySelector('a').href = link
            if (!result)
              note.textContent = 'Saved here. Your other device may not have received confirmation.'
            return
          }
        } catch (e) {
          return problem(s, e)
        }
      }
      if (current === s) s.timer = setTimeout(poll, 2600)
    }
    s.timer = setTimeout(poll, 1300)
  }
  async function start(choice) {
    stop()
    const s = (current = { send: true, key: privateKey(), packing: true })
    page('Preparing your game', '<p>Checking the save…</p>')
    try {
      s.data = await pack(choice.snapshot())
      s.packing = false
      if (current !== s) return
      const { code, left } = await request(s, 'begin')
      if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) throw Error()
      if (current !== s) return
      Object.assign(s, { code, bound: true, until: Date.now() + left })
      page(
        'Open Wayfarers',
        `<p>On your other device, open <strong>wayfarers-play.pages.dev</strong>. Choose <strong>Play on another device</strong>, then <strong>Receive a game</strong>.</p><output>${code.slice(0, 4)} ${code.slice(4)}</output><p>Enter this code there within 3 minutes. Keep it private and leave both screens open.</p>`
      )
      follow(s)
    } catch (e) {
      problem(s, e)
    }
  }
  function send() {
    page(
      'Which game?',
      '<p>Solo and pass &amp; play make a copy. Online games share your seat. Wait for orders to save. Both devices keep access, so play on one at a time.</p>'
    )
    let items = []
    try {
      items = choices(localStorage)
    } catch {}
    if (!items.length) note.textContent = 'No saved games here. Open this page in the browser you played in.'
    for (const choice of items) {
      const { kind, clan, round, seed, ended, source } = choice
      const b = document.createElement('button')
      b.className = 'gameOption'
      const art = document.createElement('img'),
        label = document.createElement('span'),
        sub = document.createElement('small')
      art.src = __ASSET_ROOT__ + 'source/assets/roots' + (names[clan] ? clan : 0) + '.webp'
      art.alt = ''
      label.textContent = [names[clan], kind].filter(Boolean).join(' · ')
      sub.textContent =
        (ended ? 'Finished' : round ? 'Round ' + round : 'Lobby') +
        (seed ? ' · Map ' + seed : '') +
        (source ? ' · ' + source : '')
      label.append(sub)
      b.append(art, label)
      b.onclick = () => start(choice)
      content.append(b)
    }
    back()
  }
  function receive() {
    const s = (current = { key: privateKey() })
    page(
      'Receive a game',
      '<p>On your first device, choose <strong>Send from this device</strong> and pick your game.</p><form><label for="pairCode">Code on the first screen</label><input id="pairCode" placeholder="XXXX XXXX" autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" maxlength="11" required><button>Connect</button></form>'
    )
    form(s, false, async (code) => {
      s.code = code
      const { check, left } = await request(s, 'pair')
      if (!/^\d{6}$/.test(check)) throw Error()
      if (current !== s) return
      Object.assign(s, { bound: true, until: Date.now() + left })
      page(
        'Confirm on the first device',
        `<output>${check.slice(0, 3)} ${check.slice(3)}</output><p>Enter these digits on your first screen and choose <strong>Send game</strong>. Don’t give them to anyone else.</p>`
      )
      follow(s)
    })
    back()
  }
  panel.querySelector('.dismiss').onclick = () => panel.close()
  panel.onclose = () => {
    stop()
    content.replaceChildren()
  }
  open.onclick = () => {
    panel.showModal()
    reset()
  }
  if (location.hash === '#send' || location.hash === '#receive') {
    panel.showModal()
    location.hash === '#send' ? send() : receive()
    history.replaceState(null, '', location.pathname)
  }
}
