# Review: claude/gallant-euler-9fkx6m (WORDING-SCREENS), round 1

Head reviewed: f81b5326585ad1790c88d254b6dd6652b6ee6475, base origin/main 3bc0a01d7. The rules: root `REVIEW.md`. Not a risky PR: copy and helpers only, with no permission logic changed (the 403 status and `code` stay the same).

**4 Important, 2 Nit, 1 Pre-existing**

## What I ran
* Built an isolated worktree at the head. `npx tsx tests/check_wording_screens.ts` gave 15 passed, 0 failed. `npx tsx tests/check_ir9_plain_words.ts` gave 21 passed, 0 failed.
* `npx tsc --noEmit -p web/tsconfig.json`: clean.
* `npx tsc --noEmit -p api/tsconfig.check.json`: **10 errors, all in `api/src/platform/banner/service.ts` (TS1003/TS1005 at 24:1)**. The same file fails under tsx: `import("./api/src/platform/banner/service.ts")` gives "Transform failed … 24:7: ERROR: Expected …". This is Important 1 below.
* I fed all 148 `agent/`/`system/` key literals in `api/src` through `permissionAction`. I also fed every bracket in `api/src/finished-story.ts`, plus edge strings, through `withoutCodes`.
* I grepped `tests/`, `acceptance/`, `web/src` and the journeys for every old wording.

## Findings

### Important 1: the API does not compile (broken build, bad edit)
`api/src/platform/banner/service.ts:24`: the new `import { missingPermission } …` line went *inside* the multi-line `import {` from `./contract.ts` (line 23). The file no longer parses, and Nest imports it at start-up, so the whole API fails to boot. No API suite, journey or demo can run on this head.

The PR body says "eslint on every changed file: exit 0". That cannot be true for this file. `check_wording_screens.ts` never imports the banner service, so it stays green.

Fix: move the import above `import {` (line 23). Add `npx tsc --noEmit -p api/tsconfig.check.json` (or a tsx import of each changed api file) to the Done-when checks.

The main checkout's working tree already has this exact one-line fix, but it is uncommitted. It is not part of the commit I reviewed.

### Important 2: refusal words are broken for real keys (template grammar; the test proves nothing)
`api/src/platform/identity/permission-words.ts:12` builds the sentence as `${verb} ${thing}`. That only reads correctly when the verb is a single verb. Two of the nine call sites this PR changes produce broken sentences:
* `case-notes/service.ts:310` uses `SHARE_KEY = "agent/note:share-with-client"`. The person reads "Your role does not let you **share with client note**."
* `front-office/booking/settings/timings.ts:153` and `types.ts:214` use `agent/booking-event-type:configure-availability`. The person reads "…let you **configure availability booking event type**."

`identity/guard.ts` and `system-identity/guard.ts` serve every `@PermissionKeys` route, so the same fault reaches many more keys. Examples:
* "form approve case", "review approve case", "record decision case"
* "dsr manage compliance", "legal hold compliance"
* "online payment", "address firm", "approve change plan"
* "log call prospect", "view access log document", "manage preferences notification", "bulk task"

`check_wording_screens.ts` checks only four hand-picked keys, so these slip through.

Fix:
* Add a small word table in `permission-words.ts` for each key whose verb part is more than one word or is not a verb (e.g. `agent/note:share-with-client` → "share a note with the client").
* Add a test that walks every key literal in `api/src`. It should assert that each key is either in the table or has a one-word verb, so the generic rule reads as a sentence.
* For an unknown key, fall back to a safe "do this" rather than guessing.

### Important 3: QA-504 "Fixed (every platform 403's words)" is not true (incomplete fix; the test is too narrow)
`api/src/platform/reports/routes.ts:52,63,105` still return "Your roles include no report permission (agent/…, agent/… or agent/…)". Line 74 still returns "Exporting a report needs agent/….", in both cases with `MISSING_PERMISSION`.

