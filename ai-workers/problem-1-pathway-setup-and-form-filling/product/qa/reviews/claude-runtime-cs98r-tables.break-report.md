# Break report: CS-98r, the LMIA rule tables (PR #6003, head bc8583ab952b620dc0f6c2ca78b83ed5e80c38b7)

Breaker, 8 Dec 2026. Isolated copy `brk_cs98r` on :4439 (database `xr_studio_brk_cs98r`), started and stopped in each command; demo reset + load first; live AI off, US$0. Driven through the API (`x-actor`: user-A author, user-B approver, user-C expert, user-O case officer, user-Q client) and psql. Probe scripts: `/tmp/claude-0/s/896067043790/scratchpad/probe.mjs`, `probe2.mjs`, `probe3.mjs` (logs `run1.log` to `run3.log` beside them).
Note: at 11:04:50 UTC another session began editing the shared working tree (uncommitted "review I-1/I-2" changes to `contracts/`, `api/src/library-corporate-rules.ts`, `library-changes.ts`, `engine/corporate-rules.ts`). All three runs' servers had booted before that, and the results match head bc8583ab (for example, the cross-set overlap was still accepted). Everything below is about the head, not those edits.
Fixture limit: only `wp.family` can be released on the demo. `lm.high_wage`, `fs.outside` and `sp.student` are refused with "Nothing to release yet: no form is set up".

## Blocker
None.

## Major
**M1. Two rule files can make two rows current on the same day for one province and one combination. A release carries both, and `ruleAt` picks whichever file's key sorts first (BR-5, the brief's second attack).**
`ruleProblems` (`contracts/library-corporate-rules.ts:70`) looks for overlaps only inside one file, and `propose` (`api/src/library-corporate-rules.ts:79-99`) never compares against other stored sets.
- Steps: `POST /api/library/corporate-rules` as user-A with `{rules:{key:"brk.old", wage_thresholds:[{applies_to:["wp.family"], effective_from:"2026-01-01", region:"ON", hourly_cents:1000, currency:"CAD", source_ref:{url,page,quote,date}}]}, reason}`, then approve it as user-B. Do the same with `key:"brk.a_new"` and `hourly_cents:2000`.
- Result: both requests returned 201. The draft of wp.family carries two `corporate_rules` sets, each with an ON row current on 2026-06-01. Review lists both sets with no warning.
- `ruleAt(snapshot.corporate_rules, "wage_thresholds", r => r.region==="ON", "2026-06-01")` returned **2000**, from `brk.a_new`, only because it sorts first by key (`engine/corporate-rules.ts:219` returns the first match). In run 1, four sets (brk.r2 1234, brk.race 1, brk.x_a 1111, brk.x_b 2222) all went out in **one released snapshot** of wp.family (`config_release.snapshot->'corporate_rules'` holds 4 keys), and `ruleAt` on that release returned 1234.
- Effect: a case's wage check can read a threshold that is not the current one, and which value it reads depends on what the files are named.

**M2. An approved import cannot be withdrawn. It holds its key until a release of a named combination carries it, so the shipped Sample file locks `corporate_rules.lmia` with no way out.**
- Steps: propose `samples/lmia-rules.json` (201) and approve it as user-B (201). It names only `lm.high_wage`, and releasing that combination is refused ("Nothing to release yet", 409, as the PR body says).
- Then propose the same file with ON cited (`hourly_cents:4000`, with source): **409 RULES_AWAIT_RELEASE**, "waits for a release of lm.high_wage".
- Then `POST /api/library/changes/<id>/withdraw` on the approved import: **409** "Only a new shared field … is withdrawn". `withdrawChange` in `api/src/library-changes.ts` has a `GRID_KIND && APPROVED` branch for score grids but none for `RULES_KIND`. The `held` path (`api/src/library-corporate-rules.ts:87-91`) frees the key only when every named combination is retired.
- Effect: AG17-EVm's cited values (the follow-up the PR names) cannot reach the library under this key unless someone retires `lm.high_wage` or releases it first. The same lock hits any key whose import was approved by mistake (shown with `brk.race`, `brk.s1` and `brk.s2`).

