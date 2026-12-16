# CP1-PORTAL-SIGN review (R1.62 client portal, R1.55 signing: re-issue)

## Round 1, 16 Dec 2026, head cd1bb884ed4fbad1516dec522de613757e81a80c (PR #6838)

Reviewer: a fresh context that did not build the row. Read: root `REVIEW.md`, the backlog row, the PR body file, `git diff origin/main...cd1bb884ed` (16 files). Risky PR (§5): permissions and a schema migration.

**3 Important, 3 Nit, 0 Pre-existing.** Verdict: Ship after fixes (Changes).

### What I ran (isolated copy `review_sign` on :4441, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after)
* `check_cp1_portal_sign.ts 4441 xr_studio_review_sign`: exit 0, 24/24.
* `check_cp1_portal_sign_browser.ts 4441 xr_studio_review_sign`: exit 0, 18/18 (axe WCAG 2.2 AA on Home and the sign page, 375 px, focus on failure).
* Migration: in one rolled-back transaction on that database, `rollback.sql` then `migration.sql`: columns 2 → 0 → 2, `fo_signer` rows 15 kept. Additive (two nullable columns, one check, one unique index), rollback works.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0).

### Checked and held
* Authorisation: only the client's own signer (`personId: c.personId`, `portal.ts:90-92`), own case (`ClientIdentity.case` plus `case_client.fo_person_id`, `portal.ts:62-75`), portal on and case open (`portal.ts:64`); everything else the one 404 (S5, S1t). The builder's mutation (drop the `personId` filter) fails S1 and S5.
* Races: `issue` takes the request's row lock and re-reads status, expiry, signed and declined inside the transaction (`portal.ts:124-131`). An Edit-and-resend cancels the old request in its own transaction (`signing/service.ts:85`), so the status re-read covers it.
* Return address: `portalBack` (`public-sign/contract.ts`) keeps only `/portal/<key>[/cases/<uuid>]`; the server builds `back` from the session's firm key (`portal.ts:138`), and Home's zod check pins the path's shape. S0 and B4 cover outside, `//`, `..`, scheme and query.
* Emailed link untouched (S2, S4, B5); a portal link binds no invoice (`door.ts:180`, S3 pay 409); one audit line per issue, none on refusal or 429 (S2, S5, S6); no raw token stored (S2).
* Web button: real `<button>`, `aria-busy`/`aria-disabled` while busy, failure in `role="alert"` with focus, a 404 told above the list with focus (B6), 44 px at 375 px (B1b).

