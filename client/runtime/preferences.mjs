import { campaignKey as key } from '../persistence/keys.mjs'
import { $, land } from './core.mjs'

const wifiLobby = false
const sharedDevice =
  new URLSearchParams(location.search).has('pass') || document.documentElement.hasAttribute('data-pass')
const media = matchMedia('(prefers-reduced-motion: reduce)'),
  pause = (t) => new Promise((r) => setTimeout(r, t))

const v = {
  sel: 0,
  target: null,
  mode: 'unit',
  opts: [],
  aim: null,
  ctx: land.getContext('2d', { alpha: false }),
  sky: $('air').getContext('2d'),
  busy: false,
  grid: false,
  cursor: null,
  motion: null,
  fx: null,
  cam: { x: 0, y: 0, z: 1 },
  still: media.matches,
}

export { key, media, pause, sharedDevice, v, wifiLobby }
