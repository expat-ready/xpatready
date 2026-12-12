# RQ-03 review, round 1: New case for an existing client, from the client page

Reviewed: branch `claude/runtime-rq03` at exact commit 77d454ca554657ad4007990b241643898d894a12, against origin/main 009bc09c23. The reviewer did not build this. Rules applied: root `REVIEW.md` (it decides severity and rounds), the screen-review skill and the journey-test skill. This PR is risky: it adds a permission-keyed route and a path around the production guard (QA-621, "simulated person's door closed in production").

**1 Important, 3 Nit, 2 Pre-existing.** Journey score **7.5 / 10** (below the pass mark of 8; report: `journey-test-reviewer-2026-12-12.md`). Screen verdict: **Ship after fixes**.

## What I ran (isolated copy rv_rq03 on :4697, never :4400; live AI off, US$0)
* `check_case_rq03_second_case.ts 4697 xr_studio_rv_rq03`: **32/32 passed**, exit 0. The test switched the copy to production at the end, as designed.
* `check_fo13c_conflict.ts` (`--tsconfig api/tsconfig.json`, on its own scratch database): **46 passed, 0 failed**. This proves the `gate.ts` refactor kept FO-13c's behaviour. The PR body only claims that; its Checks line still reads `SUITES_RESULT`.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0).
* A probe through the API and SQL after restarting the copy in local mode: win a person, Convert, **Undo convert**, then `POST clients/:id/cases`. Result below (I1).
* A walk in a headless browser at 1440, 1024, 512 (1024 at 200 % zoom) and 400 px: the refusal path, Cancel, reflow and axe. Screenshots are in the reviewer's scratchpad, not committed.

## Findings
**I1 · Important · logic error: the door gets around Undo convert.** `api/src/case-clients/open-for-client.ts:55` refuses only when the offer's state is `OPEN`. A client whose Convert was undone (offer `WITHDRAWN`) or whose client record is still catching up after a re-win (`CHANGED`) passes. The page offers the button in both states as well (`web/src/runtime/clients.tsx:208`: `o && !o.offer`).
* The offer door refuses both states in plain words (`prospect-won.ts:198-199`, `OFFER_REFUSED.WITHDRAWN`: "The Convert to client was undone … Convert the prospect again first.").
* Probe result: Undo convert answered 200, and the offer then read `WITHDRAWN`. `POST /runtime/clients/<id>/cases` still answered **201**, and `runtime_case` held 1 row for that client. The prospect stayed in its ACTIVE pipeline stage with `won_via` null, so a case opened for someone the firm had un-converted.
* Fix: in `offerOpen`, also refuse `WITHDRAWN` and `CHANGED` with `OFFER_REFUSED`'s words (409, nothing opened). Check this both before the opening and inside its transaction, as now, and hide New case in those two states. Add a pass and a fail line to the test: Undo convert gives 409 with no case row, and Convert again lets New case open the case.

**N1 · Nit · focus lost on Cancel** (a keyboard focus-order problem, BIC-20 "Accessible and keyboard-complete"). In `clients.tsx:210` and `:495`, Cancel unmounts the panel and focus falls to `<body>`; my walk confirmed this. Fix: move focus back to the New case button on close, for example with a ref and `requestAnimationFrame` after `setNewCase(false)`.

**N2 · Nit · refusal with no way forward** (BIC-13 "Errors say what and how to fix, where it happened"). A refusal such as `CONFLICT_CHECK_STALE` or `CONFLICT_CHECK_REQUIRED` shows "a new check is needed" (`clients.tsx:496`). The client page has no link to the prospect page, where checks are recorded. Fix: when the code is `CONFLICT_CHECK_*` and the client has a prospect, add a "Record a new check on the prospect page" link.

**N3 · Nit · plain words in the timeline** (D10 "Language and guidance"). The new front-office audit line (`open-for-client.ts:96-97`, action `case.opened` on `fo_person` or `fo_company`) shows on the client's Timeline as "Other change · C-2026-00008". Fix: give the action its words, "Case opened", in the timeline's label map.

**P1 · Pre-existing · missing guard: Undo convert does not check for cases.** `front-office/sales/prospects.ts:356` says "only while the client is empty", but `undoConvert` (lines 360-368) never counts the client's cases. After a first case, a Convert can still be undone and the offer reads `USED`, so this PR's door stays open for that client. This belongs in a later row (sales/README notes that cases do not link to prospects yet). It is not fixed here.