That is a platform page (Reports) still showing raw keys, which is exactly what QA-504 is about. The "QA-504 fail" check only greps for the phrase `permission this needs (`, so it cannot see these.

Fix, either way:
* Route these four sites through `missingPermission` (any OR-set of keys reads "…see reports …"), and widen the fail check to any `MISSING_PERMISSION` detail holding `(agent|system)/`.
* Or mark QA-504 "in part" in the PR body and name `reports/routes.ts` under Questions (P-582).

### Important 4: QA-1116, the codes the bug names are still on screen (symptom-only fix; the test proves nothing)
`web/src/components/demo-finished-story.tsx:78` passes `s.shows` and `s.why` through `withoutCodes`, but still renders `{s.title}` raw. Every stage title in `api/src/finished-story.ts` (lines 139, 151, 217, 241, 264, 282, 308, 329) ends in a code.

The bug row's first two examples are among them: "(C9.5)" (line 139) and "(C6.1–C6.3, C6.18)" (line 151). Those exist **only** in the titles, so after this PR they still show. Yet the PR body says "the codes in brackets are gone". The QA-1116 check runs `withoutCodes` on a made-up sentence, not on the real stage text.

Fix:
* Render `withoutCodes(s.title)`. This is display only; no test matches the coded titles.
* Make the check read the real titles and shows strings from `finished-story.ts` (or a loaded story) and assert that no bracketed code is left.

### Nit 1: On/Off is applied to every true/false field (mapping too broad)
`api/src/platform/audit/firm-read/render.ts:47`: `valueWords` turns any `"true"`/`"false"` into On/Off for every change on every audit line, not only setting switches. A non-setting boolean pair would read, for example, "Deleted: Off → On". Suggestion: apply On/Off only when the line is a setting change (`detail.key` present) and use Yes/No elsewhere.

Everything else in render.ts checks out:
* The CSV (`csvCells`, line 92) still writes `r.summary` and the raw `changesOf` words, as its comment says.
* `SETTING_LINE` only matches the `settings.ts:178` sentence and keeps its trailing "(reason)".
* `SETTING_KEY` only renames a dotted field name, which reads as words in every case I found.

### Nit 2: withoutCodes can drop short real codes (regex too wide)
`web/src/runtime/plain-words.ts:6`: `CODE` matches any 1–3 capital letters followed by digits, so a bracket holding a real short code also goes ("a slip (T4)" → "a slip", "form (IMM5257)" → "form"). Nothing in today's finished-story text is hit.

What I checked is kept: "IMM 5257", "(IMM 5257)", "(CAD 100)", "(US$185)", "(2023-09)", "(09-2023)", "(5)", "QA-165 (1)". The only brackets it strips are our own codes: C/P/QA/BR/B/J/R1.67.

Suggestion: limit `CODE` to our own prefixes (`C|P|QA|BR|B|J|R|PF|OS|LR|AG|SA`) so a future official form or slip code survives.

### Pre-existing 1: front-office refusals still print the key (raw key in user words)
These lines still say "This needs the permission agent/booking:list." (or the edit key):
* `api/src/front-office/booking/feed.ts:51`
* `booking/service.ts:122`
* `booking/consult/service.ts:57`

They are outside the PR's "platform" claim. `tests/check_fo3a2_feed.ts:134` asserts the key *is* in the detail, so a later fix must update that test too. This is for a later row.

## Checks asked for
1. **Old words still matched:** none left that would now fail.
   * "This page is for the case officer" is still asserted by `check_runtime_r1c.cjs:272`, `check_bk4c_browser.cjs:84,172` and `check_qa317_sheet_browser.ts:156`, but those test `cases.tsx` and `answer-sheet.tsx`, which this PR leaves unchanged.
   * `tests/qa/check_qa_r148_bounce_seen.ts:104` now passes, as intended.
   * No test matches `firm.time_zone:`, `Usage,<code>`, `<code>{u.feature}` or "permission this needs (" any more. The web `NOT_YOURS` "…this page needs." carries no key and is unchanged.
   * `check_case_feed.ts:54-55` reads raw summaries through `firmMayRead`, not `renderLine`, so it is unaffected.
