// List every button code in the client, where it is drawn and which file answers it.
// npm run buttons                every code and dialog
// npm run buttons -- research    those whose name or files contain "research"
// This reads the source text. A code built at run time shows only its fixed first part.
import { readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { root } from './pages.mjs'

const files = () =>
  readdirSync(root + 'client', { recursive: true })
    .map((p) => 'client/' + p.replaceAll('\\', '/'))
    .filter((p) => /\.(mjs|html)$/.test(p))
    .sort()

// These buttons have a listener beside the markup, so runtime/dispatch.mjs never answers them.
export const local = {
  guest: 'client/main.mjs',
  leaveLesson: 'client/guide/practice.mjs',
  nextShore: 'client/navy/landing.mjs',
  practiceTarget: 'client/guide/practice.mjs',
  prevShore: 'client/navy/landing.mjs',
  routePick: 'client/map/scout.mjs',
  sendScout: 'client/map/scout.mjs',
  shelf: 'client/online/spectator.mjs',
}

const answers = (file) =>
  file.startsWith('client/commands/') || ['client/harbour.mjs', 'client/online/spectator.mjs'].includes(file)

export function buttons() {
  const codes = new Map(),
    dialogs = new Map()
  const at = (map, name) => {
    if (!map.has(name)) map.set(name, { drawn: new Set(), answered: new Set() })
    return map.get(name)
  }
  for (const file of files()) {
    const text = readFileSync(root + file, 'utf8')
    const scan = (pattern, use) => {
      for (const m of text.matchAll(pattern)) use(m, file + ':' + text.slice(0, m.index).split('\n').length)
    }
    const drawn = (code, where) => {
      const name = code.replace(/:$/, '')
      if (/^[a-z]\w*(:\w+)*$/i.test(name)) at(codes, name).drawn.add(where)
    }
    if (file !== 'client/home.mjs' && file !== 'client/index.html') {
      scan(/\b(?:btn|price)\(\s*['`]([\w:]+)/g, (m, w) => drawn(m[1], w))
      scan(/data-op="([\w:]+)/g, (m, w) => drawn(m[1], w))
      scan(/dataset\.op = ['`]([\w:]+)/g, (m, w) => drawn(m[1], w))
      if (file === 'client/harbour.mjs') scan(/\bb\(\s*['`]([\w:]+)/g, (m, w) => drawn('har:' + m[1], w))
      if (file.endsWith('.html')) scan(/<button id="(\w+)"(?![^>]*data-op)/g, (m, w) => drawn(m[1], w))
    }
    scan(/\bshow\(\s*'(\w+)'/g, (m, w) => at(dialogs, m[1]).drawn.add(w))
    if (!answers(file)) continue
    const name = (code) => (file === 'client/harbour.mjs' ? 'har:' : '') + code.replace(/:$/, '')
    const answered = (code, where) => at(codes, name(code)).answered.add(where)
    scan(/\b(?:code|k|cmd) === '([\w:]+)'/g, (m, w) => answered(m[1], w))
    scan(/\b(?:code|cmd)\??\.startsWith\('([\w:]+)'\)/g, (m, w) => answered(m[1], w))
    scan(/\[((?:\s*'[\w:]+',?)+)\s*\]\.includes\((?:code|k)\)/g, (m, w) => {
      for (const [, code] of m[1].matchAll(/'([\w:]+)'/g)) answered(code, w)
    })
    scan(/\/\^\(([\w|]+)\):\/\.test\(code\)/g, (m, w) => m[1].split('|').forEach((c) => answered(c, w)))
    scan(/const call = \{([^}]+)\}\[k\]/g, (m, w) => {
      for (const [, code] of m[1].matchAll(/^\s*(\w+)[,:]/gm)) answered(code, w)
    })
  }
  return { codes, dialogs }
}

// "act:hire:2" may be answered as "act:hire:2", "act:hire" or "act".
export function answersFor(codes, code) {
  const parts = code.split(':')
  const out = new Set(local[parts[0]] ? [local[parts[0]]] : [])
  while (parts.length) {
    for (const where of codes.get(parts.join(':'))?.answered || []) out.add(where)
    parts.pop()
  }
  return [...out]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { codes, dialogs } = buttons()
  const word = process.argv[2] || ''
  const say = (name, lines) => {
    const text = [name, ...lines].join('\n    ')
    if (text.includes(word)) console.log(text)
  }
  for (const [code, { drawn }] of [...codes].sort(([a], [b]) => a.localeCompare(b)))
    if (drawn.size)
      say(code, [
        'drawn    ' + [...drawn].join(', '),
        'answered ' + (answersFor(codes, code).join(', ') || 'nowhere found'),
      ])
  console.log('\nDialogs')
  for (const [kind, { drawn }] of [...dialogs].sort(([a], [b]) => a.localeCompare(b)))
    say(kind, ['opened   ' + [...drawn].join(', ')])
}
