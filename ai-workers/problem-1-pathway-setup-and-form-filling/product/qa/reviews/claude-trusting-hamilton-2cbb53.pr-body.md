Title: evidence: ALL-SCREENS-SWEEP — every route as five roles: axe serious/critical and access against the permission rules

**Evidence lane, the founder's ask (13 Dec): one check over every screen.** New suite `tests/check_all_screens_sweep_browser.ts` reads every route the router lists (App.tsx's 33 through `modules.tsx` APP_ROUTES, and the 117 in `web/src/modules/*/routes.tsx`) and opens each one in Chromium at 1440 px as five roles: the firm's **Owner** (user-R), our own **staff** (the Sample Platform Owner, console session), the firm's **Case Officer** (user-O), a portal **client** (Client A of CP1's Sample family) and **signed out**. It records (a) axe-core violations of impact serious or critical (WCAG 2.0–2.2 A/AA) on each page, and (b) for each role whether the rules let it open the page against what it gets: the page (document 200 and its content), a sign-in card, the not-allowed state, not found, or a page drawn while its data call answered 401/403. No new library (Playwright and @axe-core/playwright 4.4.1 are already pinned); US$0, no model call, live AI off.

Done when: the check runs (`run-suites.sh --only check_all_screens_sweep_browser.ts` exit 0, 461 s, 8/8), each mutation below makes it fail, and the reviewer approves. Stop after 3 tries.

## Plan and design
* **Who may open each page** is a table, `tests/sweep/route-access.ts`: one row per route with its plane (public, studio, firm, system, portal), the permission key its main content needs (the page's own gate, else the key of the API route it loads first) and `why`, the file:line where that rule is written. A role's keys are read from its own `/api/platform/me` or `/api/system/me`, so the expected answer follows the seeded role grants, not the table. Rows say how to open a route with parameters (a Sample SQL line, else a fallback address) and, for pages that refuse in their own words instead of the shared not-allowed state, those words.
* The check **fails** on: a route the router lists with no table row (so a new page gets its row in the PR that adds it), a table row the router does not list, a broken Sample query, and any finding not in `tests/sweep/known-findings.json` (finding id → its qa/BUGS.md row). A known finding that no longer shows is printed as FIXED, not failed.
* Findings: `access:open-to-wrong-role`, `access:no-not-allowed-state` (a refused role sees the page drawn with its data call refused), `access:refused-to-allowed-role`, `page-error`, and `axe:<rule>:<page>:<element>` (React useId ids made stable).
* Speed: three routes at a time (15 tabs); a visit waits for its data calls to settle (no `/api` call in flight for 600 ms, at most 10 s), because a page draws its heading before its 403 arrives (the first run counted the officer on Security as "page" for that reason).

## Results (main e57e8e959 + this branch, isolated copy)
148 routes × 5 roles = 740 visits in 365 s: page 422 · sign-in 281 · not-allowed 28 · not found 2 · drawn with a side call refused 7 (all roles the rules allow: `/api/demo/status` on Cases, a people-export check on a lead and a prospect) · error 0 · blank 0. **0 axe serious or critical violations, 0 access findings.** So `known-findings.json` is `{}` and **no qa/BUGS.md row is added**: there was no finding to log. Not swept, printed every run: `/_throw` (fails on purpose; check_adopt03 covers it) and the portal's catch-all. Fourteen detail routes have no Sample row on a fresh copy (complaints, offices, support tickets, imports, retainers, conflict checks, Message many sends, invoices, payments, trust requests, breaches, data requests, two review pages, a console template): they open at a made-up id. There the refused roles are still checked, but for the allowed role the check only proves it gets past the sign-in and the not-allowed state (it sees the page's own "not found").

## Mutation
1. **A page with a missing label:** sign-up's terms checkbox label changed to a `<span>` (`signup-page.tsx:167`) → `NEW axe:label:… — axe critical: Form elements must have labels`, exit 1.
2. **A route opened to the wrong role:** `GET /api/platform/licences` changed from `@PermissionKeys("agent/firm-credential:manage")` to `@AnyStaff` (`staff-read/routes.ts`) → `NEW access:no-not-allowed-state:/platform/licences:officer`, exit 1. (Removing only the Activity log's screen gate did not open it: the page has a second refusal behind it, so the officer still saw the not-allowed state. The check did not fail there, and that was correct.)
Both mutations reverted before this commit.

## Nightly
`nightly.yml` runs every suite that has a usage line (`run-suites.sh` full set, 24 parts), so this check runs there every night with **no workflow change**, and nothing here needs the founder's hand-merge. It also runs in each merge batch's full set, and in a PR's own check when the PR changes a `routes.tsx`, `modules.tsx` or `App.tsx` (select-suites: a suite whose text names the file).

## Checks
* `bash product/tools/run-suites.sh --only check_all_screens_sweep_browser.ts` → exit 0 (PASS, 461 s, 8/8).
* `bash product/tools/run-suites.sh --changed origin/main..HEAD` → see the comment after this run.
* `node product/tools/graph.mjs --check` → exit 0; `count-any.mjs --against origin/main` → exit 0 (413 = 413).
* `module-cards.py pr` → only pre-existing: `api/src/MODULE.cases.md` is 41 lines on main. Card unchanged: the PR touches only `tests/`, which belongs to no module.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the open PRs (one list, 13 Dec) and main's tests. Found related checks, none a duplicate: `check_console_routes_browser.ts` (console routes only, Owner/Support/firm user), `tests/qa/check_r16_deny_sweep.ts` and `check_r16_permission_sweep.ts` (API doors, no screens), #6834 (API route-sweep allow list), #6866 ADOPT-04 (changes the routes files' imports, not their `path:` lines, which this check reads; both can merge in either order).
Docs read: none (no new library API: AxeBuilder.withTags().analyze() and page.on("request"/"requestfinished"/"requestfailed") are already used in tests/check_adopt03…, check_pl1_case_page_speed_browser.ts).
On the demo: nothing changes on :4400 (a test only).
Cost: US$0. Context share: about 35% of this lane's session.

## Questions for the tech lead
1. **"Owner" and "staff":** I read Owner as the firm's Owner and staff as our ExpatReady staff (the Platform Owner). If the founder meant the Platform Owner as "Owner" and a firm member as "staff", the table does not change, only the five sign-ins. Recommended: keep as built.
2. **Merge batches:** the check adds about 8 minutes to one of the 24 batch parts. Recommended: keep it in the batch, so a route without a table row cannot reach main. The alternative is nightly-only, which needs a run-suites.sh change.
3. **Not a finding the sweep counts, but seen:** several firm pages refuse in their own words or with their own notice (Lead assignment, Web form, Retainer templates, Message many, the Settings pages' "Not available" notices) instead of ADOPT-19's one shared not-allowed state. Should qa log one Minor row for it? Recommended: yes, one row against ADOPT-19.
