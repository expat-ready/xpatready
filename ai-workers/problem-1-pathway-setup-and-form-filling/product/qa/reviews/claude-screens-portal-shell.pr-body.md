Title: screens: R1.62 — PF-4ps (b2) the client portal's sign-in shell: Set up your portal, Sign in, Forgot password, the frame, brand and session states

**PF-4ps part (b2), screens lane (R1.62, the client login portal; brief (b) in `product/design/ready-ahead-briefs-2026-12-06.md`, concept `screens/R1.62/concept.md` §6 and §8).** A client can now open the firm's invitation link, set a password and sign in to the portal at `/portal/<firm key>`, on pages that wear the firm's brand. The client also gets a plain page for every session state: paused, account closed, portal closed, not available, signed out, and "Please sign in again". Web only: no schema, no migration, no API change, no shared contract changed. Live AI off, US$0.

## Explainer
What changed: a new web module, `web/src/modules/portal/` (8 files). It adds four pages under `/portal/:firmKey`: `activate/:token` (Set up your portal), `sign-in`, `forgot-password` (words only: no reset door on main) and the signed-in landing at the index ("Welcome, <name>"). It also adds the portal's own session (`session.ts`, sessionStorage `xr-portal-session`, `portalApi`) and the portal plane's invariant on the web-shell card (`web/src/MODULE.md`, BR-2).
Why: R1.62's (b2), after (b1) #5372 merged (stream read). (b3) then puts Home (cases and "Last update") in place of the landing and adds the Case page and J-62.
What could break: nothing existing. The pages mount through PF-1's seam (`modules.tsx`), with no App.tsx edit, and no existing address overlaps `/portal/*` (`check_pf1_module_routes.ts` 28/28). The only shared file is the card: one invariant line added.

## What and why
* `session.ts`: the client's token lives under its own key and is sent only by `portalApi`, only to `/api/portal/*`, with `credentials: "omit"`, `cache: "no-store"` and no `x-actor`. A session of another firm is ended, never sent. Answers live under `["portal", …]` and are dropped on sign-in, sign-out, any 401 and a firm-key change. A 401 ends the session with the server's code and sentence. `CLIENT_PAUSED` and `FIRM_NOT_AVAILABLE` keep the token, so after Restore the next load gets the server's `SESSION_ENDED` and shows "Please sign in again." (challenge m1).
* `states.tsx`: `PortalGate`, the gate and frame every signed-in page goes through (BR-6): no token → Sign in; Paused, closed, portal closed and not available → a page in the server's words; no answer → "We couldn't load this. Try again." Paused and Not available also offer Sign out (a shared phone). (b3) wraps Home and Case in the same gate.
* `activate-page.tsx` (BR-4, BR-5): sets `<meta name="referrer" content="no-referrer">`, runs the link check, then shows one "Create a password" field with Show. The page checks length only (12-256); the server's 422 `fields.password` words go on the field. On success: `navigate(…, { replace: true })`, so the token leaves the history. A dead link, or a 404 mid-way, draws "This link no longer works. Ask your firm to send you a new one." (the server's `LINK_DEAD`; the link check's own 404 only says "No such invitation.") and no form.
* `sign-in-page.tsx` (BR-3): Email (`autocomplete=username`), Password (`current-password`) with Show, Sign in, and "Forgot your password?". After a refusal it shows the server's sentence, clears the password and keeps the email. It also says why the page is showing: "You've signed out on all your devices." or "Please sign in again."
* `frame.tsx` (BR-8, §4): one column, max 640 px, 16 px gutters. The header has the firm's banner, logo, name and colour, plus the client's name and Sign out when signed in; the footer says "Questions? Contact <firm>.". Each page has one `h1`, which takes focus. Sign in and Forgot password draw the brand from the address's firm key (`usePublicBrand`, challenge m2). Set up and the signed-in pages use the booking pages' decide-once `useDrawnBrand`, with the firm's name from the link check or `/me`. The booking helpers are imported read-only. An unknown firm gets no brand and ExpatReady's neutral look.
* `contract.ts` and `copy.ts`: the merged answers, parsed with zod, and the page's words (concept §5).
* `MODULE.md`: the portal plane's invariant (BR-2).

