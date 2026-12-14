# Review: claude/screens-minor-batch-s6 (MINOR-BATCH-S6), round 1

Head reviewed: fa9050d0a097473648c7f1f68b5d3f7e7fdfe9e3 · base origin/main 3bc0a01d7 · reviewer: a fresh context that did not build it.
Rules: root `REVIEW.md` (severity, rounds), `.claude/skills/screen-review`, `.claude/skills/journey-test` (reviewer role: the one journey score).
Risky? It edits the firm staff guard (`api/src/platform/identity/guard.ts`), a permissions file, so REVIEW.md §5 applies: each
Important is fixed, or resolved with a one-line reason, before Approve. Who may do what is unchanged (verified below).

**1 Important, 3 Nit, 2 Pre-existing**

## What I ran (isolated copy rv6 on :4465, `AI_LIVE=off PLATFORM_IDENTITY=local`; never :4400; stopped after)
* `npx tsx tests/check_s6_refusal_states_browser.ts 4465 xr_studio_rv6`: **15/15, exit 0** (12 s).
* `check_adopt19_no_access_browser.ts` **23/23** · `check_pf20s_automatic_messages_browser.ts` **52/52** · `check_pf6_staff_browser.ts` **93/93** (the "Done when" suites; same copy).
* My own walk (Playwright, 1440 and 375 px, axe WCAG 2.2 A/AA on `main`, sideways-scroll test, full-page screenshots kept in my scratchpad, not committed):
  Case Officer at /platform/automatic-messages, /platform/advanced/timings, /platform/team, /platform/licences; Sample solo Owner user-S at
  /money/to-move, /money/trust, /money/monthly-check; **a Read-only person I added to sample-solo (trust off)** at /money/trust; Owner user-R
  at /platform/no-such-page, /platform/advanced/no-such, /settings/no-such-page. All 22 views: axe 0 violations, no sideways scroll, no page error
  (the only console lines are the refused fetches' own 403/404).

## Claims checked
| Claim | Result |
|---|---|
| QA-504: firm guard 403 in words, same status and code, key in `missing` | Met. `keys.ts:66-76` `missingPermission`; the API answered `403 MISSING_PERMISSION`, detail `You need the "Staff: manage" permission. Ask your firm's Owner or Admin.`, `missing:["agent/staff:manage"]`. Team and Licences show it ("Firm credential: manage"). Guard order unchanged (`guard.ts:111-113`): still refuses before the licence and terms checks. |
| Nothing reads the old guard text | Met. Searched `tests/`, `acceptance/`, `web/src`: the old sentence survives only in other guards (system guard `system-identity/guard.ts:154`, platform-settings, banner, platform-templates, booking settings, case notes), whose words this PR does not change; `check_pf115_registry.ts:138` reads the **system** guard's text, `check_fo3a2_feed.ts:134` the **booking settings** guard's (both untouched). No web code parses `agent/` out of a message. The web and API `keyWords` give the same result. |
| QA-1180, QA-1181: Case Officer sees the shared not-allowed state | Met at both widths ("Template: configure", "Go to your home"). `isRefusal` (any 403) is safe here: the recipes read declares one key (`recipes/routes.ts:26`) and pending terms answer 428, not 403. |
| QA-1162: feature-off banner gets "Go to your home", one sentence, no trust word | Met on To move, Trust and Monthly check (1440 and 375); Enter on it lands on /home. |
| QA-1161: the why line under the Trust refusal | Present, but see **I1**: in a trust-off firm it describes money the firm does not hold. |
| QA-1164: /platform/no-such-page trail "Page not found" alone | Met (also /platform/advanced/no-such and /settings/no-such-page); real pages keep their area (Settings › Team). |
| No trust word while trust is off | Met for the literal word: no "trust" in the body on any trust-off view. The meaning leaks once (I1). |
| Mutation (each fix line fails on main) | Not re-run by me; I read the check: every A–E pass line asserts the new state exactly and the fail sides are real. |

## Findings
**I1 · Important · untrue words in a gated state (AG-6-59, "no trust screen, word or button" while trust is off) · test proves nothing for the trust-off case.**
`web/src/modules/client-money/trust/home.tsx:23` and `:48`. The PR body says the refusal "is drawn before the page knows whether trust is on", and
then adds a sentence about trust money to it. Failure: a Read-only person in a trust-off firm (Sample solo) opens /money/trust and reads "This page
reads your clients' invoices and **the money held for them**": the firm holds no client money, so it is untrue, and it is the one line on a
trust-off firm's screens that describes the trust account (AG-06 v2.5 line 53, rule 10). Seen at 1440 and 375 px. `check_s6` D runs only in
sample-firm (trust on), so it cannot catch this. Fix: drop the clause ("This page reads your clients' invoices, so it needs that permission."), or
show it only once trust is known on; add a D line with a Read-only person in sample-solo asserting the why line holds no "held"/trust wording.

**N1 · Nit · copied rule (drift)** `api/src/platform/identity/keys.ts:68` copies `web/src/modules/platform/staff/contract.ts:36` `keyWords`. They
match today; a one-line test asserting both give the same words for the catalogue's keys would keep them together.

**N2 · Nit · string coupling** `web/src/modules/platform/frame.tsx:119-125` detects the not-found page by the label text that `App.tsx:70` writes
as a literal. Once App.tsx is free (#6906, #6883, #6866), make it use `NOT_FOUND_CRUMB`. `check_s6` E catches a drift in the meantime.

**N3 · Nit · unused option** `web/src/components/ui/feature-off.tsx:17,20,28`: no caller passes `inline` (the three users are full pages). Drop it
until a dialog needs it.

**P1 · Pre-existing · missing heading** /platform/team and /platform/licences refused for a Case Officer have no `h1` in `main` (axe passes: it is a
best-practice rule). Not touched by this diff. For a later row.

**P2 · Pre-existing · gate order** a Read-only person in a trust-off firm gets the permission refusal at /money/trust, not the feature-off banner the
Owner sees (`trust/home.tsx:48` runs before the feature-off branch at `:52`). That is why I1 matters. For a later row; the simple fix for I1 is enough here.

## Journey test (reviewer role, the one score for this check)
Journeys: (1) Case Officer opens Automatic messages and Timings by address, reads why, goes home; (2) Case Officer opens Team and Licences by address;
(3) trust-off Owner opens To move, Trust, Monthly check, goes home by keyboard; (4) Read-only person at Trust in a trust-on and in a trust-off firm;
(5) Owner mistypes a Settings address. Break-it: wrong role by URL (all four refused pages), a deeper unknown address, two keys at once (pure words line), 375 px.
Data underneath: the refused reads change nothing (GET only); the 403 body carries code, words and `missing` as claimed.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every journey ends on a clear state and a way home |
| Next step obvious | 1 | "Go to your home" on all refused and turned-off pages; "Back to Home" on not-found |
| Plain words | ½ | Permission in words everywhere; I1's sentence is untrue for a trust-off firm |
| Feedback and state | 1 | One state per page, no error box for a refusal |
| Correct data | 1 | 403 `MISSING_PERMISSION`, words, `missing` exactly as claimed |
| Error recovery | 1 | Enter on the home link lands on /home |
| Accessibility and screen sizes | 1 | axe 0 on 22 views, no sideways scroll at 375 (P1 is pre-existing) |
| Speed | ½ | Pages settle well under my fixed 3 s wait; LCP/CLS not measured (no `JOURNEY_STRICT` run) |
| Visual quality | 1 | Shared NoAccess and FeatureOff look; screenshots at both widths |
| Trust and sources | 1 | No AI or official values on these states; Sample banner present |
**8.5 / 10, pass** (no 0). To raise it: fix I1 (plain words to 1); a `JOURNEY_STRICT=1` run for speed.

The scorecard (BIC-01 to BIC-20) and D1–D20 are not scored: this is a minor batch with no `screens/NN/concept.md`; the checks above stand in.
Journey report: kept here, as the brief names this one file.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the mutation run on main (read, not repeated);
`/run full` (owed by the PR per its body).

## Questions (left-out work, REVIEW.md §1)
* QA-393 left open (files in #6883, #6885): needs its row kept open. The builder's Question 2 (booking settings, timings, case notes still word the
  raw key) is a real follow-up row; so is the system guard (`system-identity/guard.ts:154`) and the platform-settings, banner and templates refusals.
* The builder's Question 1 (page name in the heading) is for the tech lead; I agree "Money" is the safe heading under AG-6-59.

**Verdict: Changes.** Fix I1 (one sentence and one test line), then a round-2 diff-only review.

Reviewer: Changes fa9050d0a097473648c7f1f68b5d3f7e7fdfe9e3

## Round 2 (diff only, P-277: `git diff fa9050d0a..d8184b0be`)

Head reviewed: d8184b0be00c8d13a130e5c4deb4d7f58935b8fc. Read only the round-2 diff: `no-access.tsx`, `trust/home.tsx`,
`check_s6_refusal_states_browser.ts`, the PR body and the breaker's file.

**0 Important, 0 Nit, 0 Pre-existing (new). Round-1 status: I1 fixed; N1–N3 and P1–P2 answered with reasons, accepted.**

* **I1: fixed, at the root cause.** `trust/home.tsx:23` now reads "This page reads your clients' invoices, so it needs that permission.", which is
  true whether trust is on or off. The new line "S6 D QA-1161 review I1" signs in a Read-only person in the trust-off Sample solo firm. It
  asserts the why line, no "money held" and no trust word. On round 1's file that line fails (the builder's mutation: 4 of 18 fail; I read it
  and agree it would fail, since the old sentence contains "money held").
* **Breaker m1 (in the diff): fixed and sound.** `no-access.tsx:22`: `isRefusal` needs `status === 403 && problem.code === "MISSING_PERMISSION"`.
  `StaffApiError` has `readonly problem: Problem` (`platform/session.ts:233`), so the check reads a real field. The guard still sends that
  code (`keys.ts` `missingPermission`), so QA-1180 and QA-1181 still show the not-allowed state: lines A pass, and `check_pf20s` J1 52/52.
  The new "break m1" lines intercept the recipes read with a 403 NOT_LICENSED and check that the page's own error shows. That is a real fail side.
* **Answers to round 1:** N1 (shared words rule needs a shared file the Node check can load: later row), N2 (wait for App.tsx's PRs) and N3
  (keep `inline`) are reasonable. P1 and P2 are logged for later rows. No change is asked for.
* In the diff, not a finding: the `TRUST_REFUSED_WHY` line ends with its `;` inside the trailing comment (`home.tsx:23`). Automatic
  semicolon insertion makes this harmless; typecheck and CI lint cover it.

Runs, on my own fresh isolated copy rv6b at :4466 (`AI_LIVE=off PLATFORM_IDENTITY=local`; never :4400; stopped and removed after):
`npx tsx tests/check_s6_refusal_states_browser.ts 4466 xr_studio_rv6b` **18/18, exit 0** · `check_pf20s_automatic_messages_browser.ts` **52/52**.

Journey score: unchanged parts stand. Plain words rises to 1 with I1 fixed: **9 / 10, pass** (speed stays ½: no `JOURNEY_STRICT` run).

**Verdict: Approve.** No open Important. Risky-PR rule (§5): the one Important is fixed.

Reviewer: Approve d8184b0be00c8d13a130e5c4deb4d7f58935b8fc

## Round 3 (diff only: 9fa451ca4..4b9920c7f)

0 Important, 0 Nit, 0 Pre-existing.

Scope: `git diff 9fa451ca4..4b9920c7f` is one file. In
`prototype/studio/tests/check_s6_refusal_states_browser.ts:8-10` the two-line `npx tsx` usage comment is replaced by one line.
Nothing else in the file or the PR changed. This is a fix PR for the pr-suites part 8 failure (run 49232524981, "Database
`xr_studio_s6` does not exist"). It fixes the **root cause**: the usage line did not match the one-line form that
`product/tools/run-suites.sh:417` needs (LR-110), so the suite ran as a plain suite with no copy of its own. The symptom
was the missing database.

Checked (in bash, as run-suites.sh runs it):
- `grep -m1 -E "studio/tests/check_s6_refusal_states_browser.ts"` (run-suites.sh:404) now picks the new line, and the
  run-suites.sh:417 regex matches it. It gives name `s6`, port `4461`, two settings (`AI_LIVE=off`,
  `PLATFORM_IDENTITY=local`), tool `tsx` and args ` 4461 xr_studio_s6`. With a lane prefix (tried with `p1`, slot shift
  to 5461) the args are rewritten to ` 5461 xr_studio_p1s6 `, so a lane reads its own copy.
- Copy clash: no other suite in `studio/tests/` uses copy name `s6`. Port 4461 is also the usage port of 9 other suites
  (for example check_b155_siblings, check_forms_c36_rule_facts and check_csnt1n_person_note_browser). This is the existing
  pattern, not a clash. run-suites.sh starts, runs and stops each copy in turn (lines 419-423). Separate lanes and slots
  are shifted by `iname`/`iport` (lines 200-201).
- I did not re-run the browser check. The builder reports 18/18 on a fresh isolated copy started from this exact line, and
  the diff touches only a comment.

Round count: this is a third round (a push after the round-2 Approve, REVIEW.md §6). I found no `Lead allows round 3:`
line in the repository. I could not read the PR comments here. The approval below should be posted only with the tech
lead's line, or the tech lead turns it into a `Fresh reviewer:` line.

**Verdict: Approve**

Reviewer: Approve 4b9920c7f0c4df9a809ff7401a19b51e1a695c99
