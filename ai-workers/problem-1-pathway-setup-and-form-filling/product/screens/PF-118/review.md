# Review: PF-118 part 3, our console's Analytics page (R1.118, platform analytics: Business, Usage, audited CSV)

Reviewed commit `b1586ab40ff682b37dd6c2fa3dd607c3cc2491b4` (`git diff origin/main...b1586ab40`), round 1. Part 1's review that stood in
this file is in git history. **Risky PR** (a permission key and a migration: REVIEW.md §5), so each Important is fixed or resolved with a
one-line reason before Approve. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran (my own isolated copies, never :4400; live AI off, US$0)
* `check_pf118_business_browser.ts 4493 xr_studio_rv118` with `JOURNEY_STRICT=1`: **18/18**.
* `journeys/j_118.ts rv118b 4494` on a fresh copy, `JOURNEY_STRICT=1`: **16/16**. (Run on the copy the browser check had already
  filled it gives 14/16, W3 and W4: it needs a fresh copy, as its header says. Not a finding.)
* Break-it probes on 4494: HEAD on the CSV → 405, no line; `?from=…&firm=x` on the read is ignored (200, same numbers); the CSV body
  (counts only, no name or email, no money); the audit row read from `audit_event` (below); 400 px and 512 px (1024 at 200 %) and
  1440 px: no sideways scroll; screenshots of Business, Usage and Firms at 1440 (scratchpad, not committed).

## Findings

**I1 Important: the download's audit line does not say which file (SA-9-17, "audited (who, when, which file)").** Bug class:
*incomplete audit record; test proves nothing.* The row written for a download is, read from the database on my copy:
`{"route": "/api/system/analytics/export", "scope": "the Business numbers CSV, counts across firms only", "method": "GET"}` with
entity key the route. It names who (actor) and when, but not the file `business-numbers-<day>.csv` nor its night.
* `api/src/platform/analytics/routes.ts:11` says the line is "naming the staff member, the route and the file": it does not.
* `tests/check_pf118_business_browser.ts:131` and `tests/journeys/j_118.ts` W4 call "the route and scope" "which file"; the check passes
  with no file in the line, so it would not fail if the file were never recorded.
* Design choice (1) argues the file is deterministic per route + night. The night is not in the line either: rebuilding it means
  joining the line's time to the snapshot run table's finish times (`as_of` is the cut-off, not the write time), and a download in the
  minutes the 03:17 job is writing can be either night. An audit reader of the platform trail cannot answer "which file" from it.
* **Fix:** carry the file name in the line's detail. The access interceptor already takes per-request notes (`audit/access/tracker.ts`,
  `noteFirmsRead`); a matching `noteFileSent(name)` read in `audit/access/lines.ts:179-181` for `reads-across` (added as
  `detail.file`, and to the summary) keeps AUD-3c's fixed action/entity pair and stays fail-closed. `BusinessNumbers.csv()` notes
  `csvName(a.day)`. B3 and W4 then assert `detail->>'file' = 'business-numbers-<THIS>.csv'`, and the comment at routes.ts:11 is true.
  If the tech lead rules the time-join is enough, resolve with that one line and correct routes.ts:11 and the two tests' wording.

**N1 Nit: the CSV is not quite "the page's numbers"** (`routes.ts:71-72`). Bug class: *export differs from screen.* It writes the
metric codes (`firms.trial`, `module.cases_opened`) where the page shows plain labels, and leaves out "Share converted", which the page
shows (choice (3): the share is worked out on the page, never stored, which is right). Fix: write each row's page label (move
`GROUPS` labels to a shared list both read) and add the share row computed the same way as `share()` in `business-page.tsx`.

**N2 Nit: requirement codes in a user-facing tooltip** (`web/src/modules/system/contract.ts:38`, `COPY.demoTitle`: "…(PF-118,
SA-9-23)."). Bug class: *jargon in UI* (judgement rule 99, business language). Fix: "A demo firm: left out of every Business number."

