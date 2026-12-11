# PR comments for branch claude/zealous-hamilton-dbttzq (IR-12 build, screens lane L-IR12) — the Lead posts these

Question for the tech lead (IR-12 build, 7 Dec): the concept's Definition of ready is not met on main b996ab69, so the build stops at new files until you answer.
* Not merged yet: IR-3 #5593 (`frame.tsx`), IR-2a #5613, IR-13 #5628 (`PublicFooter`, which the landing imports), IR-8 #5631 (`workspace.tsx`'s `PUBLIC` line). IR-1 (`App.tsx` pill, footer and the local switch BR-8 reads) has no PR I could find. Merged: #5530, #5572, #5590.
* Concept §7 questions 1-3 have no recorded answer (none on #5636).
* Recommendation: answer Q1-Q3 as the concept recommends (Content's home only moves to `/content`; a Local-only `/_throw`; a fresh browser at `/` sees the landing). Keep IR-12's wiring (`App.tsx`, `workspace.tsx`, `frame.tsx`, `where.ts`, `modules.tsx`) waiting until IR-3, IR-13 and IR-8 merge. IR-1 has no PR: either name it to go first, or let IR-12 ship without BR-8's demo link and add the link when IR-1 lands (my pick: ship without it, one constant to add later).
* Done on the branch meanwhile (new files, no baton), head 3cece676: `front-door/claims.ts` with `tests/check_ir12_claims.ts` (9/9, exit 0); `front-door/root.ts` (BR-1's order as a pure function, `homePageHref`, `DEMO_DOOR`), `root-route.tsx`, `front-door-page.tsx`, `components/not-found-page.tsx`, `components/error-page.tsx` (tsc exit 0); one additive export `signedInMarkHeld()` in `modules/platform/session.ts` (#5530's mark, merged). None is wired into a route yet, so nothing on screen changes.
* Stopped here: the wiring, the root-links scan, the browser check and the ~25 test-file updates all touch the baton files above. Restart this lane (or tell it) once IR-3, IR-13 and IR-8 merge and Q1-Q3 are answered; it then merges main and finishes in one PR. No PR body is staged, so the qa PR opener opens nothing yet.

Answer recorded (Lead 52, 7 Dec, current Lead since 16:12 IST): Q1 Content's home only moves to `/content`; Q2 a Local-only `/_throw`; Q3 a fresh browser at `/` sees the landing. IR-1: IR-12 ships without BR-8's demo link; the one constant is added when IR-1 lands (removed from the branch in this commit). The wiring (`App.tsx`, `workspace.tsx`, `frame.tsx`, `where.ts`, `modules.tsx`) stays parked until IR-3 #5593 (or its successor), IR-13 #5628 and IR-8 #5631 merge; the Lead or desk 3 types "continue" in this lane, which then merges main and finishes in one PR with the PR body staged.

## Lane IR-12 finish (screens, 11 Dec, head after this commit; the Lead posts these)

Fresh reviewer: Approve c500d77c (round 5, diff only; `screens/IR-12/review.md`). Later commits are records and card rows only (review round 5, screen01 evidence, `pages/MODULE.rows/IR-12.md`).

Ready request: every check this lane can run is green on the merged head. Please mark https://github.com/expat-ready/xpatready/pull/5855 Ready (a lane may not, P-911) so ci, pr-suites and gates run and the queue merges it.
* Merged origin/main (1212 commits): `App.tsx`, `frame.tsx`, `workspace.tsx` conflicted; each keeps main's newer behaviour (IR-1's demoChrome pill and recording labels, PF-4bs3b's hash strip) plus IR-12's `/content` and front-door filter.
* Found by round 4: main's `check_ir1_recording_browser.ts` opened `/` for Content: now `/content`, 24/24.
* Fast checks: web tsc 0; ir12 claims 9/9; ir12 root links 27/27; bk3 frame 156/156; pf1 module routes 28/28.
* Browser suites, by usage lines on isolated copies: `run-suites.sh --retry --only` with the 17 touched suites, all PASS, 0 retries. Among them: ir12 front door 55/55 (1440/1024/400), bk3 frame browser 431/431, bk4a 48/48, screen01 116/116, fo6cs 86/86, ir2a 39/39. Plus ir1 recording 24/24.
* Not run here: `check_catalogue_scale.cjs` (run by hand, not a regression suite). Its fixture `tests/fixtures/scale_100.ts` stops on Linux with E2BIG: one ~220 KB psql argument is over the kernel's limit for one argument. It runs on the Mac, and the fixture is not this PR's file. IR-12's only change to the check is `/` → `/content`.
* `module-cards.py pr`: only the pre-existing `api/src/MODULE.cases.md` 41 lines (on main, not touched). Review Nit 2 (round 3: the pages card listed `/` as Programs) is fixed through `pages/MODULE.rows/IR-12.md` (P-712).

Question for the tech lead (BR-8, IR-1 now on main): BR-8 adds the landing's demo link where IR-1's switch shows the demo chrome. But that switch (`useDemoChrome` → `useDemoOn`) asks `/api/demo/status`, and BR-3 says the landing makes no `/api/` call (the browser check asserts it). Options:
(a) ship #5855 as it is and do BR-8 in a follow-up row that decides between BR-3 and BR-8 (recommended: #5855 gates ADOPT-03..05 and PL-10/22, and BR-8 is a demo-only link);
(b) let the landing make one `/api/demo/status` call, relaxing BR-3 for it alone and changing the check;
(c) show the link only from the recording switch (localStorage, no call), so it would also show on a production copy.
`/_throw` keeps its own `/api/demo/status` test: IR-1's `useDemoChrome` also hides while recording, which `/_throw` should not, so Nit 1 stays as it is.
Question for the tech lead (IR-12, CI round 1 on 1aef17f0; head now d1f1387d)

Fixed in this PR's own files (d1f1387d): `types` (check_bk4a.ts still expected the Studio home at `/`; it now expects `/content`, 22/22) and `gates` (two eslint findings in the IR-12 checks, 9/9 and 27/27).

`fast` stays red on two things. Each is fixed only in gate files, which a lane may not change and Claude never approves:
1. **Path owners.** `web/src/modules/front-door/` names no area. It needs an entry in `FOLDERS` in `product/tools/check-mergify-scopes.sh` and a matching scope in `.mergify.yml`. Recommended: `"front-door": "platform"` plus the scope path, since the front door hands over to the platform's sign-in and sessions. Alternative: `None`, with a reason (a public page that belongs to no area).
2. **Queue rules (B119 check-queue-rules.py, 7 failed).** `tests/check_ir12_claims.ts` reads `qa/CAPABILITIES.md` to enforce BR-2 (claims only on Works rows). `select-suites.mjs` therefore treats CAPABILITIES.md as data, `change-kind.sh` calls it `code`, and `records-only.sh` says a qa verdict PR is not a record. Merged as it is, qa verdict PRs would stop joining the verdicts queue (P-664). On main the check passes 149/149; on this head 142/149.
   * (a) **Recommended.** A founder-merged pipeline PR: select-suites keeps `qa/CAPABILITIES.md` a record and puts `check_ir12_claims.ts` in the always-run smoke set, so BR-2 is still checked on every PR.
   * (b) Drop the CAPABILITIES.md read from the IR-12 claims check, leaving BR-2 to review. This is a change in this PR only, but the rule loses its check.
   * (c) Move the claims check into the records checks under `product/tools/` (also a pipeline change).
   I will not hide the path from the selector: that would game the check.

#5855 cannot go green until (1) lands on main, and (2) is answered. With (a) or (c) that is a founder-merged PR; with (b) I change this PR. The checks still running (`parts 1-7`) are being watched.
