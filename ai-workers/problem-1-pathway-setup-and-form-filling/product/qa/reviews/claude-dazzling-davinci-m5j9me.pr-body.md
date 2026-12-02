**What and why.** R1.5 (staff sign-in with two-step) has the doors for email and password, then the authenticator code (PF-4bs part 2a, #3815, merged), but no page uses them: the sign-in card only has the local stand-in (firm key and email, no password). This is PF-4bs part 3a (concept r3 §2 and §6 item 3, `product/screens/PF-4bs/concept.md` on #3214; the Lead approved it on 24 Nov). The sign-in card now asks for email and password, then the 6-digit code; a first-time person gets a set-up step (the key as text, a Copy key button and an `otpauth://` link; no QR, Lead ruling 2 on #3214). The page calls the doors through `SignInPort`, so it is the same on the local stand-in and, after part 2b, on Cognito. The local stand-in stays below, marked "Sample data only".

**Plan.**
* `web/src/modules/platform/password-sign-in.tsx` (new): `PasswordSignIn`, two steps on `POST /api/platform/session/sign-in` and `/sign-in/code`, its own `fetch` with no bearer token (so a refused try never ends a session this tab holds; `staffApi` ends it on any 401). The sealed attempt lives only in the component's memory; the password field is emptied after the first door answers. An attempt the server ends (`ATTEMPT_EXPIRED`, `SIGN_IN_REFUSED`, 429) goes back to the password step with the server's words, the email kept. A wrong code stays on the code step.
* `web/src/modules/platform/frame.tsx`: `SignInCard` shows `PasswordSignIn` first, the card's own reason (`failed`) once at card level, then the stand-in in its own section with a secondary button.
* `tests/check_pf4bs_signin_page_browser.ts` (new): 30 checks in Chromium on an isolated copy, 1440 and 375 px, axe-core.
* `web/src/MODULE.rows/PF-4bs.md` (new): the module card's row file.

**The 3a/3b split (decided in the lane, desk ruling 2 Dec 12:52 IST; within concept §6 item 3 and the draft row on #4625).** This PR holds all three of Part 3's "Done when" bullets in the draft row (password then code signs in, a wrong code keeps the code field; set-up shows "Install an authenticator app first", the text key and the link, no QR; keyboard only, axe clean). What is left needs APIs that are not on main yet, so it goes in part 3b:
* **Part 3b (web, after part 4's API):** set-password on `/sign-in/callback` (`{code}` → set-password form → `{code, password}` → the set-up step of this PR's component, reused); "Send a new set-password link" on the staff page for a person in `FORCE_CHANGE_PASSWORD`. Done when (`tests/check_pf4bs_callback_browser.ts`, 1440 and 375 px): • a fresh link sets a password and lands on the set-up step; a replayed or expired link shows the door's words and the way to ask for a new link; • a password the policy refuses shows the rule and keeps the code usable; • the new-link button (an `agent/staff:manage` holder only) sends a link and says so; a 409 says the address differs; • keyboard only, axe clean. Touch: `web/src/modules/platform/callback-page.tsx`, `routes.tsx`, the staff page.
* Names differ from the draft row: the component is `password-sign-in.tsx` (not `sign-in-card.tsx`: `SignInCard` already exists in `frame.tsx` and holds this component) and the suite is `check_pf4bs_signin_page_browser.ts`. The draft row says "part 3 after part 2b"; 3a needs only `SignInPort`'s doors, which are the same on both adapters, so it is built on the stand-in now; on Cognito it works once 2b merges (no page change).

**Checks and results** (each command and its exit code; on 128af6b77 unless named):
* `tsx studio/tests/check_pf4bs_signin_page_browser.ts 4571 xr_studio_runtime_pf4bs3` on a fresh isolated copy (`isolated.sh runtime_pf4bs3 4571 start PLATFORM_IDENTITY=local`): 30/30, exit 0 (29/29 at 2165219ba); again 30/30 exit 0 on 9200521f1, after merging main (133 commits; none touch the card's files), 3 Dec.
* `bash product/tools/run-suites.sh --changed origin/main..HEAD` picks 265 browser suites (`frame.tsx` is the shell around every page), too many for this container; stopped and, per `/next` §4, the suites of the touched files and the two that use the sign-in card ran instead, each on a fresh isolated copy: `check_pf6_staff_browser.ts` 93/93 exit 0; `check_csc1s_decision_browser.cjs` (the embedded card) 52 passed exit 0. The PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check`: exit 0. `node studio/tools/count-any.mjs --against origin/main`: 415 at base 415, exit 0.
* Review: round 1 reviewer Changes (I1, I2; fixed in c2e614889), round 1 breaker Changes (M1, m1, m2, m4, m5, m6; fixed in 2165219ba), round 2 reviewer Approve 2165219ba (old session). Round 2 breaker on 2165219ba: Approve, no Blocker or Major, the round 1 fixes hold; minors m-a (focus lost after a refusal sent with Next), m-b (a set-up answer with an empty key), m-d (Copy key said nothing) fixed in 128af6b77 (m-a with a fail test); m-c (Arabic-Indic and full-width digits refused) not changed: authenticator apps show ASCII digits, the words say what to type and nothing is sent (`screens/PF-4bs-3a/break-report-r2.md`). Round 3 reviewer, diff 2165219ba..128af6b77: Approve, 0 Important, 3 Nits (`screens/PF-4bs-3a/review-r3.md`): the risk label and the check count fixed in this body; Nit 1 (no checks for m-b and m-d) not added: both are minors from a breaker Approve, the real server always sends a key, and a test push would need another review round; recommended for part 3b's suite. Lead 1 allowed round 3 (2 Dec): a fresh Opus reviewer, diff-only 2165219ba..128af6b77: Approve, 0 Important, 2 Nits (`screens/PF-4bs-3a/review-r3-fresh.md`, journey score 9.5/10): no checks for m-b and m-d, and a key of only spaces passes the m-b check; both recommended for part 3b's suite and code (the real door always sends a base32 key), not pushed here so the approved head stays 128af6b77.

**Before and after:** before, the card had only the stand-in's firm key and email. After, email and password, then the code or the set-up step, with the stand-in below. Screenshots: `screens/PF-4bs/screenshots/` on the lane's copy (git-ignored; CI keeps the suite's as artifacts).

**On the demo:** at http://localhost:4400 sign out, then on the sign-in card type a staff email and the stand-in's Sample password `Sample-pass-01`: a first sign-in shows the set-up step (add the key to an authenticator app, type its code); the next one asks only for the code. A wrong password or code shows the door's words.

**Cost:** US$0. No network, no AWS, no model call.

**Risk:** medium (a sign-in PR counts as risky, REVIEW.md §5). Web only; the doors and their limits are part 2a's, unchanged. The stand-in still signs in as before (tested). What a person could hit: on Cognito the card needs part 2b first (until then part 2a's doors answer 503 there, and the card shows the server's reason).

**How to revert:** revert this PR. No migration, no data.

**Explainer**
What changed: the sign-in card now asks for email and password, then the 6-digit code from an authenticator app, with a set-up step the first time.
Why: R1.5 needs staff to sign in with a password and a second step on our own page (concept r3, approved 24 Nov).
What could break: a staff member could be unable to sign in from the card if the page and the doors disagree; the local stand-in below still works, and the doors' limits are unchanged.

**Questions** (each with my recommendation):
1. The draft row (#4625) says PF-4br is in BACKLOG before part 3 merges. Answered by Lead 1 (2 Dec): #4625 is merged on main.
2. Review rounds: reviewer r1 Changes, breaker r1 Changes, reviewer r2 Approve 2165219ba, breaker r2 Approve 2165219ba (minors), reviewer r3 Approve 128af6b77 (diff-only). REVIEW.md §6 needs your `Lead allows round 3:` line, or a fresh reviewer on the whole head (`Fresh reviewer: <verdict> <sha>`). Answered by Lead 1 (2 Dec): round 3 allowed, a fresh reviewer approved, so `Reviewer: Approve 128af6b77896641c07ffa249159dc16c201f76a5` (the merge of main after it touches none of this PR's files).

**Done when** (each in `tests/check_pf4bs_signin_page_browser.ts`, pass and fail, 1440 and 375 px, axe-core):
* password, then code, lands signed in (My account shows the person); a wrong password and a wrong code show the doors' words; a wrong code keeps the code step and its key; a code that is not 6 digits is refused on the page and nothing is sent;
* the set-up step says "Install an authenticator app first" before the password, shows the key as text and an `otpauth://` link, and no QR image; the next sign-in asks only for the code;
* the password and the attempt are in no storage and not in the address; the doors are sent no bearer token, and a refusal never ends the session a tab holds;
* an expired, refused or rate-limited attempt returns to the password step with the server's words, the email kept;
* keyboard only; axe-core clean at 1440 and 375; no sideways scroll at 375; the local stand-in still signs in.

Stop after 3 tries on the same test, then a "Question for the tech lead" comment. The suite exits 0 on a fresh copy; reviewer and breaker (identity, a public door) approve; `Reviewer: Approve <sha>`.

Docs read: none (no new library API; `fetch`, React state and refs as already used in `session.ts` and `frame.tsx`)

Mutation: the password field's emptying (`setPassword("")`) removed -> `check_pf4bs_signin_page_browser` "the password field is emptied after the door answers" fails (exit 1)
Mutation: the 6-digit check removed -> `check_pf4bs_signin_page_browser` "a code that is not 6 digits is refused on the page in words, and nothing is sent" fails (exit 1)
Mutation: the restart on `ATTEMPT_EXPIRED` removed -> `check_pf4bs_signin_page_browser` "an attempt the server ends (expired, 401 ATTEMPT_EXPIRED) returns to the password step" fails: its wait for the words times out (exit 1)
Mutation: the focus back to the password field after a refusal removed -> `check_pf4bs_signin_page_browser` "(break r2 m-a) after a refused password sent with Next, focus is back on the password field" fails (exit 1)

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` on origin/main (no PF-4bs row; the draft row is on #4625, records only), open PRs (`4bs`, `4bc`, `sign-in`, `R1.5`: #3214 the concept, #4625 the records row, none with web code), main's code (`PasswordSignIn`, `sign-in/code` in `web/`: none) and `qa/BUGS.md` (QA-623 is the Cognito guard's MFA read, not this page), 2 Dec; none.

Hand-over: restarted on a new account 2 Dec after the midday switch; this PR continues the old session's branch from 2165219ba. Opened from the founder's account by the desk on 3 Dec (the lane's own open was refused); the lane took it over.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJotiQGJKhpLFSXi7J2
