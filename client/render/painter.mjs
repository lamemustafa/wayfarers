import { Coast } from './coast.mjs'
import { paintState } from './state.mjs'
import { harvestArt, livery, townKey } from './regions.mjs'
import { prepare } from './prepare.mjs'
import { actor } from './figures.mjs'
import { draw } from './board.mjs'
import { weather } from './atmosphere.mjs'

const Painter = {
  draw,
  prepare,
  weather,
  actor,
  harvestArt,
  livery,
  townKey,
  hasStreet: (i) => paintState.avenues.some((a) => a[2].at === i),
  chartLand: () => Coast.chart(paintState.coast, paintState.world),
}

export { Painter }
