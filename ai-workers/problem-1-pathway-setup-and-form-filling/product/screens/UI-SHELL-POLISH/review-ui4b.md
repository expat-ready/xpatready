# Review: UI-4b, the staff header (R1.80, PR #7786), fresh reviewer, round 1

Head: `020246329330d4ab1e77b44f8e6f6ef94f8735dc` (branch `claude/ui-shell-e-ui4b-header`). Reviewer: a fresh context that did not build it.
Read: root REVIEW.md, the 18 judgement rules, the PR body, concept §2.1 Phone, §2.2, §7, §8 row UI-4, §13 G7/G10, `git diff origin/main...HEAD`, commit 3ceb9aefc4.
Ran on the isolated copy :4479 (`xr_studio_ui4b_gold`, Sample-seeded, live AI off, US$0; never :4400): `check_ui4b_header_rules.ts` 23/23,
`check_ui4b_header_browser.ts 4479 xr_studio_ui4b_gold` 23/23 exit 0 (logo case not run: no logo on this copy), `graph.mjs --check` G1 0 · G2 0 · G4 0 · G5 0,
and my own Playwright walks (scratchpad `rev/walk.cjs`, `rev/walk2.cjs`) at 390, 1024, 1280, 1360 and 1440.

**Summary: 2 Important, 2 Nit, 0 Pre-existing.** Not a risky PR as REVIEW §5 defines it. The only API change is the reason text on a permission route (3ceb9aefc4), and it changes no rule.

## Findings
**I1 (Important, a part of the shell hidden with no other way to it).** `web/src/modules/platform/frame.tsx:304` hides Find's button and Help below 768 px on every
staff page. But the drawer that now holds them is drawn only when `!area` (`frame.tsx:291`, `:292`). On an area page (Money: `/money/invoices`,
`/money/payments`, … the "Bookings-like" frames) a phone therefore has no Find button, no "?" and no menu button. Failing scenario: sign in as the
Sample Owner at 390 × 844 and open `/money/invoices`. Result: `menuBtn false, findVisible false, helpVisible false` (`rev/money-390.png`). On origin/main
the same page shows Find and "?" in the header. Help is out of reach on a phone. Find is reachable only with `/`, which a phone has no key for. This is a
regression against PF-18s (the "?" on every staff page, AG-16-63) and PF-30s. Fix: apply the `max-md` hide classes only when the drawer is drawn
(`!area`). The other choice is to draw the drawer on area pages too. Add a 390 case on one area page to `check_ui4b_header_browser.ts` (H5) that fails today.

**I2 (Important, overflow at a breakpoint).** `web/src/components/frame.tsx:212`: from 1280 px the firm block is `xl:flex-none xl:shrink-0 xl:line-clamp-none`
with no maximum width. A long firm name therefore pushes the header wider than the window, and the whole page then scrolls sideways. Before this PR the
name was capped (`xl:max-w-xs`, cut, whole in its tip). The API accepts names up to 200 characters (`web-address/service.ts:113`). I measured
`document.documentElement.scrollWidth` with the name text replaced: 1280 px with 80+ characters gives 1367, 1440 with 100 gives 1447, 1440 with 120
gives 1570 (`rev/long-1280.png`). The concept says "never cut at 1440 (up to 2 lines below 1280)". It never allows the page to scroll sideways
(STANDARDS/EXPERIENCE: no horizontal scroll at any width). H1 tests only the Sample name, so it cannot see this. Fix: let the block shrink and wrap
at xl too (`xl:shrink` with `min-w-0`, kept whole on up to 2 lines, the tip as the last resort). Add an H1 fail case that sets a long name (80–120
characters) at 1280 and 1440 and asserts that `scrollWidth` equals the viewport width.

**N1 (Nit, the test claims more than it proves).** `tests/check_ui4b_header_rules.ts:6` ("dark letters, which then reach 4.5:1 too") and
`header-monogram.ts:40` ("can never draw unreadable initials") are not true for mid-tone colours. Examples: `#7a7a7a` gives 4.29 with white letters and 4.13 with `#111827`;
`#808080` gives 3.95 and 4.49. In practice no firm reaches this branch: Branding saves only colours of at least 4.5:1 on white (`branding.ts:23`
`MIN_CONTRAST = 4.5`), and the read replaces a stored colour that fails that rule (UI-4a C3). Fix: choose whichever ink contrasts more, or use
`#000000` (black always reaches at least 4.58 on one side), or drop the claim. Add `#7a7a7a` to T2.

**N2 (Nit, wording).** PF-18s DW6's title still says "the '?' stays in the header" while it counts the "?" in the drawer
(`check_pf18s_help_browser.ts`, the `ok(` after `closePhoneMenu`). The `(in its menu drawer)` suffix covers this, but "stays in the header" now reads as wrong.

