Title: screens: MINOR-BATCH-K — bulk Minor lane K (navigation and links): 2 Minor rows of qa/BUGS.md fixed, each with its own check

Touches: prototype/studio/web/src/modules/front-office/booking-public/frame.tsx prototype/studio/web/src/modules/front-office/booking-public/brand.tsx prototype/studio/web/src/modules/front-office/booking-public/not-available.ts prototype/studio/web/src/modules/portal/frame.tsx prototype/studio/web/src/main.tsx prototype/studio/web/src/components/link-clicks.ts prototype/studio/tests/check_minor_batch_k.ts prototype/studio/tests/qa/check_stray_addresses_1216.cjs

Bulk Minor lane K (the founder's ask of 16 Dec and again 17 Dec 06:2x IST: bulk PRs so the open-bug count moves; Lead 5's brief, item none). No migration, no schema, no money or permission change, no new screen. Builders never edit `qa/BUGS.md` (P-314): qa closes the rows on its retest. **Film-first queue hold (founder, 17 Dec 06:2x IST):** this PR stays a draft and out of the merge queue until the tech lead says the Film 1 path has merged.

## Explainer
What changed: (1) QA-1347: a booking address that finds no firm or meeting type (`/book`, `/book/<unknown firm>`, `/book/<firm>/<unknown type>`) keeps its sentence "This page is not available." and now says what to do ("The link may be old or mistyped. Ask the firm for its booking link.") with one way on, "Go to the home page". Any address under the portal of a firm that does not exist (`/portal/<no such firm>/…`) now shows the app's one Page not found, not a Sign in form with no firm on it. (2) QA-1291: a double click on any link opens it once: the second click of a quick run on a link is dropped before React or the browser act on it, so Home's "Leads" double-clicked no longer ends on Tasks.

Why: these are open Minor rows of the navigation-and-links kind (dead ends, a click that lands on the wrong page) whose files no open PR changes.

What could break: (1) a portal address whose branding read answers 404 now shows Page not found: that read answers 404 only when no ACTIVE or TRIAL firm has the key (`api/src/platform/branding/images.ts` `publicFirm`), so a suspended firm's portal shows Page not found too (its sign-in would be refused anyway). (2) a page that relied on a second click on a link inside a double click: none found (every `dblclick` in tests/ and acceptance/ is on a button).

## What and why
Duplicate check: no open PR is bulk Minor lane K or of this kind (Lead 5's brief, origin/main 9787a65dd2 read at 06:21 IST 17 Dec; re-read here). Searched: the 50 open PRs' bodies (REST), the pr-body files of every origin claude/ branch with work since 13 Dec not in main (`git diff origin/main...<branch> -- product/qa/reviews/`), main's code and `qa/BUGS.md`; none for QA-1347 or QA-1291.

Step 1, the map (origin/main 9787a65dd2, by reading the code; each kept row also by its failing check): the navigation-and-links rows of the about 210 open Minor rows, and what happened to each.
* **Kept (still happens; files no open PR changes):** QA-1347 (`booking-public/frame.tsx:43` Gate draws the bare sentence; `portal/sign-in-page.tsx` draws its form for any firm key), QA-1291 (no guard; `tests/qa/m3-ui-1214/probe-a4-dblclick.cjs` ends on /tasks on main).
* **Dropped: a file its fix needs is changed by an open PR** (`touch-overlap.py` with the open PRs' files read by REST, TOUCH_PRS, since GraphQL is refused in a cloud session):
  * QA-744 (Back from Sign up loses Yearly): `signup/pricing-page.tsx`, in #6103 and #7443.
  * QA-1348 ("Open Team" links to `/settings/team`): `saas/plan-change-panel.tsx`, in #6103.
  * QA-1345 (an unknown Content address as a case person reads as refused): `App.tsx:189`, in #7355.
  * QA-1344 (a wrong id under Content, ten different messages): `pages/combination.tsx`, `ai.tsx` (#7355), `review-items.tsx` (#7485).
  * QA-509 (a submitted case's questionnaire still offers "Hand to Client A"): `runtime/cases.tsx`, in #7484.
  * QA-393 (error and permission pages: wrong words, no heading): parts (b) and (c) are in `runtime/cases.tsx` (#7484) and `App.tsx` (#7355); part (a) alone would not close the row.
  * QA-1314 (firm pages' tab title is only "ExpatReady"): the tab title is set in `components/frame.tsx`, in #7355.
* **Skipped: named by an open PR's body or an origin claude/ branch's pr-body file:** QA-854 (#7007), QA-1330 (#7453), QA-1346 (#7453), QA-1130 (claude/epic-feynman-4pokv2, claude/loving-cray-6cmdhg), QA-436 (claude/loving-cray-6cmdhg), QA-874 (claude/blissful-knuth-wzkivt), QA-804 (claude/answers-bugs-records-1214), QA-1061 (#7450). STRAY-SIGNIN-GATE owns QA-1340, 1341 and 1342 (not taken).
* **Skipped: not a Minor fix:** QA-130 (the guided path's "Draft with AI or add from the library" has no address of a Draft dialog to land on; a design question, as lane C also said), QA-346 (waits on the BR-5 question for the founder), QA-1128 (the staff navigation's grouping and a 375 px menu button: a new navigation design, larger than a Minor batch item).

**Fewer than the brief's 10 to 15:** only these two navigation rows are left once the rows in open PRs' files and the rows already named elsewhere are out. Question for the tech lead below.

Plan: one commit per row, each with its lines in `tests/check_minor_batch_k.ts` (FIX, fail side, main, WIRED), then qa's own replay of the row on a fresh isolated copy, then the reviewer agent's round.

Docs read: none (no new library API; `addEventListener` capture and `MouseEvent.detail` are DOM, React Router's `Link` as used across the app).

## Done when
* QA-1347: `tests/check_minor_batch_k.ts` QA-1347 lines pass on the branch and its WIRED lines fail on main's screen files; `tests/qa/check_stray_addresses_1216.cjs` with `STRAY_ONLY="/book /portal"` lists no QA-1347 address on a fresh isolated golden copy (QA-1347 now counts: taken out of NO_ROW_YET).
* QA-1291: `tests/check_minor_batch_k.ts` QA-1291 lines pass; `tests/qa/m3-ui-1214/probe-a4-dblclick.cjs` prints PASS (4 of 4 end on Leads) on a fresh isolated copy, where main fails 2 of 4.
* `run-suites.sh --only` for the touched areas exit 0; `npm run typecheck` no new errors; the reviewer agent's round says Approve on the head. US$0, live AI off. Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: `tests/check_minor_batch_k.ts` with main 9787a65dd2's four screen files put back (`main.tsx`, `booking-public/frame.tsx`, `booking-public/brand.tsx`, `portal/frame.tsx`) and this branch's rule files kept: 10/15, exit 1; the 5 failing lines are the rows' WIRED lines. Restored: 15/15, exit 0.

## Checks and results
(filled in as each fix lands.)

## Questions
* Question for the tech lead: this lane found only 2 open navigation-and-links Minor rows in files no open PR changes (the brief asks 10 to 15). Seven more (QA-744, 1348, 1345, 1344, 509, 393, 1314) are dropped for #6103, #7443, #7355, #7484 and #7485. Recommendation: ship these 2 now; a second lane-K PR takes the seven once those PRs merge (#6103 has been open since early December; is it still alive?).

Cost: US$0 (no model call).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJprRzxJYLrtSKAZRDG
