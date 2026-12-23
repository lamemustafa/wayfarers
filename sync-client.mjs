// Compatibility entry point for contributors and existing release checks.
import { sync } from './tools/pages.mjs'
await sync(process.argv.includes('--check'))
