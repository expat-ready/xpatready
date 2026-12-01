# Review: PR #4525, R1.34 (one person's data as an export), PF-26 part 3a: the front office's sales sections

Fresh reviewer, round 1, whole PR (`git diff origin/main...HEAD`, 4 files) at head `f7e9043e18c3608d0b6483f8929d98fc86c0cdbf`.
Read: root `REVIEW.md` and `product/rules/review-judgement-rules.md`; `product/screens/PF-26/shape.md` (part 3a, rule 4);
`ports/person-export.ts`; `ports/contracts/person-export-port.contract.ts` (`exporterCases`); part 2's `person.ts`;
`task-spec.py PF-26` (AG-2-93 rules 3, 4, 5, 9, 11); `prisma/schema/front-office-sales.prisma`,
`front-office-duplicates.prisma`, `platform-tasks.prisma`; `api/src/platform/tasks/hosts.ts`.

**2 Important, 0 Nit, 0 Pre-existing**

Not a risky PR under REVIEW.md §5: no money, permission, sign-in, schema, migration or CI change. It reads personal data
but changes no gate. The routes still answer 503 until parts 3b and 4 register their modules, so nothing reaches a person yet.

## What I ran
* `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf26_person_export.ts`: **36 passed, 0 failed** (exit 0).
* **A mutation the tests miss** (applied by hand, then reverted; the tree is clean). In `sales.ts:27` I replaced
  `{ OR: [{ subjectPersonId: ids }, { primaryContactPersonId: ids }] }` with
  `{ subjectPersonId: ids, wonAt: null, lostReasonId: null }`. That drops the company-contact prospects and every won or
  lost prospect. Result: **36 passed, 0 failed, exit 0** (see Important 1).
* I did not re-run the builder's 3 mutations (notes reading the whole firm, leads only `s.personId`, tasks only
  `s.personId`). From the seeds, each one does fail: the family row carries `Family<k>`, and the merged record's rows are
  counted in the 2-per-section check (`tests/check_pf26_person_export.ts:330`).

## Checked and fine
* **Only this person's rows:** every query is `firmScope(s.firmId, …)` on `s.records`, the person plus FO-9b's merged
  lineage (`sales.ts:26-32`). Tasks are only those `host_type = 'fo_person'`, and `fo_person` is the front office's only
  task host (`tasks/hosts.ts:9`). Attribution is a 1:1 include, keyed (firm_id, lead_id), so it cannot cross firms. Leads
  pointing at this person as *their* possible match (`matchedBy`) are rightly left out: those rows belong to the other person.
* **Prospects through the company contact:** an INDIVIDUAL prospect's primary contact must be its subject (schema comment
  on `FoProspect`), so the `primaryContactPersonId` branch cannot pull in another person's own prospect. On a CORPORATE
  prospect it brings in the company's deal (value, `lost_note`, the company's id). AG-2-93 rule 3 says "for a company,
  each contact is exported through their own person record", so including it is right. It is company data, not another
  person's.
* **Possible-match flag:** it carries the other record's id only, no name, email or phone (`sales.ts:38`). AG16-60 wants
  the user to see the possible match, so an opaque id is acceptable. The leads section repeats the same id in
  `possibleMatchPersonId`; that is harmless.
* **Company links** add the company's `operatingName` only (`sales.ts:31,39`). That is the company's data, not a person's,
  and ended links (`validTo`) are kept.
* **Stable order:** `createdAt` then `id` everywhere, calls by `startedAt` then `id`, links by `validFrom` then `id`. The
  flags follow the leads' order.
* **Unmasked:** `plain()` copies every column and only turns dates into ISO strings.
* **Read-only:** only `findMany` calls, and part 2's build runs inside `set transaction read only`.
* **Every declared section is answered**, and an empty person gets 7 empty sections (exporterCases case 2 passes).
* **Not built, named in the PR:** "Recently deleted" notes (`fo_note` is add-only: its trigger refuses update and delete,
  so nothing can be marked deleted) and family links (part 4). Both are honest.

