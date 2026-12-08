# Review: OPENER-ROOT-BODY (branch claude/serene-ride-6ppsom, code commit 0dc4976dd1c4160f6ce4348e06a5687cf5ec9d44)

Fresh reviewer (a separate agent that did not write the change). It reviewed `git diff origin/main...0dc4976dd1c4160f6ce4348e06a5687cf5ec9d44` under REVIEW.md.

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked
* Trigger (`.github/workflows/qa-pr-trigger.yml:14`): only `qa/reviews/**` is added to the push filter. The job is still a no-op with `permissions: {}`. qa-pr-opener.yml still runs main's script on same-repo push runs. A root `qa/reviews/` file is outside the qa paths, so `notqa` is always set and the branch can never open as a qa PR. `notrec` is set too, so the branch stays a draft.
* Opener skip (`qa-pr-opener.sh:83-86`): it is reached only in the builder branch, and only when the product-path file is not a regular blob. It goes through `skip`: one line, exit 0, before any API call. When the product file exists, the root check is never reached.
* Branch names: `claude/*` and the 40-hex SHA are enforced earlier. Git splits `$SHA:$rfile` on the first colon. The branch text reaches only an echo, as `bfile` already does.
* No other rule changed. The other lines in the diff are comments.

## Nits (no fix required)
1. `qa-pr-opener.sh:85`: `git cat-file -e` also succeeds for a tree or a symlink at the root path. The line then names something that is not a usable file. Harmless: nothing opens.
2. `qa-pr-opener.sh:83-85`: if the product-path file exists but is a symlink, and a root file exists too, the line says "move it to" a path that already exists. Rare, and still opens nothing.

## My run
`check-qa-pr-opener.sh` on a scratch worktree of the commit: **83 passed, 0 failed, exit 0**. Main's opener put back: 81/2. Main's trigger put back: 82/1. Each change is proved by a test that fails without it.

## Left out
The three stuck branches still need their files moved by hand. This change does not open their PRs (PL-1 and QA-flaky r1d have already moved theirs).

Reviewer: Approve 0dc4976dd1c4160f6ce4348e06a5687cf5ec9d44
