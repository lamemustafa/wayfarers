import { cpSync, writeFileSync } from 'node:fs'

// Publish exactly the same checked-in release as the Worker and GitHub Pages.
// Keep Pages-only routing metadata out of the standalone and Worker bundles.
const dist = new URL('./dist/', import.meta.url)
cpSync(new URL('../../docs/', import.meta.url), dist, { recursive: true })
writeFileSync(
  new URL('_routes.json', dist),
  JSON.stringify({ version: 1, include: ['/table', '/handoff'], exclude: [] }) + '\n'
)
