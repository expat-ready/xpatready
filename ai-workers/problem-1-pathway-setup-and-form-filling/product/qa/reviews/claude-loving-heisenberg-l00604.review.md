# Review, round 1: claude/loving-heisenberg-l00604 (bulk Minor lane I, validation and limits)

Reviewed head: `9160c5b0f40f231fc3b4278fa37fcde4eebb29ee` (base origin/main `492972bc0c`), the full diff `git diff 492972bc0c..HEAD`, one commit per bug.
Not a risky PR (no money, permissions, schema, migration or CI). It changes one shared contract, `contracts/findings.ts`, by adding one more refusal.

**1 Important, 3 Nit, 1 Pre-existing**

## What was run
* `npx tsx tests/check_qa365_reason_words.ts` 8/8, `check_qa232_supplies_source.ts` 9/9, `check_qa334_providers_reason.ts` 4/4, `check_qa279_open_case_errors.ts` 3/3: each exits 0.
* Fail before: the QA-334 and QA-279 checks, run against main's `providers-panel.tsx` and `cases.tsx` (copied from `492972bc0c`), give 1 passed, 3 failed and 1 passed, 2 failed. On main, QA-232's check cannot import `supplies-source.ts` because that file does not exist there. I did not re-run QA-365's mutation: dropping the one `.refine` line clearly lets "..." through.
* `npm run -s typecheck`: api has 15 known errors and 0 new, web has 0. Exit 0.
* Regression grep: no suite sends a finding reason (`/acknowledge`, `/waive`, `/dismiss`) that has no letter or digit, except qa's own `tests/qa/check_qa365_finding_reason_words.ts`, which expects that refusal. `check_m3s3_waive_api.ts` sends `"   "` to `/checklist-lines/:id/waive`, a different contract, and that input was already refused. `check_c45_supplies_browser.cjs` fills sources that carry a page number, so the new check before Send does not stop it.
* Divergence probe (a scratch script that compares `sourceProblem` with `SuppliesBody`):

  | Source | Panel (`sourceProblem`) | Server (`SuppliesBody`) |
  |---|---|---|
  | `"IMM 5484, pa\u00ADge 1"` (soft hyphen) | "Name the page…" | accepted |
  | `"IMM 5484, page\u200B1"` (zero-width space) | "Name the page…" | accepted |
  | `"IMM 5484 page 1 " + 120 × "x"` | accepted | "Keep the source under 120 characters." |

* Journey test (`.claude/skills/journey-test`): **not run, no score.** This is not a new screen, and the caller said not to start the app on :4400. The four fixes are small changes inside existing dialogs.

## Findings

### 1. Important: QA-232's rule in the panel is a copy of the contract and refuses sources the server accepts
`web/src/pages/supplies-source.ts:6-10`, used at `web/src/pages/supplies-panel.tsx:55`.
**Bug class:** a client rule that has drifted from the server contract.
**Root cause or symptom:** the fix repeats the rule instead of using it.

`contracts/document-supplies.ts:14-16,22-23` first runs `clean()`, which removes format characters such as soft hyphens and zero-width spaces (Break m2) and collapses whitespace, and only then tests the page pattern. `sourceProblem` only trims. So a source pasted from an official PDF that carries a soft hyphen or a zero-width space is accepted by the server but refused by the panel with "Name the page of the official words", although the page is visibly there. Send is blocked and nothing on screen explains why.

The panel also skips the 120-character limit, so that refusal still arrives only after the round trip, at the panel's foot. The file header says the panel uses "the server's own words" and the check claims "the panel's rule says what the server says", but the check only tries 6 plain strings, so the claim is not proven.

**Fix:** export the source schema (or `clean` together with the page refinement) from `contracts/document-supplies.ts`. Then have `sourceProblem` return the first issue from that schema's `safeParse`, as the panel already imports `ABOUT_WORDS` from the same contract. Add the soft-hyphen, zero-width and over-120 cases to `check_qa232_supplies_source.ts`. This adds `contracts/document-supplies.ts` to the Touches list, so re-run `touch-overlap.py`. If that file is taken by an open PR, a smaller fix is to apply the same `clean` inside `sourceProblem` and add the 120 limit; the same three cases must still pass.

