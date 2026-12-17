# Review, round 1: claude/awesome-tesla-t6fdy3 (MINOR-BATCH-K, bulk Minor lane K, navigation and links)

Head reviewed: f4ecdc6d316013843f3c532867c02e0fa1343f4e · base origin/main 9787a65dd2 · diff `git diff 9787a65dd2..f4ecdc6d31` (9 files).
Not risky under REVIEW.md §5 (no money, permissions, schema, migration, CI or merge rules), but finding 1 changes what clients of a firm on hold can reach.

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts` (from prototype/): 15/15.
* Isolated copy `revk` on :4483 (started and stopped in one command): `GET /api/public/firms/sample-firm/branding` answers 200 while the firm is ACTIVE, and **404 once its status is PAYMENT_HOLD**.
* Code read: `api/src/platform/client-identity/sign-in.ts:88,93`, `service.ts:71,75`, `activation.ts:71`, `firm-allows.ts:6`, `portal/states.tsx:46-63`, `components/not-found-page.tsx`, `components/workspace.tsx:231-246`.

## Findings

### 1. Important: the whole portal of a firm on hold, or a closed firm, turns into "Page not found"
Bug class: over-broad inference (a 404 is read as "no such firm"). Status: covers the symptom only.
* `web/src/modules/front-office/booking-public/not-available.ts:11` treats any 404 from the public branding read as `missing`.
  `api/src/platform/branding/images.ts:94` answers that 404 for **every firm that is not ACTIVE or TRIAL**: PROVISIONING, PAYMENT_HOLD, SECURITY_LOCK, ABANDONED and DELETED. The probe above shows it for PAYMENT_HOLD.
* `web/src/modules/portal/frame.tsx:30` puts `missing` ahead of everything else, including a firm already known from `/me`. Then `frame.tsx:62` draws `<NotFoundPage/>` in place of the page. Every portal page goes through this frame: Sign in, Forgot password, Reset, Set up (activate) and the signed-in gate (`states.tsx:54-63`).
* What happens to a client:
  * **Firm on PAYMENT_HOLD, SECURITY_LOCK, PROVISIONING or ABANDONED.** The server still lets its clients in: sign-in refuses only DELETED (`sign-in.ts:88,93`, `service.ts:71`), and `firmAllows` always returns true (`firm-allows.ts:6`). On main these clients sign in and use their portal with no brand. With this PR they get "Page not found. It may have moved, or the link may be old." on Sign in, on Set up from their invitation email, and on Home while already signed in. That is a dead end, the kind of bug this lane exists to remove.
  * **DELETED firm.** BR-6 (the portal's session states, `states.tsx:3`: "a closed firm → a full page in the server's words") said "Portal closed. This firm's portal is closed. Sign-in is no longer possible." That page is now replaced by "Page not found".
* The PR body's "What could break" (1) says a suspended firm's "sign-in would be refused anyway". The code above shows that is not true, so the risk was missed.
* Nothing tests this. `check_minor_batch_k.ts:30-31` checks `brandMissing` only against status codes, never against firm states.
* Fix. Pick one:
  * (a) Show Page not found only when no firm has the key. For example, `publicFirm` (`images.ts:91-94`) could answer the "no firm" 404 with its own problem `code` (say `FIRM_UNKNOWN`), with `brandMissing` checking that code. A firm in any other state keeps today's unbranded portal, and BR-6's closed-firm words stay. A distinct code tells anyone whether a firm key exists. Firm keys are already public in booking and portal addresses, but that is the tech lead's call: see the question below.
  * (b) Leave the portal half of QA-1347 out of this PR and ship the booking half, which is sound.

  Whichever you pick, add a failing-first line: a PAYMENT_HOLD firm's portal Sign in still draws its form, and a DELETED firm's signed-in gate still shows "Portal closed".

### 2. Nit: the three "main" lines prove nothing
Bug class: the test proves nothing. Lines `tests/check_minor_batch_k.ts:25`, `:34` and `:56-57` test a string or lambda written inside the test, not main's code. For example, `mainGuard = () => false` followed by `mainGuard(...) === false` is always true. These lines pass on any branch and are not fail-before evidence. The real proof is the WIRED lines (5 of 15 fail with main's screen files, the Mutation line) and qa's replays.
Fix: drop the three lines, or rename them "note:" so the 15/15 count does not suggest more proof than it gives.

## The questions the brief asked
* **Does the link guard break anything legitimate?** I found nothing (`link-clicks.ts:8-21`):
  * Keyboard Enter has detail 0 and passes through.
  * Middle-click and the workspace's background-tab open use `auxclick` (`workspace.tsx:231,244`), which the guard does not hear. Ctrl-click has detail 1.
  * Triple-click text selection happens on mousedown and is not undone by preventDefault on `click`.
  * `dblclick` events still fire, and no `onDoubleClick` exists in `web/src`.
  * A link that opens a dialog opens it once on a double click, which is the point of EXPERIENCE §2.10.
  * Registration order holds: the guard is added when `main.tsx` is evaluated, before the workspace's own capture listener. It sits at the document, ahead of React's listener on the root. So `stopImmediatePropagation` stops both.
  * Root cause: fixed for links. A double click on a button that swaps into a link is out of scope.
* **Is Page not found right for a suspended firm's portal?** No. See finding 1.
* **Hook order in PortalFrame and useFrameBrand:** correct. Both early returns (`frame.tsx:30`, `:62`) come after every hook (`useState`/`useEffect` in useFrameBrand; `useEffect` and `useFavicon` in PortalFrame).
* **Booking 404 link to "/":** acceptable. It is the same way on as the app's own NotFoundPage for a signed-out visitor (`not-found-page.tsx:24`), and no firm-own domain exists in the routes. The why-line ("Ask the firm for its booking link") is the useful part. Booking half: root cause fixed.
* **Are the checks' "main" lines honest?** Partly. See finding 2. The PR body's Mutation line is honest: it is the WIRED lines that fail on main.

## Journey test (reviewer role): 6.5/10. Fail: below 8, and one criterion is 0
This score is limited and comes from code reading plus the API probe on the isolated copy. I did not walk it in a browser: the brief says this is not a new screen and limits me to this one file. Journeys:
* J1: a visitor opens `/book/no-such-firm`.
* J2: a visitor opens `/portal/no-such-firm/sign-in`.
* J3: a client of a firm on PAYMENT_HOLD signs in from the portal link.
* J4: a client double-clicks "Leads" on Home (qa's probe; the builder reports 4/4).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 0 | J3: the client cannot reach Sign in at all (finding 1). |
| Next step obvious | 1 | J1 now offers a why-line and "Go to the home page". |
| Plain words | 1 | "The link may be old or mistyped. Ask the firm for its booking link." |
| Feedback and state | ½ | A closed firm's "Portal closed" state is lost (finding 1). |
| Correct data | 1 | No data written; the reads are unchanged. |
| Error recovery | ½ | J2 is good; J3 is a dead end. |
| Accessibility and screen sizes | ½ | Untested. The link has `min-h-11`, and NotFoundPage is the existing accessible page. |
| Speed | 1 | No extra request; the read was already made. |
| Visual quality | ½ | Untested in a browser. |
| Trust and sources | ½ | Not applicable beyond "no firm shown"; given a neutral score. |

I could not test a real screen reader or a browser walk at 400, 1024 and 1440 px.

## Questions (left-out work, P-582)
* Question for the tech lead: for fix 1(a), may the open branding read tell "no firm has this key" apart from "the firm exists but is not public"? That lets anyone check whether a firm key exists. Keys already appear in public booking and portal addresses.
* The builder's own question stands: 2 rows instead of the brief's 10 to 15. Seven rows are waiting on #6103, #7443, #7355, #7484 and #7485.

**Verdict: Block** (Changes under REVIEW.md: one open Important with a clear fix). To fix: finding 1.

Reviewer: Changes f4ecdc6d316013843f3c532867c02e0fa1343f4e

# Review, round 2 (diff only, P-277): claude/awesome-tesla-t6fdy3

Head reviewed: 07b01d889c17f59f5ff3a491324668e73f2bd57e · diff `git diff f4ecdc6d31..07b01d889c` (7 files, one of them this review file) · PR body "Review round 1" section.

**0 Important, 1 Nit, 0 Pre-existing** (new in this round; finding numbers continue from round 1)

## What I ran
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts` (from prototype/): 8/8.
* The Mutation line, in a throwaway git worktree of 07b01d889c (in the scratchpad, removed afterwards) with main 9787a65dd2's `main.tsx` and `booking-public/frame.tsx` put back: 5/8. The 3 failing lines are QA-1347 WIRED, QA-1347 fail side and QA-1291 WIRED, as the body says.
* `git diff origin/main 07b01d889c` on `booking-public/brand.tsx`, `portal/frame.tsx` and `tests/qa/check_stray_addresses_1216.cjs`: empty. All three are byte-for-byte main's content.
* `grep brandMissing|drawn.missing|open.missing` over `web/src` and `tests`: no remaining use. I did not start an app copy: the diff only takes code back and edits the check and the body.

