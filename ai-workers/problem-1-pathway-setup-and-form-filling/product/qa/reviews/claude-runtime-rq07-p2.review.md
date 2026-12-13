# Review: RQ-07-P2 (linked cases part 2), round 1

Commit `1ad35fddaa389c1ecf8f372fc0cefbf75cae30c0`, branch `claude/runtime-rq07-p2`. I did not build this. I read the full diff (`git diff origin/main...1ad35fddaa`), BACKLOG row RQ-07-P2 (its Done-when is the bar) and the PR body, and I walked the isolated copy at :4741 (never :4400). This is a **risky PR** (REVIEW.md §5, breaker: permissions), so each Important must be fixed or resolved with a reason I accept before Approve.

**2 Important, 3 Nit, 1 Pre-existing**

## What holds
* The server checks run before anything is written. `mayLinkFrom` (`api/src/case-links.ts:89`) answers 403 without `agent/case:edit`, and 404 in part 1's words for a case outside the person's scope or from another firm. `linkOpening` (`:98`) checks both again inside the transaction and runs last in the opening (`open-for-client.ts:133`), so a refused link leaves no case. The link has the right direction (new case `from`, earlier `to`), one `case.link.created` line, and the earlier case's row is locked.
* The contract change is additive and strict. `WORKER_PERMIT` is refused with 400 naming `linkFrom`.
* The tests prove the claims. API 17 lines and browser 21 lines, each with a pass and a fail; the mutation (two transactions) is caught by D5.
* I re-ran the two "pass unchanged" suites on :4741 at this head: `check_case_rq07_case_links.ts` **26/26**, `check_case_rq03_second_case.ts` **38/38**.
* My own walk at 1024 px used the keyboard only for the main path: the button is reached by Tab, focus lands on the panel heading, and the kind select can be changed. axe found no WCAG 2.2 A/AA violation at 400, 1024 and 1440 px, with no sideways scroll. The case page was ready in 1.4 s. Plain-text number for a case the person may not open: proved by browser W2 and API D1.

## Findings

**I-1 Important: a retry with the same key but a different link is not refused. It answers the earlier case as if linked as asked.** Bug class: idempotency fingerprint gap (wrong data).
`api/src/case-clients/open-for-client.ts:113` leaves `linkFrom` out of `request`, so createCase's fingerprint (`api/src/runtime.ts:342`) never sees it. The replay checks (`open-for-client.ts:75`, `runtime.ts:349-354`) therefore treat a request that differs only in `linkFrom` as the same request. Every other field that differs gets 409 ("This idempotency key was already used for a different case request").
Reproduced on :4741 with one key: the first POST with `linkFrom {kind: RELATED}` made case 0b69b15a… with a RELATED link. The same key with `kind: REAPPLICATION_OF` answered the same case, and so did the same key with no `linkFrom`. The link stayed `RELATED|ACTIVE`. The same key with `clientActor` changed answered 409.
It can happen on screen. The panel keeps one key for its whole life (`web/src/runtime/clients.tsx:428`). If an Open succeeds on the server but its answer is lost, and the person changes the kind and presses Open again, the toast says "linked to C-…" while the stored kind is the old one.
Fix: make `linkFrom` part of what the replay compares. Either pass it to createCase as a fingerprint part (the way `imported` is), or, on a replay in `openCaseForClient`, read the replayed case's opening link and answer 409 with the same words when the caseId or kind differs, or when a link is asked for and none exists. Add API lines first: same key with another kind → 409, no second case and no change to the link; same key with no `linkFrom` → 409.

**I-2 Important: after the case is opened, the browser's Back reopens the preset New case panel, ready to open a second linked case.** Bug class: stale navigation state (duplicate after Back).
The preset lives in the address (`clients.tsx:41`, read into state at `:184`). On success the panel pushes `/cases/<new>` (`:462`) and leaves `/clients/<id>?newCaseFrom=…&kind=…` in history. Walked at 1024 px: Open → new case page → Back → the panel is open again, linked to the same earlier case, with a fresh create-request key. RQ-03's own New case did not do this, because its open state was never in the address. A person checking "did it open?" sees an unopened form; a second Open makes a second case and a second link.
Fix: drop the preset from the history entry once it is used. Either `setParams({}, { replace: true })` in ClientPage right after reading it into state, or replace the entry before `nav(...)` on success. Add a browser line: after Open, `page.goBack()` → no `[data-new-case-panel]` and no second case.