### 2. Nit: QA-232's error text sits inside the `<label>`
`web/src/pages/supplies-panel.tsx:121`.
**Bug class:** the error is announced twice.

The `<span data-supplies-source-error>` is inside the `<label>`. That makes the error part of the Source box's accessible name, and `aria-describedby` reads it again as the description, so a screen reader says it twice. **Fix:** move the span just after `</label>`, keeping its `id`.

### 3. Nit: the PR body says QA-365 is fixed, but the row's "one reason rule" is still only half met
`contracts/findings.ts:46`.
**Bug class:** a claim wider than the fix.

The row asks for "one reason rule". After this PR the words part matches Ready to file (`engine/runtime/readiness.ts:308`), but the minimum length is still 3 here against 5 there. Keeping 3 is a fair choice, since the suites' reasons still pass, and qa's own check only asks for the words part. **Fix:** in the PR body, list QA-365's 3-versus-5 length difference under "Partly fixed rows stay open for qa", or say why it is left on purpose.

### 4. Nit: QA-334 and QA-279 are proved only by matching the source text
`tests/check_qa334_providers_reason.ts:11-16`, `tests/check_qa279_open_case_errors.ts:11-15`.
**Bug class:** the test checks how the code is written, not what it does.

Both checks fail before and pass after, which is enough for a Minor. But they match exact JSX text, such as `onChange={(e) => { setReason(e.target.value); if (reasonError) setMsg(null); }}`, so a harmless reformat would break them, and an equivalent fix written differently would fail them. A behaviour check would be stronger: one step in an existing browser check that presses Send with no reason, then types, and asserts that `[data-providers-why-error]` is gone. That can be a later row; it is not required here.

### 5. Pre-existing: the providers editor finds a reason error by matching the message's words
`web/src/pages/providers-panel.tsx:31`.
**Bug class:** an error routed by matching its wording.

`reasonError` is decided by `/reason|Say why/i` on the server's message. Today no other message from `api/src/document-providers.ts` contains "reason", so nothing goes wrong. After this PR, though, any such message would show only under the reason box and no longer in the notice box. The proper fix is for the server to name the field in its problem answer and for the panel to use `ApiError.field("reason")`, as `findings.tsx:134` does. Log it as a later row; it is not for this PR.

## The specific questions

* **Does each fix do what its row asked?**
  * QA-365: yes for the words part. Refusals reach the field through `e.field("reason")` (`web/src/runtime/findings.tsx:134`). See Nit 3 for the length part.
  * QA-232: yes. The refusal is on the Source box, with aria-invalid and aria-describedby, the box takes focus, and typing clears it. Finding 1 is the one exception.
  * QA-334 (reason part): yes.
  * QA-279 (part 1): yes.
* **Can QA-232's rule in the panel disagree with `Supply.source`?** Yes, see finding 1.
* **Does QA-334 keep other errors visible and focused?** Yes. Messages that are not about the reason still render in `[data-providers-said]`, which is scrolled into view and focused. A danger message only comes from `send()` while the editor is open, so a reason error always has its box on screen. The detection itself is the old heuristic, see finding 5.
* **Regressions in suites that send finding reasons:** none found, see "What was run".
* **Are static checks enough?** Yes for QA-365 and QA-232's rule: they are pure contract checks. For QA-334 and QA-279 they are acceptable for a Minor; see Nit 4.

## Spot-checks of "already fixed on main"
* **QA-832:** confirmed. `api/src/platform/identity/session/sign-in.ts:162,172,290` ends the attempt with "Too many wrong codes. Start again."
* **QA-840:** confirmed. `sign-in.ts:279` strips whitespace before `/^\d{6}$/` at :283.
* **QA-284 and QA-433:** confirmed. `web/src/runtime/filing-changes.tsx:74-76` uses `addRoleOffer`: the button is disabled when the role is full, with the reason beside it.
* **QA-1320:** confirmed. `web/src/runtime/questionnaire.tsx:319` uses `invalidBoxes` (`minor-batch-b.ts:73`).
* **Dropped rows:** each has a stated reason and none asks for new scope; I accept them. QA-292 goes to lane H (accessibility).

