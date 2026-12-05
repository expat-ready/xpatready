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
