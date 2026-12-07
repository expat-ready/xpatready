Title: screens: IR-3 — the staff header names the firm (name and logo) and the person, never the firm key or an email prefix

Supersedes #5593

**IR-3 (investor-ready audit 7 Dec, section 5, draft PR #5503; Lead 44 via the founder desk; second track).** The row is not yet in BACKLOG on main; the brief's text is the row: "Header shows the firm's name and logo and the person's name (screens; platform shell). Never the firm key or an email prefix; fall back to 'Owner'."

## Explainer
What changed: every firm-staff page's header (the platform frame) used to show the firm key (`sample-firm`, `maple-pathways-1a2b3c4d`) as its title and the person's stored name, which for a new firm's Owner is their email's prefix (sign-up stores `pending.email.split("@")[0]`). Now the header shows the firm's name as typed at sign-up, its logo beside it when the firm has one, and the person's name; a stored name that is only an email prefix, an email or the firm key is never shown, and the header reads the person's role instead ("Owner" for an Owner).
Why: a person sees their firm by its name, not by an internal key, and never their own address cut in half (investor-ready audit, IR-3).
What could break: the header of every firm-staff page (the title and the name next to Sign out). Content, Cases and the Console headers are unchanged (their Frame gets no `logo`).

## Plan
1. A staff read of the person's own firm's name and logo (the logo link only while the image door serves the firm, ACTIVE or TRIAL; else null, review r1 I1): `GET /api/platform/branding/header` (any signed-in staff member, `@AnyStaff`, `@HoldOpen`, the firm is the session's). The open door `GET /api/public/firms/:key/branding` cannot serve: it answers only an ACTIVE or TRIAL firm, and a new firm stays PROVISIONING until billing confirms it.
2. Pure rules in `web/src/modules/platform/header-identity.ts`: `firmWords` (the name; "Your firm" until known or if it is only the key) and `personWords` (the display name unless blank, an email, the email's prefix or the firm key; then the role's word, Owner first; "Owner" with no role).
3. `PlatformFrame` uses them; `Frame` gets an optional `logo` (decorative `alt=""`, since the name is written beside it; hidden if it does not load). `Me` parses the `email` `/api/platform/me` already sends (optional field).
4. J-5 W1 step 4 expected the header to equal the stored name, which for an invitee with no typed name is the email prefix: it now expects that person's role ("Case Officer").

## Done when; stop after 3 tries on any failing step
* `tests/check_ir3_header_browser.ts` passes on a fresh isolated copy (`PLATFORM_IDENTITY=local`): H1 a **new firm** signed up through the pages shows its name, never its key, and its Owner (stored as the email prefix) reads "Owner"; H2 **sample-firm** shows "Sample immigration firm", never `sample-firm`, and the Owner's stored name; H3 a logo shows beside the name, none without one; H4 the pure rules, each a pass and a fail; H5 the read answers any staff member's own firm and refuses no session (401).
* Mutation: personWords' email-prefix rule removed -> tests/check_ir3_header_browser.ts fails (H4 "a name that is the email's prefix reads 'Owner'" and the Case Officer line: 16/18, run on bf4ee941f0 with the rule removed, file restored).

## Checks and results
* `check_ir3_header_browser.ts` on a fresh isolated copy built from 657ea0d95c: **19/19, exit 0** (round 1's 18 plus the still-setting-up firm's logo line).
* Nearest suites, each on its own fresh isolated copy (`PLATFORM_IDENTITY=local`) built from e9d5f8c4 or later: `check_pf13_branding_browser.ts` exit 0, `check_pf6a_frame_browser.ts` exit 0, `journeys/j_5.ts` exit 0 (28/28; the reviewer's own run 28/28 too); on the first copy `check_pf6_staff_browser.ts` exit 0 and `check_b148_words.ts` exit 0.
* `check_pf30s_find_box_browser.ts` exit 1, 95/98: F12 "the placeholder is not cut off" at 768, 850 and 1024 px (30, 30, 6 px). **Pre-existing, not from this row:** the same three lines fail with the same numbers on a copy built with main's own `components/frame.tsx` and `modules/platform/frame.tsx` (this container; it injects a long staff name, not a firm name). Likely this container's fonts; the PR's GitHub check runs it on CI's machines. Still, the firm's name now gives way below 1280 px (`max-w-28`, `xl:max-w-xs`, whole in its tip), review r1 I2.
* `tsc -p web/tsconfig.json --noEmit` exit 0; `tsc -p api/tsconfig.check.json` shows no error in a changed file (its errors are in untouched tests on main: check_c18, check_c69, check_cost_check, check_vv_checklist).
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 at base, 413 now.
* `run-suites.sh --changed` selected 514 suites (the branding API is read by every browser suite's route map), so per `/next` §4 only the touched files' suites ran here; the PR's GitHub check runs the rest.
* Walk at 1440 px: sign up a new firm → confirm → sign in → the header reads "Maple Pathways …" and "Owner"; sample-firm's Owner → "Sample immigration firm" and "Representative (Sample)"; with a logo set, the logo beside the name (screenshots in `screens/IR-3/screenshots/`, git-ignored, on this copy for the reviewer).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("header" firm name, "email prefix", firmKey in the header), open PRs (IR-2 #5580 and IR-6 #5579 are other rows; none touches the platform frame's header), main's code (`PlatformFrame` title `who.firmKey`; no other header rule) and qa/BUGS.md; none.
Docs read: none (no new library API: React state, TanStack Query `useQuery` and NestJS decorators as already used in these files)
Module card: `web/src/MODULE.rows/IR-3.md` (entry points and the test).
Touches nothing in the brief's excluded paths: no identity, person-link, case-firm-door, prisma, migration, deploy, pf120, billing or Stripe file is edited (`HoldOpen` is imported from `platform/billing/routes.ts`, unchanged).

On the demo: sign in as any firm staff member (http://localhost:4400/account): the header names the firm, not its key, and a new firm's Owner reads "Owner".
Cost: US$0 (live AI off; no priced button pressed: the sign-up is the free trial on the local stand-ins). Context share: about 35%.

## Questions for the tech lead
1. **Fallback for a non-Owner stored as an email prefix** (an invitee with no name typed): the brief says fall back to "Owner". Showing "Owner" for a Case Officer would be untrue, so this build shows their own role ("Case Officer"), and "Owner" for an Owner or a person with no role. Recommended: keep this; say if "Owner" for everyone is wanted.
2. **New route:** `GET /api/platform/branding/header` is open to every staff member of the firm (the same name and logo link any client page reads from the open door). Not a new permission on firm data, so no breaker run; say if you want one.
3. **Two follow-up rows** from review r1: P1, at 375 px the header shows neither the firm's nor the person's name (main the same); P2, the email prefix is still the stored name on Profile and elsewhere (a stored-name fix needs signup.ts and identity, outside this row's touch list). Recommended: two rows, screens.
4. **pf30s F12** fails on main in this container (see Checks); recommended: watch it on CI, quarantine with evidence if it fails there too.

## Review rounds
* Round 1 (screen-reviewer, Opus, on 4d4be001c5dec6af39d79dbedcaa0402f6a49da1): **Changes**, journey score 8.5/10; `screens/IR-3/review.md`. I1 (a new firm's logo link answered 404) fixed in 657ea0d95c: no link while the firm is not ACTIVE or TRIAL, plus H3's new-firm line (no image, no 404, no console error). I2 (a long firm name squeezes Find) fixed in e9d5f8c46963. N1 (comment order) fixed in 657ea0d95c. N2 (results) done here. P1 (375 px shows neither name; main the same) and P2 (the email prefix as the name on Profile) are pre-existing: each wants its own backlog row (Question 3).


* Round 2 (diff only, 4d4be001c5..23b2c7afdb, Opus): **Approve**, 0 Important, 0 Nit; I1, I2, N1, N2 confirmed fixed; check_ir3 19/19 on the reviewer's own copy; the pf30s F12 clip confirmed pre-existing (same 30/30/6 px with main's header put back on the same page), P3.
* The commit after 23b2c7afdb is records only (this body file and `screens/IR-3/review.md`'s Round 2 section).
* Types fix (b318e6c5a6, one import line with `.ts`): the Lead read the diff and posted Approve on b318e6c5a6 (no round 3).
* Merge-queue batch run 47737137531 (shard 2): `check_pf21s_complaints_browser.ts` refused the frame's new read (`["GET /api/platform/branding/header"]`). Fixed in eee6ea5119: the exact read added to that check's allowed frame reads (line 469); the check 120/120 on a fresh isolated copy built from eee6ea5119. Only pf21s keeps such a list (builder's and reviewer's searches). Diff-only round (Opus, b318e6c5..eee6ea51): **Approve**, 0 Important, 1 Nit (the check's failure label does not name the new read; left, no push for a Nit).
* The commit after eee6ea5119 is records only (this body file and `screens/IR-3/review.md`).
* Merge-queue batch run 47749634357 (#5593 with #5530, PF-4br part 2) failed `types`: `web/src/modules/platform/frame.tsx(127): TS2304: Cannot find name 'staffApi'`. #5530 replaces `staffApi` with `signOutStaff` on frame.tsx's shared `./session` import line; IR-3's header read used `staffApi` there. Each compiles alone, merged they do not; the batch's IR-3 and shard failures followed from the broken build. Fixed in 458e4b53ec: the header read moved to `web/src/modules/platform/header-firm.ts` (`useHeaderFirm`, its own `staffApi` import; same query). On a local merge of 458e4b53ec with #5530's head (no conflict): `typecheck.mjs` PASS (no new type errors); `check_ir3_header_browser.ts` 19/19 on an isolated copy; `check_pf30s_find_box_browser.ts` 95/98, only F12's known container clip (P3), F10 passes. Diff-only round (Opus, 70be03dd..458e4b53): **Approve**, 0 Important, 0 Nit.
* The commit after 458e4b53ec is records only (this body file and `screens/IR-3/review.md`).
* Merge of main after #5530 landed (Lead 45 and Lead 46, on `claude/ir3-after-5530`): 851e41831c. One conflict, `tests/check_pf21s_complaints_browser.ts` line 469 (main added the frame's `GET /api/demo/status`, IR-3 `GET /api/platform/branding/header`): both kept. `frame.tsx` merged clean (#5530's `./session` import; IR-3's read stays in `header-firm.ts`, so `staffApi` is not needed on that line). On fresh isolated copies built from 851e41831c: `typecheck.mjs` PASS (no new type errors, after `prisma generate`); `check_ir3_header_browser.ts` 19/19; `check_pf21s_complaints_browser.ts` 120/120; `check_pf30s_find_box_browser.ts` 95/98, only F12's known container clip (30/30/6 px, P3), every F10 line passes including 768 px. Diff-only round (Opus, `--remerge-diff` of 851e41831c): **Approve**, 0 Important, 0 Nit.
* The commits after 851e41831c are records only (this body file, `screens/IR-3/review.md`, and Lead 51's move to this branch's own body and comments files: `claude-ir3-after-5530.pr-body.md`, `claude-ir3-after-5530.pr-comments.md`, now `claude-ir3-header.*`).

* Lead 51 closed the hand-opened draft #5762 on `claude/ir3-after-5530`; the push guard then refused that branch (P-611, G-4 (1): its PR closed). Lead 52: the work moves to `claude/ir3-header`, a new branch from origin/main with IR-3's whole change in one commit (the tree of `claude/ir3-after-5530` at 673d572d8d, its code identical to the approved 851e41831c, merged on today's main). The PR opener App opens this PR from this file; the staged review line is in `claude-ir3-header.pr-comments.md`.

Approved code head before the move: 851e41831c0121ab7484ac67893cdd2a67f699aa; the review line for this PR is in `claude-ir3-header.pr-comments.md` (Reviewer: Approve e91dc77dcd9a151cad0ea1a6399d64bf91e20f9d).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouueKvXJ8KQi2LtTD9
