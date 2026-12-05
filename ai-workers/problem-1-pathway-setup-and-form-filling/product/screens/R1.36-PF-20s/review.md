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

## Round 2 (diff only, `0a879b8c50..ca02332fc7`, prototype paths)

Reviewer (same as round 1), 5 Dec. Read only `git diff 0a879b8c50fdba574eb2d9e69024259e0ffdb9ce..ca02332fc7166688c31e371a4b69e6110dc131b7 -- prototype`
and the builder's answers (PR #5118 comment 7434363492). Isolated copy :4674 (`xr_studio_rev2_pf20s`, live AI off): pack **49/49**. I also
walked the round-1 cases in a browser on that copy and ran a pure-function probe of `savePlan` (scratchpad, not committed). Journey report:
`journey-test-reviewer-2026-12-05-round2.md` (**8.5/10, pass, no 0**). Not a risky PR (REVIEW.md §5).

**1 Important, 1 Nit, 0 Pre-existing**

### Earlier Importants
* **I1 (lost update on Timings): fixed, root cause on the client.** `timings-page.tsx:26` keeps `base`, and `contract.ts:88` `savePlan` sends only the
  fields that differ from it. Pack `check_pf20s_automatic_messages_browser.ts:264` fails on the old code (it stored 60,5760, per the builder; the old
  code's re-read comparison makes that certain). The server half (no step version) stays Pre-existing 7.
* **I2 (part-failed save out of order): fixed in code, not proved by the test. See finding 9.** `savePlan` is correct: shortened waits go first to last,
  then lengthened waits last to first. My probe found 0 out-of-order in-between states over 20,000 random sorted pairs. In a browser, the round-1 case
  (1 h to 3 d, 2 d to 5 d, message 2's PATCH 500) now leaves the stored waits at [60, 2880], in order.
* **I3 (Off on a stale count): fixed.** `automatic-messages-page.tsx:101` `offFresh` re-reads with `staleTime: 0` before it decides. Pack `:178-192`
  loads the page at 0 people, adds a lead, then Off opens the dialog naming 1 person. The old code sent `/off` at once, so this case fails on it.
* Breaker MA-4, MI-1 to MI-4 and Nits 4 and 6: fixed as the builder answered (MA-4 and MI-3 have pack cases). Nit 5 is kept with a reason; I accept it.

### Findings (new, all inside the diff)
9. **Important: the I2 test does not prove the ordering fix.** Bug class: test proves nothing. `check_pf20s_automatic_messages_browser.ts:269-274`
   shortens message 1 (3 h to 2 h) and lengthens message 2. For that input, `savePlan` gives [0, 1], which is the same as the old position order.
   Both orders store [120, 5760]. So if someone puts the PATCHes back in position order and keeps the "Saved message 1 only" words, the pack still
   passes (probe: `pack case fixed: [120,5760] position-order: [120,5760]`). Only the words fail on 0a879b8c5, not the order. Fix: change the case to
   the round-1 input. Lengthen both waits (for example 1 h to 3 d and 2 d to 5 d), fail message 2's PATCH, and assert the stored waits stay
   [60, 2880] (old code: [4320, 2880]) with "Not saved. Try again." on message 2. Alternatively, add a unit case for `savePlan` that covers both phases.
10. **Nit: the part-changed line repeats itself.** Bug class: copy. `automatic-messages-page.tsx:96` + `:23` render "…; the rest is not changed. Not
    changed. Try again." (asserted at pack `:144`). Fix: when `part` is set, end with "Try again." only.

### Questions (left out, for the Lead's rows)
* Because I1 sends only touched fields, a stale page can still store an out-of-order pair. Walked on :4674: the page loads [60, 2880], another Owner
  sets message 1 to 5 days, and this page sets message 2 to 3 days. The server stores **[7200, 4320]** and the page says "Saved." The page checks the
  order against its stale message 1 (`timings-page.tsx:33`). Before the fix, this case undid the other Owner's change instead. The guard belongs on
  the server (Pre-existing 7: step versions, 409; Pre-existing 8: an order rule), so this is not a new finding here. It is the runtime row's
  acceptance case.

### D1–D20 changes from round 1
D1 4 (BR-3 met; BR-8 met except the server-side stale case) · D2 4 · D4 4 · D5 4 · D11 4 · D16 3 (finding 9) · D10 4 (Nit 10). The other scores
are unchanged.

**Verdict: Block** (round 2, one open Important: REVIEW.md §6, the tech lead decides). To fix: finding 9 (test only; the product code is right).

Reviewer: Block ca02332fc7166688c31e371a4b69e6110dc131b7

## Round 3 (diff only, ca02332fc..3a4e7fe0d)

Reviewer (same as rounds 1 and 2), 5 Dec. Allowed by the tech lead ("Lead allows round 3: a diff-only review and break of 3a4e7fe0dd against
round 2's head"). I read only `git diff ca02332fc7166688c31e371a4b69e6110dc131b7 3a4e7fe0dd5e11a985eff4eb75fb68a1afb64fa3 -- ':!*.md'`
(`timings-page.tsx`, `automatic-messages-page.tsx`, the pack). The later commits change records only (no code diff `3a4e7fe0dd..HEAD`).
Isolated copy :4671 (`xr_studio_screens_pf20s`, live AI off): pack **52/52**. I also ran a pure-function probe of `savePlan` on the new
I2 input (scratchpad, not committed). I did not re-walk the journeys, so the round-2 journey file stands (8.5/10). Not a risky PR (REVIEW.md §5).

**0 Important, 2 Nit, 0 Pre-existing**

### Earlier findings
* **Finding 9 (the I2 test did not prove the order): fixed.** Pack `check_pf20s_automatic_messages_browser.ts:267-283` now uses the round-1
  input (1 h to 3 d, 2 d to 5 d, message 2's PATCH 500) and expects the stored [60, 2880] with no "Saved" line. Probe: `savePlan` gives [1, 0]
  and stores [60, 2880]; position order stores [4320, 2880], so the mutation fails the case. The second case (30 min, 6 d) keeps the
  "Saved message 1 only" words covered.
* **Nit 10 / break NEW-2 (doubled words): fixed, root cause.** `automatic-messages-page.tsx:98` ends a part-change with "Try again." (or the
  server's 4xx words). The pack's `:144` asserts the exact single sentence.
* **Break NEW-1 (stale Timings saves out of order): fixed on the client, root cause.** `timings-page.tsx:36-51` re-reads before saving. An
  untouched field (draft equal to the old `base`) takes the stored value and is shown in the form. The order check and `savePlan` run on stored
  values, and `base` moves to them. The round-2 Questions case (message 1 set to 5 days elsewhere, message 2 to 3 days here) is now refused.
  Pack `:294-302` fails on ca02332fc (it saved and stored [7200, 4320]). It also fails if the merge is mutated to "always the draft" (it saves) or
  to "always stored" ("Nothing changed."). A narrow race remains between the read and the PATCH; that belongs to the server guard
  (Pre-existing 7 and 8, PF-20 part 2), as scoped.
* **Break NEW-3 (a failed read before Off blanked the page): fixed, root cause.** `automatic-messages-page.tsx:106` calls `staffApi` directly
  and writes the query data only on success. Pack `:304-310` fails on the old code: `fetchQuery` on the page's key put the query in error, which
  blanked the rows.

### Findings (new, all inside the diff)
11. **Nit: a failed read before Save shows on message 1's field.** Bug class: error placement and a11y. At `timings-page.tsx:43`, "Not saved. Try
    again." goes into message 1's `Field` error, so a correct field gets `aria-invalid`. A missing recipe ("gone") gets the same words. Simple
    draft errors (an empty field, over 365 days) now wait for the network, and a failed read hides them. Fix: check `fromDraft` / the 365-day
    rule before the read. Put a read failure in the section's status line (`said`, as role="alert"), with "There is no such automatic message."
    when the recipe is gone.
12. **Nit: a value changed elsewhere replaces an untouched field without a word.** Bug class: copy / feedback (EXPERIENCE: say what changed).
    At `timings-page.tsx:46`, message 1 jumps from 1 hour to 5 days. The only sign is "Must be at least the wait of message 1 (5 days)", or
    "Saved." on success. Fix: when `stored[i] !== base[i]` for an untouched field, add one line, for example "Message 1 was changed elsewhere to
    5 days."

### D1–D20 changes from round 2
D1 5 (BR-8 met on the client, stale case included; server guard scoped out) · D16 4 (each fix has a case that fails on the old code) ·
D10 4 (Nit 10 gone; Nit 12 new). The other scores are unchanged.

**Verdict: Approve** (no open Important; Nits 11 and 12 are optional).

Reviewer: Approve 3a4e7fe0dd5e11a985eff4eb75fb68a1afb64fa3
