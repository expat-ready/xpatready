# Review round 1: console routes (R1.113 to R1.120 placeholders; Lead 14, 4 Dec, P-900/P-905)

Reviewed head `0f7cd6b555bfa64e0e4979ae271cb9594b603675` (branch claude/tender-wozniak-uioeob), diff `0d7984712..HEAD`, 13 files, +190/-4.
Reviewer: fresh context, did not build it. Own isolated copy `rvconr` on :4447 (screens range), AI_LIVE=off, US$0; stopped after.

**1 Important, 3 Nit, 0 Pre-existing**

**Verdict: Changes** (Ship after fixes): the routes, guard, menu order and tests hold. One Important: the placeholder files sit where no later screen PR will write, so the brief's purpose ("each later screen PR touches only its own page file") is not met.

## What I ran
* `check_console_routes_browser.ts 4447 xr_studio_rvconr`: **9/9**. `check_pf17_console_browser.ts`: **32/32** (B9 narrowed line passes).
* My own walk (headless Playwright, signing in on the card like a person): Owner at 1440, 1024 and 400 px and 200 % zoom (512 CSS px): no sideways scroll; keyboard Tab from the sign-in landing reaches "Banner" and Enter opens it; `aria-current` on the active entry; reload and Back keep the page; no console or page error. Support member: menu Firms, Support, Integrations, Security settings (no Staff); opening `/system/staff` **by URL shows the placeholder** (Nit 2).
* `graph.mjs --check`: G1, G2, G4, G5 0. Not re-run: tsc, eslint, count-any (CI enforces, REVIEW.md §2).

## Brief and Done when
| Done when | Result |
|---|---|
| Each new route renders its placeholder for our staff | Met: C1 (7 of 7 routes, heading = label) |
| Refuses a firm user (403 page) | Met: C2, `/api/system/me` 403, "Not available" with the API's words, no placeholder, no menu; firm's own key: sign-in card |
| Nav order as planned; Maintenance last, "Platform" group | Met: `placeholders/sections.tsx:10-18`; R1.113 branch (`origin/claude/sharp-wright-8a7h6f` `frame.tsx`) has the same path, label, key and group |
| Under 300 lines; no screen built | Met: +190/-4 |
| Later screen PR touches only its own page file | **Not met**: Important 1 |

Keys against the rows: Staff `system/platform-user:list` (seeded on main, `20261122060000_pf4s_system_identity/migration.sql:183`; the PF-117 row names `:manage` for invites, `:list` fits a list page); Analytics `system/analytics:view` (PF-118, Owner only, not yet seeded: hidden); Templates `system/template:list` (PF-120, not seeded: hidden); Banner `system/platform-config:manage` (PF-114: Owner publishes); Security settings `system/platform-config:view` (PF-115 seeds it on every role, `20261203083300_shared__pf115_registry/migration.sql:104-107`, so the B9 narrowing is right); Maintenance `system/maintenance-mode:toggle`; Integrations `null` (PF-119 leaves "who may view" as Question 1). All consistent with BR-1 of `screens/PF-17-4/concept.md:23` ("Nav hides a page the person cannot open"), apart from Nit 2.

## Findings

**1. Important — plan path mismatch (the brief's purpose not met).** `web/src/modules/system/routes.tsx:13-19` imports the placeholders from `./placeholders/<x>-page`, but every row's Touch line names the real page at `web/src/modules/system/`: PF-113 `maintenance-page.tsx`, PF-114 `banner-page.tsx`, PF-115/116 `security-page.tsx`, PF-117 `staff-page.tsx`, PF-118 `business-page.tsx` (not `analytics-page`), PF-119 `integrations-page.tsx`, PF-120 `templates-page.tsx` (BACKLOG.md rows 249-286). The R1.113 branch already has `system/maintenance-page.tsx` imported as `./maintenance-page`. So each screen PR that follows its row still edits `routes.tsx` (import line) and deletes a placeholder: the shared-file collision this PR exists to remove. **Fix:** put each placeholder at the row's own path and export name (`system/maintenance-page.tsx` exporting `MaintenancePage`, `system/business-page.tsx` for Analytics, and so on), keep `ComingSoon` and `sections.tsx` in `placeholders/`, and point `routes.tsx` at those paths; a later PR then only overwrites its file. (The R1.113 branch still rebases over `frame.tsx`'s GROUPS line: unavoidable, see Questions.)

