**What and why.** R1.5 (staff sign-in on Cognito) needs a page where a firm's staff member types an email and password, then the 6-digit code from an authenticator app. Part 2a's two doors are on main, but nothing calls them: the sign-in card still asks only for a firm key and email (PF-4's local stand-in). This PR adds the real sign-in to that card. It is PF-4bs PR 3 of concept r3 §6 (approved by Lead 23, 24 Nov, on #3214), cut down to the part that needs only APIs already on main (3a; see Questions).

* **Password step:** Email and Password, then Next → `POST /api/platform/session/sign-in`. Before the password the card says "First time here? Install an authenticator app on your phone first" (concept §2 item 4).
* **Set-up step** (a first sign-in): the key as text in groups of four, a Copy key button and an `otpauth://` link. There is no QR code (Lead 23's ruling 2). The card says that an earlier, unfinished app entry may not work.
* **Code step:** 6-digit code, then Verify (or Finish set-up) → `POST /api/platform/session/sign-in/code` → the token is kept as today (`setStaffToken`).
* **Errors:**
  * A wrong code stays on the code step with the door's words.
  * An attempt that is expired, refused or tampered, or a 429, goes back to the password step with the door's words.
  * A code that is not 6 digits is refused on the page and nothing is sent.
* **What the page never keeps:** the password is emptied as soon as the first door answers. The sealed attempt lives in React state only, never in storage or the address. The doors are sent no bearer token, so a refused try never ends a session the tab holds.
* **The local stand-in stays below**, under "Local stand-in (Sample data only)", with its labels and its "Sign in" button unchanged. 44 test files (49 clicks) sign in through it by those names.

Plan: (1) `PasswordSignIn` in its own file, the card renders it; (2) a browser suite on an isolated copy with the stand-in (a fresh invitee each run, the key read from the page, the codes computed from the RFC in the test); (3) mutations; (4) Opus reviewer and breaker on the exact head (sign-in touches permissions, P-303).

**Done when** (each with a pass and a fail in `tests/check_pf4bs_signin_page_browser.ts`):
* a wrong password shows "That email and password don't match." and keeps no session; the right one goes on;
* a first sign-in shows the key as text and an otpauth link with no QR image; a wrong code stays on set-up with the same key; the right code signs in;
* after set-up the next sign-in asks only for the code; Start again goes back with the email kept and the password empty;
* a code that is not 6 digits is refused on the page and nothing is sent; a tampered attempt goes back to the password step, signed out;
* the password, the attempt and the email's password never reach storage or the address; the doors get no bearer token;
* keyboard only at 375 px; axe-core clean (WCAG 2.2 AA tags, serious and critical) at 1440 and 375; no sideways scroll at 375;
* the stand-in below still signs in by firm key and email;
* an email the server holds in Unicode (an accented name, a non-English domain) reaches the door as typed and signs in (break M1);
* the frame's reason shows at card level, never in the stand-in's section; with a session held, the doors get no bearer token and refusals leave the session as it was (review I1, I2); an attempt the server ends (ATTEMPT_EXPIRED, 429) returns to the password step.
Stop after 3 tries on any step.

Not `Completes: R1.5`: parts 2b, 3b and 4 are not on main.

Mutation: the password not emptied after the first door answers (`setPassword("")` removed) -> check_pf4bs_signin_page_browser fails "the password field is emptied after the door answers…" and "Start again returns … the password empty" (17/19, exit 1)
Mutation: a refused or expired attempt kept on the code step (the restart condition set to false) -> check_pf4bs_signin_page_browser fails at the tampered-attempt step: its wait for the password step's refusal times out, loud (exit 1)
Mutation: the page's 6-digit check removed -> check_pf4bs_signin_page_browser fails "a code that is not 6 digits is refused on the page in words, and nothing is sent" (18/19, exit 1)
Mutation: the set-up key not shown -> check_pf4bs_signin_page_browser fails at the set-up step: its wait for the key times out, loud (exit 1)
Mutation: the doors sent the tab's bearer token (review I2) -> check_pf4bs_signin_page_browser fails "(review I2) pass: with a session held, a wrong password and a wrong code are each sent with no bearer token" (24/25, exit 1)
Mutation: the card's reason put back into the stand-in's error (review I1) -> check_pf4bs_signin_page_browser fails "(review I1) pass: … at card level" and "(review I1) fail: … never inside the local stand-in's section" (23/25, exit 1)
Mutation: the Email field back to type="email" (break M1) -> check_pf4bs_signin_page_browser fails at the Unicode email step: the browser blocks the submit and the wait for the door's words times out, loud (exit 1)

**Checks and results** (head 2165219ba; first run on ccf700562; isolated copy `runtime_pf4bs3` on :4571 with `PLATFORM_IDENTITY=local`, live AI off):
* `check_pf4bs_signin_page_browser.ts` 29/29, exit 0, on a fresh copy `runtime_pf4bs3m` (:4573), and twice in a row on the same copy (each run is its own forwarded address to the door's per-address limit). At ccf700562 it was 19/19.
* The card's other users on the same copy: `check_pf6f_callback_browser` 11/11, `check_pf6a_frame_browser` 52/52, `check_fo4b_embed_browser` 45/45, all exit 0.
* `check_pf5s_invited_browser` 40/40, exit 0, on its own copy with `PLATFORM_SYSTEM_IDENTITY=local`. It uses `getByLabel("Password")`, so it is the label-collision risk.
* `run-suites.sh --changed` selects ALL (a web-shell file), so the PR's ci runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs` 415 = base 415; `tsc -p web` clean.
* Walk: the suite walks the whole journey like a person at 1440 and 375: password, wrong password, set-up, wrong code, right code, My account, a second sign-in by keyboard, Start again. Screenshots are kept on the lane's copy (git-ignored): `screens/PF-4bs/screenshots/3a-*.png`.

**Before and after:** before, the card had firm key, work email and Sign in only. After, it has email and password, then Next, with the stand-in below a divider; then the set-up or code step in place of the password form.

**On the demo:** at :4400 open My account signed out. Type a Sample staff email (e.g. the Sample firm's Owner) and the stand-in's Sample password `Sample-pass-01`, then Next. Add the shown key to any authenticator app and type its code. The stand-in below still works as before.

**Cost:** US$0 (no model call, no AWS call). Context share: about 30% of this session.

Docs read: none (no new library API: React state, fetch and Playwright calls already used in this repository).

Card: `web/src/MODULE.rows/PF-4bs.md` adds the entry point and the test (P-712); no frozen line touched.

Rules settled: concept r3 §2 (own page, password then code, sealed attempt held by the page only), Lead 23's rulings 1-2 on #3214 (own page; text key and otpauth link, no QR), P-303 (reviewer and breaker), P-352 (walk first).

**Explainer**
What changed: a firm's staff member can now sign in on the card with their email and password, then a code from an authenticator app. On a first sign-in the card shows the key to add to the app.
Why: R1.5 needs staff to sign in on staging with Cognito. The doors existed, but no page used them.
What a person sees: email and password, then a 6-digit code (or a set-up step with a key on first use), then their page.

**Questions** (each with my recommendation)
* **Decided by the lane (founder rule, 2 Dec, "simplify": decide within the contracts): PR 3 is split into 3a and 3b.** Concept §6 PR 3 also has the set-password page on `/sign-in/callback` and "Send a new set-password link". Both need part 4's API, which is not on main: `{code}` → `step: set-password`, and `POST /api/platform/staff/:id/set-password-link`. So this PR is 3a (the card); 3b (the set-password page and the new-link button) comes with or after part 4. No contract changes: the doors, the routes and the order of the concept stay as approved.
* **Lead 18's rulings (2 Dec):** (1) the 28-day refresh-cookie row: yes, drafted below (PF-4br), and the Lead lands it in BACKLOG at the next records batch; (2) the 3a/3b split: confirmed; (3) the PF-4bs row: yes, drafted below. Founder A574: decide within the written contracts, record the decision and the reason here, and escalate only a product or requirement conflict, or a permission. The one open escalation is a permission: opening this PR (`pr-refused-3a.md`).
* **Backlog-row drafts for the Lead's records batch** (founder rule, 2 Dec: the lane drafts them, the Lead files them). Both are below. Lead 23's ruling 3 asked for the refresh-cookie row before PR 3 merges.

**Row draft 1, PF-4br (runtime + web: firm staff stay signed in for 28 days unused on Cognito; R1.5 follow-up)**
| PF-4br | runtime + screens (platform identity: firm staff session length on Cognito; R1.5) | **A firm staff member signed in on Cognito stays signed in until 28 days unused (or a newer sign-in elsewhere, a password change or a second-step reset), not one hour (AG-1-56 as changed by AG1-D20 and AG01-29(1); concept r3 §7 "AG-1-56 is broken on Cognito"; Lead 23's ruling 3 on #3214).** The code door (`POST /api/platform/session/sign-in/code`) on the Cognito adapter also sets Cognito's refresh token in an `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/api/platform/session/refresh` (never readable by page script, never in the answer body). The client's `RefreshTokenValidity` is 28 days (`deploy/cdk`, pinned by its test). `POST /api/platform/session/refresh` exchanges the cookie for a new access token through `AdminInitiateAuth` `REFRESH_TOKEN_AUTH` (one more task-role action, on the staff pool's ARN only; the deploy check's list grows by it). The web asks for a new token a minute before expiry and on a new tab, so neither an open tab nor a new tab asks for the password again. **Unused** is measured by our own `last_active_at` on the staff session (not by Cognito, whose refresh token does not slide). A refresh after 28 days unused is refused (401 `SESSION_UNUSED`, "Sign in again") and the cookie is cleared. AG-1-55 (one session) still holds: a newer sign-in revokes the older refresh token (`AdminUserGlobalSignOut`, or our session row's `revoked_at`), and the older tab shows "You signed in on another device". AG-1-67: a password change or second-step reset ends every other session. Sign-out clears the cookie and revokes the token. The local stand-in gets the same cookie and route (a signed local refresh token), so the browser suite runs without AWS. Firm days: the platform setting `platform.session.remembered_idle_days` (seeded 28, 1-365) if PF-115's registry holds it; else 28 as a constant marked Sample until it does. Our own staff (the console) keep PF-116's 60-minute idle and 12-hour rule, which this row never reads. Unconfirmed: no counsel. **Touch:** `api/src/platform/identity/session/sign-in.ts` (after 2b), the Cognito adapter, new `api/src/platform/identity/session/refresh.ts`, `routes.ts`, `deploy/cdk` (validity, one action, its test), `web/src/modules/platform/session.ts`, new `tests/check_pf4br_refresh.ts` and `tests/check_pf4br_refresh_browser.ts` | Tested with a pass and a fail each (fake clock): • after the code, the answer body has no refresh token and the cookie is HttpOnly, Secure, SameSite=Strict and scoped to the refresh route; • at 61 minutes the tab still works with no password (a refresh), and a new tab opens signed in; • 27 days 23 hours unused → a refresh works; 28 days 1 minute unused → 401 `SESSION_UNUSED`, cookie cleared, the card says to sign in again; • a newer sign-in elsewhere → the older tab's refresh is refused and it shows "You signed in on another device"; • a password change or second-step reset → every other session's refresh is refused (AG-1-67), with one audit line; • sign-out → the cookie cleared and the token refused; • a refresh token from another pool, or tampered, is refused; • our console's staff session is unchanged (PF-116's suite passes); • the CDK test pins the 28 days and the one added action on the staff pool only | **Source:** AG-1-56@203ebda9, AG-1-55@490a4de4, AG-1-67 (AG1-D20), concept r3 §7 and question 3 (#3214, Lead 23's ruling 3, 24 Nov) · **Duplicate check:** no BACKLOG row for a refresh token or the 28-day window on Cognito in BACKLOG*.md or history/BACKLOG-done-*.md; main's staff token is a flat hour (`setStaffToken(…, 3600)`); PF-116 is our console's own staff, the opposite rule · **waits on:** PF-4bs 2b (the Cognito adapter); PF-115 part 1 for the setting (else the Sample constant) · **decisions:** AG1-D20, AG01-29(1), Lead 23's ruling 3 · reviewer and breaker (sessions) · **size:** 2 PRs (runtime and deploy; web) |

**Row draft 2, PF-4bs (staff sign-in on Cognito: its parts and their state; R1.5)**
| PF-4bs | deploy + runtime + screens (platform identity: firm staff sign-in on Cognito; R1.5) | **Firm staff sign in on our own page: email and password, then a code from an authenticator app, set up on the first sign-in; an invitee sets their first password by the emailed link; staging gets its first Owner by a one-off task (concept r3, `screens/PF-4bs/concept.md` on #3214, approved by Lead 23 on 24 Nov: own page, the admin password flow only, a text key and otpauth link with no QR, the one-hour gap stated until PF-4br).** Parts, in order: **1** deploy (flows, `AuthSessionValidity` 15 min, eight `cognito-idp` actions on the staff pool's ARN, deploy check and CDK tests): **merged**. **2a** the two doors on the local stand-in (`SignInPort`, sealed attempt, limits, audit): **merged**. **2b** the Cognito adapter on recorded answers, one contract suite on both adapters: **built and reviewed on `claude/runtime-pf4bs-cognito` (0fffc373b), no PR**. **3a** the sign-in card (password, then code or the set-up step): **this PR**. **4** the callback on Cognito (`{code}` → set-password; `{code, password}` → FORCE_CHANGE_PASSWORD under an advisory lock, `AdminSetUserPassword` permanent, then the set-up step), "Send a new set-password link" (`POST /api/platform/staff/:id/set-password-link`, only to the address Cognito holds when it equals the staff row's, else 409), `tools/first-owner.ts` (refused in production, after any staff member of the firm has signed in, or over the seat limit) and absolute invitation links. **3b** the set-password page on `/sign-in/callback` and the new-link button on the staff page, after part 4. **Order decided by the lane (founder rule, 2 Dec):**
1. 2b's PR goes first. 2b is built and reviewed, and every part 4 slice touches 2b's files: `features/platform-staff-read.ts` (to give the identity-admin adapter the secret box) and `tests/fixtures/pf4bc-cognito/fake-cognito.ts`. The Cognito callback's set-up step also needs 2b's adapter, since main answers 503 there.
2. Then 4a: the sealed, absolute, 60-minute set-password code (concept §3's PF-4bc contract, which main does not have: main has in-memory 5-minute codes and a relative `/sign-in/callback#code=` link). Both adapters keep a used-code list as well, so a used link stays refused on the stand-in. The host is read through `config/settings.ts`, not a new `process.env` read. Also in 4a: the callback on Cognito, under the advisory lock with FORCE_CHANGE_PASSWORD as the one-use proof.
3. Then 4b: "Send a new set-password link" and `tools/first-owner.ts`.
4. Then 3b. **Touch:** per part, as concept r3 §6 names it | Per part, concept r3 §6: • 2b: one contract suite passes on both adapters (pass; wrong password; wrong code; expired and tampered attempt; the password in no log line); • 3a: `tests/check_pf4bs_signin_page_browser.ts`; • 4: a replayed callback is 401; two parallel posts give one set-up and one 401; an expired code, then a new link, then a sign-in; first-owner's pass and its three refusals; • 3b: the set-password page and the new-link button in a browser suite at 1440 and 375 px, axe-clean; • each: the suite exits 0 twice; reviewer and breaker `Approve <sha>`; `ci` green. **Staging proof** (after merge; the founder's yes, not a merge gate): invite → set password → set up → code → `/api/platform/me` 200; wrong code 401; replayed link 401; SRP and USER_PASSWORD refused at Cognito directly; the task role refused on the own-staff pool | **Source:** AG-1-10, AG-1-40 (as changed by contracts §7 §1.2), AG-1-55, AG-1-56, AG-1-13, AG-1-70, SA-6-10, BR-23 (concept r3's list) · **Duplicate check:** PF-4b and PF-4bc are separate rows (done); no other row builds sign-in on Cognito · **waits on:** PF-4bc (merged, #3217) for parts 3 and 4; PF-8b-f5 for the staging proof · **decisions:** Lead 23's rulings 1-3 on #3214, P-223 (4) · reviewer and breaker (sign-in) · **size:** 6 PRs (1, 2a, 2b, 3a, 4, 3b) |

* **Known gaps:**
  * The stand-in section shows on every server, as today's card did. A server without the stand-in refuses it in words. Hiding it there needs a public "which sign-in" signal; I suggest it goes with part 4.
  * The stand-in's button keeps the name "Sign in" while the real form's is "Next", because the 49 clicks depend on that name. Renaming means touching the 44 test files in a PR of its own.
* PF-4bs 2b (the Cognito adapter, branch `claude/runtime-pf4bs-cognito`, 0fffc373b) has no PR. This PR touches none of its files.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no PF-4bs row; PF-116 and PF-117 are our console's staff, not the firm's), open PRs (titles and branches for PF-4bs, R1.5, sign-in, Cognito: #3214 is the concept, the records PR; no open PR builds the card), branches `claude/runtime-pf4bs-cognito` (2b, unmerged, no PR), `-signin` (2a, merged) and `screens-pf4bs-deploy` (part 1, merged), main's `web/src` (no caller of `/session/sign-in`), qa/BUGS.md; none.

**Review rounds:**
* Round 1 on ccf700562: the reviewer said Changes (I1, I2, 3 nits), fixed in c2e614889. The breaker said Changes (M1 Unicode emails could never sign in, m1-m6), fixed in 2165219ba, each with a test.
* Round 2 (diff only, ccf700562..2165219ba): the reviewer approves (0 Important) and the breaker approves (no Blocker or Major).
* **Open minors from round 2, for a follow-up** (only a misbehaving server or adapter triggers them; fixing them here would need a third round):
  * n1: an `otpauth` that is not a string throws at `password-sign-in.tsx:108`.
  * n2: a set-up answer whose key is the empty string shows the step with no key.
  * Nit: the server's body is spread after `at`/`who`.
  * Nit: the card-level reason stays up during the flow.
  * Recommend: one small fix PR (validate the whole answer: `otpauth` a string or absent, `key` non-empty, the page's fields set last).

Reviewer: Approve 2165219ba44e8d5abb373e67a52ec7f0087be12e (the reviewer's and the breaker's round-2 verdicts, both Approve)
* Records are on `review/dazzling-davinci-m5j9me`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda5hMphmjBGW82e79vq
