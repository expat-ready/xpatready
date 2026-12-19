Title: screens: UI-8b (UI-SHELL-POLISH) — Add a lead, Business address, Change plan and Invite people take the right-panel pattern of Open a case

**What and why.** Row UI-SHELL-POLISH, PR **UI-8b**, the last part of UI-8 (lane UI-SHELL-C3; brief `product/night/briefs/2026-12-18-23.md` on branch lead/2026-12-18-l21b, and `design/briefs/switch-2026-12-18/lead19-brief-ui-8b.md`; concept `product/screens/UI-SHELL-POLISH/concept.md` §11.1 "Dialog pattern": "Applies to every panel and dialog: Add a lead, Change plan, Business address, Invite, Upload"; gap G21; founder decisions P-1107, P-1078, P-1086; mockups `design/mockups/dialog-{1440,390}.png`). Item: R1.80. UI-8 (https://github.com/expat-ready/xpatready/pull/7679) moved Open a case to the right panel and gave it groups, a linked problem summary and the footer order. The four panels below were already right panels, but each one looked and behaved differently: no groups (or plain ones), "(optional)" as part of the bold label, "Close" or a ghost "Cancel" in the footer, and a refusal shown as a red box at the bottom (Change plan, Business address) or by moving focus to one field, with no list of what to fix.

**What a person can now do.** In Add a lead, Business address, Change plan and Invite people:
* The fields sit in bordered groups, each with a legend and one line of purpose: Add a lead has **Person** and **Enquiry**; Business address has **Street** and **City and province** ("Country: Canada."); Change plan has **Period** and **Plan**; Invite people has one group per **Person N**.
* "(optional)" is said in words in the muted tone: Last name, First note, Unit, Name.
* The footer has **Cancel** (the secondary button; it was "Close" on Business address and Invite people) on the left and the one primary on the right, named for the act as before (Save lead, Save address, Send invitation, Pay … and change).
* A refusal shows **"There is a problem"** at the top, and focus moves there. Each line about a field carries the words shown under that field and is a link; following it focuses the field. Change plan's refusals (declined card, nothing changed) have no field, so the line is plain text, with Update card or pay beside it.

**Plan (as built).**
1. New `web/src/components/ui/form-panel.tsx`: `PanelGroup` (the bordered fieldset of UI-8, legend 16/600 and a purpose line), `ErrorSummary` (UI-8's summary: role alert, focus on each new refusal, `data-error-summary-link` lines), `optional(label)`. It uses `Field`'s `id` and node `label` from #7679.
2. `sales/add-lead-panel.tsx`: groups, field ids, the summary for the panel's own checks, the server's field refusals and its form refusals (was: focus on the first invalid field, and a Notice for a form refusal). The 409 "may already be on file" box is unchanged: it is a choice, not an error.
3. `saas/address-panel.tsx`: groups, the summary lists each refused field in form order with the server's words for that field (was "Check these: Postal code." at the bottom and focus on the field), Close → Cancel.
4. `saas/plan-change-panel.tsx`: Period and Plan as groups, the refusal moves from the bottom to the summary at the top.
5. `staff/invite-panel.tsx`: each person is a group; the summary names each flagged row ("Person 1: This person is already on your firm's staff.") and links to its Email or Name field, with the form's own sentence ("Not everyone was invited. …") under it; Close → Cancel.
6. Suites that pinned the old behaviour now pin the new one: `check_fo4al_add_lead_browser.ts` AL2 (focus on the summary, its link to Source), `check_pf5s2_billing_browser.ts` DW3 (focus on the summary, its line has the postal code's words, the link focuses the field) and DW5 (Cancel in place of Close), `check_copy_c2_billing_words.ts` row 57 (the address lists each field with its own words; the tax numbers form keeps its line), `journeys/j_20.ts` W1 break m5 (focus on the summary, its first line reaches row 1's Email), `journeys/j_27.ts` W3 and `check_fo4al_add_lead_browser.ts`'s later "Pick a source." wait (the words now show twice, at the field and in the summary: `.first()`).

**Done when** (each line is a check in `tests/check_ui8b_panels_browser.ts`, run for every panel at 1440 and 390 px):
* Q1 the team's right panel: 560 px at 1440, the full width at 390, against the window's right edge.
* Q2 bordered groups with legends, the first with a purpose line.
* Q3 "(optional)" in words and in the muted tone (Change plan has no optional field).
* Q4 Cancel, and no "Close" button, left of the one filled button.
* Q5 a refusal shows "There is a problem" above the groups with focus on it; a field's line carries that field's words and focuses it (Change plan: says nothing was changed).
* Q6 no sideways scroll at 390; axe WCAG 2.2 A/AA: no serious or critical violation in the panel with the summary shown, at both widths.
* The check passes twice on a fresh isolated copy and fails on origin/main; the axe journey `check_pl11_a11y.ts` passes; CI green; a fresh Opus reviewer approves the head.

Stop after 3 tries on any step.

**Mutation.** I removed the focus move in `ErrorSummary` (`components/ui/form-panel.tsx`), rebuilt a fresh copy and ran the check: exit 1, the 8 Q5 "focus moves to it" checks failed (all four panels at both widths). Reverted.

**Checks** (this cloud copy, 18 Dec; isolated copies, never :4400; head rebuilt on origin/main 62d5e9288f after #7679 merged).
* `check_ui8b_panels_browser.ts` on a fresh isolated copy, twice (round-1 head, 67 checks): **67/67, exit 0** and **67/67, exit 0**; after the round-1 fix it has 73 checks (see below).
* The same check with the four panel files put back to origin/main: **33/67, exit 1** (34 failed: Q2-Q5 for every panel; Q1, Q6 axe and no page error pass on main).
* `run-suites.sh --only` (before the rebase, the same two commits on main + #7679): `check_fo4al_add_lead_browser.ts` 27/27, `check_fo4_sales_browser.ts` 47/47, `check_fo9s_duplicates_browser.ts` 32/32, `check_ir15_confirm_dialog_browser.ts` 15/15, `check_pf16_plan_change_browser.ts` 34/34, `check_pf4dn_invite_name.ts` 15/15, `check_pf5s2_billing_browser.ts` 55/55, `check_pf6_staff_browser.ts` 93/93, **axe journey `check_pl11_a11y.ts` 250/250 (0 problems)**, `check_ui8b_panels_browser.ts` 67/67. `check_copy_c2_billing_words.ts` failed row 56 there (it matched the old code shape of an unchanged sentence); fixed in the second commit, now 18/18.
* Journeys: `j_20.ts` 66 passed, exit 0; `j_27.ts` 11 passed, exit 0.
* **Review round 1** (fresh Opus reviewer on 86a262c9bf: Changes; `product/screens/UI-SHELL-POLISH/review-ui8b.md`), answered in the next commit:
  * I1, Business address: the summary said "This is required." three times without naming the fields. The panel now names the field in the same words on the field and in the summary ("Enter the street number.", "Enter the city.", "Postal code is not in the expected format.").
  * I2, Invite people: a duplicate row's summary line and its field used different words. Both now come from one helper: the server's flag when there is one, otherwise the form's own "This email is already on another row."
  * Nit, the j_27 and fo4al waits for "Pick a source." now read the field's own note (`#add-lead-source-note`), not the first match.
  * Fail test: the check now leaves two address fields empty, puts the same email on two invite rows, and requires every summary line to carry its field's words with no two lines the same. Against round 1's panels it ran **69/73, exit 1** (I1 and I2 at both widths). With the fix it runs **73/73, exit 0**. After the fix, `check_fo4al` 27/27, `check_pf5s2` 55/55, `check_pf6` 93/93, `check_pf4dn` 15/15, `check_copy_c2` 18/18, `j_20` 66 passed with exit 0, `j_27` 11 passed with exit 0, and web lint exit 0.
* **Review round 2** on 6627a28c11: Approve, 0 Important (record in `review-ui8b.md`). Its optional Nit is in the next commit: a refused postal code now says "Enter a postal code like A1A 1A1." on the field and in the summary. Re-run: `check_ui8b_panels_browser.ts` 73/73, `check_pf5s2_billing_browser.ts` 55/55, `check_copy_c2_billing_words.ts` 18/18, exit 0. A fresh reviewer checks that head.
* `tsc --noEmit` (web) 0 errors; `npm run lint` (web) exit 0; `graph.mjs --check` exit 0; any ratchet 413 (base 413).
* Not run here: the rest of the browser suites `select-suites.mjs` picks (a new shared web file selects every browser suite); the PR's own check runs them.

**Before and after** (`product/screens/UI-SHELL-POLISH/design/built/`, the Owner signed in, each panel just after its refusal; 256 colours to stay under the push guard): `ui8b-<panel>-before-problem-{1440,390}.png` (the panels as on main) and `ui8b-<panel>-after-problem-{1440,390}.png`, for `add-lead`, `address`, `plan-change` and `invite`. Mockup: `design/mockups/dialog-1440.png`, `dialog-390.png`. They match the mockup's shape: groups with a 16/600 legend and a purpose line, the summary at the top in the danger tone with underlined links, Cancel left and the primary right in the pinned footer, the full width at 390.

**Not done here, with why (never silent):**
* **Upload template** (`front-office/retainers/templates-page.tsx`) is in §11.1's list and in Lead 19's brief, but not in Lead 21's Touches line (one lane per file, P-1078). Left for a follow-up; question 1 below.
* **Cancel after typing** still closes without asking on Add a lead, Change plan and Invite people (Escape, the overlay and X ask). That is row PANEL-CANCEL-DIRTY (after Sunday), one change to the shared pattern.
* **Business address** still asks with the browser's own confirm (`window.confirm`), not the app's (IR-15). Unchanged here to keep this PR to the pattern; it is a one-line follow-up.
* **Open a case** (`runtime/cases.tsx`) keeps its own copy of the summary and groups: the brief forbids touching that file. Moving it onto `form-panel.tsx` is a later one-file change.
* Primary button words are unchanged: they already name the act.

**Duplicate check:** searched BACKLOG.md and done rows (UI-8b, UI-SHELL-POLISH, PANEL-CANCEL-DIRTY), qa/BUGS.md, open PRs and branches (`*ui8b*`, `*ui-shell-c3*`: none besides #7679, which this builds on), and main's code (`form-panel`, `ErrorSummary`, `PanelGroup`: none). None.

**Docs read:** none (no new library API: Radix Dialog through the existing `Panel`, React only).

**Card:** `web/src/components/MODULE.rows/UI-8b.md` (entry points, test).

**On the demo:** Sales › Leads › Add a lead, press Save lead with nothing typed. Settings › Plan and billing › Edit address, postal code 12345. Settings › Team › Invite people, an email already on the staff.

**Cost:** US$0; live AI off.

**Questions for the tech lead:**
1. Upload template: a follow-up row UI-8c for `templates-page.tsx` (my recommendation: yes, same pattern, one small PR), or leave it out of UI-8?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPmGWtrBrdNKaPSMM7
