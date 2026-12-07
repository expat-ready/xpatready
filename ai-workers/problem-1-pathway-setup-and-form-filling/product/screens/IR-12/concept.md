# IR-12 — A real front door: `/`, `/content`, not-found and error pages: concept (stage 1, for the Lead's approval after an independent challenger, P-223 (4))

Row IR-12 (Lead 44, `design/second-track-IR-rows-2026-12-07.md`, "Added 07:1x IST"; the desk's product-experience audit: the root opens the internal tool). Second track; concept only, no app code. No founder board (P-223 (4)): layout in `design/layout.html`; an independent Opus challenger writes `challenge.md`. Every claim on the page is limited to rows `qa/CAPABILITIES.md` shows as Works (read 7 Dec on main cea92632). Any legal or security sentence carries **Unconfirmed: no counsel**.

## 1. Job and journey
* **Job:** a visitor who types our address sees what ExpatReady is and how to start (Sign in, Start free trial, Pricing), never the configuration tool; a signed-in person lands where they work; a wrong address or a crash ends on a page that says what happened and offers a way on.
* **Personas:** a firm Owner deciding to try us (signed out); firm staff and our content team coming back (signed in); anyone with an old link.
* **Journey:** `/` → Start free trial → `/sign-up` (R1.90) · or Pricing → `/pricing` (R1.89) · or Sign in → `/home` (the firm sign-in card, PF-6) → staff Home. Our content team: `/content` (was `/`). Activity / SA-01B ids: none (presentation of Works rows).

## 2. Ten layers
| Layer | In the app (main cea92632) | New here |
|---|---|---|
| Data, rules, contract, engine, AI, ports | none (no table, route or AI) | none; no migration, no API call |
| Screen | `/` is the Content tool's Programs page (`App.tsx:126`, Shell under a catch-all `*`, `App.tsx:47`); unknown addresses fall into that catch-all and show Content's own "Page not found" (`App.tsx:152`); `TabBoundary` (`components/workspace.tsx:294`) catches a crash per workspace tab with plain words; public pages have no boundary (a crash there blanks the app); `Frame area="outside"` is the public frame (Pricing) | `web/src/modules/front-door/` (landing and the root decision), `components/not-found-page.tsx`, `components/error-page.tsx` |
| Governance, demo, sample | the "Prototype" pill and "Simulated people…" footer (IR-1 owns them) | `front-door/claims.ts` checked against CAPABILITIES (BR-2) |
| Team's code | not re-read for this row: Unverified | none |

## 3. Business rules
* **BR-1 The root decides from what this browser already holds, with no network wait.** A firm staff session (`staffToken()`) → `/home`; else our console's session (`systemToken()`) → `/system`; else a chosen simulated person (`personChosen()` and known) → `homeOf(person)` (Content people → `/content`, others → `/cases`); else the landing page. `Navigate replace`, so Back never returns to `/`. The query string is kept on the `/content` hand-over (`/?q=visa` → `/content?q=visa`).
* **BR-2 One claims file, never more than qa says.** Every block's sentence on the landing page comes from `front-door/claims.ts`; each names the R1 rows it rests on (never shown to visitors). A check reads `qa/CAPABILITIES.md` and fails when a named row is not Works or does not exist. Rows today: R1.26, R1.37, R1.104 · R1.53, R1.61, R1.58 · R1.80, R1.63, R1.74 · R1.62, R1.76 · R1.8, R1.14, R1.89, R1.90. No figures, customers, quotes or certifications (none held).
* **BR-3 The landing page is static.** It calls no `/api/` route (opens when the API is down), has no workspace tab, and is a public page (`/` exact added to `PUBLIC` in `workspace.tsx`). Trial length is not stated (it lives in Stripe; Pricing shows it); "No card needed" rests on R1.90.
* **BR-4 Content keeps its addresses and its access, one level down.** Only the Content home moves: Programs at `/content`. Its other addresses (`/c/…`, `/library/…`, `/review…`, `/structure`, `/start`, `/release`, `/releases`, `/ai…`, `/activity`) stay as they are and are listed explicitly in the top route table, so they keep working for bookmarks, saved tabs and 344 test files. Who may open Content is unchanged (`KnownPerson`; IJ-4/IJ-6 own its sign-in). Every in-app link to `/` meaning Content (22 places in 11 files, §8) points at `/content`; a source check keeps it so.
* **BR-5 Old root links still land.** A kept workspace tab or bookmark at `/` for a Content person opens `/content` (BR-1); a signed-out browser gets the landing page.
* **BR-6 One not-found page for every unknown address.** The top route table ends in `*` → `NotFoundPage` (it no longer falls into Content). It shows the address asked, "It may have moved, or the link may be old.", and one way on: signed out → "Go to the home page" (filled) and Sign in; signed in → "Go to your home" (BR-1's target). Content's, Cases' and Clients' inner `*` use the same body with their own way back. The browser tab reads "Page not found · ExpatReady". The server still answers 200 (the app serves `index.html` for every path): a real 404 status is Not built.
* **BR-7 One error page, app-wide, that keeps the rest.** `ErrorPage` is the fallback of a new top-level boundary (public and non-tab pages) and of `TabBoundary` (its words kept: "your other open items are as you left them"). It shows "This page could not be shown", Reload (filled), "Go to your home" / "Go to the home page", and a reference line (time and address) to quote to support; never a stack or a message from the code. Moving to another address clears it (as `TabBoundary` does today). Sending the error to our logs is Not built (no client error endpoint; R1.13 covers the server).
* **BR-8 Demo chrome stays IR-1's.** On a copy where IR-1's switch shows the demo chrome, the landing page adds one quiet link "Demo: choose a simulated person" → `/sign-in`; where IR-1 hides it, the link is gone. IR-12 adds no switch of its own.

## 4. Layout (`design/layout.html`)
* **Landing `/`** in `Frame area="outside"`: header with the logo (left), Pricing · Sign in (links) · **Start free trial** (the one filled button). Hero: H1 "Run your immigration firm from first enquiry to filed forms", one muted line "For Canadian immigration firms: enquiries, consultations, retainers, client money and IRCC forms from one set of answers.", Start free trial (filled) · See pricing (outline), "No card needed." Four cards (2×2 at 1440 and 1024, one column at 400): Win the client · Sign and get paid · Prepare the forms · Keep clients informed. A "Your firm's data" strip (BR-2 rows R1.8, R1.14; links to `/trust` once IR-8's public page is on main, else no link). A closing band "Try it with your own firm" + Start free trial. Footer: IR-13's `PublicFooter` (Terms · Privacy · Pricing).
* **Not found** in the public frame (signed out) or embedded in the area (inner `*`): H1 "Page not found", the address in a code font, one sentence, the buttons of BR-6.
* **Error** centred card, max 36 rem: H1, one sentence, Reload (filled), the home link, the reference line in muted 12 px.
* **States:** landing signed out · landing on a demo copy (the quiet demo link) · root while signed in (no landing drawn: BR-1 decides before paint) · not found signed out / signed in / inside Content · error public / in a tab · dark mode (white logo) · 400, 1024, 1440 px.

## 4b. Best in class (product knowledge, **Unverified**: no page was fetched for this concept)
* Practice-management tools (Clio, MyCase) and immigration case tools (Docketwise, INSZoom): one outcome headline, a free trial with no card as the one filled button, a security page linked from the front. Copied.
* Their pages lean on numbers, logos and quotes. **Beaten:** ours says only what qa proved, from one checked file (BR-2), and loads with the API down.
* GitHub's and Stripe's not-found pages: the address you asked for, one way home, no blame. Copied. **Beaten:** the way home is your own home when signed in.
* Error pages that wipe the session: **beaten** by keeping every other tab (the `TabBoundary` behaviour, now everywhere) and a reference to quote.

## 4c. Scorecard
N/A as a whole (not case-side, `EXPERIENCE.md` §6 scope). In spirit: BIC-11 (one filled button per view), BIC-18 (every state drawn), BIC-20 (keyboard, 4.5:1, 400/1024/1440).

## 5. Copy (blocks from `claims.ts`; sentence case; ExpatReady as one word)
* **Win the client:** "A web enquiry form on your site, a booking page that never double-books, and the consultation agreement signed before the first meeting." (R1.26, R1.37, R1.104)
* **Sign and get paid:** "Retainers with every item the regulator lists, signed and paid by one secure link, and each payment kept as trust or operating money." (R1.53, R1.61, R1.58; the regulator wording: Unconfirmed: no counsel, in a footnote)
* **Prepare the forms:** "Answer once; each applicant's IRCC forms fill from the same answers, with a checklist per person and deadlines that remind you." (R1.80, R1.63, R1.74)
* **Keep clients informed:** "Clients see their progress in their own portal; your notes and messages sit on one timeline." (R1.62, R1.76)
* **Your firm's data:** "Every change is recorded in an audit trail the app cannot edit, and backups are restored in tests." (R1.8, R1.14) Unconfirmed: no counsel.
* Not found and error: as BR-6, BR-7. Demo link: as BR-8.

## 6. Contract and tests (build PR)
* No endpoint. `tests/check_ir12_front_door_browser.ts` on an isolated copy, 1440/1024/400, axe WCAG 2.2 A/AA, keyboard: **BR-1** pass: signed out `/` shows the landing; with a firm session `/` lands on `/home`; as the Configuration author on `/content`; `/?q=visa` keeps the query / fail: a firm session never sees the landing (mutation below). **BR-3** the landing makes no `/api/` request / a planted fetch fails it. **BR-4** every Content address in Shell's table opens its page / an unknown `/library/nope` shows the not-found body inside Content. **BR-5** a kept tab at `/` reopens at `/content`. **BR-6** `/no-such-page` signed out and signed in shows its buttons, the tab title, the address / a route that is listed still opens. **BR-7** the Local-only `/_throw` route (question 2) shows the error page and Reload clears it; another tab keeps its typing / on a production-config copy `/_throw` is the not-found page. **BR-8** on a demo copy the link shows; with IR-1's switch off it does not.
* `tests/check_ir12_claims.ts`: **BR-2** pass on main / fail with a planted row that is Partial and one that does not exist.
* `tests/check_ir12_root_links.ts`: a source scan of `web/src` finds no `to="/"`, `nav("/")`, `navTo("/")` or `home="/"` outside `front-door/` / fails on a planted one.
* **Mutation:** BR-1's firm-session branch removed → `check_ir12_front_door_browser` fails (a signed-in staff member sees the landing).

## 6b. Capability or scaffolding
Capability: landing, root decision, not-found, error page. Scaffolding: the Local-only `/_throw` route (refused elsewhere). Not built: a real HTTP 404 status, client error reports to our logs, a product picture (after IR-2b's realistic seed and IR-1's clean mode), the IR-14 coverage link (when it merges), moving every Content address under `/content/…` (question 1).

## 7. Questions for the tech lead (recommendation first)
1. **Move only Content's home to `/content`, not its 20 deep prefixes?** Recommended: yes. A full move rewrites 86 links in about 40 files, hundreds of tests, and the workspace tabs and kept drafts keyed by address (PF-31), colliding with most open lanes; IJ-6 rehomes Content into our console later and can move the prefixes once. The row's "every old content link redirecting" is then met as BR-4/BR-5. Alternative: mount the Shell at `/content/*` with old-prefix redirects in a quiet window.
2. **A Local-only `/_throw` route to prove the error page?** Recommended: yes, behind the same local check IR-1 uses for the pill; refused (not found) on any other copy, with a test that proves the refusal.
3. **"Sign in" goes to `/home` (the real firm sign-in), with the simulated-person picker only as BR-8's demo link?** Recommended: yes.

## 8. Build PR touch list (nothing outside it) and order
* **New:** `web/src/modules/front-door/{front-door-page.tsx,root-route.tsx,claims.ts}`, `web/src/components/{not-found-page.tsx,error-page.tsx}`, `web/src/MODULE.rows/IR-12.md`, `web/src/components/MODULE.rows/IR-12.md`, `tests/check_ir12_front_door_browser.ts`, `tests/check_ir12_claims.ts`, `tests/check_ir12_root_links.ts`.
* **Changed (a few lines each):** `web/src/App.tsx` (the route table at line 47: `/`, the listed Content prefixes, `*`; Shell's `/` route, nav item, `home`, inner `*` and the 4 `navTo/nav("/")` calls; **not** the pill and footer lines, IR-1's), `web/src/components/workspace.tsx` (`PUBLIC` gains exact `/`; `TabBoundary` renders `ErrorPage`), `web/src/components/frame.tsx` (WhereLine's Content link), `web/src/components/where.ts` (Programs crumb), `web/src/lib/simulated-people.ts` (`homeOf`), `web/src/pages/{programs,structure,start,release,to-review,combination}.tsx` (one link each), `web/src/runtime/cases.tsx` and `clients.tsx` (inner `*`: one line each), and only those of the 35 test files that open `/` expecting Programs (`/` → `/content`, listed in the PR).
* **Never:** `main.tsx` (IR-2a), `api/**`, `prisma/**`, `deploy/**`, the 13's list, billing. No migration, no API.
* **Lands after IR-1 (shell order IR-3, IR-1, IR-2a, IR-13, then IR-12):** the build branch starts from main after IR-13 merges, so it sits on IR-3's `frame.tsx`, IR-1's `App.tsx` chrome and switch, IR-2a's ribbon and IR-13's `PublicFooter`, which it imports. Batons it must take: `simulated-people.ts` (IR-9, #5590), `frame.tsx` (IR-3, #5593), `workspace.tsx`'s `PUBLIC` line (IR-8, #5631). If one is still open at build time, IR-12 waits for it (or the Lead names an order); main is merged in only on a conflict (P-270).

## Definition of ready
Acceptance tests named (§6); row text as Lead 44 gave it; questions 1-3 answered by the Lead; IR-3, IR-1, IR-2a, IR-13 merged.
