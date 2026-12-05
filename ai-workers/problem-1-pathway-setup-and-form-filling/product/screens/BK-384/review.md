# BK-384 review, round 1: ExpatReady with the area's name (P-926)

Commit reviewed: `4cb626f138579950af02bd080ecbd8e10bd69fd7` (branch `claude/adoring-rubin-bh2juq`), diff `origin/main...4cb626f1`.
Reviewer: Opus screen reviewer, fresh context (did not build it). Rules: root `REVIEW.md` first, then the screen-review skill.
Evidence: my own isolated copy `bk384r` on :4477 (live AI off, local identity; stopped after), a Playwright walk of my own,
and the builder's two checks re-run on my copy: `check_demo_link.ts` 9/9, `check_bk384_names_browser.ts` 30/30.

**2 Important, 3 Nit, 2 Pre-existing.** Verdict: **Ship after fixes** (Changes). Not a risky PR (no money, permissions, schema or CI).

## Done when, line by line
1. Grep: met. No on-screen hit in `web/src` or `index.html`; the test strips comments and has its own fail line.
2. Tab title and header on Content, Cases and Console: met. Walked: "Immigration programs · ExpatReady · Content",
   "ExpatReady · Cases", "Firms · ExpatReady · Console"; the header shows the ExpatReady logo with the area's name beside it.
   But the new Cases title leaks onto other areas' pages (Important 1).
3. Staff Home reaches every Release 1 screen through the left menu: met when signed in (each of the 11 Work links lands).
   One entry is a dead end for every firm staff member, and N3 cannot see that (Important 2).

## Findings
1. **Important: the tab keeps the Cases name after you leave Cases** (bug class: missing effect cleanup).
   `web/src/components/frame.tsx:105` sets `document.title` for the case area but never puts it back on unmount, and the
   staff pages set no title of their own. Walked: Home › Work › Cases, then Back to Home: the tab reads "ExpatReady · Cases"
   on Home; Work › Leads: still "ExpatReady · Cases". Before this PR the tab read the app's name there. The same cause in
   `App.tsx:85` leaves "Immigration programs · ExpatReady · Content" on the staff Home after the new "Staff home" link (walked
   too). That part is older, but the line is in this diff and the fix is the same.
   Fix: return a cleanup from both effects that sets `document.title = APP_NAME` (as `modules/system/frame.tsx:101` restores
   it), and add a pass/fail step to `check_bk384_names_browser.ts`: Cases, then Home, gives a tab without "· Cases".
2. **Important: the firm staff menu sends every firm user to a page that refuses them, and demo links sit unmarked in the
   product menu** (bug class: dead-end link; EXPERIENCE §1 [M] "Demo chrome visually separate").
   `modules/platform/home/release-one-menu.tsx:20` puts "Content" (`/`) in every signed-in firm staff member's Work menu.
   Walked as the Representative: Work › Content opens "This page is for the configuration people", and the console logs
   403s. Content belongs to ExpatReady's own staff, never to a firm. "Pricing" (`:19`, the public sign-up page) and "Public
   booking page" (`:13`, the visitor's view) are demo cross-links too. The old box was a separate DEMO-LINK block; now these
   three sit inside the product's own menu with nothing to set them apart. N3 passes because it checks only the address.
   Fix: drop "Content" from `WORK_MENU` (Studio people reach Content from `/`). Then either drop Pricing and Public booking
   page, or put them in a visibly separate "Demo" group, as the Studio's own Demo group is. Make N3 fail on a refusal
   notice as well as on "page not found".
3. **Nit: the Work group is hard to find.** At 1440×900 it starts under the 20 My account entries, and only "Leads" shows
   above the fold. At 1024×768 none of it shows. At 375 px its row has no heading, so it reads as part of My account
   (`modules/platform/frame.tsx:76`, screenshot `home-375.png` on my copy). Fix: put Work above the settings entries, and
   give the small row a "Work" label.
