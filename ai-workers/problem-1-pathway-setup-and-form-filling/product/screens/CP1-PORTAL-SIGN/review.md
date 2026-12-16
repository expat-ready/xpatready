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