## Questions (left-out work, for the tech lead)
* The PR body's "Checks and results" still says "In progress", and the `run-suites.sh --only` results for the touched areas are not recorded yet. Both are "Done when" lines and must be filled in before the PR goes in the queue.
* qa's own `tests/qa/check_qa365_finding_reason_words.ts` is recorded as not compiling (re-test on 15 Dec). qa's retest needs it mended before it can close QA-365.
* Finding 5 (routing errors by their wording in the providers editor) is a candidate for its own row.

**Verdict: Changes.** Fix finding 1; the Nits are optional.

Reviewer: Changes 9160c5b0f40f231fc3b4278fa37fcde4eebb29ee

---

# Review, round 2 (diff only): `git diff 9160c5b0f40f231fc3b4278fa37fcde4eebb29ee..c14d9b99f4af6113634544534062a12444376212`

Reviewed head: `c14d9b99f4af6113634544534062a12444376212`. I read only the commits since round 1: af8533f12a, 0a0f766f34, 7962394a7e (commits round 1's review file), 7398fac6ba and c14d9b99f4.

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff)

## What was run
* `npx tsx tests/check_qa232_supplies_source.ts` passes 14/14. The other three checks are unchanged by this diff and still exit 0: qa365 8/8, qa334 4/4, qa279 3/3.
* `npm run -s typecheck`: api has 15 known errors and 0 new, web has 0. The `.ts` extension on the contract import follows an existing web pattern, for example `web/src/runtime/minor-batch-e.ts:3`.

## Round 1 findings
* **Important 1: fixed, at the root cause.**
  * `contracts/document-supplies.ts:21-26` exports `SupplySource`. It is the same `words(3, 120, …)` and page refinement as before, moved and not changed, and `Supply.source` now uses it. The server's behaviour is the same.
  * `web/src/pages/supplies-source.ts:7-9` now returns the first issue from `SupplySource.safeParse`, so the panel and the server share one rule with one cleaning step and the same words.
  * The check compares the panel with `SuppliesBody` on 9 sources, the soft-hyphen, zero-width and over-120-character cases among them, and adds a line for the 120 limit.
  * The panel already imported `ABOUT_WORDS` from the same contract, so the bundle pulls in nothing new.
  * The Touches list names `contracts/document-supplies.ts`, and the PR body records a fresh `touch-overlap.py` run that exits 0.
* **Nit 2: fixed.** `supplies-panel.tsx:120-121`: the message is now a `<p>` after `</label>`, tied to the box by `aria-describedby`. The box's accessible name is just its label again. A check line guards it.
* **Nit 3: answered.** The PR body now lists QA-365's 3-versus-5 length part under "Partly fixed rows", with the reason. Accepted.
* **Nit 4: answered.** The static checks are kept, and qa's retest is asked to walk QA-334 and QA-279. Accepted for Minors.
* **Pre-existing 5: left** as a candidate row for the tech lead. Accepted.
* **Round 1 question on Checks and results:** done. The PR body now records the `run-suites.sh --only` results (9 suites, exit 0) and re-runs of the supplies suites on 7398fac6ba. I did not re-run the browser suites; their results are as the builder reports them.

