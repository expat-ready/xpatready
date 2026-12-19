# Break report: UI-4b staff header (PR #7786, R1.80, UI-SHELL-POLISH)

Breaker: a cloud session that built none of it. Branch `claude/ui-shell-e-ui4b-header`. I started testing at `0202463293`. The branch moved to `a00252d368` partway through (round 1 fixes, `2b1ed7b836`), so I re-ran every test below on `a00252d368`.
Copy: `tools/isolated.sh brk_ui4b 4482` (AI_LIVE=off, PLATFORM_IDENTITY=local, PLATFORM_SAMPLE_SEED=on); never :4400. US$0, no model call.
Signed in with the Sample firm's Owner and its Case Officer (user-o). Firm name, colour and logo were changed by SQL on `xr_studio_brk_ui4b` only. Chrome was driven through Playwright with `launch-options.cjs`.
Scope: concept §2.1 "Phone", §2.2 and §8 row UI-4. Ctrl+K opens nothing at any width, with or without the drawer. That is §13 G17, not UI-4b, so it is not listed as a finding.

## Breaks found on `0202463293`, fixed by `2b1ed7b836` (re-checked on `a00252d368`)
| # | Sev | Steps | Happened at 0202463293 | Now |
|---|---|---|---|---|
| F1 | Major | At 390, signed in as the Owner, open `/money/invoices` or `/front-office/bookings` (pages with an `area`). | No menu button and no drawer. Find's button and Help were hidden below 768 px on every page, so these pages had no way to Search or get Help by touch (`modules/platform/frame.tsx` controls, `max-md:[&_[data-find-open]]:hidden` applied whether or not a drawer existed). | Held: Find and Help show on area pages (`drawerOn &&`, frame.tsx:306). |
| F2 | Major | Set the operating name to 120 characters (the sign-up limit, `firms/signup.ts:94`), for example "Northbridge Global Immigration and Relocation Advisory Partners … LLP". Open `/home` at 1440 and at 1280. | The name stayed on one line and was never cut (`xl:flex-none xl:shrink-0`). The page was 1595 px wide: at 1440 Sign out was off-screen; at 1280 the bell, Help and Sign out were all off-screen, and the page scrolled sideways. | Held: the name wraps to 2 lines and is not cut (674 px box at 1440). Page width equals the window at 1440 and 1280. |

## Breaks still open on `a00252d368`
| # | Sev | Steps | What happens | What should happen |
|---|---|---|---|---|
| B1 | Minor | Sample firm, unchanged name "Sample immigration firm". Open `/home` at 768 to about 880 px wide. | The name box is 66 px at 768 and 98 px at 800. The name is cut on 2 lines, broken mid-word: "Sample / immig…". Yet at 390 the same name is whole on 2 lines. Find's 260 px box and "Elena Marchetti" take the room (`components/frame.tsx:213-214`, `flex-1 min-w-0` with no floor). | Concept §2.2: the name is whole on up to 2 lines below 1280, and is cut only at 375 px or less. The firm's own short name should not be cut on a tablet. |
| B2 | Minor | Use a 120-character name and open `/home` at 390, 768 or 1024. | The header shows "Northbridge Global…" (a 2-line clamp with an "…"). The full name is in the tooltip and in the drawer. | Concept §2.2 Phone says a name is cut only at 375 px or less. A 120-character name cannot fit 2 lines at 390. The concept's promise holds only up to some length; the concept should state that length. A concept gap, not a code fault. |
| B3 | Minor | At 390 (Sample band on 3 lines), open the drawer. Resize to 740 px (still under 768) without closing it. | The drawer and scrim keep `top: 113px`, but the header now ends at 97 px. A 16 px strip of the page shows uncovered between the header and the drawer (`menu-drawer.tsx:22-25`: `below` is measured only when the drawer opens). | The drawer and scrim should follow the header's bottom while the drawer is open (on resize or rotation). |
| B4 | Minor | Open the drawer at 390 by keyboard, then widen the window to 1024 (or rotate a tablet). | The drawer closes itself (correct). Focus falls to `<body>` because the menu button is now hidden (`menu-drawer.tsx:37`, `setOpen(false)` with no focus target). | Focus should go to a visible control (the first side-menu entry or the header), so a keyboard user keeps their place (WCAG 2.4.3). |
| B5 | Minor | Open the drawer at 390, then press the browser's Back button. | The browser goes back a page. The drawer closes, focus goes to `<body>` and the person has left the page they were on. | On a phone, Back usually dismisses an open drawer first (Material modal drawer, Android). Either make the drawer a history step, or record that Back leaves the page. A choice for the concept, not a defect against its text. |

## What held (on `a00252d368`, at 390 unless a width is given)
* **Button and opening:** the menu button is 44 px, with `aria-expanded` and `aria-controls`. It reads "Open menu", then "Close menu" with an × while open. Enter opens the drawer and focus lands on the drawer's Search.
* **Closing and focus:** Escape, the scrim, the button and an entry each close the drawer, with focus back on the menu button. Choosing an entry for the current page (Work → /home) also closes it. The drawer is 300 px wide, and 272 px at 320 (85%).
* **Tab order and inert page:** the order is drawer → browser → header (Close menu, ExpatReady, bell, Sign out) → drawer. The page column is `inert` and does not scroll. The open-items strip is hidden below 768 px (`workspace.tsx` `md:flex`), so nothing behind the scrim takes focus.
* **Help over the drawer:** the first Escape closes Help and focus returns to the drawer's "?". The second Escape closes the drawer.
* **Bell over the drawer:** the bell's panel opens over the drawer. Escape closes the panel, then the drawer.
* **Search from the drawer:** it closes the drawer and opens Find across the header. After three Escapes (close the list, clear the text, close the bar), focus is back on the menu button.
* **Resize:** widening to 768 px or more closes the drawer and clears `inert` and the scroll lock.
* **Sign out:** signing out with the drawer open leaves no inert or locked page. Signed-out pages have no menu button.
* **Case Officer:** sees the drawer with Search, Help and their own entries.
* **Unread:** with 250 unread, the bell reads "Notifications, 250 unread" and shows an 8 px dot in #0862c5 (the "99+" text is screen-reader only, inside `aria-hidden`). With none unread there is no dot.
* **Monogram:** "SI" in the firm's colour. A broken logo link (an image stored that does not exist) falls back to the monogram in the header and in the drawer.
* **Odd colours:** a stored #fafafa is refused by the read and the brand primary is drawn instead. #000000 gets white letters.
* **Odd names:** a name with no letters ("123 456") gets the building icon. "🍁🍁 Maple 🍁 Law" gives "ML", Arabic gives "ما", CJK gives "北". None of them widens the page at 1440, 390 or 320.
* **320 px:** the header fits (no sideways scroll) with a 120-character name. The drawer shows the full name.
* **200 % zoom** (640×450 CSS px at 2×): the drawer starts under the header, scrolls inside itself, and keyboard focus reaches every entry.
* **Recording:** with `?recording=on` there is no Sample band and the drawer starts at 56 px. With recording off it starts under the band and the header.
* **Areas and cases:** area pages (Money, Bookings) keep their own menu, with Find and Help in the header. On case pages (`/cases/...`) the header and drawer are the same as on Home.

Evidence: screenshots of each run were saved in the breaker's scratch folder; they are not kept in the repository. The steps above reproduce them on any isolated copy.
