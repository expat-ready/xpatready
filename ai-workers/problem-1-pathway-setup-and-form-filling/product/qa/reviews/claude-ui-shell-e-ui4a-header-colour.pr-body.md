Title: screens + runtime: R1.80 UI-SHELL-POLISH UI-4a — the header read answers the firm's brand colour (for the monogram)

## Explainer
What changed: `GET /api/platform/branding/header` now also answers `colour`, always a `#rrggbb`: the firm's own brand colour from Branding, or the app's brand primary `#0862c5` when the firm has set none (or its stored colour no longer fits the 4.5:1 rule). The web read type (`HeaderFirm`) takes the new field. No UI change: UI-4b draws the monogram in it.
Why: UI-SHELL-POLISH concept §7 ("Monogram in the firm's colour | logic | GET /platform/branding/header adds colour") and §8 row UI-4; §13 items 8-9. Film path P-1107, P-1078, P-1059.
What could break: the header read's answer has one more field. The web type now requires it; the server always sends it (same deploy). No permission change: the route stays `@AnyStaff` (`routes.ts` untouched), and the colour is already public on every client page (`GET /api/public/firms/<key>/branding`).

## What and why
Row **UI-4a** (lane E, UI-SHELL-POLISH UI-4 part a; brief from the Lead's speed plan, 18 Dec).
* `api/src/platform/branding/images.ts`: `header()` reads the firm's `colour` with `readBranding` (one query, a stale value reads as not set with one log line naming the key only) and answers `colour ?? HEADER_COLOUR_FALLBACK`.
* `HEADER_COLOUR_FALLBACK = "#0862c5"`: the brief's "brand primary" is the web's `--erv2-primary-600` (concept §11.2 "white on primary 5.9:1"), **not** `NEUTRAL_COLOUR` `#1f4e79` (the client pages' and emails' neutral look). The test keeps the constant equal to `tokens.css`. If the tech lead prefers the neutral colour, it is a one-word change.
* `web/src/modules/platform/header-identity.ts`: `HeaderFirm` gains `colour` (regex `#rrggbb`). The read type lives here (pure, Node-readable); `header-firm.ts` parses with it, and its comment now names the colour. This is the one file beyond the brief's list (it is in this lane's PR 2 list; no other lane owns it).
* New test `tests/check_ui4a_header_colour_contract.ts` (pure, no database, US$0).

## Plan
1. API field and web type (done). 2. Contract test with mutations (done). 3. Fresh reviewer on the exact head; then ready-opener.

## Done when; stop after 3 tries on any one check
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ui4a_header_colour_contract.ts` exit 0, 13/13: colour present and a valid hex (C1); no colour → brand primary = tokens.css `--erv2-primary-600`, meeting 4.5:1 (C2); a stale colour → brand primary (C3); fields name, logo, colour only (C4); the web type refuses a missing or non-`#rrggbb` colour (C5).
* CI green on the head; a reviewer `Reviewer: Approve <full head sha>`.

Mutation: header() without colour -> C1, C2 (2 lines), C3, C4 fail (8/13, exit 1)
Mutation: fallback NEUTRAL_COLOUR -> C2 (2 lines), C3 fail (10/13, exit 1)
Mutation: fallback "" -> C2 (2 lines), C3 fail (10/13, exit 1)
Mutation: HeaderFirm.colour made z.string().optional() -> C5 (6 lines) fail (7/13, exit 1)

## Checks
* The contract test: exit 0, 13/13.
* `tsc -p web/tsconfig.json --noEmit`: exit 0.
* `tsc -p api/tsconfig.check.json --noEmit` in this cloud container: errors from the missing generated Prisma client (`npm ci --ignore-scripts`; e.g. `tx` implicitly any in `upload`/`clear`, untouched lines); the one error in this PR's own lines (the test compared two literal constants, TS2367) is fixed by typing `HEADER_COLOUR_FALLBACK` as `string`. The PR's type check is the proof.

Docs read: none (no new library API)

Breaker: no (a read-only field on an existing any-staff read; no permission, schema or money change).
