# Wayfarers

[Play in your browser](https://wayfarers.outercoconut256.chatgpt.site/) · [Solo and pass & play](https://lamemustafa.github.io/wayfarers/)

Settle an island, raise a fleet and defend your capital. One to four players can play on a phone or a computer. You do not need to install anything or create an account.

## Play with friends

1. Pick **Host a game**, choose your tribe and confirm it.
2. Use **Copy link** and send that invitation to friends. Each player opens it in their own browser and picks an available tribe. Fill any spare places with bots.
3. Pick a map, opening truce and clock, then start. Everyone plans at the same time. Review your orders and lock them when ready.
4. To return, open the same link in the same browser. **My online games** also lists recent rooms on the online start page. To switch devices, keep the private seat key from your room menu. Anyone with that key and the link can play your seat.

Online games use Domination. Capturing the last rival capital wins. At the end, select a tribe for its points breakdown. Solo play offers other victory conditions. **Pass & play** lets people take turns using the same device. Local modes save in that browser.

Online rooms are for friends who trust one another. The invitation is unlisted. Keep it within your group. The game server saves the room and checks orders. Active players' browsers receive world data to simulate plans locally. Fog hides enemies in the interface and is not a protection against people inspecting browser data. This is a casual game with no ranked accounts. Private browsing and clearing site data can lose your seat. Keep the link and key separately.

## For developers

All players can host independent games from the public page. The section below is only for running a separate copy of the service.

Use Node 22 or later. No npm packages are required.

```sh
node --test test/*.test.cjs
node serve.cjs
```

Open [the local copy](http://127.0.0.1:8472/). The server listens on loopback by default. Single-process saves live in `.games/`, outside the public directory. For your own server, place the Node process behind HTTPS, preserve the Host header, set `ORIGIN` to the exact external origin without a trailing slash and keep `SAVE_DIR` on private persistent storage. `HOST` and `PORT` select the listening interface and port. Apply traffic limits if exposing a new deployment to the internet. Use a dedicated origin and avoid logging request bodies.

* `docs/index.html` is the start menu and `docs/game.html` contains the browser game, including its readable source, styles and built-in tutorial. The files in `docs/source` and `docs/art` provide the terrain, pieces, portraits and close-up imagery.
* `server/app` contains the world, turn rules, bot and simultaneous resolver. `server/protocol.cjs` validates drafts and resolves locks. `server/api.cjs` uses conditional saves for overlapping requests. `serve.cjs` supplies the Node storage adapter.
* `server/worker.mjs` is the optional hosted adapter. Run `node build.mjs worker.js` to bundle it. Bind a private R2 bucket named `BUCKET`. This adapter loads images and integrity-checked detail packs from the static public directory. Set `ART_ORIGIN` to your own absolute HTTPS asset root with a trailing slash and enable anonymous cross-origin reads. The Node version serves the art directly. The main project's GitHub Pages copy points online invitations at its game server. A static file host alone cannot run the room API.

## License

The [MIT license](LICENSE) covers the source and the original game art in this repository. No player rooms, private seat keys or account data are included.
