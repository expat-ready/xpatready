migration — runtime: R1.114 (platform banner) — PF-114 part 1 (schema + runtime). Shared contract: new `api/src/platform/banner/contract.ts` (first commit, P-905, so part 2 stacks on it).

**What and why.** Our staff (the Platform Owner only, `system/platform-config:manage`, PF-115's seed) publish one platform banner at a time: an English and a French message (both required; Sample: at most 300 characters each), a start and an end (the end after the start and in the future), and under Advanced severity `info` or `warning` and dismissible yes or no. No link field: a URL in a message stays plain text (SA-12-23 "No link"). A banner overlapping the current or a scheduled one is refused (409, "Another banner is active then") until that one is ended with End now (SA-12 §3.8, Q17 closed). It shows at its start and goes at its end with no job: the read compares the clock. Firm staff read `GET /api/platform/banner`; a dismissal is kept on the server per person and banner, so it holds on another device. Each publish, edit and end writes one line on our staff's trail with the before and after (SA-12-25).

**Plan.**
1. Contract first (P-905): `banner/contract.ts`: routes, zod bodies, answers. Our staff: `GET/POST /api/system/banners`, `PATCH /api/system/banners/:id`, `POST /api/system/banners/:id/end`. Firm staff: `GET /api/platform/banner`, `POST /api/platform/banner/:id/dismiss`.
2. Schema: `prisma/schema/platform-banner.prisma` and migration `20261204090000_shared__pf114_banner` with `rollback.sql`: `plat_banner` (checks; one at a time held by the database too: exclusion `plat_banner_one_at_a_time` on the window; never deleted; read by every session, written only with no firm) and `plat_banner_dismissal` (walled per firm, pf12_firm; insert-only; the staff member is of that firm).
3. Runtime: `banner/service.ts` (BannerConsole: one change at a time under an advisory lock, the actor checked again, the overlap check, the write and the ALLOWED line in one transaction, or one REFUSED line; FirmBanner: the read and the dismissal), `banner/routes.ts`, `features/platform-banner.ts`.
4. Test `tests/check_pf114_banner.ts` on a fake clock; module row page `MODULE.rows/PF-114.md`.
Choices (the row leaves them open): a start in the past means "starts now" (so a new banner never overlaps an expired one); once started, a banner's start cannot change (422 startAt); an ended banner is history (409 BANNER_ENDED); End now on a scheduled banner sets its end to its start (an empty window); an edit sends `expectedVersion` (STANDARDS §1 optimistic concurrency, 409 STALE_VERSION); END_MAX_DAYS 366 (Sample); dismissals are not audited (a person's own view, no data changed); an edit does not show the banner again to people who dismissed it (per person and banner); publish, edit and end need no step-up (the row asks for none; PF-115's settings do).
Known limit (breaker n3): the database lets any session acting for no firm write `plat_banner` (PF-115's registry has the same shape); every write in the app goes through BannerConsole, audited. A staff-plane marker in the database would be a new shared rule: for the tech lead if wanted.

**Checks and results** (each command and its exit code):
- `tsx --tsconfig api/tsconfig.json tests/check_pf114_banner.ts` → 31 passed, 0 failed (exit 0)
- `run-suites.sh --changed origin/main..HEAD` selects every suite (a shared migration); per /next §4 I ran the suites my files touch, CI runs the rest: `check_pf12_walls.ts` 110/0 (exit 0), `check_pf113_maintenance.ts` 36/0 (exit 0), `check_pf115_registry.ts` 26/0 (exit 0)
- `typecheck.mjs` (CI's, 12 GB heap) → PASS, no new type errors (15 known on main, 0 fixed), exit 0 (a plain `tsc` here runs out of memory at 6 GB, as ci.yml's note of 24 Nov says)
- `node product/tools/graph.mjs --check` → exit 0; `count-any.mjs --against origin/main` → 413 at base 413 (no rise)
- prisma migrate diff (fully migrated database vs schema) empty, in the test.
- Reviews: round 1 on cf698ca4c: reviewer Changes (2 Important: an ended scheduled banner's empty window still blocked new windows; the dismissal table off PF-12's walls), breaker 1 Blocker (the same walls failure), 1 Major (the same empty window), 3 Minor, 4 Nit. All fixed in abd32a45 with a test each, except breaker n3 (below). Round 2 on abd32a45: reviewer Approve (0 Important); breaker no Blocker or Major, one new Minor (Questions).

**Before and after:** nothing visible (part 2 adds the screens).

**On the demo:** nothing yet; part 2 adds the console's Banner page and the banner in the firm frame.

**Cost:** US$0 (live AI off).

**Risk:** low. Two new tables and two new route groups; no existing table, route or row changes. The firm read runs on every frame load in part 2: one indexed query.

**How to revert:** revert this PR, then run `prisma/migrations/20261204090000_shared__pf114_banner/rollback.sql` in one transaction (banners and dismissals are dropped; their publish, edit and end lines stay on plat_system_audit).

**Explainer**
What changed: our staff can publish one platform-wide notice, in English and French, for a set window; firm staff can read and dismiss it.
Why: R1.114 (SA-12-23, SA-12-25): one banner at a time, no link, audited.
What could break: nothing existing; a wrong window check would show or hide a banner at the wrong time (tested on a fake clock at both ends).

**Questions** (each with your recommendation):
- Question for the tech lead: breaker round 2 (abd32a45) found one new Minor: a message made only of zero-width joiners or soft hyphens (now allowed inside text for emoji) is accepted, so a banner could show an empty box. The fix is one rule in `contract.ts` (at least one visible letter, digit, punctuation mark or symbol) plus a test step, but it would need a third review round. Recommendation: allow round 3 ("Lead allows round 3:") and I fix it on this PR; otherwise it goes first in part 2, which touches the same contract.
- Reviews: reviewer round 2 `Reviewer: Approve abd32a4567b049d7fd0d5951c4df38276181136c` (0 Important); breaker round 2 no Blocker or Major (1 Minor above; n3 a named limit).
 The Done-when's "firm user cannot publish": a firm token on `/api/system` is refused by the system plane (403 FIRM_SESSION_REFUSED or 401), tested.

**Done when:** Tested with a pass and a fail each (`tests/check_pf114_banner.ts`, part 1, fake clock): a banner is absent at `startAt` − 1 minute, present at `startAt`, and absent at `endAt` + 1 minute; no French message, an end before the start, or an end in the past is a 422 naming the field; a second banner overlapping the first is a 409 with "Another banner is active then"; after End now the second is accepted; there is no link field, and a message with `https://example.com` reads back as plain text; a firm user who dismissed it gets nothing on the next read and on a second device, and another user still gets it; dismissing a non-dismissible banner is a 409; a client token and a firm token cannot publish (403 or 401); an Admin and a Support member (no Owner role) are refused and audited; each publish, edit and end writes one audit line with before and after; the migration applies and rolls back. Breaker nothing Major; reviewer Approve on the exact head. Stop after 3 tries on any step (posted on the PR with why).
Mutation: the overlap check and the exclusion removed -> tests/check_pf114_banner.ts fails (exit 1, 6 checks)
Mutation: messageFr made optional -> tests/check_pf114_banner.ts fails (exit 1, 14 checks)
Mutation: the end-after-start rule removed -> tests/check_pf114_banner.ts fails (exit 1, 17 checks)
Mutation: the view key allowed to publish -> tests/check_pf114_banner.ts fails (exit 1, 5 checks)
Mutation: the dismissal read not per person -> tests/check_pf114_banner.ts fails (exit 1, 1 check)
Mutation: the audit line's before and after removed -> tests/check_pf114_banner.ts fails (exit 1, 4 checks)

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, main's code (only PF-16's trial banner, `platform/billing/banner.ts`, a different thing) and qa/BUGS.md; none.

Docs read: none (no new library API: zod 4, NestJS, Prisma 7 and a PostgreSQL exclusion constraint, as fo_booking's on main).

Card unchanged: the row's items are in `MODULE.rows/PF-114.md` (P-712).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJq1agKwSnW2ZGeoHhF

Title: migration — runtime: R1.114 — PF-114 part 1: platform banner (schema + runtime)

Hand-over: PF-114 part 1 built and pushed on branch claude/gallant-carson-q2coc0, reviewer round 2 Approve on this head (0 Important), breaker round 2 no Blocker or Major (1 Minor: a message of only zero-width joiners or soft hyphens is accepted), no PR yet (this session's `gh api … pulls -X POST` was refused by its permissions); next step: open the draft PR from this branch with this file as its body (the text above "Title:"), post `Reviewer: Approve abd32a4567b049d7fd0d5951c4df38276181136c`, mark ready, add the label `review: approved`, subscribe; if the Lead allows round 3, fix the Minor in contract.ts (at least one visible letter, digit, punctuation mark or symbol) with a fail test, then re-review; head abd32a4567b049d7fd0d5951c4df38276181136c (the code the reviewer approved; the branch commits after it only add this file, so a reviewer may re-confirm on the branch head as a body-only change)
