> **Status (Lead 98, 11 Dec):** approved by the tech lead as the shaping of the UI rows (P-997, P-999: all merged by Thu 17 Dec) and the security and scale proof pack (due Tue 15 Dec). SEC-2 is backlog row DD-1 (CR-741, ZAP), SEC-3 and SEC-4 are DD-5 (CR-714, k6 and the restore drill); SEC-1 (wall test live) and SEC-5 (the brief, on the Done data-room pack DD-4, CR-832) are new. The P-990 Sat-rehearsal/Sun-video conflict in risk 1 is settled by P-999: journeys are recorded one by one after UI, all 9 by Fri 18 Dec, so UI merges are not paused. Lanes start from these blocks; the focus list and register lines follow in the next records PR.

# UI rows (PL, small ADOPT) and the security and scale proof pack (SEC-1..5): shaped for the tech lead

Drafted Fri 11 Dec 2026 IST, read-only, on origin/main 4ab32055b0 (P = `ai-workers/problem-1-pathway-setup-and-form-filling/product`, S = `…/prototype/studio`). Open-PR check: the GitHub API was not reachable from this sandbox (TLS refused), so duplicates were read from remote branch heads fetched 11 Dec 04:28 IST that are **not** in main and change studio files (12 branches since 8 Dec). "Open" there means "unmerged branch", not a confirmed open PR.

**Assumptions for ETAs (est., not measured):** 1 lane-day ≈ 12 h wall clock from start to merged (cloud lane + fresh reviewer + queue; queue median approved→merged 21 min, post-110-plan §1). S = 0.5 lane-day ≈ 6 h; M = 1.5 ≈ 18 h; a P-223 concept adds ≈ 6 h. Start Fri 11 Dec 14:00 IST, 8 UI lanes (L1–L8).

**Finding before the rows: the register is stale, not the backlog.** `design/completion-register.csv` (last changed 10 Dec 06:06 IST) shows PL-1, -2, -4, -5, -6, -8..-14, -16c, -17 as "Not shaped". All of them were shaped into BACKLOG with a Done-when on 10 Dec ~09:2x IST (commits d252636bf7, 738804c8a7, 24ee971e80, in main). PL-20..22 have **no CR id** in the register. What blocks starts is the **focus list**: `focus-list.md` names only PL-1, -2, -6, -14, -16b, -20, -21, -22 (and DD-3, DD-5). PL-4, -5, -8..-13, -16c, -17 and every ADOPT row have no line, so focus-check refuses them until the Lead adds lines.

---

## Output 1: UI rows

### Already done or dropped (not shaped again)
| ID | CR | Status, evidence |
|---|---|---|
| PL-3 Pricing proof | CR-348 | Done, merged #5856 (8 Dec). Follow-up branch `claude/screens-pl3b-names` (9 Dec, unmerged, **no BACKLOG row**) touches billing-page, signup-page, pricing-page: overlaps PL-20, PL-12 |
| PL-7 Client pages in French | CR-351 | Dropped (P-960 (5); P-996 English-only at launch) |
| PL-15 One product name | CR-358 | Done, merged #5892 |
| PL-16 Client words | CR-359 | Done, merged #5900, #5971, #6041 |
| PL-18 Home today | CR-361 | Done, merged #5909 (NF-3 fixes its clock-dependent check, not a PL row) |
| PL-19 Numbers agree | CR-362 | Done, merged #5919 |
| PL-21 Navigation and visual patterns, cited | none | Done, merged #6360 and #6363 (10 Dec); `P/design/production-look-patterns-2026-12.md` §6 is PL-22's token set |

All PL numbers 1..22 exist; plus PL-16b and PL-16c. No PL number is missing.

### PL-1 Case page opens in under 2 seconds (proof)
- CR-346 · lane: runtime (qa proof) · Built: #5893 merged 8 Dec (+ QA-317 follow-up commit 30e661e212 in main). No qa verdict in `qa/CAPABILITIES.md`. Not Done.
- Dup: none (no unmerged branch). Touch: none on a pass; `S/tests/check_pl1_case_page_speed_browser.ts` exists.
- Test: run that check on an isolated copy, finished story, median of 3: PL1-S1 Overview ≤ 1.0 s, PL1-S2 all calls ≤ 2.0 s, PL1-D1..D4.
- Done when: the check exits 0 on main; verdict line in CAPABILITIES with run id; on a miss, a fix row naming the slow call.
- Size S (0.5) · Depends: none · Same files: none · ETA Fri 11 Dec 20:00 IST (L1).

