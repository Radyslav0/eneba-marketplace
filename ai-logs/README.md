# AI session logs

This project was built in **Claude Code** (the CLI) with **Claude Opus 5.5**. These files are the conversations,
exported with Claude Code's `/export` command.

## Which file to read

Each export contains the whole conversation *up to that point*, so later files include the earlier ones. The one
exception is a **context compaction**: during a long session Claude Code summarizes the earlier part of the
conversation to free up context, and exports made after that start at the compaction point.

That happened once, so the complete record is two files:

| Read | Covers |
|---|---|
| [`session-04-final.md`](session-04-final.md) | From the first prompt (the assignment spec) to the first mobile-UI request: plan, deploy, all features, styling, cover photos, cache-busting, security review and fixes, README. |
| [`session-09-final.md`](session-09-final.md) | From that mobile-UI request to the end: mobile header and drawer, wishlist, drawer animation, interview walkthrough, display currencies, currency-aware price filter, sign-up UX (password toggle, confirm password, "Check your inbox" step), accessible labels for toggle and copy buttons. |

The two overlap on the first mobile-UI task.

## The other files

- [`session-00-setup.md`](session-00-setup.md): a separate, earlier session that set up the Windows dev
  environment (Git, PHP, Composer, Node, Docker).
- `session-01` to `session-03`, and `session-05` to `session-08`: intermediate snapshots of the same two parts,
  kept for history. Everything in them is also in `session-04-final.md` or `session-09-final.md`.

## What the exports contain

My prompts and Claude's replies are complete. Tool calls (shell commands, file reads and edits) appear in
condensed form, e.g. "Ran 1 shell command (ctrl+o to expand)"; their full output isn't part of the export. The
code they produced is in the git history: every feature was committed separately with a descriptive message.

## Redaction

A friend who peer-reviewed the live site is named in my original messages. The name has been replaced with
"a friend" in every log, since they are not part of the project. Nothing else was edited.
