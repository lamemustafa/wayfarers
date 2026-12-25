# Wayfarers

[Play Wayfarers](https://wayfarers-play.pages.dev/)

Settle an island, raise a fleet and defend your capital. One to four players can play on a phone or a computer. You do not need to install anything or create an account.

Use the same link for practice, solo, pass & play and hosting a private game for friends and bots. Send friends the invite from your room so they join the right match.

**Played at an earlier address?** On the device and browser you used, open **Find games from an older link → Find my games**. One window checks the three earlier sites. Choose your game in **My saved games**. Each player does this once for their own seat. No sign-in, file or private key to send. Allow the window to open and use a trusted device.

Solo, pass-and-play and bot saves become independent copies, so continue on this link from then on. Existing games here are kept. Multiplayer reconnects to the same live room. If a browser has forgotten a seat, you still need the original invitation and private key. To use another device, pair the two screens while you still have access to the first one.

Music starts with your first in-game choice. Use the speaker to stop it. Your browser remembers your choice.

## Continue on another device

1. Open [Wayfarers](https://wayfarers-play.pages.dev/) on both devices. You need both screens, internet and a browser that can save locally. No account or install.
2. On the first device wait for online orders to save. Choose **Play on another device → Send from this device** and pick one game.
3. On your other device choose **Play on another device → Receive a game**. Enter the eight characters shown on the first screen. Pairing expires after three minutes.
4. Type the six digits from the receiving screen into the first device and choose **Send game**. Only approve a device you hold. Keep both pages open until the receiver offers **Continue game**.

Online games open your seat in the same room. Both browsers keep access, so plan from only one at a time. Use only trusted personal devices and keep both codes private. Solo, pass & play and bot games create an independent copy in **My saved games**. To bring later progress back, send the updated copy in the other direction. Your existing games stay in place.

## Play with friends

1. Pick **Host a game**, choose your tribe and confirm it.
2. Use **Copy link** and send that invitation to friends. Each player opens it in their own browser and picks an available tribe. Fill any spare places with bots.
3. Pick a map, opening truce and clock, then start. Everyone plans at the same time. Review your orders and lock them when ready.
4. To return, open the same link in the same browser. **My saved games** also lists recent rooms on the start page. For a backup, keep the private seat key from your room menu somewhere safe. Anyone with that key and the link can play your seat.

Online games use Domination. Capturing the last rival capital wins. At the end, select a tribe for its points breakdown. Solo play offers other victory conditions. **Pass & play** lets people take turns using the same device. Local modes save in that browser.

**Look for the saved count before leaving.** The server remembers confirmed orders. Keep the tab open while it says Reconnecting. If a lock confirmation goes missing, the browser checks the room before asking you to try again. With a clock, the first lock starts the countdown for the other players. At zero they use their saved plan or hold position if nothing was saved. With no clock, everyone can come back later and lock. The server settles an expired turn on the next room request.

**Fog and privacy.** In new online games, the server chooses the map and sends each seat its explored terrain, visible opponents and last known towns. Scouting appears after the server accepts the order. You can choose the geography and starting distance. Custom map numbers remain available in local play. Players who lose their capital can watch delayed public battles. The private alternate defence exercise stays off in these rooms. Rooms created before the update keep the earlier browser-side fog and save format, including any map numbers. Start a new room to get server-controlled fog.

Keep the invitation within your group and your seat key to yourself. Private browsing and clearing site data can lose your seat. Keep the link and key separately. This is a casual game played without accounts. Friends can still share information or a key.

## Publish from GitHub

See the [deployment guide](deploy/README.md) for the production Cloudflare Worker, its GitHub integration and the earlier hosts.

## Run your own server

Players can host independent games on the public page. For a separate service, clone the repository and run `node serve.cjs` with Node 22 or newer. It serves the checked-in game and uses only Node built-ins.

Open [the local copy](http://127.0.0.1:8472/). The server listens on loopback by default. Single-process saves live in `.games/`, outside the public directory. For your own server, place the Node process behind HTTPS, preserve the Host header, set `ORIGIN` to the exact external origin without a trailing slash and keep `SAVE_DIR` on private persistent storage. `HOST` and `PORT` select the listening interface and port. Apply traffic limits if exposing a new deployment to the internet. Use a dedicated origin and avoid logging request bodies.

## Work on the game

Only contributors rebuilding the game need npm.

```sh
npm ci --ignore-scripts
npm run dev
```

The preview prints a local URL on a free port. Each process owns a temporary room directory and builds browser pages in memory on reload. Restart for server changes.

* [Working together](CONTRIBUTING.md) explains branches, pull requests, reviews and releases. Changes reach `main` only through a pull request.
* [Contributor guide](AGENTS.md) maps each feature to its source, contracts and tests. Start at [the game entry point](client/main.mjs), [command dispatch](client/runtime/dispatch.mjs) or [the multiplayer API](server/api.cjs). Run `npm run trace -- server/app/rules/combat.cjs` to find direct imports and callers.
* The browser and room adapters share the [rules](server/app/rules) and [bot planners](server/app/ai). The simultaneous resolver validates submitted orders again on the server. The network protocol, seat visibility and room storage stay out of the client bundle.
* Run `npm run build` to regenerate both standalone pages in `docs/` from the client sources, then `npm run verify`. Commit the regenerated pages with their sources. Keep the art in `docs/source` and `docs/art` available with the pages.
* Run `node tools/check-browser.cjs` with Playwright and its Chromium and WebKit binaries available to compare an older save through an attack, reload and turn change. The check needs the baseline commit in local Git history.
* `server/visibility.cjs` filters replies for one seat. `server/room-store.cjs` uses eight rotating, conditionally written objects per new hosted room and reads legacy rooms at their original key. Preserve both storage prefixes on upgrades.
* `server/worker.mjs` is the optional hosted adapter. Run `node build.mjs worker.js` to bundle it. Bind a private R2 bucket named `BUCKET`. This adapter loads images and integrity-checked detail packs from the static public directory. Set `ART_ORIGIN` to your own absolute HTTPS asset root with a trailing slash and enable anonymous cross-origin reads. The Node version serves the art directly. The main project's GitHub Pages copy points online invitations at its game server. A static file host alone cannot run the room API.

## License

The [MIT license](LICENSE) covers the source and the original game art in this repository. No player rooms, private seat keys or account data are included.