## Findings

1. **Important. Bug class: test proves nothing (a claim the tests do not prove).** The PR body and `sales.ts:4-5`
   claim: "Leads: every state", "Prospects: open, won and lost", and "those where they are a company's contact". The
   shape's 3a row also says "prospects (closed and lost too)". The seeds make only ENGAGED leads and one open INDIVIDUAL
   prospect where the subject is the primary contact (`tests/check_pf26_person_export.ts:304`, `:311`). So no test fails
   if the exporter drops lost or won prospects, closed leads, or the company-contact branch: the mutation above passed
   36/0. AG-2-93 rule 4 ("every lead and every prospect, including closed and lost ones") is exactly the part left unproved.
   **Fix:** extend the seeds, each with its own marker, and count them:
   * the person's own lead CLOSED, with a close reason;
   * one prospect on a LOST stage, with a lost reason, and one WON;
   * a CORPORATE prospect where the person is the primary contact through a live `fo_company_contact`;
   * and so the leak check has something to catch, a CORPORATE prospect whose primary contact is the family member.

   Then the count check at `:330` (or a marker check) fails on the mutation above. Add the mutation's line to the PR body.

2. **Important. Bug class: id without its meaning (incomplete export, AG-2-93 rules 4-5).** Several things the firm
   holds about this person go out only as ids into firm tables that are not in the package:
   * a prospect's status: it lives on its stage ("its status is its stage's kind (read through the stage, never
     copied)", `FoProspect` comment), and the export has only `stageId`;
   * why a lead was closed: `closeReasonId`, `closeReasonKind`;
   * why a prospect was lost: `lostReasonId`;
   * the service the lead was interested in: `interestedInServiceId`.

   All go out as bare uuids (`sales.ts:34-35`, through `plain`). A person reading the package cannot tell that P-00031
   is "Lost", or why: the `fo_reason` and `fo_stage` labels are nowhere in the package. That is the part rule 4 singles
   out ("including closed and lost ones"). The package is meant to be handed to the person (AG-2-93 rule 5 example), so
   an opaque id does not answer "everything the firm holds about one person".
   **Fix:** in the same queries, add
   * `include: { stage: { select: { key, label, kind } }, lostReason: { select: { key, label } } }` on prospects;
   * `closeReason: { select: { key, label } }` and `interestedIn: { select: { name } }` on leads.

   These relations are keyed (firm_id, …), so they stay in the firm. Check them in Important 1's lost and closed seeds:
   the lost stage's kind `LOST` and the reason label are in the item. Not raised: the stage *move history*, below.

## Questions (left-out work to place, REVIEW.md §1, P-582)
* **Stage moves (`fo_stage_move`):** this is the history of the person's prospects (when each one moved, and why). It
  has no person column, only `prospect_id`, so part 3b's completeness test ("every table with a person column") will
  **not** catch it. The shape's 3a list does not name it either, so I do not raise it as a finding. Recommendation: add
  it to 3a's follow-up or to 3b as a section under `front-office.sales`.
* **Merge records (`fo_dup_merge`):** `survivor_before` holds this person's own values that the merge replaced (for
  example a former email), and `loser_snapshot` holds the merged-away record's full row as it was. Both are data held
  about this person and not exported. `survivor_id` and `loser_id` are plain uuids with no foreign key, so 3b's test may
  miss them. Recommendation: the Lead decides whether "merged records (FO-9b lineage)" in the shape's 3a row means this
  table. If not, it goes on 3b's list.