## Plan
1. Duplicate check (below). 2. The module (done). 3. `tests/check_pf4ps_portal_browser.ts`, with a pass and a fail per rule (done). 4. Mutations (done). 5. An Opus reviewer and a breaker on the exact head (new screens, a public door). 6. `Reviewer: Approve <head>`, then ready (ready-opener), then the label.

## Done when; stop after 3 tries on the same test
Done when: `tests/check_pf4ps_portal_browser.ts` passes BR-2 to BR-6 and BR-8 as concept §6 lists them, with keyboard through every page and axe-core on Set up, Sign in and Paused at 375, 1024 and 1440; a fresh Opus reviewer's Approve on the head and the breaker's pass; ci green; under 800 changed lines of code and tests (see Size).
* **BR-2** pass: the session is kept under `xr-portal-session` only; every call of the portal walk goes to `/api/portal` or `/api/public`, none with `x-actor`; sign-out empties `["portal"]` (answers before > 0, after 0). Fail: a staff session on `/portal/<firm>` sees the portal's Sign in; a portal session on `/clients` sees "Sign in to your firm"; a client token on `/api/platform/me` and `/api/front-office` gets 401; a staff token on `/api/portal/me` gets 401; the signed-out token gets 401.
* **BR-3** fail: a wrong password and an unknown email show the same server words. Pass: the email is kept and the password cleared.
* **BR-4** fail: 11 characters are stopped at the field and nothing is sent; the email as the password shows the server's field words. Pass: Show (aria-pressed); 12 characters are sent and set up the portal.
* **BR-5** pass: the live link draws the form; the page carries no-referrer; after set-up, Back does not return to the link. Fail: the first link after a resend, and the used link, draw the dead page with no form.
* **BR-6** pass: sign in reaches the portal; after Restore the next load shows "Please sign in again.", then sign in → the portal. Fail: Suspend → "Your access is paused" in the server's words; End sessions → "Please sign in again."; Revoke → "This portal account is closed" in the server's words, no Sign out.
* **BR-8** pass: the firm's colour on Set up and on Sign in. Fail: an unknown firm's Sign in draws no colour, no logo and no name.
* Keyboard: Set up (password → Show → Set up my portal), Sign in (email → password → Show → Sign in → Forgot; Enter opens Forgot), the landing (Sign out), Paused (Sign out). axe-core WCAG 2.2 A/AA with no sideways scroll on Set up, Sign in, Paused and the landing at 375, 1024 and 1440, and Forgot password at 375 and 1440.

Mutation: session.ts key "xr-portal-session" -> "xr-staff-session" -> BR-2 pass (5 of 6) fails (exit 1)
Mutation: sign-in-page.tsx the password kept after a refusal -> BR-3 pass "the email is kept and the password cleared" fails (exit 1)
Mutation: activate-page.tsx navigate with replace: false -> BR-5 pass "Back does not return to the link" fails (exit 1)
Mutation: session.ts sign-out always "SIGNED_OUT" -> BR-2 fail (review b2 I1) fails (exit 1)
Mutation: frame.tsx without the 3 s brand cap -> BR-8 fail and pass (review b2 I2) fail (exit 1)

