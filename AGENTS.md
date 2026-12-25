# Working on Wayfarers

Use Node 22 or newer and `npm ci --ignore-scripts`. Players and the standalone Node server need no build tools. Preserve the invitations, service routes, save keys and existing games on both storage layouts. Use only isolated test stores and browser profiles.

## Find the smallest change

Start with a failing order, screen or request. Follow its caller through `npm run trace -- client/combat/tactics-controller.mjs` or `npm run trace -- server/app/rules/combat.cjs`. The trace reads actual imports across browser, disk and hosted builds. `npm run buttons -- research` lists each matching button code, where it is drawn, which handler answers it, and which files open a matching dialog. Runtime callbacks are in `client/runtime/connect.mjs`.

| Question                                                   | Command                     | Time           |
| ---------------------------------------------------------- | --------------------------- | -------------- |
| What imports this file?                                    | `npm run trace -- FILE`     | seconds        |
| Which code answers this button or opens this dialog?       | `npm run buttons -- WORD`   | seconds        |
| Did my clean-up change any board, report or seat's view?   | `npm run compare -- COMMIT` | under a minute |
| Do random legal orders break a rule or leak a hidden crew? | `npm run fuzz`              | 30 seconds     |
| Do the main screens still work in a browser?               | `npm run play`              | about a minute |

`compare` must report no difference for a clean-up or a speed change. A rules change should differ, so say which games changed and why. `fuzz` prints the seed, round and seat of a fault. Automated play does not show whether the game is fun.

| Area                         | Edit here                                                         | Contract to preserve                                                                                                                                            |
| ---------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start page, setup, practice  | `client/home.mjs`, `setup/`, `guide/` under `client/`             | Practice leaves local campaigns untouched.                                                                                                                      |
| Inputs and tasks             | `client/map/`, `combat/`, `orders/` and `commands/`               | Handlers return `unhandled` only to fall through. Keep planning and viewer guards first in `runtime/dispatch.mjs`. Solo and pass play have no room.             |
| Research, settlements, units | Corresponding folders in `client/`                                | Present legal choices from the shared rules. Test the result of a choice, not just its label.                                                                   |
| Drawing, sound and styles    | `client/render/`, `assets/`, `audio/`, `styles/`                  | Painter uses supplied state. Keep the stylesheet order manifest and the detail-pack callback. Check normal zoom and close zoom.                                 |
| Campaign and camera          | `client/persistence/`                                             | Keep `keys.mjs` and snapshot fields stable. Never dump the whole runtime session into a save.                                                                   |
| Lobby, planning, transport   | `client/harbour.mjs`, `table.mjs`, `transport.mjs`, `online/`     | Differentiate local edits, acknowledged drafts, locks and confirmed turns. A lost reply must be safe to retry.                                                  |
| Shared rules                 | `server/app/world.cjs`, `server/app/rules/`                       | `round.cjs` is the public rules interface. Preserve numeric IDs in `catalog.cjs` and order fields. Follow `orders.cjs` through `resolution.cjs` and `turn.cjs`. |
| Bot decisions                | `server/app/ai/`                                                  | `captain.cjs` exposes the planners. Use the same legal orders and costs as humans, within the seat's knowledge.                                                 |
| Simultaneous turns           | `server/lobby.cjs`, `protocol.cjs`, `app/engine.cjs`              | The server rechecks orders. Never accept client boards, sight, balances or computed damage.                                                                     |
| Privacy and storage          | `server/api.cjs`, `visibility.cjs`, `room-store.cjs`, `serve.cjs` | Project the committed result per seat. Treat `record.cjs`, `shared.cjs` and `stands.cjs` as distinct audiences. Preserve conditional writes and legacy keys.    |

### Room requests

`protocol.cjs` answers requests in a started room. `lobby.cjs` answers `join`, `leave`, `remove`, `bot`, `world` and `start` before that, and `api.cjs` answers `host`.

| `op`           | Needs                      | Effect                                                                                     |
| -------------- | -------------------------- | ------------------------------------------------------------------------------------------ |
| `look`, `read` | ticket                     | Return the seat's board. `read` with the current version and lock returns only the status. |
| `status`       | ticket                     | Return who is ready. It does not bring an away seat back.                                  |
| `draft`        | version, `groups`          | Store unsent orders for this seat.                                                         |
| `end`          | version, `moves`           | Lock the turn. The same moves again are safe. Different moves return `conflictingDevice`.  |
| `parley`       | version, `other`, `action` | Offer, accept, decline or withdraw a truce.                                                |
| `extend`       | version                    | Add 45 seconds, once.                                                                      |
| `cover`        | version                    | Hand late seats to bots, one hour after the first lock when there is no clock.             |
| `resign`       | ticket                     | Leave the game for good.                                                                   |
| `watch`        | round                      | Replay a round for a defeated seat.                                                        |