2. **Words for real keys:** wrong for multi-word verbs (Important 2). A refusal that goes through the helper never leaks a key, because the prefix and colon are always removed. Keys still leak outside the helper (Important 3, Pre-existing 1). `missingPermission([])` would read "let you ." but every caller guards on length.
3. **withoutCodes:** safe for every form code, edition and amount in `finished-story.ts`, but titles are skipped (Important 4); edge case in Nit 2.
4. **render.ts:** non-setting fields and the CSV are unchanged apart from Nit 1.
5. **Compile:** web is clean; the API fails (Important 1). The `web → api/src/platform/analytics/feature-names.ts` import has no dependencies and type-checks.

## Journey test (reviewer role)
Not run. The API at this head does not start (Important 1), so no journey can be walked on the builder's ports. **Journey score: not given (0/10 runnable).** Rerun it in round 2 once the import is fixed.

## Questions (left-out work, P-582)
* QA-1116's two release names and QA-393 (a), (b) and the rest of (c) are left open. The PR names them, and that is fine.
* The `reports/routes.ts` refusals (Important 3) and the front-office booking refusals (Pre-existing 1) need a row if they are not fixed here.

**Verdict: Block**: the head does not build (REVIEW.md §4). Fix list:
1. Banner import (Important 1)
2. Permission word table and an all-keys test (Important 2)
3. `reports/routes.ts`, or narrow the claim (Important 3)
4. `withoutCodes(s.title)` and a real-text test (Important 4)

Reviewer: Block f81b5326585ad1790c88d254b6dd6652b6ee6475

---

# Round 2 (diff only): head 17bfac6f46aa7564c6f1a92e5e0bffcfbf9ae773

Scope: only `git diff f81b532..17bfac6` (commits 807ba8dc9, c4ef42743, 1f8fd54c4, 17bfac6f4), per REVIEW.md §6.

**1 Important, 0 Nit, 0 Pre-existing**

