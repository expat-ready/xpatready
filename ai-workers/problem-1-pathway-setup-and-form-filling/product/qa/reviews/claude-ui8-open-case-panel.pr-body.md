Title: screens: UI-8 (UI-SHELL-POLISH) — Open a case becomes the right panel, with groups and a linked problem summary

**What and why.** Row UI-SHELL-POLISH, PR **UI-8** (lane UI-SHELL-C, case and tabs; concept `product/screens/UI-SHELL-POLISH/concept.md` §11.1 "Dialog pattern" and §8, gap G21 from §13 and finding F4; founder look-OK P-1078, and P-1086 for the re-shot mockups `design/mockups/dialog-{1440,390,375}.png`). On main, Open a case was a centred modal holding 7+ fields, against TEAM-PATTERNS ("any pane that collects a value is a right panel, never a centred modal"). Only the Case team had a group. It said "Combination (released)", "frozen now" and "Sample names only in the prototype", and with recording on it still showed "Client A (simulated)" and "Demo release" (F4, P-1019). A refused opening showed the error twice, under the field and again in a toast over the fields, and focus stayed on the button.

**Order change, said plainly.** The brief's order is UI-6 → UI-10 → UI-9 → UI-8. UI-10 waits on https://github.com/expat-ready/xpatready/pull/7572 (SETTINGS-NO-TAB), which is still open: its last review asked for changes and one `pr-suites` part was red when I checked. UI-9 rebuilds the header and tab row that UI-6 (https://github.com/expat-ready/xpatready/pull/7634) introduces, and UI-6 is not reviewed yet. UI-8 touches neither, so I built it now instead of waiting. UI-10 comes next once 7572 merges, then UI-9 on top of UI-6.

**What a person can now do.** An Owner or case officer pressing **Open a case** gets a 560 px panel on the right (full width on a phone). It has a pinned header ("Open a case" and one line of purpose) and three bordered groups, each with a one-line purpose: **Program** ("What the client is applying for."), **Client** (name, your reference, the answering login) and **Case team**. Every field has its help under it, and "(optional)" is in words. The pinned footer has Cancel on the left and the one primary, **Open the case**, on the right. If the opening is refused, "There is a problem" appears at the top and focus moves there. Each line links to its field with the same words shown under that field, and following a link focuses the field. With nothing released, the Program select itself says "No program is set up yet. Ask your firm's Owner to set one up." With recording on, no "(simulated)" or "Demo release" is shown. With it off, a Demo release is still marked (QA-158, AGENTS rule 4).

**Plan (as built).**
1. `runtime/cases.tsx` NewCaseDialog: `Dialog … guard` becomes the team's `Panel` (`components/ui/controls.tsx`, which already exists: right-anchored, pinned header and footer, Close left / primary right). The old `guard` is now `confirmClose` with `sureOr` ("Discard your unsaved changes?" only once something was typed). It has the Program and Client fieldsets with purpose lines and help per field, and the case number line moves into the reference's help ("We give the case its number when it opens (C-… next)"). The error summary (`data-error-summary`, role alert, `tabIndex -1`, focused on a refusal) has links `data-error-summary-link` to the fields' ids. `errorsInPlace` stops the toast, because the summary already says it. The empty state sits inside a disabled select. `unSimulated` is applied to the client logins, and the Demo release mark is hidden only while recording.
2. `components/ui/controls.tsx` `Field`: an optional `id` (the summary links need stable ids) and `label` widened to a React node (so "(optional)" can be set in the muted tone). Both changes are additive, and no other caller changes.
3. `runtime/team.tsx` OpeningTeam (used only here): the same group shape and a purpose line ("Who works on the case. You can change it later from the case.").
4. 27 suites that drive this dialog now use its new words: "Combination (released)" → "Program", "Your own reference (optional)" → "Your reference (optional)", "Open case" → "Open the case", "Given when you open" → "We give the case its number when it opens", "Could not load the released combinations" → "Could not load the programs". A24-2's refusal check now reads the field's own note, because the summary repeats the same words as a link by design (BIC-13).

**Done when** (§11.1 and §8 UI-8; each line is a check in `tests/check_ui8_open_case_panel_browser.ts`, 27 checks):
* P1 right panel: at 1440 the right edge is the window's, the width is 560 px and it runs from the work area's top to the bottom. At 390 it is the full width.
* P2 pinned header with title and a purpose line. Three bordered groups in order (Program · Client · Case team), each with a legend and a purpose line.
* P3 help under each Program and Client field (aria-describedby), and "(optional)" in words.
* P4 pinned footer: Cancel left, "Open the case" right, and the latter is the panel's only filled button.
* P5 (G21, BIC-13): a refusal (empty name and a 1-character reference) shows the summary above the groups with focus on it. Two links carry exactly the words under their fields, following a link focuses its field, and no toast repeats the refusal.
* P6 (F4, P-1019): with recording on, the panel never shows "(simulated)", "Demo release", "Sample names only", "frozen now" or "Combination (released)". With it off, the Demo release is marked.
* P7 the empty state is inside the disabled select, and the primary is disabled.
* P8 Escape after typing asks first. Escape with nothing typed closes at once and gives focus back to "Open a case".
* P9 no sideways scroll in the panel or page at 390 and 320. axe WCAG 2.2 A/AA has no serious or critical violation at 1440, at 390, and with the summary shown.

