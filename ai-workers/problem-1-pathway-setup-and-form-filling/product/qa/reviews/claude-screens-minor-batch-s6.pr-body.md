Title: screens: MINOR-BATCH-S6 — refused, feature-off and not-found pages: QA-504, QA-1161, QA-1162, QA-1164, QA-1180, QA-1181 fixed; QA-393 left open (its files are in open PRs)

Shared contract changed: none in `contracts/`. The firm staff guard's 403 words change (`api/src/platform/identity/guard.ts`, `keys.ts`): plain words, and the missing keys move to a new `missing` field (same status, same code `MISSING_PERMISSION`). No migration, no schema, no money or permission change (who may do what is unchanged). Screens minor batch, PR 1 of the Desk's bug plan (Desk 5 for the Lead, 14 Dec).

## Explainer
What changed, in plain words:
1. A person without the permission for a firm page, opening it by its address, now reads the permission in words: "You need the "Staff: manage" permission. Ask your firm's Owner or Admin." It used to read "Your roles do not include the permission this needs (agent/staff:manage)." This is the firm staff guard's one sentence, so Team, Licences and every other page that shows the server's refusal get it at once (QA-504). The raw key stays in the answer's new `missing` field, for code and checks.
2. Settings › Automatic messages and Settings › Advanced › Timings, opened by a Case Officer, show the shared "You don't have access to this" state with "Template: configure" and a way home. They used to show a red "Could not load…" box with the server's words (QA-1180, QA-1181).
3. When a Money page is turned off for the firm (trust off: To move, Trust, Monthly check), the banner keeps its one sentence and now has "Go to your home" (QA-1162).
4. A Read-only person opening Money › Trust is told why an invoice permission guards the page: "This page reads your clients' invoices, so it needs that permission." (QA-1161).
5. A wrong address under Settings (/platform/no-such-page) has the trail "Page not found" alone. It used to read "My account › Page not found" (QA-1164).

Why: the Desk's bug plan, PR 1: error, refused and not-found wording in the shared page components (QA-393, QA-504, QA-1161, QA-1162, QA-1164, QA-1180, QA-1181).

What could break: (a) anything that reads the firm guard's 403 `detail` for the raw key. Searched every suite: none reads it from this guard (`check_pfr1_reports.ts` reads the whole body for the key, which `missing` still holds: 72/72). The refusals with their own words (booking settings, case notes, the console's system guard) are unchanged. (b) Two suites read the old states; both are updated in this PR (below). (c) Every staff not-found page's trail drops its area word: `check_adopt03_error_boundary_browser.ts` 88/88, `check_bk3_frame.ts` 156/156.

## What and why
Duplicate check: searched `BACKLOG*.md` (MINOR-BATCH-S5 and FIRM-ZONE rows named in the Lead's message: none of the seven), `history/BACKLOG-done-*.md`, the bodies and titles of all 69 open PRs (none names QA-504, QA-1161, QA-1162, QA-1164, QA-1180, QA-1181 or QA-393), main's code at 3bc0a01d7 and `qa/BUGS.md`. None.

Re-check on main 3bc0a01d7 first: every one of the six still happens. The new check's 8 fix lines fail on main (mutation, below). `tests/qa/check_qa1160_qa1164_m3_ui.cjs` (qa's) on main: its QA-1161 and QA-1162 lines fail as filed.

Left open, with the reason:
* QA-393: every file it needs is in an open PR. `web/src/components/ui/controls.tsx` (the Notice title that is a `<p>`) is in #6883 and #6885; `web/src/runtime/representative-review.tsx` (the unknown round's "No such case.") and `web/src/runtime/cases.tsx` (Client A's blocked case page) are in #6883 and #6885; `web/src/runtime/review.tsx` and `answer-sheet.tsx` ("This page is for the case officer") are in #6883. Next batch, once they merge.

