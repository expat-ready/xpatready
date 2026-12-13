Title: runtime: CS-98r-2 (R1.98) — release lm.high_wage: EMP5626 as an online-only form line (its system stored on the form), a Sample document line, the cited per-position fee

Schema: one nullable column `gov_form_def.online_account` (migration 20261213140100_forms__cs98r2_online_account, rollback.sql beside it). Shared contract: engine/programs.ts and engine/channels.ts (the release check's form-line and field-map rules), engine/snapshot.ts, contracts/form-library.ts. CS-98r-2 (R1.98): release lm.high_wage so an LMIA file can open.

**CS-98r-2 (Lead 12's row on `lead/2026-12-12`; the ruling "A" on #5845), runtime lane.** One additive migration (Lead 14's option A on #5845). Live AI off, US$0.

## Explainer
What changed: the LMIA program, High-wage position (`lm.high_wage`), can now be released, so a case can open on it. Its filing is ESDC's LMIA application, EMP5626. ESDC publishes no PDF of that form: the employer fills it in LMIA Online. An author can now add a form like this to the library as **online-only** (its official page, the page's words and the date read; no file). A combination files it as an **Online** line. The release check no longer asks that one kind of line for a PDF field map, because there is no PDF to map. Every PDF line still needs its map. The forms parked with the browser extension are still refused at release (W1-02, P-102 unchanged).
Why: GJ7 (Employer and LMIA) failed the 12 Dec re-score (QA-1072). CS-98b, the next row of the chain, opens an LMIA file through `createCase`, and on main that is refused because the combination has no release. G5/P-248 already counts "an online-only form" as a form line, and P-171 (3) set the Online-line precedent with IMM 5669 and IMM 5406.
What could break: (1) Release and case opening for every combination read `formsWithoutFieldMap` and `channelProblems`. The change applies only to a line whose library form is marked online-only and holds no edition. No form on main is marked that way: `draft_from` was only ever its default, and only the new route sets it. (2) The snapshot gains two keys, `online_only_filing` and `online_only_account`, and only on such a line, so every existing release keeps its fingerprint. (3) Nothing in the demo copy changes. The LMIA set-up is done through the API: in the test today, and by CS-98b next.

## What and why
* **`POST /api/library/forms/online-only`** (`api/src/form-library.ts` `addOnlineOnly`; body `OnlineOnlyBody` in `contracts/form-library.ts`):
  * Only an author may add one (the author duty), and the page must be on www.canada.ca or ircc.canada.ca.
  * It writes a library form with `draft_from = ONLINE_ONLY` and no edition, plus one audit line holding the page, quote and date.
  * A code already in the library → 409, so a form with a PDF is never made online-only here; a code deleted from the library → 409 (breaker r1). One add at a time per code (advisory lock).
  * The online system it is filed in (`account`, not paper) is stored on the form: **`gov_form_def.online_account`** (Lead 14, option A; the database refuses any other value). The quote must hold words, with no hidden or direction characters; the date must be real and not after today anywhere.
* **Attach** (`attachNow`): an online-only form is attached with no file. The "No file yet" and "Waiting for a person" refusals still apply to every other form.
* **Engine:**
  * `engine/snapshot.ts` marks the line `online_only_filing`.
  * `engine/snapshot.ts` also carries the form's system on the line as `online_only_account`.
  * `engine/channels.ts` refuses such a line unless it is filed Online ("has no PDF: it is filed only in its online system…"), and refuses it on a combination filed in another system, in none, or with no system recorded (`onlineSystemWords`, naming both systems). This is checked at release, so it covers every attach path (by hand, bulk copy, the finder) and an account changed after attaching (breaker r1/r2 Major 1). Attach says the same words early.
  * `engine/validate.ts`: the added online-only line needs the immigration expert's sign-off, and its change line names the system and quotes the page.
  * `engine/programs.ts` `formsWithoutFieldMap` skips only such a line. Release (QA-180) and Open a case (BR-8) read this one rule.
  * The engine names no form or combination (P-319); the mark is `ONLINE_ONLY_FORM` / `isOnlineOnlyForm` in the contract.
* **Data** (P-319: data, never code):
  * `samples/form-library-sample.json` gets a new key, `online_only`:
    * EMP5626, cited from canada.ca with page, quote and date;
    * the one document line, labelled **Sample** (P-248 needs one);
    * the Contact details section for the employer, Sample (BR-8: the role that files needs questions).
  * `samples/fee-table.json`: line `lmia_processing`, `per_position`, CAD 1,000, quoted from ESDC with page and date. Combination `lm.high_wage` has that one line; a per-position total is not worked out here (P-247: CS-98d works it out on the file).
* **Citations (AGENTS rule 4, P-170), read 12 Dec 2026:**
  * "Apply using LMIA Online. You need a Job Bank for employers account to use LMIA Online." (ESDC, "Hire a temporary worker through the high-wage stream", page details 2026-12-02).
  * "the LMIA application form for high-wage positions" and "You must pay $1,000 for each position requested to cover the cost of processing your LMIA application." (ESDC, high-wage program requirements, page details 2026-12-09).
  * **Sample:** neither page prints the number EMP5626. The number comes from `official-sources/esdc/README.md` (21-27 Oct 2026), and the data labels it Sample (review r1).
  * The document line and the section are Sample. No immigration expert is booked (P-541).
* Test: the CS-98r-2 block at the end of `tests/check_cs98r_lmia_rules.ts`. The old known-gap line now reads "before its set-up" and still passes. Module card: `api/src/MODULE.forms.rows/CS-98r-2.md`; the frozen lines are untouched.

## Plan
1. Duplicate check (below). 2. Library route and attach (done). 3. Engine rules and snapshot key (done). 4. Data with citations (done). 5. Test with a pass and a fail for each Done when line, plus a mutation (done). 6. Opus reviewer, plus the breaker (release rules decide whether a case opens). 7. Stage the Approve line, push this body, and the qa PR opener opens the PR.

## Done when; stop after 2 tries on any failing step (Lead 12's ruling: 2 tries)
All in `tests/check_cs98r_lmia_rules.ts` (CS-98r-2 block) on a fresh isolated copy:
* **The known gap flips:** lm.high_wage releases through submit, SME sign-off and a different approver. Its release carries EMP5626 filed Online, marked online-only, and the Sample document line.
* **The filing line removed:** with the document line only, the release is refused ("No form line yet").
* **A PDF line without a map is still refused:** an unmapped PDF form (IMM 5257) attached beside it → the release is refused and names it, never EMP5626. In the engine, a PDF line beside an online-only line is still asked for its map.
* **Filed other than Online:** the line left as a PDF upload → refused.
* **Library:** a page off canada.ca → 400; without the author duty → 403; a second add → 409; added → `ONLINE_ONLY` with no edition, and the page, quote and date in the audit line.
* **createCase** on the released lm.high_wage → **201**, pinned to that release; **Prepare makes the employer's filing**.
* **Values cite their source or say Sample:** the fee line's quote, URL and date are checked; the document line starts "Sample:".

Mutation: engine/programs.ts formsWithoutFieldMap `&& !f.online_only_filing` removed -> check_cs98r_lmia_rules.ts fails (5 CS-98r-2 lines FAIL, exit 1)

## Checks and results (on bf625bae46)
Fresh isolated copies built from this branch:
* `tests/check_cs98r_lmia_rules.ts`: 102 passed, 0 failed, exit 0 (75 on main; 27 new CS-98r-2 lines, among them from the reviews: a deleted code is not brought back, an online-only form joins only a combination filed in its own system, impossible or future dates and quotes with no words are refused, the added line needs the immigration expert's sign-off and names its system, and the release is refused once the combination is switched to the IRCC Portal after attaching, or in the engine for another system, none, or no system recorded).
* `check_forms_channels.ts` 107/107, `check_forms_w102_fix.ts` 23/23 (P-102's parked refusal holds), `check_forms_x5_library.ts` 78/78, `check_forms_f1p.ts` 18/18, `check_c113_full_trail.ts` 12/12, `check_g1_sources_api.ts` 55/55: each exit 0.
* Demo and checkpoint: `check_s7_load.ts` 23/23 and `check_c10_1_configured.ts` 48/48 (C10.1 checkpoint load, unchanged), exit 0.

Pure:
* `check_r2_fee_table.ts` 86/86, `check_b164_no_engine_keys.ts` 68/68, `check_g1_source_register.ts` 53/53, `check_bk15_fees_by_role.ts` 38/38, `check_bk8_biometrics_ages.ts` 19/19, `check_cs98a_corporate_schema.ts` 33/33: each exit 0.
* `npm run typecheck`: no new type errors (15 known, 0 new). `pr-migration-stamp.sh`: PASS (after main's newest 20261213140000). `migration-additive.py`: no, read first (the ADD CONSTRAINT CHECK, as in the 20261104100000_p319_form_role precedent). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 413, unchanged.

Walk: none by screens. API and configuration only; no screen changes, and the Forms tab shows the line as any Online line.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CS-98r-2, "release lm.high_wage", online-only form line), open PRs (none on lm.high_wage, online-only or `formsWithoutFieldMap`; read 12 Dec), main's code (`online_only`, `draft_from`, `formsWithoutFieldMap`, `lm.high_wage`) and qa/BUGS.md (QA-1072 names the gap, with no row); none.
Docs read: none (no new library API: Prisma, Nest and zod as already used in these files)
Card unchanged: no; a row file beside the forms card (`api/src/MODULE.forms.rows/CS-98r-2.md`).
Waits on (row): none named. The brief's own waits-on (CS-98a, CS-98r part 1) are on main.
On the demo: nothing changes at :4400. lm.high_wage is released only by the steps the test takes (CS-98b builds on it).
Cost: US$0 (no model call; live AI off). Context share: about 55% of this session.

## Questions
* For the tech lead: EMP5626's number is not printed on today's canada.ca pages (it comes from `official-sources/esdc/README.md`), so the sample labels it Sample (review r1). My recommendation: keep it so until the immigration expert or a Mac read of LMIA Online confirms it.
* For the tech lead: adding an online-only form takes no second person in the library. The release that adds it needs the immigration expert's sign-off (its change line says online-only, no field map, with the page's words) and a different approver. My recommendation: keep it so, as the PDF route's second-person wait is about the file's checksum, which an online-only form does not have.

## Reviews
Reviewer (Opus, fresh context, P-303) and breaker (release rules, then schema), each round on the head named:
* **Round 1 on 215b552fd4.**
  * Reviewer: Changes. The EMP5626 number is not Sample-labelled (Important); the contract comment; the line's citation. All three fixed in ce60b168db.
  * Breaker: Changes. Major 1: an author could mark any code online-only and release it with no account check. m2–m5 were dates, invisible quotes, deletion memory and the warning words. Fixed in 7c58b2d91d.
* **Round 2 on 7c58b2d91d.**
  * Reviewer and breaker: Changes. The form's system lived only in an audit line and was checked only at attach, so a bulk copy, the finder or a later account change got around it.
  * I stopped after 2 tries and asked the tech lead (#5845, comment 7652472940). Lead 14 answered option A: the column `gov_form_def.online_account`, the snapshot key `online_only_account`, and a refusal in `channelProblems` (comment 7652713160). Built in 37f9c22faf. The nits went in b50930ab0c.
* **Round 3 on 37f9c22faf: Reviewer: Approve. Breaker: Pass.**
  * The breaker applied every migration on a scratch database, ran rollback.sql with `-1`, then re-applied: all succeeded. Its own isolated run was 101/101.
  * Reviewer Nits 1–3 and Question 1, and breaker minors 1–2, are fixed in bf625bae46: plain text in title, page and quote (a soft hyphen allowed), an address of at most 300 characters, paper filing in words.
  * Breaker minor 3 is left as a note. A form added on this branch's own dev copies before the column has no system. The column never existed on main, so no shared or released data has such a row; a dev copy takes a fresh database.
* **Round 4 (diff-only, 37f9c22faf..bf625bae46): Reviewer: Approve**, with three cosmetic nits (comment order, a test form left behind, a comma), fixed in 3256e6ae5f.
* **Round 5 (diff-only, bf625bae46..3256e6ae5f): Reviewer: Approve 3256e6ae5f.** No findings. The breaker passed 37f9c22faf, and nothing it checked changed after (rounds 4–5 touched only input checks, words and the test).

Lead 14: the Lead's read follows on the head (migration read first: migration-additive.py says no because of the CHECK).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTjGLNaR1T111pyQ9D
