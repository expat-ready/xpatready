# Review round 1: claude/intelligent-lovelace-o65kr7 at b4b5cc8ad882ab6552b11453fc0a86764398185b

TEST-FLAKES-C (QA-799, QA-1118, QA-1117). Test-only PR: no app code, no screen to walk, so there is no D1–D20 table,
no BIC table and no journey score (journey-test needs a built screen; nothing user-facing changed). Judged the diff
`git diff origin/main...HEAD` (4 files) against the PR body and BUGS rows QA-799, QA-1117, QA-1118, per root `REVIEW.md`.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.**

## What I ran
* j_35 twice on one fresh isolated copy `rvj35` :4463 (`isolated.sh rvj35 4463 start --ttl 40 PLATFORM_IDENTITY=local`),
  branch head: run 1 **21/21**, run 2 (the used copy, so the W1 list branch and the W3 no-attestation branch) **21/21**.
  The copy was stopped afterwards. Matches the PR's claim.
* capture-demo `--print-args` from prototype/ (no copy): `name=qapl6cap port=4476` gives `name=qapl6cap port=4476`, exit 0;
  `qapl6cap 4476` gives the same; `port=4477` gives `name=pl6cap port=4477`; `name=x port=4400` is refused, exit 2. Edge cases are under N1.
* PL-14 not run: I read the reset path (`api/src/demo.ts` reset, `main.ts:139`) and PL-1's and PL-17's guards.

## Does each fix wait on a real condition
* **QA-799 W1** (`j_35.ts:126`): fresh copy, it waits for `[data-empty]`; used copy, it waits for `[data-import-row]` and then
  needs no `[data-empty]`. `batches0` is read from `plat_import_batch` before the walk. The list (`engine.ts:525`) is
  unfiltered by state, so any earlier batch, even a draft, is listed. Real condition, no timer. A list error or a wrong empty state still fails W1. Root cause.
* **QA-799 W3** (`j_35.ts:149`): fresh copy, unchanged. Used copy, it passes only when GET `/platform/imports/attestation`
  answers `current` and no `[data-attest]` is in the page. The row count must still be exactly 1, so if the product loses the attestation (`current` null), W3 fails, and it also fails if a second row is written. Root cause. See N2 for the one gap.
* **QA-1118** (`check_pl14_proof_numbers_browser.ts:103-109`): it resets only when there is no release and `program_def` > 0, and it counts the
  reset as its own `ok` step (no silent catch). The reset (`demo.ts` ~600-640) removes cases, releases and the Structure,
  but this check reads only what `/demo/load {sample:"configured"}` then makes (`/api/public/coverage`, `/trust`), so it loses nothing the check needs. Root cause.
* **QA-1117** (`capture-demo.ts:28-34`): `name=`/`port=` are read, and the positional form still works. `--print-args` exits before
  any copy or film. Root cause. No retry, no timer and no new catch anywhere in the diff.

## Findings

**I1 (Important): unsafe destructive step, the new reset has no :4400 refusal.** `check_pl14_proof_numbers_browser.ts:106`
now calls `POST /demo/reset {confirm:"RESET"}`. Before this PR the check only tried a load, and on a copy that already held
data the load answered 409 and changed nothing. The check takes any port (`:30`, `Number(process.argv[2] ?? 4616)`) and
has no demo guard. Run against the demo while it holds an unpublished Structure, it would now wipe the founder's demo
workspace (cases, Structure, intake). That breaks the house rule "never :4400" (`AGENTS.md` / `WAY-OF-WORKING.md`). Its sibling
checks that reset all refuse first: `check_pl1_case_page_speed_browser.ts:21`, `check_pl17_grouping_browser.ts:18`,
`check_pl18_home_today_browser.ts:39`. The PR body says "as PL-1's … checks do", but it copies only the reset and not the
guard. Fix: put a line under `:30`, before any call, as PL-18 does:
`if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: this check may reset the copy; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }`
Show it with `tsx … check_pl14_proof_numbers_browser.ts 4400` giving exit 2.

**N1 (Nit): the argument parser has edge cases** (`capture-demo.ts:28-30`). Checked with `--print-args`:
* `port=` gives `port=0` and exit 0, because `Number("")` is 0 and an integer.
* `name=x 4476` gives `name=x port=4486`: the positional 4476 is dropped without a word. The real run would then
  stop whatever listens on :4486 (`isolated.sh:41`).
