# Review: PIPE-247e, off-Mac Lead-gap alarm (PR #6112), round 1, fresh reviewer

Head reviewed: `184d97cf31baf55ba1860370a9ea7f1bf1501a75` (branch `claude/runtime-lead-gap-alarm`), diff `origin/main...184d97cf31`.
Risky PR (it adds CI workflows, REVIEW.md §5), so every Important must be fixed or resolved with a one-line reason before Approve.
This is a pipeline item, not a screen: the journey test does not apply (no screen, nothing changes on the demo). Journey score: n/a.

**3 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `python3 -I product/tools/lead-gap.py --self-test`: exit 0, 15 PASS 0 FAIL.
* `python3 -I product/tools/write-token.py`: exit 0, "22 workflows, 0 findings".
* `lead-gap.py run --dry-run` against the real repository (read-only GETs): `verdict ok · action none`, Lead 19 min, Enforcer 7 min; the would-POST status is well formed. So both stamp readers parse today's live formats (`{"epoch": 1796771627, ...}` and `enforcer 09 Dec 04:57 IST epoch 1796772379: 9 FAIL (0 red)`).
* A probe of `judge()` and `decide()` with a stamp 30 s and 1 s ahead of `now` (output under Important 1).
* PR checks at this head: `self-test` (lead-gap-test) and `actionlint` passed. One of the two `Analyze (actions)` CodeQL runs failed and the other passed (see Questions).

## Checked and fine
* **Injection and token:** every `${{ }}` value reaches the shell only through `env:`. `test_gap` is a boolean input, and `LEAD_GAP_PAGE` goes through `PAGE_RE` before it is used in a mention. `persist-credentials: false` is set. The token is only sent as a header and is never printed (`call()` prints the exception, not the request).
* **The write job is main's copy only:** it runs on schedule and dispatch, with `ref: main` and `permissions: {}` at the top. The PR test job is read-only (`contents: read, issues: read`).
* **The scheduled run cannot fail red (A455, no email):**
  * checkout has `continue-on-error`, and `[ -r "$f" ] || exit 0` follows it.
  * The script runs under `|| true`, and the top-level `except Exception` exits 0.
  * `HTTPError` is a `URLError`, so every API error is caught.
  * At most 7 calls with a 20 s timeout fit inside the 5-min job timeout.
  * What is left is a runner or checkout hang reaching the job timeout. The deleted file had the same risk, so I accept it.
* **test_gap never turns main red:** `lead-gap.py:193-198` sets no status on a test gap.
* **The API calls are right:**
  * Issue listing (newest first by default, filtered on `github-actions[bot]`, PRs dropped).
  * The comment, the close (`PATCH state closed, state_reason completed`) and the status (40-hex sha check).
  * A failed listing turns `open` and `close` into `wait` (`lead-gap.py:166-167`), so a listing error never opens a duplicate.
* **decide/judge** match the claimed table, and the mutation (`>` to `>=`) fails "both at the limit".
* **Skill edits:** the lead skill's "~70%" is the founder's own number. "Whichever comes first" with P-446 (hand over after 200k beyond the start read) only keeps the existing rule alongside. Reading "leaner checks" as `lead-watch.sh lite` (LR-175, the lite check) is an interpretation, and the PR asks the tech lead about it openly. The Enforcer skill line only names the restored file. Neither edit invents a rule beyond the row.
* **Judgement rules (REVIEW.md §9):**
  * 12 (every file belongs to the row): yes.
  * 80 (no new account, key or purchase): the `LEAD_GAP_PAGE` variable is a setting the founder adds, not an account or key.

## Findings

### 1. Important: a stamp a few seconds "in the future" pages the founder (clock skew, floor division on a negative age)
`lead-gap.py:48-50`: `age = (now - epoch) // 60` floors, so a stamp 1-59 s ahead of the runner's clock gives `age = -1`. That counts as a gap, opens an issue, and the issue closes again on the next run (a false page that flaps). Probe:
```
judge("x", now+30, now, 45) -> (False, 'x: stamp 1 min in the future ...')
decide(now, now+1, now-60, None) -> (True, [...], 'open')
```
This is a regression against both existing judges:
* the deleted judge (`lead-stamp.sh judge`, `$(( (now - e) / 60 ))`) truncates toward zero, so a stamp under 60 s ahead counted as 0.
* `enforcer.sh:581` (`ep()`) allows 300 s.

