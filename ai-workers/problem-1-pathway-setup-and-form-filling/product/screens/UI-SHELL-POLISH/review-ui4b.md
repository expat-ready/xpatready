# Review: UI-4b, the staff header (R1.80, PR #7786), fresh reviewer, round 2

Round 1: Changes on `020246329330d4ab1e77b44f8e6f6ef94f8735dc` (I1, I2, N1, N2; this file's git history at a00252d368 holds the round-1 text).

Head reviewed: `a4908370db27dc222b52e5dd2cc40ec8aef7b44f` (branch `claude/ui-shell-e-ui4b-header`). The code is as at 77f2711ac2 / 166f1fd5fc. The two commits after 77f2711ac2
are docs only: 0790480cb7 adds the tech lead's line to concept §2.2 (names over about 40 characters show 2 lines, then "…", break report B2), and a4908370db records the B2 and B5 answers in the PR body.
Scope (P-277, round 2 is diff only): `git diff 020246329330d4ab1e77b44f8e6f6ef94f8735dc..a4908370db27dc222b52e5dd2cc40ec8aef7b44f`. That is commit 2b1ed7b836 (round-1 fixes), 166f1fd5fc (breaker Minors B1, B3, B4) and the PR body, break report and concept text.
Ran on the isolated copy :4481 (`xr_studio_rev_ui4b2`, Sample-seeded, live AI off, PLATFORM_IDENTITY=local, US$0; never :4400; stopped afterwards):
`check_ui4b_header_browser.ts 4481 xr_studio_rev_ui4b2` gave 30/30, exit 0 (the logo case was not run: this copy has no logo). I also ran my own Playwright probe (scratchpad `rev/walk3.cjs`).
It covered `/home`, `/money/invoices` and `/cases` at 360, 640, 660, 700, 767, 768, 900, 1024, 1100, 1279, 1280, 1440 and 1920, each with the Sample name and with a 200-character name (the API maximum).

**Summary: 0 Important, 2 Nit, 0 Pre-existing.** Not a risky PR under REVIEW §5 (no money, permission, schema, CI or merge-rule change in this diff).

## Round-1 findings
* **I1 (Find and Help hidden on area pages at < 768 px): resolved (root cause).** `web/src/modules/platform/frame.tsx:286` adds `drawerOn = !!pageWho && !area`. The `max-md` hide classes now apply only when `drawerOn` (`:306`), and the drawer and menu button use the same flag, so "hidden in the header" and "offered in the drawer" can no longer disagree. I checked it on `/money/invoices` at 390: no menu button, and Find and "?" both visible (H5 fail case, which I also saw pass on my copy). No sideways scroll at 360–767.
* **I2 (a long firm name widened the page from 1280): resolved (root cause).** `web/src/components/frame.tsx:215` drops `xl:flex-none xl:shrink-0 xl:line-clamp-none`, so the block shrinks and clamps at 2 lines at every width. I measured `scrollWidth == innerWidth` on all three pages at every width from 360 to 1920, with a 200-character name too, and no header control was off screen. The Sample name stays whole on one line at 1440 (674 px box), which matches the mockup. The new H1 fail case (110 characters at 1280 and 1440) covers it.
* **N1 (monogram ink for mid tones): resolved.** `header-monogram.ts:42-45` picks whichever ink contrasts more when white misses 4.5:1. The doc comment now says this instead of claiming that letters are always readable. Rules T2 adds `#7a7a7a`.
* **N2 (DW6 title): resolved.** `check_pf18s_help_browser.ts:223` now reads "the '?' is offered once, in the menu drawer (UI-4b)" below 768.

## New code (breaker B1, B3, B4)
* **B1, `components/frame.tsx:215` `sm:min-w-36`:** held. At 640–1024 on all three pages the Sample name has whole words on at most 2 lines and is never cut. The cost lands on the person's name (see N3).
* **B3, `menu-drawer.tsx:23-27, :48-50`:** `measure` is split from `show` and runs on `resize` only while the drawer is open, and the listener is removed on close. The H5 fail case showed header, drawer and scrim all at 97 px after 390 → 740.
* **B4, `menu-drawer.tsx:39-46`:** when the window widens past 768, focus moves to the header's first link only if it was in the drawer, on the now-hidden button or on `body`. Focus that is somewhere else is left alone. The check closes the drawer before it moves focus, and the focus move waits a frame (`requestAnimationFrame`) until the drawer's content is gone. The H5 fail case lands on the `A` home link, which is visible.
* **Concept line 0790480cb7:** settles B2 for widths up to 1024. It matches what I measured: a 200-character name shows 2 lines, then "…", at every width up to 1440, and is whole at 1920.

## Findings
**N3 (Nit, a squeeze moved rather than removed; symptom of B1's fix).** `web/src/components/frame.tsx:215` `sm:min-w-36`, together with `modules/platform/frame.tsx:309`. At exactly 768–~780 px the person's name in the header shrinks to 26 px ("E…"), down from 104 px at 767 and 900. At 640 it is 90 px, and on Money at 640–660 it is 46–66 px. Its full text stays in its tip, and the concept moves it to the avatar menu in UI-3a, so this is not Important. Fix (optional): give `[data-staff-name]` a small floor from `sm` (for example `sm:min-w-16`), or leave it to UI-3a and say so in the PR body.

**N4 (Nit, the comment is wrong about the test).** `tests/check_ui4b_header_browser.ts:17` says "a 112-character firm name", but the string is 110 characters (the run prints "110-character", as does the PR body). Fix: say 110, or "a name over 100 characters".

## D1–D20 (only what this diff touches)
D1 concept fit 1 · D2 states 1 · D3 words 1 · D4 keyboard 1 (B4) · D5 focus 1 (B4) · D6 screen sizes 1 (I1, I2, B1, B3; N3 noted) · D7 contrast 1 (N1) · D8 axe 1 (H6 at 1440 and at 390 with the drawer open, 0) · D9 team look 1 · D10 tests 1 (each fix has a fail case, reported to fail on 0202463293 or a00252d368) · D11–D16 not touched · D17 and D20 simulated only.
BIC (EXPERIENCE §6): BIC-19 (red only for errors): Met. Help reachable on every staff page: now Met (I1).

## Journey test (reviewer role, the one score for this check)
I walked the journeys again as the Sample firm's Owner, in a Playwright browser: (6) at 390 on Money, look for Help: "?" and Find are in the header, Passed.
(7) a firm with a long name at 1280 and 1440: no sideways scroll, Passed. (9) a tablet at 768–900: the firm's name is whole, every control is on screen, Passed.
(10) at 390 open the drawer by keyboard, then widen to 1024: focus is on the home link, Passed. (11) with the band shown, open the drawer and resize to 740: no gap, Passed.
Journeys 1–5 and 8 are unchanged by this diff, and H2–H6 still pass. Nothing was written apart from the check's own rows (unread notifications and the firm name), which it puts back.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 6, 7, 9–11, and 1–5, 8 still pass via H2–H5 |
| Next step obvious | 1 | Find and "?" where they were on area pages; "Open menu" elsewhere |
| Plain words | 1 | unchanged labels |
| Feedback and state | 1 | aria-expanded, the × icon, the dot |
| Correct data | 1 | the firm name comes from the read; the tip is whole (H1) |
| Error recovery | 1 | resize while open keeps focus and geometry (B3, B4) |
| Accessibility and screen sizes | 1 | no sideways scroll at 360–1920 on three pages; N3 is a Nit |
| Speed | 1 | no wait over 1 s seen |
| Visual quality | 1 | 1440 is as the mockup (the name on one line, 674 px) |
| Trust and sources | 0.5 | the Sample band shows with recording off; no AI here; not a full check |

**Journey score: 9.5/10. Pass (8 or more, no 0).** Not tested: a real screen reader, a real phone or tablet rotating, and an intended user walking the screens unaided.

## Questions (left out, for the Lead)
* The new concept line covers names over about 40 characters up to 1024 px. At 1440 a name over about 165 characters (the API allows 200, sign-up 120) also shows "…" after 2 lines. Should the concept's "never cut at 1440" also say "for names up to the sign-up limit"?

Reviewer: Approve a4908370db27dc222b52e5dd2cc40ec8aef7b44f