**N-1 Nit: the PR body has unfinished evidence lines.** Bug class: record placeholder.
`product/qa/reviews/claude-runtime-rq07-p2.pr-body.md` still says `SUITES_PLACEHOLDER`, and "Breaker: see Review". Put in the two suites' results (I got 26/26 and 38/38, above) and the breaker run's result, or say who runs the breaker (the row's Done-when names it).

**N-2 Nit: the links line shows nothing when its read fails.** Bug class: silent error state.
`web/src/runtime/case-links.tsx:60` returns `null` on error as well as while loading, so a failed read looks like "no links" (BIC-18). Fix: one muted line, "Links could not be loaded. Try again", when `q.isError`.

**N-3 Nit: focus drops to the page body after "Keep it" or "End it".** Bug class: focus not restored.
`case-links.tsx:82` and `:67` unmount the focused button. Fix: return focus to the line's End link button after Keep it, and to the links block (or the Earlier links summary) after End it.

**P-1 Pre-existing: the case page asks for `GET /api/demo/status` and gets 403 on every load for a staff session.** Bug class: console error in demo chrome.
This is not in this diff, but it fails a `JOURNEY_STRICT=1` run of any case-page journey (LR-125, the strict journey run). It goes to a later row.

## Screen review (screen-review skill; the concept is the BACKLOG row and `design/rq-rows-shape-2026-11-24.md` §3)
D1 requirement fit: met. Every Done-when line is proved, and the decided-filing preset is proved on the pure rule, as the PR says. D2 data integrity: partly (I-1). D5 stability and recovery: partly (I-2). D8 orientation, D9 flow and D10 words: met ("Linked: C-… (re-application of)", "re-applied as" is in PR Question 3). D11 feedback: partly (N-2). D12 visual quality and D14 team look: met (team Button, FoldOut, tokens; screenshots at 400, 1024 and 1440). D13 accessibility: met (axe clean, keyboard main path), focus nit N-3. D15 speed: met (1.4 s; one list read per case, no per-row requests). D16 testability: met (pass and fail lines; the mutation is caught). D3, D4, D6, D7 and D18: N/A or unchanged. D17 and D20: simulated only. D19: GJ14's re-application step is now closed on screen; SA1B-KEYDATES is still open.
BIC (EXPERIENCE.md §6): 11 one primary action per panel: met ("End it" is the only filled button in the confirm). 13 errors: met (server words in place, `role=alert`). 14 help: met (the kind has a hint). 18 states: partly (N-2). 19 layout: met. 20 accessibility and keyboard: met at 1024 and 400 px (400 px stands in for 200 % zoom). BIC-01 to 10, 12, 15, 16 and 17: N/A (no facts, forms, signing or review on this screen).
Journey score (the reviewer's one score for this check): **8.5/10, pass**. Report: `product/screens/RQ-07-P2/journey-test-reviewer-2026-12-13.md`.

## Questions (left-out work, P-582)
* The PR asks the tech lead whether `linkFrom` must be the same client's case (PR Q1). Leaving the reach equal to part 1 looks right to me; I raise no finding on it.
* "Breaker run (permissions)" is in Done-when, but this PR shows no breaker run. Name who runs it, or note it as left out.
* I could not check: a real screen reader, true 200 % zoom (I used 400 px), and an intended user's unaided walk (D17 and D20 stay with the founder).

Reviewer: Changes 1ad35fddaa389c1ecf8f372fc0cefbf75cae30c0

## Round 2 (diff only: `git diff 1ad35fddaa..8f3736900a`, head `8f3736900a86f1667756511838d09dd8d06a206a`; P-277)

**0 Important, 2 Nit, 0 Pre-existing** (new in this diff; P-1 from round 1 still stands, untouched)

Each round-1 finding, checked against the diff and on :4741 running this head:
* **I-1: fixed, at the root cause.** On a replay, `open-for-client.ts:80-84` compares the retry's `linkFrom` with the link the case was opened with (`case-links.ts:111` `openingLinkOf`, read from linkOpening's own `opening: true` audit line). Another case, another kind, or link versus none is refused with 409 before anything is written.
  - Re-probed by hand with one key. The first request (RELATED) answered 201. The same key with REAPPLICATION_OF answered 409, and so did the same key with no `linkFrom`. The link stayed `RELATED|ACTIVE`.
  - New API line "D3 fail (review r1 I-1)"; the builder reports it fails on round-1 code.
* **I-2: fixed, at the root cause.** `clients.tsx:188` takes the preset out of the address (replace) as soon as it is read into state. Walked at 1024 px: Open, then Back, gives `/clients/<id>` with no panel (0 panels) and no second case. New browser line "W1 fail (review r1 I-2)".
* **N-1:** the PR body is out of this diff's code; the coordinator says it is being completed. Not re-checked.
* **N-2: fixed.** `case-links.tsx:68` shows "Linked cases could not be loaded." with Try again.
* **N-3: fixed.** `case-links.tsx:57-65`: Keep it puts focus back on that link's End link, and End it puts it on the group labelled "Linked cases". Both have browser lines.
* **Breaker F1** (the number came from the address): the panel and toast now read the number from the server (`clients.tsx:440-442`). A made-up `fromNumber` is ignored (browser line).

Also re-checked on this head: axe clean and no sideways scroll at 400, 1024 and 1440 px on the case page with its links. The keyboard main path still works.

New in this diff:
* **N-4 Nit: the new 409 does not match createCase's 409.** Bug class: inconsistent problem shape.
  - `open-for-client.ts:83` answers type `…/idempotency-key-reused`, title "Not possible now", code `IDEMPOTENCY_KEY_REUSED`. createCase's own refusal for the same case is type `…/409`, title "Conflict". The detail words are the same.
  - Fix (optional): give both one code, so a client handles one shape.
* **N-5 Nit: a retry that arrives while the first opening is still in its transaction skips the new comparison.** Bug class: check-then-act window.
  - `open-for-client.ts:77` finds no replay yet. createCase's in-transaction REPLAYED path (`runtime.ts`, after the advisory lock) then answers the twin's case without comparing `linkFrom`.
  - It needs a second request with the same key and a different link within the first one's transaction (milliseconds), so it is left as a Nit.
  - Fix if wanted: repeat the comparison after createCase answers a replay (`created: false`).

The journey score is unchanged at 8.5/10 (round 1 report); with I-1, I-2 and N-2 fixed it would now read 10/10 on the same criteria. This review does not re-score it (diff-only round).

Verdict: Approve 8f3736900a86f1667756511838d09dd8d06a206a
