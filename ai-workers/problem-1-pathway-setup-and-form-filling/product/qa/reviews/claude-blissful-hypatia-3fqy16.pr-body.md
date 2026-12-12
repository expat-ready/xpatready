Title: lab: ENF-SHALLOW-CLONE, the Enforcer's clone borrows the main copy's objects (357 MB, not 2.9 GB)

## What and why
Pipeline row **ENF-SHALLOW-CLONE**, the first of three rows from the founder's top fix 3 ("manual overtake and exceptions ... go ahead and fix all of those on my behalf", typed to Desk 27 at 23:55 IST on 12 Dec). The other two rows are DISK-ALARM and QUEUE-ONLY-MERGE. This file is in `.claude/`, so **the founder merges it**.

On 12 Dec the Enforcer's scratch clone (`$TMPDIR/enforcer/clone`) took about 2.6 GB of `.git` while the disk was near 10 GB. The script's `--depth 500` does not help, because recent history holds the big files. Lead 16 hand-built the fix around 21:5x IST: alternates to the main copy's objects, a repack, and `core.commitGraph=false`. This PR makes that the script's own path, in `.claude/skills/enforcer/enforcer.sh` (the brief says `tools/enforcer.sh`, but there is no such file):
* **When the main copy is a full clone** (`$MAIN/.git/objects` exists and `$MAIN/.git/shallow` does not), the script runs `git clone --reference "$MAIN" --single-branch -b main` and sets `core.commitGraph false`. The clone keeps full history but borrows the main copy's objects. Each later run is a plain `fetch` with no `--depth`, so only new objects come down.
* **When there is no usable main copy** (none, shallow, or partial: git refuses a shallow reference, and a partial one lacks objects), the script runs `--depth 500 --filter=blob:none`, which takes about 200 MB of `.git`. Old files are fetched on demand.
* **The token** reaches git once, from the environment (`GIT_CONFIG_COUNT`/`KEY`/`VALUE`), as `http.https://github.com/.extraheader`. Every git call in the script uses it, and `-c "$AUTH"` is gone, so the token is no longer in `ps` (review round 1).
* **Self-healing:** a clone of the other kind is deleted and made again with no repack. That includes the old 2.6 GB clone without alternates, which now costs about 2 s to replace. A failed fetch or checkout, or an unreadable `HEAD^{tree}` or history, also deletes the clone and makes it again, once: that covers the main copy having pruned an object the clone borrowed.
* Nothing else changes: the 21 checks, the stamp, and the report are untouched.

## Done when (from the row), with evidence
Every run was in a cloud scratch folder, never the Mac's main copy. A full single-branch clone stood in as the main copy. All runs used `--no-stamp` (no stamp pushed) on origin/main `9355b9143c`. Live AI off, US$0.
* **A fresh clone made by enforcer.sh is under 1 GB on disk (`du`):** with a main copy, `du -sh clone` is **357M** in total: 2.9 MB of `.git` plus the checked-out files. With no main copy (the fallback) it is 537M. The baseline (the same script, plain full clone) is **2.9G**.
* **git fsck is clean:** `git -C clone fsck` on the `--reference` clone exits 0 with no output. `fsck --connectivity-only` on the fallback clone exits 0.
* **Same PASS/FAIL as with a full clone on the same origin/main:** all 21 `PASS|FAIL Cnn [red]` lines of the `--reference` run are identical to the full-clone run (`diff` empty). Both runs gave 14 FAIL, because the fake inputs and Linux leave the same checks unreadable. Two more runs gave the same 21 lines:
  * a second run on the same clone (the fetch path);
  * a run whose clone was the old full clone (it was replaced by a `--reference` clone, 357M).
  * The fallback run differs only in C02 and C19, which read the main copy itself (absent in that run), not the clone.
* `bash enforcer.sh --self-test`: exit 0, every line `ok`.
* **After review round 1** (head after 35315a5), runs again on the same origin/main:
  * the full and `--reference` runs: 21 lines, `diff` empty;
  * `--reference` clone 357M, `fsck` exit 0;
  * fallback clone 537M;
  * `GIT_TRACE_CURL` on a fetch with the new environment: 2 `Authorization` headers over 2 requests, so one per request, never doubled;
  * self-test exit 0.
  * One earlier pair differed in C10 alone, because a question on another PR passed 20 min between the two runs. The re-run pair is identical.

## Review
* Round 1 (`35315a5`): **Changes**, with 1 Important, 3 Nits and 1 Pre-existing.
  * Important 1, the auth header sent twice in fallback mode: fixed.
  * Nit 2, a broken alternate not caught: fixed with the health check.
  * Nit 3, a partial main copy: fixed.
  * Nit 4, the token in an exported variable: now scoped to github.com. `GH_TOKEN` is exported already.
  * Pre-existing 5, a failed fetch ignored: fixed, a failed fetch now re-clones.

## Risk
The `--reference` clone depends on the main copy's objects. If the main copy is deleted or its objects pruned, that clone's checkout fails. The script then deletes the clone and clones again, as the fallback kind when the main copy is gone. History-only objects missing would surface only in C03/C06's `git log`/`git show`. They are reachable from the main copy's own origin/main, so `gc` keeps them.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSZskpEyP2tjJa5nLV
