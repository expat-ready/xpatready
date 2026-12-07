Title: records: stage 6 move list, review round 1 fixes (Track C3)

Records only: `product/design/repo-cleanup-stage6-move-list-2026-12-07.md` (and this body). Follow-up to #5725, which merged from the records queue on its first head before these fixes could be pushed: a push to a queued PR would have reset the batch (rule B193).

## What and why
A fresh reviewer read #5725's head 33c3dc7d and asked for changes (2 Important, 6 Nit). All fixed here:
* **Important 1:** the list said "8 hook commands"; **23 of the 48** hook commands in `.claude/settings.json` name `product/tools`, and many switch themselves off silently when their file is missing. Row 15 now says so and asks for each of the 23 to be checked after the move.
* **Important 2:** 87 tracked files under the old folder had no row. Rows 20-25 give each one a destination (or "retired in stage 3, #5683"), and the after-move checklist adds `git ls-files P` = empty (a stale-reference grep does not find files left behind).
* Nits: studio 4,249 (was 4,250); row 8 137 (was 136); cockpit + library 50 (was ~60); `.githooks` 3 files (was 5); p5 has no `engine.ts` (its files named); the contracts line (110 files import `prototype/contracts`, most other `contracts` imports are the studio's own); `studio/Dockerfile.dockerignore` named exactly; a note that counts are at 7f07ae66f and are recounted on the window's base.

## Done when
check-docs passes ("docs OK" locally); the reviewer's round 2 approves this head.

## Explainer
What changed: the move plan's counts and missing files are corrected.
Why: a reviewer found that the plan understated the hooks to re-point and left 87 files without a destination.
What could break: nothing; a records file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
