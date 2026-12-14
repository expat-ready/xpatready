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
