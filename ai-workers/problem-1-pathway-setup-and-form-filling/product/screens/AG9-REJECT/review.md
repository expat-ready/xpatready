# AG9-REJECT review, round 1: head 0a7520016a39f748c50896a5a8960ff7d4c24045

Reviewer: independent context (did not build this). Branch `claude/clever-curie-1zpa8e`, diff `origin/main...0a7520016a`.
Row: AG9-REJECT (R1.63 documents rejected and re-uploaded; fixes QA-1070; team ids AG-9-7, AG-9-10). No `concept.md`:
the concept is the BACKLOG row (line 1931) and the team's AG-9-10 ("Rejecting a document can auto-re-request a clean copy
with the reason in the client's locale", `domain/requirements-2026-11-02/01-techno-functional/05-Doc-3-Agent-Console.md:4141`).
Risky (REVIEW.md §5)? Partly: two new staff routes on the existing case reach (permissions path). No schema, migration, money or CI.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.** Verdict: **Changes** (Ship after fixes). Journey score 9/10 (pass), see
`journey-test-reviewer-2026-12-11.md`.

## Done-when lines, verified on my own isolated copies (ports 4470, 4471, 4475; never :4400)
* `tests/check_ag9_reject.ts 4470`: exit 0, 12/12 (RJ1 to RJ6, a pass and a fail each). RJ2 would fail if the routes used
  the client reach (`line(actor, id, "officer")`), so the authorisation is proved.
