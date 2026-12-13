## Explainer
What changed: the 12 client-money and booking pages no longer use their own words when someone lacks the permission they need. They all show one shared "no access" state. The state says "You don't have access to this", names the missing permission in words (for example "Invoice: show", never `agent/invoice:show`), says "Ask your firm's Owner or Admin." and links home. When trust is off for the firm, Trust, To move and Monthly check show one shared feature-off banner ("Trust is turned off for your firm"). A refusal after an action (a 403 on save in the booking calendar and the consult record) now uses one shared sentence.
Why: ADOPT-19 (CR-884): each page worded its own refusal ("You don't have access to invoices.", "You do not have permission to do this. Ask an Owner or Admin.", "This page is not available for your firm."), so a person met six different refusals.
What could break: (1) a suite or a person that looks for the old sentences: the seven suites that asserted them are updated in this PR (listed under Checks); (2) every page keeps its own `data-*-refused` / `data-*-off` mark (passed through to the shared component), so selectors that only wait on the mark still work; (3) no page's rule changes: each page shows the state under exactly the same condition as before.

## What and why
Row ADOPT-19 (BACKLOG.md, S5 batch 3; R1.80 anchor; decisions P-992, the founder's "every angle" ask, P-526, LR-121). Lead 7's plan, 13 Dec.

Duplicate check: searched BACKLOG*.md (the row itself; batch 3's own duplicate line already searched "no-access state"), open PRs (GitHub search "ADOPT-19" and "no access": none naming this; the files of every open PR checked against the 12 pages and the two new files: none touch them), main's code at 1624c66b8 (no `NoAccess` or `FeatureOff` in `components/ui/`; `modules/platform/audit/activity-log-page.tsx` has a local `NoAccess` of its own, outside this row's 12 files, left as it is). None. `client-money/settings/card-payments/section.tsx` is not touched (#6762 and #6801 hold it).

Plan: (1) `components/ui/no-access.tsx`: `NoAccess` (`need` = the permission key, shown through the Roles page's own `keyWords`; `inline` drops the home link for a dialog or panel), `noAccessLine(key?)` for a refusal after an action; (2) `components/ui/feature-off.tsx`: `FeatureOff` (`feature` = the module's name); (3) the 12 pages onto them, same conditions; (4) the seven suites that asserted the old words; (5) the new check; (6) the module card row file; (7) `qa/built/ADOPT-19.md`.

Touch list: new `studio/web/src/components/ui/no-access.tsx`, new `studio/web/src/components/ui/feature-off.tsx`, new `studio/web/src/components/MODULE.rows/ADOPT-19.md`; `client-money/{monthly-check/page, invoices/list, exports/page, payments/list, to-move/page, trust/home}.tsx`; `front-office/booking/settings/{types-page, timings-page}.tsx`; `front-office/booking/calendar/{calendar-page, detail-panel, new-booking, consult-record}.tsx`; new `studio/tests/check_adopt19_no_access_browser.ts`; the seven suites under Checks; `product/qa/built/ADOPT-19.md`.

Docs read: none (no new library API; React Router's `Link` and Playwright calls already used in this app and its suites).

## Done when
`studio/tests/check_adopt19_no_access_browser.ts` exits 0 on a fresh isolated copy:
* a person without the page's key opening Trust, Booking types and Exports sees the same NoAccess state (one title) naming the missing permission in words and "Ask your firm's Owner or Admin."; fail: the Owner sees no NoAccess state on the same three pages;
* no raw key such as `agent/` appears in the page text;
* a grep of the 12 files finds no own refusal sentence left; fail: the grep catches a planted one;
* "Go to your home" is reached by Tab and Enter leaves the refused page (keyboard-only walk);
* axe-core 0 serious or critical; 375, 1024 and 1440 px with no sideways scroll; no page error;
* the existing browser checks of the 12 pages pass (the ones that asserted the old words updated here, named).
US$0, no live AI. Stop after 3 tries on the same failing step, then "Question for the tech lead" on the PR.

Mutation: the check was run with `client-money/exports/page.tsx` put back to its own `<Notice title="You do not have access to exports">`: "G pass: none of the 12 page files words its own refusal" failed and named the file and line. A Case Officer was first used for all three pages (the row's words): the check failed at once, because a Case Officer holds Trust's and Booking types' keys (see Questions).

## Checks and results
* `run-suites.sh --only` on c2da224180, exit 0: check_adopt19_no_access_browser 23/23, fo3st1_calendar 32/32, fo3st3_timings 52/52, fo3st3_types 56/56, fo7m_monthly_check 16/16, fo7s1_invoices 36/36, fo7s3a_p2_trust 34/34, fo7s3a_payments_trust 45/45, fo7s3b_ledger 40/40, fo7s3b_tomove 32/32, fo7s5_statements 30/30.
* On dfdd1f1e82 (only new-booking.tsx changed since c2da224180): adopt19 23/23, fo3st1 32/32.
* `npm run typecheck`: PASS, no new type errors. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` exit 0 (413 = base).
* Try 1 of the first run: fo7s3b_ledger DW8 and fo7s3b_tomove T8 failed on e8780e1c1c, because a named trust banner showed a trust word (AG-6-59). Fixed in c65935f4f6 and c2da224180.
* Not run here: `tests/journeys/j_39.ts` (one assertion moved to `[data-no-access]`).
* Review: round 1 Changes (I1, fixed); round 2 Block on e32c8b0a6f (I2, fixed in ecd5ef4e28). Breaker: Block on e8780e1c1c, then Approve on ecd5ef4e28 after the re-check; R2 Minor fixed in dfdd1f1e82. Records: `product/screens/adopt-19-no-access/`, gate lines in `product/qa/reviews/claude-screens-no-access.pr-comments.md`.

On the demo: after merge, at :4400 sign in as the Case officer and open Money › Exports (by its address, `/money/exports`): the shared state names "Billing: export" and links home. Cost: US$0, live AI off. Context share: about 40%.

## Questions
Question for the tech lead: round 3. Round 2 ended Block on e32c8b0a6f (I2: the shared booking hook named "Booking: create" on a refused Reschedule). The fix in ecd5ef4e28 is a one-line revert to the generic sentence. Round 3 needs your `Lead allows round 3:` line, for the same reviewer on the diff e32c8b0a6f..head. My recommendation: allow it, diff only.

Question for the tech lead: the row's Done when says "a Case officer opening Trust, Booking types and Exports sees the same NoAccess state". On main a Case Officer holds `agent/invoice:show` (Trust) and `agent/booking-event-type:list` (Booking types), and no starter role lacks all three keys (Read only lacks Trust and Exports; Billing and finance lacks Booking types; Case Officer lacks Exports). The row also says "no page's rule changes". So the check opens each page with a role that lacks its key: Trust as Read only, Booking types as Billing and finance, Exports as a Case Officer; all three show the same state. My recommendation: accept this reading; changing a role's keys to fit the test would change a rule, which the row forbids.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowuzDYv4qeorh54JJs
