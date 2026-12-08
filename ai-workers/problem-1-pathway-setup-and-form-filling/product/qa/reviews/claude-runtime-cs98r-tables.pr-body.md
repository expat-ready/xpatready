Title: runtime: CS-98r — migration; the LMIA rule tables as cited-or-Sample data on the corporate combination's release (work in progress)

Migration: `20261208160000_library-corporate-rules__cs98r_rule_tables` (new area file `prisma/schema/library-corporate-rules.prisma`): four enums, seven new platform-wide tables (no firm column), one function `corp_rule_cited`; additive only. Changes the shared files `engine/snapshot.ts` (an optional `corporate_rules` key), `engine/validate.ts` (one Review line), `api/src/studio.ts` (one release guard line each) and `api/src/library-changes.ts` (one release line, one withdraw kind). The plan and questions were first merged as #5992 (records only, the opener's ready path); the questions are repeated below.

## Explainer
What changed: the government-set LMIA values (wage threshold by province or territory, advertising rules per stream, validity of a positive LMIA, refusal-to-process and low-wage cap lists, the per-position fee) become platform-wide reference tables. Each row is cited (page, section, quote, date read) or labelled Sample. They are imported from one JSON file through the configurator's guarded change and frozen into the LMIA combination's release, so a file keeps the values of the release it is pinned to.
Why: CS-98r (Release 1, R1.98-later); CS-98b, CS-98c, CS-98d and AG17-EVm wait for it.
What could break: nothing that runs today; every other combination's release fingerprint must stay byte-identical (tested).

## What and why
Row CS-98r (Lead 67, 8 Dec). Requirements: AG-17-6@1b174e5c, AG-17-8@dc3f480a, AG-17-10@a606b70d, AG-17-11@7b6313c8, AG-17-23@616923e8, AG-17-40@86898d99, AG-17-42@9a73ca04, AG-17 BR-4, BR-5. Decisions: AGENTS rule 4, P-170, P-541, P-585 (3), P-496 (1), P-319, P-954, P-607 (5), Amendment 6 / rev 16.7.
canada.ca does not resolve from the cloud (ENOTFOUND, 8 Dec): every value in this PR is **Sample** (no value guessed); AG17-EVm cites them on the Mac.

Duplicate check: searched BACKLOG.md (row's own "no LMIA rule table on main or in BACKLOG (15 Nov)"), `grep -rni lmia prisma/schema api/src samples` on main cf5619b66 (only combination labels, sample form lines and employer case samples; no rule table), open PRs (#5845 is the case side's own tables, not these), branch `claude/runtime-lmia-demo-release` (old unrelated history, no rule table); none.

## Plan
Pattern: AS-1g's score grids (`library-score-grids.prisma`, `api/src/library-score-grids.ts`), the reviewed precedent for platform-wide cited data behind the write wall, imported through the guarded change and released in the snapshot.
1. Schema + migration: the rule tables (platform-wide, no firm column), each row cited or Sample by a CHECK; `REVOKE INSERT, UPDATE, DELETE, TRUNCATE … FROM xr_data` (the write wall), writes only on a named bypass use.
2. `samples/lmia-rules.json`: every row `"source_ref": "Sample"`, applies to the corporate LMIA combination.
3. Import: propose the file (checked whole, nothing written) → a second person approves → written on the bypass use; one audit line each.
4. Release: the snapshot gains an optional key present only when a combination has rules (other fingerprints unchanged); the case side reads its pinned release's copy, never the tables.
5. `tests/check_cs98r_lmia_rules.ts`, a pass and a fail per Done-when line.

## Done when (row, word for word); stop after 3 tries on any failing step
Done when: Tested with a pass and a fail each: every row has a `source_ref` with URL, quote and date, or is labelled Sample (the test fails on a row with neither); the app role cannot write the tables (write wall); a released snapshot carries the tables and its hash changes when one value changes; a case pinned to release 1 keeps release 1's wage threshold after release 2 changes it (P-496 (1)); no immigration number appears in `api/src` or `engine` code (the P-319 guard's pattern). The migration test follows rev 16.7: it measures right after its own migration and never assumes it is the newest.

Mutation: (to come with the build)

## Questions
**Question for the tech lead (1): is the configurator schema baton (P-438 (2)) free for this row?** The release step changes `engine/snapshot.ts` (the configurator's busiest engine file). Recommendation: if not free, I build part 1a below now (new files only) and take the baton for part 1b.

**Question for the tech lead (2): the row and its brief disagree; which design?** `design/briefs/CS-98r.md` (16 Nov, with Lead 61's rulings on #1882, comment 6901269297) differs from the row on four points:
* citations: the brief uses `source_entry`'s seven citation columns (`citation_url`, `citation_page`, `citation_quote`, `citation_date`, `none_published`, `none_published_reason`, `sample`) and lists every rule value in the G1 source register (Lead 61 ruled yes); the row says one `source_ref`.
* tables: the brief makes the fee a `per_position` line of the existing `samples/fee-table.json` (part 2), not a table, and adds `corp_rule_prevailing_wage` and `corp_rule_reference_list` (Lead 61 accepted both); the row lists five tables including the fee.
* import: the brief has a direct import open to a configuration actor; the row says the configurator's guarded change (and the library card forbids a library row written outside a LibraryChange).
* the snapshot key: the brief names it `corporate_rules` with neutral `corp_rule_*` names (AG-17-6), and CS-98s3a already reads `corporate_rules`.
Recommendation: the brief's data design (`corp_rule_*`, the seven citation columns, `corporate_rules`, G1 listing, fee as a fee-table line, prevailing wage and reference lists), with the row's guarded change for the import (propose, second person approves, write on a bypass use, as AS-1g). Split to stay under 800 lines (P-610): **part 1a** schema + migration + import + write wall (new files only, no baton) and **part 1b** snapshot, release, G1 listing, the pinned-case test (holds the baton). Until you answer I build part 1a, whose shape is the same under either answer except the citation columns, which I build as the brief's.

Contract gap (from the brief): contract §3.6's `ReleasePort` has no read of a pinned release's data; the case side reads its pinned snapshot (`api/src/runtime.ts` `pinned`). Recommendation: accept the pinned-snapshot read for Release 1 and add `ReleasePort.pinnedSnapshot` when the port is built.

## Checks
Not run yet (plan only).

## Cost
US$0 (no AI; live AI off).

Docs read: none (no new library API)
