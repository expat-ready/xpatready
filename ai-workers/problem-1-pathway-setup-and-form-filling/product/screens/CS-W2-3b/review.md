# Review: R1.3 (walls between firms) CS-W2 part `cases`, second half 3b, round 1

**1 Important, 2 Nit, 0 Pre-existing**

PR #4737 · branch `claude/admiring-archimedes-37abv2` · reviewed head `872483abdc7b0650681e1a11b2376aeafc1b4aaa` (diff
`origin/main...872483abd`, 6 files) · database only, no screen (the D1-D20 screen dimensions and the BIC scorecard do not
apply) · risky PR under REVIEW.md §5 (schema and migration).
Read: the diff, brief `product/design/briefs/CS-W2.md` part 3 and DW<n>.1-4 and W<n>, the PR body, 3a (#4590 body, migration
`20261202030000_cases__csw2_cases_firm_id`, `screens/CS-W2-3a/review.md`), CS-W1's `case_firm_fill`, and the triggers on the five tables.

## Runs (never :4400; live AI off; US$0)
* `tests/check_csw2_cases_3b.ts 4494 xr_studio_rt_csw2c3b`: **21/21, exit 0** (its scratch databases dropped by the suite).
* Scratch database `xr_studio_rv3b_scratch` (made and dropped by me): every migration at this head (204) applied with psql;
  then `prisma migrate diff --from-config-datasource --to-schema <head's prisma/schema> --script` printed
  `-- This is an empty migration.` So `migrate diff` stays empty (DW3.4).
* Trigger order on that database: `case_cases_firm_fill` (BEFORE INSERT, ALWAYS) sorts before `case_decision_insert` and
  `case_milestone_insert` (BEFORE INSERT, ORIGIN), so the fill runs first, as the PR says. In replica mode only the fill fires (as before).
* Suite runner not run (another process is running suites). The neighbour-suite line in the PR body is still `SUITES_RESULT`.

## Findings

**1. Important · cross-firm link through an empty firm (fill clears instead of refusing) · `prisma/migrations/20261203063000_cases__csw2_cases_party_firm_id/migration.sql:98`, `:106`; untested at `tests/check_csw2_cases_3b.ts:113-116`.**
When the from-party has no firm, `case_cases_party_firm_fill` sets `NEW.firm_id := NULL`. It does this even when the
writer named a firm or the session firm supplied one. The row then has no firm, so both composite keys skip it (MATCH SIMPLE).
The to-party is never looked at. Reproduced on the scratch database: parties `a1` (firm A) and `e1` (no firm). With
`set local app.firm_id = <B>`, `insert into party_relationship (… from_party_id = e1, to_party_id = a1, firm_id = <B>)`
returns `firm_id` empty and `INSERT 0 1`. A firm B session has linked a firm A person, and the firm it gave was dropped
without a word. The reverse case (firm A party to `e1`) is refused by `party_relationship_to_party_id_firm_id_fkey`.
This breaks two claims. The PR says "relationship's from-party **and** to-party → party (so both ends are of one firm)",
and the test at :135 says "a relationship's two ends are of one firm". Brief DW<n>.2 says "with `app.firm_id` set to firm B,
an insert under a firm A parent is refused", and the to-party is such a parent. CS-W1's `case_firm_fill` refuses a firm that
was given but differs from the parent's (empty included). This new function is the only one that clears it.
That also matters for CS-W4: once row-level security hides another firm's party from the INVOKER function, "not visible"
will look the same as "no firm" and be cleared.
*Fix:* in `case_cases_party_firm_fill`, for `party_relationship` also read the to-party's firm. Refuse with 23514, in our
words, when the two parties' firms are `IS DISTINCT FROM` each other (so one empty end and one firm end are refused, as the
migration's own stop would want). Add the DW3.2 fail case: with session B, a relationship from an empty party to a firm A
party is refused. The profile branch can keep clearing, since it has one parent and cannot link across firms. If the tech
lead instead accepts empty-end links until CS-W4, a one-line reason on the PR resolves this (REVIEW.md §5), and the PR's
"both ends are of one firm" wording must then say "both ends, when both have a firm".

**2. Nit · wrong function name in schema docs · `prisma/schema/cases.prisma:357`, `:375`.** These lines say
`case_cases_firm_fill from party`, but the function is `case_cases_party_firm_fill` (`case_cases_firm_fill` is the trigger on
decision and milestone). *Fix:* name `case_cases_party_firm_fill`.

**3. Nit · hand-over gap for the sweep · `migration.sql:13`.** "The NOT NULL sweep (CS-W4) closes it once those writers set it"
does not say that `case_cases_firm_fixed` (ALWAYS) refuses empty → firm on all three tables (tested at `check_csw2_cases_3b.ts:141`).
The sweep cannot place today's empty parties with an UPDATE unless it disables that trigger in the same migration.
*Fix:* say so in the comment (one clause).