## What held (checked, with evidence)
* **1440 against the mockup** (`design/built/ui4b-home-1440-after.png` beside `mockups/home-1440.png`): the tile is 32 px with "SI" in the read's colour, the name is 16 px/600 in the heading font with "Home" under it in 12 px, and the 8 px blue dot is on the bell. The user menu and the page body are UI-3a and UI-5, not this row.
* **390 drawer against `menu-open-390.png`:** the button turns into × "Close menu", the drawer is 300 px with the firm in full on top, then Search with "?" beside it, then the same menu with icons and the current group in blue. Find and Help moving into the drawer is the agreed decision (Lead 21), and it works on non-area pages.
* **Keyboard and focus at 390:** Enter opens the drawer and focus goes to Search inside it. Tab moves through the drawer's 24 stops with none covered, then leaves to the body, never to a page control under the scrim (the content is `inert`). Escape returns focus to "Open menu". Clicking the scrim closes the drawer. A menu entry closes it and opens the page.
* **Help opened from the drawer:** the first Escape closes Help and leaves focus on "?" in the drawer. The second Escape closes the drawer and focus returns to the menu button.
* Widening the window to 1024 while the drawer is open closes it; `inert` goes back to false and the page can scroll again.
* **Signed out at 390:** no menu button, no monogram, no sideways scroll (the old branch is kept).
* **Bell:** the label reads "Notifications, 2 unread" or "none unread". The dot is 8 px in the primary colour and absent at 0 (H4). Red is kept for errors (BIC-19).
* **Commit 3ceb9aefc4:** the route's reason now names the colour, with no change to the permission. C6 adds another firm's row to the stand-in table, and the stand-in filters by `firmId`, so a read that ignored the firm would fail C2 and C6. It proves what it claims.
* **Moved tests still test their claims:** `shell.cjs` opens the drawer the way a person does and closes it again after a read-only check. PF-30s F10 now checks that focus returns to the menu button. QA-876 still proves that `/` opens Find at 390 (it waits for the box, not the hidden button). UI-2 M7 is amended to say the drawer's menu has icons, which matches the mockup.

## D1–D20 (only the dimensions this header part touches)
D1 concept fit 0.5 (I1, I2) · D2 states 1 (0 or 2 unread, logo or monogram, signed out) · D3 words 1 ("Open menu"/"Close menu", the bell label) ·
D4 keyboard 1 · D5 focus 1 · D6 screen sizes 0.5 (I2; Money at 390 is I1) · D7 contrast 1 for saved colours (N1 covers the rest) · D8 axe 1 (H6 0 at 1440, and at 390 with the drawer open) ·
D9 team look 1 · D10 tests 0.5 (I1 and I2 are not covered) · D11–D16 not touched · D17 and D20 simulated only.
BIC (EXPERIENCE §6): BIC-19 red only for errors: Met. Help reachable on every staff page: Not met on area pages at < 768 px (I1). The rest are N/A for a header-only row.

## Journey test (reviewer role, the one score for this check)
Journeys, walked in a Playwright browser at 390, 1024 and 1440 as the Sample firm's Owner:
(1) at 1440, see the firm and where you are; (2) at 390, open the menu, go to Tasks; (3) keyboard only: open the menu, Tab through it, Escape;
(4) open Help from the drawer and close it; (5) search from the drawer; (6) on Money at 390, look for help (failed, I1); (7) a firm with a long name at 1280 (sideways scroll, I2);
(8) signed out at 390. I checked the data under H4 by reading notification rows. Nothing was written apart from the check's own unread rows, which are reset afterwards.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1–5 and 8 |
| Next step obvious | 1 | "Open menu" with the menu icon, Search first in the drawer |
| Plain words | 1 | Close menu, "Notifications, 2 unread" |
| Feedback and state | 1 | aria-expanded, the × icon, the dot |
| Correct data | 1 | firm name and colour come from the read (H1, H3) |
| Error recovery | 1 | Escape order with Help open; drawer closes on resize |
| Accessibility and screen sizes | 0.5 | I1 (no Help on Money at 390), I2 (sideways scroll) |
| Speed | 1 | the drawer opens at once; no wait over 1 s seen |
| Visual quality | 1 | matches `home-1440` and `menu-open-390` within this row's scope |
| Trust and sources | 0.5 | the Sample band shows with recording off; no AI on this screen; not a full check |

**Journey score: 9/10. Pass (8 or more, no 0)**, with I1 and I2 open. Not tested: a real screen reader, a real phone's virtual keyboard, and an intended user walking the screens unaided.

## Questions (left out, for the Lead)
* Money and other area pages at < 768 px have no route back to the staff menu except the logo. That was the case before this PR too. Should UI-3b's "one shell" decide this?

Reviewer: Changes 020246329330d4ab1e77b44f8e6f6ef94f8735dc
