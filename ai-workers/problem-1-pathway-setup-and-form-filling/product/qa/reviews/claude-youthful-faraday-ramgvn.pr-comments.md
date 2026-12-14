<!-- ADOPT-04 (branch claude/youthful-faraday-ramgvn, PR #6866): steps for the Lead or the Founder desk. A lane's ready, label and PATCH are refused by hook P-911, so they are staged here. -->

1. The reviewer approved the code at 921227048693ca8713695080b8d93c54cbf63f06 (round 3) again at 1429f4c667532bbec841903d22864322db40c2c0 (round 5: the split check's condition waits, LR-151), and at b21472b4547fde19d146b7555fe45b7fd6793770 (round 4, delta: the one-line CI `types` fix in tests/check_adopt04_chunks.ts:79; typecheck PASS, chunk check exit 0 with the same counts; see product/screens/ADOPT-04/review.md "Round 4"). Every later commit is records only. Check that `git diff 1429f4c667532bbec841903d22864322db40c2c0..<PR head> --stat` shows only `product/screens/ADOPT-04/review.md` and this file. Then post, with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>
Lead read the diff: <the PR's full head SHA>  (reviewer-gate: the PR touches the Lead-read path modules/client-money/routes.tsx)

2. Then: ready, label `review: approved`.
3. PR body: add the lane's counts from the comments "Counts on c5f66741" (issuecomment-7677232753) and "Counts on 92122704" (issuecomment-7677550534). Add "R2-1: accepted by the tech lead, follow-up ADOPT-04b (#6907)". Add "Question for the tech lead: split `SignInCard` out of `platform/frame.tsx` so /sign-in/callback is public again (follow-up)".

## Staged 14 Dec (rounds 6 and 7, as the tech lead asked on #6866, issuecomment-7687033674)

Round 6 approved 019652b8 (the hold-banner check wait). Round 7 approved 7067dc67: `move()` in `components/workspace.tsx` uses the transition only for a move to another page (a same-page query or hash change is immediate, CI parts (8) pf117), and the PF-6f race waits for the first post (CI parts (1)). Both are in product/screens/ADOPT-04/review.md. Every later commit is records only: `git diff 7067dc670c504bb5a18cc86868dfb4e0f08a7cd5..<PR head> --stat` shows only review.md and this file.

Reviewer: Approve 7067dc670c504bb5a18cc86868dfb4e0f08a7cd5

The Lead-read line needs a re-read: 7067dc67 changes app code (`components/workspace.tsx`, 5 lines in `move()`) since the tech lead's read of 019652b8.

## Staged 14 Dec, round 8 (replaces the round-7 line above)

Round 8 approved 2426eba1: `focusBack()` in `modules/platform/terms/terms-gate.tsx` waits (at most 10 s) for the page's heading when the page underneath is still loading (CI parts (21), check_pf5t DW7). Mutation proven: the old code fails DW7 with the account chunk held. Every later commit is records only: `git diff 2426eba19600c8f11287d9e42222858e137de76f..<PR head> --stat` shows only review.md and this file.

Reviewer: Approve 2426eba19600c8f11287d9e42222858e137de76f

Lead-read: app code changed since the read of 019652b8 in `components/workspace.tsx` (7067dc67) and `modules/platform/terms/terms-gate.tsx` (2426eba1). Reviewer's pre-existing note: check_pf5t can crash at line 167 ("Show more" not visible after publish()) about 2 runs in 6 locally, with or without 2426eba1; a test race, not this change.

## Staged 14 Dec, round 10 (fresh reviewer, diff only 2426eba1..0308ddae, as the tech lead asked on #6866 at 12:5x IST; replaces the round-8 line above)

The range was widened from 2426eba1..a4a5bd4715 to the head 0308ddae, because the old-account session pushed 260ac555, 4d87a436 (app code: `components/frame.tsx` `pick()`) and 0308ddae after the Lead's answer. Verdict: **Block**, 3 Important and 1 Nit, details in product/screens/ADOPT-04/review.md "Round 10". The sub-range to a4a5bd47 alone is also a Block (finding 1).

Reviewer: Block 0308ddaedd427cdcb71433e9f0a034f7e7071d1b

Fixes waiting for the tech lead's go (nothing is pushed until #7053 merges): (1) put back QA-815's Undo wait in tests/check_w1_structure_browser.cjs:213, which the a4a5bd47 hand merge dropped; (2) add the `i` flag to the address test in frame.tsx:210; (3) a held-chunk pick row and an upper-case address row in tests/check_adopt04_split_browser.ts that fail without the fix; Nit: "Open a case" visible in the bk4a step at :71.

## Staged 14 Dec, round 11 (fresh reviewer, diff only 0308ddae..583c39cd, as the tech lead asked at 13:2x IST; replaces the round-10 Block above)

Round 11 approves 583c39cd, with 0 Important, 1 Nit and 0 Pre-existing; see product/screens/ADOPT-04/review.md "Round 11". All four round-10 findings are fixed. Both new picker rows were proved by mutation: the old line gives 60/61, and so does a missing `i` flag. Every later commit is records only: `git diff 583c39cd479a1e1cafc9ee71baa58960f5745dac..<PR head> --stat` shows only review.md and this file. The optional Nit (split check line 135: also require `frameHeld === "studio"`) is left as a follow-up, so the approved head does not move.

Reviewer: Approve 583c39cd479a1e1cafc9ee71baa58960f5745dac

Lead-read: app code changed since the read of 019652b8: `components/workspace.tsx` (7067dc67), `modules/platform/terms/terms-gate.tsx` (2426eba1), `components/frame.tsx` `pick()` (4d87a436 + 583c39cd).

## Staged 14 Dec, round 12 (fresh reviewer, diff only 583c39cd..78157cf0; replaces the round-11 line above)

Round 12 approves 78157cf0 (0 Important, 0 Nit, 1 Pre-existing), as recorded in product/screens/ADOPT-04/review.md under "Round 12".
- It covers the CI fixes on f7906069. `gates`: the unused `area` prop is removed from PersonPicker and its 4 callers. `parts (18)`: pf18ns waits for the licence page to draw before it opens the bell; a probe proves this (29/29 with the wait, 18 steps without it, the CI stop). `fast`: main is merged and now holds #7053.
- The Pre-existing finding is a top-bar panel opened during a page load closing when the page arrives. It is from the R2-1 family, so it belongs with ADOPT-04b (#6907), with a browser row that fails today.
- Every later commit is records only: `git diff 78157cf019960202a51432c98f6b2f6386462235..<PR head> --stat` shows only review.md and this file.

Reviewer: Approve 78157cf019960202a51432c98f6b2f6386462235

Lead-read: since the read of 019652b8, app code has changed in `components/workspace.tsx` (7067dc67), `modules/platform/terms/terms-gate.tsx` (2426eba1), `components/frame.tsx` (4d87a436, 583c39cd, 78157cf0), and `App.tsx`, `runtime/cases.tsx` and `runtime/clients.tsx` (78157cf0: the picker's prop removed).

## After round 12: CI fixes on 8f7717a4 (tests only, dc6eab4d)

- `fast` and `parts (16)`: check_bk4a.ts BK-4a (2) still looked for the removed `area` prop; it now looks for `<PersonPicker />` in App.tsx and runtime/cases.tsx (22/22).
- `parts (2)`: in check_pf5t_terms_browser.ts, a banner or terms read from the move to Settings > Terms was still in flight when the test published, met the 428 first and hid Show more. The test now waits for the reads asked so far to answer before it publishes. It failed every time locally before the fix, and passed 35/35 twice after.
- No app code changed after 78157cf0: `git diff 78157cf019960202a51432c98f6b2f6386462235..<PR head> --stat` shows these two tests, review.md and this file. The tech lead decides whether the round-12 Approve stands or a fresh reviewer is needed for the two test changes.

## Round 13 (diff only 78157cf0..a06d552a): Approve a06d552a, 0 Important, 2 Nit (follow-ups)

Reviewer: Approve a06d552a161db835423bb0daf6075e64adf95c0f

## Round 14 (diff only, the main merge 73e2d1a0: #6805's CP1-PORTAL-Q route kept as a lazy page)

- Round 14 approves the merge: 0 Important, 0 Nit, 0 Pre-existing. The questions route keeps #6805's gate title, page and props, in main's route order.
- The other six files both sides changed merged without overlap.
- Checks: chunk check PASS (portal 719.0 kB, 223.7 kB gzip) and typecheck 15 known, 0 new. Locally, check_cp1_portal_q_browser passed 18/18, check_cp1_portal_q 39/39 and split 61/61.
- The one commit after 73e2d1a0 holds records only (review.md and this file).

Reviewer: Approve 73e2d1a0ea3445131c7a5bdb3989f29595d1b55a
