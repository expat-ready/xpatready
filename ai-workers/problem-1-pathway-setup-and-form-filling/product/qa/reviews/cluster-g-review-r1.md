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