## Questions (left-out work, for the tech lead)
* Pre-existing 5 (the providers editor decides a reason error by matching the message's words) still needs its own row.
* qa's own `tests/qa/check_qa365_finding_reason_words.ts` still needs mending before qa can retest and close QA-365. The PR body says so.

**Verdict: Approve.** No Important finding is open.

Reviewer: Approve c14d9b99f4af6113634544534062a12444376212

---

# Fresh reviewer (whole head 6ea887400e2c536ea97def6aa35b3c32e6de7cca, finisher F5, 17 Dec)

# Fresh review: #7484 bulk Minor lane I (QA-365, QA-232, QA-279 part 1) at 6ea887400e2c536ea97def6aa35b3c32e6de7cca

0 Important, 2 Nit, 0 Pre-existing

Scope: the whole head, `git diff origin/main...HEAD` (00f07e28a8; head = merge 5d8ff2126f + a body-only commit). Fresh reviewer, no earlier round; the earlier .review.md was not read. Not risky (no money, permission, schema, CI or merge-rule change).

## Proof per QA row (re-run, not trusted)
| Row | Check | main 00f07e28a8 (mainwt) | head |
|---|---|---|---|
| QA-365 | tests/check_qa365_reason_words.ts | exit 1, 4 passed 4 failed | exit 0, 8/8 |
| QA-232 | tests/check_qa232_supplies_source.ts | exit 1 (web/src/pages/supplies-source.ts absent) | exit 0, 14/14 |
| QA-279 p1 | tests/check_qa279_open_case_errors.ts | exit 1, 1 passed 2 failed | exit 0, 3/3 |
All three match the PR body's table. QA-365 mutation reasoned: without the `.refine` "..." meets min(3), so the fail cases pass on main (seen above).

## Code
* contracts/findings.ts:46-48: the words refine sits inside `typed(...)` on the same chain as the NUL/invisible refine, so the API (api/src/findings.ts:135, `problemFromZod`) reports it on `reason`, and the dialog shows it on the Reason field (web/src/runtime/findings.tsx:134 `e.field("reason")`). Additive refusal; "x y z" and suite reasons still pass. Fixes the root cause (server rule), not just the UI.
* contracts/document-supplies.ts:21-26: `SupplySource` is the old inline rule moved verbatim and reused by `source:`; no behaviour change server-side. web/src/pages/supplies-source.ts parses with that same schema, so panel and server words cannot drift (the check proves equality on 9 sources incl. soft hyphen, zero-width, >120 chars).
* web/src/pages/supplies-panel.tsx:53-60, 120-121: refusal on the card's Source box (aria-invalid, aria-describedby, focus), cleared on change; no request sent. Root cause for QA-232 (checked before Send) rather than symptom.
* web/src/runtime/cases.tsx:360-361: name and client login clear their own error on change, same pattern as reference (line 359).

## Findings
1. **Nit** (test proves shape, not behaviour) tests/check_qa279_open_case_errors.ts:11-16 and tests/check_qa232_supplies_source.ts:23-25: the QA-279 check and the panel-wiring lines are regexes over source text; a refactor that keeps behaviour fails them and a broken handler with the same text passes. Fix: a browser line in check_a24_2_case_list_browser / check_c45_supplies_browser when those suites are next touched (the PR body already asks qa's retest to walk them).
2. **Nit** (dead branch) web/src/pages/supplies-panel.tsx:61: `c.source.trim().length < 3` in `missing` can no longer be true for a used card (SupplySource already refused it above); the line now only guards the quote. Fix: drop the source half, or leave it.

## Journey (journey-test, reviewer role): 8/10
Isolated copy rv7484 on :4486 (fresh DB, tests/setup_c45_walk.ts for Visitor visa), stopped by trap; 1024 px, Chromium.
* Supplies panel, Source + Send (from the Documents drawer, passport line): prefill "IMM 5484, page " kept, a fact and quote added, Send → message on the Source box "Name the page of the official words (for example "IMM 5484 (05-2026), page 1").", aria-invalid=true, aria-describedby=supplies-card-1-source-error, focus on the box, 0 POSTs, no foot error; typing "1" clears it (error gone, aria-invalid removed). Screenshot: scratchpad j/supplies-error-1024.png. Full marks.
* Open a case errors: not walkable on this copy ("Nothing is released yet", Open is blocked before the name/login refusals can appear); judged on code (cases.tsx:360-361, identical to the reference's working pattern) and the static check.
* A finding's reason: not walked in a browser (no case with findings on this copy); judged on the contract check, the API parse path and the dialog's field mapping above, plus the body's c75 findings API 55/55 and browser 28/28.
Score held at 8 for the two journeys judged on code, not walked.

## Questions (left-out work, P-582)
Named in the body already: QA-365's 3-vs-5 character rule (Lead decision), QA-279's other parts, QA-334 moved to #7485. Nothing further.

Fresh reviewer: Approve 6ea887400e2c536ea97def6aa35b3c32e6de7cca
