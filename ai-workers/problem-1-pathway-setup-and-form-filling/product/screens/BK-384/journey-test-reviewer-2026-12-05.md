# BK-384 journey test, reviewer role, 5 Dec 2026

Commit `4cb626f138579950af02bd080ecbd8e10bd69fd7`. Isolated copy `bk384r` on :4477 (live AI off, local identities), stopped
after. Headless Chromium through `acceptance/lib/launch-options.cjs`, driven only through the screens. The script and the
screenshots are in my scratchpad and were not committed.

## Journeys
1. Content author (main): opens `/`, reads the header and the tab, then follows "Your firm › Staff home". Expected: "ExpatReady"
   with "Content" beside it, and the tab "Immigration programs · ExpatReady · Content". Held. On `/home`, signed out: sign-in
   card, no Work menu. The tab still reads "Immigration programs · ExpatReady · Content" (finding 1).
2. Representative, signed in (main): Home, then the Work group lists 11 entries, then Cases, then Back, then Leads. The Home
   shows no box. Cases shows "ExpatReady · Cases". **After Back, Home and Leads both keep "ExpatReady · Cases"** (finding 1).
3. Keyboard only: from Home, Tab reaches Work › Leads in 27 presses and Enter opens it. Held.
4. Representative › Work › Content (step into another area): **refused**: "This page is for the configuration people",
   and the console logs 403s (finding 2).
5. Case officer (wrong role): Work › Web form shows "Owners and Admins only", a correct refusal from the page. Reports and
   Complaints open.
6. Case officer on Cases: the place line reads "Content (as Configuration author)". Following it opens Content with the tab
   "Immigration programs · ExpatReady · Content". Held.
7. Our console: the tab "Firms · ExpatReady · Console" and the header "Console" held. The place line still reads
   "ExpatReady console › Firms" (review Nit 4).
8. Screen sizes: Home at 375, 400 and 1024 px has no sideways scroll. At 375 px the Work row (156 px) follows My account's
   row (276 px) with no heading, and Home's h1 starts at y=561. At 1440×900 only "Leads" of Work shows above the fold.

## Data underneath
Nothing is written in this row. The sessions came from the local sign-in routes. No database change to check.

## Break it (short)
I reloaded mid-walk: the titles came back correctly. I opened Work entries as a lower role: the pages refuse it
themselves. I typed `/home` by URL while signed out: sign-in card, no menu. I could not try two workspace tabs on Cases,
because a fresh copy has no cases.

## Findings (numbers as in review.md)
1. Important: stale tab title after leaving Cases (`components/frame.tsx:105`, no cleanup; `App.tsx:85` same cause).
2. Important: Work › Content is a dead end for every firm user; Pricing and Public booking page are unmarked demo links
   in the product menu (`modules/platform/home/release-one-menu.tsx:13,19,20`).
3. Nit: Work is below the fold at 1440 and 1024, and unlabeled at 375 px.

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every Release 1 screen opens from the Work menu (builder's N3 30/30 on my copy; journey 2) |
| Next step obvious | ½ | Work starts under 20 settings entries; Content leads to a refusal |
| Plain words | ½ | "Your firm" shown to ExpatReady content staff; "ExpatReady console" vs "Console" |
| Feedback and state | ½ | The tab names Cases on Home and Leads (journey 2) |
| Correct data | 1 | Nothing written; the titles on the three areas are exact |
| Error recovery | ½ | The Content refusal explains itself but the menu put the person there |
| Accessibility and screen sizes | ½ | axe 0 violations, keyboard works, no sideways scroll; the Work row at 375 px has no visible label |
| Speed | 1 | No wait over 1 s seen; no request added (LCP not measured separately) |
| Visual quality | ½ | Work group out of sight at 1440×900 (screenshot home-1440) |
| Trust and sources | 1 | The Prototype pill stays; no AI in this row |
| **Total** | **7/10** | Below 8: **not a pass**; no criterion at 0 |

Fixes that would raise it, most valuable first: restore the tab title on leaving an area (feedback, state); take Content
out of the firm menu and set the demo links apart (next step, recovery); put Work above the settings and label it at
375 px (visual, accessibility); "Console" in the place line and a neutral Studio group name (words).

## Not tested
A real screen reader; two Cases workspace tabs; true 200 % browser zoom (approximated at 375 and 400 px); an intended
user's unaided walk (D17 and D20 stay with the founder).
