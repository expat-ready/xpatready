# IR-3 review: the staff header names the firm (name and logo) and the person

Reviewed commit `4d4be001c5dec6af39d79dbedcaa0402f6a49da1` (branch claude/pensive-hypatia-uxkxm1), round 1, full review of
`git diff origin/main...4d4be001c5`. Reviewer context did not build it. No concept.md: the row's brief (Lead 44) is the concept.
Live checks on my own isolated copy (:4598, `xr_studio_ir3rev`, PLATFORM_IDENTITY=local, live AI off, US$0, no priced button); stopped after.

**2 Important, 2 Nit, 2 Pre-existing.** Verdict: **Changes** (Ship after fixes). Not a risky PR in REVIEW.md §5 terms (no money,
schema, CI); the new route is a read of the session's own firm, so permissions are touched only lightly (see Q2).

## What held (evidence)
* Builder's check `tests/check_ir3_header_browser.ts 4598 xr_studio_ir3rev`: **18/18** on my copy.
* `tests/journeys/j_5.ts ir3rev 4598`: **28/28**; W1 step 4 shows "Case Officer" for an invitee stored as `j5-officer-…`.
* New firm through the pages (PROVISIONING, sign-up as a person would): header "Northern Lights Immigration …" and "Owner" at 1440
  and 1024; key and prefix nowhere in the header; brand link's aria-label is now "<firm name> home", no longer the key.
* sample-firm: "Sample immigration firm" / "Representative (Sample)"; with a logo the image shows beside the name (1024, 1440).
* axe (WCAG 2.2 A/AA) on the header: 0 violations, with and without a logo. No sideways scroll at 1440, 1024, 375.
* Server: `@AnyStaff` + `@HoldOpen`; the firm is `s.firmId` from the session, no input parameter, so no cross-firm read is possible;
  401 with no session. Header read 11 ms. Terms gate: the route is not terms-open, so while terms are pending it answers 428 and the
  header reads "Your firm"; accepting invalidates `["pf"]` (terms-gate.tsx:71), which refetches it. Acceptable.
* Mutation line is plausible and matches the H4 assertions (email-prefix rule removed: H4 prefix line and Case Officer line fail).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3/G6 counts are repository-wide, not this row's).

## Findings
1. **Important — a new firm's logo never shows, and every staff page logs a 404** (bug class: status mismatch / claim not proved).
   `api/src/platform/branding/images.ts:70-74` says the header read works "whatever the firm's status" and returns a logo link, but
   the link points at the public image door, which refuses any firm not ACTIVE or TRIAL (`images.ts:92`). On my copy: a PROVISIONING
   firm uploads a logo (PUT 200), the header read returns the link, the link answers **404**, `FirmLogo` hides itself, and the console
   shows `Failed to load resource: 404` on every staff page (1440, 1024, 375). The row says "name and logo", Done when names "a new
   firm"; H3 only tests sample-firm (ACTIVE), so the test does not prove the new-firm case. Under `JOURNEY_STRICT=1` (LR-125, strict
   journey runs) that console error fails any journey on a new firm with a logo.
   Fix (either; the smaller is fine): (a) return `logo: null` from `header()` while the firm is not ACTIVE/TRIAL, correct the comment,
   and add an H3 line on the new firm asserting no image and no console error, naming under Questions that a setting-up firm's logo
   appears once it is active; or (b) serve the logo to staff through a door that answers their own firm in any status. Add the
   new-firm logo case to the check either way.
2. **Important — a long firm name squeezes the Find box below 1280 px** (bug class: unbounded text in a fixed bar).
   `web/src/modules/platform/frame.tsx:128` passes the firm's name (no length bound) where the short key used to go;
   `components/frame.tsx:127` keeps that block `shrink-0`. Builder-reported at this SHA: `check_pf30s_find_box_browser` F12 (Find
   placeholder clipped). The builder says the next commit bounds it (`max-w-28`, `xl:max-w-xs`, title tip); I verify in round 2 (diff only).

