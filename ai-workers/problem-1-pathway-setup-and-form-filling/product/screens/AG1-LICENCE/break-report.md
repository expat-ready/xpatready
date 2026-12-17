# AG1-LICENCE break report, round 1 (the representative's licence on forms and reviews, and a firm's default lead representative)

Head tested: `b92ab0069b72c9a4817fbd7064c9be71d18881ef` (branch claude/runtime-ag1-licence), diff `origin/main...b92ab0069b`.
Where it ran: isolated copy `brk_ag1` on :4631 (`isolated.sh … start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400, stopped at the end.
Tools: throw-away Node scripts calling the API, plus psql on the copy's own database. Cost: US$0. There is no screen, so I checked no UI.
The builder's `tests/check_ag1_licence.ts` passed 28/28 here first.
Sample people: user-R (Owner and Case manager, licensed), user-T (Case manager, licensed), user-O (Case officer, no licence), user-S (the solo firm).

Verdict: **Approve**. I found no Blocker or Major. The two Minors and three Nits below are for the Lead to weigh.

## Findings

**F1 Minor: one reason clears the "has left" line, which also hides "not reviewed", so a filing can reach Ready to file with no active representative.**
What I did: opened a case with user-T as representative and deactivated T. As user-O (Case officer) I sent POST `/runtime/filings/:id/warnings/representative_review/pass {reason}`, then passed the other open warnings and sent POST `filings/:id/ready`.
Expected: the line says "choose a new one", so it holds until a new representative is chosen, or at least the "not reviewed" line still shows.
Actual: the pass returned 200 and took the key `representative_review|||left|…`. After that, no representative line is open at all. Ready was refused only by the unrelated `barcode_not_validated` block.
Why: engine/runtime/readiness.ts:253-254 uses `if (representativeLeft) … else if (!reviewed)`, so the "left" line replaces the "not reviewed" line under the same passable CRITICAL code.
Held: the review itself stays refused (409) after the pass, for user-R, for the departed user-T and for anyone else.
Note: passing "not reviewed" with a reason was already possible before this branch. The question for the Lead is whether "has left" should be passable.

**F2 Minor (already true before this branch, next to it): a representative whose role no longer carries the representative's permissions still has their licence printed and can still review.**
What I did: opened a case with T as representative and changed T's grant from CASE_MANAGER to CASE_OFFICER. T stayed active and kept their licence record.
Expected: the branch's own rule of a licensed person (api/src/platform/identity/licensed.ts: active, a licence record and every represent key) also applies on the case side.
Actual:
- GET `/cases/:id/team` shows `representative.licence.number R000002`, and `imm5476.facts.membership_id` is R000002.
- POST `filings/:id/review` as user-T returned **200 "Reviewed by Daniel Osei (licence R000002)"**, although T no longer holds `agent/case:review-approve`.
Code:
- The review route checks only `rep === actor.id` (api/src/readiness.ts:69).
- `representativeFacts` checks only `u.licence` (engine/runtime/team.ts:89).
- firms.ts:52 gives an active person their licence whatever their duties.
The same holds for the default setting: it refuses T in this state (422) and passes T over on a new case.

**F3 Nit: if two PUTs run at once, a request can report `changed:false` and save nothing.**
In api/src/features/default-lead-representative.ts:47-49 the route reads `before` and checks the licence outside writeSetting's transaction, and skips the write when `before === id`. A stale `before` means the request writes nothing.
What I saw: four PUTs at once (R, T, null, R) all returned 200, and the last one written won (R). The request for T replied `changed:false`.
No wrong person is ever used, because firms.ts checks the value again when a case is opened.

**F4 Nit: words for a suspended person.** A SUSPENDED person is refused with "… has left the firm, so cannot be the representative of record." The same words apply on reactivation (engine/runtime/team.ts:27). This matches the row ("deactivated, suspended or deleted"), but suspension is temporary.

**F5 Nit: the team route does not flag a departed representative.** After T is deactivated, GET `/cases/:id/team` shows T as representative with `licence:null`, `imm5476.facts:null` and `new_needed:false`, but no `left` flag. Only the prepare view says why.

## What held
- **Cross-firm:**
  - user-R setting the solo firm's user-S: 422 NOT_LICENSED.
  - user-S setting sample-firm's user-T: 422.
  - user-S reads only their own firm's value and choices.
  - Another firm's session reviewing this firm's filing: 404.
- **Permissions:**
  - A Case officer's PUT: 403 MISSING_PERMISSION.
  - `x-actor: user-R` with no bearer: 401, for both GET and PUT.
  - A junk `x-staff-session`: 401.
  - A Case officer's bearer plus `x-actor: user-R`: 403.
  - A client's review: 403.
- **Odd bodies:**
  - An upper-case uuid is saved lower-case.
  - An extra field (`firmId`) or `__proto__`: 422 INVALID_BODY.
  - `"null"` as a string, `{}`, an empty body, an array, a text/plain body or `{uuid}` in braces: 422.
  - The nil uuid and the firm's own id: 422 NOT_LICENSED.
  - A duplicate JSON key: the last value is used (standard).
  - Sending the same value again writes no audit line (`changed:false`). Each real change writes one `platform.setting.change` audit line with from and to.
- **Default refused at PUT (422, nothing saved):** a SUSPENDED person, a person with no licence record, and a person missing one represent key (I removed `agent/retainer:countersign` from CASE_MANAGER).
- **Default set, then the person changes:** if they are suspended, lose their licence record, change role or lose a key, a new case gets the firm's head (user-R), never T. GET shows `usable:false`. When restored, the next case gets T again.
- **A departed representative's licence leaks nowhere.** With T deactivated or suspended, the licence number is absent from:
  - the team, prepare, case, firm, case list and questionnaire responses, read as user-O and as user-R;
  - both form answer sheets;
  - every database table except `platform_staff_credential`, the history row in `audit_event`, and T's earlier `filing_review` row (which the prepare view does not show).
- **Review while the representative has left:** refused 409 with the row's words, for everyone, before any other check.
- **The CRITICAL line:** it shows, it carries its own key, and an old pass of "not reviewed" does not cover it.
- **Choosing a new representative:**
  - Re-picking a departed person is refused 422 "has left the firm". Naming them when opening a case is refused 400.
  - A Case officer cannot change the representative (403).
  - When user-R makes user-R the representative, the "left" line goes away, the "not reviewed" line comes back, `imm5476` shows R's licence with `new_needed:true`, and R's review returns 200.
- **Reactivation:** the block fills again, the line goes away, and the review is no longer refused for leaving.
- **Active representative with the licence record removed:** the block is empty and the review is refused 409 ("needs the representative's licence number"). An empty licence number cannot be stored (database check `platform_staff_credential_filled`).
