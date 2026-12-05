# PF-20s part 1 review, round 1 (R1.36 "Simple automation, message many with consent")

Reviewer (independent, did not build it), 5 Dec. Head 0a879b8c50fdba574eb2d9e69024259e0ffdb9ce, draft PR #5118. Isolated copy :4673,
live AI off. Read: concept (approved by Lead 26), challenge, build notes, board, the diff, FO-12b routes and engine. Ran the pack 44/44 here,
plus the reviewer's own probes. Journey report: `journey-test-reviewer-2026-12-05.md` (**7/10, fail, correct data at 0**).
Not a risky PR (no money, permissions, schema or CI change: three web wiring lines allowed by the Lead).

**3 Important, 3 Nit, 2 Pre-existing**

## Findings
1. **Important: lost update on Timings.** Bug class: stale draft diffed against fresh data. `web/src/modules/platform/automation/timings-page.tsx:24,37`.
   Drafts are seeded once (`:24`), but each Save compares them with `s.delayMinutes` from the *refreshed* query (`:37`). Any refetch makes an
   untouched field look edited, and that includes the one every other section's Save triggers (`:42`). Reproduced on :4673: Owner A opens Timings.
   Owner B sets No-show to 3 d / 4 d. A saves Post-consult (nothing changed there), then changes only No-show message 2 to 5 days.
   The server ends at **[60, 7200]**: B's message 1 is silently reverted to 1 hour, and A sees "Saved." Fix: keep the minutes each draft was made
   from and PATCH only the steps whose draft differs from that base. Alternatively, re-seed the drafts on new data while the form is untouched.
   Add a pack case: a step changed by API under an open page must not be written back.
2. **Important: a partly saved Timings form breaks the send order (concept BR-8, challenge M4).** Bug class: non-atomic multi-write ordering.
   `timings-page.tsx:36-40` PATCHes in position order and stops at the first refusal. Reproduced: message 1 set to 3 d and message 2 to 5 d,
   with the step 2 PATCH failing (simulated 500). Stored: **[4320, 2880]**. Message 2 now goes first, the row reads "Sent 2 days …, then 3 days …",
   and the page shows only "Not saved. Try again." on message 2, so nobody learns that message 1 changed. The server has no order rule
   (Pre-existing 2), so the client's ordering is the only guard. Fix: send the shortened waits first-to-last, then the lengthened waits
   last-to-first, so every in-between state stays in order. On a failure, say which messages were saved.
3. **Important: Off skips the people warning on a stale count (BR-3).** Bug class: stale read before an irreversible action.
   `web/src/modules/platform/automation/automatic-messages-page.tsx:94` decides on the dialog from `r.running` as it was when the page loaded.
   Reproduced: the list loads with 0 people in No-show, a lead is enrolled, then Off. No dialog appears, and the line reads
   "Switched off: 2 queued messages cancelled." The concept promises the count *first*, and switching on again does not restart them.
   Fix: before deciding, read the recipes again (one GET), or always confirm when the recipe is on.
   Add a pack case: enrol after load, then Off must show the dialog.