**Mutation.** I dropped the focus move to the summary (`cases.tsx`), rebuilt a fresh copy and ran the suite: it exited 1 on "UI-8 P5 (G21): … and focus moves to it" (`focusOnSummary: false`). The change was then reverted.

**Checks (this cloud copy, 18 Dec; isolated copies, never :4400).**
* `check_ui8_open_case_panel_browser.ts` 27/27, exit 0.
* Suites that open a case through this panel: `check_v3b1_openable.ts` 25/25 (24/24 on a rerun once its release already existed), `check_a24_2_case_list_browser.ts` 39/39, `check_bk3_links_browser.cjs` 56/56, `check_b115_add_sponsor.cjs` 20/20, `check_bk4b_handoffs_browser.cjs` 45/45, `check_b78_sp_case_browser.cjs` 8/8, `check_c13_employer_link_browser.cjs` 28/28, `check_csdl1_deadlines_browser.ts` 23/23, `check_c617_stages_browser.ts` 42/42, `qa/check_qa412_cofiled_sponsor_name.cjs` all passed. All are on the final build.
* `qa/check_qa374_open_case_deadline.ts` 1/2: the open gap QA-374 (BUGS.md: "still on main 4cb1d34531, 1/2, exit 1", 16 Dec). This PR does not change it.
* Axe journey `check_pl11_a11y.ts` 250/250, exit 0.
* Film 1 walk (`tests/demo/capture-demo.ts`, golden copy, recording on): **12 of 12 scenes PASS**. As for UI-6, it ran without its video from an uncommitted copy with only `recordVideo` and the ffmpeg check removed (this image has no ffmpeg-1013, and its download hosts are blocked). The video run belongs on the Mac. Film 1 does not open this panel.
* `npm run typecheck`: web 0 errors; api 15 known, 0 new. eslint on the changed web files and the new suite: clean. `graph.mjs --check` exit 0. any ratchet 413 (baseline 433).
* The other renamed suites (`check_stray_signin_gate_browser.ts`, `check_minor_batch_s1.ts`, `check_s5_slice2_browser.cjs`, `check_bk3_client_browser.cjs`, `journeys/j_74.ts`, the `tests/runtime/*` and `tests/qa/*` files listed in the diff) were not run here. They are long walks, and the PR's suites run them. Their changes are only the five word swaps above.

**Before and after** (`product/screens/UI-SHELL-POLISH/design/built/`, recording on, the Owner signed in, the configured checkpoint): `ui8-open-case-before-{1440,390}.png` (main `5aea3d876a`) and `ui8-open-case-after-{1440,390}.png`, plus the refused state `ui8-open-case-after-problem-{1440,390}.png`. The three 1440 shots are reduced to 256 colours to stay under the push guard's 300 KB (LR-162). Mockup: `design/mockups/dialog-1440.png`, `dialog-390.png`.

**Not done here, with why (never silent):**
* **"Client's email (optional)"** (in the mockup, "We send the questionnaire link here") is not added. Opening a case takes no email today (`POST /runtime/cases`), so this is a server and contract change, not the dialog pattern. It needs its own row.
* **"Why is mine missing?"** beside the Program help is not added: no page answers it yet. The help says which programs appear.
* **The refusal's words are the server's** ("Give the principal applicant a display name."), not the mockup's "Enter the principal applicant's name, as on their passport". Changing them is a copy change in the API's validation (copy batch C-4).
* **The release stays in the option** ("Express Entry stream · Release 4"). QA-38 and V3-B1's checks name the release a case opens on.
* **The other panels** (Add a lead, Change plan, Business address, Invite, Upload) are §11.1's "then the other panels". This PR is Open a case only, as the PR split says ("Open a case first").

**Duplicate check:** BACKLOG (UI-SHELL-POLISH, A24-2, V3-B1, IR-15), open PRs and branches (`claude/*open-case*`, `*ui8*`: none). No other open PR touches `NewCaseDialog`.

**Docs read:** none. No new library API: Radix Dialog through the existing `Panel`, `sureOr` as other panels use it, and `useAction`'s existing `errorsInPlace`.

**Card:** `web/src/runtime/MODULE.rows/UI-8.md` (entry point, test).

**On the demo:** Cases › Open a case: the panel opens on the right. Leave the name empty and press Open the case to see the summary.

**Cost:** US$0; live AI off.

**Questions for the tech lead:**
1. Client's email at opening (the mockup's field): should it be a new row (server and contract), or dropped from the mockup?
2. Order: is it OK that UI-8 went ahead of UI-10 and UI-9 while 7572 and 7634 wait?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoYj7qP8SGyk9u1bGV
