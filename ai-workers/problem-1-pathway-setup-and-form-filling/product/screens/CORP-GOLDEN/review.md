1 Important, 2 Nit, 0 Pre-existing

# CORP-GOLDEN review (PR #7747, round 1, head 5e4b0b908787e10f8644c984084be39ec46db1a5)

Scope: demo data, the demo loader, the golden check and the demo reset. No screen changed, so the screen-only parts of the
screen-review skill (layout, 1440 px, accessibility) and the journey score do not apply. This review covers the code and data
against the CORP-GOLDEN row and REVIEW.md.

## What I ran (isolated copy :4431, database xr_studio_rt_corpg, PLATFORM_IDENTITY=local)
* `bash studio/tools/demo-golden.sh 4431` on a copy that was already loaded (so this was a reload: reset, then load): exit 0.
  Every Film 1 line reads as before, and the new line reads `employer: Halverson Ridge Foods Ltd. in sample-firm: 1 client(s), 1 LMIA file(s), 2 of 2 linked worker cases (SAMPLE-WP-1, SAMPLE-WP-2)`, PASS.
* `npx tsx studio/tests/check_corp_golden.ts 4431 xr_studio_rt_corpg`: 14/14 passed, including the mutation (1 of 2 means FAIL, put back means PASS).
* SQL on the copy after the reload: the clients, cases and prospects of `sample-firm`, with their creation times (quoted below).

## Checked and sound
* **Reload idempotence.** The reset keeps the front office's rows. On a reload the lead is found again by its receipt, the
  prospect by its lead (a non-LOST one), the conflict check by its prospect, and the won client is made again by FO-8's
  catch-up (`prospect.won` is still in the outbox). The file and the worker cases are found by their idempotency keys, and
  the links by their unique keys. The reload passed.
* **Firm walls.** Every write is in `withFirm(firmId)`, and each new row carries `firm_id`. The reads filter by firm.
  The worker cases are opened through `POST /runtime/cases` as user-O and land in the same firm.
* **Reset change (`api/src/demo.ts:717`).** It deletes `corp_employer_location` only for `firmId` and clients of this
  workspace, which are the clients the next line deletes anyway. The jobs that point at a location (RESTRICT) went earlier,
  when their cases were deleted. It cannot delete another firm's rows or another workspace's rows.
  `sweepOrphanClients` already leaves a client that has a location in place.
* **Golden check `employerOf`.** The check needs exactly one COMPANY client with that name in the firm, exactly one LMIA
  file, and exactly as many worker cases as the story names. It counts the union of CASE_LINKED positions and
  WORKER_PERMIT links, as the employer page counts them, and leaves out the file itself. A missing link makes it fail
  (shown by the mutation). Extra clients or extra files also make it fail.
* **Sample and fictional names (P-1019, AGENTS rule 4).** The names follow the convention of the existing story: realistic
  made-up names, the Sample flag in the data (`SAMPLE-` references, `sample-corp-golden-` keys, `Sample:` notes),
  `example.com` email addresses and a 555 phone number. No name matches `demo-residue-names.json`. The registry search is
  quoted with its date. No immigration value is new.
* The data hook is said in the PR body, as the brief asks. No schema change. `api/src/finished-story.ts`, `web/src/**` and
  the wording rows QA-1116 and QA-1190 are not touched.

## Findings

### 1. Important: Film 1's firm changes, so the claim "Film 1 story unchanged (Film 1 shows no corporate)" is not true and not proved (bug class: claim not proved / shared Sample firm)
`samples/employer-cases.json:28` (`"firmKey": "sample-firm"`) puts the employer in Film 1's own firm. I checked the copy
after a reload:
```
case_client (sample-firm), by creation time:
1 Priya Raman              06:59:37.255
2 Tomas Novak              06:59:37.266
3 Halverson Ridge Foods Ltd. (COMPANY)  06:59:37.276   <- made by FO-8's catch-up at the start of the load, before any Film 1 case
4 Rafael Ferreira          07:02:17   (SE-3)
5 Sofia Lindqvist          07:02:42   (SE-3)
6 Mateo Quispe, 7 Ngozi Adeyemi
fo_prospect (sample-firm): ... CORPORATE WON RETAINER_SIGNED (and on this copy two CORPORATE LOST)
runtime_case (sample-firm): C-2026-00005 (LMIA file), C-2026-00006/7 (SAMPLE-WP-1/2)
```
This has three effects:
* Film 1's firm lists a Company client, two more person clients, three more cases and a won Corporate prospect.
* The reset keeps the front office. So on every load after the first, the catch-up makes the company's client again at
  the very start (`api/src/demo-employer-story.ts:131` only finds it), ahead of SE-3. The company takes CL-00003, and
  Film 1's SE-3 clients move from CL-00003/CL-00004 (fresh copy) to CL-00004/CL-00005. Film 1's client codes now depend on
  whether this is a first load or a later one.
* The "Film 1" pass in `tests/check_corp_golden.ts:87` checks only that the three Visitor visa references exist and that
  no corporate row names them. It would still pass with every change above.

Fix (either one):
* (a) Do FILM-2-FIRM's firm move here, so the employer story is never in `sample-firm`.
* (b) Keep the two-PR plan, and resolve this with the Lead's one-line acceptance that Film 1 is not recorded from the demo
  while only PR 1 is merged.

With (b), also:
* Say plainly in the PR body that Film 1's firm shows the employer and its clients and cases until FILM-2-FIRM.
* Name the CL renumbering on reload.
* Reword the test's "Film 1" line so it claims only what it checks.

### 2. Nit: the positions are CASE_LINKED on an LMIA file that was never submitted or decided, a state the product cannot reach (bug class: data bypasses the state flow)
`api/src/demo-employer-story.ts:167` moves the positions from REQUESTED to CASE_LINKED. As a result the file's checklist
reads "Workers named on approved positions: DONE" (`case-delivery/corporate/summary.ts:76,102-104` counts CASE_LINKED as
approved), while "Decision recorded" reads NOT_STARTED. The row asks for CASE_LINKED, and the PR body raises it as a
Question, so this does not block. I agree with a follow-up row for a decided file before Film 2 is recorded.

### 3. Nit: the mutation is not put back if the check stops halfway (bug class: test leaves state)
`tests/check_corp_golden.ts:98-103` deletes a link and later restores it with plain statements. If the `finish()` call
or an assertion throws in between, the copy is left with one link missing. Wrap the mutation in `try/finally`.

## Questions for the tech lead
* Finding 1 (b): should Film 1's firm carry the employer while only PR 1 is merged? The row says "Film 1 shows no
  corporate", and FILM-2-FIRM says "CORP-GOLDEN seeds its employer story in a second Sample firm".
* Left out (named, not a finding): the golden check does not check that the linked worker cases are the story's own
  (SAMPLE-WP-1/2). Any two linked cases pass. That is enough for "exactly two linked worker cases".

Reviewer: Block 5e4b0b908787e10f8644c984084be39ec46db1a5
Verdict: Block
