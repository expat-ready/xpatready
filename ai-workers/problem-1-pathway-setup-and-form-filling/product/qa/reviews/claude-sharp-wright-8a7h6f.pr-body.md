Title: screens: R1.113 — PF-113 part 2: console "Maintenance is ON" band and Maintenance page; the firm and client maintenance page

**What and why.** R1.113 (maintenance mode) part 2, built per the BACKLOG row PF-113 "Part 2" and the merged concept (`product/screens/PF-113/concept-part2.md`, #4845, approved by Lead 12; build asked by Lead 13):

* **Our console** (`web/src/modules/system/`): every page shows a persistent "▲ Maintenance is ON · firms and clients see the maintenance page · estimated end … UTC" band while it is on (SA-12-22), for every console staff member, with an "Open Maintenance" link for key holders; it reads the new `GET /api/system/maintenance/indicator` every 30 s and keeps the last known value when a read fails ("Could not check maintenance just now; last known: ON"). A new **Maintenance** page (`/system/maintenance`, menu group Platform, held by `system/maintenance-mode:toggle`, the Platform Owner only, Sample): the state in force (English and French messages, estimated end, since, by whom, reason), Turn on / Change message or end / Turn off in a dialog (both messages, an optional end shown in UTC, a reason, a preview of the firm page), each refused field in its own words with the focus on the first, "Nothing changed" on a same-state save (409), "Changed by <name> at <time> UTC" and nothing sent when someone else changed it meanwhile (re-read before saving), and the history with names.
* **The firm and client web app** (`web/src/lib/maintenance.ts`, `web/src/components/maintenance-page.tsx`, `web/src/main.tsx`): one observer around `window.fetch` notices a 503 `MAINTENANCE_MODE` from any caller; a page covers the app (which stays mounted and `inert`), with both messages, English then French, and the estimated end in the reader's own time; it asks `GET /api/session` again after Retry-After (at least 5 s, at most 30 s, Sample, Lead 12) and on "Check now"; only a 2xx or 4xx opens (a restart's 502 keeps it). On return every read is fetched again, what was typed is kept, no toast is shown (the 503 never toasts), the focus goes back where it was and "ExpatReady is back." is announced. A save that hit the 503 is never re-sent by itself.
* **Part 1's API, two small additions** (agreed at the concept, Lead 12 question 2): `GET /api/system/maintenance` carries `state.changedByName` and `history[].actorName` in the same read; `GET /api/system/maintenance/indicator` (`@AnySystemStaff`) answers `{ on, estimatedEnd, known }` only, from the guard's cache (`known: false` before the first read, never `on` alone).
* **French words are Sample** until someone who writes French for us checks them (Lead 12 question 3).

**Plan.** Done as the concept says; changes found while building: the dialog's discard guard asks before Escape throws away typed words (the existing `Dialog guard`); "Check now" says "Checking… · Vérification…" and is never disabled while it checks, because a disabled button dropped a keyboard user's focus to the page body (found by the browser walk); the page behind the dialog refreshes as soon as "Changed by" shows.

