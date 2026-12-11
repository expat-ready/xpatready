Title: runtime: PL-8 part 1 (CR-352) — a public /status page: five parts from the health checks and PF-113's maintenance messages, linked from the footer and Trust

**What and why.** BACKLOG row PL-8 (production-look gap G4, P-944). Firms and clients had no public place to see whether ExpatReady is working. The only status page was our own console's Integrations page (PF-119), which needs staff sign-in. This PR adds part 1: a public `/status` page inside the app. Part 2 (a page hosted off the app, so it still answers when the app is down, with incidents and 90-day uptime) is a question below: it needs the STANDARDS §1 technology gate.

**As built:**
- **API** `GET /api/health/status` (`api/src/platform/status/`, feature `features/platform-public-status.ts`).
  - Open, signed out (`@OpenRead`, `@NoFirmData`). It lives under `/api/health`, so PF-113's maintenance guard leaves it open while maintenance is on.
  - Read-only: every other verb answers 404.
  - The answer is `{ asOf, maintenance: { on } | { on, messageEn, messageFr, estimatedEnd }, parts: [{ id, state }] }`. Nothing else leaves: never a check's facts, error words, region, count or commit.
- **Parts**, each Working, Not working or Not checked yet (and Under maintenance while maintenance is on). They come from the health checks already on main; the page never runs a check itself:
  - App: PF-23's readiness (the database and the job queue answer) and PF-119's firm sign-in check row (review Important 1).
  - Client links: the same readiness (the app serves them). See question 2.
  - Email and File uploads: PF-119's stored check rows `email` and `files`. Working or a stand-in counts as Working. Not working, Not set up or out of date counts as Not working. No row yet shows Not checked yet.
  - IRCC form fill: the app, plus M1's fill queue (`/api/health`) read and well: a form copy stuck in the queue, or a queue that could not be read, shows Not working.
  - While maintenance is on, App, Client links, File uploads and IRCC form fill read Under maintenance (the guard closes them); Email keeps its own check (breaker B2).
- **Load limit:** the parts are read at most once every 30 s (Sample), shared by every caller. Each source has 5 s (Sample); one that throws or never answers counts as Not working, never a 500. Maintenance is read every call from PF-113's own 5-second cache.
- **Page** `/status` (`web/src/modules/platform/status/`):
  - Signed out, inside the public frame.
  - While maintenance is on: "Under maintenance" / "En maintenance", with the English and the French message and the expected end in both languages.
  - The five parts, each with its words and an icon (never colour alone), and a one-line summary ("1 part is not working.").
  - It asks again every minute, with no reload. If the read fails, never answers within 15 s, or answers without the five parts or with an unreadable date, it says the status could not be read (breaker B4, B5).
  - PF-113's firm maintenance cover never covers `/status` (`NEVER_COVERED` in `web/src/lib/maintenance.ts`, used by `components/maintenance-page.tsx`): before, a Back from a covered page left the cover over `/status` (breaker B1).
- **Links:** the public footer gains "Status", so Pricing, Sign up, the legal pages and Status link to it. The public Trust page gains a "Status" link. IR-13 L4's expected footer list gains `/status`; that is its one changed line.
- **Brand (P-994):** checked against `design/TEAM-PATTERNS.md` and `product/EXPERIENCE.md`. The page uses the team's tokens and components only (`Frame`, `Notice`, `Pill`, `text-text-muted`, `bg-surface-raised`), at text sizes 12, 14, 16 and 24 px. No new colour or font.

**Done when** (row PL-8): a browser check, signed out: `/status` answers 200 and lists the 5 parts; turning maintenance on (Platform Owner, `POST /api/system/maintenance`) shows "Under maintenance" with the English and French messages within 2 min, and off removes it; a failing health check shows that part Not working (fake); the footer and Trust page link to it; axe clean; no firm data on the page (a scan of the response). Proved by `tests/check_pl8_public_status_browser.ts` (P1 to P6) and `tests/check_pl8_public_status.ts` (S1 to S6).
* Stop after 3 tries on any one check.

Mutation: Not set up reads Working -> tests/check_pl8_public_status.ts fails (14/16, exit 1: S2 "a Not set up file store" and the row mapping red)
Mutation: Client links always Working -> tests/check_pl8_public_status.ts fails (14/16, exit 1: S2 "readiness bad" and "every source throwing" red)
Mutation: "starting up" (the cache not read yet) shown as maintenance -> tests/check_pl8_public_status.ts fails (15/16, exit 1: S3 fail red)
Mutation: no shared 30 s reading -> tests/check_pl8_public_status.ts fails (14/16, exit 1: S4 pass and fail red)
Mutation: no row yet reads Not working (no Not checked yet) -> tests/check_pl8_public_status.ts fails (14/16, exit 1: S2 "not run yet" and the row mapping red)
Mutation: maintenance on leaves the parts as read (breaker B2) -> tests/check_pl8_public_status.ts fails (23/24, exit 1: S7 "Under maintenance, never Working" red)

