# qa capability R1.113: platform-wide maintenance mode with a bilingual message (4 Dec 2026)

Run: cloud qa, Opus 5.5 medium, Lead 14's brief via the Founder desk (Lead 19 current). Main **aa36a1bca** (PF-113 part 2 #4873 merged 16:55Z as 1d6aea546). Isolated copy `j113` on :4473, `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, live AI off, US$0, no priced button.

## Verdict
**Works.** On GitHub's runners: walks run [47404778339](https://github.com/expat-ready/xpatready/actions/runs/47404778339) (job 145292549414) j_113 **11/11** on 37449d861 = main aa36a1bca plus qa files only (main's head unchanged at the run), 2 video, 2 trace, 20 step shots (P-339). All parts are on main (part 1 #4740 runtime, #4886 console routes, part 2 #4873 screens). No journey existed, so qa wrote `tests/journeys/j_113.ts` (gate A, by screens, to the next capability's first step). **j_113 11/11 twice** by walk.mjs on aa36a1bca (`2026-12-04-capability-R1.113/j113_aa36a1bca_run1.txt`, `_run2.txt`; 2 traces, 20 step shots each; no video: ffmpeg not in this container). Starting walks.yml from this cloud lane was refused ("Permission to use Bash with command gh workflow run walks.yml … has been denied"); walks.yml walks j_113 by itself on the PR that adds it. #5016 (opened from this branch) walked it: the run above.

## Clauses (Done when: "Our staff switch maintenance on; every firm and client page answers with the EN/FR message; switching off restores service; audited")
1. **Our staff switch maintenance on: confirmed.** The Platform Owner opens Maintenance in our console (says OFF), Turn on with English, French, an end 2 h ahead and a reason; the API says on with those words; the band "Maintenance is ON · firms and clients see the maintenance page · estimated end …" shows.
2. **Every firm and client page answers with the EN/FR message: confirmed.** A firm user's next page (Home) is the maintenance page with both messages; `GET /api/platform/me` (firm) and `GET /api/portal/me` (a client) each answer 503 `MAINTENANCE_MODE` with `message.en`, `message.fr` and `Retry-After: 3600`; `/api/health` and our console stay 200. (The client portal has no web page on main yet; the client side is judged on its route, as the builder's MM checks do.)
3. **Switching off restores service: confirmed.** Turn off with a reason from the same page; the API says off, the band leaves; the firm user's page comes back by itself in ~30 s (Retry-After 3600 → the page's 30 s check), still signed in on Home: the next capability's first step; firm and portal routes 200 again.
4. **Audited: confirmed.** Exactly two ALLOWED POST lines in `plat_system_audit` for the on and the off, each with its reason and `target.maintenance.before/after`; a Support member's POST is refused 403 and audited (REFUSED), state unchanged.

## Underneath and other checks
* The builder's checks (`check_pf113_maintenance.ts` MM1-MM6, `_browser.ts` B1-B5 with axe 0 at 1440/1024/375, keyboard only, 200 % zoom, plain-503 and hung checks, `_web.ts`) were green in #4873's queue ci; not re-run here (the walk covers the journey, P-85).
* Finding (journey, not product): `plat_system_audit` also writes an ALLOWED line for each GET of the Maintenance page (14 lines in the first walk). That is the console's read audit (every `/api/system` read is logged), so j_113 counts POST lines only. Not a bug.

## Bugs
None new (0 Blocker · 0 Critical · 0 Major · 0 Minor).

## Not tested
Headed walk by a person (cloud, no display; the headless walk uses only what a person sees). Shared demo :4400 read-only walk (not started in this container). Email to every active Platform Owner (MM5 in the builder's check).

## Questions for the Lead
1. None blocking. Opening PRs and starting walks.yml by hand are refused to this cloud lane (classifier); PRs from this branch are being opened by automation, so records still land.

## Suggestions
* *Later · Scaffolding:* the console's read audit lines make "one line per change" counts need a method filter; a `kind` column (read/change) would make such checks plain.
