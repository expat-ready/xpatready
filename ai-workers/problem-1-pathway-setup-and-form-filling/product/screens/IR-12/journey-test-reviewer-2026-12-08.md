# IR-12 journey test: reviewer role, 8 Dec (IST), head f219563e9fbd3fc6fa0e3c85c47ad9dfc5b9e7cb

Isolated copy `screens_ir12r` on :4442 (`PLATFORM_IDENTITY=local`, live AI off, US$0), stopped after. Headless Chromium through Playwright, driven by what a person sees (links, buttons, keyboard). Builder's `check_ir12_front_door_browser.ts` also re-run here: 48/48. Findings are numbered as in `review.md` (Build review round 1).

## Journeys (persona · goal · result)
1. **Firm Owner, signed out, fresh browser** · "what is this and how do I start?" · `/` draws the landing in 506 ms (LCP 504 ms), title "ExpatReady · Practice software…", no `/api/` call. Start free trial → `/sign-up` ("Sign up · ExpatReady"); Back → the landing; Pricing → `/pricing`; Sign in → `/home` (the firm sign-in card). **Held**, except the tab title on `/home` still reads the landing's (Important 2).
2. **Same, keyboard only** · Tab order: Pricing › Sign in › Start free trial (header) › Start free trial (hero) › See pricing › footnote 1 › Start free trial (band) › footer links. Every stop shows a ring (the footer's "Sample data" line is IR-13's). The footnote link moves the address to `/#door-notes` but focus stays on the body (minor; not raised, Nit limit).
3. **Same, sizes** · 1024, 1024 at 200 % (512 CSS px), 400 px, dark mode at 1440: no sideways scroll, axe WCAG 2.2 A/AA: 0 violations each. Header reads "ExpatReady | ExpatReady" over an empty where-line bar (Nit 3).
4. **Configuration author with kept tabs `/content` and `/`, `/` shown (old bookmark)** · ends on `/content` with one open item; Back lands on `/content` again, never the landing. Kept `/structure` and `/`: two items, `/structure` and `/content`. **Held** (the code; the check does not prove it, Important 3).
5. **Author, `/?q=visa#row`** · → `/content?q=visa`. **Held** (hash dropped, harmless).
6. **Old links, not found** · fresh `/no-such-page?x=1`: the not-found page, address, sentence, Go to the home page + Sign in, title "Page not found · ExpatReady"; then Sign in → `/home` keeps that title (Important 2). Author `/content/nope`: the body inside Content, Back to Immigration programs. Case officer `/cases/nope/x/y`: the **old** notice, no address or sentence (Important 1). Unknown stored person `/no-such-page`: "Go to your home" → `/sign-in?unknown=1` (fine). `/CONTENT`: not found (fine).
7. **Error** · author with kept `/structure` and `/_throw`: the error page, Reload, "Go to your home" → `/content`, "Reference: <UTC time> · /_throw (quote this to support)", axe clean, focusable. No header and no open-items strip on it (Pre-existing 1). The reference prints the full address (Nit 2).
8. **Wrong role / break it** · stored unknown person at `/` → `/sign-in?unknown=1` (builder's check); a production-config copy's `/_throw` is the not-found page (builder's check, and `api/src/main.ts:246` 404s `/api/demo/*` off a local copy). No page or console error on any walk.

## Data underneath
No data written (static landing, no endpoint). Claims: all 15 rows named in `claims.ts` are Works in `qa/CAPABILITIES.md`; the page text equals concept §5.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 4, 6, 7 reach their goal |
| Next step obvious | 1 | one filled button in view; Sign in, Pricing in the header |
| Plain words | 1 | claims match §5; not-found and error words plain |
| Feedback and state | ½ | stale tab title after the landing and the not-found page (Important 2) |
| Correct data | 1 | no API call; claims on Works rows only |
| Error recovery | ½ | Cases/Clients not-found is the old notice (Important 1); error page without the strip (Pre-existing 1) |
| Accessibility and screen sizes | 1 | axe 0 at 5 sizes/modes, keyboard order sensible |
| Speed | 1 | landing 506 ms, LCP 504 ms |
| Visual quality | ½ | doubled "ExpatReady" and an empty bar under the header (Nit 3) |
| Trust and sources | 1 | "Unconfirmed: no counsel" on the regulator and data lines; no figures or logos |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

Fixes that raise the low ones, most valuable first: Important 1 (error recovery), Important 2 (feedback), Nit 3 (visual).

## Could not test
A real screen reader; a visible (headed) browser (headless only here); the hosted demo; an intended user's unaided walk (D17, D20 stay with the founder); `JOURNEY_STRICT=1` replay (the walk script lives outside the repo; the builder's check covers the main and error journeys).
