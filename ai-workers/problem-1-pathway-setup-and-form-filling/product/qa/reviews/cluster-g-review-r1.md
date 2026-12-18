# Review r1: bug cluster G, one formatter (branch `claude/bug-cluster-g-one-formatter`)

Reviewer: a fresh Opus reviewer with no part in the build. Round 1, full review of head `adde6f3cf16094372561b97c08ab1fa8600e6c3c` against origin/main 7a08605c (`git diff origin/main...adde6f3cf1`, 32 files). This is a bug-fix PR, so there is no journey-test score (brief).

**1 Important, 3 Nit, 1 Pre-existing**

Root cause or symptom: this PR fixes the **root cause** in shared code (`web/src/lib/format.ts` and `lib/firm-zone.ts` with the new `GET /api/platform/clock`), and every row it claims goes through that code. One caller on a page it changes is missed (Important 1), so that page now shows one moment in two zones.

## What I checked, and how

* **The rows against `qa/BUGS.md`:**
  * **QA-613 (claimed, Fixes):** The row names `sales/time.ts:14` (the lead's Arrived) and the retainer pages (`retainer-page.tsx`, `declined.tsx`, `templates-page.tsx`). All of them now go through `dateTimeWords`/`dateWords` in the firm's zone. All 10 `arrivedLabel` callers pass `zone` (grep; `web` `tsc --noEmit` is clean; `zone` is now a required parameter, `time.ts:17`). All 4 retainer `day()` helpers take `zone`, and `firm-sign.tsx` is moved as well. **Fixed.** I saw it in Chromium with the browser zone set to Asia/Tokyo and the firm in America/Toronto, at 1440 and 390 px. The lead page's Arrived reads "1 Dec 2026, 22:30". The retainer page reads "Sent 18 Dec 2026, 05:20" (Toronto). Before, it was the browser's 19:20.
  * **QA-330 (claimed, Fixes):** The row's walk is the fallback line ("changed on 2026-11-09 … Make a new copy"), and that line now reads "Generate a new copy under Prepare application.", which is the button's own words (`forms.tsx:212`). **Fixed for the path the row walked.** The validated-copy path still says "Make a new copy" (see Questions).
  * **QA-1129 (claimed, Fixes):** The case page's representative line reads "Area code and telephone number 416 555 0100" at both widths. **Fixed.** It is display only: every caller of `questionnaire.tsx` `shown()` renders text (lines 797, 819, 1069 with `ConfirmPill`, which only compares display words; 1158; `link-page.tsx:180`; `scope-tag.tsx:34`; `documents-drawer.tsx:179,313,335`). Nothing on the server or the fill path imports it, and forms are filled server-side from the stored answers. The stored and sent values and the printed forms are unchanged.
  * **QA-1310 (part, not claimed):** One `zoneWords` now serves Home, Tasks, Team and Terms (Tasks' "Etc/UTC" was "UTC time" and is now "UTC"). The six other date shapes sit in `runtime/cases.tsx`, which the brief puts out of bounds, and in four other areas. The PR body says so fairly and does not claim the row. I also saw the case page's "18 Dec, 19:32" (in the browser's zone) in the new check's own output, which is that follow-up.
  * **QA-922, QA-1365, QA-311 (not claimed):** These were fixed on main by #7449, and their words are unchanged through the formatter. `whenWords` and `momentWords` gave "16 Dec 2026, 06:54" both before and after (en-GB with "Sept" replaced, now the formatter's own `MONTHS`). Leaving them to the qa retest is fair.
  * **QA-407 (dropped):** The PR says "fixed on main by #7693". That is only partly true (see Important 1).
* **`GET /api/platform/clock`** (`api/src/platform/settings/offices/routes.ts:49-54`): `@AnyStaff`, and the firm comes from the session (`staffOf(r).firmId`), never from a parameter. Without a session it answers 401 (`curl :4481/api/platform/clock` → 401). It returns only `{ zone }`, which is the firm's time-zone setting and not a secret. `check_pf6b_permission_rules` passed 42/42. No finding.
* **Readiness wording** (`engine/runtime/readiness.ts:208`): only the fallback words change, and the `part` key (the dedupe and pass code) is unchanged. `check_c76_readiness` 92/92, `check_readiness_pass_codes` 4/4, `check_c92_out_of_date` 29/29 (it still expects "Make a new copy of IMM 5257", which is the other path and is untouched), `check_c79_must_verify` 22/22, `check_m3s4_never_waivable` 32/32, `check_qa165_gate_follow_ups` 38/38, `runtime/check_c78_added_forms` 20/20, `check_c710_figure` 37/37, `check_ir9_plain_words` 21/21, `check_bulk_minor_d_dates` 15/15.
* **Old strings in `tests/`:** No test reads "UTC time" or the fallback "Make a new copy." wording. The "4165550100" tests read stored or sent values (API and fill), not the case page's display. The four tests the PR moved to the new shapes pass on the isolated copy :4481: `check_fo5sd_declined_browser` 20/20, `check_pf26s_export_browser` 66/66, `check_fo6ds_r154_browser` 43/43, plus the pure `check_one_formatter` 14/14. Others that import the changed contracts pass: `check_fo2p4_calls_timeline` 30/30, `check_pf22v_saved_views` 61/61, `check_fo10_assignment` 42/42, `check_ag1_licence` 8/8.
* **The new check:** `tests/check_cluster_g_one_formatter.ts 4481 xr_studio_clg` gave 26/26, exit 0, in my run (browser in Tokyo, 1440 and 390 px, axe 0 serious or critical, no sideways scroll). I did not repeat the builder's main-mutation run. Its "fails on main" lines are stated in the body for each row.
* **Scope:** `runtime/cases.tsx` is untouched. One cluster, one PR. No open PR touches `prospect-activity.tsx`, `automation/follow-ups.tsx`, `questionnaire.tsx`, `readiness.ts`, `sales/time.ts` or the retainer pages; the only overlap is open #6527, which touches `api/.../retainers/docx.ts`, a file this PR leaves alone (REST, 18 Dec).

## Findings

### Important

1. **The prospect page now shows one moment in two zones, and QA-407's "fixed on main" is not true for this page.**
   * **Where:** `web/src/modules/front-office/sales/prospect-activity.tsx:30` (`when` = `toLocaleString("en-GB", …)` with no `timeZone`), and on the same page `web/src/modules/front-office/automation/follow-ups.tsx:18-19` (`WHEN` en-CA, the browser's zone).
   * **Bug class:** partial fix, mixed zones.
   * **Evidence:** I opened prospect P-00008 (`/front-office/prospects/a8f15bc6-…`) with the browser in Tokyo, at 1440 and 390 px. It reads "Engaged 18 Dec 2026, 05:20" (the firm's Toronto time, through this PR) and, for the same event, the timeline "Moved to another stage · Elena Marchetti · 18 Dec 2026, 19:20" (the browser's Tokyo time), with "Times in Toronto time." on the same page and the follow-up line "Going cold from Dec 29, 2026, 7:20 p.m.". On main both Engaged and the timeline read 19:20. They were wrong, but they agreed; now they disagree by 14 hours.
   * **The row:** this is the exact instance in QA-407's 5 Dec note ("The prospect page footer says 'Times in Toronto time.' while its Engaged date and timeline read … (UTC)"). #7693 fixed only the `readiness.tsx` and `representative-review.tsx` instances (`torontoWhen`). So the PR body's "QA-407: fixed on main by #7693 … dropped, per the brief" is not a fair account of the rows it leaves out.
   * **Fix:** route `prospect-activity.tsx`'s `when` and `follow-ups.tsx`'s `WHEN` through `dateTimeWords(at, useFirmZone())`, the way `prospect-page.tsx` now does. Add a prospect-page line to `check_cluster_g_one_formatter.ts` at both widths: in a Tokyo browser, Engaged and the timeline's line for the same moment read the same Toronto words. Correct the QA-407 line in the PR body. Do not add a "Fixes QA-407": its readiness and representative-review halves are #7693's to be retested. Name what remains, if anything.

### Nit (3)

1. **`phoneWords` doubles a country code that is already in the number** (`web/src/lib/format.ts:49-55`).
   * **Bug class:** duplicated prefix.
   * **Evidence:** `phoneWords({ country_code: "1", number: "14165550100" })` and `phoneWords({ country_code: "+1", number: "+1 416 555 0100" })` both give "+1 +1 416 555 0100". `chunk` adds "+1 " when the number itself starts with 1.
   * **Fix:** in the object branch, take a leading `+?<cc>` off the number before `chunk`, or let `chunk` skip its own "+1" when a country code is given. Add one line to `check_one_formatter.ts`.
2. **The PR body is unfinished in two places** (`product/qa/reviews/claude-bug-cluster-g-one-formatter.pr-body.md`).
   * **Bug class:** record left incomplete.
   * **Evidence:** "Checks run here: `run-suites.sh --changed origin/main..HEAD` (see below)" has nothing below it. The body also ends without the session's attribution lines, which the other recent `*.pr-body.md` files carry.
   * **Fix:** add the run-suites result and the attribution lines.
3. **A stale comment in the guard test** (`tests/check_one_formatter.ts:50`).
   * **Bug class:** stale comment.
   * **Evidence:** it says "arrivedLabel(iso) without a zone still compiles (the Leads list, held by #6796, uses it)". On this head `zone` is required (`sales/time.ts:17`) and `leads-page.tsx` passes it.
   * **Fix:** reword it, or drop it.

### Pre-existing

1. **Other front-office screens still format in the browser's zone, outside this cluster's rows.**
   * **Where:** `automation/message-many-results-page.tsx:15`, `sign/signature-requests.tsx:18`, `booking/calendar/agreement.tsx:36`, `assessment/contract.ts:69`.
   * **Bug class:** browser zone, no `timeZone`.
   * **For the tech lead:** this is not this PR's bug and not to be fixed here. It is a follow-up row through `lib/format.ts`, beside the QA-1310 follow-ups already named. `follow-ups.tsx` is in Important 1 because it sits on the page this PR changed.

## Questions (left-out work, for the tech lead's row)

* **QA-330's validated-copy path:** for a form with a barcode or validated copy, Ready to file still says "Make a new copy of IMM 5257, validate it and read it back …" (`engine/runtime/out-of-date.ts:94`; also `engine/runtime/prepare.ts:90` and `api/src/case-prepare.ts:530`), while Prepare's button says "Generate a new copy". The row's expected result is "one name for the action", and the walk it records is the fallback path, which this PR fixes. Should the validated-copy words be folded in here, or go to a follow-up row?

Verdict: Changes adde6f3cf16094372561b97c08ab1fa8600e6c3c

## Round 2 (diff only: `git diff adde6f3cf1..d1bd84b3183a456f51abb7ce459976e5c5f09fc2`)

**1 Important, 0 Nit, 0 Pre-existing.** The Important is new and sits in this diff (the PR body).

In this round I read only the two commits since adde6f3cf1: 64340b1149 (code and tests) and d1bd84b318 (the PR body and this file).

### Round-1 findings

* **I1, fixed.**
  * `prospect-activity.tsx` and `automation/follow-ups.tsx` now use `useFirmZone()` and go through `arrivedLabel`. The browser-zone `Intl` and `toLocaleString` calls are gone, and the follow-ups caption now reads "Times in <zone words>." (it said "your computer's time zone" before).
  * The guard test `check_one_formatter` now covers both files. Its single allow-list entry is a character count, which is right. It passes 14/14.
  * I started my own isolated copy (`rev2_clg` on :4491; web/dist was built after 64340b1149) and stopped it afterwards. On it, `check_cluster_g_one_formatter.ts 4491 xr_studio_rev2_clg` passed 33/33, exit 0. The new QA-407 lines read Engaged and the timeline both as "18 Dec 2026, 05:53" (Toronto), not "19:53" (Tokyo), at 1440 and 390 px, with axe 0.
  * I also walked a prospect myself with the browser in Tokyo. Follow-ups reads "Going cold from 29 Dec 2026, 05:54", the firm's time, beside "Times in Toronto time.".
  * No existing test reads the old follow-ups caption or the old timeline shape. `check_qa_r1_36_walk` matches only "Going cold from " plus any date, and `check_fo4p2b_prospect_activity_browser` reads the `datetime` attribute, which is unchanged.
* **N1, fixed** (`lib/format.ts:51-56`). `{cc:"1", number:"14165550100"}` and `{cc:"+1", number:"+1 416 555 0100"}` now both read "+1 416 555 0100". Another country's number keeps the grouping it was typed with ("+44 2079460958"). The check has a line for this.
* **N2, fixed.** The PR body now lists the suites that ran and ends with the attribution lines.
* **N3, fixed.** The comment in `check_one_formatter.ts` is corrected.
* **Pre-existing and the QA-330 question:** both are now follow-up lines in the PR body, which is right for this PR.

### New in this diff

**R2-I1 (Important): "Fixes QA-407" claims a whole row that this PR, together with #7693, fixes only in part.**
* **Where:** PR body lines 1, 24 and 60 (`Fixes QA-407`, "Fixes (with #7693)", and QA-407 in the title).
* **Bug class:** a claim the tests do not prove.
* **Why it is not true:** QA-407's first instance (11 Nov) is the review's "Nov 11, 2026, 10:30 a.m." against the agent view's "11 Nov, 15:17" and Studio's "today at 3:15 p.m.", in two unlabelled zones. The agent view is `runtime/cases.tsx`, which the brief keeps out of bounds, and it still writes the browser's zone on this head: the new check's own case-page line reads "18 Dec, 19:32" in the Tokyo browser, where the firm's time is 05:32. Studio's "today at …" belongs to the Configurator. The PR body itself leaves both shapes to the QA-1310 follow-ups.
* **Why it matters:** a "Fixes" line sends the row to the qa retest, and the retest would find this first instance still failing.
* **Fix:** mark QA-407 as part, as QA-1310 is. Drop the `Fixes QA-407` line and QA-407 from the title's fixed list. Say "Part: the prospect page's instance (5 Dec); #7693 has Ready to file and the Representative's review; the agent view and Studio instances follow with the `runtime/cases.tsx` / QA-1310 follow-up lines." This is the same advice as round 1 ("Do not add a 'Fixes QA-407'"). It is a change to the PR body only; no code or test changes.

Rounds: this is round 2 (REVIEW.md §6). An Important still open after round 2 is the tech lead's call. Because the fix is one edit to the PR body, a push that only removes the claim can be checked against this finding in one line.

Verdict: Changes d1bd84b3183a456f51abb7ce459976e5c5f09fc2
