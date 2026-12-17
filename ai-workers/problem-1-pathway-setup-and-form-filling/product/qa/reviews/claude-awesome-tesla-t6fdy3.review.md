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

# Fresh reviewer (whole head 3199aa8716)

Head reviewed: 3199aa8716e00362fa1089c0b5ac543f8a316459 · base origin/main 9787a65dd2 · whole diff `git diff 9787a65dd2..3199aa8716` (9 files; 6 code and test files, 3 records). REVIEW.md §6: this reviewer had no earlier round on this PR. I formed my view before reading rounds 1 and 2 above. Not risky under §5 (no money, permissions, sign-in, schema, migration, CI or merge rules).

**1 Important, 0 Nit, 0 Pre-existing** (finding numbers continue from round 2)

## What I ran
* `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts` (from prototype/) on the head: 8/8, exit 0.
* The Mutation line, in a throwaway git worktree of 3199aa8716 (scratchpad, removed afterwards) with main 9787a65dd2's `web/src/main.tsx` and `booking-public/frame.tsx` put back: **5/8 and exit 0**. The 3 failing lines are QA-1347 WIRED, QA-1347 fail side and QA-1291 WIRED, as the body says. The exit code is not what the body says (finding 4).
* Code read: `web/src/components/link-clicks.ts`, `main.tsx`, `booking-public/frame.tsx:40-49`, `not-available.ts`, `front-door/root.ts:17`, `components/workspace.tsx:225-246`, `tests/runtime/api.ts:31`, `product/tools/run-suites.sh:369-394`, `check_fo3w_booking_browser.ts:94-124`.
* Greps over `web/src`: no `onDoubleClick` or `dblclick`; no code reads `MouseEvent.detail`; the month and page steppers are `<Button>` elements, not links (`booking-public/type-page.tsx:129,131`, `runtime/document-preview.tsx:160,162`).
* I did not start an app copy, so the browser suites and qa's probes are the builder's results (below).

## Findings

### 4. Important: `check_minor_batch_k.ts` always exits 0, so a red line never fails the suite
Bug class: the test proves nothing (exit code ignored). Fixes the root cause? Not applicable: this is the PR's own check.
* `studio/tests/check_minor_batch_k.ts:65` ends with a bare `summary();`. `recorder().summary` (`tests/runtime/api.ts:31`) returns the count of failed lines and does not exit. `run-suites.sh:374` judges a suite by its exit code (`guarded … && st=PASS`). So in `pr-suites`, and in every later run, this check passes even when all 8 lines say FAIL.
* My mutation run shows it: with main's two screen files the check prints `5/8 passed` and exits **0**.
* Two body claims are therefore wrong:
  * Mutation (`pr-body.md:44`): "5/8, exit 1". The real result is 5/8, exit 0.
  * Done when (`:40-41`): "QA-1347 lines … fail on main's screen file" holds only for a person reading the output. No gate can see it.
* Every other check in this family ends with an exit, for example `check_minor_batch_b.ts:144` and `check_minor_batch_s1.ts:194` (`process.exit(summary() ? 1 : 0);`, 230 suites). Some carry the comment "B160: a red line fails the suite (run-suites.sh judges the exit code; before, it always exited 0)".
* Fix:
  1. Change line 65 to `process.exit(summary() ? 1 : 0);`.
  2. Re-run the Mutation line and record "5/8, exit 1" from the real run.

## The questions the brief asked
* **Does the BR-2 line keep BR-2's rule, or weaken the check?** It keeps the rule, at the same strength.
  * Old line: each of the 6 not-found texts equals one constant.
  * New line (`check_fo3w_booking_browser.ts:123`): each text equals `nf[0]`, and `nf[0]` equals one constant. Together these still mean all 6 equal that constant.
  * The paths are unchanged: no firm, hidden, retired, unknown type, and two UUID forms. `mainText` is still the whole `<main>` (`:94`).
  * The added content cannot vary by firm or type. `NOT_AVAILABLE_WHY` and `NOT_AVAILABLE_HOME` are constants, and `homePageHref()` is the constant `"/"` (`front-door/root.ts:17`).
  * The tab title (`NOT_AVAILABLE`) and the h1's `data-public-state="not-found"` are unchanged.
  * So the page still says nothing about whether a hidden or retired type exists. The old pin to the bare sentence was the dead end QA-1347 describes, so changing it is right. It is not a weakened check.