## Round-1 findings
| Round 1 | Status at 17bfac6 | Evidence |
|---|---|---|
| Important 1 (banner import, API would not build) | **Fixed** (root cause) | `banner/service.ts:23-24` imports are in the right order. The isolated copy started and answered on :4461. |
| Important 2 (refusal words for multi-word verbs) | **Fixed** (root cause) | `VERB`/`AREA` tables in `permission-words.ts`. `check_wording_screens.ts` reads all 152 key literals, and every one has words of its own. On the copy the refusals read: "manage staff", "manage the firm's switches", "see the activity log". |
| Important 3 (reports refusals printed keys) | **Fixed** | `reports/routes.ts:52,63,74,105`, plus the booking feed (`feed.ts:51`) and consult (`consult/service.ts:57`). `booking/service.ts:122` is left as a named exception (open PR #6796), which I accept. |
| Important 4 (stage titles kept their codes) | **Fixed** (root cause) | `demo-finished-story.tsx:78` uses `withoutCodes(s.title)`. Walked live: all 8 titles show without codes. |
| Nit 1 (On/Off on every boolean) | Fixed | `render.ts` limits On/Off to setting keys, with its own fail check. |
| Nit 2 (codes regex too wide) | Fixed | The regex now matches only our own code families; "(T4)" and "(IMM5257)" are kept. |

## New in this diff

### Important 5: the new test breaks CI's type check (type error in a test; a claim the tests do not prove)
`prototype/studio/tests/check_wording_screens.ts:29` gives four `TS2322: Type 'string' is not assignable to type 'never'` errors. `(… .match(/…/g) ?? [])` types the empty array as `never[]`, so `.concat(["agent/report:view.own", …])` does not type-check.

`node product/tools/typecheck.mjs` (CI's "types" job, P-291) exits 1 and reports these as new errors that are not in `typecheck-known.txt`. Base 3bc0a01d7 has no error in this file. The PR body's "typecheck: no new errors" is therefore not true.

The run also listed two `../p2/runner.ts` errors (a missing `@anthropic-ai/sdk` and an implicit `any`). Those come from my sandbox lacking p2's packages; base shows the same, so they are not this PR's.

Fix (one line): `(grepOut([...]).match(/…/g) ?? ([] as string[]))`, or wrap the match as `[...(… ?? [])]`. Then rerun `typecheck.mjs`, which should exit 0.

## What I ran at 17bfac6
* `check_wording_screens.ts`: 20 passed, 0 failed.
* `check_ir9_plain_words.ts`: 21/21.
* With `--tsconfig api/tsconfig.json`, each on its own scratch database:

  | Suite | Result |
  |---|---|
  | `check_aud4_firm_log.ts` | 33/33 |
  | `check_pf115_registry.ts` | 26/26 |
  | `check_fo3a2_feed.ts` | 26/26 |
  | `check_pfr1_reports.ts` | 72/72 |
  | `check_pf4s_system_signin.ts` | 104/104 |
  | `check_pf116_staff_timeout.ts` | 34/34 |
* `check_pf118_business_browser.ts` (Usage table and CSV): 20/20, on its own isolated copy `rvw2b` :4462 with `PLATFORM_SYSTEM_IDENTITY=local`.
* `tsc -p web/tsconfig.json`: clean.
* `typecheck.mjs`: exit 1 (Important 5).

## Journey test (reviewer role)
Walked as a person on an isolated copy (`isolated.sh rvw2 4461`, `AI_LIVE=off PLATFORM_IDENTITY=local`; never :4400), then stopped it:
1. **Case officer, by address, /platform/team:** "Not available · Your role does not let you manage staff. Ask your firm's Owner or an Admin if you need it." No key appears. The API's 403s for the firm switch and the Activity log read in the same way.
2. **Owner turns At-risk marks off, then on; My account › Activity log:** "Setting changed: At-risk marks" with "At-risk marks: On → Off" and then "Off → On". The page shows no `case.at_risk_marks`, no true/false and no firm key. The CSV export still has the stored sentence and the raw `case.at_risk_marks: true → false`, as its comment promises.
3. **Author, Demo › Load the finished story (by screens, RESET typed):** finished, and all 8 titles read without codes ("The family case moves to release 2" …). The results keep "IMM 5257", "IMM 5476" and "IMM 5645".
4. **Console › Business › Usage:** covered by the pf118 browser suite, which passed (the features are named in words and the CSV reads "Usage,Billing").

Notes for a later row, not findings:
* One "Still waits" line still shows "(P-349 row 12b's method, samples/validated-imm5257-paper.json)". That is HELD text in `finished-story.ts`, which this diff does not touch, and the PR names QA-1116 as only partly fixed.
* "refund billing payments" (for `system/billing:refund`) reads a little stiffly.

**Journey score: 8/10.** Every screen the PR touches reads plain words and the walks finish. I took points off for the remaining decision code in one "Still waits" line and the stiff refund wording. Neither is a defect this diff adds.

**Verdict: Block (round 2; REVIEW.md §6: an Important still open after round 2 is a Block, and the tech lead decides).** Fix list:
1. `tests/check_wording_screens.ts:29`: type the empty array (`?? ([] as string[])`) so `typecheck.mjs` exits 0 (Important 5).

Everything else from round 1 is fixed. Once this one line is fixed and `typecheck.mjs` exits 0, I see nothing else blocking.

Reviewer: Block 17bfac6f46aa7564c6f1a92e5e0bffcfbf9ae773

---

# Fresh reviewer (REVIEW.md §6, after the 2-round limit): whole head f54c0e5fb8fef943fef65fa5755f0204ec1ae322

Scope: the whole diff `git diff 3bc0a01d7..f54c0e5fb` (41 files), read by a reviewer with no earlier round on this PR. Not a risky PR (§5): copy and pure helpers only. The 403 status and `code` (`MISSING_PERMISSION`) are unchanged, and no guard decides differently.

**0 Important, 2 Nit, 1 Pre-existing**

## What I ran at f54c0e5fb
* `npm run -s typecheck`: "PASS no new type errors (15 known, 0 fixed)". api: 15 known errors; web: 0.
* `npx eslint` on all 37 changed .ts/.tsx/.cjs files: exit 0.
* `npx tsx tests/check_wording_screens.ts`: 20 passed, 0 failed, exit 0.
* Each suite below ran on its own fresh isolated copy, `fr3` on :4443 (screens lane, never :4400). The copy was stopped afterwards.

  | Suite | Result |
  |---|---|
  | `check_pf118_business_browser.ts` | 20/20 |
  | `journeys/j_115.ts` | 25/25 |
  | `journeys/j_116.ts` | 57/57 |
  | `journeys/j_118.ts` | 16/16 (see note) |
  | `journeys/j_119.ts` | 26/26 |
  | `check_fo3w_booking_browser.ts` | 67/67 |
  | `check_c75_review_page_browser.cjs` | 37/37 |
  | `qa/qa_r118_business_walk.ts` | 42/42 |
  | `check_adopt19_no_access_browser.ts` | 23/23 |
  | `qa/check_qa_r148_bounce_seen.ts` | 6/8, with B2 (QA-809) passing |

  * j_118: it failed W3 and W4 only when run on the same database right after pf118. Its usage seed is `on conflict do nothing`. On a fresh copy it passes, so the failure comes from the test setup, not this PR.
  * r148: B1 and B4 are the open bugs QA-808 and QA-811, which that file reproduces on purpose.
* Old words: I searched `tests/` and `acceptance/` for:
  * the old sentences: "permission this needs (", "include no report permission", "This needs the permission", "Exporting a report needs", "is not in the shared library.", "We have sent the details" and "Firm …: setting";
  * key strings asserted inside a 403 detail;
  * any regex on "permission".

  Every suite that runs in `run-suites.sh` is updated. The only hit left is Nit 2, a qa walk that is not in CI. `check_sec1_walls_smoke.ts:77` is a mock server's own reply and asserts nothing about the API. `NOT_YOURS` ("…this page needs.") is the web's own text, carries no key and is unchanged.
* Words for real keys:
  * All 152 key literals in `api/src` go through `permissionAction` with words of their own; the test walks them.
  * The identity guard requires *all* the declared keys. For several missing keys it joins them with "or", which in the negative ("does not let you A or B") is still true.
  * Live on the copy, as the Case officer: GET /api/platform/staff gives "Your role does not let you manage staff. Ask your firm's Owner or an Admin if you need it." GET /api/platform/audit gives "…see the activity log…".
* Nothing needed is hidden:
  * The Activity log rewrite (`render.ts`) is firm-only. Its only caller is `firm-read/service.ts:152`, so dropping "Firm sample-firm:" loses nothing.
  * The "(reason)" tail of a setting line is kept. The raw key stays under Advanced and in the CSV.
  * No free-text search reads the rendered words.
  * I checked every dotted setting key in `api/src` (45). Each reads sensibly from its last part, and none collides on the Activity log, because `client_money.*` are template names, not settings.
  * `withoutCodes` strips only our own code families. The change-set R4 line is the one place where something is lost (Nit 1).

## Findings

### Nit 1: the R4 refusal no longer says which item it means (identifier lost with the key)
`engine/change-set.ts:257` now reads "This field is not in the shared library: choose one from the library's list." Before, it named `it.key`. `web/src/ChangePreview.tsx:60` renders only `p.message` and not `p.item`. So when a change has several items and one has an unknown key, the person cannot tell which item is wrong.

The wording is the one QA-169's own row suggests, so this is a Nit and not a breach of rule 100.

Fix: name the item's position (for example, "Change 2: this field …") or the item's name when it has one, or render `p.item` in `ChangePreview`.

### Nit 2: a qa walk still expects the old refusal words (test left on old words)
`tests/qa/check_r16_walk.ts:69` W4 tests `/not allowed|permission|can't|cannot/i` against the Team refusal. The page now reads "Your role does not let you manage staff…", which matches none of them, so W4 would fail.

Today the walk stops earlier, at W3's sign-in (`getByLabel(/Work email/i)` times out, line 58, which this diff does not touch). It is also not a `run-suites.sh` suite. So nothing fails now.

Fix: add `does not let you` to the regex.

### Pre-existing 1: other change-set R4 lines still print raw keys (raw key in user words)
These lines in `engine/change-set.ts` still show raw keys:
* line 174: "The condition reads ${k}, which is not in the library"
* line 253: "The key ${it.key} is already taken"
* line 264: "${it.into} is not an active field"

This is the same class as QA-169, in lines this diff does not change. They need a later row. `front-office/booking/service.ts:122` is already named and held by #6796.

## Journey test (reviewer role, `.claude/skills/journey-test`)
Walked on the isolated copy `fr3` on :4443 through a headless Playwright browser, by what a person sees.

Journeys:
1. **Case officer types /platform/team, at 400 px and 1440 px.**
   * The page shows "Not available · Your role does not let you manage staff. Ask your firm's Owner or an Admin if you need it."
   * No key appears and there is no sideways scroll. It loaded in about 1.0–1.2 s.
   * The screenshot is in the scratchpad.
2. **Case officer opens /platform/activity-log and /platform/reports.**
   * The Activity log shows its own words ("You do not have access to the activity log. Ask your firm's Owner…").
   * Reports loads the officer's own dashboard.
   * The API's 403s read in words, and the status and code are unchanged.
3. **Owner reads the Activity log, Console Usage and CSV, the finished story, the booking confirmation and the client on the Review page.** These were walked by the scripted suites above, each passing on a fresh copy:
   * j_118 and pf118: Usage shows "Portal" and "Invite a staff member", and the CSV has "Usage,Portal,9".
   * fo3w: "We will email the details to …".
   * c75: "This page is for the firm's staff".
   * QA-870's On/Off lines: `check_wording_screens.ts`. The round-2 live walk confirmed them.

Score:

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | |
| Next step obvious | 1 | The refusal names who to ask. |
| Plain words | ½ | One HELD "Still waits" bracket in `finished-story.ts` (#6765). Nit 1. |
| Feedback and state | 1 | |
| Correct data | 1 | 403 and its code unchanged; audit lines unchanged. |
| Error recovery | ½ | The refusal says whom to ask but offers no link or next action. |
| Accessibility and screen sizes | 1 | axe clean in pf118, j_115 to j_119 and adopt19; 400 px with no sideways scroll. |
| Speed | 1 | Under 1.2 s. |
| Visual quality | 1 | |
| Trust and sources | 1 | The Sample banner is shown; there is no AI on these screens. |

**Journey score: 9/10. Pass.**

Not tested: a real screen reader, and an intended user's unaided walk (D17/D20, which stay with the founder).

## Questions (left-out work, P-582)
* These are already named in the PR body: QA-393 (a), (b) and the rest of (c); QA-1116's release names; `booking/service.ts:122`.
* New: the change-set R4 lines in Pre-existing 1 need a row.

**Verdict: Approve.** No Important is open. Nit 1, Nit 2 and Pre-existing 1 can go to a later row.

Fresh reviewer: Approve f54c0e5fb8fef943fef65fa5755f0204ec1ae322

---

# Fresh reviewer (diff-only, re-stage): f54c0e5fb8fef943fef65fa5755f0204ec1ae322..36c046db46d3964d759c6b5d1b435ea67c13769a

Scope: only this diff (REVIEW.md §4). It changes 2 files, both records: `qa/reviews/claude-gallant-euler-9fkx6m.pr-body.md` (+7 −1) and this file (+115). No app code, test, tool or gate file changed. Not a risky PR (§5).

**1 Important, 2 Nit, 0 Pre-existing**

## What I checked
* `git diff --stat`: 2 files, both under `product/qa/reviews/`.
* `pr-body-check.py --body … --title "<the body's Title: line>"`: PASS, exit 0. It checks the "Completes:" line, that no personal name appears, and the STANDARDS §1 line.
* The round lines are true. "Fresh reviewer round 1 on f54c0e5 (whole head): Approve, 0 Important; journey 9/10" matches the section above. The section's Nit 1, Nit 2 and Pre-existing 1 are carried into the row as stated. "After it, only records changed" matches this diff.
* No person is named; the row uses roles only (Client A, the case officer, the Owner, an Admin). It invents no value: the provinces and territories are names, not immigration values.
* The row's text against `qa/BUGS.md`:
  * QA-393 (a) and (b): match.
  * QA-523: matches.
  * QA-1116: matches the release names; the bracket comes from the round-2 note.
  * QA-1143: matches.
* The PRs named in "Waits on" and the files they hold (from `gh api …/pulls/<n>/files`):
  * #6765: `finished-story.ts`.
  * #6883: `answer-sheet.tsx`, `case-decision.tsx`, `cases.tsx` and `representative-review.tsx`.
  * #6885: `cases.tsx`.
  * #6921: `representative-review.tsx`.
  * #6938: `engine/runtime/case.ts`.
  * #6833: none of them.

## Findings
### Important 1: the new row drops the rest of QA-393 (c), so that open bug has no row (record not true to the bugs it names)
The problem is in `pr-body.md:77` (the WORDING-SCREENS-2 row). The row takes QA-393 (a) and (b) only. Three places say the rest of (c) is still to do:
* this body's own table, `pr-body.md:31`: "(c) on the case page and answer sheet … left open";
* the old recommendation, kept at `:80`: "taking QA-393 (a, b, the rest of c)";
* the earlier fresh review's Questions: "the rest of (c)".

The bug is still on main:
* `web/src/runtime/answer-sheet.tsx:63`: "This page is for the case officer";
* `web/src/runtime/cases.tsx:428`: the same words.

None of the open PRs names QA-393. Once the Lead copies the row into BACKLOG, nothing owns (c).

This is the symptom of a lost item; the root cause is that the row was written from the brief's list, not from the table at `:31`.

Fix: add **QA-393 (c)** to the row: "the case page and answer sheet, opened by Client A, read 'This page is for the firm's staff' (the representative of record works the case too)". Its files, `answer-sheet.tsx` and `cases.tsx`, are already in Touches.

### Nit 1: the row's Touches leaves out where QA-393 (a)'s words come from
"No such case." is the API's detail, from `api/src/review-runs.ts:42`. The web's `representative-review.tsx:120` only shows that message.

Fix: add `api/src/review-runs.ts` to Touches.

### Nit 2: "Waits on" names #6833, which holds none of the row's files
#6833 changes:
* `checklist.tsx`, `employer.tsx`, `filing-changes.tsx` and `release-update.tsx`;
* `help-tip.tsx`;
* `engine/runtime/filings.ts` and `readiness.ts`.

None of these are in the row's Touches, so waiting on #6833 only delays the row.

Fix: drop #6833 from "Waits on" (in the row and in the answered Question), or say why the row waits on it.

**Verdict: Changes.** Important 1 is open, and its fix is one clause in the row. Fixing it is a records-only push, and that push gets a diff-only review (P-293).

Fresh reviewer: Changes 36c046db46d3964d759c6b5d1b435ea67c13769a
