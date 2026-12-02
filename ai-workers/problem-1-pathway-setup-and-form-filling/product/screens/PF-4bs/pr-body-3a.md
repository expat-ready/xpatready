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
* **Question for the tech lead: PR 3 split into 3a and 3b.** Concept §6 PR 3 also has the set-password page on `/sign-in/callback` and "Send a new set-password link". Both need part 4's API: `{code}` → `step: set-password`, and `POST /api/platform/staff/:id/set-password-link`. Neither is on main. Recommend: this PR is 3a (the card); 3b (the set-password page and the new-link button) is built with or after part 4.
* **Question for the tech lead: the refresh-cookie row.** Your ruling 3 on #3214 says "the refresh-cookie row (28 days) is in BACKLOG before PR 3 merges (mine to add)". `BACKLOG.md` on main e298580f5 has no such row. Recommend: add it before this PR's label, or say that 3a does not trigger it (3a changes no session length).
* **Question for the tech lead: no BACKLOG row for PF-4bs.** `task-spec.py PF-4bs` finds no row (the parts live in concept r3 §6), so this PR's Done when comes from the concept. Recommend: a PF-4bs row listing parts 3a, 3b, 4 and 2b's status.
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
