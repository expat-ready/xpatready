# CS-NT1n review (round 1, whole): the note box on the client (person) page

Reviewer context: fresh, did not build it. Commit `890ebc44afb3fb1cdeabb29d317722bd0d183963`, diff `origin/main...890ebc44`.
Isolated copy :4461 (`xr_studio_csnt1n`), never :4400. Journey report: `journey-test-reviewer-2026-11-30.md` (score 9/10).

**1 Important, 2 Nit, 1 Pre-existing**

## What I checked and what held
* Re-ran on :4461: `check_csnt1n_person_note_browser.ts` **33/33**; `check_csnt1d_panel_browser.cjs` **55/55** (the case panel after the refactor).
* **Case panel unchanged.** For `kind: "case"` the diff gives the same paths (`notesOf`, case-notes.tsx:49), the same query keys
  (`["pf","case-notes",caseId,…]`, `case-note-history`), the same help line, Mention, and `errWords(…, "case")` (the default already).
* **Invalidation is right.** `reread` (case-notes.tsx:51) clears `["pf","case-timeline",s.id]`. `Timeline` keys on
  `path.split("/")[3]` (case-notes.tsx:285), which is the client id for `/runtime/clients/<id>/timeline`, so the person's
  Timeline refreshes after an add, edit or pin. PN1 checks this without a reload, so it would fail if the invalidation were removed.
  Case ids and client ids are separate UUIDs, so the shared `case-notes` cache name cannot clash.
* No new route, no schema: only the existing `ClientNotesController` (api/src/case-notes/routes.ts:47) is used. Server checks there are unchanged (keys, firm scope 404, NOT_NOTE_AUTHOR 403).
* My own walk: 200 % zoom at 1024 (512 css px) has no sideways scroll; a double click on Add note stores the note once;
  French, Japanese and Arabic text displays correctly; a whitespace-only note is refused with "Write the note first."; first view in 446 ms; a Case Manager can write but sees no Edit on others' notes.

## Findings
1. **Important: the screen tells staff the client will see a note they never will (false claim on screen).**
   case-notes.tsx:157 ("The client sees this note on their page."), :258 (the "Client can see this" pill), :263 ("Show to the
   client"), and the panel text at :109 and :198 all promise client visibility on a **person** note. No client read returns person
   notes: `clientNotesOf` filters `n.case_id = ${caseId}` (api/src/case-notes/service.ts:92-99), called only from the case read
   (api/src/runtime.ts:441). Proved on :4461: a person note added with `CLIENT_VISIBLE` (201) → case read as `user-P` gives `notes: []`;
   a control case note with `CLIENT_VISIBLE` is returned. A Case Manager or Owner who ticks "For the client" believes they have
   told the client something, and the client never receives it (trust, P-473 calm and true words). No test covers `CLIENT_VISIBLE` on a person.
   **Fix (in scope, no new route):** on `s.kind === "client"`, give the checkbox, pill and panel text words that are true, e.g.
   checkbox title "Marked for the client. Client pages show notes on a case only for now; to tell the client today, add it on the case."
   and pill "Marked for the client". Then add one PN line that ticks it and checks the words. Leave the case panel's words as they are.
2. **Nit: the traceability graph loses page-to-route links (traceability gap).** Because paths are now built by `notesOf(s)`
   (case-notes.tsx:49), `graph.mjs` lists GET `/runtime/cases/:id/notes/:noteKey/versions` and the client pin/visibility/versions
   routes as "no page uses it" (`qa/graph.json`, G3). Fix: optional. Either keep literal path templates per kind, or accept it and note it in the PR.
3. **Nit: "Pin by keyboard" does not reach Pin by keyboard (the test is weaker than its name).** tests/check_csnt1n_person_note_browser.ts:174-177
   uses `locator.focus()` and then presses Enter. My Tab walk shows Pin is reachable (box → Add note → list → Pin), so nothing is broken.
   Fix: Tab to Pin, or rename the line.

## Pre-existing
* **The client read leaves out notes on a person (missing read path).** api/src/case-notes/service.ts:92-99 / runtime.ts:441 read
  `CLIENT_VISIBLE` notes by `case_id` only, although CS-NT1's row says "Portal reads return only CLIENT_VISIBLE notes" for case
  and case-client notes alike. Do not fix it in this PR; it needs a row (see Questions).

## Questions / left-out work (P-582)
* The row's Done when also asks for "qa's `check_qa_r176_person_screens` S4 passes on the branch's isolated copy". That file is in
  #4345, which is still **open** (not on main or this branch), so it was not run. The lane plan's Done when also names `j_76` 27/27 and a
  `Completes: R1.76` PR line; neither is reported yet. These are needed before merge, or the tech lead should drop them from the row with a reason.
* The tech lead needs to add an X-row or backlog row for the client read of `CLIENT_VISIBLE` notes on a person (the Pre-existing finding above).

## D1–D20 (1–5)
D1 Requirement fit 4: every row line is met except the false visibility promise (finding 1) · D2 Data integrity 5: a double click stores once, add-only versions, 409 conflict kept · D3 Reuse 5: one writer, list and card for both kinds · D4 Rule integrity 4: finding 1 · D5 Stability and recovery 4: refusals in words; a reload drops the draft, as the case panel does · D6 Freshness and governance 5: every version shows who and when · D7 AI trust N/A (no AI) · D8 Orientation 5: breadcrumb, heading, "shows on the Timeline below" · D9 Flow 5: one primary button, Ctrl+Enter · D10 Language 3: finding 1 · D11 Feedback 5: Edited, Pinned, History · D12 Visual 5: team pieces, calm · D13 Accessibility 5: axe clean at 1024 and 1440, 200 % zoom has no sideways scroll · D14 Team look 5 · D15 Speed 5: 446 ms · D16 Testability 4: a pass and a fail per line, nothing on visibility for a person · D17 First use: simulated only · D18 Provenance 4: author and time everywhere; visibility misstated · D19 Closure 3: a "for the client" note on a person never reaches the client · D20: simulated only.

## BIC scorecard (EXPERIENCE.md §6)
Met: BIC-11 one primary button per panel (Add note; shots `keyboard-1024/1440`) · BIC-13 errors in place, in words (PN2) · BIC-18 empty, loading skeleton, Edited/Pinned states · BIC-19 one heading, one primary button at 1440 and 1024 · BIC-20 keyboard, axe, 200 % zoom (`walk/zoom200-512.png`).
Partly: BIC-14 tooltips are present but one is false (finding 1) and they show on hover only (shared Pill, Pre-existing pattern).
N/A (not case-structure, document, form or filing work): BIC-01–10, 12, 15–17.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the qa S4 check (not merged).

**Verdict: Block**: one open Important (finding 1), with a clear fix. In REVIEW.md §4 words this is Changes.

Reviewer: Changes 890ebc44afb3fb1cdeabb29d317722bd0d183963
