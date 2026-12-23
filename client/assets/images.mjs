// Keep the overview embedded for offline startup. Individual detail packs
// are still decoded only when the painter requests them.
import Overview from './overview.webp'
import Marks from './marks.webp'
import Badges from './badges.json'
import CloseArt from './closeart.json'
import images from './plates.json'

export const assetRoot = __ASSET_ROOT__
export const integrity = __DETAIL_HASHES__
export const StripURL = assetRoot + 'source/optical/'
export const Plates = Object.fromEntries(Object.entries(images).map(([key, file]) => [key, assetRoot + file]))
export const Folio = null
export { CloseArt, Badges, Overview, Marks }