**P2 · Pre-existing · console error on the client page.** `GET /api/demo/status` answers 403 for a staff session on `/clients/:id` at every width. It comes from the demo chrome, not this diff, but it would fail a `JOURNEY_STRICT=1` run.

## Questions (work left out; the Lead decides on rows, P-582)
1. **Company client path: no test line.** On reading, it is right: a contact is required and must be live (checked again inside the transaction), a Corporate program gets 422 `PROGRAM_NOT_OFFERED`, the conflict check is the company's, and the audit entity is `fo_company`. Still, none of its five refusals or its success path has a test, although the PR body claims them under FO-98c BR-1 and BR-3 (the rules on a company's principal applicant and programs). I recommend adding one company line with I1's fix.
2. **The re-check inside the transaction is proved only by its structure.** The QA-621 sweep counts two `clearanceOfParty` calls, so removing the inner call fails the sweep. Removing `lockParty` at line 93 fails nothing. A test that holds the party's advisory lock, changes the email, then releases would prove it. The lock order itself is sound: `case-open:<firm>`, then `fo-conflict:<party>`. No path takes them the other way round (`prospect-won.ts` takes `prospect-won`, then `case-open`; FO-13c's check, retainer and win paths take only the party lock), so it cannot deadlock.
3. **POTENTIAL_CONFLICT.** `clearanceOfParty` accepts a latest check of "potential conflict". The win also needs the signed retainer as written consent (`clearForWin`); a second case needs nothing more. Lead 6's answer ("the latest clearing, unchanged check suffices") may or may not cover a new engagement under s. 15(1). This is for the tech lead. Unconfirmed: no counsel.
4. **Merge order.** The row says RQ-03 waits on RQ-04 (#6563), which is not on main at 009bc09c23. Until it merges, a **person** client can open a Corporate program through the API. The panel's list hides those programs, but the server does not refuse them. Merge after #6563, or have this door refuse Corporate for a person too.
5. **Records.** Replace the PR body's `SUITES_RESULT` placeholder with the real results.
6. **Idempotent replay order.** The conflict and offer checks (`open-for-client.ts:58, 83`) run before `createCase`'s replay. A retry with the same key after the client's email changed gets 409 STALE instead of the case it already opened. This is rare; noted, not counted (at most 3 Nits).

## Row's "Done when", one by one
A second case opened from the client page: proved on the local copy (A1, B1); the signed-in production opening is proved by the sweep plus the 401s (P1), an honest gap that needs Cognito. 409 `CONFLICT_CHECK_REQUIRED` with no row: proved, and the mutation is real. Another firm's client 404: proved. Plan limit: proved. Double click, including two at once: proved. Keyboard only and axe at 375, 1024 and 1440: proved. CS-W3 census line: present. The PR does not claim the "undone Convert" refusal (I1), and nothing proves it.

## Scores D1–D20 (1–5)
D1 Requirement fit 4: AG-7-78 r3 is met through the panel, and the panel instead of the wizard is explained · D2 Data integrity 3: I1 · D3 Reuse 5: one `createCase`, `programsForCompany` and `companyContactsOf` reused · D4 Rule integrity 4 · D5 Stability and recovery 4: double click and races hold; see Q6 · D6 Freshness and governance 4: the audit line names the check · D7 AI trust N/A · D8 Orientation 5 · D9 Flow of information 3: N2 · D10 Language and guidance 4: N3 · D11 Feedback and state 5: alert with focus, toast, skeleton · D12 Visual quality 5 · D13 Accessibility and responsive 4: N1; axe clean at every width · D14 Looks like the team's product 5 · D15 Speed 5: refusal in 100 ms · D16 Testability 4: Q1, Q2 · D17 First-use intuitiveness and D20 User pain solved: simulated only · D18 Information provenance 4 · D19 End-to-end capability closure 4: GJ14's first part (renewal or extension for an existing client) now closes in a production set-up.

## BIC scorecard (EXPERIENCE.md §6, the Best-in-class checks)
BIC-04 Incomplete is normal, invalid refused: Met (field error "Choose a program."; nothing sent) · BIC-11 One primary action per panel: Met ("Open the case") · BIC-13 Errors say what and how to fix: Partly (N2) · BIC-14 Help in place: Met (hints) · BIC-18 States drawn and teaching: Met (skeleton, load-failure Notice with Try again, no-program Notice) · BIC-19 Low cognitive load by layout: Met · BIC-20 Accessible and keyboard-complete: Partly (N1) · BIC-01–03, 05–10, 12, 15–17: N/A (no facts, AI, roles or filing on this panel).

## Could not check
A real Cognito sign-in in production; a screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); the full suite run the PR body leaves as `SUITES_RESULT` (only FO-13c was re-run).

