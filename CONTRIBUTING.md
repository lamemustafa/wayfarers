# Working together on Wayfarers

Everything on `main` goes live to players within a few minutes. So nobody pushes to `main` directly. Each change arrives as a pull request.

## Make a change

1. **Say what you are taking.** Open a draft pull request early, or an issue, so two people do not edit the same feature. Agree first if you both need the rules, the room protocol or a save format.
2. **Start fresh.** Run `git fetch`, then `git switch -c short-name origin/main`. Use one branch for one change.
3. **Build and check.** Run `npm ci --ignore-scripts` once. Then run `npm run build` and `npm run verify` before each push. [AGENTS.md](AGENTS.md) lists further checks for browser, room and recovery changes.
4. **Open the pull request.** Fill in the short form. Say what players will notice and what you did not check. Add a picture if the screen changed.
5. **Wait for the `verify` check and a review.** Push fixes to the same branch. A new push needs a new review.

## Review and release

| Who opened it | What it needs |
| --- | --- |
| A collaborator | `verify` passes and the owner approves |
| The owner | `verify` passes. The owner may merge without a second review |

* The owner decides when a change is released. Approval of a pull request is permission to release it. Do not merge someone else's pull request unless they asked you to.
* Pull requests are squashed, so each one becomes a single commit on `main` that is easy to undo.
* The branch must include the latest `main` before it merges.
* After merging, wait for the Cloudflare Pages, Workers and GitHub Pages results on that commit. Then open the [live game](https://wayfarers-play.pages.dev/) and try the change.
* If a release is bad, open a pull request that reverts it. Never clear storage or delete the Worker.

A review looks for changes that break saved games or rooms, hidden information reaching a player, unclear words on screen, and missing tests. Taste matters too: say when something is less fun.

## When two branches clash

`docs/game.html` and `docs/index.html` are generated, so do not merge them by hand. Bring in `main`, settle the source files, then rebuild the pages:

```sh
git fetch
git merge origin/main
npm run build
npm run verify
```

If Git reports a conflict only in `docs/`, the build replaces both files. Add them and finish the merge.

## Working with coding agents

* An agent follows the same steps and never pushes to `main`. It may open a pull request. It merges only when the owner has said yes to that release.
* Give each agent its own clone or `git worktree`. Two agents in one folder overwrite each other.
* You answer for what your agent opens. Read the change before you ask for a review.
* Say in the pull request which checks were automated and whether a person played it.

## Keep private things private

This repository is public. Never commit room data, player links, seat keys, logs or credentials. To keep your email address out of the history, turn on **Keep my email addresses private** in your [GitHub email settings](https://github.com/settings/emails) and commit with the address shown there.
