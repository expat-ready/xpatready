# IR-12 build: journey test, reviewer role (fresh reviewer, round 3), 8 Dec 2026

Head a4b018223582d8fb333815e5f6433393d43496f7; isolated copy `screens_ir12f` on :4442 (stopped after; never :4400). Live AI off, US$0, no priced button pressed. Sample firms only.

## Journeys (concept §1)
1. **Firm Owner deciding to try us (signed out), main path:** `/` → reads hero and cards → Start free trial → `/sign-up` "Start your free trial". Held.
2. **Alternate:** Back → `/` (landing again); Sign in → `/home` "Sign in to your firm"; Pricing and See pricing → `/pricing` (in the check). Held.
3. **Content person coming back:** Configuration author at `/` → `/content`, Immigration programs, no landing flash; `/?q=visa` keeps the query (check). Held.
4. **Old link, signed out:** `/no-such-page` → "Page not found", the address, one sentence, Go to the home page (filled) + Sign in, footer. Held.
5. **Old link, signed in:** `/no-such-page` → "Go to your home" (→ `/content`); `/content/whatever` → body inside Content with "Back to Immigration programs". Held.
6. **Case address:** `/cases/nope` → the case page's own "This case could not be opened" (`:id` route; unchanged). `/cases/nope/x/y` → the one not-found body (check). Held.
7. **Crash (error):** `/_throw` signed out → card, Reload (fails again, as it must), Go to the home page → landing; as the author → Go to your home. Held. As a case person on a local copy → not-found instead (Nit 1 in review.md).
8. **Wrong role / firm session:** firm token or only the signed-in mark → `/home`; unknown stored person → `/sign-in?unknown=1` (check). Held.
9. **Recovery:** kept tabs `[/content, /]` → one item at `/content`, no ghost tab; another tab keeps its typing through an error (check). Held.

## Automated replay
`tests/check_ir12_front_door_browser.ts` 55/55: 1440, 1024, 400 px, no sideways scroll, axe WCAG 2.2 A/AA on landing, not-found and error pages, keyboard reach, no page error. Own walk script: tab order Pricing → Sign in → Start free trial (header) → Start free trial (hero) → See pricing → note 1 → band → footer; 1024 px dark mode renders with the white logo. Not run under `JOURNEY_STRICT=1` LCP/CLS measurement (landing settled in 0.9 s including network idle).

## Data underneath
No data written (static pages, no API). Probe: `/api/demo/status` 200 for `user-A`, 401 with no actor header, 403 for `user-O`.

## Break it (short)
Unknown long path, trailing slash on `/content/`, a stored case person at `/_throw` (Nit 1), a token address in the reference (masked, check), reload on the error page. No Blocker or Major.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J5 |
| Next step obvious | 1 | one filled button per view; one way on per not-found |
| Plain words | 1 | claims and notices plain, no code message |
| Feedback and state | 1 | tab titles per page, restored on leaving |
| Correct data | 1 | every hand-over lands on BR-1's target |
| Error recovery | 1 | Reload, way home, Back to the other tab |
| Accessibility and screen sizes | 1 | axe clean; 400/1024/1440; keyboard |
| Speed | 1 | landing 0.9 s, no API wait |
| Visual quality | 0.5 | "ExpatReady \| ExpatReady" header over an empty where-bar; error page drops the frame (pre-existing) |
| Trust and sources | 1 | claims tied to Works rows; "Unconfirmed: no counsel" shown |
| **Total** | **9.5/10** | **Pass** (8+, no 0) |

To raise visual quality: drop the duplicated area name and empty where-bar on outside pages (after IR-3); draw the error body inside the frame (Pre-existing row).

Could not test: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).