A Mac clock slightly ahead of the runner, read soon after a push, is enough to trigger it. Bug class: **clock skew / floor-division off-by-one**.
**Fix:** treat a stamp as "future" only beyond a tolerance, for example `if now - epoch < -300: future`, else `age = max(0, (now - epoch) // 60)`. Add self-test cases "stamp 30 s ahead: none" and "stamp 10 min ahead: open".

### 2. Important: the Done when claims a dry run "against the real stamps", but nothing in CI reads a stamp (the test proves less than the claim)
The PR body's Done when and the `lead-gap-test.yml:27` step name say the `--test-gap` dry run runs against the real stamps. With `--test-gap`, `lead-gap.py:157-158` sets both epochs to `now - 999 min`, and `lead_epoch()` / `enforcer_epoch()` are never called. The grep `GAP · action (open|wait|remind)` passes whatever the readers do.

So these readers are exercised by no test, on the PR or anywhere else:
* the raw Accept header and the `epoch` int check (`lead-gap.py:107-113`);
* the `\bepoch (\d{9,11})\b` regex and the committer-date fallback (`lead-gap.py:116-127`).

A regression there makes the real alarm page "no stamp could be read" with no PR check going red. I checked them by hand (they parse today's formats), but the claim is still unproved. Bug class: **test proves nothing (claim mismatch)**.
**Fix (either):**
* (a) Add a dry run without `--test-gap` to `lead-gap-test.yml` and assert neither line contains `no stamp could be read`. This does not depend on freshness, so it does not go red when the Mac sleeps.
* (b) Add fixture cases to `--self-test` for both parsers (the JSON written by `lead-stamp.sh:32` and the commit message written by `enforcer.sh:836`, plus a message without "epoch" that falls back to the commit date).

In both cases, reword the claim to say what the dry run proves (listing and printing).

### 3. Important: after 100 reminders the alarm reminds every 10 minutes (pagination truncation)
`lead-gap.py:141-145` reads only the first page of comments (`per_page=100`), and GitHub returns comments oldest first. Once an issue holds more than 100 bot reminders (about 100 h of continuous gap, for example the Mac off over a long weekend, the case this alarm exists for), `last_page` freezes at the 100th reminder. From then on every run returns `remind`: a page to the founder's phone every 10 min until someone closes the issue by hand.
Bug class: **pagination truncation**.
**Fix:** request only recent comments, `GET /issues/{n}/comments?since=<ISO of now - repage>&per_page=100`; any bot "still no" comment in that window means `wait`. Or read the issue's `comments` count and fetch the last page. Add a self-test case for the chosen helper.

### 4. Nit: duplicate-page guard rests on GitHub creating the missing label (unverified external assumption)
`GET /repos/.../labels/lead-gap` returns 404 today. `lead-gap.py:183` relies on `POST /issues` creating the `lead-gap` label. If the label were dropped instead (GitHub silently drops labels the token may not set), `open_issue()` (`lead-gap.py:132`) would never find the issue, and every 10-min run would open a new one.
**Fix:** make the guard not depend on the label alone, either by also listing with `creator=github-actions[bot]` and matching the title "Lead-gap alarm", or by checking the label on the POST response. Ask the founder to run the `[TEST]` dispatch straight after merge, and confirm the issue carries the label before the first real gap.

### 5. Nit: stale wording in the tools the diff restores (stale docs)
`lead-stamp.sh:3,8` still says `lead-gap.yml` runs `lead-stamp.sh judge` with a 20-min limit, and `lead-watch.sh:538` says "over 20 min". The alarm now runs `lead-gap.py` with 45 min.
**Fix:** one line each.

### 6. Nit: the issue body blames the Lead when only the Enforcer is late (wording)
`lead-gap.py:178` always opens with "No Lead check has landed...", even when the Lead line is fresh and only the Enforcer line is late. The title (`late`) is right.
**Fix:** build the first sentence from `late`.

## Questions (left-out work, REVIEW.md §1)
* The Done when's "exactly one Enforcer task enabled" (remove the duplicate scheduled tasks) is owed by the desk as a Mac step. The Lead adds or keeps its row.
* After merge: the founder sets the repository variable `LEAD_GAP_PAGE` and runs the `[TEST]` dispatch. Until then a real page mentions nobody. The Lead tracks this as a founder step.
* "Leaner checks" read as `lead-watch.sh lite`: this needs the tech lead's confirmation (already a PR question). The lead skill's parenthesis "(founder's words; `lead-watch.sh lite` ...)" could read as if the lite mapping were the founder's words. Answer it in the same reply.
* `Analyze (actions)` (CodeQL) failed in run 48187702048 and passed in 48187694950 at this head. Re-run it alone to confirm it is not an alert on the new workflow.

Reviewer: Changes 184d97cf31baf55ba1860370a9ea7f1bf1501a75

---

# Round 2 (diff only, REVIEW.md §6, P-277)

Head reviewed: `1ba538f533b3754de09bebbeeff66397b2140696`. Scope: only what changed between round 1's diff (184d97cf31, `p.diff`) and the proposed diff the branch now carries (`product/qa/reviews/claude-runtime-lead-gap-alarm.proposed-diff.md`, one ```diff block; I checked it is byte-identical to `p2.diff`). Also in scope: the PR body's account of the refusal.
The branch itself now adds only three Markdown files against `origin/main` (the PR body, the proposed diff, this review). The tech lead's files are back to main's state, as the stop check (P-314, the runtime copy may not change the tech lead's files) required.
Journey score: n/a (a pipeline item, no screen).

**0 Important, 1 Nit, 0 Pre-existing** (new in this round; round 1's Nit 4 stays open, see below)

## What I ran
* `python3 -I wt/p/.../lead-gap.py --self-test`: exit 0, **24 PASS, 0 FAIL**. This adds the 30 s / 6 min / 10 min skew cases and 7 reader fixtures.
* `GH_TOKEN=… REPO=expat-ready/xpatready python3 -I wt/p/.../lead-gap.py run --dry-run` (read-only GETs): exit 0.
  * `verdict  ok · action none`, Lead 22 min, Enforcer 10 min.
  * Both real readers returned an epoch, and the would-POST status is well formed.
* `git apply --check p2.diff` on today's `origin/main` (af402256ae): passes.
* Lead skill after apply: 10296 bytes, against main's 10236. It is over the 10 KB limit (P-756), and the PR body discloses this.
* Probe of `open_issue()` with a fake client:
  * It requests `/issues/7/comments?since=<now − 2 × REPAGE>&per_page=100`.
  * A bot "still no" comment 40 min old gives `wait`.
  * `judge()` at +299 s gives fresh, and at +301 s gives "5 min in the future" (a gap).

## Round 1 findings
* **1 (Important, clock skew): fixed.**
  * `judge()` treats a stamp as future only beyond `SKEW = 300` s, the same allowance as `enforcer.sh`.
  * `age = max(0, now - epoch) // 60` makes a slightly-ahead stamp age 0.
  * The self-test covers 30 s ahead (fresh), and 6 and 10 min ahead (page).
* **2 (Important, the test never ran the readers): fixed.**
  * The readers are split into pure `parse_lead()` and `parse_enforcer()` functions. Fixture cases cover lead-stamp.sh's JSON, enforcer.sh's message, the commit-date fallback, a string epoch, non-JSON and a failed fetch.
  * `lead-gap-test.yml` gains a dry run without `--test-gap` that asserts `^verdict ` and no "no stamp could be read". That `! grep` is the last line of its `run:`, so it does fail the step. It does not depend on freshness.
  * The test-gap step's name and the header comment no longer claim "real stamps".
  * This new step has not yet run on a GitHub runner, because the branch carries no workflow file. It first runs on the PR that applies the diff (the tech lead's step).
* **3 (Important, comment pagination): fixed.**
  * The comments call now reads only the last two reminder windows (`since=`), so the newest reminder is always inside the page.
  * No self-test covers the helper. The filtering happens on GitHub's side, and the probe above confirms the URL and the `last_page` logic, so I accept it.
* **4 (Nit, label-dependent duplicate guard): not addressed.** The new title match narrows a listing that is still filtered by `labels=lead-gap`. If GitHub dropped the label, the listing would still return nothing and each run would open a new issue. The PR body's mitigation (the `[TEST]` dispatch after merge shows the label exists) is the check round 1 asked for. Left as a Nit, and the founder's post-merge step covers it.
* **5 (Nit, stale comments in lead-stamp.sh / lead-watch.sh):** left. These are the tech lead's files, and the PR body says so.
* **6 (Nit, the body blamed the Lead): addressed.** The issue body now says "A check stamp is late (the Lead's check, the Enforcer's run, or both)". It is not built from `late`, but it no longer blames the wrong side, and the title names the late stamp.

## Lead skill line (new wording)
"At ~70% context or 200k past your start read, whichever is first (P-973 (e), P-446; leaner checks: `lead-watch.sh lite`), refresh `RULES.md` …"
* It keeps main's P-446 trigger and adds P-973 (e) (the founder's ~70%) as the earlier of the two. Main's "at the first check after 200k" is the same trigger in practice, because a Lead only measures at a check.
* It drops the round-1 "(founder's words; …)", which resolves round 1's question that the lite mapping read as the founder's words.
* "Leaner checks: `lead-watch.sh lite`" (LR-175, the lite check) is still the lane's reading. It stays an open "Question for the tech lead" in the PR body. No new rule is invented.

## Refusal in the PR body
It is stated honestly.
* It quotes the stop check's P-314 message word for word, with the five files it named, plus the size (P-756) and missing-`PIPE-` glossary (LR-090) notes.
* It says the branch now holds only the proposal and asks the tech lead to apply it.
* Nothing goes around the refusal: no tech lead file is changed on the branch.

## Findings

### 7. Nit: the PR body still describes round 1's diff in four places (claim mismatch, symptom of editing only the Review section)
In `product/qa/reviews/claude-runtime-lead-gap-alarm.pr-body.md`:
* **Line 11:** says the proposal "was built and tested at 184d97cf31". The diff carries the round-2 fixes, which were never at that commit.
* **"What and why", Lead skill bullet:** quotes the round-1 line ("Hand over at ~70% … (founder's words; …)"), not the line in the diff.
* **"What and why", lead-gap-test bullet:** still says "plus a dry run of the test gap against the real repository", and does not mention the new real-reader step.
* **Done when:** "`lead-gap-test.yml` on this PR (GitHub runner) passes" cannot happen on this PR, which has no workflow file.

**Fix:**
* Line 11: "built at 184d97cf31, round-2 fixes tested locally at 1ba538f53 (24 PASS)".
* Lead skill bullet: quote the new line.
* lead-gap-test bullet: name the second dry run.
* Done when: say the test runs on the PR that applies the diff.

## Verdict
No open Important. Round 1's three Importants are fixed in the proposed diff, and the fixes add no new Important. This is a risky change (CI workflows, REVIEW.md §5), and each Important is resolved by a fix, as listed above. Nits 4 and 7 are left to the builder or the tech lead and do not block.

**0 Important, 1 Nit, 0 Pre-existing**

Reviewer: Approve 1ba538f533b3754de09bebbeeff66397b2140696

## Second fresh reviewer, whole head 4cc31ce84 — Changes (1 Important, 2 Nit)
I1 the hourly reminder timing had no test (mutants `"still no"`→`"zzz"` and `last = max(...)`→`pass` passed): fixed at 786a86d6e (stub comments, two cases; both mutants fail). Nit: "restored 9 Dec" in the Enforcer line: fixed. Nit: self-test counts inconsistent in the PR body: fixed. Note: creator listing per_page 30 → 100.

## Third fresh reviewer, whole head 786a86d6e — Approve (0 Important, 2 Nit)
Ran: apply exit 0; self-test 28/28 exit 0; dry run ok/none and test-gap GAP/open with no `/statuses/`; write-token.py 0 findings; check-workflow-security.sh 24/24; all five claimed mutants fail, plus three extra.
- Nit 1 (test proves nothing for one line): the `since=` window is untested (mutant `- 2 * repage * 60` → `- 0` passes). Fix when applying: the stub drops comments older than `since`; add "bot reminder 50 min ago, issue 3 h old: wait".
- Nit 2 (security claim wording): lead-gap.yml:9 says no branch can change the job, but a `workflow_dispatch --ref <branch>` runs that branch's file (the script stays main's, `ref: main`). Reword when applying.
- Questions: keep a row for the desk's "exactly one Enforcer task"; lead-watch-lite.sh:82 also names lead-gap.yml as the stamp's judge (with lead-stamp.sh and lead-watch.sh:538).
Fresh reviewer: Approve 786a86d6e64517bd6aa55945dda75ce90bdb0532
