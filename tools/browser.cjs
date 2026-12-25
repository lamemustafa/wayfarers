'use strict'
// One place to find Playwright and its browsers. Every launch is muted.
// PLAYWRIGHT_MODULE, CHROMIUM_PATH and WEBKIT_PATH still take precedence.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

function loadPlaywright() {
  const tried = [process.env.PLAYWRIGHT_MODULE, 'playwright']
  const cache = path.join(os.homedir(), '.npm/_npx')
  if (fs.existsSync(cache))
    for (const dir of fs.readdirSync(cache)) tried.push(path.join(cache, dir, 'node_modules/playwright'))
  for (const name of tried.filter(Boolean)) {
    try {
      return require(name)
    } catch (err) {
      if (err.code !== 'MODULE_NOT_FOUND') throw err
    }
  }
  throw Error('Playwright was not found. Set PLAYWRIGHT_MODULE to its folder.')
}
const playwright = loadPlaywright()

// A cached browser of a nearby revision will do when the exact one is missing.
function binary(engine) {
  const chosen = process.env[engine.toUpperCase() + '_PATH']
  if (chosen) return chosen
  try {
    if (fs.existsSync(playwright[engine].executablePath())) return undefined
  } catch {}
  const mac = process.platform === 'darwin'
  const cache = path.join(os.homedir(), mac ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright')
  const wanted =
    engine === 'webkit'
      ? [/^webkit-\d+$/, ['pw_run.sh']]
      : [
          /^chromium_headless_shell-\d+$/,
          ['chrome-headless-shell-mac-arm64', 'chrome-headless-shell-mac-x64', 'chrome-headless-shell-linux64'].map(
            (dir) => dir + '/chrome-headless-shell'
          ),
        ]
  if (!fs.existsSync(cache)) return undefined
  const newest = fs
    .readdirSync(cache)
    .filter((dir) => wanted[0].test(dir))
    .sort((a, b) => +b.split('-').at(-1) - +a.split('-').at(-1))
  for (const dir of newest)
    for (const file of wanted[1]) if (fs.existsSync(path.join(cache, dir, file))) return path.join(cache, dir, file)
  return undefined
}
function launch(engine) {
  return playwright[engine].launch({
    headless: true,
    executablePath: binary(engine),
    args: engine === 'chromium' ? ['--mute-audio'] : [],
  })
}
// ENGINE=webkit runs a check in one browser, so both can run side by side.
const engines = process.env.ENGINE ? [process.env.ENGINE] : ['chromium', 'webkit']
module.exports = { engines, launch, playwright }
