# IR-12 — A real front door: review (round 1)

Independent reviewer, fresh context (did not draft or challenge), 7 Dec 2026, per root `REVIEW.md`. Head **59ac87d48b8ab0d9ef550a9a76e0551f60a7ebe2**, `git diff origin/main...HEAD`: `concept.md` (73 lines), `challenge.md`, `design/layout.html`; records only, no app code. Code read on this head under `prototype/studio/web/src`.

**1 Important, 3 Nit, 0 Pre-existing**

## What was checked and holds
* **Challenge answered.** M1 (BR-1 (1) reads `staffToken()` or the `xr-staff-signed-in` mark; #5530 in §8 and DoR; test BR-1/M1), M2 (BR-1 (3), BR-1b, question 3, `check_bk4a_browser.cjs:61,72-73,79-88` named in §8), M3 (`modules.tsx` `APP_ROUTES`, `where.ts` `case "content"`, `programs.tsx:67`, `App.tsx:69,176`, scan forms `to: "/"`, `=== "/"`, `? "/"`), m1 (BR-7: `ErrorPage` is `TabBoundary`'s body, no second boundary), m2 (`useLeaveTab()`), m3 (outside where-line), m4 (`layout.html:29` header button is `btn out`), m5 (BR-5 + test), m6 (#5572, #5530 batons), m7 (`DEMO_DOOR`). M4 partly: see N3.
* **Code claims spot-checked, all true:** `App.tsx:47` (top table, Shell under `*`), `:52-55` (`KnownPerson`), `:69`, `:92` (`home="/"`), `:126` (`/` = Programs), `:152` (inner not-found), `:176`; `workspace.tsx:50` (`PUBLIC`), `:66` (`useLeaveTab`), `:286`, `:294` (`TabBoundary`, words "your other open items are as you left them"), `:327`; `where.ts:10,19,44,56,57`; `frame.tsx:66` (Content link `to: "/"`), `:136`; `simulated-people.ts:37` (`homeOf`); `programs.tsx:67`; `modules.tsx:15-21`; `/home`, `/pricing`, `/sign-up` are module routes (`modules/platform/routes.tsx:38,49,50`); `runtime/cases.tsx:83`, `clients.tsx:77` inner `*`. The root-link scan's forms match every current root use in `web/src` (incl. `combination.tsx:61` via `?? "/"`).
* **R1 rows:** all 15 cited (R1.26, .37, .104, .53, .61, .58, .80, .63, .74, .62, .76, .8, .14, .89, .90) are **Works** in `qa/CAPABILITIES.md`; R1.13 is cited only as not covering client errors.
* **Rules and order:** touch list has nothing on the forbidden list (no `api/**` incl. `person-link*`/`case-firm-door`, `prisma/**`, `deploy/**`, `check_pf120_*`, `platform/identity/**`, billing); App.tsx's pill and footer lines excluded; lands after IR-3, IR-1, IR-2a, IR-13 with batons named. BR numbering BR-1, BR-1b, BR-2 to BR-8 consistent; each BR has a test with a fail or negative case; Mutation line present. Three questions, each with a recommendation (P-484 (3) was a Lead ruling under P-223 (4), so the Lead may amend it). No personal names. Legal/security lines on the regulator and data strip marked.
* **Walk by screens present:** §1 journey, §4 states list, and the board's five panels (landing, not found signed out, signed in / inside Content, error, 400 px).
* **Size:** concept 73 lines (< 100).

## Findings
**I1 — Important (claim beyond qa row; BR-2's own rule).** Several landing sentences say more than the rows they cite, and BR-2's check cannot catch it (it checks row status, not wording):
* `concept.md:48` "your notes and **messages** sit on one timeline" — R1.76's done-when is notes and a timeline of what happened; no cited Works row puts messages on that timeline.
* `concept.md:46` "Retainers **with every item the regulator lists**" — R1.53's done-when is that a draft *shows* the Code's items *present or missing (non-blocking, P-566)*; a retainer can be sent with items missing. Same sentence: "one **secure** link" is a security claim with no "Unconfirmed: no counsel" (the footnote covers the regulator wording only).
* `concept.md:30` hero H1 "…to **filed** forms" — no row says the app files; R1.80 fills and validates. The hero line and H1 are outside `claims.ts` (BR-2 covers "every block's sentence"), so nothing checks them.
* Smaller: `concept.md:45` "the consultation agreement signed before the first meeting" — R1.104: only for a booking type that needs it.
Fix: reword within the rows (e.g. "your notes sit on one timeline with everything that happened"; "Retainers checked against every item the regulator lists"; "one single-use link"; "…to filled IRCC forms"; "…signed before the first meeting when you require one"), mark any remaining security word "Unconfirmed: no counsel", and bring the H1 and hero line into `claims.ts` with their rows so BR-2 covers every sentence on the page; mirror the words in `layout.html`.

**N1 — Nit (board contradicts rule).** `design/layout.html:53` labels panel 4 "Error page (top-level boundary, or one workspace tab)"; BR-7 (after m1) has no top-level boundary. Fix: "Error page (inside any tab, public pages included)".

**N2 — Nit (check fails on the PR's own code).** §6 `check_ir12_root_links.ts` allows root links only inside `front-door/`, but BR-6/BR-7's signed-out "Go to the home page" is a link to `/` from `components/not-found-page.tsx` and `error-page.tsx`. Fix: say the two pages take the target from a `front-door/` helper (BR-1's target), or list them in the scan's allowance.

**N3 — Nit (challenge M4 partly taken).** M4 asked §8 to name the changed test files by a stated grep and to run the full browser suite before review; §8 gives counts (167/149) and a stop at ~25 files, but no grep and no full-suite run. Fix: add the grep (e.g. tests asserting `pathname === "/"`, the Programs heading or QA-54's notice at the bare root) and "full browser suite on the builder's copy before review".

## Questions (left-out work, for the Lead's rows)
* Already named as Not built in §6b: real HTTP 404 status, client error reports, product picture, IR-14 link, full `/content/…` move. Nothing else left out found.

Reviewer: Changes 59ac87d48b8ab0d9ef550a9a76e0551f60a7ebe2

## Round 2 on b94b3a2d3ccd0876ca9d089c159ebfa3e7c716d9 (diff only, `git diff 59ac87d4..b94b3a2d` on `concept.md` and `design/layout.html`)

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff)

* **I1 — fixed.** Each new sentence checked against its row in `qa/CAPABILITIES.md`:
  * H1 "…from first enquiry to IRCC forms": no "filed"; R1.80 fills forms. The H1 and hero line are now under BR-2 (`concept.md:21`, "the H1 and the hero line included") with rows R1.26, R1.37, R1.53, R1.58, R1.80 (`concept.md:30`).
  * "…where you require one, a consultation agreement signed before the first meeting": R1.104 ("a booking whose type needs it").
  * "Retainers that show which of the regulator's 26 items are in place before you send": R1.53 (the Code's items shown present or missing; row title "the regulator's 26 items"); the footnote keeps "Unconfirmed: no counsel".
  * "signed and paid by a single-use link": R1.61's own title; "secure" removed.
  * "your notes sit on one timeline per record": R1.76 (notes; each case, person and prospect has its own timeline); "messages" removed.
  * `layout.html:30,34,35,37` carry the same words.
* **N1 — fixed.** `layout.html:53` now reads "TabBoundary's body, on every route".
* **N2 — fixed.** `concept.md:55`: the not-found and error pages reach `/` only through `front-door/`'s `homePageHref()`, so the scan's `front-door/` allowance holds.
* **N3 — fixed.** `concept.md:68` names the grep and the full browser-suite run before review. The suite runner is `product/tools/run-suites.sh` (it has `--changed`, as the line says). The bare name `run-suites.sh` is clear enough: no finding.
* Concept still 73 lines. Nothing else in the diff.

Reviewer: Approve b94b3a2d3ccd0876ca9d089c159ebfa3e7c716d9

## Build review round 1 on f219563e9fbd3fc6fa0e3c85c47ad9dfc5b9e7cb (fresh reviewer, full head)

**3 Important, 3 Nit, 1 Pre-existing.** Verdict: **Changes** (Ship after fixes): three Important findings, each a small fix. Not a risky PR (no money, permissions, schema, CI). Journey score (reviewer role, the one score for this check): **8.5/10, pass** (`journey-test-reviewer-2026-12-08.md`).

Read: concept round 2, Lead 52 Q1-Q3, Lead 56 (P-942), the PR body, `git diff b46c0adbe3...f219563e9f -- prototype`. Ran: `check_ir12_root_links` 22/22, `check_ir12_claims` 9/9, `check_bk3_frame` 156/156, web `tsc` exit 0, `graph.mjs --check` G1/G2/G4/G5 0; isolated copy `screens_ir12r` on :4442 (stopped after): `check_ir12_front_door_browser` 48/48, plus my own walk (journey report).

### Important
1. **Cases' and Clients' unknown addresses keep the old not-found notice** (concept BR-6 and §8's touch list: "Content's, Cases' and Clients' inner `*` use the same body"). `web/src/runtime/cases.tsx:89` and `runtime/clients.tsx:77` are unchanged and not named under Not built or Questions. Walk: `/cases/nope/x/y` as the Case officer shows "Page not found / Back to cases", no address and no sentence. Class: concept element left out, unnamed (REVIEW §1). Fix: `<NotFoundBody back={{ to: "/cases", label: "Back to cases" }} />` (and `/clients`, "Back to clients"), plus a line in the browser check for `/cases/nope`.
2. **The browser-tab title goes stale after the landing and the not-found page.** `modules/front-door/front-door-page.tsx:16` and `components/not-found-page.tsx:16` set `document.title` without a cleanup, so the next page that names no title of its own keeps it. Walk: landing → Sign in: the firm sign-in at `/home` is titled "ExpatReady · Practice software for Canadian immigration firms"; `/no-such-page` → Sign in: titled "Page not found · ExpatReady". Before this PR, Shell's cleanup reset it to `APP_NAME` (`App.tsx` ~line 111). Class: effect without cleanup. Fix: `return () => { document.title = APP_NAME; }` in both effects, and one browser-check line (not-found → Sign in → the title is not "Page not found").
3. **Two contract lines of concept §6 are not proved.** (a) BR-5 m2, "no second tab when `/content` is already open": `tests/check_ir12_front_door_browser.ts:104` counts strip tabs ≤ 1 in a browser that only ever has one tab (the strip is not even drawn with one tab, so the count is 0 either way); a `Navigate replace` hand-over passes it too. (b) BR-7 "another tab keeps its typing" has no line. The code is right (walk J4: kept tabs `/content` + `/`, active `/`, ends with one tab at `/content`; J4b: `/structure` + `/` keeps two), so this is only the test. Class: test proves nothing. Fix: seed `xr.workspace.v1:local` with `[/content, /]` active `/` and assert one tab at `/content` (it must fail with `useLeaveTab` swapped for `Navigate`); seed `[/structure with a draft, /_throw]` and assert the draft is still there after the error page.

### Nit
1. **Import cycle** `components/workspace.tsx:27` → `modules/front-door/root-route.tsx:6` → `workspace.tsx` (useLeaveTab). It works only because both uses are inside render; a top-level use later breaks it by module order. Class: import cycle. Fix: move `rootTargetNow`/`useRootTarget` into `front-door/root.ts` (or a `target.ts` that imports no workspace).
2. **The error page's reference line prints the full address, query and token included** (`components/error-page.tsx:19`, `workspace.tsx:304`): on a client's `/sign/<token>` or `/money/pay/<token>` page, "quote this to support" invites pasting the single-use link. Class: secret in visible text. Fix: show the path with `SIGN_LINK` tokens masked and no query.
3. **The landing and not-found headers read "ExpatReady | ExpatReady"** (the logo wordmark plus `title="ExpatReady"`, `front-door-page.tsx:21`, `not-found-page.tsx:37`), over an empty where-line bar (screenshot landing-1440). Class: duplicated label. Fix: a title that adds something (or none, if Frame allows), within Lead 56's "header minimal".

### Pre-existing
1. **The error page replaces the whole frame**: no header and no open-items strip (walk J6: `header` 0, `[data-ws-strip]` 0), so "your other open items are as you left them" has no visible way to them except the full-reload home link. `TabBoundary` wraps the Frame (`workspace.tsx:329`) since PF-31 (one router per workspace tab); the old body did the same. For a later row: draw the boundary inside the Frame's main.

### Checked and holding
* **BR-1 order** (`front-door/root.ts:8-13`) is the concept's: staff token or mark → `/home`; console → `/system`; unknown chosen → `/sign-in?unknown=1`; known → `homeOf`; else landing. The hand-over always runs inside a tab (every route sits in `TabHost`), so `useLeaveTab` is the path; `leave` replaces when no other tab shows the target (Back never stays on `/`), else closes the `/` tab. Query kept (`/?q=visa#row` → `/content?q=visa`; the hash drops, harmless).
* **Error page inside the class boundary**: `rootTargetNow()` reads only storage (no hooks), `<a href>` needs no router context; walk J6: "Go to your home" → `/content`, axe clean, never the code's message.
* **No link to Content at `/` left**: the scan plus a wider grep of `web/src` (`"/"`, `'/'`, `` `/` ``, `/?`, `/#`, concatenations, `location.*=`): none outside `front-door/`. `api/src`: the redirects go to `/platform/connections`, `/account/email`, the calendar and pay callbacks; no email or redirect to the root.
* **Untouched tests at `/`**: 31 untouched files open `/` or `/?…`; each sets the Configuration author (`user-A`) first, by `addInitScript` or `localStorage`, so the hand-over carries them with the query. Not run by me (see below).
* **Claims** (`claims.ts`) match concept §5 word for word; all 15 rows Works in `qa/CAPABILITIES.md`; both "Unconfirmed: no counsel" lines shown. One filled button in view (BIC-11 (one filled button per view)).
* **`/_throw`** (PR Q3): `useDemoOn` is true only where `/api/demo/status` is not 404, and `api/src/main.ts:246` (DEMO-OFF) 404s it off a local copy, so it is Local-only. PR Q1 (`CONTENT_ADDRESS` as one list) and Q2 ("No such page" on the line, BK-3's rule): agree, both recommended as written.
* Scope kept: no `main.tsx`, `api/**`, `prisma/**`; App.tsx's pill and footer lines and `frame.tsx` lines 89+ untouched.

### Scores (D1-D20, one line each; scorecard BIC-01-BIC-20: N/A, not case-side, concept §4c)
D1 requirement fit: Partly (Important 1). D2 data integrity: N/A (no data). D3 reuse: Met (one body, one claims file). D4 rule integrity: N/A. D5 stability and recovery: Met (reload, Back, kept tabs walked). D6 freshness: N/A. D7 AI trust: N/A. D8 orientation: Met (where-line, no crumb at `/`). D9 flow: Met (one filled button, Sign in → `/home`). D10 language: Met. D11 feedback and state: Partly (Important 2). D12 visual quality: Partly (Nit 3). D13 accessibility and responsive: Met (axe clean at 1440, 1024, 1024 at 200 %, 400, dark; keyboard order sensible). D14 team's look: Met (team tokens, Frame). D15 speed: Met (landing drawn in 506 ms, LCP 504 ms, no API call). D16 testability: Partly (Important 3). D17, D20: simulated only. D18 provenance: Met (claims tied to rows). D19 end-to-end: Met (visitor → trial, pricing, sign-in).

### Could not check
A real screen reader; the 31 untouched root-opening suites were not run (only read); the hosted demo (not reachable from here); an intended user's unaided walk (D17, D20 stay with the founder).

Reviewer: Changes f219563e9fbd3fc6fa0e3c85c47ad9dfc5b9e7cb

## Build review round 2 on d1f6b97da34366fbea92d68e6c0a1ce7dc42a866 (diff since f219563e)

**2 Important, 1 Nit, 0 Pre-existing.** Verdict: **Block** (REVIEW.md §6.3: an Important still open after round 2 is a Block; the tech lead decides). Not a risky PR. Both open items are small: one test line, one regex. Journey score: no new journey this round (round 2 is diff only, P-277); the round-1 reviewer score stands at **8.5/10, pass** (`journey-test-reviewer-2026-12-08.md`).

Read: only `git diff f219563e9f..d1f6b97da3 -- prototype product/qa/reviews/claude-screens-ir12-build.pr-body.md` (13 files). Ran: `check_ir12_root_links` 24/24, `check_ir12_claims` 9/9, web `tsc --noEmit` exit 0; isolated copy `screens_ir12r` on :4442 (stopped after): `check_ir12_front_door_browser` 55/55, twice. Probed `referenceOf` with tsx (below).

### Round-1 findings, each checked once
* **I1 / break Major 2 (Cases and Clients not-found): fixed.** `runtime/cases.tsx:90`, `runtime/clients.tsx:78` use `NotFoundBody` with their own way back; the new browser line checks `/cases/nope/x/y` and `/clients/nope/x` for the body, the address and the back link. Without the fix the old Notice has no `[data-not-found]`, so the line fails.
* **I2 / break m3 (stale browser-tab title): fixed.** Both effects now restore `APP_NAME` on leaving (`front-door-page.tsx:16`, `not-found-page.tsx:15`); the error page names the tab. The new line (landing → Sign in, not-found → Sign in) fails without the cleanup, as round 1 saw.
* **I3(a) (no ghost tab at `/`): fixed.** The seeded `[/content, / shown]` list goes through `load()`'s `same` branch to `leave()`, which closes the `/` tab; with `Navigate replace` the `/` tab would move to `/content` and the kept list would hold two, so the line (`kept.length === 1`, no `irB`) fails without `useLeaveTab`.
* **I3(b) (another tab keeps its typing): not fixed.** See Important 1.
* **Break Major 1 / Nit 2 (token in the error reference): fixed for `/sign` and `/money/pay` and the query, not for every token address.** See Important 2.
* **Nit 1 (import cycle): fixed.** `front-door/target.ts` imports no workspace; `workspace.tsx:27` and `not-found-page.tsx` import from it; `root-route.tsx` keeps only `useLeaveTab`.
* **m4 (`/` kept as a tab): fixed.** `workspace.tsx:136-138` never stores `/`; `load()` (`workspace.tsx:111`) lets `/` take over the shown tab only when `rootTargetNow()` is not null, which is the case where `RootRoute` hands that tab over at once, so no `/` tab survives either way. The landing-with-a-kept-tab line checks `/structure` kept and `/` not kept. A signed-in `/` replaces the shown non-draft tab (Lead 13's typed-address rule); the PR names it.
* **m5 (`/_throw` on a failing API): fixed.** `ThrowRoute` (`App.tsx:72-77`) throws only when `/api/demo/status` answers `ok`, draws nothing while pending, and a network error or 5xx leaves `data` not `true` → not-found. The 502 line fails without it (`useDemoOn` was "not 404").
* **m7 (`/content/`): fixed** (`App.tsx:210`). m6 kept, Nit 3 left for IR-3: reasons accepted (BR-1b; the header is IR-3's).

### Important
1. **I3(b) is still a test that proves nothing** (round 1 Important 3(b), not repeated; class: test proves nothing). `tests/check_ir12_front_door_browser.ts:142-151` types into Immigration programs' search box and waits for `q` in the address (line 143); `pages/programs.tsx:144-145` draws that box from `q` (`useState(q)`, `setTyped(q)`). So the line passes even if the other tab were remounted (a boundary moved round the workspace and reset on a move, say): the text comes back from the address. The `__ir12` flag proves only "no full reload". Root cause not tested. Fix (one line each): before clicking `irT`, mark the input element itself (`await box.evaluate((el) => { (el as any).__kept = 1; })`) and after Back assert the shown input still carries the mark (the same element, never remounted); or type into a Studio draft field, as round 1 suggested. Check it fails by wrapping `WorkspaceRouter`'s children in a keyed boundary.
2. **The error reference still prints a client portal activation token** (break Major 1's class, symptom fixed, not the cause; class: secret in visible text). `modules/front-door/root.ts:22` masks only `^/(sign|money/pay)/`; `/portal/:firmKey/activate/:token` (`modules/portal/routes.tsx:12`) also renders inside `TabBoundary` (module routes sit in `App.tsx:50`'s `WorkspaceRouter`). Probe: `referenceOf("/portal/acme/activate/SECRETTOKEN")` → `/portal/acme/activate/SECRETTOKEN`, so a crash on the activation page asks the client to send their single-use token to support. Fix: mask that path too (`.replace(/^(\/portal\/[^/]+\/activate)\/[^/]+/, "$1/…")`, or one exported list of token-address patterns that `referenceOf` reads), plus its fail-side case in `check_ir12_root_links.ts:42`.

### Nit
1. `components/error-page.tsx:11` restores the literal `"ExpatReady"` where the two sibling effects use `APP_NAME` (class: duplicated constant). Fix: import `APP_NAME` from `@/components/frame`.

### Scores
Unchanged from round 1 except D1 requirement fit: Met (I1 fixed); D11 feedback and state: Met (I2 fixed); D16 testability: Partly (Important 1).

### Could not check
A crash on the real portal activation page (no failing switch there; the probe is of `referenceOf` itself); the other suites the builder re-ran (not re-run here; the builder's numbers stand).

Reviewer: Block d1f6b97da34366fbea92d68e6c0a1ce7dc42a866

## Build review round 3, fresh reviewer, whole head a4b018223582d8fb333815e5f6433393d43496f7

**0 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve). Not a risky PR (no money, permissions, schema, CI or merge rules). Journey score (reviewer role, the one score for this check): **9.5/10, pass** (`journey-test-reviewer-fresh-2026-12-08.md`).

Read (own view first, earlier rounds after): concept round 2, Lead 52 Q1-Q3, Lead 56 / P-942, the PR body, the whole `git diff b46c0adbe3...a4b0182235 -- prototype` (50 files). Ran: `check_ir12_root_links` 27/27, `check_ir12_claims` 9/9, `check_bk3_frame` 156/156, web `tsc --noEmit` exit 0, `graph.mjs --check` G1/G2/G4/G5 0; isolated copy `screens_ir12f` on :4442 (stopped after): `check_ir12_front_door_browser` 55/55; my own walk at 1440 px (and 1024 px dark).

### Checked and holding
* **BR-1** (`front-door/root.ts:8-14`) in the concept's order; walk: fresh `/` → landing; Start free trial → `/sign-up` ("Start your free trial"); Back → `/`; Sign in → `/home` ("Sign in to your firm"); Configuration author at `/` → `/content` (Immigration programs).
* **BR-2** `claims.ts` matches §5 word for word; all 15 rows Works; both "Unconfirmed: no counsel" lines shown. **BR-3** no `/api/` call on the landing (the check's watch sees Content's). One filled button in view (BIC-11, one filled button per view).
* **BR-4** `CONTENT_ADDRESS` (`App.tsx:62`) covers every Shell inner route (`/content`, `/start`, `/review…`, `/structure`, `/c/…`, `/library/…`, `/release`, `/releases`, `/ai…`, `/activity`); no root link meaning Content left in `web/src` (wider grep: `"/"`, `/?`, `location.*`, `?? "/"`); `api/src` has no redirect or mail link to the root.
* **BR-6** `/no-such-page` signed out (address, sentence, Go to the home page + Sign in, footer) and signed in ("Go to your home"); `/content/whatever` inside Content with "Back to Immigration programs". `/cases/nope` matches `/cases/:id`, so it is the case page's own "This case could not be opened" (not an unknown address; unchanged, correct).
* **BR-7** `/_throw` signed out and as the author: the card, Reload (stays on the error, as a throw should), the way home (→ landing / → `/content`), reference with no stack; axe clean in the check.
* **Rounds 1-2 all closed:** round-2 I1 (the check now marks the input element itself, `check_ir12_front_door_browser.ts:147,157`) and I2 (`TOKEN_ADDRESSES` covers portal activation and the web form; a scan fails on any new `:token` route, `check_ir12_root_links.ts:44-48`) fixed; Nit (APP_NAME) fixed. Breaker items as answered in the PR body; m6 and Nit 3 reasons stand.
* Scope kept (Lead 56): no `main.tsx`, `api/**`, `prisma/**`; App.tsx's pill and footer lines and `frame.tsx` 89+ untouched; `workspace.tsx`'s `PUBLIC` line untouched.

### Nit
1. **`/_throw` treats a refused person as "not local"** (class: environment gate mixed with authorisation; arises from the m5 fix). `App.tsx:74` throws only when `/api/demo/status` answers `ok`, but that route answers 403 to case people (probe: actor `user-O` → 403), so on a local copy a Case officer (or a signed-out browser that once opened `/cases/…`, which picks the Case officer) gets the not-found page at `/_throw`. Scaffolding only, fails safe. Fix: local = `status !== 404 && status < 500` (useDemoOn's rule plus m5), with a 403 line in the check.
2. **The pages module card still lists `/` as Programs' route** (class: doc drift). `web/src/pages/MODULE.md:10` "routes in `App.tsx`: `/`, `/start`, …". Fix: `/content` (and `/` is the front door, `modules/front-door`).

### Pre-existing
1. **Opening any `/cases/…` link with no person chosen silently makes the browser the Case officer** (`xr-actor` = `user-O` after `/cases/nope`), so afterwards that browser's `/` goes to `/cases`, never the landing (BR-1 (4) applied faithfully). BK-4a's case-area default, not this diff; for IJ-6 / FD-3's sign-in rework.
* Round 1's Pre-existing 1 (the error page replaces the whole frame, strip included) still stands (screenshot throw-content: no header, no strip).

### Scores (D1-D20; BIC-01-BIC-20 N/A, not case-side, concept §4c)
D1 requirement fit Met (every BR walked or checked). D2 data N/A. D3 reuse Met (one body, one claims file, one helper). D4 rule integrity N/A. D5 stability and recovery Met (Reload, Back, kept tabs). D6 freshness N/A. D7 AI trust N/A. D8 orientation Met (no crumb at `/`, "No such page" line). D9 flow Met. D10 language Met (plain, sentence case, ExpatReady one word). D11 feedback and state Met (titles restored). D12 accessibility Met (axe A/AA on three pages, keyboard order Pricing → Sign in → Start free trial → hero). D13 responsive Met (400/1024/1440, no sideways scroll). D14 speed Met (landing settled in 0.9 s incl. network idle). D15 visual Partly (header "ExpatReady | ExpatReady" over an empty where-bar, round-1 Nit 3, IR-3's). D16 testability Met (each BR a pass and a fail line; mutation run). D17, D20 simulated only. D18 security Met (no token or query in the reference). D19 scope Met.

### Could not check
A real screen reader; the builder's 22 other suites (not re-run; its numbers stand); a real production copy's `/_throw` (stood in by the check's 404 and 502 lines); an intended user's unaided walk (D17, D20 with the founder).

Reviewer: Approve a4b018223582d8fb333815e5f6433393d43496f7

## Round 4 (merge of main, diff only), fresh reviewer, head 26781319f40e738088c758aad1d83dac2e0282e3

**1 Important, 0 Nit, 0 Pre-existing.** Verdict: **Block**. Not a risky PR. Journey score: no new journey (diff-only review of a push, P-293); round 3's **9.5/10, pass** stands.

Read: `git show --cc 26781319` (the hand resolutions only), `git diff 067b8283 26781319` for the three conflicted files, and `git diff 62b05777 067b8283` (main since the branch point) under `studio/web/src`, `studio/tests`, `studio/tools`, grepped for root links and root opens (`to="/"`, `navTo("/")`, `nav("/")`, `href="/"`, `"/"` literals, new `<Route path=`, `goto(BASE)`, `` goto(`${BASE}/…`) ``, "Content home"). Ran: `tests/check_ir1_recording_browser.ts` on my own isolated copy `ir1rev` :4448 (the check starts and stops it itself): **20/24**.

### The three hand resolutions: correct
* `App.tsx:118-119`: Content's Frame keeps main's `demoChrome ? <Pill …> : undefined` and IR-12's `home="/content"`; `useQuery` (ThrowRoute) and main's IR-1 imports both kept; Shell's inner routes are main's list with `/` → `/content`, every one covered by `CONTENT_ADDRESS` (`App.tsx:63`).
* `frame.tsx:66-68`: main's `useRecording()` plain labels on both sides, IR-12's Cases-area link `to: "/content"`.
* `workspace.tsx:138-140`: IR-12's `!isFrontDoor(…)` filter on kept tabs and main's PF-4bs3b `#…` strip on public pages, both in.
* The merge also carried IR-12's `check_bk4a_browser.cjs` line (`pathname === "/content"`) over main's new IR-1 picker wait; both kept.
* Main's new web code: no new link, navigate or route meaning Content at `/` (the one, `frame.tsx`, is the resolved conflict); no new Shell route outside `CONTENT_ADDRESS`. Main's new tests that `goto(BASE)` only set `xr-actor` there, then open a named address (b170d1, pl1 speed, pl16 ×2, pl19).

### Important
1. **Main's IR-1 recording check opens `/` expecting Content, and fails on this head** (class: stale caller of a moved address; root cause, not symptom). `studio/tests/check_ir1_recording_browser.ts:57-63`: `content()` opens `` `${BASE}/${query}` `` and waits for the "Content home" link. With IR-12 a fresh browser at `/` gets the landing page (BR-1) and, after the walk leaves the client as the person, `/cases`; so 4 of its lines fail: "local, off" (`header:false, url …/`), "recording on" (same), "recording off again" (`url …/cases`, no pill/box/Demo menu), "production, recording off" (`header:false`). Run: 20/24 on `ir1rev` :4448. The check came in with main after the branch point, IR-12 never touched it, so it is not among the builder's 22 touched suites and the PR's suites would not catch it; it would go red on main after merge. Fix (one line, plus the comment on line 57): open `` `${BASE}/content${query}` `` (Content's new home; it draws exactly what `/` drew on main, the case-person notice included, so every expectation holds), then re-run the check to 24/24. Optionally one line proving `?recording=on` on `/` itself is still stripped (RootRoute keeps the search on the hand-over).

### Could not check
The builder's 22 suites running now (not re-run; its numbers stand); web `tsc` (the builder's 0 stands; the merged imports read correctly).

Fresh reviewer: Block 26781319 — Important 1 (check_ir1_recording_browser.ts opens `/` for Content; 20/24)

## Round 5 (diff only, c500d77c), fresh reviewer

**0 Important, 0 Nit, 0 Pre-existing.** Verdict: **Approve**. Not a risky PR. Journey score: no new journey (diff-only review of a push, P-293); round 3's **9.5/10, pass** stands.

Read: `git diff 26781319..c500d77c` (2 files: this review.md's Round 4 section, and `studio/tests/check_ir1_recording_browser.ts`). Nothing outside that diff raised.

### Round 4 Important 1: fixed (root cause)
`studio/tests/check_ir1_recording_browser.ts:57-62`: `content()` now opens `` `${BASE}/content${query}` `` (Content's home since IR-12) and the comment says why. Exactly the one-line fix asked for; no expectation changed. Ran it myself on my own isolated copy `ir1r5` :4446 (the check starts and stops it; never :4400; live AI off, US$0): **24/24**, including the four lines that failed in round 4 ("local, off", "recording on" address strip, "recording off again", "production, recording off").

### Could not check
The optional extra line (`?recording=on` on `/` itself stripped) was not added; it was optional, not a finding.

Fresh reviewer: Approve c500d77c

## Round 6 (diff only, 8a84a559)

**0 Important, 0 Nit, 0 Pre-existing.** Verdict: **Approve**. Not a risky PR in itself (the select-suites/Mergify scope change it needed came through main, #6459, founder-merged). Journey score: no new journey (diff-only review of a push, P-293); round 3's **9.5/10, pass** stands.

Read: `git diff c500d77c..8a84a559`, held to this PR's own diff (`git diff origin/main...HEAD`). Comparing the PR's own patch at c500d77c (against merge-base 067b8283) with the one at 8a84a559 (against origin/main): the app code under `web/src` is the same, line for line. The only changes are two tests (`check_bk4a.ts`, `check_bk5_start_browser.cjs`), the records (this file, `qa/reviews/…pr-comments.md`), the screen01 evidence and `pages/MODULE.rows/IR-12.md`. Nothing outside that diff raised.

### Test edits: root-cause fixes
* `studio/tests/check_bk4a.ts:43`: expects `homeOf("user-B") === "/content"`. IR-12 BR-4 moved Content's home to `/content`, so this fixes the cause. The firm and client sides (`/cases`) are unchanged. Ran it: **22/22**.
* `studio/tests/check_bk5_start_browser.cjs:52,192,252`: opens `/content` and waits for `/content` after "Try again" and "Empty and start". This matches the app: `pages/start.tsx:196,205` `nav("/content")` and `App.tsx:339` (the reset's `nav("/content")`). It is not a loosened wait. The QA-498 comment at :195 still says `"/"` in prose; that is too small for a Nit.
* `check_ir12_claims.ts:9` / `check_ir12_root_links.ts:12`: the `ok` helpers now use `if (c) pass++; else fail++;`. That is an eslint form fix with no change to behaviour. Ran them: **9/9** and **27/27**.

### The merge kept IR-12 intact beside main's new code
* `components/workspace.tsx:53` PUBLIC after IR-8 keeps main's `trust` (and `money/pay`, `front-office/web-form`). `:49` still adds `|| isFrontDoor(p)`, and the break-m4 lines (`:111-112`, the kept-tab filter) and the one `ErrorPage` are still there.
* No new link or route to `/` meaning Content. `check_ir12_root_links` scans all of `web/src` (IR-8's trust pages and `finder.tsx` included) and found none. A wider grep (`navigate("/")`, `href="/"`, `` `/` ``, `'/'`, `("/")`) outside `modules/front-door/` also found none. IR-8's new trust links are `/trust`, the security policy path and `/.well-known/security.txt`.
* `check_ir12_claims.ts` is in `select-suites.mjs` SMOKE (`:66`), so BR-2 is checked on every code PR (Lead option (a)).
* Ran on my own isolated copy `ir12_rev` :4447 (started and stopped in the same command; never :4400; live AI off, US$0): `check_ir12_front_door_browser` **55/55**. Also `check_pf1_module_routes` **28/28**.

### Could not check
I did not rerun `check_bk5_start_browser.cjs` (the builder had 46/46 at 51dc64f1; CI pr-suites runs it on this head). I did not rerun web tsc or queue rules; I rely on the builder's lines.

Fresh reviewer: Approve 8a84a559fda544204cd5116b32463363c7e84a5c
