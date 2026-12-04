Title: records: R1.113 — PF-113 part 2 concept (maintenance mode screens) and its fresh challenge, for the tech lead's approval

**What and why.** R1.113 (maintenance mode) part 2, PF-113's screens: our console's persistent "Maintenance is ON" indicator on every page (SA-12-22), a console Maintenance page (two messages, estimated end, reason, Turn on, Turn off, history), and the firm and client app's maintenance page whenever an answer carries `MAINTENANCE_MODE`, retrying by itself after `Retry-After` (SA-12-20). New screens need an approved concept before build (P-223 (4); no board in the canvas). Records only: files under `product/screens/PF-113/`. Part 1 (schema and runtime) is merged; this concept reads its contract (`api/src/platform/maintenance/`).

* `concept-part2.md`: job, layers, BR-1 to BR-11, layout (EXPERIENCE §3 Workspace), best in class, scorecard, copy in English and French (the French is labelled **Sample** until checked), contract use, tests per business rule, three questions.
* `design/part2-board.html`: three frames (console page while ON with the band, the Turn on dialog with its preview, the firm and client page), Sample data.
* `challenge.md`: a fresh challenger's review (a separate Opus context, screen-concept part B). Verdict **Build after these changes**: 1 Blocker, 3 Major, 6 Minor, all *Needed for the proof*. Every finding is answered (accepted) in its "Lead response" section and written into the concept: B1 Turn off would take up to an hour to reach a firm page (Retry-After runs to 3600 s) → pages check at most every 30 s; M1 the history would show `staff:<id>` → names from part 1's read; M2 a restart's 502 would lift the page early → only 2xx/4xx opens; M3 the indicator would show ON at start-up → `known`; minors: no toast on the 503, focus with `inert`, UTC in the console, start-up page, re-read before saving, a Node-importable `lib/maintenance.ts`.

**Plan.** None to build here. On approval the builder builds part 2 against the concept plus the Lead's answers: `tests/check_pf113_maintenance_browser.ts` (the row's Done when), `tests/check_pf113_maintenance_web.ts`, one case added to `tests/check_pf113_maintenance.ts`.

**Checks and results:** `records-only.sh is-records origin/main..HEAD`: yes. No app code.

**Before and after:** the board in `design/`; nothing built yet.

**On the demo:** nothing.

**Cost:** US$0. Context share: one session, concept and answers; the challenger ran in its own context.

**Mutation:** none (records only, no code).

**Explainer:** not needed (records only).

**Questions**
1. **Question for the tech lead: please approve the concept** (P-223 (4)) with the challenge answers in `challenge.md` → "Lead response" (the builder's answers, for the Lead to accept or change), then fill "Agreement".
2. Concept questions 1-3 (recommendation first): (1) firm pages check at most every 30 s, so Turn off reaches them in about 30 s (recommend yes); (2) two small API additions in this part: names in part 1's read, and `GET /api/system/maintenance/indicator` for every console staff member (recommend both); (3) French words ship labelled Sample (recommend yes).

**Approved:** Lead 12, 4 Dec, on head 51ccefc1d (PR comment); the agreement is in `challenge.md` → "Agreement".

**Question for the tech lead: apply the Touch-list addition yourself.** Lead 12 asked the lane to add four files to PF-113's Touch list in `BACKLOG.md`, but the stop check (P-314, P-521, P-387) refuses a builder copy changing `BACKLOG.md`; the edit was made and reverted in this PR. Proposed text, appended to the row's part 2 Touch list: "; added at the concept's approval (Lead 12, #4845, 4 Dec): `api/src/platform/maintenance/state.ts` (names in the read), `api/src/platform/maintenance/routes.ts` (the indicator route), new `web/src/lib/maintenance.ts`, `web/src/main.tsx`". The same list is in `challenge.md` → "Agreement".

**Done when:** the concept and challenge PR is open, the challenger's findings are answered, and the Lead approves the concept here (P-223 (4)). Stop after 3 tries on any step.

Duplicate check: searched BACKLOG*.md (PF-113 part 2, R1.113), open PRs including records PRs (35 open, 3 Dec 21:4x IST: none names PF-113 or maintenance; none touches `web/src/modules/system/frame.tsx`, `routes.tsx`, `web/src/lib/api.ts` or `maintenance`), main's `web/src` (no maintenance code) and qa/BUGS.md; none.

Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqZkC2tQ1TU68jBiqp
