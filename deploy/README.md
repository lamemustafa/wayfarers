# Publishing Wayfarers

[Play the game](https://wayfarers-play.pages.dev/) · [Cloudflare build instructions](https://developers.cloudflare.com/workers/ci-cd/builds/)

## Production

[Cloudflare Pages](https://wayfarers-play.pages.dev/) serves all four modes. Its dynamic routes are `/table` and `/handoff`. The production service binding forwards these requests to the existing `wayfarers-game` Worker, which still runs its own origin and seat checks. The [earlier Worker address](https://wayfarers-game.tapishkhandelwal13.workers.dev/) must keep serving the game on its own origin for existing saves. Never redirect its root or rewrite invitations.

Both Cloudflare builds follow the same repository on `main`. The Pages project `wayfarers-play` uses root `deploy/pages`, output `dist` and command `cd ../.. && npm ci --ignore-scripts && npm run verify && node deploy/pages/build.mjs`. Preview builds are off. The nested Wrangler file configures Pages only. Leave the root Worker configuration and its production build in place. Check the Pages deployment **and** the Workers build on each release. Verify the new home and `/game`, both older hosts, a saved seat, and a new private multiplayer turn. Keep the client and server compatible during rollout because these jobs finish independently.


Treat every merge to `main` as a production change. `main` accepts only [pull requests](../CONTRIBUTING.md) with a passing `verify` check. Follow the [release checks](../AGENTS.md) and include both generated pages with their source. The checked-in configuration deploys the UI, art and multiplayer API together to the existing Worker. It uses private SQLite-backed Durable Object storage on Workers Free. No Cloudflare credentials belong in the repository.

### GitHub connection

One-time setup for the owner in **Workers & Pages → wayfarers-game → Settings → Builds**. Connect the Cloudflare GitHub App only to `lamemustafa/wayfarers`. Use the root of the repository, Node 22.13 or later and these production settings.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build | `npm run build && npm run verify` |
| Deploy | `npx wrangler deploy` |
| Non-production branch builds | Off |

Use the existing Worker. Do not create a second multiplayer service, change its storage bindings or add a second Worker deploy trigger. Keep Workers on the Free plan. If a provider asks for billing, an upgrade or paid access, stop. A successful Pages job alone does not establish a Cloudflare release. Check the Worker’s Builds page for the pushed commit, compare served files with `docs/` and reopen an isolated test room. If the integration is disconnected, an authorized maintainer can run the checked-in deployment manually after the same checks.

### Existing games

Keep the account, Worker name, object class, `wayfarers-v1` coordinator name, bindings and existing migration entries stable. Keep the SQLite records, invitations and saved device keys backwards compatible. For a bad release, redeploy a compatible prior version against the same storage. Never clear storage or delete the Worker to update code.

- [GitHub Pages](https://lamemustafa.github.io/wayfarers/) publishes `docs/` from `main` and keeps browser-based games on its own origin. Its Host button sends new rooms to the main Cloudflare Pages address.
- The [original site](https://wayfarers.outercoconut256.chatgpt.site/) keeps its existing multiplayer server, earlier invitations and local saves. Keep this address available. A player can opt in on the main domain to copy their own saves and saved seats from these specific sites in the same browser. Preserve the exact origin and opener checks in `client/persistence/bridge.mjs`. Never put seat keys in links or logs. Each room still uses its original service. The original site's `/table` accepts the main client's credential-free cross-origin POST and checks the same private seat. Old invitation links remain valid. The original site is a separate release, outside the GitHub deployment jobs.

### Pairing two trusted browsers

Only the main Pages origin accepts pairing. A separate named instance (`wayfarers-pair-v1`) uses the existing binding. It never initializes the room store. The Worker handles compressed payloads over HTTPS in memory. Treat the service as trusted. No end-to-end encryption is claimed. Keep credentials out of URLs and logs. Never record request bodies, codes or responses.

The first screen chooses one local campaign or one online seat. An eight-character code locates a pending transfer. The first receiver binds to it. Both sides use separate private 256-bit random credentials. The sender has one attempt to confirm the receiver’s six digits before upload. Only that receiver can read the snapshot. It acknowledges after a successful local write. Acknowledgement and cancellation drop the payload. Expiry is checked on every request, and stale entries are swept on subsequent traffic. An eviction loses pending pairings. Retry with a fresh code. The original game remains available.

The design borrows the separation of codes and private device credentials from [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628.html). It is a dedicated game transfer, not an OAuth service. The relay has fixed limits of three minutes, 192 pending or recently completed sessions, 12 MiB total payload text, 768 KiB compressed per transfer and 6 MiB after decompression. Active polling counts against [Cloudflare free allowances](https://developers.cloudflare.com/durable-objects/platform/pricing/). Do not enable billing to extend them.

### Local checks

Use Node 22.13+ from the repository root. Run `npm ci --ignore-scripts`, `npm run build` and `npm run verify`. Check both game clients in separate profiles against disposable storage with `npx wrangler@4.151.3 dev --local --ip 127.0.0.1`. Start a game with a bot, reload both seats, restart the server using the same temporary storage and verify both seats again. Keep `.wrangler/` private.

For an authorized manual deployment, authenticate on the maintainer’s machine with `npx wrangler@4.151.3 login`, confirm the free account and target with `npx wrangler@4.151.3 whoami` and the dashboard, then run `npx wrangler@4.151.3 deploy`. A self-hosting fork should use its own account, Worker and links. Never import existing private matches.

### Capacity

For small groups. Static assets come from `docs/`. The shared coordinator handles only the same-origin game API and retains up to eight revisions per game in SQLite. One coordinator can become a bottleneck. There is no automatic cleanup of old rooms. A full store or daily quota can interrupt a game. Keep the last confirmed version and retry later if saving fails. Never assume that an unacknowledged order was received.

Review [Workers Free limits](https://developers.cloudflare.com/workers/platform/pricing/), [SQLite Durable Object limits](https://developers.cloudflare.com/durable-objects/platform/limits/) and [free allowances](https://developers.cloudflare.com/durable-objects/platform/pricing/) before opening to larger groups. There is no R2 binding or paid service requirement in this configuration.
### Background reads

New browsers send an empty `cursor` on the first background check. The Cloudflare adapter can hold the next unchanged request for up to 22 seconds. A seat-visible change or a turn deadline ends the wait. The handler loads the room again and checks the seat before returning anything. An opponent saving a private draft keeps the wait open. Two pending reads per seat or 512 pending reads across this coordinator trigger immediate replies for additional readers. Those are limits on waiting requests, not game slots. The browser allows 30 seconds for a held request and reconnects without a cursor after a failed read.

Foreground reads, scouting receipts, drafts and locks keep their normal paths. Older clients and hosts continue with immediate checks. No wait is stored in a save. If a deploy interrupts a read, the next poll rechecks the committed room. An outstanding wait can keep the single coordinator active. Monitor [duration and storage](https://developers.cloudflare.com/durable-objects/platform/pricing/) alongside request counts and leave headroom for retries and other Workers on the account.
