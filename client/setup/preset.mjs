import { G, P, S } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

const formatNames = {
  crown: 'Sunstone Crown',
  season: 'Turn limit',
  dominion: 'Domination',
  wake: 'Starwake',
}
// Keep the local match role explicit: room creation is a setup choice too, not
// an accidental fall-through to solo when a host revisits the course screen.
const types = { solo: 'Vs bots', pass: 'Pass & play', watch: 'Watch bots', room: 'Play online' }
const roleArt = (p, k, up = false) =>
  P.livery(session.game, p, k, up) ||
  (k === 9
    ? 'invention' + G.clan(session.game, p)
    : k >= 5
      ? 'battalion' + (4 * G.clan(session.game, p) + k - 5)
      : k === 4
        ? (up ? 'summits' : 'craft') + ((up ? 4 : 0) + G.clan(session.game, p))
        : (up ? 'guild' : 'fleet') + (4 * G.clan(session.game, p) + k))
// One compact, checked mixed-radix key. Lobby role (solo, watch, room) stays local.
const digits = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ',
  bases = [999999, 5, 5, 3, 4, 3, 2, 5, 6, 98, 2]
function preset(t = session.game.settings) {
  const { seed, size, land, count, cl, first, options: o } = t
  const fields = [
    seed - 1,
    size,
    land,
    count - 2,
    cl,
    first + 1,
    +!!o.roam,
    o.rival ?? 4,
    o.gift || 0,
    o.style === 'season'
      ? (o.limit || S.sizes[size][4]) - 2
      : ['crown', 'dominion', 'wake'].indexOf(o.style || 'crown'),
    +!!o.shufflePeople,
  ]
  let n = fields.reduce((v, a, i) => v * bases[i] + a, 0),
    word = ''
  for (let i = 0; i < 9; i++) {
    word = digits[n % 32] + word
    n = Math.floor(n / 32)
  }
  word += digits[checkKey(word)]
  return word.slice(0, 5) + '-' + word.slice(5) + (o.crewSearch ? '-R' : '')
}
function checkKey(word) {
  return [...word].reduce((m, c) => (m * 13 + digits.indexOf(c)) % 32, 7)
}
function parsePreset(raw) {
  const routeCode = /-R$/i.test(raw.trim())
  const code = raw.trim().toUpperCase().replace(/-R$/, '').replace(/[ -]/g, '')
  if (code.length === 10 && [...code].every((c) => digits.includes(c))) {
    if (digits[checkKey(code.slice(0, 9))] !== code[9]) return
    let n = [...code.slice(0, 9)].reduce((m, c) => m * 32 + digits.indexOf(c), 0)
    const fields = bases
      .slice()
      .reverse()
      .map((b) => {
        const v = n % b
        n = Math.floor(n / b)
        return v
      })
      .reverse()
    if (n) return
    fields[0]++
    fields[3] += 2
    fields[5]--
    const fmt = fields[9]
    fields.splice(9, 1, fmt >= 3 ? 1 : [0, 2, 3][fmt], fmt >= 3 ? fmt + 2 : S.sizes[fields[1]][4])
    raw = fields.join('.')
  }
  if (!/^\d+(?:\.-?\d+){11}$/.test(raw)) return
  const nums = raw.split('.').map(Number)
  if (
    nums.length !== 12 ||
    nums.some(
      (n, i) =>
        !Number.isInteger(n) ||
        n < [1, 0, 0, 2, 0, -1, 0, 0, 0, 0, 5, 0][i] ||
        n > [999999, 4, 4, 4, 3, 1, 1, 4, 5, 3, 99, 1][i]
    )
  )
    return
  const [seed, size, land, count, cl, first, roam, rival, gift, style, limit, random] = nums
  if (routeCode && (count < 3 || style !== 2)) return
  return {
    seed,
    size,
    land,
    count,
    cl,
    first,
    options: {
      ...(routeCode ? { crewSearch: true } : {}),
      style: ['crown', 'season', 'dominion', 'wake'][style],
      roam: !!roam,
      rival,
      gift,
      limit,
      shufflePeople: !!random,
      mode: 'solo',
    },
  }
}

export { formatNames, parsePreset, preset, roleArt, types }