* **Excluded with a reason (for 3b's list):** `fo_dup_review`, because each pair names another person with a match
  score, and `fo_arrival_receipt`, because it holds hashes only (AG-2-93 rule 9 names it as a candidate for exclusion).
  Neither should be a section. Both should be on the excluded list.
* **Done-when "a deleted note is in it and marked"** (task-spec PF-26): it cannot be proved while `fo_note` stays
  add-only. The row's Done-when keeps that line open until some front-office table has Recently deleted. The Lead
  records where it lands.
* **Journey score:** not applicable. This part is API only, with no screen. j_34 belongs to part 6, so this check gives
  no journey score.
* **Verdict line:** REVIEW.md §4 spells the last line `Reviewer: …`. The tech lead's prompt asked for `Verdict: …`, so I
  used that.

Verdict: Changes f7e9043e18c3608d0b6483f8929d98fc86c0cdbf

## Round 2 (diff only: `git diff f7e9043e1..f3fe5eedc`, head `f3fe5eedce96e17ccd8a8a9ffca65bbcee5afb92`)

**0 Important, 1 Nit, 0 Pre-existing** (only lines inside the round-2 diff)

### What I ran
All runs are on f3fe5eedc. Each mutation was applied by hand and reverted, and the tree is clean.

| Run | Result |
|---|---|
| Green: `tests/check_pf26_person_export.ts` | **37 passed, 0 failed** (exit 0) |
| M1, prospects read through the subject only (company-contact branch dropped) | exit 1 (35/2): prospects 6 instead of 8; stage kinds miss 2 ACTIVE |
| M2, my round-1 mutation (won and lost prospects dropped) | exit 1 (35/2): prospects 4; kinds `ACTIVE×4` |
| M3, leads with `closedAt: null` (closed leads dropped) | exit 1 (35/2): leads 8; `closed` close reason missing |
| M4, the company branch reads every CORPORATE prospect (a leak) | exit 1 (33/4): exporterCases "no family member's rows"; the empty-person case; prospects 12 |

### Round-1 Importants
1. **Important 1 (test proves nothing): fixed, root cause.** Each person's seed now holds:
   - a CLOSED lead with its close reason;
   - a LOST prospect with its lost reason, and a WON prospect;
   - a CORPORATE prospect reached through the person's live `fo_company_contact` as its primary contact.

   The family member gets the same set. So the family member's company prospect (their own company, with them as
   contact) carries `Family<k>` and must stay out (`tests/check_pf26_person_export.ts:312-328`). M1 to M4 above each
   fail, so the claims "every state", "open, won and lost" and "the company's contact" are now proved.
2. **Important 2 (id without its meaning): fixed, root cause.**
   - Prospects carry `stage` (key, label, kind, pipeline) and `lostReason`.
   - Leads carry `closeReason` and `interestedInService`.
   - The new `prospect-moves` section (`fo_stage_move`) carries `fromStage` and `toStage`.

   Each word is read in one firm-scoped query per table (`sales.ts:32-40`), so no other firm's words can come in. The
   moves are only those of the prospects already selected, so a move never widens the person boundary. Order is stable:
   `at`, then `seq`, and `seq` is unique. The BigInt `seq` becomes text in `plain` (`sales.ts:18`), so the item stays
   plain JSON. The test "the words travel with the ids" (`:352`) fails when the words are removed (the builder's run,
   36/1). My M1 to M3 runs show it reading real labels ("Not eligible", "Not interested", "Study permit (Sample)",
   "Engaged"). Adding stage moves also closes my round-1 Question on `fo_stage_move`.

### New in round 2
1. **Nit (test label wrong): `tests/check_pf26_person_export.ts:350`.** The check's text says "leads 5 each: open,
   closed, three engaged", but no seed writes an OPEN lead. The first lead (`:304`) and the three `eng()` leads are
   ENGAGED, and one lead is CLOSED. The count of 5 is right; only the word "open" is wrong. Fix: say "four engaged, one
   closed", or seed the first lead as OPEN. No exporter code filters on state, so this is wording, not a gap.

### Questions, answered by the coordinator
- `fo_dup_merge` snapshots and 3b's excluded list (`fo_dup_review`, `fo_arrival_receipt`) go to part 3b.
- The Done-when line "a deleted note is marked" stays "not built" while `fo_note` cannot be deleted.

Nothing is left open from round 1.

Verdict: Approve f3fe5eedce96e17ccd8a8a9ffca65bbcee5afb92