## Minor
- **m1. Codes that differ only in letter case count as different rules.** One file with wage-threshold regions `ON`, `on` and `On` for wp.family on the same dates was accepted (201), and so were REGION list entries `ON` and `on`. `CODE` at `contracts/…:22` allows any case, and `IDENTITY` at `:49` compares exactly, so BR-5's "one row current" holds only for an exact spelling.
- **m2. Two kinds of citation URL that look official are accepted**, by both the contract (`:17`) and `corp_rule_cited`: `https://canada.ca@evil.example/x` (201; the page is on evil.example while the text shows canada.ca) and `https://localhost.:1/x` (201).
- **m3. A quote of `"x"` or `"..."` is accepted as the official sentence (201).** "Visible words" only means "not invisible"; nothing checks for a letter or a minimum length.
- **m4. A rule that can never be met is accepted:** `advertising` with `min_consecutive_days:90` and `window_days:10` (201). Also accepted: validity `length:100000 MONTHS` and `reminder_days:[5,5,99999]`, a repeated lead time and one longer than the validity.
- **m5. Approval does not check the combinations again.** Propose `brk.ret2` naming `sp.student`, set `combination.retired_at=now()` on sp.student, then approve: 201, the rows are written, and the change stays APPROVED. `recheck` (`api/src/library-corporate-rules.ts:104-110`) checks only the file and the hash. Proposing against an already retired combination is refused correctly (400 RULES_COMBINATION).
- **m6. A large import blocks the server.** A 10,000-row `reference_lists` file took 6.3 s to propose, and a `GET /api/session` sent meanwhile waited 5.9 s. A file of 5,000 prevailing wages plus 10,000 list entries (2.9 MB) took 7.1 s to propose and 17.1 s to approve (the transaction cap is 30 s). Cause: the O(n²) `findIndex` at `contracts/…:70`, which runs on the event loop at both propose and approve. The schema allows up to 20,800 rows. STANDARDS §9's budgets are for sample data, hence Minor.
- **m7. A stored row edited underneath the import goes unnoticed.** `xr_app` alone is refused (permission denied), but `set role xr_staff_bypass; update corp_rule_wage_threshold set hourly_cents=9999 where set_id=(select id from corp_rule_set where key='brk.x_a')` succeeds: `pg_has_role('xr_app','xr_staff_bypass','MEMBER')` is true, which is the platform's asBypass design. After the edit, `import_sha256` is unchanged (60f6c9bed982), no audit line is written, and the next wp.family release published 9999 under the approved file's sha256. `rulesUnchanged` compares only the set's hash, never its rows. The database checks still apply to such an edit.

