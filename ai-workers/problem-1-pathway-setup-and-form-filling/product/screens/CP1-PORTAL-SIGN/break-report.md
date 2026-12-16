# CP1-PORTAL-SIGN: break report

## 16 Dec 2026, breaker on head cd1bb884ed4fbad1516dec522de613757e81a80c

The breaker ran an isolated copy `break_sign` on :4442 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped afterwards. It used
the Sample setup from `studio/tests/runtime/cp1-sign-setup.ts`, with scripts kept outside the repo (an API script and two
Playwright probes using the repo's launch options). No code was edited.

**Count: 1 Important, 2 Nit, 0 Pre-existing.**

### Broke

**I1 (Important; bug class: "layout overflow, free text in a no-wrap button"). A long agreement title makes the portal's Home scroll sideways.**
- Steps: send a document titled `Retainer addendum for the work permit extension (Sample)` (56 characters) to Client A.
  Open `/portal/sample-firm` at 375 px.
- Expected: the Sign button wraps and the page fits the screen (STANDARDS reflow; WCAG 1.4.10).
- Actual: the button "Sign Retainer addendum…" is 415 px wide and the page scrolls 73 px sideways.
- Longer titles break wider screens too. Titles can be up to 200 characters
  (`api/src/front-office/signing/any-document/routes.ts:22`). A 159-character Arabic, Japanese and German title gives a
  1496 px button: the page scrolls 697 px sideways at 1024 px and 889 px at 200 % zoom.
- Cause: `DoorButton` puts the firm's free-text title inside `<Button>`, and `buttonVariants` has `whitespace-nowrap`
  (`web/src/components/ui/controls.tsx:13`). See `web/src/modules/portal/home-page.tsx:196`.
- The pay to-do avoided this only because its title is always the short "Invoice N".
- The builder's browser check B1b measures one short title at 375 px only, so this was not caught.

**N1 (Nit; bug class: "stale link mid-action"). A second Sign in another tab ends the first tab with "This link does not work." even though the signature went through.**
- Steps:
  1. Tab 1: on Home, press Sign, agree, and reach the signing frame.
  2. Tab 2: on Home, press Sign on the same to-do. This issues a new portal link, which replaces tab 1's.
  3. Tab 1: press Sign in the frame.
- Actual:
  - The signature lands: `fo_signer.signed_at` is set, and the API replay shows the old frame's sign POST returns 200.
  - Tab 1's polling then gets 404 on its replaced token and shows the not-found page. That page tells the client to use
    the newest email and has no "Back to your portal".
  - The client is told that a link they just signed with does not work.
- Where: `sign-page.tsx:296` (404 leads to not-found) together with `portal.ts:135` (each issue replaces the hash).
- Six parallel POSTs give the same pattern: six 200s, six audit lines, and only the last link opens.

**N2 (Nit; bug class: "test proves less than claimed"). The retainer and consultation version check is never exercised.**
- S5's "replaced" case uses an uploaded document (OTHER) with its status set to CANCELLED by SQL. The status filter catches
  that, not the current-version check at `portal.ts:102-104`. No check sends a RETAINER or CONSULTATION request through
  `open()`.

### Held (attempt, then result)
- **Another recipient (Bea) on the same prospect:** 404 "No such agreement.", not listed, and not readable as a to-do.
- **Client B's session; Client B's case with Client A's request, as A or as B:** 404 "No such case."
- **Unknown or malformed case id (including `x'or'1`):** 404 "No such case." The wording is the same for another
  client's case and an unknown one, so it does not reveal whether a case exists.
- **Malformed or trailing-garbage request id:** 404 "No such agreement." This is checked before the case, so it reveals
  nothing.
- **Staff token on both portal endpoints:** 401 (portal sign-ins only).
- **Signed, declined, cancelled or expired request:** 404, nothing written (the suite's S5), and consistent with my runs.
- **Closed case** (status set to CLOSED by SQL): list 404, issue 404, 0 to-dos.
- **Portal off:** 404 (suite).
- **Request id in upper case:** works and counts against the same limit.
- **Case id in upper case:** the issue path accepts it. `GET /todos/<CASE>~sign:<req>` normalises it and answers 200 for
  the client's own to-do.
- **To-do id tricks** (`~sign:~sign:`, an upper-case request part, a sign id on `/todos/:id/pay`, Bea's request, B's case
  with A's request): all 404.
- **Issue racing a signature** (one sign POST and five issue POSTs in parallel): no 500, and the issues after the signature
  give 404.
- **10-a-minute limit:** 10×200 then 429. Alternating id case does not bypass it. The limit is keyed per account and
  request, so the emailed link still reads WAITING after the 429. Another of the client's agreements still issues.
- **Stale portal link after a re-issue:** 404 at the door. The new link reads WAITING. The emailed link keeps working.
- **Pay step from a portal link:** `POST /api/public/sign/<portal token>/pay` gives 409 before signing, and the suite
  shows 409 after signing (`viaPortal` at `door.ts:180`). No invoice is bound.
- **Raw token:** none of 9 issued tokens' secret parts appear in any row of any public table, or in the copy's api.log.
  Request lines log route patterns only.
- **Audit:** detail holds ids only. A title containing `<script>` and quotes is stored as text in the summary.
- **Non-English titles** (Arabic, Japanese, accented): listed and returned intact.
- **`?back=` fuzz on `portalBack`:** all of these return null:
  - `..`, `%2F..%2F..`, backslashes (`/\evil.com`, `/portal/x\evil.com`)
  - a trailing newline or U+2028, `#x`, a trailing `/`, `/PORTAL/`, `-x`, `%2Fportal…`
  - an upper-case case id, a 64-character key

  These are accepted: a 63-character key, and `xn--` keys, which are valid firm keys
  (`api/src/platform/branding/images.ts:25`). Navigation targets only same-origin paths.
- **Home's `SignDoor` zod regex:** pins the API's answer to `/sign/<token>?back=%2Fportal%2F…` before
  `location.assign`.
- **Keyboard:** the Sign button is reached by Tab at 1024 px and at 200 % zoom (8 presses).
- **rollback.sql:** inside a transaction it drops the index, the check and both columns and deletes the
  `_prisma_migrations` row. A second run is a no-op (IF EXISTS), and migration.sql then re-applies cleanly.

Breaker: Changes cd1bb884ed4fbad1516dec522de613757e81a80c