**2. Nit — page shown without its key (BR-1).** `placeholders/coming-soon.tsx:8-15` renders for any signed-in staff member, so the Support member opens `/system/staff` (no `system/platform-user:list`) by URL and reads "Coming soon"; BR-1 says a page without its key "says so (403 words)". No data is exposed (the placeholder reads nothing), hence Nit. Fix: in `ComingSoon`, read `me.keys` from the frame's context and, when the section's key is set and missing, show the same no-key notice instead.

**3. Nit — test proves less than it says.** `tests/check_console_routes_browser.ts:69`: after the first click, the previous page's `[data-coming-soon]` is still in the page, so the wait passes before the new page loads. Fix: wait for `[data-coming-soon="<path>"]` (or `toHaveURL`) for the clicked entry.

**4. Nit — port outside the screens range.** `tests/check_console_routes_browser.ts:11,20` default to :4489; screens copies use 4440–4449 (`WAY-OF-WORKING.md:18`). Fix: a free port in that range.

## D1–D20 (placeholder pages only; most dimensions apply to the later screens)
D1 requirement fit: brief met except Important 1 · D2, D3, D4, D6, D7, D18: N/A (no data, no rules, no AI) · D5 stability: reload and Back hold · D8 orientation: place line "ExpatReady console › <page>", active menu entry, title "<page> · ExpatReady console" · D9 flow: menu entries open their pages · D10 words: "Coming soon. This page is not built yet." plain · D11 state: loading, 403, signed-out states inherited from `SystemFrame` · D12 visual: team Notice, heading; side menu panel ends at content height (seen at 1440, not caused here) · D13 a11y: axe 0 at 1440, keyboard reach, no sideways scroll at 400/1024/200 % · D14 team look: same frame and Notice · D15 speed: pages under 1 s on the copy (not measured with JOURNEY_STRICT) · D16 testability: pass and fail per Done when; Nit 3 · D17, D20: simulated only · D19: N/A.
BIC-01 to BIC-20 (EXPERIENCE §6): N/A, not a case-side screen.

## Journey score: 8/10 (pass, no 0) — `journey-test-reviewer-2026-12-04.md` beside this file.

## Questions (left-out work, P-582)
* R1.113's branch must rebase over `frame.tsx` GROUPS (it adds its own Platform group and the maintenance band); someone tells that lane to drop its own GROUPS line and keep `PLATFORM_SECTIONS`.
* PF-119's viewer key (row Question 1) and PF-117/118/120 key changes will edit `placeholders/sections.tsx`: a second shared file. Fine if the Lead accepts it; otherwise each row keeps its key in its own page file.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); tsc, eslint, count-any not re-run.

Round 1: Changes 0f7cd6b555bfa64e0e4979ae271cb9594b603675

## Round 2 (diff only: `git diff 0f7cd6b55..42fc42bae`, 18 files, +77/-54)
**0 Important, 0 Nit, 0 Pre-existing** (no new finding in the diff). Round-1 items:
* **1 Important: fixed.** The placeholders now sit at the rows' own paths and names: `system/staff-page.tsx`, `business-page.tsx` (exports `BusinessPage`, route `/system/analytics`), `integrations-page.tsx`, `templates-page.tsx`, `banner-page.tsx`, `security-page.tsx`, `maintenance-page.tsx` (exports `MaintenancePage`, the same file and name as the R1.113 branch). `routes.tsx:14-20` imports them, and `placeholders/` keeps only `coming-soon.tsx` and `sections.tsx`. A later screen PR now overwrites one file. It fixes the root cause, not just the symptom.
* **2 Nit: fixed.** `placeholders/coming-soon.tsx:9-13` shows `NOT_YOURS` (`data-not-yours`, warn Notice) when the page's key is missing. `useSystemStaff` reads the frame's context, which only exists once `/api/system/me` has answered, so it is never null there. Effect: the Owner sees the no-key words on Analytics and Templates until those keys are seeded, which is consistent with BR-1; C1 asserts it. A new check proves the Support member typing `/system/staff` gets the no-key words.
* **3 Nit: fixed.** `tests/check_console_routes_browser.ts:73-77` waits for the clicked entry's own `[data-coming-soon="<path>"]`.
* **4 Nit: fixed.** The default port is now 4440, in the screens range.
* Re-run on my copy :4447: `check_console_routes_browser.ts` **10/10**. Copy stopped. tsc and eslint not re-run (the builder reports exit 0; CI enforces them).
* Journey score unchanged at 8/10. The "next step obvious" half-point from round 1 (Nit 2) is now addressed.
* Questions from round 1 still stand for the Lead: the R1.113 rebase over the GROUPS line in `frame.tsx`, and later key changes editing `sections.tsx`.

Reviewer: Approve 42fc42bae322ffda065dc6b9f864ea6ec6beb684
