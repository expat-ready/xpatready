# Breaker r1: IJ-2 (identity join, part 2): the case side reads a firm and its people from the platform tables
PR #6464 · commit c6214592978102dd63f64114a8b6564b1aa4680f · isolated copy brk_ij2 on :4693 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped at the end · US$0.
Method: the PR's own check first (`tests/check_ij2_firm_from_platform.ts 4693`: 24 passed, 0 failed), then attack scripts through the API. Firms were made by sign-up (public door + demo inbox); extra staff, roles, licences and statuses were set with psql on the copy, as an accepted invitation or an admin action would leave them. api.log: no 500 in the whole run.

## Findings

**M1 Major: opening a case without naming officers puts every case officer of the firm on it (cap of 5 ignored; differs from what the dialog shows).**
`engine/runtime/team.ts:46` (`openingTeam`, unchanged): when `caseOfficers` is left out, the officers are "the firm's case officers who are not representatives". With samples/firms.json that was always one person (user-O). Now that IJ-2 reads real platform firms, it means everyone holding CASE_OFFICER-only keys.
- Steps: firm A (made by sign-up) with Owner (licensed) and two active CASE_OFFICER staff. `POST /api/runtime/cases` as the Owner (x-staff-session), with no `caseOfficers`.
- Actual: 201 with `team.officers = [{"name":"Officer Two"},{"name":"Officer One"}]`, so both are assigned. In a firm with 3 001 staff (about half CASE_OFFICER), the same call returned 201 and wrote **1 549 OFFICER rows** on one case (`select role,count(*) from case_team_member …`: `OFFICER|1549`). The contract refuses more than 5 when they are named: `"A case has at most 5 case officers."`.
- The web dialog (`web/src/runtime/team.tsx:42`) prefills one officer (the first may_be_officer non-representative). `web/src/runtime/cases.tsx:281` sends `caseOfficers` only when the user changed it. So a staff member who accepts the default sees one officer in the dialog, but every case officer of the firm is put on the case, and the case then shows in all of their "own" queues.
- Expected: the default is one officer (as the dialog shows), or the server refuses a default above 5, never all staff.

**m1 Minor: a firm in SECURITY_LOCK, DELETED or ABANDONED still opens cases and changes teams through the simulated people.**
`api/src/firms.ts:33-55` `firmById` never reads `platform_firm.status`. With `sample-firm` set to each status in turn:
- `x-actor: user-O` `POST /runtime/cases` → **201** (all three statuses).
- `x-actor: user-R` `PUT /runtime/cases/:id/team/representative` → **200** under SECURITY_LOCK (the representative changed to user-T).
- Staff sessions are refused (401) under SECURITY_LOCK and DELETED, but ABANDONED still answered 200.
It is Minor because the simulated people are the Local stand-in until IJ-3 and the gap existed before this PR. Now that the firm comes from the platform record, the case-side read could hold back a locked or deleted firm.

**m2 Minor: a deactivated simulated person still acts.**
user-R set to DEACTIVATED. `x-actor: user-R` `POST /runtime/cases` → **201**: the case opened, with user-T as representative. Team changes are refused correctly (403 "Only the firm admin assigns the case team; Elena Marchetti works on the case."), because the person reads with no duties. Same root as m1: `core.ts actorOf` takes RUNTIME_ACTORS duties as fixed. Local stand-in only.

**m3 Minor: "solo" now flips with staff status.**
`firms.ts:51`: `solo: live === 1`. With user-R deactivated and user-T SUSPENDED, `GET /runtime/firm` for sample-firm returned `"solo":true` (only user-O, who has no licence, is active). A solo firm gets "Review now" and the solo self-review rule (`engine/runtime/review.ts:220`). A temporary suspension in a team firm therefore changes the review rules on all its cases. The header documents this rule; raised for the reviewer to confirm it is intended.

**m4 Minor: once a person leaves, screens that name people by firm users show a raw UUID instead of their name.**
`team.ts:42` now drops `left` users from `GET /runtime/firm`. `web/src/runtime/readiness.tsx:83` and `web/src/runtime/item-channels.tsx:39` look names up in that list. An invited officer (whose case id is their staff UUID) who typed answers and then left is shown as `74a5fc86-…` or "the case team". The API-side names (review rounds, team history) still use the full list and show the name. Found by reading the code; not seen on screen.

**m5 Minor: error wording.** Naming a real member of the firm by the wrong form of id (user-T's staff UUID instead of `user-T`) answers `400 "That person is not in your firm."`, which reads as a cross-firm refusal.

## What held
- Cross-firm: another firm's Owner UUID was refused (400/422 "That person is not in your firm.") as the representative or an officer when opening a case, on `PUT …/team/representative`, on `POST …/team/officers`, and as `to` or `from` on hand-over. In the other direction, `user-O`/`user-R` were refused on firm A's case. Firm A's session on a sample case got 404 on team read, team change and `POST /platform/cases/:id/take`.
- Roles: BILLING_FINANCE and READ_ONLY staff with a licence record are listed with `may_represent:false, may_be_officer:false`. They are refused as officer ("does not work on cases") and as representative ("not a licensed representative"). Billing on Take it: 403 MISSING_PERMISSION. CASE_OFFICER with a licence: refused as representative.
- Inactive people: SUSPENDED/DEACTIVATED people are not offered, are refused as representative, officer and hand-over `to`, and cannot sign in (401). An officer who was deactivated can be handed over *from* (preview and move both 200, 1 case moved). Re-adding them is refused. A deactivated representative of record keeps their name in the team and header with `licence:null`. Re-activated, user-R's facts read again.
- Default representative: two licensed Owners → no default, and opening without one is refused with "Choose the representative of record: your firm has more than one representative." No licensed Owner but one licensed Case Manager → that person is used (201). Owner with all grants ended → 403 "does not hold the case duty".
- Take it with invited officers (null actor id), two at once: one got 200, the other 409 "Officer One already has this case". There was exactly one OFFICER row, by lowercase staff id, and the winner taking it again got 200.
- Ids: an uppercase UUID in the body is refused 400 by the contract. An uppercase id in the end-officer path → 404 "not a case officer on this case now; nothing changed". A licence number changed on the platform is read at once (PR check).
- Size: a firm with 3 001 staff: `GET /runtime/firm` 239 ms (606 KB), open 1.2 s, team 224 ms, case read 231 ms, 20 parallel case reads at most 2.8 s, hand-over preview 114 ms. No 500.

Not tested: a staff `actor_id` colliding with another person's lowercase staff id. `actor_id` is written only by the Local seed and is `@unique`; no API path sets it. Not tested through a combination with IMM 5476: the Visitor visa release on the copy carries no representative facts. From the code, a deactivated representative's licence part drops out (`representativeFacts` → null) and approval is refused with 409 "…licence number on the firm record; none is set", which is safe but the wording is misleading.

Breaker: Changes c6214592978102dd63f64114a8b6564b1aa4680f. Blocker: none. Major: M1 (default case officers = every case officer of the firm, past the 5 cap).