## Earlier findings
* **Finding 1 (Important, every 404 of the open branding read taken as "no such firm"): resolved by option (b).** `portal/frame.tsx` no longer imports `NotFoundPage`, the `missing` field and both early returns are gone, and `usePublicBrand` no longer returns `missing`. A firm on PAYMENT_HOLD, SECURITY_LOCK, PROVISIONING or ABANDONED keeps its unbranded portal as on main. A DELETED firm keeps BR-6's "Portal closed". `brandMissing` and its doc comment are removed from `not-available.ts`. Nothing is left over: no stale import, type field or comment. The header comment of `not-available.ts:1-2` now says "part (a)" and "booking pages". QA-1347 is back in `NO_ROW_YET` (`check_stray_addresses_1216.cjs:126`, main's line). On a fix PR: the booking half fixes the root cause. The portal half is not claimed.
* **Finding 2 (Nit, self-testing "main" lines): fixed.** The three lines are gone. The header (`check_minor_batch_k.ts:1-5`) now points to the Mutation line for the main side, and my run above confirms it.

## Is the body honest about QA-1347?
Yes.
* The title says "QA-1347's booking part".
* The Explainer says part (b) is not in this PR.
* The Touches line names only the files still changed, and says which three were taken back and why.
* The "Kept" map line marks the portal part as "left after review".
* "What could break" (1) drops the wrong claim that sign-in "would be refused anyway".
* Done when now limits the stray check to `STRAY_ONLY="/book"` and says QA-1347 stays in NO_ROW_YET until part (b) is ruled and fixed.
* The Mutation line (5/8, two files) matches my run.
* The Checks entry for the stray run says it was made on round 0's head. The booking files (`booking-public/frame.tsx`, the two strings in `not-available.ts`) are unchanged since that run, so the result still stands for part (a).
* The tech-lead question on part (b) is a fair copy of round 1's question, and its recommendation (a distinct problem code for an unknown key only, plus checks that a firm on hold still shows Sign in) matches fix 1(a).

