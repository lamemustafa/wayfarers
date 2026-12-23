import { Plates } from '../assets/images.mjs'
import { G, P, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { roleArt } from '../setup/preset.mjs'

const pic = (k, z = '') => `<img alt="" class="portrait ${z}" src="${Plates[k]}">`
const names = ['Food', 'Logs', 'Ore', 'Insight'],
  gkeys = ['food', 'wood', 'ore', 'idea'],
  stat = (j, n) => `<em title="${n} ${names[j]}" aria-label="${n} ${names[j]}">${ic(gkeys[j], 17)}${n}</em>`
const cost = (arr) => '<span class="cost">' + arr.map((n, j) => (n ? stat(j, n) : '')).join('') + '</span>'
const btn = (op, label, cls = '', extra = '') =>
  `<button data-op="${op}" class="${cls}" ${extra}>${label}</button>`
const amountName = (n, j) => (j === 1 && n === 1 ? 'Log' : names[j])
const costText = (a) =>
  a.cost
    .map((n, j) => (n ? n + ' ' + amountName(n, j) : ''))
    .filter(Boolean)
    .join(' · ')
const price = (op, label, a, cls = 'gold') =>
  btn(
    op,
    label +
      (a.cost.some(Boolean)
        ? '<span class="cost exact' +
          (a.cost.filter(Boolean).length > 1 ? ' multi' : '') +
          '">' +
          costText(a).replace(/(\d) /g, '$1&nbsp;') +
          '</span>'
        : ''),
    G.afford(session.game, a) ? cls : 'short',
    a.cost.some(Boolean) ? 'title="Costs ' + costText(a) + '"' : ''
  )
const folk = (p) => G.peoples[G.clan(session.game, p)],
  banner = (p) => `<span style="color:${folk(p)[3]}">${ic('flag', 18)} ${folk(p)[0]}</span>`
const teamPic = (u) => roleArt(u.p, G.kind(session.game, u), G.evolved(session.game, u)),
  house = (t) => (t.p < 0 ? 'trades3' : P.townKey(session.game, t))

export { amountName, banner, btn, cost, costText, folk, gkeys, house, names, pic, price, stat, teamPic }