4. **Nit: the console's place line still says "ExpatReady console"** while its header says "Console" and its tab
   "ExpatReady · Console" (`modules/system/frame.tsx:92`, walked: "ExpatReady console › Firms"; also `system/contract.ts:36`).
   Fix: "Console".
5. **Nit: the Studio menu's group "Your firm"** (`App.tsx:107`) is shown to ExpatReady's own content staff, who have no
   firm. Fix: a neutral group name, for example "Firm screens" or the Demo group.
6. **Pre-existing: the staff frame's header shows the firm key "sample-firm"**, not the firm's name
   (`modules/platform/frame.tsx:115`; the builder names it; audit #5142 has the finding). Not this row.
7. **Pre-existing: "Expat Ready" (two words) in the tab and text of the sign-in, sign-up, pricing and invitation pages**
   (`pages/sign-in.tsx:20`, `signup/*-page.tsx`, `simulated-people.ts:10`). This goes against P-926 ("ExpatReady everywhere")
   but is outside this row's grep. This is the builder's Question 2; one sweep row.

## Questions (work left out, for the Lead's rows)
* Work menu filtered by keys (builder's Q1): today the Case officer sees "Web form" and gets "Owners and Admins only".
  This was already true of the box, so it is not a finding. Agree with a follow-up row.
* Client area pages (`area="client"`) set no tab title: they keep whatever the last page set. Same class as Important 1.

## Other checks
* Old words in other suites: none left. The server log line "Product Studio on http" (pf0bp, pf12, pf12b, pf24, pf24w) is
  a log line, not on screen. fo3w asserts it is absent, which still holds.
* Workspace tabs (PF-31, workspace tabs): the Cases effect is gated on `useTabActive()`, as `App.tsx` is. I could not walk
  two case tabs (no cases on a fresh copy), so this rests on reading the code.
* 375 / 400 / 1024 px: no sideways scroll. axe (WCAG 2.2 A/AA) on the signed-in Home: 0 violations. Keyboard: Work › Leads
  is reached by Tab (27 presses) and opens with Enter.

## D1–D20 (1–5)
D1 4 (all three Done-when met; Important 1 and 2 are side effects) · D2 n/a (no data written) · D3 5 (one `APP_NAME`/`appName`/`tabName`)
· D4 n/a · D5 4 (reload keeps titles; stale title after leaving) · D6 n/a · D7 n/a · D8 3 (tab names the wrong area
after leaving Cases) · D9 3 (Work below the fold, Content dead end) · D10 4 (Nits 4, 5) · D11 4 · D12 4 · D13 4 (axe 0,
no sideways scroll; unlabeled Work row at 375) · D14 4 · D15 5 (no request added) · D16 3 (N3 passes on a refusal page; no
leave-the-area title step) · D17 simulated only · D18 n/a · D19 4 · D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
N/A: this row changes the shell's name, tab title and a staff menu, not a case-side screen's content. The Cases header and
title were walked (1440 px) and are covered above.

## Could not check
A real screen reader; two workspace tabs on Cases (no cases on a fresh copy); 200 % zoom in a real browser (simulated by
the 400 px and 375 px widths); an intended user's unaided walk (D17, D20 stay with the founder).

Journey score: **7/10** (`journey-test-reviewer-2026-12-05.md`), below 8, so not a pass.

Reviewer: Changes 4cb626f138579950af02bd080ecbd8e10bd69fd7

## Round 2 (diff only: `4cb626f1..7b38d947377d130049b5017f28d9682024b5bd61`)

**0 Important, 1 Nit, 0 Pre-existing.** Verdict: **Ship** (Approve). Evidence: my own isolated copy on :4477 at the new head
(stopped after). `check_bk384_names_browser.ts` 33/33 and `check_demo_link.ts` 10/10 on my copy, plus my own walk.

Round-1 findings:
* **1 (Important), fixed at the root cause.** `components/frame.tsx:106-110` and `App.tsx:86-90` now reset the tab to
  "ExpatReady" when their effect cleans up. Walked: Home › Cases ("ExpatReady · Cases"), then Back to Home ("ExpatReady"),
  then Leads ("ExpatReady"); Content › Elsewhere › Staff home also gives "ExpatReady". Content workspace tabs (Fields, then
  Ctrl-click Forms, then switching between them) give "Fields · ExpatReady · Content" and "Forms · ExpatReady · Content".
  React runs every cleanup in a commit before any new effect, so the hidden tab's reset never overwrites the shown one.
  N4 fails without the cleanup.
* **2 (Important), fixed.** `release-one-menu.tsx`: Content is gone from the staff menu. Public booking page and Pricing
  are in `DEMO_MENU`, drawn as a dashed "Demo · public pages" group (side menu) and a "Demo" row (375 px). axe found 0
  violations at 1440, 1024 and 375 px. N3 now fails on a refusal notice, and `check_demo_link` fails on a link to `/`.
* **3 (Nit), fixed.** Work comes first. At 1024×768 the whole group ends at y=380. At 375 px each row has a visible label
  (Work, My account, Demo), with no sideways scroll.
* **4 (Nit), fixed.** The console's place line reads "Console › Firms"; the signed-out heading reads "Sign in to ExpatReady ·
  Console". `check_pf17_console_browser.ts` reads `COPY.signInTitle`, so it follows the change.
* **5 (Nit), fixed.** The Studio menu group is now "Elsewhere".

New, inside this diff:
8. **Nit: Home is no longer the first entry of the staff menu** (`modules/platform/frame.tsx:85-86`). Work now sits above
   My account, so Home comes after the 8 Work links. `check_pf18h_home_browser.ts:274` still passes only because it reads
   the first link inside the My account nav (bug class: test scope narrower than its claim). Fix: either move Home above
   Work, or reword the PF-18h check to say "first entry of My account". This is the Lead's call. It came from my round-1
   Nit 3 and does not block.

Journey score after the fixes: 9/10. Next step obvious 1, feedback and state 1, error recovery 1, accessibility and
sizes 1, visual quality 1; plain words stays ½ (Pre-existing 7, "Expat Ready" written as two words on Pricing's tab).

Reviewer: Approve 7b38d947377d130049b5017f28d9682024b5bd61

## Round 2b (diff-only, CodeQL): `2f75bec3..ac142c6a78272b185d56dade256fb7c303622dc8`

The Lead asked for this on #5163. Between 7b38d94 and 2f75bec only records changed (review.md, pr-comments.md,
pr-body.md). This diff is one file: `tests/check_demo_link.ts:50-54`. It drops the `<!--…-->` replace from `strip()`,
which CodeQL alert 165 flagged ("Incomplete multi-character sanitization"), and rewords the comment above it.

**0 Important, 0 Nit, 0 Pre-existing.**
* **Nothing lost.** `git show ac142c6:…/web/index.html` has no `<!--`. `git grep "<!--"` over `web/src` and
  `web/index.html` at ac142c6 finds none.
* **Fails closed.** A phrase inside an HTML comment is now counted as on screen, never silently passed. I probed the new
  `strip` with node:
  * `<!-- Product Studio -->` is caught.
  * `<title>Pathway Configurator</title>` is caught.
  * `<p>Release 1 screens</p>` is caught.
  * `// Product Studio` is still ignored.
* **The test passes.** `check_demo_link.ts` on ac142c6: 10/10, including its own fail line.
* **No dependants.** No other suite imports this `strip()`. The other `strip` names in `tests/` are their own local
  functions.

Reviewer: Approve ac142c6a78272b185d56dade256fb7c303622dc8

## Round 2c (diff-only, types): `ac142c6a..68e2787f88eca2d45cbcfe62e0f1aba06d4df3d5`

The code in this diff is a pure rename: `release-one-menu.tsx` becomes `.ts` (similarity 100 %), and three references
follow it:
* the test import in `check_bk384_names_browser.ts:21`;
* the read path and header comment in `check_demo_link.ts:2,33`;
* `MODULE.rows/DEMO-LINK.md`.

The other files in the diff are records only. This fixes the root cause of the failed `types` check: the api project's tsc
compiled a `.tsx` file without `--jsx` (TS6142). With TS6142 gone, the two TS7006 errors on `l` should go with it.

**0 Important, 0 Nit, 0 Pre-existing.**
* **No JSX left.** `git show 68e2787:…/release-one-menu.ts` has no JSX and no React.
* **No stale reference in code.** `git grep "release-one-menu\.tsx" 68e2787` under `prototype/`, `.github/` and `.claude/`
  finds nothing. The only hits are records: this review, the journey report, the PR body and history.
* **Nothing imported it by its extension.** `modules/platform/frame.tsx:13` imports `./home/release-one-menu` without an
  extension, so it resolves to the `.ts` file.
* **My own runs on 68e2787** (read-only, no checkout):
  * `product/tools/typecheck.mjs`: "PASS no new type errors (15 known, 0 fixed)", with tsc web 0 errors.
  * `check_demo_link.ts`: 10/10.
* I did not rerun the browser check. The rename does not change its behaviour, and the builder reports 33/33.

Reviewer: Approve 68e2787f88eca2d45cbcfe62e0f1aba06d4df3d5

## Round 2d (diff-only, keyboard budgets): `421f3a02..988740c0e4e7c7c453fcc972d7d27d2be092a969`

The diff touches two test lines only. `check_pf6_staff_browser.ts:234-235` (DW8, Tab to "Invite people") and
`check_pf6a_frame_browser.ts:200-201` (DW8, Tab to "Sign out") raise their Tab limit from 25 to 40 presses, each with a
comment saying why.

**0 Important, 0 Nit, 1 Pre-existing.**

**1. Intent kept.** Both loops still start from a click in the side column. Each still passes only when the focused element's
own text is the target ("Invite people", "Sign out"). Each still uses the keyboard alone: Enter then opens the panel on its
email field, or signs the person out. The loops are still bounded, so a missing target still fails. 40 leaves about 5 spare
presses over the 25 + 10 the PR added.

Other Tab walks with tight limits (`git grep` over `tests/`), none likely to break the same way:
* `check_pf6_staff_browser.ts:242`: 30 presses, but it starts from the focused "Invite people" button, which is past the
  menu.
* `check_pf6_staff_browser.ts:319`: 30 presses, from a click at y=600. That point is inside My account, so the new Work
  group is already behind it.
* `check_pf5t_terms_browser.ts:94`: 25 presses, but it starts from the page heading.
* `qa/check_qa_r1c_walk.cjs:67` and `qa/check_qa_am_1101_browser.cjs:35`: 25 presses, but on Cases and Studio pages,
  not the staff frame.

That matches CI passing every other suite. One fragility remains: these walks start from a click at a fixed pixel, so the
menu order decides where they begin. That is not a finding in this diff.

**2. The 10 extra tab stops are not an Important finding for this PR.** WCAG 2.4.1 (Bypass Blocks) is met through landmarks:
* the page body is a `<main>` (`components/frame.tsx:134`);
* each menu group is its own labelled `<nav>` (Work, My account, Demo);
* landmarks are a W3C sufficient technique for 2.4.1 (ARIA11), and screen-reader users jump by landmark.

The real cost falls on sighted keyboard-only users. The app has no skip link anywhere: `grep "Skip to"` over `web/src`
finds none, and no standard requires one. Before this PR, a My-account page already had about 20 menu links before its
content. This PR adds 10 more and did not cause the gap.

9. **Pre-existing: no "Skip to content" link in the shared Frame** (`components/frame.tsx`, before the header). A
   keyboard-only user Tabs through the header controls and every side-menu link on every page. Bug class: missing bypass
   mechanism. Follow-up row: one visually hidden skip link that appears on focus, targeting `<main>`, plus a browser step
   (Tab once, Enter, focus is in main).

Reviewer: Approve 988740c0e4e7c7c453fcc972d7d27d2be092a969