## Findings

### 3. Nit: one Done when result is still a placeholder
Bug class: the evidence is not complete. `claude-awesome-tesla-t6fdy3.pr-body.md:51` still reads "`run-suites.sh --only` for the touched areas: (on the head after round 1, filled in below)". Done when (`:40`) asks for that run to exit 0.
Fix: run it on 07b01d889c (or the final head) and record its result before the PR leaves draft. The `pr-suites` check gates the merge anyway, so this does not block.

## Journey test (reviewer role): 7.5/10
Limited, as in round 1: based on code reading and the check runs, with no browser walk. Same journeys J1 to J4.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J3: a client of a firm on hold reaches Sign in again (main's behaviour). J1 and J4 are fixed. |
| Next step obvious | 1 | J1 has a why-line and "Go to the home page". |
| Plain words | 1 | Unchanged from round 1. |
| Feedback and state | ½ | J2: `/portal/<no such firm>` still draws a Sign in form with no firm. This is QA-1347 part (b), now openly left out, and main behaves the same. |
| Correct data | 1 | No writes. |
| Error recovery | ½ | J2 as above. J3 is no longer a dead end. |
| Accessibility and screen sizes | ½ | Not tested in a browser. |
| Speed | 1 | No extra request. |
| Visual quality | ½ | Not tested in a browser. |
| Trust and sources | ½ | Neutral, as in round 1. |

None of the deductions come from this diff. They come from the browser walk I did not do and from part (b), which the PR no longer claims.

## Questions
* Round 1's question for the tech lead (fix 1(a), whether the open read may say a firm key does not exist) is now the PR body's QA-1347 part (b) question. Asked once; I will not repeat it.

**Verdict: Approve** (no open Important; Nit 3 should be filled in before the draft leaves the queue hold).

Reviewer: Approve 07b01d889c17f59f5ff3a491324668e73f2bd57e
