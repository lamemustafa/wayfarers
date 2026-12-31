import { Plates } from '../assets/images.mjs'
import { Kin } from '../people/customs.mjs'
import { $, G, S, ic, panel, put } from '../runtime/core.mjs'
import { sharedDevice, v, wifiLobby } from '../runtime/preferences.mjs'
import { btn, pic } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { benefit, titleFor } from './opening.mjs'
import { coastSilhouette } from './shape.mjs'
import { formatNames, preset, types } from './preset.mjs'
import { session } from '../runtime/session.mjs'
import { watching } from '../runtime/mode.mjs'
import { cameraDeck } from '../spectate/playback.mjs'

const option = (id, title, list, value) =>
  `<label>${title}<select id="${id}">${list.map((a, j) => `<option value="${j}" ${j === value ? 'selected' : ''}>${a}</option>`).join('')}</select></label>`

const choice = (group, value, title, copy, selected) =>
  `<button type="button" class="setupChoice" data-choice="${group}" data-value="${value}" aria-pressed="${selected}"><b>${title}</b><small>${copy}</small></button>`

// Draw a fresh map number only at setup. Skip the current number on a
// reroll even if the browser happens to draw the same value twice.
function newSeed(previous = session.game?.seed) {
  const skip = Number.isInteger(previous) && previous > 0 && previous <= 999999
  const draw = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
  const seed = 1 + Math.floor(draw * (skip ? 999998 : 999999))
  return skip && seed >= previous ? seed + 1 : seed
}
function fresh() {
  if (wifiLobby)
    return {
      seed: newSeed(),
      size: 1,
      land: 0,
      count: 4,
      cl: 0,
      first: 0,
      options: {
        mode: 'room',
        humans: 2,
        style: 'dominion',
        roam: true,
        rival: 4,
        gift: 0,
        shufflePeople: false,
        limit: 30,
      },
    }
  if (sharedDevice)
    return {
      seed: newSeed(),
      size: 1,
      land: 0,
      count: 4,
      cl: 0,
      first: 0,
      options: {
        mode: 'pass',
        humans: 2,
        style: 'dominion',
        roam: true,
        rival: 4,
        gift: 0,
        shufflePeople: false,
        limit: 30,
      },
    }
  return {
    seed: newSeed(),
    size: 2,
    land: Math.floor(Math.random() * 5),
    count: 2,
    cl: 0,
    first: 0,
    options: {
      mode: 'solo',
      varied: true,
      style: 'dominion',
      roam: true,
      rival: 4,
      gift: 0,
      shufflePeople: false,
      limit: 36,
    },
  }
}
function lobby(c) {
  if (v.busy) return
  if (watching()) {
    session.paused = true
    clearTimeout(session.watchTimer)
    cameraDeck()
  }
  session.draft = c
  titleFor(c.options.style)
  const o = c.options,
    team = G.peoples[c.cl],
    desc = {
      wake: 'Keep three lights and a crowned City for two dusks.',
      dominion: 'Take the last rival capital.',
      season: 'Lead in renown after ' + o.limit + ' rounds.',
      crown: 'Hold the crown for two rounds.',
    }
  const crew = G.peoples
    .map(([title, , , shade], i) =>
      btn(
        'crew:' + i,
        pic('roots' + i) + '<span>' + title + '</span>',
        'ensign',
        `aria-pressed="${i === c.cl && !o.shufflePeople}" aria-label="${title}" style="--flag:${shade}"`
      )
    )
    .join('')
  const people =
    o.mode === 'room' || o.mode === 'pass'
      ? (o.humans || c.count) +
        ' people' +
        (c.count > o.humans
          ? ' + ' + (c.count - o.humans) + (c.count - o.humans === 1 ? ' bot' : ' bots')
          : '')
      : o.mode === 'solo'
        ? c.count - 1 + ' bot' + (c.count === 2 ? '' : 's')
        : types[o.mode]
  show(
    'lobby',
    'Wayfarers',
    `<div class="harbor"><a class="menuReturn" href="./">Main menu</a>
 <div class="horizon" style="background-image:url(${Plates.skyroad})">
 ${btn('pearDemo', pic('pear7a') + 'Pearward story', 'pearVisit', 'aria-label="Pearward story"')}<div class="mast"><div>Wayfarers</div><b>${formatNames[o.style]}</b></div></div>
 <div class="berth">
 <div class="voyager"><div class="eyeline">Choose your people</div><div class="ensigns">${crew}</div>
 <div class="ballad">${o.shufflePeople ? '' : pic('cove' + c.cl, 'capitalArt')}<h2>${o.shufflePeople ? 'A chance voyage' : team[0]}</h2>${o.shufflePeople ? '' : '<b class="placeName">' + Kin.homes[c.cl].place + ' · ' + Kin.homes[c.cl].animal + '</b>'}<p>${o.shufflePeople ? 'The tide chooses a people for you.' : Kin.homes[c.cl].story}</p>
 <div class="gift">${ic(o.shufflePeople ? 'compass' : G.tech[c.cl][4], 24)}<span>${o.shufflePeople ? 'Discover your gift at landfall.' : benefit(c.cl, o.style)}</span></div></div>
 <div class="setcourse">
 ${!session.room && o.mode !== 'room' ? btn('learn', ic('foot', 22) + '<span>Learn to play<small>Move, build and fight in a practice game</small></span>' + ic('next', 19), 'firstSteps') : o.mode === 'room' ? '<div class="roomRibbon">' + ic('ship', 26) + '<span><b>Play on separate devices</b><small>Choose players below. Get a link for each friend.</small></span></div>' : ''}
 ${btn('configure', ic('compass', 32) + '<span><b>' + (o.mode === 'room' ? '' : formatNames[o.style] + ' · ') + people + '</b><small>' + S.sizes[c.size][0] + ' ' + S.lands[c.land].toLowerCase() + ' · ' + (o.varied ? 'Varied starts' : o.roam ? 'Random starts' : 'Home bays') + '</small></span><strong>Change ›</strong>', 'course')}
 ${btn('sail', ic('ship', 27) + (o.mode === 'watch' ? 'Watch match' : o.mode === 'room' ? 'Create room' : o.mode === 'pass' ? 'Pass & play' : 'Set sail'), 'sail')}
 <div class="goalLine">${desc[o.style]}${o.mode === 'room' ? ' Choose a tribe and invite friends.' : o.mode === 'pass' ? ' Take turns on this device. Pass it when you see the next player’s name.' : o.mode === 'solo' ? ' On your turn, bots wait until you tap End turn.' : ''}${session.hasGame && o.mode !== 'room' ? ' Replaces your save.' : ''}</div>
 <div class="coastKey">${o.mode === 'room' ? '<span class="wifiSeed">Map ' + c.seed + '</span>' : btn('coast', ic('map', 17) + ' ' + preset(c) + ' · Use code')}${btn('reroll', 'New map')}</div></div></div>
 </div>${session.hasGame ? btn('resume', ic('close', 24), 'backHome', 'aria-label="Return to match"') : ''}</div>`
  )
}
function settings(config = session.draft) {
  if (v.busy) return
  session.draft = config
  if (watching()) {
    session.paused = true
    clearTimeout(session.watchTimer)
    cameraDeck()
  }
  const o = config.options || {},
    m = Object.keys(types).indexOf(o.mode || 'solo'),
    style = Object.keys(formatNames).indexOf(o.style || 'crown')
  show(
    'settings',
    'Plan a voyage',
    `<div class="setup">
 <div class="voyage chartCoast"><canvas id="tidemap" width="360" height="230" role="img"></canvas><div id="founders"></div></div>
 <div class="forecastKey"><span id="worldCode"></span>${btn('random', ic('compass', 16) + ' Reroll', 'remap')}</div>
 <section class="setupStep"><div class="setupLead"><b>How will you play?</b><small id="modeHint"></small></div>
 <div class="setupChoices" id="modeChoices" role="group" aria-label="How will you play?"></div>
 <select id="kind" class="choiceValue" aria-hidden="true" tabindex="-1">${Object.values(types)
   .map((name, j) => `<option value="${j}" ${j === m ? 'selected' : ''}>${name}</option>`)
   .join('')}</select></section>
 <section class="setupStep"><div class="setupLead"><b id="partyLabel">How many rivals?</b><small id="partyHint"></small></div>
 <div class="setupChoices partyChoices" id="partyChoices" role="group" aria-labelledby="partyLabel"></div>
 <select id="rivals" class="choiceValue" aria-hidden="true" tabindex="-1"><option value="0" ${config.count === 2 ? 'selected' : ''}>Two</option><option value="1" ${config.count === 3 ? 'selected' : ''}>Three</option><option value="2" ${config.count === 4 ? 'selected' : ''}>Four</option></select>
 <p class="scenario setupReadout" id="seats" aria-live="polite"></p></section>
 <details class="courseDetails" id="courseRules"><summary><span>Course & rules</span><small id="courseSummary"></small></summary><div class="courseFields">
 <div class="pair single">${option('style', 'Match goal', Object.values(formatNames), style)}</div>
 <p class="scenario" id="scenario"></p>
 <div class="seatMatch" id="humanMatch">${option('humans', 'People playing', ['None', 'One', 'Two', 'Three', 'Four'], o.humans ?? 2)}</div>

 <div id="deadline"><label>Rounds<input id="rounds" type="number" min="5" max="99" value="${o.limit || 20}"></label></div>
 <div class="pair">${option('shape', 'Geography', S.lands, config.land)}${option(
   'size',
   'World size',
   S.sizes.map(([n, x, y]) => n + ' · ' + x + '×' + y),
   config.size
 )}</div>
 <details id="extras"><summary>People, skills & map seed</summary>
 <div class="pair">${option('people', 'First people', [...G.peoples.map((p) => p[0]), 'Random'], o.shufflePeople ? 4 : config.cl)}${option('gift', 'Extra skill', [...G.gifts.map((x) => x[0]), 'Random for all'], o.gift || 0)}</div>
 <p class="scenario" id="homegift"></p>
 <div class="pair">${option('roam', 'Starts', ['Home bays', 'Random bays', 'Varied starts'], o.varied ? 2 : Number(!!o.roam))}${option('seat', 'First move', ['Player one', 'Player two', 'Random'], config.first < 0 ? 2 : config.first)}</div>
 <div class="seedRow"><label>Map seed<input id="seed" type="number" min="1" max="999999" value="${config.seed}"></label></div>
 <p class="caption">For an old map, enter its number and match the original settings. For a varied solo start, use the full coast code or select Varied starts after entering the number.</p></details></div></details>
 <details class="courseDetails"><summary><span>Load a coast</span><small>Use a saved map code</small></summary><label>Paste a starting code<input id="coastInput" maxlength="55"></label>${btn('import', 'Preview coast', 'wide')}<small id="issue"></small></details></div>
 <div class="launch">${btn('surprise', ic('compass', 21) + ' Surprise me', 'key')}${btn('start', 'Start match', 'gold')}</div>`
  )
  let mode = m
  const party = (k, players) => {
    const titles =
        k === 0
          ? ['1 bot', '2 bots', '3 bots']
          : k === 1
            ? ['2 people', '3 people', '4 people']
            : k === 2
              ? ['2 players', '3 players', '4 players']
              : ['2 friends', '3 friends', '4 friends'],
      copies =
        k === 0
          ? ['A focused first voyage', 'More pressure on the coast', 'A crowded coast']
          : k === 1
            ? ['A simple handoff', 'Three turns per round', 'Four turns per round']
            : k === 2
              ? ['A short match to follow', 'A busier match to follow', 'A full match to follow']
              : ['Private link after launch', 'Private links after launch', 'Private links after launch']
    return titles.map((title, i) => choice('party', i + 2, title, copies[i], players === i + 2)).join('')
  }
  const modes = (selected) =>
    [
      ['solo', 'Play solo', 'Choose a people. Bots wait for your turn.'],
      ['pass', 'Share this device', 'Pass it between turns. The map stays covered.'],
      ['watch', 'Watch a match', 'See bot players explore without taking a side.'],
      ['room', 'Play online', 'Create private links for friends on their devices.'],
    ]
      .slice(0, wifiLobby || config.options?.mode === 'room' ? 4 : 3)
      .map(([key, title, copy], i) => choice('mode', i, title, copy, selected === i))
      .join('')
  const choose = (event) => {
    const button = event.target.closest('button[data-choice]')
    if (!button) return
    if (button.dataset.choice === 'mode') {
      const k = +button.dataset.value,
        players = +$('rivals').value + 2
      $('kind').value = k
      $('humans').value = k === 0 ? 1 : k === 2 ? 0 : players
      mode = k
    } else {
      const players = +button.dataset.value
      $('rivals').value = players - 2
      const k = +$('kind').value
      $('humans').value = k === 0 ? 1 : k === 2 ? 0 : players
    }
    update()
    button.focus({ preventScroll: true })
  }
  $('modeChoices').addEventListener('click', choose)
  $('partyChoices').addEventListener('click', choose)
  const update = () => {
    const h = $('humans'),
      players = +$('rivals').value + 2,
      k = +$('kind').value
    $('roam').options[2].disabled = k !== 0
    if (k !== 0 && $('roam').value === '2') $('roam').value = '1'
    h.disabled = k !== 1 && k !== 3
    for (const opt of h.options) opt.disabled = +opt.value < 2 || +opt.value > players
    h.value =
      k === 0 ? 1 : k === 2 ? 0 : Math.max(2, Math.min(players, mode === 1 || mode === 3 ? +h.value : 2))
    mode = k
    $('deadline').hidden = $('style').value !== '1'
    const c = inputs()
    if (!c) return
    const [name, x, y, target, late] = S.sizes[c.size],
      o = c.options
    titleFor(o.style)
    coastSilhouette(c)
    $('humanMatch').hidden = k !== 1 && k !== 3

    put('modeChoices', modes(k))
    put('partyChoices', party(k, players))
    const modeLine = [
      'Choose a people, then bots wait until you end your turn.',
      'Each person gets a private handoff on this device.',
      'Watch the whole coast. No player belongs to you.',
      'Friends join by private links after you create the room.',
    ][k]
    put('modeHint', modeLine)
    put(
      'partyLabel',
      k === 0
        ? 'How many rivals?'
        : k === 1
          ? 'Who takes turns?'
          : k === 2
            ? 'How many players?'
            : 'Who is invited?'
    )
    put(
      'partyHint',
      k === 0
        ? 'One rival is the clearest first match.'
        : k === 1
          ? 'Everyone shares this screen.'
          : k === 2
            ? 'You can pause or leave at any time.'
            : 'Only invited friends can enter.'
    )
    put(
      'courseSummary',
      formatNames[o.style] + ' · ' + S.sizes[c.size][0] + ' ' + S.lands[c.land].toLowerCase()
    )

    $('worldCode').textContent = 'Map ' + c.seed + ' · ' + preset(c)
    const scene = [
      'Land troops or sail around the bay.',
      'Hold a pass. Mine ore for Guards.',
      'Launch a Cutter to reach new land.',
      'Race for towns along the land routes.',
      'Defend crossings or sail past them.',
    ][c.land]
    put('founders', '<strong>' + S.lands[c.land] + '</strong><small>' + scene + '</small>')
    put(
      'homegift',
      (o.shufflePeople ? 'Find your people at landfall.' : benefit(c.cl, o.style)) +
        (o.gift > 0 && o.gift < 5 ? ' ' + G.gifts[o.gift][1] : '')
    )
    const scenario = {
      wake:
        'Crown a City and hold 3 lights for two dusks. Highest points after ' +
        [16, 19, 22, 26, 30][c.size] +
        ' rounds.',
      crown:
        target +
        ' renown and a Sunstone or rival capital for 2 round ends. Highest renown wins at round ' +
        late +
        ' if no one qualifies.',
      season: 'Highest renown at the deadline wins. Equal leaders draw.',
      dominion: 'Protect your capital. Capture every rival capital to win. No time limit.',
    }
    put(
      'scenario',
      ic(o.style === 'dominion' ? 'guard' : o.style === 'wake' ? 'star' : 'crown', 23) +
        '<span>' +
        scenario[o.style] +
        '</span>'
    )
    const n = +h.value
    put(
      'seats',
      k === 2
        ? 'Every player is a bot. Watch the whole map.'
        : k === 3
          ? n +
            ' people' +
            (players > n ? ' + ' + (players - n) + (players - n === 1 ? ' bot' : ' bots') : '') +
            '. One device per person online.'
          : k === 0
            ? 'You face ' + (players - 1) + (players === 2 ? ' bot.' : ' bots.') + ' Explore to find them.'
            : n +
              ' people share this device' +
              (players > n ? ' with ' + (players - n) + ' bot' + (players - n === 1 ? '' : 's') : '') +
              '. Pass behind a privacy screen.'
    )
    $('body').querySelector('[data-op=start]').textContent =
      k === 3 ? 'Create room' : k === 2 ? 'Watch match' : 'Start match'
  }
  let choseStarts = false
  $('body').oninput = (event) => {
    if (panel.dataset.kind !== 'settings') return
    if (event.target === $('roam')) choseStarts = true
    // Bare seed numbers predate layout versions. Preserve replay of a
    // typed scenario unless the player deliberately picked a layout.
    if (event.target === $('seed') && !choseStarts && $('roam').value === '2') $('roam').value = '1'
    update()
  }
  update()
}
function inputs() {
  const val = (id) => +$(id).value,
    seed = val('seed'),
    limit = val('rounds'),
    cl = val('people'),
    style = Object.keys(formatNames)[val('style')]
  for (const id of ['seed', ...(style === 'season' ? ['rounds'] : [])]) {
    const e = $(id)
    if (!e.value || !e.validity.valid) return
  }
  return {
    seed,
    size: val('size'),
    land: val('shape'),
    count: val('rivals') + 2,
    cl: cl === 4 ? 0 : cl,
    first: val('seat') === 2 ? -1 : val('seat'),
    options: {
      style,
      limit: style === 'season' ? limit : S.sizes[val('size')][4],
      roam: !!val('roam'),
      ...(val('kind') === 0 && val('roam') === 2 ? { varied: true } : {}),
      rival: session.draft.options.rival ?? 4,
      gift: val('gift'),
      mode: Object.keys(types)[val('kind')],
      shufflePeople: cl === 4,
      ...([1, 3].includes(val('kind')) ? { humans: val('humans') } : {}),
    },
  }
}

export { fresh, inputs, lobby, newSeed, option, settings }
