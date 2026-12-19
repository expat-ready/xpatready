Title: runtime: R1.80 NIGHTLY-J10-IDS-MINORS — the recruitment routes name an unknown field in the 400 and find a channel or candidate by an upper-case id

No migration, no schema, no money, no shared contract changed. API answers only (the recruitment record of an LMIA file); the screen reads `fields` as before. Live AI off, US$0.

## For the founder (three lines)
1. When staff send a recruitment entry with several mistakes, the answer now lists every one, not only the first, and names a field it does not know.
2. A channel or applicant entry can be reached by its id in capital letters too (it used to say "not found").
3. Who may see or change what is unchanged: another firm still gets "not found".

## Explainer
What changed: `prototype/studio/api/src/case-delivery/corporate/recruitment.ts` only, plus its test.
* (3) `parsed()` reported only the first zod issue, so an unknown field was never named (an unknown top-level key came out as `body`, or was hidden behind a missing field). It now names every issue: the names and an unknown field's words come from the shared rule (`fieldsOf`, `platform/http/input.ts`), a field's own words stay ours ("Give the applicant's name."), and a field without its own words gets the shared plain words (`plainIssue`: "This is required.", never zod's "Invalid input: expected string, received undefined"). Status stays 400 and code INVALID (J-10 W5 and NIGHTLY-J10-IDS unchanged); one problem keeps its own words as the detail; several read "N fields need a change: …".
* (4) `idOf` lower-cases a well-formed id, as the shared `idParam` does, because `editChannel`/`editCandidate` and `checkRefs` compare ids with `===` in memory against the stored lower-case ids. A candidate body's `channelId` is lower-cased by its schema for the same reason.
Why: #7409's review, Pre-existing 3 and 4 (`qa/reviews/claude-sweet-pasteur-m62ziy.review.md`), row NIGHTLY-J10-IDS-MINORS in BACKLOG.md.
What could break: the screen `web/src/runtime/lmia/file-page.tsx` reads `fields` (now possibly more than one, each shown on its field) and `detail`; a single problem gives the same detail as before. Searched callers: `check_cs98c_recruitment.ts`, `check_cs98c_reminders.ts`, `check_csw3_firm_scope.ts`, `file-page.tsx`.

## Plan
1. `parsed()`: every issue named through `fieldsOf` + `plainIssue`; own words kept.
2. `idOf` and the candidate `channelId` lower-cased.
3. New lines in `tests/check_cs98c_recruitment.ts`, NIGHTLY-J10-IDS block: pass and fail for (3) and (4).

## Done when
* "a test sends an unknown field and reads its name in the 400": `NIGHTLY-J10-IDS-MINORS (3) pass` lines (alone on each of the 4 body routes; beside a missing name) plus the plain-words line and the `(3) fail` line (one known problem names only that field, with its own words).
* "a test sends an upper-case id and gets the record": `NIGHTLY-J10-IDS-MINORS (4) pass` (channel PATCH, candidate PATCH, a body channelId in upper case) and `(4) fail` (an unknown upper-case id and another firm's upper-case ids → 404, nothing written).
* Stop after 3 tries: passed on the first try (the plain-words line was added after the first green run).

## Mutation
* The test against main's `recruitment.ts` (the fix swapped out): **57/61, exit 1**, the four new pass lines FAIL. On the branch: **61/61, exit 0** (isolated copy runtime_recids :4431).

## Checks
* `run-suites.sh --changed origin/main..HEAD` chose 503 suites (every browser suite: `file-page.tsx` sits under the shell graph), in effect ALL; stopped after ~11 min (no FAIL before the stop). As `/next` §4 says, the touched files' suites ran by their usage lines: `run-suites.sh --only "check_cs98c_recruitment.ts check_cs98c_reminders.ts check_csw3_firm_scope.ts check_corp_filters_browser.ts"` at a5e0db6d5a **exit 0** (recruitment 61/61, reminders 19/19, csw3 firm scope 166/166, corp filters browser 46/46). The PR's check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py pr`: `recruitment.ts` is in module api-cases (`api/src/MODULE.cases.md` paths list `case-delivery/corporate/*.ts`), so 1 module is touched; the card needs no change (line below). Its one FAIL, `MODULE.cases.md` at 41 lines, is on main already. (Round 1's records said "0 modules touched", read off the tool's summary line when run from the repository root without ROOT; round 2 corrected it.)
* No walk at 1440 px: API answers only; the screen's one effect (several field errors at once) is the reviewer's Nit below.

## Review
* Round 1, a fresh screen-reviewer on a5e0db6d5a9eb916e610f1012cd4ddc137664931: **Approve**, 0 Important, 1 Nit, 0 Pre-existing (`qa/reviews/claude-runtime-recruit-ids.review.md`). It re-ran the check (61/61) and `check_cs98c_reminders.ts` (19/19).
  * Nit 1 (several problems: the banner shows "2 fields need a change: candidates.0.name: …", internal paths): not taken here. It is the shared `parseInput`'s wording on every platform door, and the fields are also marked one by one; a screen follow-up ("Check the 2 marked fields.") would change `file-page.tsx`, outside this row. Listed under Questions.
* Round 2 (diff since a5e0db6d5a, records only; `git merge origin/main` found nothing new), a fresh screen-reviewer on 68ac2ab86b2de98a2250b12c5ee9d0678a3b199d: **Changes**, 1 Important, 1 Nit (same review file, "Round 2").
  * Important 1 (the body said no module card covers `case-delivery/corporate`; api-cases does): fixed in the next commit (the Checks line and the `Card unchanged:` line above).
  * Nit 1 ("records and the merge of main": there was no merge commit): fixed, this line.
* After round 2 (REVIEW.md §6): a fresh reviewer with no earlier round reviews the whole current head; its verdict is in the staged `.approve`.

Duplicate check: searched BACKLOG.md (only NIGHTLY-J10-IDS-MINORS names it), history/BACKLOG-done-*.md, open and closed PRs ("NIGHTLY-J10-IDS-MINORS": none; open PRs touching `corporate/recruitment.ts` or `check_cs98c_recruitment.ts`: none), main's code (the first-issue `parsed()` and the case-sensitive `idOf` still there) and qa/BUGS.md; none.

Docs read: none (no new library API: `safeParse` with a per-parse `error` map, `transform` and `unrecognized_keys` are already used in `platform/http/input.ts` and `api/src/case-documents.ts`, zod 4.6.7).

Card unchanged: api-cases (`MODULE.cases.md`, CS-98c fragment) covers case-delivery/corporate; no entry point, table, test file or invariant listed there changes.

Touches: `prototype/studio/api/src/case-delivery/corporate/recruitment.ts`, `prototype/studio/tests/check_cs98c_recruitment.ts`.

On the demo: no visible change in the normal path; on :4400 a staff member saving a recruitment entry with two mistakes sees both fields marked.

Cost: US$0.

Questions:
* For the tech lead: the reviewer's Nit 1, the LMIA file page's banner word for word shows the multi-field detail with internal paths. Recommendation: a small screens follow-up (`file-page.tsx`: "Check the N marked fields." when `fields` has more than one).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
