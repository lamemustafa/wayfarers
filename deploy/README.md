# Publishing Wayfarers

## GitHub Pages

[The live start page](https://lamemustafa.github.io/wayfarers/) comes from `main` → `docs/`. It needs no ChatGPT login to update. A contributor with GitHub write access can ship solo, practice and shared-device play here. Follow the [release checks](../AGENTS.md), regenerate both pages with `npm run build`, verify them and include them with their sources in the same approved push to main. Check the Pages build for that commit and play a fresh game before reporting it live.

Host a game takes players to the [existing multiplayer site](https://wayfarers.outercoconut256.chatgpt.site/). It serves its own copy of the game and remembers old rooms. A Pages push alone does not change that copy. GitHub Pages [serves static files](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). Solo and shared-device saves also belong to the browser and site where they started.

## Independent online host on Cloudflare Free

This optional target serves the whole game including new online rooms. It shares the game and server rules with the existing hosts. Each host has its own private store, invites and seat keys. Old links still work on the original host. No copies of real games, credentials or private room links belong in this repository.

Use Node 22.13+ from the repository root. Run the release checks first. Try the optional host locally with disposable games.

```sh
npx wrangler@4.151.3 dev --local --ip 127.0.0.1
```

In separate browser profiles, host a room, join the invitation, add a bot and complete a round. Reload both players. Stop and restart the local server with the same storage directory and reopen a test invite. Keep `.wrangler/` private.

For an approved first deployment, use an account on **Workers Free**. Authenticate on the maintainer’s own machine and verify the target account and Worker name before deploying. If the name is taken by an unrelated Worker, choose another name in `wrangler.jsonc` before the first deploy. Stop if asked for billing, plan upgrades or payments.

```sh
npx wrangler@4.151.3 login
npx wrangler@4.151.3 whoami
npx wrangler@4.151.3 deploy
```

Keep the account, Worker name, Durable Object class, object name and migration history stable on updates. Use the printed HTTPS address for new games only after a fresh multiplayer check. Roll back client changes by rebuilding the last compatible commit with the same binding. Never wipe storage to deploy code.

### Capacity

For small groups. Static assets come from `docs/`. The shared coordinator handles only the same-origin game API and retains up to eight revisions per game in SQLite. One coordinator can become a bottleneck. There is no automatic cleanup of old rooms. A full store or daily quota can interrupt a game. Keep the last confirmed version and retry later if saving fails. Never assume that an unacknowledged order was received.

Review [Workers Free limits](https://developers.cloudflare.com/workers/platform/pricing/), [SQLite Durable Object limits](https://developers.cloudflare.com/durable-objects/platform/limits/) and [free allowances](https://developers.cloudflare.com/durable-objects/platform/pricing/) before opening to larger groups. There is no R2 binding or paid service requirement in this configuration.