### PL-2 One command resets the demo to the finished story (proof)
- CR-347 · runtime (qa proof) · Built: #5873 merged 9 Dec; `S/tools/demo-golden.sh`, `S/tests/check_pl2_golden.ts` nightly. No qa verdict. Not Done.
- Dup: branches `kind-ride-q5447c` and `qa-after-merge-20261209-0709` add `tests/qa/check_qa1062_pl2_fresh_copy.ts` (qa bug check, unmerged): read QA-1062 first.
- Test: `bash S/tools/demo-golden.sh` after a residue walk; `check_pl2_golden.ts` and `check_qa1062_pl2_fresh_copy.ts`.
- Done when: both exit 0; 4 pipeline stages with values, ≥ 3 of 4 filings submitted, "Last reset … golden story checked"; refuses a non-local copy; verdict in CAPABILITIES.
- Size S · Depends: IR-2b (#5864 open) for final story text · Same files: none · ETA Fri 11 Dec 20:00 IST (L2), before the Sat 12 rehearsal.

### PL-4 Mail authentication proven on a real inbox
- CR-349 · deploy (not a UI lane) · Parts on main (`S/deploy/cdk/lib/service.ts:340-348`, `service-checks.ts:230-241`); DKIM 2048 not pinned; no inbox proof. Not Done.
- Dup: `blissful-rubin-f41zgm`, `sleepy-gates-tnebrw`, `pipeline-staging-autodeploy` touch `deploy/RUNBOOK-deploy.md` only.
- Touch: `S/deploy/cdk/lib/service.ts` (mail block), `S/deploy/cdk/lib/service-checks.ts`, `S/deploy/cdk/test/*` (one test).
- Test: cdk test fails without the 2048 pin (mutation); a send to a Gmail inbox from staging (app.staging.lab.expatready.com, P-979) shows SPF/DKIM/DMARC PASS, headers saved under `evidence/`.
- Done when: `npm test` in `deploy/cdk` exits 0 with the new test; header evidence committed. Size S · Depends: founder's CloudShell `cdk deploy` (P-978) · ETA Mon 14 Dec 18:00 IST (founder step).

### PL-5 Trust page: subprocessors, security.txt, SOC 2 line, security overview
- CR-350 · screens · Trust page on main (IR-8 #5631); no `/.well-known/security.txt` route (grep: none). Not Done.
- Dup: `screens-pl3b-names` edits `tests/check_ir8_trust_browser.ts` (unmerged).
- Touch: `S/web/src/modules/platform/trust/public-trust-page.tsx`, `trust/parts.tsx`, new `S/api/src/platform/trust/subprocessors.ts`, one API route for `/.well-known/security.txt`.
- Test: new `S/tests/check_pl5_trust_extras.ts` (fails on a vendor env key with no subprocessor entry; security.txt 200 text/plain with Contact and Expires < 1 year) + extend `check_ir8_trust_browser.ts` (card, SOC 2 line, axe) + `check_ir8_trust_claims.ts` passes.
- Done when: both exit 0 on an isolated copy; legal lines read "Unconfirmed: no counsel". Size S · Depends: none · Same files as PL-14, PL-8 (trust page) · ETA Fri 11 Dec 20:00 IST (L6). Feeds SEC-5.

### PL-6 Silent fallback capture and a live-demo how-to
- CR-830 · evidence (no app code) · Not Done; waits on DEMO-SCRIPT (CR-837, est. Fri 11 Dec 20:00).
- Dup: DEMO-SCRIPT / DEMO-REHEARSAL / DEMO-RECORD own the rest. Touch: one script under `S/tests/demo/`; capture and how-to in the private home.
- Test: the capture script walks every scene at 1440×900 (Playwright video), no IR-1 demo-chrome strings, no console error.
- Done when: script exits 0; files in the private home with the main commit. Size S · Depends: DEMO-SCRIPT, PL-2 · ETA Sat 12 Dec 20:00 IST (row's own date; evidence lane, not one of the 8).

### PL-8 Public status page, part 1
- CR-352 · runtime + screens · No public `/status` route on main (grep). New public page → **P-223 concept** (Lead approval after a challenger is enough, P-223 (4)).
- Dup: none. Touch: `S/web/src/App.tsx` (public route) or a new `S/web/src/modules/platform/status/` page, `S/api/src/health.ts` / `features/health.ts` (read-only status over existing checks and `plat_maintenance_current()`), footer + `trust/parts.tsx` link.
- Test: new `S/tests/check_pl8_status_browser.ts`: signed out 200 with 5 parts; maintenance on → banner within 2 min; a failing (fake) check shows Not working; no firm data in the response; axe clean.
- Done when: the check exits 0; part 2 (hosted page off the app) stays a separate row behind the STANDARDS §1 gate. Size M · Depends: none · Same files: App.tsx (ADOPT-03/04, IR-12), trust parts (PL-5/14) · ETA Sat 12 Dec 14:00 IST (L7, incl. concept).

### PL-9 "?" help on demo screens and a help centre (split proposed: row is L)
- CR-353 · screens · Only help today is `S/web/src/modules/platform/settings/help-button.tsx` (tickets). Not Done. `/help` page is new → P-223 concept.
- **PL-9a** "?" help entries on each DEMO-SCRIPT screen: new `S/web/src/modules/platform/help/` (typed list + `HelpTip`), one line per demo screen. Test: new `S/tests/check_pl9_help_browser.ts` (each demo screen has a labelled "?", Escape returns focus; fails when one is removed). Size M.
- **PL-9b** `/help` centre from the same list, each link 200, axe clean (same check, second part). Size S.
- Done when: the check exits 0; no immigration value in help text. Depends: DEMO-SCRIPT (screen list) · Same files: every demo screen (one line each: collides lightly with PL-22c sweep) · ETA 9a Sun 13 Dec 08:00, 9b Sun 13 Dec 14:00 IST (L7).

### PL-10 One token file for web, email and PDF
- CR-354 · screens · `S/web/src/styles/tokens.css` (241 lines, 83 custom properties, no type scale); `S/api/src/platform/messages/layout/email-layout.ts` reads none. Not Done.
- Dup: overlaps PL-22's "tokens in one place". **Proposal: PL-10 is PL-22's token source (land first, no visual change); PL-22 then sets values.**
- Touch: new DTCG JSON + generator script (own code, no package), `tokens.css` (generated), `email-layout.ts`.
- Test: new `S/tests/check_pl10_tokens.ts`: regenerates tokens.css byte for byte; email layout reads the file; raw-hex count in `web/src` recorded, fails if it rises; existing `check_w1_level_tokens.ts` passes.
- Done when: the check exits 0; 3 demo-screen screenshots unchanged. Size M · Depends: IR-12 (#5855) and IR-14 (#5635) per row text · Same files: tokens.css (PL-22) · ETA Sat 12 Dec 08:00 IST (L5).

### PL-11 WCAG 2.2 AA on demo screens and client pages (split proposed: row is L)
- CR-355 · screens (qa scores) · axe runs per journey, no app-wide pass. Not Done.
- **PL-11a** new journey `S/tests/journeys/j_pl11_a11y.ts` (every DEMO-SCRIPT screen + `web/src/modules/portal/` pages at 1440 and 375, axe WCAG 2.2 A/AA, focus-not-hidden per screen) + a public `/accessibility` statement page (new route → concept). Size M.
- **PL-11b** fixes the journey names, one PR per area, after PL-22c so fixes do not churn. Size M.
- Done when: the journey exits 0 with 0 serious/critical; keyboard walk in the PR; mutation (remove a label) fails it. Depends: DEMO-SCRIPT; 11b after PL-22c · Same files: portal pages (PL-17, PL-16c) · ETA 11a Sat 12 Dec 20:00, 11b Wed 16 Dec 18:00 IST (L3, L5).

### PL-12 Import open matters too; say so on Pricing and the checklist
- CR-356 · screens + runtime · Engine `S/api/src/platform/import/engine.ts` has one target (`front-office/import-targets/person.ts`). Not Done.
- Dup: `screens-pl3b-names` edits `signup/pricing-page.tsx` (unmerged). Touch: new `S/api/src/front-office/import-targets/case.ts`, `S/api/src/features/front-office-import-targets.ts`, `S/api/src/platform/home/firm-ready.ts`, pricing (`signup/pricing-included.ts` or `pricing-page.tsx`).
- Test: new `S/tests/check_pl12_import_matters.ts`: 50 clients + 10 matters dry run 60 CREATE, run, re-run adds nothing, undo removes 10 cases, unknown program = ERROR, firm B sees none.
- Done when: exits 0; existing `check_pf10s_import_browser.ts` passes. Size M · Depends: PL-3b branch resolved · Same files: pricing page (PL-3b), import area (ADOPT-28 is `import-flow.tsx` only) · ETA Sun 13 Dec 08:00 IST (L2).

### PL-13 Client signs and pays on a phone (fix QA-924)
- CR-357 · screens · Walk merged #6024; QA-924 open: `sign-page.tsx:235` still `size-5` on origin/main. Not Done.
- Dup: **PL-20 branch `friendly-dirac-6m7t0g` also edits `sign-page.tsx`**: start after it merges. Touch: `S/web/src/modules/front-office/public-sign/sign-page.tsx` (class), `S/tests/check_pl13_pay_sign_mobile_browser.ts` (QA-924 NOTE → FAIL, lines 215-220).
- Test: `tests/qa/check_qa924_consent_checkbox_size.ts` passes; PL-13 walk at 375×812 with no NOTE for QA-924; mutation back to `size-5` fails both.
- Done when: both exit 0. Size S · Depends: PL-20 merged · ETA Sat 12 Dec 02:00 IST (L2).

### PL-14 "By the numbers" strip, generated
- CR-831 · screens + runtime · Waits on IR-14 (#5635, in flight since 8 Dec). Not Done.
- Dup: IR-14 owns the release read; reuse it. Touch: `S/web/src/modules/platform/trust/public-trust-page.tsx` / `parts.tsx`, IR-14's release read, one markdown tool under `S/tools/`.
- Test: new `S/tests/check_pl14_numbers.ts` (strip = release API on the same copy; planted extra program raises it; no digit literal in the strip's file) + browser case at 375/1440, axe.
- Done when: exits 0. Size M · Depends: IR-14 merged, PL-5 merged (same file) · ETA Sat 12 Dec 14:00 IST if IR-14 merges by Fri 20:00 (L6).

### PL-16b Suites stop picking the first country
- CR-345 · screens · **In flight**: branch `claude/nifty-noether-5aomuc` has the fresh reviewer's Approve staged (10 Dec 05:32 IST), all six places changed, not in main. PR number not read (API refused).
- Remaining: Lead checks the PR's state and queue; rebase if main moved. Size: merge only (0 lane-days) · ETA Fri 11 Dec 18:00 IST.

### PL-16c Client words and country lists as release content (split proposed: row is L, migration)
- CR-363 · runtime + screens, schema · Not Done. Migration → Lead reads the diff; one migration slot.
- **PL-16c-1** country lists onto the release's `country` answer list per form edition (seed from `S/engine/runtime/country-lists.ts`, citations kept); case reads its pinned release. Size M.
- **PL-16c-2** client words on the placement with DRAFTED/accepted state (seed `S/engine/runtime/client-words.ts`), publish step, library screen shows the accept state. Size M.
- Test: new `S/tests/check_pl16c_release_words.ts` (pinned case keeps words and lists after a seed change; DRAFTED not shown to clients; migration rollback) + `check_case_engine.ts`, `check_pl16_client_words.ts` unchanged.
- Done when: exits 0. Depends: PL-16b merged; PL-17 merged (both read the client questionnaire) · Same files: `engine/runtime/questionnaires.ts`, portal questionnaire · ETA 16c-1 Sun 13 Dec 02:00, 16c-2 Sun 13 Dec 20:00 IST (L8).

### PL-17 Shorter family questionnaire (≤ 5 boxes per part, one part per relative)
- CR-360 · runtime + screens (engine) · Not Done. Touch: `S/engine/runtime/questionnaires.ts`, its portal API caller, `S/web/src/runtime/questionnaire.tsx` (1,156 lines; B165 splits it after 19 Dec), portal questionnaire page.
- Dup: none. Test: new engine test `S/tests/runtime/check_pl17_grouping.ts` (≤ 5 boxes per part, one part per relative, same fact set before/after, half-filled answers unchanged, progress total steady, QA-388) + 375 px browser case.
- Done when: exits 0; `check_case_engine.ts` passes. Size M · Depends: PL-16b merged · Same files: PL-16c, PL-11b · **Changes the demo story's client pages** (see risks) · ETA Sat 12 Dec 08:00 IST (L8).

### PL-20 In-app links open in the same tab
- No CR id · screens · **In flight**: branch `claude/friendly-dirac-6m7t0g` (last push 10 Dec 15:22 IST): fresh reviewer's Approve staged on eae5900a, then a flaky-guard fix (691c30345a) after it; adds `tests/check_pl20_new_tab_guard.ts`, `check_pl20_same_tab_browser.ts`, `components/new-tab-link.tsx`. Main today: 24 uses in 18 files (the row said 16 in 12).
- Remaining: confirm the Approve covers the last commit (it was staged before 691c30345a), merge. PL-21 Q4/K8 (outside sites: GOV.UK/NN/g say same tab) stays a Lead ruling. Size: merge only · Same files: sign-page.tsx (PL-13), billing/signup pages (PL-3b) · ETA Fri 11 Dec 18:00 IST.

### PL-22 One visual system (split proposed: row is L; founder's early look required, P-993 (3))
- No CR id · screens · From PL-21 §6. Binding sources P-994 (brand: #0862C5, Proxima Nova headings, Inter UI, sizes 12/14/16/18/20/24 only). Open questions PL-21 Q2 (size 20 vs EXPERIENCE), Q3 (crumbs into the header).
- **PL-22a** token values (into PL-10's file) + header height and type; founder's early look recorded. Touch: tokens source, `S/web/src/components/frame.tsx`, `S/web/src/modules/platform/frame.tsx`. Size M.
- **PL-22b** shared components on the tokens (`S/web/src/components/ui/*`, 11 files). Size M.
- **PL-22c** page sweep + guard: new `S/tests/check_pl22_tokens_guard.ts` fails on raw hex / off-scale size / off-scale radius outside the token files in changed files (mutation line). Size M.
- Done when: guard exits 0; before/after screenshots of the 5 PL-21 screens at 375/1024/1440; axe contrast; golden journeys pass. Depends: PL-10, ADOPT-05 (same frame files) · ETA 22a Mon 14 Dec 12:00 (merge held until DEMO-RECORD is done), 22b Tue 15 Dec 06:00, 22c Wed 16 Dec 00:00 IST (L5).

### Small ADOPT rows included (P-997 names the first four; the task adds settings hub and step frame)
Left out on purpose: ADOPT-02C/ADOPT-02 (client portal, large, concept first), ADOPT-01 (French, P-996), and ADOPT-06..-12, -14, -16..-18, -21, -22, -24..-26, -29, -32, -33, -35 (features or tests, not shell polish; they stay W3 Should).

### ADOPT-03 Error page per route (error boundary, not-found inside the shell)
- CR-868 · screens · No route boundary on main (only `components/workspace.tsx:298` `componentDidCatch`). Not Done.
- Dup: **IR-12 (#5855, branch `screens-ir12-build`, unmerged since 8 Dec) adds `components/error-page.tsx`, `not-found-page.tsx` and edits `App.tsx`, `modules.tsx`, `workspace.tsx`, `components/frame.tsx`.** ADOPT-03 must build on IR-12's pages, after it merges.
- Touch: `S/web/src/modules.tsx`, `S/web/src/App.tsx` (catch-all, line ~156), new `S/web/src/components/ui/route-boundary.tsx`.
- Test: new `S/tests/check_adopt03_error_boundary_browser.ts` (forced render error on one staff, portal, public page shows the error state inside its own frame; Try again recovers; unknown staff URL shows not-found in the shell).
- Done when: exits 0 + ADOPT common conditions (keyboard, axe, 375/1024/1440). Size S · Depends: IR-12 · Same files: ADOPT-04, IR-12, PL-8/9b/11a routes · ETA Fri 11 Dec 20:00 IST if IR-12 is merged by 14:00, else +6 h after it (L3).

### ADOPT-04 Code split per route
- CR-869 · screens · 0 `lazy(` calls in `S/web/src`. Touch: `S/web/src/modules.tsx`, each module `routes.tsx`, `App.tsx`, maybe `S/web/vite.config.ts` (not a gate file).
- Dup: none beyond IR-12/ADOPT-03 on the same seam. Test: new `S/tests/check_adopt04_chunks.ts` reads the build manifest: staff, portal, public chunks apart (mutation: eager staff import from portal fails); `check_bk3_frame_browser.cjs`, `check_pf4ps_portal_home_browser.ts`, `check_pf30s_find_box_browser.ts` unchanged.
- Done when: exits 0; bundle sizes before/after in the PR. Size S · Depends: ADOPT-03 · ETA Sat 12 Dec 02:00 IST (L3).

### ADOPT-05 Navigation shell: one nav config, grouped sidebar, breadcrumbs, page scaffold
- CR-870 · screens · Menus from `S/web/src/modules/platform/home/release-one-menu.ts` (28 lines) and `account-sections.ts` (37 lines) in `modules/platform/frame.tsx`; crumbs in `components/frame.tsx`. New screen part → **P-223 concept** (Lead approval after a challenger).
- Dup: IR-12 edits `components/frame.tsx` (one line). Touch: those four files + one new nav-config file.
- Test: new `S/tests/check_adopt05_nav_shell_browser.ts` (each entry once in its group in both menus; key rules unchanged; crumb trail ends at h1 on 3 pages); `check_bk3_frame_browser.cjs`, `check_bk3_frame.ts` unchanged.
- Done when: exits 0 + ADOPT common conditions. Size M · Depends: IR-12 merged · Same files: ADOPT-13, PL-22a (frame) · ETA Sat 12 Dec 14:00 IST (L4, incl. concept).

### ADOPT-13 One settings hub
- CR-878 · screens · About 20 settings entries under My account. Concept small (P-223 (4)). Touch: `account-sections.ts` (group field), `S/web/src/modules/platform/routes.tsx`, new hub page under `modules/platform/settings/`.
- Dup: PF-4bs-2s branch `runtime-pf4bs-2s` edits `account-page.tsx` (not the same file). Test: new `S/tests/check_adopt13_settings_hub_browser.ts` (Owner sees all groups; Case officer only allowed sections; old addresses open in the hub; Back works).
- Done when: exits 0 + ADOPT common conditions. Size S · Depends: ADOPT-05 · ETA Sat 12 Dec 20:00 IST (L4).

### ADOPT-19 Shared "no access" screen and feature-off banner
- CR-884 · screens · Own refusal words in 13 page files today (grep): client-money exports, invoices/list, monthly-check, payments/list, to-move, trust/home; booking calendar-page, consult-record, detail-panel, new-booking, settings/timings-page, settings/types-page (+ contract files).
- Dup: none unmerged. Touch: two new `S/web/src/components/ui/` files + the 12 pages. Test: new `S/tests/check_adopt19_no_access_browser.ts` (Case officer on Trust, Booking types, Exports sees one NoAccess naming the permission in words; no raw `agent/` key; grep finds no own refusal sentence left).
- Done when: exits 0; existing browser checks of those pages pass (word changes named). Size M · Depends: none · Same files: PL-22c sweep (12 pages) · ETA Sat 12 Dec 20:00 IST (L1).

### ADOPT-28 One shared step frame
- CR-893 · screens · Own step lists in `modules/platform/import/import-flow.tsx:24` and `front-office/duplicates/merge-dialog.tsx:86-89` (also sign-page and privacy request-page, out of scope). Touch: new `S/web/src/components/ui/step-frame.tsx`, those two files.
- Test: new `S/tests/check_adopt28_step_frame_browser.ts` (keyboard walk of the merge dialog hears "Step 2 of 3"); `check_pf10s_import_browser.ts`, `check_fo9s_merge_browser.ts` unchanged.
- Done when: exits 0 + ADOPT common conditions. Size S · Depends: none · ETA Sat 12 Dec 02:00 IST (L1).

### Summary: UI rows
Lane-days use S 0.5, M 1.5 (the backlog's cut-list sizes). "Merge only" rows count 0.

| ID | size | lane-days | depends | ETA (IST, est.) | lane | can run in parallel with |
|---|---|---:|---|---|---|---|
| PL-20 | merge only | 0 | Lead merge | Fri 11 18:00 | Lead | all |
| PL-16b | merge only | 0 | Lead merge | Fri 11 18:00 | Lead | all |
| PL-1 | S | 0.5 | none | Fri 11 20:00 | L1 | all |
| PL-2 | S | 0.5 | IR-2b | Fri 11 20:00 | L2 | all |
| PL-5 | S | 0.5 | none | Fri 11 20:00 | L6 | all but PL-14, PL-8 link |
| ADOPT-03 | S | 0.5 | IR-12 | Fri 11 20:00 (+IR-12) | L3 | all but ADOPT-04, PL-8/9b/11a routes |
| ADOPT-28 | S | 0.5 | none | Sat 12 02:00 | L1 | all |
| PL-13 | S | 0.5 | PL-20 | Sat 12 02:00 | L2 | all |
| ADOPT-04 | S | 0.5 | ADOPT-03 | Sat 12 02:00 | L3 | all but route rows |
| PL-10 | M | 1.5 | IR-12, IR-14 | Sat 12 08:00 | L5 | all but PL-22 |
| PL-17 | M | 1.5 | PL-16b | Sat 12 08:00 | L8 | all but PL-16c, PL-11b |
| PL-8 | M | 1.5 | concept | Sat 12 14:00 | L7 | all but ADOPT-03/04 (App.tsx), PL-5/14 |
| PL-14 | M | 1.5 | IR-14, PL-5 | Sat 12 14:00 | L6 | all but PL-5, PL-8 |
| ADOPT-05 | M | 1.5 | IR-12, concept | Sat 12 14:00 | L4 | all but ADOPT-13, PL-22a |
| ADOPT-13 | S | 0.5 | ADOPT-05 | Sat 12 20:00 | L4 | all but ADOPT-05 |
| ADOPT-19 | M | 1.5 | none | Sat 12 20:00 | L1 | all but PL-22c |
| PL-11a | M | 1.5 | DEMO-SCRIPT | Sat 12 20:00 | L3 | all |
| PL-6 | S | 0.5 | DEMO-SCRIPT, PL-2 | Sat 12 20:00 | evidence | all |
| PL-12 | M | 1.5 | PL-3b resolved | Sun 13 08:00 | L2 | all but PL-3b |
| PL-16c-1 | M | 1.5 | PL-16b, PL-17 | Sun 13 02:00 | L8 | all but PL-17, PL-11b |
| PL-9a | M | 1.5 | DEMO-SCRIPT | Sun 13 08:00 | L7 | all |
| PL-9b | S | 0.5 | PL-9a | Sun 13 14:00 | L7 | all but route rows |
| PL-16c-2 | M | 1.5 | PL-16c-1 | Sun 13 20:00 | L8 | as 16c-1 |
| PL-22a | M | 1.5 | PL-10, ADOPT-05, founder look | Mon 14 12:00 | L5 | all but ADOPT-05/13 |
| PL-4 | S | 0.5 | founder CloudShell | Mon 14 18:00 | deploy | all |
| PL-22b | M | 1.5 | PL-22a | Tue 15 06:00 | L5 | all but ui/ edits |
| PL-22c | M | 1.5 | PL-22b | Wed 16 00:00 | L5 | all but ADOPT-19, PL-9a pages |
| PL-11b | M | 1.5 | PL-11a, PL-22c | Wed 16 18:00 | L5 | all |
| **Total** | 11 S + 15 M | **28.0** | | last Wed 16 18:00; buffer to Thu 17 | | |

Longest chain: PL-10 → PL-22a/b/c → PL-11b (≈ 7.5 lane-days serial). Lanes L1–L4, L6–L8 are free from Sun 13 evening: use them for SEC rows or the next W3 rows.

---

## Output 2: Security and scale proof pack (SEC-1..SEC-5, due Tue 15 Dec)

### SEC-1 Walls between firms, shown live on staging
- New row (no CR id) · qa + evidence · Evidence today is local/CI only: R1.3 Works (walks run 48380000798, j_3 34/34; check_csw4_walls 65/65, check_pf12_walls 111/111, check_qa933_party_wall 4/4 on 14719ed0); R1.4 Works (item-proof 44936388263). `S/tests/journeys/j_3.ts` is localhost-only (psql, `PLATFORM_IDENTITY=local`), so it cannot point at staging as is.
- Dup: none. Touch: new `S/tests/staging/check_sec1_walls_staging.ts` (j_3's W1–W3 over HTTPS: screens by URL, API with each firm's real Cognito session), Playwright video on; refuses any host but `app.staging.lab.expatready.com`.
- Test: two Sample firms on staging, one staff each: B's session gets 404 / not-found on A's lead and case pages and API reads/writes; A's rows unchanged. DB-level W4/W5 cite the CI runs above (staging RDS is private).
- Done when: the check exits 0 on staging; video + run log + staging commit in `P/qa/evidence/2026-12-1x-SEC-1-walls-staging/`. Size M (1.5).
- Depends: **founder step** — a second Sample staff user on staging with its authenticator set up (as PF-8cs did for the smoke user, RUNBOOK-deploy §"smoke staff user"); two Sample firms on staging (L-PIPE11, not built, or by hand). ETA Sun 13 Dec 20:00 IST; fallback Mon 14 Dec 18:00.

### SEC-2 OWASP ZAP baseline scan of staging, findings triaged
- **Changed 11 Dec (founder's yes to the security batch, via Founder desk 22 ~06:1x IST; P-1001 records):** SEC-2 runs as a GitHub Actions job with the official `zaproxy/action-baseline` pinned by commit, in one workflow file the founder merges; no Mac install (no Java or Docker, and the disk is short). It is still a one-off scan of staging for Tue 15 Dec. The scheduled CI version (CR-741, DD-1b) stays after 19 Dec.
- **Tool not installed and not gated:** no ZAP, no Java runtime, `docker` CLI not on PATH in this shell (Homebrew lists the docker-desktop cask). Needs the STANDARDS §1 gate record (problem, options, upkeep, licence: ZAP is Apache-2.0) and, per the founder's install rule, an install proposal with exact version, official source (zaproxy.org or the official `zaproxy/zap-stable` image) and checksum, **read at proposal time; not read today** (web access refused here). Founder yes before install.
- Target: `https://app.staging.lab.expatready.com` (RUNBOOK-deploy line 87; P-979). Baseline = spider + passive rules only; staging only; never production.
- Touch: gate record in the PR, `S/tools/zap-baseline.sh` (refuses non-staging hosts), triage table. Raw report and any open High finding go to the private home until fixed.
- Test: the script's refusal test exits 0; the scan exits with ZAP's own code; every WARN/FAIL has a row id or "accepted" with reason. Expect CSP/HSTS warnings: DD-1a (helmet, not built) is their fix row.
- Done when: triage table merged as records, 0 untriaged findings. Size M (1.5) · Depends: founder install yes · ETA Mon 14 Dec 12:00 IST.

### SEC-3 Load test at 10× on staging (k6)
- CR-714 / DD-5 (shaped, on the focus list; CR-591 SA1B-PERF-GATE is the full release gate, after 21 Dec).
- **Tool:** k6 v1.7.1 is installed on the Mac (`/opt/homebrew/bin/k6`) but **no STANDARDS §1 gate record exists in the repo**; DD-5 makes the gate record part of the row. Record where it was installed (founder rule).
- **Numbers from a source:** SA-1B-278 (`domain/requirements-2026-12-08/…/SA-01B-content-pack-configurator_v2.8_2026-11-19.md` §SA-1B-278): read p95 ≤ 300 ms, write p95 ≤ 600 ms; gate profile 300 firms, 3,000 open filings per firm, 20 staff per firm, 20% active, 5-min ramp, 20-min steady. PL-1: Overview ≤ 1.0 s, all calls ≤ 2.0 s. **"10× expected load" and "10× today's staging firms" are Sample**: no source states expected launch load.
- Touch: `S/tools/load/sec3.k6.js` (refuses non-staging URL), `P/qa/reports/2026-12-dd5-load/` report.
- Test: refusal test; run reports p95 + error rate per route (case list, case page, form-fill read, client link, save answer) with time, commit, firm count.
- Done when: report merged; each route within budget or a fix row with its number. Size M (1.5) · Depends: Sample firms on staging at N×10 (L-PIPE11 not built); a way to sign many staff in without Cognito TOTP per request (open question) · ETA Mon 14 Dec 20:00 IST.

### SEC-4 Timestamped restore drill (staging DB into a copy)
- R1.14 Works (21 Nov): PITR 35 days, ca-west-1 copy, named point restored into a fresh instance in 845 s, lag ≤ 4 min 21 s (`P/qa/evidence/2026-11-21-R1.14-drill.txt`). **But `S/deploy/RUNBOOK-restore.md` still says PF-8rc "not run yet"** (lines 3, 33): fix it in this row. Targets from source: RPO ≤ 15 min, RTO ≤ 4 h (NFR5-04, requirements-2026-11-02 ADR, quoted in the runbook).
- Touch: `S/deploy/evidence/restore-drill-2026-12-1x.md` (counts and timings only), `RUNBOOK-restore.md` status line.
- Steps: RUNBOOK-restore §3: pick a point (UTC), `aws rds restore-db-instance-to-point-in-time` into `<staging-db>-restore-<date>`, PF-8r checks against it, one S3 version restore with checksum, times by the clock.
- Done when: evidence file shows start, restored, checked times (IST and UTC), RPO and RTO within target; restored copy deleted after sign-off. Size S (0.5).
- Depends: **founder's CloudShell** (P-978) for the AWS calls and the deletion of the copy (permanent: founder confirms). ETA Sat 12 Dec 18:00 IST; fallback Mon 14 Dec 12:00.

### SEC-5 One-page architecture and security brief for an outside technical reviewer
- Builds on DD-4's data room on main (`P/design/data-room-2026-12/`: `prr.md`, `c4-context.md`, `c4-container.md`, `soc2-tsc-gap-list.md`, `sbom-and-licence-scan.md`, `data-map.md`).
- Touch: new `P/design/data-room-2026-12/security-and-scale-brief.md` (one page).
- Content: hosting (ECS, RDS, ca-central-1, ca-west-1 copy), tenancy (RLS per firm, R1.3/R1.4), identity (Cognito, step-up, passkeys R1.5), backups (R1.14, SEC-4), scale (SEC-3 numbers vs SA-1B-278), scan (SEC-2), known gaps stated plainly: no CSP/helmet yet (DD-1a), SOC 2 not started (PL-5), **staging deploy token can act as account administrator, accepted for Stage 1 only; separate AWS accounts before real client data** (RUNBOOK-deploy §accepted risk, founder 30 Nov).
- Test: every claim line ends with a CAPABILITIES row id or an evidence path; a small check (`P/tools/` grep, or by hand in the PR) finds no line without one.
- Done when: merged as records; legal lines "Unconfirmed: no counsel". Size S (0.5) · Depends: SEC-1..4 results (skeleton first) · ETA Tue 15 Dec 12:00 IST.

| ID | size | lane-days | depends | ETA (IST, est.) | parallel with |
|---|---|---:|---|---|---|
| SEC-4 | S | 0.5 | founder CloudShell | Sat 12 18:00 | all |
| SEC-1 | M | 1.5 | founder: 2nd staging staff user; 2 Sample firms | Sun 13 20:00 | all |
| SEC-2 | M | 1.5 | founder install yes; §1 gate | Mon 14 12:00 | all (not with SEC-3 in the same minutes) |
| SEC-3 | M | 1.5 | §1 gate record; staging Sample firms | Mon 14 20:00 | all (not with SEC-2 in the same minutes) |
| SEC-5 | S | 0.5 | SEC-1..4 | Tue 15 12:00 | all |
| **Total** | | **5.5** | | | |

---

## Output 3: Risks

1. **Demo freeze vs "all UI before the recording".** P-990 fixes the rehearsal Sat 12 and the video Sun 13 (fallback Mon 14). PL-17, PL-16c, ADOPT-05/13, PL-9a and PL-22 change demo screens. Either demo-visible merges pause Sat 12 09:00 → after DEMO-RECORD (the ETAs above assume this for PL-22 only), or the video moves after Thu 17. The founder's 11 Dec words point to the second; P-990 says the first. **Needs a founder ruling.**
2. **Lanes cannot start: focus list.** PL-4, -5, -8..-13, -16c, -17 and all ADOPT rows have no focus-list line; P-998 (when its register PR lands) also makes a brief without a "register: <id>" line fail. The Lead adds both before 14:00.
3. **Shared-file collisions (one lane per file at a time):** `App.tsx` / `modules.tsx` / route files: IR-12 (#5855 unmerged since 8 Dec), ADOPT-03, ADOPT-04, PL-8, PL-9b, PL-11a. `components/frame.tsx` + `modules/platform/frame.tsx`: IR-12, ADOPT-05, ADOPT-13, PL-22a. `tokens.css`: PL-10, PL-22. Trust page: PL-5, PL-14, PL-8. `sign-page.tsx`: PL-20 (in flight), PL-13. Questionnaire engine/pages: PL-17, PL-16c, PL-11b. Pricing/billing/signup: PL-3b branch (no backlog row), PL-20, PL-12.
4. **Upstream rows still open:** IR-12 (#5855) gates ADOPT-03/04/05 and PL-10; IR-14 (#5635) gates PL-14 and PL-10; IR-2b (#5864) gates PL-2's final text. If they are not merged by Fri 20:00 the chain slips one-for-one.
5. **Founder steps:** PL-22 early look (P-993 (3)); SEC-4 AWS calls and copy deletion in his CloudShell (P-978); SEC-1 second staging staff user with authenticator; SEC-2 ZAP install yes (missing-tool rule) and the §1 gate; PL-4 `cdk deploy`. P-995: he switches accounts Sat 12, the same day as most of these.
6. **New-tool gate (STANDARDS §1):** ZAP (not installed, no Java, no docker on PATH) and k6 (installed v1.7.1, no gate record). DD-1b's scheduled CI ZAP is a gate file, not before Sat 19 Dec (C8); SEC-2 is a one-off run through a founder-merged workflow (changed 11 Dec, see SEC-2).
7. **Concept first (P-223):** ADOPT-05, ADOPT-13, PL-8, PL-9b, PL-11a's statement page, PL-22 (founder look). Lead approval after a challenger is enough except PL-22.
8. **Capacity, not only time:** P-991/P-992 caps (10 starts per typed turn, 5 running app sessions, 15 cloud lanes per turn) may not allow 8 UI lanes plus SEC lanes at once; the weekly plan was 73% on 11 Dec 03:4x IST (P-995). 33.5 lane-days of UI + SEC work in total (P-997 estimated 15–25).
9. **Could miss Thu 17:** the PL-10 → PL-22a/b/c → PL-11b chain ends Wed 16 18:00 with < 1 day buffer; any founder-look delay on PL-22a or an IR-12 slip pushes it past Thu 17. SEC-3 needs staging Sample firms (L-PIPE11 not built) and a bulk sign-in approach: the likeliest SEC row to miss Tue 15.
10. **Records drift:** the register says "Not shaped" for rows BACKLOG has shaped; PL-20..22 have no CR id; RUNBOOK-restore says the cloud drill never ran though R1.14 evidence shows it did (21 Nov, 845 s).

## Wave order (Lead 98, 11 Dec 05:5x IST; the repository copy of the notes brief file's collision table)

One lane per file at a time; "first" merges before "then" starts. One database migration in flight, from cutting the migration folder to merge (about 4 h each).

- Trust page: PL-5 → PL-14 → PL-8's trust link.
- `sign-page.tsx`: PL-20 (#6354) → PL-13.
- `tokens.css`: PL-10 → PL-22a → PL-22b → PL-22c.
- Routes: IR-12 (#5855) → ADOPT-03 → ADOPT-04 → PL-8 → PL-11a → PL-9b.
- Frame files: IR-12 → ADOPT-05 → ADOPT-13 → PL-22a.
- Questionnaire: PL-17 → PL-16c-1 → PL-16c-2 → PL-11b.
- `runtime.ts`: IJ-1 → IJ-2 → IJ-3 → AG7-IMPORTCASE.
- `case-checklist.ts`: AG9-REJECT → AG9-REQUEST → AG11-DOCCHASE.
- ADOPT-19 → PL-22c; PL-9a → PL-22c.
- Portal (founder 11 Dec, easy and important first): CP1-UPLOAD-STATE → CP1-STILLNEEDED → CP1-PORTAL-TODO → CP1-PASSWORD.
- SEC-2 and SEC-3 never in the same minutes.