**Checks and results** (this cloud copy, 11 Dec):
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl8_public_status.ts`: exit 0, 16/16 passed.
- `tsx studio/tests/check_pl8_public_status_browser.ts 4708 xr_studio_pl8s` on an isolated copy: exit 0, 16/16 passed.
  - Maintenance on was seen by the open page in 58 s, and off in 58 s. Both are under the 2 min limit, with no reload.
  - axe-core WCAG 2.2 A/AA: 0 violations at 1440, 1024 and 375 px, with and without the banner, and with a part Not working.
- Touched suites by name (`run-suites.sh --only`, commit 471c552f8c): exit 0, 9 suites, all PASS: check_pl8_public_status 16/16, check_pl8_public_status_browser 16/16, check_ir13_legal_browser 43/43, check_ir8_trust 41/41, check_ir8_trust_browser 40/40, check_pf113_maintenance 40/40, check_pf113_maintenance_web 13/13, check_pf1_module_routes 28/28, check_pl5_trust_extras 29/29.
- After the review and breaker fixes (`run-suites.sh --only`, commit 411d92ef41): exit 0, 6 suites, all PASS: check_pl8_public_status 24/24, check_pl8_public_status_browser 22/22, check_pf113_maintenance 40/40, check_pf113_maintenance_browser 31/31, check_pf113_maintenance_web 13/13, check_ir13_legal_browser 43/43. eslint on the changed files: exit 0.
- Merge-queue batch #6483 shard (17) failed `check_forms_qa53.ts` (the new open `/api/health/status` was not on QA-53's reviewed list). Fixed in 6d83af99a0 (`run-suites.sh --only`): check_forms_qa53 53 passed, 0 failed (FAIL before), check_pl8_public_status 24/24, check_pl8_public_status_browser 22/22. Diff-only review round 3: Approve.
- `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. eslint on the changed files: exit 0.
- `run-suites.sh --changed` selects every suite. A page under `modules/*/routes.tsx` is not in `select-suites.mjs`'s App.tsx route list ("no route found"), so a public page change pulls in every browser suite. Per `/next` §4, the touched suites were run here; the PR's GitHub check runs the rest.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs (#6103 touches check_ir8_trust_browser.ts and pricing-page.tsx, not the files here) and main's code (`/status`, `health/status`, `STATUS-PUBLIC`, `PL-8`); none. PF-119 is our console's page, not public.
Docs read: none (no new library API: react-query refetchInterval, Playwright page.route and Nest PATH_METADATA are already used in this code).
Card unchanged: web-components and web-shell (a footer link, a module route, and the maintenance cover's never-covered addresses gaining /status: no entry point, table or test line changes; check_pl8_public_status.ts S7 tests it); platform card row in `api/src/platform/MODULE.rows/PL-8.md`.

On the demo: open http://localhost:4400/status signed out. Then, in our console as a Platform Owner, turn maintenance on (/system/maintenance): within a minute the status page shows both messages. The footer on Pricing, and the Trust page, link to Status.

Cost: US$0 (no model call, no paid call; live AI off). Context share: about a third of this session.

**Review rounds**
- Round 1, fresh reviewer on 471c552f8c: Changes (1 Important, 3 Nits). All fixed in 5ca680dfa6 and the next commit: App follows the firm sign-in check; one full stop after the time; a summary while parts are Not checked yet; IRCC form fill not Working when the queue was not read.
- Breaker on 471c552f8c (`product/screens/PL-8/break-report.md`): 2 Major, 4 Minor. All fixed in the next commit with fail tests: B1 the cover over `/status` after Back; B2 "Every part is working" during maintenance (now Under maintenance); B3 the two full stops; B4 an empty or partial answer read as good news; B5 "Reading…" forever; B6 the French no-end wording now matches the maintenance page's.

**Questions for the tech lead**
1. **Part 2, the hosted page (STANDARDS §1 gate).** A page off the app (incidents, 90-day uptime) is a new hosted service. Recommendation: a static page on the existing AWS estate (an S3 page updated by a scheduled check from outside the app's service), rather than a paid status-page vendor. It needs a gate entry and a row.
2. **Client links' part.** There is no health check of its own for client links, so it follows the app's readiness. Recommendation: keep it until client links have their own check (for example, the link-session sign-in), then map it to that.
3. **The maintenance cover on /pricing** (reviewer): the firm maintenance page covers Pricing (it reads `/api/public/plans`) and does not link to `/status`. Recommendation: a follow-up row in PF-113's area to add a Status link to that page; not changed here (PF-113's screen).
4. **Not checked yet.** For the first 5 minutes after a start, before PF-119's first run, Email and File uploads show "Not checked yet" (a third word next to Working and Not working). Recommendation: keep it, since it is honest and short-lived.

Size: M (row size).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTKpgu4wn8Bx2Ae4Sz