4. **Nit: the Ask me first line is labelled twice.** Bug class: copy. `automatic-messages-page.tsx:110` renders "Ask me first: Coming soon: messages can't
   be held for approval yet. Until then, …". Fix: one lead-in, e.g. "Ask me first is coming soon: messages can't be held for approval yet. …"
   (keep the Lead's words; `contract.ts:27`).
5. **Nit: the 365-day limit is copied into the web code.** Bug class: logic duplicated between web and API (STANDARDS §6 [M] line).
   `contract.ts:60,76` repeats the server's rule from `api/src/platform/automation/engine.ts:62`. As a result the browser never shows the server's
   refusal on the field, which concept J4 asked for (`timings-page.tsx:39` `e.field` is never reached in the pack). Fix: let the server's 422
   field message show, or name the server rule as the one source in a comment.
6. **Nit: loading is a text line, not the concept's skeleton rows (§4).** Bug class: concept state mismatch. `automatic-messages-page.tsx:106`, `timings-page.tsx:92`.
7. **Pre-existing: no version on recipe steps.** `editStep` takes no version, so the server cannot refuse a stale save with 409 (STANDARDS §4 [M], challenge m4).
   This is the server half of finding 1. Runtime row.
8. **Pre-existing: the server accepts out-of-order waits.** `engine.ts:62` checks each step only against 0 to 365 days (challenge M4 "Build discovery"). Runtime row.

## Concept fit (BR-1 to BR-10)
Met: BR-1, BR-2 (derived, toggle buttons, arrows send nothing), BR-4, BR-5 (as ruled), BR-6, BR-7 (code read; no unregistered recipe in the sample),
BR-9, BR-10. BR-3 is not met when the count is stale (finding 3). BR-8 is not met on a partial save or a concurrent edit (findings 1, 2).
Menu and words: "Automatic messages" under My account for `agent/template:configure`; AG-16-50's three labels; nothing conflicts with PRODUCT.md §4.
Demo chrome stays separate. On Timings the menu does not highlight Advanced (NavLink `end`); that matches the house pattern and is not a finding.

## Standards [M], the lines this screen touches
Met: server authorisation deny by default (403 for a Case Officer on GET and PATCH); one request per view, none per row; strict TypeScript (no new `any`);
comments say why with IDs; axe on every state; keyboard; STANDARDS §9 budgets (rows in about 170 ms). Each rule's test fails without the rule
(the arrow, Ask, Cancel and order cases each assert "no write").
Not met: optimistic concurrency (finding 1; server half is Pre-existing 7); no duplicated web/API logic (finding 5). Contract-first zod is
FO-12b's own (the web types mirror it), so not this row's. EXPERIENCE: field errors on the field, one filled button per panel, primary right-most
in the dialog, 44 px at 375 px, 200 % zoom without sideways scroll: met.

## D1–D20 (1–5)
D1 3 (BR-3, BR-8 gaps) · D2 2 (lost update, reversed order stored) · D3 4 (server labels and steps reused, nothing redefined) · D4 3 (order rule bypassed on
part-save) · D5 3 (reload and re-read fine; partial failure leaves a bad state) · D6 4 (server audit via FO-12b; not shown here, not in scope) · D7 N/A (no AI) ·
D8 4 (crumbs My account › Advanced › Timings) · D9 4 (Change timings lands and focuses) · D10 4 (plain sentences; Nit 4) · D11 3 (no word that message 1
saved) · D12 4 (team tokens, segmented choices) · D13 5 (axe, keyboard, 200 %, 375) · D14 4 (team frame and components) · D15 5 (one GET, ~170 ms) ·
D16 3 (44/44, but no concurrency or partial-failure case) · D17 simulated only · D18 4 (server words and counts) · D19 3 (part 1 by the Lead's split) ·
D20 simulated only.

## BIC scorecard
BIC-01 to BIC-20: N/A. This is a firm settings screen, not a case screen (EXPERIENCE §6 scope; concept §4b).

## Graph (P-86)
`graph.mjs` runs with G1 0, G3 360, G6 24. The recipes routes show `testedBy: []` and the new pages are not listed, yet the pack reaches every route
(verified by running it). The graph cannot read paths built from constants (`RECIPES_PATH`, `R`), which FO-12b's own check also uses.
That is a tool gap, not this PR's.

## Questions (left out, for the Lead's rows)
Ask me first live, Approvals waiting, and the going-cold / Message many timings are PF-20s part 2 and PF-20 part 2, as ruled.
Server order rule and step versions: Pre-existing 7 and 8, runtime lane. The graph tool cannot see constant-built paths.

## Could not check
No real screen reader, no headed walk, no intended user's unaided walk (D17, D20 stay with the founder).

**Verdict: Block.** Fix Important 1, 2 and 3, each with a failing pack case first.

Reviewer: Changes 0a879b8c50fdba574eb2d9e69024259e0ffdb9ce
