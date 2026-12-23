# Working on Wayfarers

The browser game works without a package manager. Keep the existing game playable from the public static directory. Use Node 22 or newer for development.

## Change one source of truth

- For the world generator and legal moves, edit `server/app/world.cjs` and `server/app/round.cjs`. The simultaneous resolver in `server/app/engine.cjs` rechecks submitted orders. Leave player identifiers, request shape and saved rule fields compatible.
- For online planning, edit `client/table.js`. The room menu and joining live in `client/harbour.js`. Saving, restoring and locking live in `client/transport.js` and the planning code. After edits to these three files or the two shared rule files, run `node sync-client.mjs`. Commit the regenerated `docs/game.html` alongside the source. Avoid simultaneous edits to the same generated regions.
- The rest of `docs/game.html` still contains hand-written UI, art, solo play and tutorial code. Keep solo and pass-and-play usable when the online room is null. Test a single legal attack and a choice between two targets.
- For room rules use `server/lobby.cjs` and `server/protocol.cjs`. Project each response in `server/visibility.cjs` only after a conditional save succeeds. Audit replays in `server/record.cjs`, `server/shared.cjs` and `server/stands.cjs` as separate audiences. Never accept a client's board, line of sight, resource count or computed damage.
- The local disk adapter is in `serve.cjs`. The hosted adapter lives in `server/room-store.cjs`. Preserve the old and new storage layouts. Only test with private temporary stores. Keep player saves, links, keys, logs and deployment credentials out of source control.

## Before handing off

```sh
node sync-client.mjs --check
node --test test/*.test.cjs
node build.mjs /tmp/wayfarers-worker.mjs
node --check /tmp/wayfarers-worker.mjs
```

For network changes, test an older room and a new one with separate browser contexts. Scout, refresh after confirmation, disconnect during an order, drop a lock reply and finish a round with a bot. Check a nonmember, two separate rooms and a delayed spectator. Look for hidden terrain and rival orders in responses as well as on screen. Record local versus hosted results separately. Keep traffic tests on isolated test servers.
