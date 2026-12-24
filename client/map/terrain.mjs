import { Fieldbook } from '../people/fieldbook.mjs'
import { G, S, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { amountName, btn, costText, folk, names, pic, teamPic } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { towerHelp } from '../objectives/lights.mjs'
import { looking } from '../online/access.mjs'
import { explain, iconFor, label } from '../orders/labels.mjs'
import { options, orderKey } from '../orders/available.mjs'
import { dockArt } from '../navy/dock-art.mjs'
import { portStatus } from '../units/evolution.mjs'
import { crewLead } from '../units/summary.mjs'
import { marchButton } from '../orders/march.mjs'
import { short } from '../economy/shortage.mjs'
import { canAct } from '../runtime/mode.mjs'

function groundNote(i) {
  const k = session.world.map[i],
    now = G.sight(session.game, session.player).has(i),
    known = session.game.sides[session.player].seen[i],
    war = session.game.style === 'dominion'
  if (!known) return ''
  const t = now ? G.town(session.game, i) : session.game.sides[session.player].reports[i],
    unit = now ? G.unit(session.game, i) : null
  const site = now ? session.game.works[i] : null,
    port = now ? G.port(session.game, i) : null
  const l = G.lamp(session.game, i),
    use = !t && !port && !l && !site,
    line = G.industries[k]
  const note = t
    ? t.p < 0
      ? 'Enter with a land crew that can settle here.'
      : (now ? 'Wall ' : 'Last known wall ') +
        t.wall +
        ' · ' +
        (G.tiers[t.lvl] || 'Settlement') +
        '. A crew inside takes the first hit.'
    : l
      ? 'Land here to interrupt the light. A crew still needs an action to relight it.'
      : port
        ? 'Board here from land. Leave the berth open when you want to launch a new ship.'
        : site?.project != null
          ? G.projects[site.project][4]
          : site
            ? 'The site sends supplies each turn. An enemy standing here stops delivery.'
            : k === 6
              ? war
                ? 'Hold this stone for two round ends from round ' +
                  G.fireAt(session.game) +
                  ' to support a siege.'
                : 'A crew holding this stone adds 3 renown.'
              : k === 8 && now && session.game.taken[i]
                ? 'The relic has already been recovered.'
                : Fieldbook.land[k]
  const title = t
    ? t.name
    : l
      ? l.name
      : port
        ? G.harborNames[port.charter || 0]
        : site?.project != null
          ? G.projects[site.project][0]
          : site
            ? line[site.level - 1]
            : S.biomes[k]
  const terrain = site && k !== 9 ? S.biomes[k] + ' · ' : ''
  let out = '<h3>' + terrain + title + '</h3><p>' + note + '</p>'
  if (!now)
    return out + '<small>Fog hides rival crews and their movements. Move closer for a current report.</small>'
  if (use && line?.length)
    out +=
      '<p>' +
      (session.game.cool[i] > session.game.round
        ? 'Harvest returns in round ' + session.game.cool[i] + '.'
        : 'Take ' + names[S.good[k]] + ' once. It returns in four turns.') +
      ' Building here replaces gathering with automatic deliveries.</p>'
  if (unit && unit.p !== session.player)
    out =
      '<div class="crewLead">' +
      pic(teamPic(unit)) +
      '<span><b>' +
      G.title(session.game, unit) +
      '</b><strong>' +
      folk(unit.p)[0] +
      ' · ' +
      unit.hp +
      '/' +
      G.hp(unit) +
      ' HP</strong><small>Attack range ' +
      G.reach(session.game, unit) +
      '</small></span></div>' +
      out
  const owned = site ? G.town(session.game, site.town) : port
  if (owned?.p === session.player) {
    const income = G.ledger(session.game, session.player).out.filter((e) => e.i === i)
    out +=
      '<div class="drill">' +
      owned.name +
      (income.length
        ? ' · ' +
          (income[0].blocked
            ? 'Deliveries stopped'
            : income.map((e) => '+' + e.n + ' ' + amountName(e.n, e.stock)).join(' · ') + ' per turn')
        : '') +
      '</div>'
    if (
      war &&
      G.cityGift(session.game, owned) &&
      ((!G.clan(session.game, session.player) && port) ||
        ([[], [2, 7], [0, 3], [1]][G.clan(session.game, session.player)].includes(k) && !port))
    )
      out +=
        '<p>This site supports <b>' + G.cityGift(session.game, owned)[0] + '</b> at ' + owned.name + '.</p>'
    out += btn('town:' + owned.at, 'Open ' + owned.name, 'wide')
  } else if (owned && unit?.p === session.player && site)
    out += '<p>Your crew stops this site’s output while it stays here.</p>'
  if ((use || (site && owned?.p === session.player)) && line?.length && (!site || site.level < 2)) {
    const level = site?.level || 0,
      tech = line[level + 2],
      name = line[level],
      stock = names[S.good[k]]
    const advice = site ? 'Upgrade on site' : 'Build on site'
    out +=
      '<p><b>' +
      advice +
      '</b> · ' +
      name +
      ' produces ' +
      G.rate(session.game, session.player, k, level + 1) +
      ' ' +
      stock +
      '/turn before port bonuses.</p>'
    if (!G.has(session.game, session.player, tech))
      out += btn('node:' + tech, 'View ' + G.tech[tech][0], 'wide')
    else if (!G.loc(session.game, session.player, i))
      out += '<p>Outside your reach. Grow a nearer settlement first.</p>'
    else if (!unit || unit.p !== session.player) out += '<p>Bring a ready crew onto this tile.</p>'
    if (k === 5 && use && canAct()) out += btn('portHelp:' + i, 'Check port conditions instead', 'wide')
  }
  if (war && k === 9 && use) {
    out += G.loc(session.game, session.player, i)
      ? '<p>Move a crew here to build one permanent improvement.</p>'
      : '<p>Grow or settle closer before building here.</p>'
    for (const [idx, [name, tech, price, , text]] of G.projects.entries()) {
      const known = G.has(session.game, session.player, tech)
      const duplicate =
        idx === 3 &&
        G.mine(session.game, session.player).some((t) =>
          t.plots.some((j) => session.game.works[j]?.project === 3)
        )
      const fee = options().find((a) => a.i === i && a.k === 'project' && a.v === idx)
      const line =
        '<strong>' +
        name +
        '<small class="sub">' +
        text +
        '</small><small class="sub">' +
        (duplicate
          ? 'Already built'
          : (fee ? 'Cost ' : 'Base cost ') + (costText(fee || { cost: price }) || 'Free')) +
        '</small></strong>'
      out +=
        known || duplicate
          ? '<div class="row">' + line + '</div>'
          : btn('node:' + tech, line + '<span>See ' + G.tech[tech][0] + '</span>', 'row requirement')
    }
  }
  if (
    unit?.p === session.player &&
    canAct() &&
    v.mode === 'unit' &&
    options().some((a) => a.i === i && !['promote', 'evolve'].includes(a.k) && G.afford(session.game, a))
  )
    out += btn('work', 'See actions here', 'wide main')
  return out
}
function groundInfo() {
  if (looking())
    return show(
      'ground',
      'Terrain & work',
      (session.game.sides[session.player].seen[v.sel]
        ? groundNote(v.sel)
        : '<p>This tile is under fog.</p>') + btn('close', 'Back to map', 'wide')
    )
  const i = v.sel
  if (!canAct() || !session.game.sides[session.player].seen[i]) return
  show('ground', 'Terrain & work', groundNote(i))
}

function catalog(mode = 'work') {
  const u = active()
  if (!u || !canAct()) return
  const a = options(),
    k = session.world.map[u.at],
    lev = session.game.works[u.at]?.level || 0,
    industry = G.industries[k],
    here = G.town(session.game, u.at)
  const promote = mode === 'rank',
    projects = mode === 'projects'
  const picks = a
    .filter((o) => o.k !== 'evolve')
    .filter((o) =>
      projects
        ? o.k === 'project' && G.afford(session.game, o)
        : promote
          ? o.k === 'promote'
          : !['promote', 'charter'].includes(o.k)
    )
  if (projects && !picks.length) return
  const lamp = G.lamp(session.game, u.at),
    ix = industry?.[2 + lev],
    tech =
      !lamp && !here && !G.port(session.game, u.at) && ix != null && !G.has(session.game, session.player, ix)
  let extra = ''
  if (!promote && !projects) {
    const dock = G.port(session.game, u.at)
    if (dock?.p === session.player) {
      if (a.some((o) => o.k === 'charter'))
        extra += btn('charters', ic('anchor', 20) + 'Upgrade port', 'wide gold')
      else
        extra +=
          '<div class="row">' +
          pic(dockArt(dock)) +
          '<strong>' +
          G.harborNames[dock.charter || 0] +
          '<small class="sub">' +
          portStatus(dock) +
          '</small></strong></div>'
    }
    if (k === 9 && !session.game.works[u.at] && !here && !lamp) {
      extra +=
        '<p class="caption">' +
        (G.loc(session.game, session.player, u.at)
          ? 'Build one permanent improvement here.'
          : 'Settle nearer to develop this land.') +
        '</p>'
      for (const [name, j, fee, growth, text] of G.projects)
        if (!G.has(session.game, session.player, j))
          extra += btn('node:' + j, ic('lock', 15) + name + ' · ' + G.tech[j][0], 'wide')
    }
    if (session.game.works[u.at]) {
      const district = session.game.works[u.at].project
      const ledger = G.ledger(session.game, session.player).out.filter((x) => x.i === u.at),
        site = ledger[0]
      extra +=
        '<p class="caption">' +
        (district != null
          ? G.projects[district][0] + ' · ' + G.projects[district][4]
          : site
            ? site.source +
              ' · ' +
              ledger.map((o) => '+' + o.n + ' ' + amountName(o.n, o.stock)).join(' ') +
              '/turn. Free to leave.'
            : 'You are cutting rival supply.') +
        '</p>'
    }
    if (!session.game.works[u.at] && session.game.cool[u.at] > session.game.round)
      extra += '<p class="caption">Next collection on turn ' + session.game.cool[u.at] + '.</p>'
    if (!here && !lamp && !dock && !G.loc(session.game, session.player, u.at) && industry?.length)
      extra += '<p class="caption">Beyond town reach. Gather here or settle nearby to build.</p>'
    else if (tech)
      extra += btn('node:' + ix, ic('lock', 15) + 'Unlock ' + industry[lev] + ' · ' + G.tech[ix][0], 'wide')
    if (here?.p === session.player) {
      if (here.lvl >= 2 && !here.perk)
        extra +=
          '<p>Pick one building for this town. A Citadel also hits back harder and can raise your limit on recruits. An Academy gives up to 2 Insight per turn. Towns and the council together send at most 7.</p>'
      extra += btn('town:' + u.at, 'Open ' + here.name, 'wide')
    }
    extra +=
      btn('ground', ic('map', 18) + 'Terrain & work', 'wide') +
      btn('guild:' + G.kind(session.game, u), ic('star', 18) + 'Evolution paths', 'wide') +
      marchButton(u.at)
  }
  if (session.game.style === 'dominion' && !promote && !projects && !session.room)
    extra +=
      btn(
        'park:' + u.id,
        session.parked.includes(u.id) ? 'Return to Next' : 'Skip this crew in Next',
        'wide'
      ) +
      '<small class="caption">This doesn’t trigger an attack. Visible rivals within 4 tiles put the crew back in Next. You can always select it.</small>'
  if (lamp && !promote) extra = towerHelp() + extra
  show(
    promote ? 'rank' : projects ? 'projects' : 'work',
    projects
      ? 'Choose a building'
      : promote
        ? 'Battle honors'
        : lamp?.name || here?.name || (G.port(session.game, u.at) && 'Harbor') || S.biomes[k],
    crewLead(u) +
      (promote
        ? '<p class="caption">Use 2 battle points (XP). Only this crew changes. It keeps the skill.</p>'
        : '') +
      picks
        .map((o) => {
          const item =
            (promote ? ic(o.v === 1 ? 'sword' : 'guard', 32) : pic(iconFor(o, u))) +
            '<strong>' +
            label(o, true) +
            '<small class="sub">' +
            explain(o) +
            '</small></strong>'
          const price = costText(o)
          if (!G.afford(session.game, o))
            return (
              '<div class="row tileChoice">' +
              item +
              '<span class="missingCost">Need ' +
              short(o) +
              '</span></div>'
            )
          return btn(
            orderKey(o),
            item +
              (price
                ? '<span class="actionPrice">' + (o.k === 'signal' ? 'Preview' : 'Pay ' + price) + '</span>'
                : ''),
            'row tileChoice'
          )
        })
        .join('') +
      extra
  )
}

export { catalog, groundInfo, groundNote }