### Findings
1. **Important** (rule bypass through a second door). `api/src/front-office/signing/portal.ts:35` and `:98-105` list CONSULTATION agreements and `issue` (`:139`) sends them to the generic `/sign/<token>` door, which opens by the portal hash (`door.ts:94`). A consultation agreement's own door is `/sign/consultation-agreement#<token>` (`booking/consultation-agreement/service.ts:254`), and it refuses a cancelled or ended booking's agreement (`service.ts:414-415`, `bookingActive`, break m5). A booking cancel leaves the request SENT (`service.ts:363`), so through the portal a client can open and sign a consultation agreement whose booking was cancelled, on a different page from the emailed one. Fix: restrict `open()` to `documentKind in (RETAINER, OTHER)` (or apply `bookingActive` in `open()` and `issue()` and route to the consultation page), plus a check: a cancelled booking's consultation agreement is not listed and its link is the one 404.
2. **Important** (test proves nothing). Every document in both checks is an FO-6d upload (kind OTHER; `grep -n RETAINER tests/check_cp1_portal_sign*.ts tests/runtime/cp1-sign-setup.ts` is empty). The retainer branch, which is the row's AG-05 signing page (the GJ10 retainer), and its "replaced version" rule (`portal.ts:101-104`, `currentVersion === documentVersion`) can be deleted with no check failing; S5's "replaced" is an SQL stand-in on the request's status. Fix: send a retainer to Client A through the real retainer send, list, issue and sign it (S1/S3), and replace one through the real Edit and resend (or a newer current version) → not listed, the one 404.
3. **Important** (credential hash in an export). The person data export drops the signer's credential hashes (`api/src/front-office/person-export/services.ts:58`: `linkTokenSha256`, `codeSha256`, `sessionSha256`), but not the new `portalLinkSha256` (`prisma/schema/front-office-signing.prisma:126`), so a live sign link's hash now goes out in "Signatures". Fix: add `"portalLinkSha256"` to that `drop` list; assert its absence in a check.
4. **Nit** (naming). `web/src/modules/portal/home-page.tsx:197,266`: the sign door's messages carry `data-todo-pay-failed`; a neutral `data-todo-door-failed` reads true for both doors.
5. **Nit** (test wording). `tests/check_cp1_portal_sign.ts` S6 says "the first ten issues" but checks `burst.slice(0, 9)` (the tenth is S5's `onIssue`); say so in the line.
6. **Nit** (per-row queries). `portal.ts:97-105` reads one document or retainer per signer; fine at Sample size, one `findMany` by ids each would do.

### Concept, standards, scorecard
* No `concept.md` for this runtime row; the backlog row is the concept. Its Done-when lines: met except "a declined or replaced version" for a retainer (finding 2).
* D1–D20: D1 concept fit Partly (finding 1, 2); D5 correctness Partly (finding 1, 3); D9 accessibility Met (axe 0, focus, 44 px); D12 security Partly (finding 1, 3); D17 and D20 simulated only. The others N/A for a runtime door.
* BIC-01–BIC-20 (EXPERIENCE.md §6): N/A, a client-portal door, not a case-side screen.
* Journey score (reviewer, the one score for this check): **8/10**, `journey-test-reviewer-2026-12-16.md`.

### Could not check
* A visible, unscripted browser walk at 1024 px and 200 % zoom, and a real screen reader; timings against `STANDARDS.md` §9 with `JOURNEY_STRICT=1`.
* Finding 1 is from the code (lines above), not reproduced on the copy (it needs a booked consultation).

### Questions (left-out work, P-582)
* A closed case is refused in code (`portal.ts:64`) but no check covers it; the row did not ask for it.

Reviewer: Changes cd1bb884ed4fbad1516dec522de613757e81a80c

## Round 2, 16 Dec 2026, head 739553f5cb1f69df5629677506cde009cda73b9b (diff only, REVIEW.md §6)

Reviewer: the same fresh context as round 1. Read only `git diff cd1bb884ed..739553f5cb` (code and checks; the record files and the PR body's "Review round 1" section as the builder's answers). Risky PR (§5): permissions and a schema migration.

**1 Important, 0 Nit, 0 Pre-existing.** Verdict: Block (one Important open after round 2; the tech lead decides, §6).

### What I ran (isolated copy `review_sign` on :4441, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after)
* `check_cp1_portal_sign.ts 4441 xr_studio_review_sign`: exit 0, 28/28.
* `check_cp1_portal_sign_browser.ts 4441 xr_studio_review_sign`: exit 0, 20/20, run twice (both exit 0).
* `check_pf26_services_money_export.ts` (standalone): exit 0, 19 passed, 0 failed.
* On the copy after the run: `select … from fo_signature_request q where document_kind = 'CONSULTATION'` gives S8's request with **0** `fo_retainer` rows and **1** `fo_signing_document` row behind its `document_id`.

### Round-1 findings
1. **Finding 1** (consultation agreement through the general door): **code fixed** (root cause). `portal.ts:37,95` keeps only `RETAINER` and `OTHER` in `open()`, and `:104` branches on `RETAINER` explicitly, so `openOn`, `todosOf` and `issue` (all through `open()`) never list or link a consultation request. Its check is finding 7 below.
2. **Finding 2** (no retainer in the checks): **fixed**. S7 (`check_cp1_portal_sign.ts`) sends a retainer through FO-5's real template, prepare and send routes, lists, issues and signs it, and replaces it through the real PATCH and Send: deleting the retainer branch fails S7's first and third lines. The `currentVersion === documentVersion` guard stays unreached by any real route because the real Edit cancels the old request first; accepted as a one-line reason (a second guard behind the status filter, which S7 does exercise for real).
3. **Finding 3** (portal link hash in the export): **fixed** (root cause). `person-export/services.ts:58` drops `portalLinkSha256`; `check_pf26_services_money_export.ts:110` seeds the column with a tracked secret, and the existing assertion (`:138-144`: no key matching `link.*sha256`, no seeded secret in the output) fails without the fix on both counts.
4. **Breaker I1** (long title scrolls Home sideways): **fixed** (root cause). `home-page.tsx:198` overrides the shared `whitespace-nowrap` and `h-9` (`whitespace-normal`, `h-auto`, `min-h-9`, `max-w-full`, `[overflow-wrap:anywhere]`) through `cn`/tailwind-merge, keeping `max-sm:min-h-11` (44 px). B7 measures a 140-character mixed-script title at 375 px and at 1024 px with 200 % zoom: button inside the viewport, no sideways scroll. Without the fix the breaker measured a 415 px button at 375 px for a 56-character title, so B7 fails without it.
5. Nits 4-6 and breaker N1, N2: answered in the PR body; nit 5 fixed, N2 is finding 2. Nothing more to say.

### New finding (in this diff)
7. **Important** (bug class: "test proves nothing"; it is finding 1's check). `studio/tests/check_cp1_portal_sign.ts:170-174` (S8) builds its "consultation agreement" from an FO-6d upload and only flips `document_kind` to `CONSULTATION`; its `document_id` still points at an `fo_signing_document`, not an `fo_retainer` (confirmed on the copy: 0 retainer rows, 1 document row). The round-1 code's non-OTHER branch looked the request up in `fo_retainer` by `document_id` and dropped it when none was found, so S8 passes on the **unfixed** code too: with `portal.ts` reverted to cd1bb884ed, S8 would still read `listed: false, todo: false, link: 404` (from the code, not run). A real consultation agreement is an `fo_retainer` of kind `CONSULTATION` on the prospect at version 1 (`booking/consultation-agreement/service.ts:237-241`), which the old code listed. Fix: make the stand-in a real consultation shape, e.g. after S7's pattern prepare and send a retainer on `PRO` through FO-5's routes, then by SQL set that `fo_retainer.kind = 'CONSULTATION'` and its request's `document_kind = 'CONSULTATION'` (listed before the flip, not after); or send one through the booking flow's real route. Prove it by mutation: with `portal.ts` reverted to cd1bb884ed's `open()` (no `KINDS` filter, `else` branch), S8 must fail; with the fix, pass. Root cause of the bypass is fixed in code; only its proof is missing, but on a risky permissions PR an unproven fix stays open (§5).

### Concept, standards, scorecard
* Row Done-when lines: met for the retainer (S7) and reflow (B7); the consultation exclusion is in code but not proven (finding 7).
* D9 accessibility now Met at 375 px and 200 % zoom with long titles (B7). D12 security: Met in code, proof open (finding 7).
* Journey score (reviewer, the one score for this check): **8/10**, unchanged from round 1 (`journey-test-reviewer-2026-12-16.md`); round 2 walked only the diff's journey change (B7, long title at 375 px and 200 % zoom), which removes the round-1 reflow risk but not the scoring gaps noted there.

### Could not check
* Finding 7's mutation run itself (code may not be edited in review); shown instead from the round-1 code path and the copy's rows above.

Reviewer: Block 739553f5cb1f69df5629677506cde009cda73b9b