## Design choices judged
1. Audit via `@ReadsAcrossFirms`' cross_tenant.access line: the right hook (written after the handler succeeds and before the file is
   sent; a 409 "No numbers yet", a 403 or a HEAD writes none, checked). Its gap is I1 only. The page read as `@NoFirmData`: sound, it
   reads only the snapshot (counts, no firm's records).
2. "Last month" = newest night before this month's first day; "this month" = newest night: correct with part 2's rows (the run on day D
   writes day D−1, cut at midnight Toronto), so on the 1st the page still shows the closing month as "this month" with the month
   before as last; a failed last night falls back to the night before and the page says its own "as of" (`business-page.tsx:76`).
3. Share computed on the page, never stored: right (no stored ratio, no money); see N1 for the CSV.

## Done when (Part 3), each line
* Holder sees Business (this month, last month, "Numbers as of") and Usage ranked: B1, B2, W2, W3. Met.
* CSV with counts only and one audit line: B3, W4. Met for count; "which file" not met (I1).
* Staff without the key gets 403 on the read and the CSV: B4, W5 (Admin, Support, Billing operations). Met.
* Keyboard only, axe-core clean at 1024 and 1440: B6, W6. Met.
* Key on the Platform Owner only, Sample (Lead 16 on #4500): migration + `check_pf4s_system_signin.ts:327`. Met; rollback removes it.
* Demo badge on our firms list: B5. Met (no firm page on main: see Questions).

## D1–D20 (staff console page; D17 and D20 simulated only)
D1 requirement fit: Partly (I1). D2 data integrity: Met (read-only; insert-only snapshot; one day read consistently). D3 reuse: Met
(METRICS from part 2, shared `momentWords`, `Table`, `Pill`). D4 rule integrity: N/A. D5 stability: Met (reload keeps `?tab=`, Back
returns, double click guarded by `busy`, session end mid-download saves nothing). D6 freshness: Met ("Numbers as of", last month's
own "as of"). D7 AI trust: N/A. D8 orientation: Met (crumb, menu "Analytics"). D9 flow: Met (W7 to Integrations). D10 language:
Partly (N2; Usage shows raw feature codes, see Questions). D11 feedback: Met (loading, retry, 409 words, download said in a live
region). D12 visual: Met (screenshots). D13 accessibility: Met (axe 0 at 1024/1440, 400 px and 200 % no sideways scroll, tabs with
arrows). D14 team look: Met (console frame). D15 speed: Met (strict mode, no budget breach). D16 testability: Partly (I1's test).
D17, D20: simulated only. D18 provenance: Partly (I1). D19 closure: Met.

**BIC-01–BIC-20 (EXPERIENCE.md §6):** N/A, a staff console page, not a case-side screen.

## Questions (left-out work for the Lead's X-row or register, P-582)
* SA-2-40's badge "on the firm detail": there is no firm page on main; this PR shows it on the list only. Needs a row when a firm page lands.
* Usage rows show feature codes (`portal`, `billing`) in monospace: no plan-gated feature list or plain names exist yet (part 2's
  question; `analytics/usage.ts` has no caller). Plain names go with that list.
* Graph step (P-86): not run, as `graph.mjs` rewrites `qa/GRAPH.md` and this review may write only its own files.

## Not checked
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); Safari/Firefox.

Journey test: `journey-test-reviewer-2026-12-05.md`, **9/10, pass**.

**Verdict: Block** (REVIEW.md: Changes, an open Important with a clear fix). To fix: I1 (or its one-line resolution by the tech lead).

Reviewer: Changes b1586ab40ff682b37dd6c2fa3dd607c3cc2491b4

## Round 2 (diff only: `git diff b1586ab40..099a69619`, REVIEW.md §6, P-277)

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff). Round 1's findings:
* **I1 fixed (root cause).** `api/src/platform/audit/access/tracker.ts` adds `noteFileSent` (a plain file name only, held per
  request); `audit/access/lines.ts` writes it as `detail.file` on the cross_tenant.access line; `analytics/routes.ts` notes
  `made.name` after the CSV is made and before it is returned, so a 409 or 405 still writes no line. `ports/audit.ts` admits one
  optional `file` with the same plain-name pattern: the firm-less entry stays a strict schema (no person, no firm, fail-closed).
  B3 now requires exactly one line with `detail->>'file' = 'business-numbers-<night>.csv'` (`one === 1`), and W4 the same; the
  builder's mutation (no `noteFileSent` → B3 fails) shows the test now fails without the fix. routes.ts:11 is now true.
* **N1 fixed.** The CSV uses plain labels (`LABELS`) and a "Share of trials converted" row worked out as on the page (`shareText`);
  B3 checks `Business,Active firms,11,9` and `Business,Share of trials converted,40 %,75 %`.
* **N2 fixed.** `contract.ts:38` tooltip has no codes.

Rerun on head `099a6961` (own fresh copy on 4495, live AI off): `check_pf118_business_browser` **18/18** (`JOURNEY_STRICT=1`), B3
with `detail.file` passing. I did not rerun the AUD-3 or audit port checks (the builder reports 68/0, 16/0, 24/0, 44/0).

Question for the Lead (not a finding): `ports/audit.ts` widens the detail Lead 15's ruling on #3209 fixed for the firm-less
cross_tenant.access line by one optional `file` field. The builder names it in the PR's first line and asks the Lead to confirm.

**Verdict: Approve** (no open Important; the risky-PR rule is met: I1 fixed).

Reviewer: Approve 099a69619f32546ec357d73b91c3272e8f5e206b

## Round 3 (diff only: `git diff 099a69619..85063dc50`, a push after Approve, REVIEW.md §6)

Asked by the coordinator citing Lead 32 on #5279 (the breaker, then a diff-only re-review after any fix). I found no
`Lead allows round 3:` line in the repository; this verdict counts only with that line on the PR (REVIEW.md §6), otherwise the
tech lead names a fresh reviewer.

**0 Important, 0 Nit, 0 Pre-existing.** The diff's only code is commit `85063dc50`, the breaker's two Minors. The merge of
origin/main `7312709e44` (`67f5abf9fb`) brings qa records and `tests/qa/qa_r118_part2_walk.ts` and touches no file of this PR; the
rest is records.
* **M1 (breaker), fixed at the root:** `api/src/platform/analytics/routes.ts:67-69` takes "last month" only from a night on or after
  the previous month's first day and before this month's (`gte prevFirst, lt first`), else `lastMonth` is null. `Date.UTC(y, m-1, 1)`
  rolls January back to December correctly; the `@db.Date` comparison as UTC midnights matches `dayText`. Round 1's design note (2)
  still holds: a failed last night falls back to an earlier night of the same month, with its own "as of".
* **M2 (breaker), fixed at the root:** `web/src/modules/system/business-page.tsx:72-73` tests "no last month" before the share row,
  so all 15 Last month cells say "No count for last month". The CSV agrees (header "Last month (none)", blank cells, `shareText`
  gives "" for null).
* **Tests:** B7 (`tests/check_pf118_business_browser.ts`) reads the API with only a night two months back (lastMonth null, every
  number's lastMonth null) and serves that real answer to the page (15 cells alike). The builder reports 18/20 with both fixes
  reverted, so each B7 fails without its fix.

Rerun on head `85063dc5` (own fresh copy on 4496, live AI off, US$0): `check_pf118_business_browser` **20/20** with
`JOURNEY_STRICT=1`, both B7 passing. j_118 not rerun (the builder reports 16/16; the diff does not touch the walk).

**Verdict: Approve.**

Reviewer: Approve 85063dc50b3f279bad8366d25fa05ee4d62f0b98

## Round 4 (diff-only, merge resolution, eee2f66bb1)

Scope: merge commit `eee2f66bb1` (origin/main `d590cf4877`, bringing QA-877 / PR #5289) on top of `f4ea751563`. A push after
Approve, so it is reviewed as the diff of that push only (P-293).

**0 Important, 0 Nit, 0 Pre-existing.**
* **Resolution keeps both sides:** `git show eee2f66bb1 --cc` has one conflicted file, `api/src/features/platform-analytics.ts`.
  Lines 8-9 import QA-877's `bindFeatureUsage, FeatureUsage` and part 3's `BusinessNumbers, BusinessNumbersController`; line 15
  keeps `controllers: [BusinessNumbersController]`; line 17 keeps the `BusinessNumbers` provider; lines 19-20 take QA-877's
  `FeatureUsage` factory that calls `bindFeatureUsage(u)`. `NightlyNumbers` and `ANALYTICS_NIGHTLY` are unchanged. Nothing dropped.
* **No other hand-made change:** the combined diff shows only that file. Every other file in the merge comes from main unchanged.
* **Interaction with part 3's Usage table:** none that breaks it. QA-877 records `staff_invite`, `case_open` and `document_upload`.
  All three match `FEATURE` (`usage.ts:11`), so the nightly job turns them into `usage.<code>` rows that `routes.ts:74` reads by
  prefix. `business-page.tsx:102-104` renders any code, so there is no fixed list to fall out of step. QA-877 moved
  `BUSINESS_ZONE` to `zone.ts`, and `nightly.ts` re-exports it, so `routes.ts:22`'s import from `./nightly.ts` still resolves. The
  `featureUsed` calls never throw, and with no port bound they record nothing, so the part 3 suites are unaffected.
* **Rerun on `eee2f66bb1`:** `check_pf118_snapshot` **45 passed, 0 failed**. I did not rerun the others. The builder reports
  business_browser 20/20, qa877_feature_usage 15/15 and j_118 16/16 twice on fresh copies.

Verdict: Approve eee2f66bb183662a32ee40de3166ff57680cb35a
