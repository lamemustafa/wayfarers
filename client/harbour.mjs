import { seatSlot, recentRoomsKey, roomId, roomSlot, roomFlags, invitation } from './persistence/keys.mjs'
import { Plates } from './assets/images.mjs'
import { Kin } from './people/customs.mjs'
import { $, G, S, ic, panel, planning } from './runtime/core.mjs'
import { Stands } from './online/spectator.mjs'
import { Table } from './table.mjs'
import { CatchUp } from './online/catch-up.mjs'
import { spreadWorld } from './online/spacing.mjs'
import { v } from './runtime/preferences.mjs'
import { session } from './runtime/session.mjs'
import { btn, folk, pic } from './ui/components.mjs'
import { over } from './runtime/selectors.mjs'
import { toast } from './ui/notifications.mjs'
import { close, show } from './ui/dialogs.mjs'
import { bell } from './online/bell.mjs'
import { benefit } from './setup/opening.mjs'
import { choose } from './runtime/selection.mjs'
import { formatNames } from './setup/preset.mjs'
import { option } from './setup/options.mjs'
import { canAct } from './runtime/mode.mjs'
import { stopStage } from './spectate/playback.mjs'
import { sendTable, watchTable } from './online/request.mjs'
import { useTable } from './transport.mjs'

// Shared lobby. The link identifies only a room. A separate, random browser
// key identifies one player. Never put a seat key in a link or share button.
const Harbour = (() => {
  let code = '',
    ticket = '',
    d = null,
    pick = null,
    retry = 0,
    busy = false,
    serial = 0,
    manager = '',
    stored = true
  const names = G.peoples.map((p) => p[0]),
    clans = [0, 1, 2, 3]
  const id = (x) => /^[a-f0-9]{32}$/.test(x)
  const flags = roomFlags(location)
  const slot = () => (planning ? roomSlot(code, flags) : seatSlot(code, false))
  const link = () => invitation(location, code, flags)
  const local = (k, x) => {
    try {
      if (x === undefined) return localStorage.getItem(k)
      if (x === null) localStorage.removeItem(k)
      else localStorage.setItem(k, x)
      return true
    } catch {
      return false
    }
  }
  const b = (k, text, css = '', more = '') => btn('har:' + k, text, css, more)
  const keyText = () => ticket.match(/.{1,4}/g).join('-')
  const free = (c) => !d.players.includes(c) && !d.bots.includes(c)
  const message = (t = '') => {
    if ($('quayMessage')) $('quayMessage').textContent = t
    else toast(t, 3200)
  }
  const copy = async (text, success) => {
    let ok = false
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        ok = true
      }
    } catch {}
    if (!ok) {
      const el = document.createElement('input')
      el.readOnly = true
      el.value = text
      el.className = 'clipboardField'
      $('body').append(el)
      el.select()
      el.setSelectionRange(0, text.length)
      try {
        ok = document.execCommand('copy')
      } catch {}
      if (ok) el.remove()
      else el.scrollIntoView({ block: 'nearest' })
    }
    message(ok ? success : 'Select and copy the text below.')
  }
  function showPage(html, title = 'Wayfarers', compact = false, stay = false) {
    const scroll = stay ? panel.scrollTop : 0,
      focus = stay ? document.activeElement?.dataset.op : null
    document.body.classList.add('onQuay')
    show(
      'harbour',
      title,
      `<section class="quay ${compact ? 'quaySmall' : ''}">
   <a class="menuReturn" href="./">Main menu</a><div class="quaySky" style="background-image:linear-gradient(0deg,#062f33e0,transparent 92%),url(${Plates.skyroad})">
    <div><small>${code ? 'Online game' : 'New game'}</small><strong>Wayfarers</strong></div>
    ${!code ? '' : b('copy', ic('flag', 18) + 'Copy link', 'quayCopy')}
   </div><div id="quayMessage" role="status" aria-live="polite"></div>${html}</section>`
    )
    document.title = title + ' · Wayfarers'
    const restore =
      focus &&
      Array.from(panel.querySelectorAll('[data-op]')).find((el) => el.dataset.op === focus && !el.disabled)
    ;(restore || panel.querySelector('h2[tabindex]'))?.focus({ preventScroll: true })
    panel.scrollTop = scroll
  }
  const title = (t) => '<h2 tabindex="-1">' + t + '</h2>'
  function backup() {
    return (
      '<details class="harKey"><summary>Save my private seat key</summary><p>Keep this for a different browser. Anyone with this key can play your turn.</p><input aria-label="Private seat key" readonly onclick="this.select()" value="' +
      keyText() +
      '">' +
      b('key', 'Copy private key', 'wide key') +
      '</details>'
    )
  }
  function recover() {
    return (
      '<div class="recoverKey"><label>Private seat key<input id="joinKey" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="Paste your key" maxlength="55"></label>' +
      b('return', 'Find my seat', 'wide main') +
      '</div>'
    )
  }
  function world() {
    const c = d.config
    const setup = `<div class="setup chartSetup">${title('Set up the map')}
   <input id="cMode" type="hidden" value="${Object.keys(formatNames).indexOf('dominion')}">
   <div class="pair">${option('peaceLength', 'Opening truce', ['Off', '2 rounds', '3 rounds', '5 rounds'], [0, 2, 3, 5].indexOf(d.policy.quiet))}${option('turnPace', 'Time to finish', ['No clock', '45 seconds', '90 seconds', '3 minutes'], [0, 45, 90, 180].indexOf(d.policy.pace))}</div>
   <p class="clockExplain" id="paceHint"></p>
   <p id="howWin"></p><label id="lastRound" hidden>Rounds<input id="cLimit" type="number" value="${c.limit}" min="5" max="99"></label>
   <div class="pair">${option('cTerrain', 'Land and water', S.lands, c.land)}${option(
     'cSize',
     'Map size',
     S.sizes.map((a) => a[0]),
     c.size
   )}</div>
   <div class="pair">${option('cFirst', 'First tie-break', ['Player 1', 'Player 2', 'Random'], c.first < 0 ? 2 : c.first)}${option('cStart', 'Starting places', ['Home bays', 'Random bays'], +c.roam)}</div>
   <div class="pair">${option('cGift', 'Extra discovery', ['None', 'Random for all'], c.gift ? 1 : 0)}${d.secure ? option('cSpread', 'Capital spacing', ['Standard', 'More room'], Number(!!c.spread)) : '<label>Map number<input id="cSeed" type="number" min="1" max="999999" value="' + c.seed + '"></label>'}</div>
   ${d.secure ? '<p class="clockExplain">The server draws a private map when you start. More room looks for a wider gap between capitals.</p>' : b('space', 'Find more room to build', 'wide gapCheck')}<p id="gapNote" role="status"></p>
   <div class="harPair">${b('back', 'Cancel', 'key')}${b('apply', 'Use this map', 'main')}</div></div>`
    showPage(setup, 'Map settings', true)
    const update = () => {
      const style = Object.keys(formatNames)[+$('cMode').value],
        n = +$('cSize').value
      $('lastRound').hidden = style !== 'season'
      $('howWin').textContent = {
        dominion: 'Protect your capital. Take the last rival capital.',
        season: 'Most renown wins at the end of the last round.',
        crown: 'Hold ' + S.sizes[n][3] + ' renown and a Sunstone or rival capital for two rounds.',
        wake: 'Hold three lights and a crowned City for two rounds.',
      }[style]
    }
    const explainClock = () => {
      const i = +$('turnPace').value,
        quiet = [0, 2, 3, 5][+$('peaceLength').value]
      $('paceHint').textContent =
        (quiet ? 'Fighting starts in round ' + (quiet + 1) + '. ' : 'You can attack from round 1. ') +
        (!i
          ? 'Take as long as you need.'
          : 'With friends, the first person to lock starts the timer. At zero, saved orders play. You can add 45 seconds once each round. No timer against bots alone.')
    }
    $('turnPace').onchange = $('peaceLength').onchange = explainClock
    explainClock()
    $('cMode').onchange = $('cSize').onchange = update
    update()
    for (const k of ['cSeed', 'cStart', 'cFirst', 'cMode', 'cSize', 'cGift', 'cTerrain'])
      $(k)?.addEventListener('input', () => {
        $('gapNote').textContent = ''
      })
  }

  const settingsLine = () =>
    S.sizes[d.config.size][0] +
    ' ' +
    S.lands[d.config.land] +
    ' · ' +
    formatNames[d.config.style] +
    (d.config.style === 'season' ? ' · ' + d.config.limit + ' rounds' : '')
  function openPage(stay = false) {
    const host = d.seat === 0,
      mine = d.players[d.seat],
      joined = mine != null,
      total = d.players.length + d.bots.length
    const available = clans.filter(free)
    if (pick == null || (!free(pick) && pick !== mine)) pick = mine ?? available[0] ?? null
    const switching = joined && pick !== mine
    const cards = clans
      .map((c) => {
        const p = d.players.indexOf(c),
          own = c === mine,
          bot = d.bots.includes(c)
        const note = own ? 'You' : bot ? 'Bot' : p >= 0 ? 'Player ' + (p + 1) : 'Open'
        return b(
          'pick:' + c,
          pic('roots' + c) + '<strong>' + names[c] + '</strong><small>' + note + '</small>',
          'clanCard',
          ((p >= 0 && !own) || bot ? 'disabled ' : '') +
            'aria-pressed="' +
            (pick === c) +
            '" aria-label="' +
            names[c] +
            ', ' +
            note +
            '" style="--crest:' +
            G.peoples[c][3] +
            '"'
        )
      })
      .join('')
    const h = pick != null ? Kin.homes[pick] : null
    const offer = h
      ? `<div class="homelandCard">${pic('cove' + pick)}<div><b>${h.place}</b><p>${benefit(pick, d.config.style)}</p></div></div>`
      : d.bots.length
        ? '<p>Ask the host to remove a bot, or return with your seat key.</p>'
        : '<p>Returning to this game? Use your private seat key.</p>'
    const action =
      (!joined || switching) && h
        ? b(
            'join',
            (switching ? 'Switch to ' : !d.players.length ? 'Host as ' : 'Join as ') + names[pick],
            'quayAction'
          )
        : ''
    const small = !code
      ? 'Pick a tribe to open your private room. Then invite friends or add bots.'
      : joined
        ? host
          ? 'You can change tribes until the game starts.'
          : 'You’re in. The host starts the match.'
        : !available.length
          ? 'All four places are taken.'
          : d.players.length
            ? 'Pick an open tribe. Each player needs their own device.'
            : 'The first player to join hosts this room. Pick your tribe first, then share the link.'
    const map = `<div class="quayMap">${ic('map', 24)}<div><strong>${settingsLine()}</strong><small>${d.secure ? (d.config.spread ? 'Private map · More room' : 'Private map') : 'Map ' + d.config.seed} · ${d.config.roam ? 'Random starts' : 'Home bays'}${d.config.gift ? ' · Random extra skill' : ''}</small></div>${host ? b('world', 'Change', 'linkBtn') : ''}</div>`
    const botRow = host
      ? `<div class="addBoats">${b('minus', '−', 'key', 'aria-label="Remove last bot" ' + (d.bots.length ? '' : 'disabled'))}<strong>${d.bots.length} ${d.bots.length === 1 ? 'bot' : 'bots'}</strong>${b('add', '+ Add bot', 'key', available.length ? '' : 'disabled')}</div>`
      : ''
    const occupied =
      d.players
        .map(
          (c, i) =>
            `<li>${pic('roots' + c)}<b>${names[c]}</b><span>${i === d.seat ? 'You' : i === 0 ? 'Host' : 'Player ' + (i + 1)}${!i && host ? ' · Host' : ''}</span>${host && i > 0 ? b('remove:' + i, 'Remove', 'linkBtn', 'aria-label="Remove ' + names[c] + '"') : ''}</li>`
        )
        .join('') +
      d.bots
        .map(
          (c) =>
            `<li>${pic('roots' + c)}<b>${names[c]}</b><span>Bot</span>${host ? b('bot:' + c, 'Remove', 'linkBtn', 'aria-label="Remove ' + names[c] + ' bot"') : ''}</li>`
        )
        .join('')
    const play = host
      ? b(
          'start',
          total > 1
            ? 'Start game · ' +
                d.players.length +
                (d.players.length === 1 ? ' human' : ' humans') +
                (d.bots.length ? ' + ' + d.bots.length + (d.bots.length === 1 ? ' bot' : ' bots') : '')
            : 'Add a friend or bot to start',
          'quayAction',
          total < 2 || switching ? 'disabled' : ''
        )
      : ''
    const extra = switching ? '<p>Confirm the change or select your current tribe.</p>' : ''
    const backupOpen = panel.querySelector('.harKey[open]') != null
    showPage(
      `<div class="quayColumns ${host ? 'quayHosting' : code ? '' : 'newHost'}"><div class="quayLeft">${title(joined ? (switching ? 'Change your tribe' : 'Your tribe') : 'Choose your tribe')}<p>${small}</p>
   <div class="clanLine">${cards}</div>${offer}${action}
   ${!code ? '' : joined ? (stored ? '' : '<p>Storage is off. Copy your seat key before leaving.</p>') + backup() : b('restore', 'Already joined? Use a seat key', 'linkBtn findSeat')}
   </div><div class="quayRight" ${code ? '' : 'hidden'}><div class="fleetHead"><h3>${host ? 'Your players' : 'Players'}</h3><span>${total} of 4</span></div>
   ${host && total < 4 ? '<p class="hostTip">Share the link with friends. Fill open places with bots.</p>' : ''}
   ${occupied ? '<ul class="clanList">' + occupied + '</ul>' : '<p>No one has joined yet.</p>'}${botRow}<p class="termsLine"><b>Plan together · No undo</b> · ${d.players.length < 2 && host ? (d.policy.quiet ? 'No attacks until round ' + (d.policy.quiet + 1) : 'Fight from round 1') : Table.rules(d.policy)}<small>${d.players.length < 2 && host ? 'Playing against bots? Take your time. The timer only applies with friends.' : d.policy.pace ? 'You plan together. The first to lock starts the timer. At zero, saved orders play.' : 'Finish your plan, then lock. Everyone’s orders play together.'}</small></p><small class="spectateRule">After defeat, watch shared battlefields two completed rounds behind.</small>${map}${play}${extra}
   ${joined && !host ? b('leave', 'Leave lobby', 'linkBtn') : ''}
   <p class="quayFoot">${joined ? 'Return with this link in the same browser.' : 'No account needed.'}</p>
   </div></div>`,
      'Shared lobby',
      false,
      stay
    )
    if (backupOpen && panel.querySelector('.harKey')) panel.querySelector('.harKey').open = true
  }
  const signalLost = () =>
    message('Can’t reach the game server. Check your connection and keep this tab open.')
  function poll() {
    if (!code) return
    const tag = ++serial
    clearTimeout(retry)
    retry = setTimeout(
      async () => {
        if (tag !== serial || busy) return
        try {
          const q = await watchTable({ op: 'look', code, ticket, version: d.version })
          if (tag !== serial) return
          if (!q.same) return receive(q, d.stage === q.stage)
          if ($('quayMessage')?.textContent.startsWith('Can’t reach')) message()
        } catch {
          if (tag !== serial) return
          signalLost()
        }
        poll()
      },
      document.hidden ? 4600 : 1250
    )
  }
  function rememberRoom(d) {
    if (code && d.seat >= 0) {
      try {
        const recent = JSON.parse(local(recentRoomsKey) || '[]').filter(
          (x) => roomId(x) !== roomId({ code, ...flags })
        )
        const clan = d.s ? G.clan(d.s, d.seat) : d.players[d.seat]
        local(
          recentRoomsKey,
          JSON.stringify([
            {
              code,
              ...flags,
              clan,
              round: d.s?.round || 0,
              end: d.s?.winner != null,
              seed: d.s?.seed ?? d.config?.seed,
            },
            ...recent,
          ])
        )
      } catch {}
    }
  }
  function receive(info, stay = false) {
    if (info.watching) {
      stopStage()
      document.body.classList.remove('onQuay', 'covered')
      return Stands.arrive(info, code, ticket)
    }
    if (info.error) {
      showPage(
        '<div class="quayLeft">' +
          title('Room unavailable') +
          '<p>Check the invitation with your host.</p>' +
          b('reload', 'Try again', 'wide main') +
          '</div>',
        'Room unavailable',
        true
      )
      return
    }
    if (info.resigned) {
      clearTimeout(retry)
      serial++
      showPage(
        '<div class="quayLeft">' +
          title('You left this game') +
          '<p>A bot plays your tribe now.</p><a class="quayAction" href="./">Main menu</a></div>',
        'You left this game',
        true
      )
      return
    }
    d = info
    if (!d.s) rememberRoom(d)
    if (d.s) {
      clearTimeout(retry)
      serial++
      stopStage()
      document.body.classList.remove('onQuay', 'covered')
      session.room = { shared: true, code, ticket, seat: d.seat, version: d.version }
      close()
      useTable(d)
      if (d.recovered) toast('Previous checkpoint restored. Check the map before playing.', 4600)
      d = null
      return
    }

    clearTimeout(session.roomWait)
    session.room = null
    if (d.stage === 'paused') {
      CatchUp.reset()
      bell.stop()
      v.s = session.game = session.world = null
      session.history = []
      v.opts = []
    }
    if (d.stage === 'open') openPage(stay)
    else if (d.seat < 0) {
      showPage(
        `<div class="quayLeft">${title('Rejoin your tribe')}<p>This game has already started. Use your original browser or enter the private key for your seat.</p>${recover()}</div>`,
        'Rejoin your tribe',
        true
      )
      return
    } else if (d.stage === 'paused') {
      local(slot() + '.draft', null)
      const clan = d.players[d.seat]
      showPage(
        `<div class="quayLeft holdPage">${pic('roots' + clan)}
    ${title('Game saved')}<p>Round ${d.round} · ${settingsLine()}</p>
    <p><b>${names[clan]} is your tribe.</b> ${d.turn === d.seat ? 'Your move when you return.' : 'Player ' + (d.turn + 1) + ' goes next.'} ${d.pending ? d.pending + ' unsent ' + (d.pending === 1 ? 'order saved.' : 'orders saved.') : ''}</p>
    ${b('resume', 'Resume game', 'quayAction')}
    <p>You can close this tab. Return with the same link in this browser.</p>${backup()}</div>`,
        'Game saved',
        true
      )
    }
    if (d.recovered) message('The last save was damaged. The previous checkpoint was recovered.')
    poll()
  }
  function restoreDraft(info) {
    if (!session.room?.shared || info.locked || info.seat !== session.game.turn || over()) return 0
    let groups = info.draft || []
    try {
      const mine = JSON.parse(local(slot() + '.draft'))
      if (
        !info.recovered &&
        mine?.version === info.version &&
        mine.seat === session.player &&
        Array.isArray(mine.groups) &&
        groups.flat().every((a, i) => mine.groups.flat()[i] && G.same(a, mine.groups.flat()[i]))
      )
        groups = mine.groups
    } catch {}
    if (!groups?.length) return 0
    let copy = structuredClone(session.game),
      remaining = info.accepted || 0
    const list = []
    // Rebuild review history, then install the server's checkpoint exactly
    // once. Local-only suffixes may extend it, never replace a saved prefix.
    try {
      for (const group of groups) {
        const at = group[0].i,
          who = G.army(copy, session.player)
        const before = {
          s: JSON.stringify(copy),
          routes: {},
          notes: 0,
          mode: 'unit',
          target: null,
          sel:
            at < 0 ? ((who.find((u) => !u.done) || who[0])?.at ?? session.world.spawns[session.player]) : at,
          cam: { ...v.cam },
        }
        if (!G.unit(copy, before.sel) || group[0].k === 'train')
          before.mode = G.town(copy, before.sel) ? 'town' : 'land'
        for (const order of group) {
          if (remaining > 0 && info.preview) {
            if (!--remaining) copy = structuredClone(info.preview)
            else G.execute(copy, order)
          } else if (!G.execute(copy, order)) throw Error()
        }
        if (group.length === 1) before.order = group[0]
        else before.orders = group
        list.push(before)
      }
    } catch {
      // An outdated, device-only suffix must not strand accepted orders.
      if (info.preview && groups !== info.draft) return restoreDraft({ ...info, recovered: true })
      return -1
    }
    session.game = copy
    session.world = G.W(session.game)
    session.history = list
    const last = groups.at(-1).at(-1),
      at = last.k === 'hit' ? last.i : last.j
    if (G.unit(session.game, at)?.p === session.player) {
      v.sel = at
      v.mode = 'unit'
    } else choose()
    return list.length
  }
  const groups = () =>
    session.history.map((h) => h.orders || [h.order]).map((g) => g.map(({ k, i, j, v }) => ({ k, i, j, v })))
  function remember() {
    if (session.room?.shared && canAct() && !v.busy) {
      const list = groups()
      session.room.localFailed = !local(
        slot() + '.draft',
        JSON.stringify({ version: session.room.version, seat: session.player, groups: list })
      )
      if (planning) Table.draft(list)
    }
  }
  function gameInfo() {
    if (planning)
      return show(
        'sharedRoom',
        'Planning room',
        '<p data-trial-time role="status"></p><p>Only saved orders count if time runs out. Keep this tab open until they save. To switch devices, keep your seat key private. <a href="./">Main menu</a></p>' +
          b('copy', 'Copy planning link', 'wide main') +
          bell.row() +
          '<p id="quayMessage" role="status"></p>' +
          backup() +
          btn('close', 'Back', 'wide')
      )
    show(
      'sharedRoom',
      'Your game',
      `<div class="wifiShare"><div class="hostName">${pic('roots' + G.clan(session.game, session.player))}<div><strong>${folk(session.player)[0]} · Player ${session.player + 1}</strong><small>Round ${session.game.round} · ${formatNames[session.game.style]}</small></div></div>
   <p>End turn saves everyone’s progress online. ${canAct() ? 'Save & pause also keeps the orders you haven’t sent.' : 'Only the active player can pause during a turn.'}</p>
   ${canAct() ? b('pause', 'Save & pause', 'wide main') : ''}
   ${b('copy', 'Copy shared link', 'wide')}${bell.row()}
   <p id="quayMessage" role="status"></p>${backup()}<p>Reopen the shared link in this browser to return. Keep your key private.</p>${btn('close', 'Back to the map', 'wide')}</div>`
    )
  }
  async function send(command) {
    if (busy) return
    const [, k, i] = command.split(':'),
      n = +i
    if (k === 'key') return copy(keyText(), 'Private key copied. Keep it for yourself.')
    if (k === 'copy') return copy(link(), 'Link copied. Send it to friends you want to invite.')
    if (k === 'reload') return location.reload()
    if (k === 'pick') {
      if (free(n) || d.players[d.seat] === n) {
        pick = n
        openPage(true)
      }
      return
    }
    if (k === 'space') return spreadWorld(d)
    if (k === 'world') {
      serial++
      clearTimeout(retry)
      return world()
    }
    if (k === 'restore') {
      serial++
      clearTimeout(retry)
      return showPage(
        '<div class="quayLeft">' +
          title('Use a seat key') +
          recover() +
          b('back', 'Back to lobby', 'wide') +
          '</div>',
        'Recover a seat',
        true
      )
    }
    if (k === 'remove') {
      serial++
      clearTimeout(retry)
      return showPage(
        '<div class="quayLeft">' +
          title('Remove ' + names[d.players[n]] + '?') +
          '<p>That player can rejoin before the game starts.</p>' +
          b('drop:' + n, 'Remove player', 'wide attack') +
          b('back', 'Keep player', 'wide') +
          '</div>',
        'Change players',
        true
      )
    }
    if (k === 'back') return receive(d)
    let op = k,
      data = {}
    if (k === 'return') {
      const token = $('joinKey').value.toLowerCase().replace(/[\s-]/g, '')
      if (!id(token)) return message('Enter all 32 characters of your private key.')
      op = 'look'
      data.ticket = token
    }
    if (k === 'drop') {
      op = 'remove'
      data.seat = n
    }
    if (k === 'apply') {
      const value = (j) => +$(j).value
      for (const j of ['cSeed', 'cLimit'])
        if ($(j) && !$(j).closest('label').hidden && (!$(j).value || !$(j).checkValidity()))
          return $(j).reportValidity()
      const style = Object.keys(formatNames)[value('cMode')]
      op = 'world'
      data.policy = { quiet: [0, 2, 3, 5][value('peaceLength')], pace: [0, 45, 90, 180][value('turnPace')] }
      data.config = {
        style,
        land: value('cTerrain'),
        size: value('cSize'),
        ...(d.secure ? { spread: !!value('cSpread') } : { seed: value('cSeed') }),
        limit: style === 'season' ? value('cLimit') : S.sizes[value('cSize')][4],
        roam: !!value('cStart'),
        first: value('cFirst') === 2 ? -1 : value('cFirst'),
        gift: value('cGift') ? 5 : 0,
      }
    }
    if (k === 'join') {
      data.clan = pick
      if (!code) op = 'host'
    }
    if (['bot', 'add', 'minus'].includes(k)) {
      op = 'bot'
      data.clan = k === 'add' ? clans.filter(free).at(-1) : k === 'minus' ? d.bots.at(-1) : n
    }
    if (k === 'pause') {
      if (planning) return
      if (!canAct() || !session.room?.shared || v.busy) return
      data.groups = groups()
    }
    busy = true
    serial++
    clearTimeout(retry)
    const button = document.activeElement
    if (button?.tagName === 'BUTTON') button.disabled = true
    try {
      const q = await sendTable({
        op,
        code,
        ticket,
        version: k === 'return' ? undefined : (session.room?.version ?? d?.version),
        ...data,
        creator: manager || undefined,
      })
      if (op === 'host') {
        if (!id(q.code) || q.seat !== 0) throw Error('offline')
        code = q.code
        stored = local(slot(), ticket)
        window.history.replaceState(null, '', location.pathname + '#join=' + code)
      }
      if (k === 'return') {
        if (q.seat == null || q.seat < 0)
          return message('This key doesn’t match a player here. Check the room link and key.')
        ticket = data.ticket
        stored = local(slot(), ticket)
      }
      if (q.error === 'taken' || q.error === 'full') {
        pick = null
        receive(await sendTable({ op: 'look', ticket, code }))
        message('That tribe just joined. Choose an open tribe.')
        return
      }
      if (k === 'leave') pick = null
      receive(q, k === 'add' || k === 'minus' || k === 'bot')
    } catch (e) {
      if (e.message === 'conflict' && !manager) {
        try {
          receive(await sendTable({ op: 'look', code, ticket }))
          message('The room changed. Check the latest choices.')
          return
        } catch {}
      }
      if (k === 'pause') message('Save was not confirmed. Keep this tab open and try again.')
      else signalLost()
      if (code && d && panel.dataset.kind === 'harbour' && !['return', 'apply'].includes(k)) poll()
    } finally {
      busy = false
      if (button?.isConnected) button.disabled = false
    }
  }
  async function enter(type, value) {
    const dash = false
    manager = dash ? value : ''
    code = dash ? '' : value
    document.body.classList.add('onQuay')
    try {
      if (type === 'host') {
        ticket = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
          v.toString(16).padStart(2, '0')
        ).join('')
        d = {
          stage: 'open',
          players: [],
          bots: [],
          seat: -1,
          config: { style: 'dominion', land: 0, size: 1, roam: true },
          policy: { pace: 90, quiet: 3 },
        }
        return openPage()
      }
      ticket = local(slot())
      if (!id(ticket)) {
        ticket = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
          v.toString(16).padStart(2, '0')
        ).join('')
        stored = local(slot(), ticket)
      }
      receive(await sendTable({ op: 'look', code, ticket }))
    } catch {
      showPage(
        '<div class="quayLeft">' +
          title('Can’t reach the room') +
          '<p>Check your connection and open your invitation again.</p>' +
          b('reload', 'Try again', 'wide main') +
          '</div>',
        'Room unavailable',
        true
      )
    }
  }
  return { enter, send, receive, restoreDraft, remember, rememberRoom, gameInfo }
})()

export { Harbour }
