# Break report: claude/screens-minor-batch-s6 @ fa9050d0a097473648c7f1f68b5d3f7e7fdfe9e3

Base origin/main 3bc0a01d7. Isolated copy `bk6` on :4466 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped and removed afterwards; :4400 never used.
Scope: the PR's six fixes (QA-504, QA-1161, QA-1162, QA-1164, QA-1180, QA-1181). The scripts lived outside the repository (`npx tsx`, Playwright, `@axe-core/playwright`, WCAG 2.2 AA tags).
The PR's own check `check_s6_refusal_states_browser.ts 4466 xr_studio_bk6`: 15/15 on my copy.

## Findings

### m1 (Minor): every 403 on the two automation pages reads as "needs Template: configure", even for someone who holds that permission
- Where: `web/src/components/ui/no-access.tsx:21` (`isRefusal` = `status === 403`), used at `automatic-messages-page.tsx:126` and `timings-page.tsx:110` with a fixed `need={CONFIGURE_KEY}`.
- Steps: sign in as the Owner (user-R, who holds `agent/template:configure`). In Playwright, route `GET /api/front-office/automation/recipes` to answer
  (a) 403 `{code:"NOT_LICENSED"}`, (b) 403 `{code:"AUTHZ_UNCONFIGURED"}`, (c) 403 `MISSING_PERMISSION` with `missing:["agent/prospect:show"]`, (d) a 403 HTML page such as a proxy might send.
  Then open /platform/automatic-messages and /platform/advanced/timings.
- Expected: only a `MISSING_PERMISSION` refusal shows the not-allowed state, and it names the key or keys from `missing`. Any other 403 is an error, or at least does not claim a permission the person already holds.
- Actual: all 4 cases, on both pages, show "You don't have access to this. It needs the "Template: configure" permission…" to an Owner who holds it.
- Why only Minor: the server cannot send these today. The route needs only `agent/template:configure`, which is not a licence key (`catalogue.ts:17`, `LICENCE_KEYS` = the 3 sign-off keys), and nothing else on the route returns a 403. A later licence or other change would make the page say something untrue.
  The fix is to test `e.problem.code === "MISSING_PERMISSION"` and pass `missing`.

### m2 (Minor): the Trust refusal's why line says "the money held for them" to a firm that has trust off
- Where: `web/src/modules/client-money/trust/home.tsx:23` (`TRUST_REFUSED_WHY`), shown at `:48` before the page knows whether trust is on.
- Steps: add a READ_ONLY staff member to **sample-solo** (trust off), accept the terms, then open /money/trust at 375, 1024 and 1440.
- Expected: per the PR's own reasoning (AG-6-59; the refusal is drawn before trust is known), nothing on the page should point to trust for a trust-off firm.
- Actual: "This page reads your clients' invoices and the money held for them, so it needs that permission." The word "trust" never appears, so the PR's `TRUSTWORD` regex passes. But "money held for them" describes trust in other words, and it is untrue for a firm that holds no client money. To move and Monthly check show nothing comparable for the same person.
- Suggest: a why line that does not mention held money (for example "This page reads your clients' invoices, so it needs that permission."), or Question 1's ruling.

## Observations (not findings)
- The new `inline` prop on `FeatureOff` (`feature-off.tsx:17`) has no caller: all 3 uses are full-page banners. It is harmless.
- `frame.tsx:125` finds the not-found page by comparing to the literal "Page not found". App.tsx:70 repeats that literal instead of importing `NOT_FOUND_CRUMB`, so if either one changes, QA-1164 quietly comes back. The PR explains why App.tsx is not edited here. `check_s6` line E would catch it.
- When refused, Timings keeps its header text and its links to "Bookings › Timings" and "Automatic messages", and a Case Officer cannot open Automatic messages either. The error box on main had the same header, so this is not new.

## What held
- **Several missing keys (API):** as a Case Officer, `GET /api/platform/billing/change-plan` returns "You need the "Subscription: upgrade" and "Subscription: downgrade" permissions…" with `missing` holding both keys. `PUT /api/platform/templates/x` does the same for "Template: edit" and "Template: publish". With 3 keys, `missingWords` gives "A", "B" and "C" (an Oxford-less "and"). No raw key appears in `detail` or `message`, and the code stays `MISSING_PERMISSION`.
- **Keys with dots or dashes:** the API's `keyWords` matches the web's `staff/contract.ts` `keyWords` for `prospect:view.own`, `case:form-approve`, `client-money:move.all-x`, `x:` and `x`. `FIRM_KEY` (`keys.ts:21`) allows dots only in the verb, and the verb rule handles them. An empty `missing` list cannot reach `missingWords` (the guard checks `missing.length`).
- **Nothing reads the old wording:** no web code reads `MISSING_PERMISSION` or takes a key out of the detail. The old sentence is still used only by the system or console guard and by the 3 firm-side refusals the PR names in Question 2.
- **Non-403 failures stay errors on both automation pages:** a 500 gives the "Could not load…" box with Try again, and so does a network abort (`route.abort`). A 428 `TERMS_PENDING` also gives the error, not NoAccess.
- **Officer refusal:** a Case Officer at /platform/automatic-messages and /platform/advanced/timings sees exactly 1 not-allowed state with "Template: configure" and no raw key. axe finds 0 violations in `main`. Keyboard reaches "Go to your home" (Tab ×36 and ×39, through the settings menu), Enter goes to /home, and there are no page errors. At 512 CSS px (1024 at 200 % zoom) nothing overflows.
- **Trust off, sample-solo Owner (user-S):** To move, Trust and Monthly check each show the one-sentence banner with "Go to your home" (href /home) at 375, 1024 and 1440. No "trust" or "monthly check" appears in the body text, the title, aria-label, title or alt. Nothing overflows horizontally, and axe finds 0 violations.
  The link is reached by Tab ×11, and its focus ring is visible (3 px ring, screenshot at 1024 and 200 % zoom). The sample-solo READ_ONLY person sees NoAccess on all 3 pages with no trust word, apart from m2.
- **Trails:** /platform/team reads "Settings › Team", /platform/advanced "Settings › Advanced", /platform/advanced/timings "Settings › Advanced › Timings", and /platform/automatic-messages "Settings › Automatic messages", so real pages keep their area.
  "Page not found" stands alone for /platform/no-such-page, /platform/advanced/no-such, /PLATFORM/No-Such, /front-office/no-such, /money/no-such, /home/no-such, /tasks/no-such, /settings/no-such and /account/no-such, as the Owner and as a Case Officer.
  /cases/no-such is outside `STAFF_ADDRESS` and goes to the Cases module's own page; this PR does not touch it.