* `name=a=b` gives `name=a`, because `split("=", 2)` cuts the value at the next `=`.

`isolated.sh` refuses an empty or bad name, so the harm is small. Fix: refuse a port outside 1024–65535 (not just 4400 or NaN), and refuse a mix of `key=` and positional
arguments with exit 2, or fill only the slots not yet set. Use `a.slice(a.indexOf("=") + 1)` for the value.

**N2 (Nit): the W3 used-copy "box absent" read is instant** (`j_35.ts:150`): `(await p.locator("[data-attest]").count()) > 0`
is read once. `AttestationBox` renders only after its own query settles (`import-flow.tsx:120-122`). If the UI ever showed the box again despite
`current`, and that query were slow, W3 could miss it. In practice the query has settled long before, because the column step comes several awaited UI
steps earlier. Fix, if wanted: before this line, wait for the page's own `GET /platform/imports/attestation` response
(`p.waitForResponse`, registered before the upload), then count.

**P1 (Pre-existing): silent catch** (`j_35.ts:151`): `.waitFor({ state: "detached" }).catch(() => undefined)` after the
tick hides a box that never closes. The W3 row count (`=== "1"`) partly covers it. This diff did not add it. Log it for a later row.

## Questions (left-out work, P-582)
* QA-1146 (runtime r1a/r1c) is left out with a reason (it fails on a fresh copy, "FIX Major 3"). I agree it needs its own runtime-lane row.
* QA-864, QA-818 (fixed on main) and QA-865, QA-1079, QA-1086, QA-173, QA-202 (open PRs) are named and skipped. No X-row is needed.

## What I could not check
I did not run the PL-14 check or its mutation on a Structure-without-release copy, and I did not rerun main's j_35 on a used copy.
I rely on the PR's recorded runs for those. No screen, so there is no BIC, D-score or journey score.

**Verdict: Block** (I1 open). Under REVIEW.md §4 this is **Changes**: one Important with a one-line fix.

Reviewer: Changes b4b5cc8ad882ab6552b11453fc0a86764398185b

---

# Review round 2 (diff only): b4b5cc8ad8..d50a835a060cf59fa334352b40d3b0bd6fef85b3

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** I read only `git diff b4b5cc8ad8..d50a835a06`. Each round-1 finding is answered in it:
* **I1 fixed.** `check_pl14_proof_numbers_browser.ts:33` refuses `PORT === 4400 || DBNAME === "xr_studio_demo"` before any
  call. Checked: running it on `4400` exits 2, and on `4616 xr_studio_demo` it exits 2. Root cause.
* **N1 fixed.** `capture-demo.ts:28-32`:
  * Mixing the two forms is refused, exit 2.
  * The value is the text after the first `=`.
  * A port outside 1024–65535, or an empty name, is refused, exit 2.

  Checked with `--print-args`:
  * `port=`, `port=0`, `port=99999`, `name=`, `name=x 4476` and `name=x port=4400` each exit 2.
  * `name=a=b port=4476` reads `name=a=b`; `isolated.sh`'s name rule then refuses it.
  * `name=qapl6cap port=4476`, `qapl6cap 4476` and `port=4477` still read correctly.
* **N2 fixed.** `j_35.ts:136` registers `waitForResponse` for the page's own GET `/api/platform/imports/attestation`
  before the upload. The used-copy branch now needs that response before it judges the box: a real condition with a 30 s cap, and a miss counts as a failure, not a pass.
* **P1 fixed in this PR** (it was only meant to be logged, which is fine). `attestGone` folds the tick and the box's detach into the
  W3 `ok`, so a box that never closes now fails W3 instead of being swallowed.
* No new timer, retry or silent catch. Each new `.then(() => true, () => false)` feeds a counted `ok`.

Re-run: j_35 twice on a fresh isolated copy `rvj35b` :4463 at d50a835a06: **21/21, 21/21**. Run 2 is the used copy, and its W3
detail shows `attestShown:false` and `attestGone:true`. The copy was stopped afterwards. I did not rerun PL-14's full 32/32 (I rely on the PR's record). Its new guard is the only change to that file, and I checked it above.

**Verdict: Approve** (no open Important).

Reviewer: Approve d50a835a060cf59fa334352b40d3b0bd6fef85b3
