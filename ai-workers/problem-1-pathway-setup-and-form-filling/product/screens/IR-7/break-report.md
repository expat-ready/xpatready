# IR-7 part A: break report (adversarial breaker, 7 Dec)

Scope: the concept's "What gets built" for part A only: the public `/sign/:token` page (`web/src/modules/front-office/public-sign/`) and `GET /api/public/sign/:token` (`api/src/front-office/signing/door.ts` `state()`, with `brand` and `summary`). Not findings here: part B (`/api/link/brand`), page count, a stepper, branding "Check it's you" (the concept's "Not built").
Read: `concept.md` (r2), `challenge.md`, STANDARDS §3-§9, `door.ts`, `door.controller.ts`, `platform/branding/images.ts`, `branding.ts`, `public-sign/{contract.ts,frame.tsx,sign-page.tsx}`, `booking-public/brand.tsx`, `tests/lib/ir7-signing.ts`, `tests/check_ir7_door_brand.ts`. No `build-notes.md` exists for IR-7.
Run: isolated copy `ir7brk` on :4632 (`xr_studio_ir7brk`, PLATFORM_IDENTITY=local), never :4400; stopped and removed at the end. Live AI off, US$0, no priced button. Scripts and screenshots stayed in the session scratchpad (not committed). `tests/check_ir7_door_brand.ts 4632 xr_studio_ir7brk`: 21/21 passed.
Code read at HEAD ef4ae7e229 (the later 4ba8ebd77b adds a records file only). While this run went on, someone else's uncommitted edits appeared in the tree (`door.ts`, `contract.ts`, `sign-page.tsx`: "review I1", `sentAt`/`expiresAt` shown in the browser's zone). This report judges HEAD, not those edits.

## Findings

### Blocker
None.

### Major
None.

### Minor
**m1. A long one-word firm name pushes the page sideways at 320 px through the new footer.**
* Did: set `platform_firm.operating_name` to `Firm` + 60 × `x` (and to Arabic `شركة` + 60 × `و`), sent a retainer, opened `/sign/:token` at 320 × 800.
* Expected: no sideways scroll at 320-1440 px (STANDARDS §4, concept §4 "long names … wrap").
* Actual: `scrollWidth` was 516 (Latin) and 433 (Arabic) against 320. The only element past the edge was the `<bdi>` in the footer "Reply to <firm>'s email.". The header name and the H1 wrap, because they carry `[overflow-wrap:anywhere]`; the footer does not. A real name with spaces ("Sample Immigration Consultants and Legal Advisers International Partnership (Sample)") stayed at 320.
* Where: `web/src/modules/front-office/public-sign/frame.tsx:42`. Screenshot: scratchpad `longname-320.png` (not kept).

**m2. "Sent" and "Open until" are the UTC calendar dates, not the client's or the firm's.**
* Where: `door.ts:250` answers `sentAt/expiresAt.toISOString().slice(0, 10)`, and `sign-page.tsx` `day()` formats with `timeZone: "UTC"`.
* Example: a link sent at 20:00 Vancouver on 7 Dec (04:00 UTC on 8 Dec) expires at 20:00 Vancouver on 21 Dec. The page says "Sent Dec 8 · Open until Dec 22". A client who waits until 22 Dec finds "This link has expired".
* Expected: the date the client lives in (concept §4 "Open until <date>").
* Actual: shown by reading the code. A live run with a 03:00 UTC send could not be written: the request's trigger and unique key forbid it.
* Minor, because the expired sentence still tells the client what to do.
* Note: the uncommitted "review I1" edit seen in the tree addresses this. It is not part of HEAD.

**m3. At 320 px a large amount squeezes the fee table's other columns to two or three letters a line.**
* Did: sent 50 fee rows: 120-character labels, Arabic labels, `CAD 100,000,000.00`, null amounts, On a date 2199-12-31.
* Actual: no sideways scroll and axe is clean. But the "When" cell reads "W / he / n / de / cid / ed", and labels break inside words. The cause is the amount cell's `whitespace-nowrap` together with `[overflow-wrap:anywhere]` on the other cells.
* The two-row Sample table already breaks "signi/ng" and "Governmen/t".
* Readable, but poor on the phone-first page.
* Where: `sign-page.tsx:427-429`. Screenshot: scratchpad `hostile-320.png`, `longname-320.png`.

## What held (tried, as claimed)
* **Brand is only the token's firm's.**
  * Firm B's colour (`#004400`, sample-solo) set: link A still answered A's `#7a1f4e`.
  * `?firmKey=sample-solo&key=sample-solo` on the GET was ignored.
  * The answer carries no firm id and no key field. The key appears only in the image links (BR-9).
* **Unknown or malformed tokens all get the one 404 with no `brand`, no firm name and no `/api/public/firms/`.**
  * Tried: firm B's hex with A's secret, uppercase hex, `zz`, and an encoded `/../` path trick.
  * The unknown page draws no image, falls back to the app's favicon and is axe-clean.
* **Neutral fallback.**
  * No colour, or a stored `#eeeeee`, answers `#1f4e79`.
  * Corrupt settings (colour `12`, tagline `{"a":1}`, logo `"garbage"`, accent `#ffff00`, a tagline with U+202E over 400 characters) answered 200 with the neutral brand, nulls and no 500.
* **A logo that stops answering leaves no broken image.** Firm on `PAYMENT_HOLD`: the door still answered the logo link, the link answered 404, and the page showed 0 `<img>` and 0 broken images (`BrandImage`).
* **The summary is the sent version's.**
  * A licensing body changed after the send did not change it.
  * There is no page count.
  * The client's name and email, the signer and ids are absent.
  * HTML and `<img onerror>` labels render as text.
  * Null amounts show "Amount not stated" and "Total of the stated amounts"; the total is the version's own string.
* **Licence number (BR-6) checks.** A row reading "no licence" means the licence was absent.

  | Tried | Licence |
  |---|---|
  | No cookie | No licence |
  | Forged 43-character cookie | No licence |
  | Link A's live cookie sent to link B | No licence |
  | Quoted cookie value | No licence |
  | Session expired | No licence |
  | Old cookie after a resend and a new verify | No licence |
  | Code-off consent session, then the firm switches the code on | No licence |
  | Declined link with a live cookie | DECLINED, no `summary` |
  | Expired link | Brand and sentence, no summary |
  | A second browser on the same link | No licence |
  | Own live cookie, also when a bad cookie comes first | Shown, as claimed |

* **Licence on the page (React Query re-read).** The licence shows after the right code, after a reload, and after back and forward. After the server session ends, a reload removes it.
  * Note, not a finding: an already-open page keeps showing it until a reload. The same browser earned it.
* **Caching.** Every answer, the 404 included, is `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
* **Layout and accessibility.**
  * The hostile 50-row page had no sideways scroll at 320, 375, 768, 1024 and 1440 px, nor at 200 % zoom (640 css px, scale 2).
  * axe WCAG 2.2 A/AA found nothing at any of those widths, nor on the RTL firm-name pages at 320 and 1440.
  * Keyboard: Tab goes "Send me a code", then "Decline to sign", then back. No brand image takes focus.
  * Mixed Arabic/Hebrew/Latin representative and licensing-body text wraps with `dir="auto"`.
* **No page error.** Only console 401s from the resume probe `/session`, which are expected before a session.

Verdict: no Blocker/Major found 4ba8ebd77b60354b37f35c527e0b6a92b00e4c12