## Checks
* `tsx studio/tests/check_pf4ps_portal_browser.ts 4461 xr_studio_pf4ps` on an isolated copy (`PLATFORM_IDENTITY=local`, `AI_LIVE=off`; never :4400): **54 passed, 0 failed (exit 0)** at round 1's fixes (48 of 48 at fda15b018).
* Each mutation above: run and caught (exit 1 each), then reverted; the clean run is green after.
* `tsx studio/tests/check_pf1_module_routes.ts`: 28/28 (exit 0): the new routes fit PF-1's seam.
* `tsc -p web/tsconfig.json --noEmit`: no errors. `eslint` on the new files: clean. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed origin/main..HEAD` picked all 375 suites, because new web files map to no known route. I stopped it, as `/next` §4 allows, and ran only the suites of the files I touched (above); the PR's checks run the rest.
* `module-cards.py tree` fails on lines already failing on main (`MODULE.rows/FO-15s.md`, `components/MODULE.rows/PF-113.md`, `MODULE.cases.md` at 41 lines), none of them this PR's; this PR changes the web-shell card.
* Walk at 1440, 1024 and 375 (screenshots in `product/screens/R1.62/screenshots/pf4ps-b2-*.png`, git-ignored, kept on this copy): Set up → the landing → Sign out → Sign in → Paused → Sign in again.

## Review rounds
* **Round 1 on fda15b018:** Opus reviewer Block, with 2 Important, 3 Nit and 1 Pre-existing; journey score 9/10 (the review and my answers are in the PR comment). Breaker Pass: no Blocker or Major; its Important I1-I3 are the reviewer's 1, 2 and the Nit 3; also 3 Nits. Each is fixed with a check:
  * Sign-out says "all your devices" only after the server ended them.
  * The branding read waits at most 3 s; a late answer changes nothing.
  * An expired stored session says "Please sign in again.".
  * The email field uses the password field's sizes.
  * The error state's heading and body differ.
  * Two submits in one task send once (breaker N1).
  * Firm keys are compared exactly, as the server does (N2).
  * Another firm's address ends the old session on the server too (N3).
* Pre-existing, not fixed here: an all-space password gets the server's generic words (`api/src/platform/http/input.ts:44`), for a PF-4pa/PF-28 row.

## Size
Code and tests: 779 changed lines. This body file (read by the PR opener): the rest. The review and break reports are PR comments, not files, because `screens/R1.62/` is outside the (b2) touch list.

## Not built (said, not silent)
* Home (cases, "Updates from <firm>", "Last update") and the Case page are (b3)'s. Until then the signed-in index is a landing that greets the client by name; (b3) replaces it behind the same `PortalGate`.
* Password reset (no door on main): Forgot password says "Contact <firm>. They can send you a new link.". Also not built: a firm-address host for `/portal`, French, and per-device sign-out (concept §6b).
* **Gap: token storage (concept Q1, Lead 36 on #5333).** The client's token is in sessionStorage per tab, like the staff's, so page script can read it. CP-1-91 asks for a cookie that page script cannot read. **Follow-up row: PF-4ps-ck** (in BACKLOG.md): the portal's sign-in token moves to an HttpOnly, Secure, SameSite cookie, with no screen change beyond `portalApi`.

## Questions
None open. PF-4ps-ck is in BACKLOG.md on main, so the brief's "ask before merge" condition does not apply.

Not the item's last PR: no Completes line ((b3) adds it).
Duplicate check: searched on origin/main (de676f7 at start, 2a48711c3 before the push): BACKLOG*.md and history/BACKLOG-done-*.md (PF-4ps rows only, PF-4ps-ck present), main's code (no `web/src/modules/portal/`, no `check_pf4ps_portal_browser.ts`, no `xr-portal-session`), open PRs (#5371, part (c), and #5376 and #3771 touch none of these files), qa/BUGS.md (none); none.
Docs read: none (no new library API: React Router's `useParams`, `useNavigate(…, { replace })` and `Navigate`, TanStack Query's `useQuery`/`removeQueries`/`getQueryCache().subscribe`, zod, Playwright and @axe-core/playwright, all as used elsewhere in `web/src` and `tests/`).
Card changed: `web/src/MODULE.md` gains the portal plane's invariant (BR-2). Its Tests line is frozen and this part has no row fragment in its touch list, so the suite is named here: `tests/check_pf4ps_portal_browser.ts`.
Cost: US$0 (no model call; live AI off). Context share: about 60% of this session.
On the demo: after merge, invite a client from the staff panel ((c), #5371) or by API, then open the email's link from `/inbox` at :4400: `/portal/sample-firm/activate/<token>` → Set up your portal → the landing → Sign out → `/portal/sample-firm/sign-in`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTAsvPUz3ej8wecP2q