* `tests/journeys/j_67.ts rvj67 4471`: exit 0, 22/22, W8 included.
* `tools/gate-b.mjs` (GATE_B_PORT 4475, jobs 1): exit 0; C6.4-screen 17/17, C6.4 30/30 (fixture only, as on main;
  `setup_vv_m3.ts` 44/46 is that setup's known gap). `graph.mjs --check`: exit 0; both new routes are used by a page and named by a test.

## Findings
1. **Important: staff can accept a file the virus check has not finished.** Bug class: missing precondition guard.
   `api/src/case-checklist.ts:369` refuses only `QUARANTINED`; `web/src/runtime/checklist.tsx:247` offers "Accept the file"
   whenever the line is Received or Being checked. Proved twice: (a) after `check_ag9_reject.ts`, RJ6's accepted file was
   still `SCANNING` in `plat_file`; (b) my walk: line shows "passport-sharp.pdf · Checking for viruses…", the menu's Accept
   is enabled, `plat_file.scan_state = SCANNING`, Accept → 200, Approved, audit "accepted". The scan gate refuses every read of
   that file (409 "Still being checked", `platform/files/scan/gate.ts:5`), so the officer is "accepting" a file nobody could
   open, and if it is quarantined later the line stays Approved (nothing moves it back). Accept is a human judgement that the
   file is fine; it must not run before the file is readable. Fix: in `accept`, refuse (409, in words: "…is still being checked
   for viruses: accept it once the check is done. Nothing was changed.") when any current file's `scan` is `SCANNING` or
   `SCAN_PENDING`; in the menu, hide or disable Accept with the same words while `scan_words` is "Checking for viruses…";
   add a fail case to `check_ag9_reject.ts` (accept right after the link upload, before the sweep, is refused) and move RJ6's
   accept after the file is CLEAN (or set it CLEAN in the test). Reject may stay allowed during the check.
2. **Nit: the client's words punctuate a reason ending in "?" or "!" twice.** Bug class: string formatting.
   `api/src/case-checklist.ts:147`, `reason.replace(/\.?$/, ".")`: reason "Is this the right passport?" reads
   "Reason: Is this the right passport?. Please upload it again." (seen on the link page). Fix: `/[.?!]?$/` keeping the mark,
   e.g. `/[.!?]$/.test(r) ? r : r + "."`.
3. **Nit: the client sees "passport-first.pdf · Uploaded ✓" directly under "The file you sent could not be accepted"**
   (`web/src/runtime/link-page.tsx:215`, files from `case-checklist.ts:189`). Mixed signal: the tick says done, the line says
   not. The builder raised it (PR Question 3). Fix: on a rejected line, the file's words read "Not accepted" (muted) instead of
   "Uploaded ✓". Bug class: contradictory state words.
4. **Pre-existing: the case page asks `GET /api/demo/status` and gets 403 for the signed-in officer**, a console error on
   every case page (`web/src/App.tsx:312`). Not caused by this diff; it would trip `JOURNEY_STRICT=1`. Log for a later row.

## Questions (left-out work, P-582)
* AG-9-10 says a rejection **auto-re-requests** the copy **in the client's locale**. This PR shows the reason only when the
  client opens their link: no email or message tells them, and the words are English only. Not in the row's done-when
  (AG9-REQUEST and AG11-DOCCHASE are the named follow-ups); the Lead should confirm one of them carries "notify the client on
  reject" and the locale, or add an X-row.
* The rejected file stays `current` (history by design). A second line whose set counts the same document type keeps it as
  received (`recount` only moves lines up). Confirm this is intended or add a row.

## D1 to D20 (this row's scope)
D1 Requirement fit: Partly, reject/re-upload/accept as the row says; AG-9-10's auto re-request left out (Questions) · D2 Data
integrity: Partly, version lock and one audit line each hold; finding 1 · D3 Reuse: Met, one reason dialog for three modes ·
D4 Rule integrity: Met, state lists in the shared contract used by API and web · D5 Stability: Met, stale tab 409 in words,
double Enter one request (existing `sending` guard) · D6 Governance: Met, audit "rejected … (Received to Rejected): reason" ·
D7 AI trust: N/A · D8 Orientation: Met · D9 Flow: Met, client gets "Still needed" plus Upload a new file… · D10 Language: Met
but Nits 2, 3; client words are Sample (PR Question 1) · D11 Feedback: Partly, finding 1 and Nit 3 · D12 Visual: Met
(screenshots 1440 row, 400 link page) · D13 Accessibility: Met, axe 0 on dialog, panel and link page; keyboard path; focus
back on ⋯ after Save, Cancel, Escape; no sideways scroll at 400, 1024, 720 (200 %) · D14 Team look: Met, existing components ·
D15 Speed: Met, reject to Rejected on screen 817 ms · D16 Testability: Partly, every rule tested except "only a readable file
is accepted" (finding 1) · D17 simulated only · D18 Provenance: Met, reason, who and when on the line and in History ·
D19 Closure: Met for reject → re-upload → review → accept · D20 simulated only.

## BIC (EXPERIENCE.md §6), case-side Documents panel
BIC-04 Met (empty reason "Give the reason in words…" in the dialog; 501 chars refused) · BIC-11 Met (dialog's one primary
"Reject") · BIC-13 Met (error on the field, words say how to fix) · BIC-14 Met (⋯ has "Actions for <line>") · BIC-17 Partly
(returns only this line, with its reason; no message to the client, Questions) · BIC-18 Met · BIC-19 Met (1440, 1024) ·
BIC-20 Met (keyboard-only reject, 200 %) · BIC-01 to 03, 05 to 10, 12, 15, 16: N/A to this row.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the 881 shared-contract suites
(CI runs them). Screenshots are in my scratch folder, not committed.

Reviewer: Changes 0a7520016a39f748c50896a5a8960ff7d4c24045

## Round 2 (diff only: `git diff 0a7520016a..bc7742e203`), head bc7742e20320b3bb9f9d879354bd3f9bff65dd88
**0 Important open, 1 Nit, 0 Pre-existing new.** Verified on my own isolated copy :4472 (never :4400).
* **Finding 1 (Important): fixed, at the root cause.** `api/src/case-checklist.ts` accept now answers 409 in words while any
  current file is SCANNING or SCAN_PENDING; `web/src/runtime/checklist.tsx:247` offers Accept only when every current file
  has no scan or a CLEAN one. Walk: file SCANNING, menu has no Accept; API accept 409 "…cannot be accepted yet: its file is
  still being checked for viruses. Try again in a moment. Nothing was changed."; once CLEAN, Accept → Approved, one audit
  line. New fail test RJ6 (review I-1) passes and would fail without the guard (it sets the file back to SCANNING).
* **Finding 2 (Nit): fixed for "?" and "!", partly overall.** The client now reads "Is this the right passport? Please
  upload it again." (RJW). `/[.?!]$/` at `api/src/case-checklist.ts:147` still adds "." after "…", "。", "؟" or a closing
  bracket or quote (the breaker's R2-1, `break-report.md`). Still a Nit; fix: `/[.?!…。？！؟)"'»]$/u`.
* **Finding 3 (Nit): fixed.** The client's rejected file reads "passport-first.pdf · Not accepted"; RJ4 checks it.
* **Break F3 (contracts/documents.ts `Reject`):** a reason needs a letter or a digit (Hangul fillers excluded); RJ1 now
  sends U+3164 U+2800 U+00AD and gets 400. Correct and tested.
* `check_ag9_reject.ts 4472`: exit 0, 14/14. Walk again: axe 0 on the dialog, panel and link page; no sideways scroll
  at 400, 1024 and 200 %; reject to Rejected in 907 ms.
5. **Nit (new, in this diff): Accept stays hidden after the scan finishes until the panel is reloaded.** The menu condition
   at `web/src/runtime/checklist.tsx:247` reads `d.scan`, but the checklist query has no refresh while a file is being
   checked, so the line keeps saying "Checking for viruses…" with no Accept until the officer reloads or acts on the line
   (seen in the walk: needed a reload after the scan went CLEAN). Bug class: stale state, no refresh. Fix: refetch the
   checklist every few seconds while any current file is SCANNING or SCAN_PENDING (the pattern in
   `web/src/components/demo-finished-story.tsx:31`). Not blocking.
* Journey score unchanged at the bar: 10 criteria re-checked; feedback and state and trust and sources rise to 1 except
  Nit 5 (feedback ½): **9.5/10, pass.**

Reviewer: Approve bc7742e20320b3bb9f9d879354bd3f9bff65dd88