A refused request returns nothing. The board changes only when the round resolves.

## Work independently

- Start a branch from the latest `origin/main` in your own clone or worktree. Never push to `main`.
- Keep tests silent. Open browsers only through `launch` in `tools/browser.cjs`. It holds back sound in every engine, because WebKit has no mute flag.
- Give each task a feature folder and its focused test. Agree on any shared interface first. Keep imports acyclic. Connect reverse UI callbacks at startup in `client/runtime/connect.mjs`. The two entry points are `client/main.mjs` and `client/home.mjs`.
- Run `npm run dev` for a temporary loopback origin and disposable room directory. Reload for page edits. Restart for Node server edits. Use fresh browser contexts for tests. Do not capture private rooms, links, keys, logs or credentials in commits.
- Edit HTML shells under `client/`. `docs/game.html` and `docs/index.html` are generated. One integration owner runs `npm run build` after combining source changes. Regenerate both pages to resolve a generated-file conflict. Keep the original published art paths under `docs/art` and `docs/source`.
- Extend the nearest test. `node --test test/attack.test.cjs` exercises aiming, `test/campaign.test.cjs` covers save keys and round trips, and `test/hosted.test.cjs` runs the actual bundled hosted handler against disposable storage.

## Before handing off

```sh
node sync-client.mjs --check
node --test test/*.test.cjs
node build.mjs /tmp/wayfarers-worker.mjs
node --check /tmp/wayfarers-worker.mjs
```

The first two checks also run under `npm run verify`. Architecture tests reject stale or disconnected features, circular imports, private service code in the browser, and rules depending on the AI. For browser changes run `node tools/check-browser.cjs` with Playwright, Chromium and WebKit available. It loads a trusted historical release from local Git, generates a real two-target save, attacks, reloads and ends the turn in each edition. `OLD_REV` selects a trusted commit hash. The default fixture is from `4341c8d`. Installed browsers are found automatically. Set `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` or `WEBKIT_PATH` to use others. `ENGINE=chromium` or `ENGINE=webkit` runs one engine, so the two can run side by side.

`npm run play` opens the generated pages and plays solo, pass and play, and an online room. Add a word to run only the matching checks, and `SHOTS=directory` to keep pictures.

For discovery, movement or training changes also run `node tools/check-research.cjs` with the same Playwright installation. It tests the generated page offline, including a held preview, short and long moves, a paid hire and a pinned multi-step route.

Keep discovery IDs stable. Add prerequisites to the rules catalog, never to the layout. `client/research/graph.mjs` follows those links, rejects cycles and counts a shared requirement once. `paths.mjs` gives every discovery a seat in one of four paths. `islands.mjs` renders them: a phone shows one path at a time, a wide screen shows all four, and lines stay inside a path. Supply a purpose and a concrete effect in `effects.mjs`, a picture in `art.mjs` and useful synonyms in `search.mjs`. The rules still decide what can be bought. Keep the short modes' subset and tradition exclusions covered in tests.

For recovery changes, run `node tools/check-recovery.cjs` with the same browser setup. It serves the generated pages on four intercepted origins and checks the consent step, imported slots, room namespaces, and reload. No live profiles or requests. For paired devices also run `node tools/check-devices.cjs`. It opens two isolated profiles per engine, copies an Ultimate game and an online seat, checks the approval boundary and reloads both.

For room changes test legacy and protected games in separate browser contexts. Scout, refresh after confirmation, disconnect during an order, drop a lock reply, restore a seat and finish a round with a bot. Check a nonmember, two separate rooms and a delayed spectator. Inspect the replies for hidden terrain and rival orders. Keep load tests on isolated test servers. Report local and hosted checks separately.

## Publishing

Read [deploy/README.md](deploy/README.md). A merge to `main` is a production release for Cloudflare Pages, the multiplayer Worker and GitHub Pages. Direct pushes to `main` are blocked. Open a pull request as [CONTRIBUTING.md](CONTRIBUTING.md) describes, and merge or deploy only with the owner's explicit yes for that release. Include the generated pages with their sources and verify the public version after the Pages build finishes. Cloudflare Pages hosts the main site. Keep the nested Pages build and its production service binding in sync with the Worker. Check all three GitHub deployment results. Keep its existing Worker, SQLite class, namespace, coordinator name and migration history stable. The earlier site retains its separate backend. Keep all private room data, credentials and player links out of Git.