## Nits (non-blocking)
* N1 `images.ts:69`: the new method was inserted under the old doc comment "The staff read's image part …", which now sits above
  `header()`'s own comment and no longer documents `links()`. Move it back above `links()`.
* N2 PR body "Checks and results" still carries the placeholder `RESULTS_PENDING` for the nearest suites; record J-5 (28/28 here) there.

## Pre-existing (not caused by this diff; for a later row)
* P1 At 375 px the header shows neither the firm's name (`components/frame.tsx:127` `hidden sm:block`) nor the person's name (the
  `data-staff-name` span is squeezed to 0 px wide by `max-w-[30%]` + `min-w-0`); same on main with the key. Screenshot taken on my copy.
* P2 Outside the header the email prefix is still shown as a name, e.g. My account → Profile "Name: ir3rev.mxcldam2" for a new firm's
  Owner (sign-up stores `email.split("@")[0]`). Not this row's scope; listed for the Lead (P-582, naming work left out).

## D1–D20 (one line each; D17 and D20 simulated only)
D1 ½ name and person met, logo not on a new firm (#1) · D2 1 read-only, own firm only · D3 1 reuses imageLink/readImage, roleLabel ·
D4 1 rules pure, tested pass and fail · D5 1 falls back to "Your firm"/role on error · D6 N/A · D7 N/A · D8 1 firm named, not keyed ·
D9 1 · D10 1 plain words ("Owner", "Case Officer") · D11 ½ silent logo failure (#1) · D12 1 screenshots 1024/1440 · D13 ½ axe 0,
375 px shows no names (P1) · D14 1 team header kept · D15 1 11 ms read · D16 ½ new-firm logo untested (#1) · D17 simulated ·
D18 N/A · D19 ½ #1 · D20 simulated.

## BIC scorecard (EXPERIENCE.md §6; header only, so most do not apply)
BIC-01–10, 12, 13, 15–17: N/A (no facts, questions, forms, review) · BIC-11 Met (no new button) · BIC-14 Met (logo decorative
`alt=""`, name written beside) · BIC-18 Partly (logo failure silent with a console error, #1) · BIC-19 Met, no internal id on the main
path now (the key is gone) · BIC-20 Met at 1024/1440 (keyboard reaches brand link, Find, bell, help, Sign out; axe 0).

## Questions for the tech lead
* Q1 (builder's 1): agree with showing the person's own role ("Case Officer") for a non-Owner stored as a prefix: "Owner" would be
  untrue. Keep it.
* Q2 (builder's 2): no breaker run needed: the read takes no parameter and returns only the session firm's name and a logo link that
  the public door already serves for active firms.
* Q3: left out and worth a row: P1 (375 px header names nothing) and P2 (email prefix as Name on Profile, Team and elsewhere).

Journey score: 8.5/10 (pass) (report: `screens/IR-3/journey-test-reviewer-2026-12-07.md`).

Reviewer: Changes 4d4be001c5dec6af39d79dbedcaa0402f6a49da1

## Round 2 (diff only, P-277: `git diff 4d4be001c5..23b2c7afdb`)

Reviewed commit `23b2c7afdbc76917742b6333e94715835f8b81a3`. Read only the four commits since round 1 (e9d5f8c469, 657ea0d95c,
1b931e43e8, 23b2c7afdb). Live on my own copy (:4598, `xr_studio_ir3rev2`, PLATFORM_IDENTITY=local, live AI off, US$0, no priced
button); stopped after (database and files removed).

**0 Important, 0 Nit, 1 Pre-existing.** Verdict: **Approve**.

### Round-1 findings
* **I1 fixed (root cause).** `api/src/platform/branding/images.ts:72-76`: `header()` now selects `status` and returns `logo: null`
  unless the firm is ACTIVE or TRIAL, the same rule as the image door's `publicFirm` (`images.ts:94`), so the page never asks
  for an image that answers 404. The comment now says so. New line `tests/check_ir3_header_browser.ts:115-123`: a PROVISIONING firm
  with a logo stored (PUT 200) shows no `[data-firm-logo]`, and no `/branding/logo` response is >= 400 and no console error. This
  line would fail without the fix (the 404 response is caught). My run: **19/19, exit 0**; the new line reads `{"up":200,"bad":[]}`, and H5
  shows the new firm's read `logo: null`, sample-firm's a link.
* **I2 fixed.** `web/src/components/frame.tsx:127-128`: the name block is `max-w-28` (112 px) below 1280 px and `xl:max-w-xs`
  (320 px) above, with `truncate` and the whole name in `title`. Measured on my copy with the F12 long staff name: the name block is
  112 px at 768/850/1024 and 165 px at 1280 for "Sample immigration firm". With an 82-character firm name put into the page, the block
  stays 112 px / 320 px and the Find placeholder clip does not change (6 px at 1024, 1280 and 1440, the same as with the short name).
* **N1 fixed** (`images.ts:78`: the "staff read's image part" comment is back above `links()`). **N2 done** (the PR body records
  pf13, pf6a, pf6, b148 and j_5 results, and pf30s with its failure).

### Pre-existing
* P3 `check_pf30s_find_box_browser.ts:355` F12 "the placeholder is not cut off" fails at 768/850/1024 px (30/30/6 px). This is
  not from this row (bug class: environment-dependent measurement). My run on this head: 95/98, the same three lines and numbers as the builder's. Cheap check
  of the builder's claim, on the same copy and page: I put main's header back in the DOM (title `sample-firm`, no `max-w-*`; the
  block is 83 px wide) and measured again: **30/30/6 px, the same**. The firm-name block does not set the Find box's width at these
  widths, so this PR neither causes nor worsens it. It likely comes from this container's fonts. The builder's Question 4 (watch
  it on CI; quarantine with evidence if CI fails it too) is the right next step.

### Questions for the tech lead
Round 1's Q1–Q3 still apply. P1 and P2 are now the builder's Question 3. P3 is the builder's Question 4.

Journey score: 8.5/10 (pass), from round 1 (`screens/IR-3/journey-test-reviewer-2026-12-07.md`). The round-2 diff does not
change any journey step. The one journey gap (a new firm's logo) is now covered by the check's H3 line.

Reviewer: Approve 23b2c7afdbc76917742b6333e94715835f8b81a3

## Round: pf21s list (IR-3 diff-only, `b318e6c5..eee6ea51`, asked by the tech lead, Lead 45)

0 Important, 1 Nit, 0 Pre-existing

Scope: `git diff b318e6c5a669b4cd1ccb0226cee49c05ef346626 eee6ea5119e883e40eba47a217ee579f033a9be7`, one line in
`prototype/studio/tests/check_pf21s_complaints_browser.ts:469`. I read the diff, ran no server and took the builder's run
(120/120 on a fresh copy built from eee6ea51) as the run of record.

* **The allowance is exact.** The new clause is `x !== "GET /api/platform/branding/header"`, a whole-string compare of method
  plus path. It is the same form as the frame's other four reads beside it. It is not a prefix or a regex: `GET .../branding/logo`,
  any other `branding/*` route and any non-GET method are still foreign and still fail the line. The comment names the reason
  (IR-3: the frame's firm name and logo read). This fixes the root cause of the queue failure: the new header read every staff page
  makes was not on this check's list. It does not hide a wrong call.
* **No other "pages call only" check needs the same change.** I grepped `tests/` and `tests/journeys/` for the frame's other reads
  (`tasks/badge`, `billing/hold`, `"GET /api/platform/banner`), for `foreign`/`calls.filter`, and for every `on("request"` recorder.
  pf21s is the only test that keeps a list of allowed reads. The others that record every `/api/` call (`check_pf6_staff_browser.ts:54`,
  `journeys/j_119.ts:81`) assert on named paths or on "GETs only" (`j_119.ts:150`), and a GET to `branding/header` passes both.
  The rest filter to one route or to writes. That matches the builder's search.
* **N1 (Nit, stale message, symptom-level).** `check_pf21s_complaints_browser.ts:470`: the `ok()` label still lists the frame's
  allowed reads (sign-in card, trial banner, Tasks count, platform banner, hold banner) but not the IR-3 header read. A future
  failure would print a list that is one read short. Fix: add "its firm name and logo read, IR-3" to the label. This does not block.

Earlier Importants: none were open at b318e6c5 (round 2 Approve on 23b2c7af, the Lead's Approve line on b318e6c5). Journey score
stays 8.5/10. This diff changes only a test, not a journey step.

Reviewer: Approve eee6ea5119e883e40eba47a217ee579f033a9be7

## Round: header hook (#5530 clash) (IR-3 diff-only, `70be03dd..458e4b53`)

0 Important, 0 Nit, 0 Pre-existing

Scope: `git diff 70be03dd41836e32d50d3dc1246d6fae82f2be40 458e4b53ec0bd8ffe9737e8c3bd46b213bd858c9`: `web/src/modules/platform/frame.tsx`
(imports and line 126) and the new `web/src/modules/platform/header-firm.ts`. I read the diff and #5530's diff to `frame.tsx` and
`session.ts`. I ran no server. I take the builder's runs on the local merge with #5530 as the run of record: typecheck PASS,
`check_ir3_header_browser.ts` 19/19, and pf30s 95/98 with only F12's known container clip failing.

* **Root cause, not symptom.** The batch broke because two PRs edited the same `./session` import line in `frame.tsx`. Each was
  right alone. The IR-3 read now has its own `staffApi` import in `header-firm.ts:5`. `frame.tsx:14` no longer needs `staffApi` for
  IR-3, so #5530's version of that line (`signOutStaff`, no `staffApi`) compiles with it. #5530's `session.ts` still exports
  `staffApi` (line 235 there), so the new file's import holds after the merge.
* **Behaviour is identical.** Same query key (`["pf","header-firm",token,firmId]`), same `retry: false`, same `staleTime: 60_000`,
  same `HeaderFirm.parse` of `GET /platform/branding/header`. The enabled condition changes from `!!who` to `!!who?.firmId`.
  `Me.firmId` is a required `z.string()` (`front-office/sales/contract.ts:17`), so the two are the same for every parsed `Me`. The
  only exception would be an empty firm id, which the server never issues. The consumers in `frame.tsx:129` still gate on `who`.
* **Placement is right.** The hook sits beside `header-identity.ts`, which keeps the pure words and logo helpers, and the hook is
  the I/O. `frame.tsx` keeps `firmWords` and `logoPath` and drops the unused `useQuery` and `HeaderFirm` imports. No other file
  imports either of them from `frame.tsx`.
* **Other #5530 clashes checked.** #5530's `frame.tsx` hunks are the import line (now disjoint from IR-3), `SignInCard`'s `again`,
  `useRestoringSession` and the sign-out body. None touches lines 123–129 that IR-3 changes, and git merges it without conflict.
  #5530 makes `useStaffToken()` return a session *handle* that stays the same through refreshes (`session.ts:192` there). The
  header query's `token` key part therefore does not change on each token refresh, so the header does not refetch or flicker
  back to "Your firm" every refresh. `password-sign-in.tsx` and `sales-frame.tsx` in #5530 do not touch the header.

Earlier Importants: none open (Approve on eee6ea51; 70be03dd adds only records). Journey score stays 8.5/10. No journey step
changes.

Verdict: Approve 458e4b53ec0bd8ffe9737e8c3bd46b213bd858c9

## Round (merge with #5530) (IR-3 diff-only, merge `851e41831c`, parents `0ff3dcc577` and `fe5f055399`)

0 Important, 0 Nit, 0 Pre-existing

Scope: `git show --remerge-diff 851e41831c` and `git diff 0ff3dcc577 851e41831c` restricted to IR-3's files. I ran no server. I
take the builder's runs on fresh copies built from `851e41831c` as the run of record: typecheck PASS, `check_ir3_header_browser.ts`
19/19, `check_pf21s_complaints_browser.ts` 120/120, and pf30s 95/98 with only F12's known container clip failing (pre-existing, P3).

* **The one hand resolution is right.** The remerge diff touches only `tests/check_pf21s_complaints_browser.ts:469`. The `foreign`
  filter keeps main's `GET /api/demo/status` (DEMO-MENU) and IR-3's `GET /api/platform/branding/header`, each once, and the comment
  names both. The `ok(...)` message is main's version. IR-3's side never named the branding read there either, so nothing is lost.
* **`frame.tsx` merged cleanly.** `git diff 0ff3dcc577 851e41831c` on IR-3's files changes only `web/src/modules/platform/frame.tsx`,
  and every hunk is #5530's or DEMO-MENU's: the `./session` import (`signOutStaff`, `useRestoringSession`), `useDemoOn`,
  `SignInCard`'s `again`, the restoring status and the sign-out body. IR-3's lines are intact: the imports at lines 27–28
  (`firmWords`, `logoPath`, `personWords`, `useHeaderFirm`), `useHeaderFirm(token, who?.firmId)` at line 131, and the `title`, `logo`
  and `data-staff-name` props at lines 134–135. `header-firm.ts`, `header-identity.ts`, `components/frame.tsx`,
  `api/src/platform/branding/*` and `check_ir3_header_browser.ts` are byte-identical to `0ff3dcc577`.

Earlier Importants: none open. Journey score stays 8.5/10. No journey step changes.

Verdict: Approve 851e41831c0121ab7484ac67893cdd2a67f699aa

## Round (records only, Lead 51 rename) (IR-3 diff-only, `851e41831c..d7c37cdb10`)

0 Important, 1 Nit, 0 Pre-existing

Scope: `git diff 851e41831c d7c37cdb10 --stat` touches three records files and no app, test or tool file:
`product/qa/reviews/claude-ir3-after-5530.pr-body.md` (new), `product/qa/reviews/claude-pensive-hypatia-uxkxm1.pr-body.md`
(the merge round's two lines and the Reviewer line) and this file (the merge round). The new body file is the old branch's body file
word for word except `Supersedes #5593` (line 3) and the records-only line (line 57); the title, plan, checks, questions, review
rounds and `Reviewer: Approve 851e41831c…` line all match the record. No journey step changes; journey score stays 8.5/10.

* **N1 (Nit, records accuracy).** `product/qa/reviews/claude-ir3-after-5530.pr-body.md:57` says Lead 51 moved the branch to its own
  body and comments files, naming `claude-ir3-after-5530.pr-comments.md`; no such file exists at `d7c37cdb10` (nor a
  `claude-pensive-hypatia-uxkxm1.pr-comments.md` to move). Fix: drop the comments file from that line, or add it if the Lead's move
  wants one. Does not block.

Earlier Importants: none open.

Verdict: Approve d7c37cdb103ab7ead4128004a8ca0e0c34eedce5

## Round (records only, before the opener's PR) (IR-3 diff-only, `851e41831c..e43d7ddca3`)

0 Important, 1 Nit, 0 Pre-existing

Scope: `git diff 851e41831c e43d7ddca3 --stat` touches four records files and no app, test or tool file:
`product/qa/reviews/claude-ir3-after-5530.pr-body.md`, `product/qa/reviews/claude-ir3-after-5530.pr-comments.md` (new, 33d5655a0e),
`product/qa/reviews/claude-pensive-hypatia-uxkxm1.pr-body.md` and this file. The newest commit (e43d7ddca3) adds one bullet at
`claude-ir3-after-5530.pr-body.md:59`: Lead 51 closed the hand-opened draft #5762 (one open PR per head branch), so the PR opener App
opens the PR from this file, and the staged review line is in the comments file. It matches the commit message and the records;
the closing of #5762 itself was not checked on GitHub from this copy. N1 of the previous round is fixed: the comments file now exists.
No journey step changes; journey score stays 8.5/10.

* **N2 (Nit, records accuracy).** `product/qa/reviews/claude-ir3-after-5530.pr-comments.md:5` stages `Reviewer: Approve d7c37cdb10…`,
  while the PR will open at e43d7ddca3. Fix: post this round's line (below) for the head the opener opens, not d7c37cdb10.
  Does not block.

Earlier Importants: none open.

Verdict: Approve e43d7ddca3c031254c1e13a22690daf435bd8b3e

## Round (new branch claude/ir3-header, Lead 52) (IR-3 diff-only, `git diff e91dc77dcd^ e91dc77dcd`)

0 Important, 2 Nit, 0 Pre-existing

Scope: `e91dc77dcd` is one commit whose parent is `origin/main` (`7990c28f76`). It changes 15 files: the 11 IR-3 app and test
files and 4 records files (`qa/reviews/claude-ir3-header.pr-body.md`, `qa/reviews/claude-ir3-header.pr-comments.md`,
`screens/IR-3/review.md`, `screens/IR-3/journey-test-reviewer-2026-12-07.md`). It changes nothing else. I ran no server. I take the
builder's runs on `e91dc77dcd` as the run of record: `typecheck.mjs` PASS, and `check_ir3_header_browser.ts` 19/19 on a fresh
isolated copy.

* **The code is the approved code.** All 11 IR-3 files are byte-identical (same blob) at `e91dc77dcd` and at `851e41831c`, the code
  head approved in the merge round. These are `api/src/platform/branding/images.ts`, `routes.ts`, `web/src/components/frame.tsx`,
  `web/src/modules/platform/frame.tsx`, `header-firm.ts`, `header-identity.ts`, `web/src/modules/front-office/sales/contract.ts`,
  `web/src/MODULE.rows/IR-3.md`, `tests/check_ir3_header_browser.ts`, `tests/check_pf21s_complaints_browser.ts` and
  `tests/journeys/j_5.ts`. On those files, the hunks of `git diff e91dc77dcd^ e91dc77dcd` match the hunks of
  `git diff origin/main...851e41831c` line for line, ignoring `@@` offsets and index lines (357 lines each). Main has not moved
  under any IR-3 file. pf21s line 469 still keeps both `GET /api/demo/status` and `GET /api/platform/branding/header`.
* **The records are carried over correctly.** `journey-test-reviewer-2026-12-07.md` is identical to its copy at `851e41831c`.
  `review.md` adds only the earlier rounds. The body file has `Supersedes #5593` at line 3 and the new-branch bullet at line 59
  (Lead 51 closed #5762, the push guard refused `claude/ir3-after-5530`, and Lead 52 moved the work to `claude/ir3-header` as one
  commit on origin/main whose code matches 851e41831c). Its title, plan, checks, questions and rounds match the record.
* **N3 (Nit, records accuracy).** `product/qa/reviews/claude-ir3-header.pr-comments.md:1` still says "branch
  claude/ir3-after-5530", and line 5 stages `Reviewer: Approve e43d7ddca3…`, a commit that is not on this branch. Fix: name
  `claude/ir3-header`, and stage this round's line (below) for the head the opener opens. Same class as N2. Does not block.
* **N4 (Nit, records accuracy).** `product/qa/reviews/claude-ir3-header.pr-body.md:61` reads `Reviewer: Approve 851e41831c…`,
  which is the approved code head but not this PR's commit. Fix: name `e91dc77dcd9a151cad0ea1a6399d64bf91e20f9d`, or say that
  851e41831c is the code head approved earlier. Does not block.

Earlier Importants: none open. Journey score stays 8.5/10. No journey step changes.

Verdict: Approve e91dc77dcd9a151cad0ea1a6399d64bf91e20f9d