**Checks and results (head of this PR):**
* `tests/check_pf113_maintenance_browser.ts` (isolated copy pf113b :4467, live AI off, Playwright): **26/26**. A holder turns it on → the band on Maintenance, Firms and Support; Support-only sees the band, no menu entry, the page refused; 422 (no French message, an end in the past) on both fields; 409 words; "Changed by Second Owner (Sample)" with nothing sent; history names, no `staff:`; a firm user's next page shows both messages and the end with the focus on its heading; a Send that met maintenance stored nothing; turned off with an end 2 h ahead → back by itself in 30.05 s (≤ 35 s) with no reload, the typed text kept, 0 toasts, the focus back in the form, "back" announced; Send again stores the message once; a page opened during maintenance comes back still signed in; with the help panel open underneath, the page has the focus, takes a click on Check now and keeps Tab (round 1, I1); an automatic check that meets a plain 503 keeps checking and the page leaves within 35 s of Turn off (round 1, I2); a check that never answers gives up after 10 s and the checks go on (round 2, R2-I1: left 39.6 s after Turn off); keyboard only (Tab to Turn off, Enter, focus in the dialog, Escape returns it; Tab to Check now, Enter keeps the focus); axe-core WCAG 2.2 A/AA 0 at 1440, 1024 and 375 on both pages and the open dialog, no sideways scroll; 200 % zoom (1440 × 900 at 200 % = 720 × 450) on the console page with the dialog open (Tab reaches the submit, on screen) and on the firm page with a 480-character word in its message.
* `tests/check_pf113_maintenance_web.ts` (Node): **13/13** (W1–W6: what counts as maintenance, Retry-After, the 5–30 s wait, the probe, the observer, the store).
* `tests/check_pf113_maintenance.ts` (part 1's, isolated database): **40/40**, MM11 (names) and MM12 (the indicator: pass, no session 401, firm token refused, no message/reason/who, cold and warm) added.
* `typecheck.mjs`: PASS (no new errors). ESLint clean on the changed files. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any --against origin/main`: 413 → 413. `run-suites.sh --changed origin/main..HEAD`: **not completed**. `components/maintenance-page.tsx` has no route of its own, so the runner selected every browser suite; the run hit its 50-minute limit while rebuilding the bundle, before any suite ran. CI's `ci` and `studio-lint` are green on each head.
* Screenshots (git-ignored, regenerated by the walk): `product/screens/PF-113/screenshots/part2-01…09`.

**Before and after:** before, the console had no way to see or switch maintenance and a firm page met a bare 503 error; after, the band, the Maintenance page and the firm maintenance page above.

**On the demo:** after merge, `/system/maintenance` for a Platform Owner; the firm pages show the maintenance page while it is on.

**Cost:** US$0 (no model call; live AI off).

**Mutation:** `lib/maintenance.ts` is pure and its tests kill the obvious mutants by construction (each boundary has a pass and a fail: 5 and 30 s, 499/500 on the probe, `/api/system` vs `/api/systemx`, digits vs an HTTP date); no mutation tool run.

**Explainer:** an operator turns maintenance on from our console; every firm and client page shows the two messages and when it should end and checks back by itself; when it is turned off, people are back where they were within about 30 seconds, with what they typed.

**Card:** `web/src/MODULE.rows/PF-113.md` and `web/src/components/MODULE.rows/PF-113.md` (new: entry points and tests) and `api/src/platform/MODULE.rows/PF-113.md` (the two additions).

**Review and break, round 1 (head 17badbb600; `product/screens/PF-113/review.md`, `break-report.md`):** reviewer **Changes** (1 Important, 2 Nit; journey score 9/10), breaker 2 Important, 6 Minor. All fixed in 0d169485d1 unless said:
* I (both): a plain 503 on a check (a proxy during a restart) stopped the automatic checks for good → every check that does not open re-arms the wait unless a newer maintenance answer came; new browser case B5 fails without it.
* I1 (breaker): an open panel or dialog (rendered at the end of `<body>`) kept the focus and blocked clicks on the page → while the page shows, everything else in `<body>` is inert and hidden, the page takes pointer events, and a dialog's aria-hidden never hides it; on return the focus goes back, else to the open dialog's first field, else the heading.
* Nits and minors fixed: the ExpatReady mark on the firm page; the full history message on keyboard focus (m4); no page scroll under the cover (m1, a long word in the app's own words behind it); Change no longer carries a passed end (m2); `dir="auto"` on every message (m6).
* Not fixed, for the tech lead: m3 two owners saving in the same second both pass the re-read (part 1's POST has no version check; the window is one round trip); m5 the zone shows as "GMT+5:30" where the concept shows "(IST)" (Intl gives no short name for it in en-GB; cosmetic).

**Round 2 (head 0d608f2563):** reviewer **Approve 0d608f2563** (0 Important). Breaker: I1, I2, m1, m2, m4, m6 retested fixed; one new Important, R2-I1: a check that never answers (a hung server, a half-open connection after sleep) froze the checks and left "Check now" on "Checking…". Fixed in the next commit: each check gives up after 10 s (Sample, `PROBE_TIMEOUT_S`) and counts as no answer; new browser case in B5. Breaker's note on m2: an end that passes while the Change dialog is open still gets the field's 422 (rare; the words are clear).

**Questions**
1. **Question for the tech lead: j_113.** `tests/journeys/j_113.ts` does not exist (journeys are written by the qa lane), so this PR carries no "Completes: R1.113" line, per your rule. Who writes j_113, and does `tests/check_pf113_maintenance_browser.ts` stand for its screen steps until then?
2. **Question for the tech lead: one file outside the Touch list.** `web/src/modules/system/contract.ts` (the console's words, the zod shapes of the read and the indicator, `maintenanceWho`) is changed; every console page keeps its words and shapes there. Accept, or name where they should go.
3. **Question for the tech lead: the two Unverified sources.** You asked me to read them before the review. Both still fail from this cloud copy (4 Dec, DNS: the hosting platform's maintenance-mode docs and the status-page product's scheduled-maintenance docs are outside this environment's network), so concept §4b stays **Unverified**. I did not route around it; reading them needs the founder to allow those two hosts, or a Mac session. No rule depends on them.
4. Same context: the builder is the session that drafted the concept (you asked for it); the review is by a fresh reviewer and breaker.

**Done when:** j_113's screen steps pass on the head, the reviewer approves the head, and ci is green. Stop after 3 tries on any step.

Duplicate check: searched BACKLOG*.md (PF-113 part 2, R1.113), open PRs (none names PF-113 or maintenance), main's `web/src` (no maintenance code before this) and qa/BUGS.md; none.

Docs read: none new (React 19 `inert` and `useSyncExternalStore`, react-query `refetchInterval`, Playwright, all already used in this app).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqZkC2tQ1TU68jBiqp