* **Can the link guard break anything legitimate?** I found nothing (`link-clicks.ts:8-21`). This matches round 1's list, which I checked separately:
  * Keyboard Enter and `element.click()` have detail 0.
  * Middle-click is `auxclick`, which the guard does not hear. Ctrl-click has detail 1.
  * Triple-click selection happens on mousedown.
  * `dblclick` still fires, and no `onDoubleClick` exists.
  * Steppers that people click fast are buttons, which the guard does not touch.
  * Order: `main.tsx:12` runs before `createRoot`, so the guard is the document's first capture listener. `stopImmediatePropagation` therefore also stops the workspace's listener (`workspace.tsx:244`) and React's listener on the root.
  * One accepted change: a link used as a toggle now toggles once on a double click instead of twice. That is EXPERIENCE §2.10 ("double click safe").
* **Root cause or symptom (fix PR):**
  * QA-1291: fixed for links. The cause is that the old page stays clickable while the next page's code loads. A second click that lands on a button, not a link, can still act. The row's own case (a link under the pointer, ending on Tasks) is covered.
  * QA-1347 part (a): root cause fixed for the booking 404.
* **Does every body claim hold?**
  * Done when, QA-1347: holds for the screen. The check cannot fail a gate (finding 4).
  * Done when, QA-1291: the probe result (4 of 4 on Leads, main 2 of 4) is the builder's run on an isolated copy. I did not re-run it. The guard's logic and its install order match the claim.
  * Mutation: 5/8 is true; "exit 1" is false (finding 4).
  * Checks and results:
    * 8/8 on the head: true.
    * Typecheck and suites results: the builder's own runs, not re-run here.
    * The BR-2 expected string fits the rendered structure: h1, then `<p>`, then the inline-flex `<a>`, with `innerText` whitespace collapsed.
  * "What could break" (1) holds: the 429 and other-error branches are unchanged, and only the 404 adds the why line and the link.