Reviewer: Changes 77d454ca554657ad4007990b241643898d894a12
Verdict: Changes 77d454ca554657ad4007990b241643898d894a12

## Round 2: only the diff since round 1 (77d454ca554657ad4007990b241643898d894a12..557017b1f80033592d642747db70e9265fe32fd0)
**0 Important, 1 Nit, 0 Pre-existing.** This round reads only the diff and the PR body's new "Review findings" and "Questions" sections, as REVIEW.md §6 allows.

**What I ran:** `check_case_rq03_second_case.ts` on a fresh isolated copy, rv_rq03b on :4697. It passed **38/38** (exit 0), and the copy was stopped afterwards.

**Round-1 findings:**
* **I1 is fixed, at the root cause.** In `open-for-client.ts`, `offerOpen` now refuses `WITHDRAWN` and `CHANGED` with `OFFER_REFUSED`'s words (409 `OFFER_<state>`). It does so before the opening and again inside the transaction (with `exceptCase` = the new case, so its own row does not read as USED). The page shows New case only for `NO_OFFER` or `USED` (`clients.tsx:212`). Test A7 (409, no row) and B1 (no button) prove it; my run passed both.
* **N1 is fixed.** On Cancel, a ref plus an effect run after the panel unmounts puts the focus back on New case. B1 proves it (`focused === data-new-case`).
* **N2, N3, P1 and P2:** each is answered once in the PR body as a follow-up for the tech lead. Accepted.
* **Round-1 questions:** Q1 (company path has no test line) and Q2 (removing `lockParty` alone fails nothing) are acknowledged in the PR body and stay open for the Lead. Q4 (merge order) is answered: the door now refuses a person client on a Corporate program itself. Q5 is done: the suite results are filled in. Q3 and Q6 are covered under breaker M3 and m1 below.

**What the diff adds:**
* **Retry short-cut (breaker m1): correct, and it skips no safeguard.** The lookup is scoped to workspace, firm key, this client and the key. Only when it matches are the offer, Corporate and clearance checks skipped, and `createCase`'s own replay then compares the fingerprint and returns the case. A different body still gets 409, and the principal and contact checks still run. A key can only match a case this door already opened for this client, because the offer door takes no key. So the skipped checks were met when that case opened.
* **Person client on a Corporate program (breaker M2): correct.** `clientTypeOf` now runs for a person client too. `combinationId` is UUID-checked by the schema, so an unknown id reads as individual and `createCase` answers 404, never a server error.
* **Potential conflict (breaker M3): the safer side, flagged in the open.** A latest check that found a `POTENTIAL_CONFLICT` is refused with 409 `CONFLICT_CONSENT_NEEDED`, both before the opening and inside the transaction. It blocks only that result. "No conflict" still opens; the stale, required, unconfirmed and cannot-act refusals are unchanged. This goes further than Lead 6's answer, but openly, as Question 1 in the PR body, so nothing deviates silently. One note for the tech lead's ruling: the refusal tells staff to open the case "from a new prospect". Until RQ-05 ("one client for one person") is built, that makes a second client record for the same person. Unconfirmed: no counsel.

**N4 · Nit · test proves nothing on this copy** (`check_case_rq03_second_case.ts`, the A6 break M2 line). With no released Corporate program on the copy, the line checks the door's source with a regular expression, not its behaviour; my run took that branch. Fix: in setup, mark a Sample combination's pathway Corporate (as the breaker did on 77d454ca), so the 409 `CLIENT_KIND_MISMATCH` is proved by a request.

Risky PR (REVIEW.md §5): the one Important from round 1 is fixed, and none is open.

Reviewer: Approve 557017b1f80033592d642747db70e9265fe32fd0
Verdict: Approve 557017b1f80033592d642747db70e9265fe32fd0
