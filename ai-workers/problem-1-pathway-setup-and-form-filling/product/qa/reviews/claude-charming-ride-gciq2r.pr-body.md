Title: screens: R1.5 — PF-4bp part 4, PR 2 of 2: the Profile list of passkeys with Remove (confirm, step-up, not-found words)

No migration; no shared contract changed (web only: `web/src/modules/platform/account-page.tsx`, `web/src/modules/platform/passkey.ts`; one new suite).

## Explainer
What changed: in My account › Profile › Passkeys a staff member now sees their passkeys, each with its name (Cognito's `FriendlyCredentialName`, "Passkey" when it has none) and "Added 8 Dec 2026, 10:12", and a Remove button. With none, the row says "No passkeys yet." and what a passkey does. Remove asks first ("Remove this passkey?"; for the last one: "You'll sign in with your password and authenticator code again."), then calls `DELETE /api/platform/me/passkeys/:id` (from #5842). A sign-in older than 5 minutes opens the existing "Confirm it's you"; after signing in again the removal is sent once more for the person (unlike Add, Remove needs no browser dialog, so it can be replayed). An id already gone shows the server's `PASSKEY_NOT_FOUND` words and the list is read again. The list is read again after each add and remove.
Why: R1.5's passkey clause, PF-4bp part 4, PR 2 of 2 (Lead 56's brief L-4bp5, lead56-briefs-0400.md; Lead 52's rulings on #5767). Concept `product/screens/PF-4bp/concept.md` r2.1 §4 (Profile › Passkeys row), §5 (GET and DELETE `me/passkeys`), §3 BR-3 (step-up), §6 (words).
What could break: the Profile page's Passkeys row only (the "about" words now show only when there is no passkey). Add a passkey, the sign-in card and the doors are unchanged.

## What and why
PR 2 of 2 of part 4. No `Completes: R1.5` here: R1.5's passkey clause completes with the staging proof on the real pool (the list in #5842's body stays for the founder's walk: registration and sign-in, the decoy's Cognito shape and refusal timing R4-1/R3-2, the decoy count at 4+ passkeys, and #5842's three "NOT verified" points).
Duplicate check: searched BACKLOG.md (PF-4bp, PF-4bp part 4: PR 2 is this row), history/BACKLOG-done-*.md (no PF-4bp row), open PRs (all 40 open heads; search "passkey", "Profile", "J-10": #5884, #5576, #5852, #5864, #5888 touch no `web/src/modules/platform` file), main's code (`git grep "data-remove-passkey\|Remove this passkey"`: none; `me/passkeys` GET/DELETE only as the doors #5842 added), qa/BUGS.md (QA-643 only); none.

## Plan
1. `passkey.ts`: the list's words (`empty`, `unnamed`, `removeTitle`, `removeOne`, `removeLast`, `removed`, `afterSignInRemove`, `listFailed`) and `addedOn` (date and time, en-GB). ✔
2. `account-page.tsx`: the list (GET me/passkeys, zod-checked), Remove with a confirm, DELETE with the step-up ask and its replay, the not-found words, the list read again after add and remove, focus back to Add a passkey, the result said in the live region. ✔
3. `tests/check_pf4bp_passkey_list_browser.ts`: the Done when, with a pass and a fail per rule. ✔
4. Walk, review, break, PR body. ✔

## Done when; stop after 3 tries on any one failing check
Done when (brief L-4bp5): a browser check adds two passkeys, lists them, removes one after step-up, and the list shows one; a removed one cannot sign in; the staging-proof list in #5842's body stays for the founder's walk; the branch is pushed and the Approve line is handed. All in `tests/check_pf4bp_passkey_list_browser.ts` (22/22):
* **List (pass):** "R1.5 row's pass, 1/4: two passkeys added (one per device), both listed"; "after Passkey added. the list shows it, with its date and Remove"; "with none, Profile › Passkeys says No passkeys yet …" (concept §4).
* **Remove after step-up (BR-3):** fail "removing with an old sign-in opens Confirm it's you with the server's words and what happens next, nothing removed"; pass "R1.5 row's pass, 2/4 (BR-3 pass): after signing in again the removal is sent once more: Passkey removed., the list shows one (the other), one removed line"; "the server lists exactly one of the two passkeys, the other gone".
* **A removed one cannot sign in (fail):** "R1.5 row's pass, 4/4 (fail): the removed passkey, offered to the server, is refused (401) in our words, nothing signed in, one refusal line" (a device holding only the removed passkey; the start's allowCredentials emptied so the browser offers it anyway). Pass beside it: "3/4: the kept passkey signs the person in, and Profile lists one passkey".
* **Confirm:** "Remove asks first, naming the passkey; one of two says the others stay" (pass), "Cancel on the confirm removes nothing" (fail), "removing the last passkey says you'll sign in with password and code again".
* **Not found (`PASSKEY_WORDS.notFound`):** page "removing a passkey already gone says the server's PASSKEY_NOT_FOUND words, nothing else removed, the list read again shows one" (fail); door "DELETE of the removed id → 404 PASSKEY_NOT_FOUND in the page's words, the list unchanged (one)" (fail).
* **List not read (break m4):** fail "a list the server cannot read says its words in an alert, with Try again, no list"; pass "Try again reads the list again (one passkey)". **Same-minute passkeys (break m1):** "two passkeys added in the same minute have different Remove names (their place in the list)".
* axe clean at 1440 (two passkeys, after removing) and 375 (the list), no sideways scroll at 375, no page error.

Mutation: account-page.tsx the removal not sent again after "Confirm it's you" (the effect's DELETE replay dropped) -> "R1.5 row's pass, 2/4 (BR-3 pass) …" fails: its wait for "Passkey removed." times out (exit 1)
Mutation: account-page.tsx the list not read again after a remove -> "R1.5 row's pass, 2/4 …" fails: its wait for one listed passkey times out (exit 1)
Mutation: account-page.tsx the confirm always says "Your other passkeys stay" -> "removing the last passkey says you'll sign in with password and code again" fails (18/19, exit 1)

## Checks
* `run-suites.sh --changed origin/main..HEAD` selects 312 suites (web/src is shared), so per `/next` §4 the touched files' suites ran by their usage lines, `run-suites.sh --only "…"`, exit 0 (commit 21301919ff): check_pf4bp_passkey_list_browser 19/19 (new), check_pf4bp_passkey_page_browser 42/42, check_pf4br_web_refresh 40/40, check_pf4bs_signin_page_browser 32/32, check_pf6_staff_browser 93/93, check_pf6a_frame_browser 52/52. The rest runs in the PR's own check.
* After the breaker's Minors (fixed on the next commit), `run-suites.sh --only` again, exit 0 (base afa8d45e73 plus the fix, working tree): check_pf4bp_passkey_list_browser 22/22, check_pf4bp_passkey_page_browser 42/42, check_pf6_staff_browser 93/93; web tsc and eslint exit 0.
* Lead 71's ruling (8 Dec, queue batches #6047/#6050, run 48081066024, job `gates`): `tests/check_pf4bp_passkey_list_browser.ts:96` `focusIn` unused (@typescript-eslint/no-unused-vars) removed. The gates lint as job gates runs it (`npx eslint . --pass-on-unpruned-suppressions --format json` then `eslint-report.py`), on latest main 36e3541e58+ with this branch merged in a scratch worktree (not pushed): 0 findings beyond eslint-suppressions.json, report exit 0 (the old file: 1 finding, 96:7). check_pf4bp_passkey_list_browser 22/22 again (run-suites --only).
* Walk at 1440 (P-352): the new suite is the walk: password and code → Profile › Passkeys (No passkeys yet) → add two → remove one through Confirm it's you → sign out → sign in with the kept passkey → Profile lists one; then the next capability's first step (sign-in card) with the removed passkey, refused. Screenshots (git-ignored, on this copy): screens/PF-4bp/screenshots/4-profile-two-1440.png, 4-profile-removed-1440.png, 4-profile-375.png.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `tsc --noEmit` (web) and eslint on both changed files: exit 0.
* `module-cards.py pr`: 0 modules touched (web/src/modules/platform is in no card); its one FAIL is on main already and not touched here: `api/src/MODULE.cases.md` is 41 lines (as #5842 said). Card unchanged: no module card covers web/src/modules/platform.
* Docs read: none (no new library API: Playwright `route.fetch`/`fulfill` and CDP `WebAuthn.*` are already used in tests/, e.g. check_pf4bp_passkey_page_browser.ts, check_aud4s_activity_log_browser.ts; `WebAuthn.removeVirtualAuthenticator` is the same CDP domain).
* On the demo: http://localhost:4400/account › Profile › Passkeys: add a passkey (a browser with a passkey device), see it listed with its date, Remove it (confirm), the row says No passkeys yet.
* Cost: US$0 (no model call, no AWS call). Context share: about 35%.

## Deviations (said, not silent)
* "Added 8 Dec 2026, 10:12": the concept says "Added 5 Dec 2026"; the time is added because the stand-in gives no names, so two passkeys added the same day would read the same. On Cognito, `FriendlyCredentialName` tells them apart too.
* Every Remove asks first (the concept names the confirm for the last one): the others say "It will no longer sign you in. Your other passkeys stay." Remove is not undoable, so a one-click remove felt wrong.
* After "Confirm it's you", Remove is sent once more for the person (Add is not, part 3's break r2 m1): the dialog says "After you sign in, the passkey is removed for you."

## Review and break
* Breaker (screen-breaker, fresh) on afa8d45e73: **Approve**, no Blocker, no Major, six Minors (`screens/PF-4bp/break-part4-pr2.md`). Answered once each:
  * m1 (two same-minute passkeys read alike to a screen reader): fixed: Remove's name and the confirm add the place in the list, "(1 of 2)"; test "break m1".
  * m2 (Cancel/Escape focus went to Add a passkey): fixed: focus returns to the Remove that opened it; the Cancel test now checks it.
  * m3 (no WebAuthn, last one removed: focus on body): fixed: focus falls back to the list, then the Passkeys row (tabIndex -1). No browser test (the no-WebAuthn page needs a session set up by hand); a one-line fallback.
  * m4 (list error not announced, no retry): fixed: role="alert" and Try again; tests "break m4" (fail and pass).
  * m5 (the replay itself refused for an old sign-in says "sign in again" with no way to): not fixed here: reachable only when the new sign-in is itself over 5 minutes old by the time the page sends it (a second step-up within seconds); Add has the same shape (part 3). Follow-up row suggested for the shared ConfirmItsYou.
  * m6 (a 300-character unbroken name overflows the confirm at 375): not fixed here: the shared Dialog's description (`components/ui/controls.tsx`, another area's file) does not wrap; real names are short. Follow-up row suggested.

## Questions
None open. Question for the tech lead (minor, no block): two passkeys with no name added in the same minute still read alike on the stand-in; a later row could let the person name a passkey (Cognito takes a `FriendlyCredentialName` at registration). Recommendation: leave it to the staging proof, where Cognito names them (the list's "(1 of 2)" tells them apart meanwhile). Two follow-up rows suggested above (m5, m6).
