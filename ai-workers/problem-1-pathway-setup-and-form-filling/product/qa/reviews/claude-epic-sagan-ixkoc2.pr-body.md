Title: screens: bulk Minor fixes, group J (narrow screens and layout) — QA-1331, QA-1290

No migration, no schema, no shared contract, no money or permission change. Bulk Minor lane J (narrow screens and layout), started by Founder desk 2 on the founder's ask (16 Dec, and again 17 Dec 06:2x IST: bulk PRs so the open-bug count moves). Item: none (lead). Film-first queue hold: this PR stays a draft and out of the merge queue until the tech lead says the Film 1 path has merged.

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/MODULE.rows/QA-1331.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/modules/platform/frame.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_qa1331_phone_name_browser.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_pf30s_find_box_browser.ts ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-epic-sagan-ixkoc2.pr-body.md

`python3 -I tools/touch-overlap.py` on that list: exit 0 (GraphQL is refused in cloud sessions, so the 50 open PRs' files were read over REST into TOUCH_PRS, 498 files; the same run on `team-page.tsx` exits 1 naming #7449, so the file list is live).

## What and why
Duplicate check: searched the 50 open PRs' titles and bodies (records PRs included), the `qa/reviews/*.pr-body.md` of every origin `claude/` branch pushed since 15 Dec, `BACKLOG*.md` and `qa/BUGS.md` for these rows' IDs; no open PR is bulk Minor lane J or of this kind (read origin/main 9787a65dd2 at 06:21 IST 17 Dec).

**The map (step 1, before any edit, on origin/main 9787a65dd2, isolated golden copy :4441).** `qa/BUGS.md` holds 211 open Minor rows; 19 match narrow-screen and layout words. Of those:

| Row | Still happens on main? | File(s) its fix needs | Taken? |
|---|---|---|---|
| QA-1331 staff header clips the person's name at 390 px | yes: `[data-staff-name]` is 6 px wide at 390 ("E"), 0 at 375, 30 at 414 | `web/src/modules/platform/frame.tsx` | **taken** |
| QA-1290 PF-30s F12 "placeholder is not cut off" fails at 768/850/1024 | yes: the check reads 30, 30, 6 px; the text area is really 146 and 190 px for a 132 px placeholder (Chromium's `clientWidth` of an `<input>` already leaves out its padding, and the check takes the padding off again) | `tests/check_pf30s_find_box_browser.ts` | **taken** |
| QA-505 Team table squeezes Name and Email at 375 px | yes: Name 58 px, Email 55 px | `team-page.tsx` | dropped: open PR #7449 (bulk lane D) changes `team-page.tsx` |
| QA-426 Studio person picker 47 px at 375 px | yes: picker 62 px, reads "Confi…" | `components/frame.tsx`, `App.tsx` | dropped: open PR #7355 changes both |
| QA-1115 combination tab row wraps at 1024 px | yes: "Review and release" alone on a second line (tab row 77 px tall at 1024, 39 at 1280) | `pages/combination.tsx` | dropped: open PR #7355 changes it |
| QA-1313 Configurator first look | the layout part no longer happens: at 1440 the card's path wraps whole ("Retail › Temporary residence › Visitors › Visitor visa"); the rest of the row is wording | — | skipped: not this kind |
| QA-813 | named by open PR #7449 (lane D) | — | skipped |
| QA-394, QA-385, QA-1350, QA-1111, QA-1122 | named by open PR #7485 (lane H) | — | skipped |
| QA-282, QA-190 | named by open PR #7453 (lane G); QA-190 also by branch `claude/dazzling-franklin-xvejt7` | — | skipped |
| QA-413 | named by branch `claude/blissful-knuth-wzkivt`'s body | — | skipped |
| QA-1330, QA-1304, QA-1309, QA-236, QA-217, QA-1141, QA-1351 | match a width word only in passing; not layout | — | not this kind |

So this lane has two rows, not 10 to 15: the other narrow-screen rows are claimed by open lanes or their files are changed by open PRs.

Plan:
1. QA-1331: below 640 px the person's name sits above Sign out (two short lines in the 56 px bar), cut at Sign out's width with the whole name in its tip, instead of being squeezed to one letter beside it; at 640 px and up the header is exactly as before (the wrapper is `display: contents` there). Only the firm's own frame; no shared component.
2. QA-1290: the check measures the input's text area from its drawn width less borders and padding (the same as the browser draws the placeholder), and a negative control proves the measure still catches a box too short for its placeholder.

Docs read: none (no new library API).

## Done when
* **QA-1331** (commit 39bfa7ec9f): `tests/check_qa1331_phone_name_browser.ts` (new). On main 9787a65dd2 it FAILS 11/30 (at 375 px the name is 0 px wide, at 360-600 px it sits beside Sign out, no tip); on this branch 30/30. It checks 360, 375, 390, 414 and 600 px (name shows at least its first word, above Sign out, in the viewport; Sign out whole; tip = whole name; no sideways scroll), 320 px (name gives way as before), 640, 1024 and 1440 px (unchanged: one row, whole name at 1024 and 1440), and axe (WCAG 2.2 AA) on the header at 390 and 1440: 0 violations. At 390 the header now reads "Sample immi…" and the first word and a half of the Owner's Sample name over "Sign out" (was "Sample im…" and "E").
* **QA-1290** (commit 26abfdbbef): `tests/check_pf30s_find_box_browser.ts` F12 "the placeholder is not cut off" measured 30, 30 and 6 px at 768/850/1024 on main (the same formula in a probe on the golden copy: input 192 px drawn, `clientWidth` 146 = already without its 44 px padding, then less the padding again); now it measures the drawn width less borders and padding (146 and 190 px of room for a 132 px placeholder: 0), and a new negative control per width (768, 850, 1024) shrinks the box by 80 px and must report a cut. The whole check: 101/101 on this branch (it also walks the header with a long name at 320-1024 px, so it covers QA-1331's change).
* Module card: `web/src/MODULE.rows/QA-1331.md` names the new check (P-712). `module-cards.py pr` still prints `api/src/MODULE.cases.md: 41 lines, over 40`: that card is 41 lines on main 9787a65dd2 and this PR does not touch it.
* `run-suites.sh --only` for the touched areas (every suite that reads the firm's staff header or its find box), on fresh isolated copies: on 574a0ced4d, 11 suites PASS (adopt03 88/88, adopt05 43/43, aud4s 63/63, fo4 47/47, ir3 19/19, pf30s 101/101, pf31 76/76, pf5t 35/35, pf6 93/93, pf6a 52/52, qa1302_firm_frame 32/32) and the new check was refused by the runner (its usage line had `--ttl 30` between `start` and the settings); usage line fixed, then on the head `run-suites.sh --only "check_qa1331_phone_name_browser.ts check_pf30s_find_box_browser.ts check_ir3_header_browser.ts"`: exit 0 (30/30, 101/101, 19/19).
* Stop after 3 tries on any one bug, then drop it and say why here: no bug needed more than 2 tries; QA-505, QA-426 and QA-1115 were dropped before any edit (open PRs change their files, see the map).

Mutation: QA-1331's wrapper `grid shrink-0 justify-items-end sm:contents` set to `contents` at every width (name back beside Sign out) -> `check_qa1331_phone_name_browser.ts` FAILS 15/30 (N1 at 360-600 px: name not above Sign out, Sign out pushed off screen, no tip); restored -> 30/30.

## Review
* Round 1 (screen-reviewer, head 574a0ced4d): **Approve**, 0 Important, 3 Nit, journey 9.5/10. Nit 1 (`sm:leading-normal` made the name's line 21 px from 640 px, 1 px off the old row): fixed with `sm:leading-5` in the next commit. Nit 2 ("US$0" mangled by the shell in this body): fixed. Nit 3 (the run-suites line still "(running)"): filled in above. The reviewer's question (on phones the whole name is only in the hover tip, as the firm name already is) is left to the tech lead: a row only if the whole name must be reachable on phones.

## Checks
* Walk like a person at 1440 and 390 px on an isolated golden copy (:4441, recording on): sign in as the Owner › Home › Cases › a case › Sign out: exit 0; the 1440 header is unchanged ("Sample immigration firm", find box, bell, ?, the Owner's Sample name, Sign out).
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413.
* Contrast/axe on the shared part touched (the firm's staff header): axe WCAG 2.2 AA on the header at 390 and 1440 px, 0 violations (in the new check), and PF-30s F12's axe on the top bar at 320, 375, 768, 850 and 1024 px with a long name: PASS. No colour or token changed.

## On the demo
:4400 › Your firm › sign in as the Owner › Home at a phone width (390 px): the name reads above Sign out.

US$0, live AI off.
