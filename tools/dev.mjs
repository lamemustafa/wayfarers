// Each developer gets a fresh, isolated origin and save directory. Compile
// into memory on refresh. Do not churn shared GitHub Pages files during work.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { open } from '../serve.cjs'
import { pages } from './pages.mjs'

const dir = mkdtempSync(join(tmpdir(), 'wayfarers-preview-'))
const server = open(dir, undefined, async (file) => (await pages()).pages[file])
server.listen(0, '127.0.0.1', () =>
  console.log('Local preview http://127.0.0.1:' + server.address().port + '/')
)
function stop() {
  server.close(() => rmSync(dir, { recursive: true, force: true }))
  server.closeAllConnections()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
