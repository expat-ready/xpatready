# Review: UI-4a, the header read answers the firm's colour (PR #7730)

Fresh reviewer, round 1, full review of head `e7754eb1a15e6b12f183150acd621b241e8cf654` (base `0f66238cc`), under root `REVIEW.md`.
Branch `claude/ui-shell-e-ui4a-header-colour`. Row: UI-SHELL-POLISH concept §7 ("Monogram in the firm's colour | logic | `GET /platform/branding/header` adds `colour`"), §8 row UI-4.

**0 Important, 2 Nit, 0 Pre-existing**

## What was checked
* **The diff, 5 files:** `api/src/platform/branding/images.ts` (+12/-1), `web/src/modules/platform/header-firm.ts` (comment only), `web/src/modules/platform/header-identity.ts` (the `HeaderFirm` zod type gains `colour`), the new `tests/check_ui4a_header_colour_contract.ts`, and the PR body. All five belong to the row (judgement rule 12, "every file in the diff belongs to the row").
* **`header-identity.ts`, the one file outside the brief's PR 1 list:** this is fine. `HeaderFirm` is defined here, and `header-firm.ts` only imports and parses it (`header-firm.ts:10`). Adding the field anywhere else would mean a second type. The file is also on this lane's PR 2 list, and no other lane owns it.
* **Permissions:** none changed. `routes.ts:52-53` is untouched and stays `@AnyStaff`. `header()` still reads only `s.firmId`, and `readBranding` narrows the query to that firm through `firmScope` (`branding.ts:67`). The colour is already public on every client page (`clientBrand`, `images.ts:129-131`). **No breaker is needed**, as the PR body says.
* **Logic:** `images.ts:82-83` makes one more query, `readBranding(db, firmId, ["colour"])`, and returns `colour ?? HEADER_COLOUR_FALLBACK`. A stored colour that no longer meets the 4.5:1 rule reads as not set, through the existing `readBranding` path, with one log line that names the key only. The answer is always `#rrggbb`. The server's own colour rule guarantees at least 4.5:1 on white for both a firm's colour and the fallback (5.89:1, measured by the test), so white initials on the monogram pass (challenge.md:81).
* **The fallback colour.** The PR uses `#0862c5`, not `NEUTRAL_COLOUR` `#1f4e79`. The brief says "falls back to the brand primary". In the web the brand primary is `--color-primary: var(--erv2-primary-600)` = `#0862c5` (`tokens.css:52,133`), and concept §11.2 gives "white on primary 5.9:1", which is the same colour. `NEUTRAL_COLOUR` is the neutral look of the client pages and emails, not the brand primary. **The choice matches the brief.** The test ties the constant to `tokens.css`, so the two cannot drift apart. One wording conflict elsewhere is listed under Questions.
* **Callers and tests that build a header answer without a colour:** none break.
  * `frame.tsx:252,256` reads only `firm.data?.name` and `firm.data?.logo`.
  * `check_ir3_header_browser.ts:127-132` calls the live route and reads only `name` and the status codes.
  * `check_pf21s_complaints_browser.ts:469` only lists the route as an allowed call.
  * No test fulfils the route with a canned answer.
  * Version skew: if an old API answered a new web, `HeaderFirm.parse` would throw, the query would error, and the frame would show its existing fallback name (`firmWords(undefined, …)`), so nothing crashes. API and web ship in the same deploy anyway.
* **Does the test prove what it claims?** Yes. I ran it from `prototype/`:
  `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ui4a_header_colour_contract.ts`, which gave **13/13 passed, exit 0**.
  I then ran three mutations myself, restoring the files after each (`git status` clean):

  | Mutation | Checks that fail | Result |
  |---|---|---|
  | Fallback set to `NEUTRAL_COLOUR` | C2 ×2, C3 | 10/13, exit 1 |
  | `colour` dropped from the answer | C1, C2 ×2, C3, C4 | 8/13, exit 1 |
  | `HeaderFirm.colour` loosened to `z.string()` | C5 ×5 | 8/13, exit 1 |

  These match the PR body's mutation lines. The test exercises the real `BrandingImages.header` and the real `readBranding` over an in-memory stand-in for the two tables. It reads the primary from `tokens.css` rather than a copied literal. The runner picks it up by its `tests/check_*.ts` name, and its usage line is the plain "no server" form (`run-suites.sh:40,436-440`).
* **Judgement rules (REVIEW.md §9):** none breached. US$0, no new key, account or technology.

## Findings

1. **Nit: stale reason on the route.** Bug class: stale comment.
   * Where: `api/src/platform/branding/routes.ts:51-52`. The doc comment and the `@AnyStaff("IR-3: the person's own firm's name and logo, for the header")` reason still say "name and logo". The answer now also carries the colour.
   * Fix: add "and brand colour" to both. `routes.ts` is outside this PR's file list, so UI-4b can do it, or it can be left.
2. **Nit: the test never shows that another firm's colour stays out.** Bug class: test isolation gap.
   * Where: `tests/check_ui4a_header_colour_contract.ts:31-40`. The stand-in database holds rows for one firm only, so the check that the answer carries only the person's own firm's colour, which challenge.md:97 asks for ("API test: colour returned for own firm only"), is never exercised.
   * The code is right: `readBranding` scopes by firm. The PR's "Done when" also does not claim this, so it does not block.
   * Fix: seed a second firm's `platform.branding.colour` row in `rows()`, then assert that `header(active)` with no colour of its own still answers `#0862c5`.

## Questions for the tech lead (left-out work, REVIEW.md §1)
* **The fallback wording on the Branding page.** It tells the Owner "Not set: the neutral colour #1f4e79 is used" (`web/src/modules/platform/branding/branding-page.tsx:192`). The setting's own description says the same: "Unset: ExpatReady's neutral colour" (`branding.ts:51`). challenge.md:97 also planned "unset means neutral tile".
  * With this PR, the staff header's monogram falls back to the brand primary `#0862c5` instead. That follows the brief and concept §11.2.
  * The sentence stays true for client pages and emails, but an Owner may see a monogram whose colour differs from what the page says is used.
  * If this matters, either reword the page's line in a later row ("…on client pages and emails"), or switch the fallback to `NEUTRAL_COLOUR`, which is one word in `images.ts:37` plus the test's C2 assertion. This is a product preference, not a defect.

## Journey test (reviewer role)
Not applicable to this PR, so no score is given out of 10. UI-4a changes no screen: it adds a read-only field the web does not draw yet. The caller asked for no running app and no :4400. The Film 1 walk and the journey score belong to UI-4b, which draws the monogram.

Reviewer: Approve e7754eb1a15e6b12f183150acd621b241e8cf654