## What held
- **Citations.** Refused with 400: a URL with no quote (the brief's first attack) and an empty quote; `javascript:` and `http:` URLs; quotes of combining marks only, ZWJ/word-joiner only, Braille blanks or tag characters; a page of Hangul fillers only; a date after today (2027-01-15); 2026-02-31; 1999-12-31; `none_published` together with a `url`; a blank or combining-only reason; lower-case `"sample"`; `source_ref:null`; `{url,quote,date,sample:true}`; NUL and lone surrogates. A citation dated tomorrow is accepted by the stated one-day grace.
- **Values.** Refused with 400: cents over 100,000,000, negative or fractional; `cap_share_percent` 100.01, -1 or 12.345; a refusal-to-process entry with a cap; `effective_to` before or equal to `effective_from`; ONE_OF without a kind; a file with no rows; a combination named twice in one `applies_to`. Non-English labels and notes are stored as sent. A `__proto__` flag is harmless.
- **Duplicates inside one file.** Refused with 400: overlapping ON thresholds (the brief's second attack within one file), a repeated REGION/ON list code, and two validity rows. Adjacent rows (`effective_to` equal to the next row's `effective_from`) are accepted, consistent with `ruleAt`'s exclusive end.
- **Combinations.** `WP.FAMILY` and `lm.nowhere` are refused with 400 RULES_COMBINATION, and ` wp.family` with 400.
- **Roles.**
  - Proposing as user-C, user-B, user-O or user-Q is refused with 403. No header or an unknown actor gets 401.
  - user-O and user-Q get 403 on the GET list and on the published config.
  - The proposer approving their own import gets 403, and user-O approving gets 403.
  - user-B withdrawing someone else's waiting import gets 403.
- **Lifecycle.**
  - A waiting import withdrawn by its proposer writes no rows, and the key can be proposed again.
  - A returned import cannot be approved (409), and a new proposal after it gets 201.
  - Approving after a withdraw gets 409.
- **Races.** Three concurrent proposals for one key: one 201 and two 409. A concurrent approve, approve and withdraw: one 201 and two 409, with one set of rows and one approval audit line.
- **Second import.** While an import is approved, a second one gets 409. A release whose submitted snapshot predates a newly approved import is refused ("The draft changed after it was submitted").
- **Write wall.** `xr_app` cannot insert, update, delete or truncate (permission denied).
- **Fingerprints (the brief's third attack, at draft level).** After an import that names only lm.high_wage, wp.family's draft sha256 is unchanged (ada531612efa), with no `corporate_rules` key. sp.student's draft is unchanged after an import that names only wp.family. Comparing a release of an unnamed combination could not be done because only wp.family releases on the fixture.
- **Published view and pinned case.** Proven by the PR's DW3; not re-run here.

Breaker: Changes bc8583ab952b620dc0f6c2ca78b83ed5e80c38b7

## Round 2 (head f6fcd51c5576c37170b6b59d9d13bf4cee612634)
Read only `git diff bc8583ab..f6fcd51c`. Fresh copy `brk_cs98r` on :4439, started and stopped in one command, demo reset + load. Script: `/tmp/claude-0/s/896067043790/scratchpad/probe4.mjs`, log `run4.log`.

**Major**
- **R2-M1. Withdrawing an approved import puts back the rules it replaced without the cross-file check, so BR-5's clash returns, gets released, and `ruleAt` throws on that release.**
  - Code: `withdrawApprovedCorporateRules` (`api/src/library-corporate-rules.ts`, the new function) calls `writeRules(tx, m.before, …)` and never runs `otherSetProblems`.
  - Step 1: `brk.k` v1 (QC 500 from 2026-01-01, open-ended, wp.family) is approved and released.
  - Step 2: `brk.k` v2 (QC 500 until 2026-03-01) is approved.
  - Step 3: `brk.l` (QC 600 from 2026-03-01) is proposed and approved, 201 each. It only touches v2's range, so that is right.
  - Step 4: user-A withdraws v2 with `POST /api/library/changes/<v2>/withdraw {note}`, which answers 201. The stored rows are now `brk.k` QC 500 from 2026-01-01 open-ended and `brk.l` QC 600 from 2026-03-01: two current rows for 2026-06-01.
  - Result: `ruleAt(draft.corporate_rules, "wage_thresholds", r => r.region==="QC", "2026-06-01")` throws "Two wage_thresholds rows are current…". The next wp.family release was still approved (201, carrying `brk.k` and `brk.l`). A case then opened on it (201) is pinned to a release whose wage check can only throw. Nothing at release time (`rulesUnchanged`) checks across files.

**Minor**
- **R2-m1. Two approvals at the same moment of two clashing files both write.**
  - Steps: propose `brk.race_a` (YT 1 cent) and `brk.race_b` (YT 2 cents), both for wp.family from 2026-01-01; both get 201. Then approve both at once with `Promise.all`.
  - Result: both return 201 and both sets are stored and APPROVED. Each approval locks only its own key (`lockKey(f.key)`), so neither sees the other's uncommitted rows.
  - Done one after the other, the second approval is refused (409, "no longer passes the rule checks"; the change stays WAITING), which is right.
  - It is Minor only because it needs exact timing. The effect is R2-M1's: a release that carries both rows and a `ruleAt` that throws.
  - A cross-file check under one lock for all rule files, at approval, withdraw and release, would close both R2-M1 and R2-m1.

**Held (round 2)**
- **M1 re-run.** These are refused with 400 RULES_INVALID, naming "brk.old"'s row:
  - a second file with ON on the same day for wp.family;
  - the same file with region `on` (only the letter case differs);
  - a range overlapping by one day (from 2026-06-30 against a row ending 2026-07-01).

  These are accepted, as they should be:
  - a range that only touches (from 2026-07-01 against a row ending 2026-07-01), where `ruleAt` gives 1000 on 06-30 and 3000 on 07-01;
  - `On` for lm.high_wage (another combination).
- **Same key.** A file replacing its own key is not compared with itself. Before a release, it is held with 409 RULES_AWAIT_RELEASE, whose message now names the withdraw.
- **M2 re-run.** The proposer withdraws an approved import (201); a new import of the key then gets 201.
  - A first import that is withdrawn removes its set (0 rows).
  - user-B withdrawing is refused (403), and a zero-width-only reason is refused (400).
  - Another author cannot withdraw because of `proposedBy` (`library-changes.ts:296`); user-A is the demo's only author.
- **Withdraw after a release.** A RELEASED import gets 409. Forcing its status back to APPROVED in SQL still gets 409 "wp.family's release already carries these rules".
- **Withdraw after the stored set changed.** With `import_sha256` tampered in SQL, the withdraw gets 409 "changed in the library after this import was approved".
- **Release and withdraw racing.**
  - A release approve racing two withdraws: the release is refused (409 RULES_CHANGED) and one withdraw succeeds (201). The other withdraw gets 409 "already withdrawn".
  - The set is removed, and the release published before it is untouched.
- **Restored fingerprint.** After withdrawing `brk.n` v2, the set's sha256 equals v1's. wp.family's draft sha256 equals both its released sha256 and the draft before v2 (true, true, true). Re-proposing v1 then gets 409 "already in the library exactly". There is one `withdrawn` audit line per withdraw.
- **URLs (m2).** `https://canada.ca@evil.example/x`, `:443`, `a..ca` and a URL with a space get 400. `https://www.canada.ca/en/x.html` and `https://canada.ca` get 201. (`https://-a.ca/x` is accepted; trivial.)
- **m3 and m7.** Answered in the PR body; not re-attacked.

Breaker: Changes f6fcd51c5576c37170b6b59d9d13bf4cee612634