## What holds
* **The deviation (no validated CHECK on the trio).** The evidence checks out: `check_css1_search.ts:90,241`, `check_css1_index.ts:59`,
  `check_csk1_client.ts:53` and `check_b157_relative_subject_unique.ts:27` insert a party with no firm on a migrated copy. The
  scratch suites share one party across both Sample firms (as `check_csw2_cases_3b.ts:50` does on purpose). It is named in
  the PR, the migration and the schema, not silent, and its question goes to the tech lead. #4590's own recommendation was
  to use the CHECK in 3b, so the Lead decides. The cost: DW<n>.1 ("no row … has an empty `firm_id`") is not met for the trio
  until CS-W4. Only the app's own writers keep them filled. No loader or seed in `api/src` writes `party` (the only writers
  are `runtime.ts:377,530`, and the checkpoint builds through the API). Finding 1 is the one place where the empty firm lets a new link through.
* **Backfill sources.** A party reaches a case only through `answer_subject` (participant, stage application subject, filing
  subject) and `pack_work_pin.party_id`. Those four are what the backfill reads. It sets a firm only when they name exactly one firm.
  The relationship stop compares only parties that both have a firm, and runs inside the same DO block (one transaction; tested).
* **runtime.ts.** `:377` `firmIdOfActor` resolves by the same firm key as `case_lookup.case_firm_id_of_key` (the case's
  `case_firm_from_key`) and as `inFirm`'s session, so the party, its nested profile and the case agree. `:530`
  `c.firmId` is the case's own. The relationship at `:531` names no firm and is filled from the principal's party. The
  PR's mutation covers `:530`. `:377` is also covered by the session default under `inFirm`, so removing it would not fail a test. It is harmless.
* **Decision and milestone.** Default plus fill, then their unchanged insert guards. Composite keys ON UPDATE RESTRICT. DW3.1-DW3.3 pass and fail as named.
* Five keys, `UNIQUE (id, firm_id)`, one INVOKER function with a pinned search path, seven ALWAYS triggers: as claimed. `check_pf12_walls`
  and `check_csw2_cases` edits only narrow to their own tables; no check removed.
* `case_client` already has its default and `case_client_firm_from_key`. `case_client_merge` does not exist at this head,
  so the brief's part-3 list is met for the tables that exist.

## Questions (for the Lead's rows)
* The nullable trio (the PR's question): accept or require. Recommendation: accept with finding 1 fixed. The X-row for CS-W4
  should carry: add the CHECK, update the seven raw-seed suites, stop sharing a party across firms in the scratch seeds, and allow empty → firm once.
* `party.firm_id` given in code is not compared with the session firm. With session B, an insert naming firm A goes in. That
  is contract §8 step 3 as written, and row-level security's WITH CHECK in CS-W4 is where it closes. Name it on that row.
* Left for part `keys`: `case_decision → filing`, `case_participant → answer_subject` (as the PR says).

## Journey score (reviewer; no screen in the diff, so an API and database journey)
Journeys: open a case with a family through the API on :4494 (W3: open, then add spouse and children), then read the database.
Result: 4 parties, 4 profiles, 3 relationships, all of the case's firm. No profile, relationship, decision or milestone on the copy differs from its parent's firm.
Break pass: a relationship from an empty-firm party under another firm's session (finding 1); a relationship to an empty
party (refused by the key, but in Postgres's words); a firm change from empty (refused).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W3 pass (open and add person unchanged) |
| Next step obvious | 1 | screens unchanged |
| Plain words | 1 | the migration stop names the row and how to migrate again |
| Feedback and state | 1 | refusals carry 23514 and the table's name |
| Correct data | ½ | W3 rows correct; finding 1 lets a cross-firm link in with an empty firm |
| Error recovery | 1 | the stop rolls back the whole backfill (tested) |
| Accessibility and screen sizes | 1 | no UI change |
| Speed | ½ | indexes added (`party_firm_id_idx`, `(firm_id, from_party_id)`); not measured |
| Visual quality | 1 | no UI change |
| Trust and sources | 1 | contract steps and decision rows cited; no AI |

**9/10** (pass; no criterion at 0). Not tested: a browser walk (no screen changed). The neighbour suites were not run (suite runner busy).

## To fix before Approve (round 2, diff only from `872483abd`)
* Important 1: the fix and its DW3.2 fail case, or the tech lead's one-line acceptance on the PR.

**Verdict: Block** (REVIEW.md: Changes), to fix: Important 1.

Reviewer: Changes 872483abdc7b0650681e1a11b2376aeafc1b4aaa