## Journey test (reviewer role): 7.5/10, limited
* Based on code reading and the check runs only. No browser walk: the caller limits me to this one file and asks for no app copy unless needed. This is not a screen item, so there is no `screens/NN/review.md`.
* Same journeys as rounds 1 and 2 (J1 `/book/no-such-firm`, J4 double click on Home's Leads). The scores are the same as round 2, for the same reasons: not tested in a browser for accessibility and visual quality, and QA-1347 part (b) is openly left out.
* Finding 4 does not change what a user sees. It changes whether the gate can catch a regression.

## Questions
* None new. Round 1's question on QA-1347 part (b) and the builder's question on the lane's size stand in the PR body.

**Verdict: Changes.** One open Important with a clear one-line fix: finding 4.

Fresh reviewer: Changes 3199aa8716e00362fa1089c0b5ac543f8a316459

# Fresh reviewer round 2 (diff only, ee17eff6b2)

Head reviewed: ee17eff6b2cec96d432d48f90b7ca19917f9360c · diff `git diff 3199aa8716..ee17eff6b2` (4 files: the check, the PR body, pr-comments.md, and this review file, where my round-1 section was committed word for word with nothing else removed).

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

## What I ran
* On the head, from prototype/, `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts`: 8/8, **exit 0**.
* The Mutation line, in a throwaway worktree of ee17eff6b2 (scratchpad, removed afterwards) with main 9787a65dd2's `main.tsx` and `booking-public/frame.tsx` put back: 5/8, **exit 1**. The failing lines were QA-1347 WIRED, QA-1347 fail side and QA-1291 WIRED.

## Earlier findings
* **Finding 4 (Important, test proves nothing: exit code ignored): fixed.** `check_minor_batch_k.ts:44` is now `process.exit(summary() ? 1 : 0);`, the same pattern as the rest of the family. `run-suites.sh` judges a suite by its exit code, so a red line now fails the suite. This fixes the root cause.
* The body is now honest about the fix:
  * The Mutation line (`pr-body.md:42`) says 5/8, exit 1 from the sixth commit on, and says that before it the check never exited non-zero.
  * The new "Fresh reviewer" section matches my runs above.
  * One leftover: the Checks entry "5/8 with main's screen files" names no exit code. That is accurate and needs no change.

## Journey test (reviewer role): 7.5/10, limited
No change from my round 1. The diff changes no screen.

**Verdict: Approve.** No open Important.

Fresh reviewer: Approve ee17eff6b2cec96d432d48f90b7ca19917f9360c

# Fresh reviewer 2 (whole head bb9abee666)

Head reviewed: bb9abee666a4cda1ccbc14deff391d1ceb53442b · whole PR `git diff 9787a65dd2..bb9abee666` (9 files: 6 code and test files, 3 records). I formed my view from the diff and the code before I read the earlier rounds. Since the last Approve (ee17eff6b2), only records changed (`pr-body.md`, `pr-comments.md`, this file).

**0 Important, 0 Nit, 0 Pre-existing**

## What I ran (no port 4400, no app copy)
* On the head, from `prototype/`: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts`: **8/8, exit 0**.
* The Mutation line, in a throwaway `git worktree` of bb9abee666 (scratchpad, removed afterwards) with main 9787a65dd2's `web/src/main.tsx` and `booking-public/frame.tsx` put back: **5/8, exit 1**. The 3 FAIL lines are QA-1347 WIRED, QA-1347 fail side and QA-1291 WIRED, as the body says.

## QA-1291 (a double click on a link opens it once): root cause, no legitimate use broken
* Root cause, not symptom: the 2nd click of a quick run (`MouseEvent.detail > 1`) on any `a[href]` is dropped at the document in the capture phase, before React's root listener and the workspace's listener see it. That is the click that lands on the next page's link.
* Order holds: `guardRepeatLinkClicks(document)` runs at module evaluation in `main.tsx:12`. The only other document click listener, `components/workspace.tsx:244`, is added in a `useEffect`, so after the guard. `stopImmediatePropagation` therefore also stops it (the body's first-try evidence shows why `stopPropagation` alone was not enough).
* What I checked for legitimate breakage:
  * No `onDoubleClick` or `dblclick` handler in `web/src`. The `dblclick` event itself is not stopped, only `click`.
  * Every paging and month control I found is a `<Button>`, not a link: `form-view.tsx:84-85`, `document-preview.tsx:160-162` and `type-page.tsx:131` "Next month". A fast double press there is untouched.
  * Keyboard Enter and `element.click()` (detail 0), middle click (`auxclick`, not guarded) and a single click are untouched.
  * Ctrl or Cmd double click on a link now opens one background tab, not two. That is the intended behaviour.
  * Word selection by double click is done on mousedown, not on click's default, so it is unaffected.
* Proved by `check_minor_batch_k.ts:28-40`: the pure rule, the guard with a fake document (capture, default prevented, immediate propagation stopped, first click and off-link double click untouched) and the wiring. The browser replay (`probe-a4-dblclick.cjs` 4/4 on Leads) is the builder's run. I did not re-run it here.

## QA-1347 part (a) (`/book` not-found gets a why line and a way on); BR-2 rule kept
* Every not-found path reaches the same branch, `frame.tsx:45-46` (`p.status === 404`):
  * `site.tsx:30`, a constant `NOT_FOUND` with status 404.
  * The list and type pages' 404 through `Gate`.
* The new words are static constants (`not-available.ts:5-6`), and the link is a constant `/` (`front-door/root.ts:17`). So nothing firm-specific can leak, and a hidden, retired, unknown or UUID address reads the same as one that never existed. The h1 sentence, the tab title and `data-public-state="not-found"` are unchanged. 429 and other errors keep their own sentence and get no link.
* The manage page is not affected: its 404 returns `<BadLink />` (`manage-page.tsx:70`) before `Gate`, so "Ask the firm for its booking link" never shows on a manage link.
* The BR-2 line (`check_fo3w_booking_browser.ts:123`) is stronger than before. It now checks both that all six not-found texts are identical (`nf.every(t => t === nf[0])`) and the exact text. So BR-2 (every not-found identical) is still enforced, not weakened.
* The `min-h-11` link meets the 44 px target. Part (b) (portal) is openly left out and named under Questions, which meets P-582 (left-out work named).

## Judgement rules (REVIEW.md §9)
* 12 (staged paths): every file in the diff belongs to the row.
* 80 (no new account, key or purchase): nothing is signed up for or bought.
* 99 (business language): the words are plain.
* No breach found.

## Journey test (reviewer role): 7.5/10, limited
* Based on code reading and the two check runs only. No browser walk, because no app copy was started.
* J1 is `/book/no-such-firm`: a sentence, a why line and a link home. Before, it was a dead end.
* J4 is a double click on Home's "Leads". By the code path it opens Leads once.
* Points held back:
  * Visual and accessibility quality was not seen in a browser.
  * QA-1347 part (b) remains open by design.

## Questions
* None new. Round 1's question on QA-1347 part (b) and the builder's question on the lane's size stand in the PR body.

**Verdict: Approve.** No open Important.

Fresh reviewer: Approve bb9abee666a4cda1ccbc14deff391d1ceb53442b

---

# Fresh reviewer (whole head 85c716e24073c6ec92233e2152e8a94b5e29f012, finisher F5, 17 Dec)

# Fresh review: #7494 MINOR-BATCH-K (QA-1291, QA-1347 part (a)), whole head 85c716e24073c6ec92233e2152e8a94b5e29f012

0 Important, 2 Nit, 0 Pre-existing

Fresh reviewer, no earlier round on this PR; whole head per REVIEW.md §6 (`git diff origin/main...HEAD`, origin/main 00f07e28a8). The earlier review file was not read.

## What I checked
* The code: `web/src/components/link-clicks.ts` (new), `web/src/main.tsx:10-12`, `booking-public/frame.tsx:6-11,45-46`, `booking-public/not-available.ts` (new), `tests/check_minor_batch_k.ts`, `tests/check_fo3w_booking_browser.ts:121-123`. The only commit after the merge (cc61939305..85c716e240) changes the PR body alone.
* The guard runs before the workspace's own listener: it is added at module load in `main.tsx`, before render, while `components/workspace.tsx:244` adds its capture listener in a `useEffect`. Same target, same phase, so the order in which they were added decides, and `stopImmediatePropagation` stops the workspace's listener. `dblclick` events, auxclick, keyboard Enter (detail 0) and repeats off a link are untouched. No app link depends on quick repeat clicks: grep found no pagination, stepper or `href="#"` links, and no `e.detail` or `onDoubleClick` use in `web/src`.
* BR-2 still holds: the test change in `check_fo3w_booking_browser.ts` still requires an unknown firm, a hidden, retired or unknown type and a UUID to give the same text (`nf.every(t => t === nf[0])`), now pinned to the new full text. It is not weaker. A 429 or another error still draws no home link (`frame.tsx:46`, a fail-side line).
* `homePageHref()` is `"/"` (`modules/front-door/root.ts:17`). The app-wide not-found page already uses it for the same words (`components/not-found-page.tsx:25`), so the pattern is one already in use.

## Proof re-run (isolated copy rvk :4486, golden seed, AI_LIVE=off, stopped by trap; never :4400)
| Row | Check | Result here |
|---|---|---|
| QA-1291 | `npx tsx tests/check_minor_batch_k.ts` | 8/8 PASS, exit 0 |
| QA-1291 | `node tests/qa/m3-ui-1214/probe-a4-dblclick.cjs 4486 xr_studio_rvk` | PASS: 4 of 4 end on /front-office/leads, including the double click with Leads' code held 2.5 s while Tasks was under the pointer |
| QA-1347 (a) | `STRAY_ONLY="/book" node tests/qa/check_stray_addresses_1216.cjs 4486` | QA-1347 0 addresses; TOTAL 0 of 13 show a fault |
| QA-1347 (a) | My own Playwright walk of `/book/nosuchfirm/nosuchtype` and `/book/maple/nosuchtype` at 1440 and 375 | The `main` text is "This page is not available." / "The link may be old or mistyped. Ask the firm for its booking link." / "Go to the home page". The tab title stays the sentence. The link is 44 px tall and can be focused. Enter goes to `/` (the front door's h1). A double click on the link also lands once on `/` |

The PR body's per-row table matches what I re-ran. I did not repeat the Mutation line (5/8, exit 1 on main's screen files). It follows from the WIRED regexes and the missing `link-clicks.ts` on main. I did not re-run the browser suites, as the brief allowed.

## Findings
1. **Nit**, `booking-public/frame.tsx:46` (way-on target; wording). A booking visitor is a firm's client, and "Go to the home page" takes them to ExpatReady's own front door (`/`), not to the firm. That is fine for a made-up firm key. For a real firm whose meeting type was retired, it leads away from the firm. This is a deliberate trade-off: BR-2 forbids saying the firm exists, so the page cannot link to the firm. Leave it. The text could say "ExpatReady home page" later if qa finds people confused.
2. **Nit**, `components/link-clicks.ts:9` (broad guard; behaviour change). The guard drops every 2nd and later click of a quick run on any link, with any modifier. So Ctrl/Cmd-clicking a link twice quickly to open two background tabs now opens one. That is harmless and arguably right under EXPERIENCE §2.10, but the comment's list of what stays untouched could name it. This is a root-cause-level guard for the symptom class (a repeat click landing on the next page's link). It is not just a patch on Home's "Leads".

Questions (left-out work, P-582): QA-1347 part (b), the portal of an unknown firm, and the seven navigation rows waiting on #6103, #7443, #7355, #7484 and #7485 are already named in the body with the Lead's answers (Lead 7). Nothing new.

## Journey score: 9/10
* Double click on a workspace link (Home → Leads, with a slow chunk): ends on Leads every time. No stray Tasks page and no history entry beyond `/home` → `/front-office/leads`.
* /book with an unknown firm and meeting type: the page says what happened and what to do, and gives one way on that works by mouse, keyboard and double click, at desktop and phone widths.
* -1: the way on leads to the platform's front door, not anywhere tied to the firm (Nit 1; BR-2 rules out more).

Fresh reviewer: Approve 85c716e24073c6ec92233e2152e8a94b5e29f012
