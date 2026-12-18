# Review: claude-runtime-recruit-ids (NIGHTLY-J10-IDS-MINORS), round 1

Head reviewed: a5e0db6d5a9eb916e610f1012cd4ddc137664931 (diff `git diff origin/main...a5e0db6d5a`). Risky PR (REVIEW.md §5)? No: no money, permissions, schema, migration or CI change; the firm check is unchanged.

**0 Important, 1 Nit, 0 Pre-existing**

## What I checked
* **`parsed()` (recruitment.ts:78-90).** `fieldsOf` decides which fields are named (first issue per path wins, own keys only, at most 20, names cut to 64 characters). `parsed()` then only overwrites keys that already exist (`Object.hasOwn`), so the 20-field cap and the own-key `__proto__`/`constructor` protection hold. The first known issue per path wins (`own`), the same rule `fieldsOf` uses, so two issues on one path (for example `ymd`'s regex and refine on "abc") give one entry with the field's own words. An unknown key is never given a known field's words (`unknown`). Nested paths: `candidates.0.stray` comes from the `unrecognized_keys` issue's path plus its key (test output confirms it). A non-object body is still read as `{}`, as before, so it lists the missing required fields. `all[0]` always exists, because a failed parse has at least one issue and `fieldsOf` always keeps the first. The only collisions left are a caller-crafted top-level key spelled like a nested path (e.g. `"candidates.0.name"`), which still answers 400 with a sensible message. Not a finding.
* **Per-parse error map.** In zod 4 a schema's own message beats the per-parse `error`, so the own words stay ("Give the applicant's name.") and only messageless issues get `plainIssue` ("This is required."). Test output shows both.
* **Lower-casing (recruitment.ts:42, 63).** Every id column involved is `@db.Uuid` (`prisma/schema/case-corporate.prisma`: `case_id`, `channel_id`, `proof_document_ids`, ids). Postgres compares uuids without regard to case, so database lookups, firm scope (`reach`, `caseScopeWhere`) and stored values do not change. Only the in-memory `===` comparisons change (`editChannel`/`editCandidate` `find`, `checkRefs`), which is the point. Audit details use `was.id` and `ch.id` from the database (lower-case), as before. `.transform()` sits before `.nullable().optional()`, so `null` and absent still pass. These schemas never go through `z.toJSONSchema` (the only use is `platform/settings.ts`). The fix is at the root cause: ids are made lower-case once at the entry, the same way as the shared `idParam`.
* **Screen `web/src/runtime/lmia/file-page.tsx:108`.** It puts each `fields` entry on its field (removing `candidates.0.`) and shows `e.message` (= `detail`) in the Notice at :134 and :180. With one problem the text is the same as before. With several, each field gets its own message (better than before), and see Nit 1 for the banner.
* **Tests.** Ran `check_cs98c_recruitment.ts 4431 xr_studio_runtime_recids`: **61/61, exit 0**. Also ran `check_cs98c_reminders.ts` (another caller) on the same copy: **19/19**. Reading the code, each new pass line fails on main: POST channels on main names `kind` first, not `pf28Unknown`; `both` names only `candidates.0.name`; `startOn` gets zod's "Invalid input…"; upper-case PATCH ids give 404; the upper-case body `channelId` gets a 400 from `checkRefs`. This matches the builder's 57/61. The fail lines are real guards: one known problem keeps its own words and is the only field named; an unknown upper-case id or another firm's upper-case ids give 404 and the `counts()` snapshot is unchanged. Both Done-when lines are proved, each with a pass and a fail case.
* **House rules / §9 judgement rules.** All three files belong to the row (rule 12). No new technology, account or cost.

## Findings

1. **Nit (rule 99, business language): internal field paths in the staff banner.** Bug class: internal names in copy. `recruitment.ts:88` builds the several-problems detail as `N fields need a change: candidates.0.name: … candidates.0.receivedOn: …`, and `file-page.tsx:134`/`:180` show `detail` word for word in the Notice. Staff can reach this from the screen today: clear "Where posted" and the start date, or the name and the date received. They then see `wherePosted:` / `candidates.0.name:` in the banner, where they used to see one plain sentence. The shared `parseInput` already words it the same way, so this matches the house; the PR's "On the demo" line just does not mention it. Fix (later, screen side): when `fields` has more than one entry, the Notice shows a plain summary ("Check the 2 marked fields.") because each field already carries its own words. Or say it in the PR's "On the demo" line.

## Journey test
Not applicable to this check: an API-only runtime fix with no screen change (the caller's brief says it is not a screen). No journey score is given. The one screen effect is Nit 1.

## Questions (left-out work, P-582)
None. The 20-field cap and the duplicate-path rule are not tested directly here, but they come from `fieldsOf`, whose own tests cover them, and they are not part of this row's Done-when.

Reviewer: Approve a5e0db6d5a9eb916e610f1012cd4ddc137664931

## Round 2

Diff read: `git diff a5e0db6d5a..68ac2ab86b` only (one commit, records only: `qa/reviews/claude-runtime-recruit-ids.pr-body.md` and this file). No code or test changed since round 1; origin/main is already in HEAD (`git log HEAD..origin/main`: 0). Round 1 had no Important. Checked against the repo: round-1 summary, verdict and SHA quoted correctly; Nit 1's answer and the Questions line match round 1's Nit and its suggested fix; `count-any.mjs --against origin/main` re-run: 413, base 413. No personal names.

**1 Important, 1 Nit, 0 Pre-existing**

1. **Important (false claim in the PR body, a check's result misreported).** `qa/reviews/claude-runtime-recruit-ids.pr-body.md:33` says `module-cards.py pr`: "0 modules touched", and `:47` says "Card unchanged: case-delivery/corporate is in no module card's paths". Both are wrong: `api/src/MODULE.cases.md:4` (module api-cases) lists `{…,case-delivery/corporate}/*.ts`, and re-running `module-cards.py pr <changed files> <pr-body>` prints "module api-cases: 1 file(s) changed (…/case-delivery/corporate/recruitment.ts)" and "1 module(s) touched". The gate still passes, because it needs only the `Card unchanged:` line, and the card does not need a change in substance: no entry point, table or test file in the card or in its `MODULE.cases.rows/CS-98c.md` fragment changes. But the record tells later lanes this file belongs to no module. Bug class: record contradicts the tool. Fix (symptom, records only): `:33` "1 module touched (api-cases)…", and `:47` "Card unchanged: api-cases (MODULE.cases.md, CS-98c fragment) covers case-delivery/corporate; no entry point, table, test file or invariant listed there changes."
2. **Nit (wording).** `pr-body.md:40` says round 2 covers "records and the merge of main", but there is no merge commit in the range (the merge found nothing new). Fix: "records only".

Reviewer round 2: Changes 68ac2ab86b2de98a2250b12c5ee9d0678a3b199d (records-only fix; a re-check of that push is diff only and needs the tech lead's `Lead allows round 3:` line, REVIEW.md §6)