Where this PR differs from qa's expected words (never silently):
* QA-1161 and QA-1162 ask for the page's own name in the heading. The heading stays "Money" on purpose. With trust off no trust-area page name may show (AG-6-59; `check_fo7m_monthly_check_browser.ts` B6 fails if "Monthly check" shows anywhere, menu included; `check_fo7s3b_ledger_browser.ts` the same for trust). The Trust refusal is drawn before the page knows whether trust is on, so naming "Trust" there could show the word to a trust-off firm. QA-1161 also asks for a permission other than "Invoice: show": the server checks exactly `agent/invoice:show` for this page (`api/src/client-money/reversals/routes.ts:20`), so any other name would be untrue. The fix says why instead. Question 1 below.
* `tests/qa/check_qa1160_qa1164_m3_ui.cjs` (qa's file, not edited): after this PR its QA-1164 line passes, and its QA-1161 and QA-1162 lines still fail on the heading points above. Its QA-1160 and QA-1163 lines are other rows.

Plan, as built:
* `api/src/platform/identity/keys.ts`: `keyWords` (the web's rule, `staff/contract.ts`), `missingWords`, `missingPermission(keys)` (403, `MISSING_PERMISSION`, `missing: [...]`). `guard.ts` calls it.
* `web/src/components/ui/no-access.tsx`: `isRefusal(e)` (a 403 with code `MISSING_PERMISSION`; any other 403 stays the page's error). `feature-off.tsx`: "Go to your home" (`data-feature-off-home`; `inline` leaves it out, as NoAccess does).
* `web/src/modules/platform/automation/automatic-messages-page.tsx`, `timings-page.tsx`: a refused read shows `NoAccess need={CONFIGURE_KEY}` (`data-auto-refused`, `data-timings-refused`).
* `web/src/modules/client-money/trust/home.tsx`: `TRUST_REFUSED_WHY` under the refusal.
* `web/src/modules/platform/frame.tsx`: `Place` drops the area crumb when the only crumb is App.tsx's "Page not found" (App.tsx itself is in #6906, #6883 and #6866, so it is not edited).
* `tests/sweep/known-findings.json`: QA-1180's and QA-1181's lines removed (the sweep prints FIXED for them otherwise).
* Updated suites: `check_adopt19_no_access_browser.ts` F (the banner's sentence is read from its title; the home link is required), `check_pf20s_automatic_messages_browser.ts` J1 (the officer sees the not-allowed state, not the error box).

Card rows: `api/src/platform/MODULE.rows/MINOR-BATCH-S6.md`, `web/src/components/MODULE.rows/MINOR-BATCH-S6.md`, `web/src/MODULE.rows/MINOR-BATCH-S6.md`. `module-cards.py pr` still names `api/src/MODULE.cases.md` at 41 lines: not touched here, the same on main, trimmed by #6958.

Docs read: none (no new library API).

## Done when
* `studio/tests/check_s6_refusal_states_browser.ts` exits 0 on an isolated copy (`PLATFORM_IDENTITY=local`): lines A (QA-1180, QA-1181, with break m1), B (QA-504), C (QA-1162), D (QA-1161, with review I1), E (QA-1164), each with its fail side.
* `check_adopt19_no_access_browser.ts`, `check_pf20s_automatic_messages_browser.ts`, `check_pf6_staff_browser.ts` exit 0.
* The reviewer approves the head.

US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the new check run on main's code (copy `s6` started from 3bc0a01d7 before any edit): 7 passed, 8 failed, exit 8. Every fix line failed: A QA-1180 and QA-1181 (no `[data-no-access]`, "Could not load"), B QA-504 twice (detail "…needs (agent/staff:manage)."), C QA-1162 twice (no home link; Enter stays on /money/to-move), D QA-1161 (no why line), E QA-1164 (trail "My account › Page not found"). The 7 that passed are the pure words lines, the fail sides and "no page error". One bug class per line group.

## Review rounds
Round 1, head fa9050d0a097473648c7f1f68b5d3f7e7fdfe9e3: reviewer **Changes** (1 Important, 3 Nit, 2 Pre-existing; journey 8.5/10), breaker **Approve** (2 Minor). Reports: `qa/reviews/claude-screens-minor-batch-s6.review.md`, `.break.md`.
* I1 (Important; the breaker's m2 is the same point): the Trust refusal's why line said "and the money held for them", untrue for a firm with trust off (AG-6-59). Fixed in round 2: "This page reads your clients' invoices, so it needs that permission." New line "S6 D QA-1161 review I1": a Read-only person in the trust-off Sample solo firm.
* m1 (Minor, breaker): any 403 on the two automation pages showed the not-allowed state naming "Template: configure". Fixed in round 2: only `MISSING_PERMISSION` does; NOT_LICENSED or a proxy's 403 stays the page's error. New lines "break m1" on both pages (a 403 NOT_LICENSED answered by the browser).
* N1 (Nit): `keys.ts`'s words rule copies the web's `keyWords`. Not fixed: the web contract imports the `@/` alias, which the Node check cannot load; the breaker compared both rules on dotted, dashed and malformed keys and they agree. Listed for a later row (one shared file the two import).
* N2 (Nit) and the breaker's observation: `frame.tsx` spots the not-found page by App.tsx's literal "Page not found". App.tsx is in #6906, #6883 and #6866; it should import `NOT_FOUND_CRUMB` once they merge. Line E catches a drift.
* N3 (Nit): `FeatureOff`'s `inline` has no caller. Kept: it mirrors NoAccess's, for a panel use, and costs one line.
* P1, P2 (Pre-existing): refused Team and Licences have no h1; a Read-only person in a trust-off firm gets the refusal before the feature-off banner. Both the same on main; later rows.

Mutation for round 2: the check run on round 1's `no-access.tsx` and `trust/home.tsx` (fresh copy): 14 passed, 4 failed, exit 4. The 4 are the two "break m1" lines and both D lines.

## Checks and results
* `tests/check_s6_refusal_states_browser.ts`: 18/18, exit 0 on a fresh copy of round 2 (round 1: 15/15, twice).
* `check_adopt19_no_access_browser.ts` 23/23 · `check_pf20s_automatic_messages_browser.ts` 52/52 · `check_pf6_staff_browser.ts` 93/93 · `check_adopt13_settings_hub_browser.ts` 45/45 · `check_adopt03_error_boundary_browser.ts` 88/88 · `check_adopt05_nav_shell_browser.ts` 43/43 · `check_fo7s3b_ledger_browser.ts` 40/40 · `check_fo7s3b_tomove_browser.ts` 32/32 · `check_fo7m_monthly_check_browser.ts` 16/16 · `journeys/j_20.ts` 66/66: each exit 0, each on its own fresh isolated copy.
* `check_pfr1_reports.ts` 72/72 · `check_bk3_frame.ts` 156/156 · `check_pf6b_permission_rules.ts` 42/42: exit 0.
* `journeys/j_6.ts`: 58/63 here. The 5 fails are its P1-A4 lines, which spawn `tsx` for `check_pf6b_permission_rules.ts`; this cloud copy has no `tsx` on PATH, so the spawn printed nothing. The same suite run directly (above) is 42/42. Every J-6 line that reads the Team refusal passes (it compares the page with the server's words, which still match).
* `check_all_screens_sweep_browser.ts`: 9/9, exit 0: 0 findings, QA-1180 and QA-1181 no longer seen.
* `typecheck.mjs` (api and web): no new type errors (15 known, 0 new), exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed` chose every suite (the guard is shared), so the touched files' suites ran by name, as above. The PR's own check runs the rest: `/run full` is owed once per head (staged for the Lead in `claude-screens-minor-batch-s6.pr-comments.md`).

## On the demo
At :4400, as a Case Officer: open /platform/automatic-messages and /platform/advanced/timings (the not-allowed state, "Template: configure"), /platform/team (the refusal in words). As the Owner: /platform/no-such-page (trail "Page not found"). As the Sample solo firm's Owner (trust off): Money › /money/to-move ("Go to your home").

## Questions
1. Question for the tech lead (QA-1161, QA-1162): may a refused or turned-off Money page name itself in its heading? AG-6-59 and FO-7m B6 say no trust-area name shows while trust is off, and a refusal is drawn before the page knows. My recommendation: keep "Money" and have qa narrow both rows to what this PR fixes (the why line, the way home), or a founder ruling if the page name matters more.
2. Question for the tech lead (QA-504's reach): the firm guard is fixed. Three firm-side refusals still word their own sentence with the raw key (`api/src/front-office/booking/settings/types.ts:213`, `timings.ts:152`, `api/src/case-notes/service.ts:309`; `check_fo3a2_feed.ts:134` reads the key in one of them). My recommendation: a small runtime row to move them onto `missingPermission`, updating that check.

Cost: US$0. Context share: about 55%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotdoHyEq2ubyVohXqH
