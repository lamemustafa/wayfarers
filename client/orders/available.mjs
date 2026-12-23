import { v } from '../runtime/preferences.mjs'

const orderKey = (a) => 'act:' + a.k + ':' + a.v
const options = () => v.opts.filter((a) => !['hit', 'go'].includes(a.k))
export { orderKey, options }
