# IR-9 (Plain words pass, screens lane) — review round 1

Reviewed: branch `claude/screens-ir9-plain-words`, head `741fadc67d2e06e9d18cd2d8adc4fb079ff9a767`, diff `git diff origin/main...HEAD` only
(21 files). A wording PR, not a new screen: no breaker, no live AI, US$0, no priced button pressed. Reviewer: fresh context, did not build it.

**3 Important, 2 Nit, 0 Pre-existing**

Verdict (screen-review terms): Ship after fixes.

## What holds
* `npx tsx tests/check_ir9_plain_words.ts` (studio folder): 14 passed, 0 failed, run here.
* No user-visible "Expat Ready" left in `web/` (grep of `web/`, node_modules and dist excluded: none). The three pinned tests
  (`check_bk4a_browser.cjs`, `check_fo3s5_calendar_browser.ts`, `j_43.ts`) are updated. `tests/check_fo3s4_calendar_sync.ts:157-202`
  still says "Expat Ready" in check names only (no assertion on screen text): not a finding.
* `versionWords` (`web/src/modules/platform/terms/contract.ts:24-31`): right. Accepts `sample-YYYY-MM-DD` and `YYYY-MM-DD`, rejects
  an impossible date (round trip on day and month), falls back to the stored text, and an empty version still reads "not named" in
  `terms-gate.tsx:96`. Stored version unchanged.
* `plainSummary`'s case-id rule (`render.ts:49-50`) matches every server sentence shape: `short(id)` and `id.slice(0, 8)` are
  8 lowercase hex characters (UUID ids). "On case", "of case", "linked case" all read naturally ("On a case", "of a case"). "case officer"
  and "a case 12 days old" are kept. `changesOf` is unchanged, so `check_aud4_firm_log.ts` DW7 ("firm.time_zone: …",
  "windows: [1] → (none)") still holds. No test pins a firm-log sentence with a case id or a camelCase field.
* Forbidden paths: none touched (no person-link, case-firm-door, prisma, deploy, check_pf120_*, platform/identity).
  **Billing file:** `web/src/modules/platform/saas/billing-contract.ts:34` changes only the Trial pill's tooltip text. No amount, no
  plan, no Stripe call, and the path is not in a gated rule of `.claude/approvals.yml`. I do not count it as a billing/Stripe file:
  **keep it**. Reverting it would leave "Expat Ready" on the billing screen and fail the row's own scan.

## Findings
1. **Important: existing test now fails** (bug class: broken existing check, suites not run).
   `tests/check_c76_ready_browser.ts:85-87` requires each open line's `[data-words]` text to equal the server's `words` exactly. Now
   `readiness.tsx:262` shows `plainWords(l.words)`, which drops "CRITICAL: ". At the test's first `same("… (not ready)")` step
   (line 98), the representative's review is not done, so a CRITICAL line is open (`engine/runtime/readiness.ts:247`). The
   comparison fails. The PR body still has `RESULT_SUITES` / `RESULT_GRAPH` / `RESULT_ANY` / `RESULT_WALK` placeholders, so
   the changed-suite run that would have caught this was not done.
   Fix: in c76, compare against `server.map(plainWords)` and check that a `[data-severity="critical"]` line shows the "Must fix" pill.
   Then run `run-suites.sh --changed origin/main..HEAD` and fill in the four results.
2. **Important: the "must fix" mark is gone from passed and refused lines** (bug class: information lost; judgement rule 100,
   "fewer words never cut detail"). `readiness.tsx:209` (Passed with a reason list) and `readiness.tsx:130` (the refusal notice's
   lines) now strip "CRITICAL: " but add no tag. A passed critical warning now reads the same as a passed plain warning. Before this
   PR it said CRITICAL. The PR body says a passed one reads "(Must fix)", but that is true only of the audit summary, not this list.
   Fix: where `severity === "critical"`, show the same "Must fix" pill in the passed list and add a "Must fix: " prefix to the
   refusal lines (one helper, e.g. `lineWords(l)`). Add a check to `check_ir9_plain_words.ts`.
3. **Important: the CSV export now loses detail** (bug class: export data loss). `csvCells` (`render.ts:81`) reuses the rendered line
   (`render.ts:76`), so the export's "What" and "Changes" columns change too:
   (a) Times are cut to the minute, so two different times read the same: `plainChange` of `sentAt` 18:17:59.999Z → 18:17:01Z gives
   "Sent at: 6 Dec 2026, 18:17 UTC → 6 Dec 2026, 18:17 UTC" (run here). The screen line has the same problem.
   (b) The case short id is removed. For a line whose `case_id` is null (`caseIdOf` gives none for an ambiguous prefix, a non-case
   entity or a non-UUID workspace, `api/src/core.ts:155-160`), the export then names no case anywhere. The PR body says "the case
   stays in … the export's Case column", which is not true for those lines.
   Both contradict the export's own promise "Names and changes in full; times in UTC" (`web/src/modules/platform/audit/contract.ts:46`).
   Fix: build the CSV from the stored summary and the unrendered `changesOf(r.detail)` words, so plain words are for the screen only.
   In `valueWords` keep seconds (e.g. `18:17:59 UTC`), or at least when `from` and `to` differ below the minute. Add a check for both.
4. **Nit: the case-id rule is narrower than the reader it mirrors** (bug class: regex drift). `render.ts:49` is case-sensitive and
   needs one space. `case-feed.ts:58` (`NAMED = /\bcase[\s -]+([0-9a-f]{8})\b/i`) also reads "Case a85ee27a" and "case-a85ee27a"
   (both kept as is, run here). Fix: use the same shape with `/gi`.
5. **Nit: capital-letter runs split letter by letter** (bug class: word split). `render.ts:37-38` turns `caseID` into "Case i d"
   (run here). Fix: treat a run of capitals as one word (`/[A-Z]+(?![a-z])|[A-Z]/g`).

## Questions for the tech lead (left-out work, REVIEW.md §1)
* Activity-log sentences still name other ids: "Copy 1a2b3c4d of IMM5257" (`fill-case.ts:425`) and "for person ab12cd34"
  (`assessments.ts:191`). Not case ids, so outside the row. Recommended: an X-row if the IR walk flags them.
* A case's own history (not the firm Activity log) may still show "on case a85ee27a", as the PR body's Question 2 says. Recommended: same.

## Journey test
Not walked; no score this round. The brief scopes this round to the diff only (wording PR, no breaker). No isolated copy was
running on the screens ports (4440–4449), and :4400 is never used. There is no journey-test report file for that reason. If the Lead
wants the one journey score for this check, it needs a walk on an isolated copy: sign up, Ready to file with a critical line passed,
and the Activity log with export.

## What I could not check
The browser suites, including c76, were not run here (no isolated copy). Finding 1 comes from reading the code: the test, the
engine's critical line, and the new render. D1–D20 and BIC-01–BIC-20 scorecard: not applicable to a wording pass. No screenshots taken.

Reviewer: Changes 741fadc67d2e06e9d18cd2d8adc4fb079ff9a767
