Title: runtime: QA-1078 (R1.5) — the passkey session was never lost: a typed address after a full load drew the old workspace tab (one tab id twice); the fix, the walk's reload step, and a stop in the passkey session fails the walk

No migration; no shared contract changed. Identity path: the Lead reads the diff first (P-823).

Card unchanged: api-platform: only log lines change in refresh.ts and cognito-passkey.ts, so no entry point, invariant, table or test of that card moves. The web-components card gets its row file, `web/src/components/MODULE.rows/QA-1078.md` (workspace-tabs.ts and its checks).

## Explainer
What changed: the workspace tabs (web/src/components/workspace.tsx) never hold one id twice. When the person's kept tabs join after a full load, the shown tab keeps the typed address, any other tab with a kept id takes the person's newer copy, and a saved tab list is read with each id once. The staging walk gets a "reloaded: still signed in" step after the passkey sign-in, a stop in the passkey session fails the run, and a stopped walk prints the page's state with a screenshot. The refresh door logs why it says "sign in again" (fixed phrases, never a value).
Why: on staging, `/cases` then a typed `/account` showed the case list, so the walk's step 6 waited 30 s for Profile's passkey list (runs 48864694868, 48855456941). This read as a lost passkey session. It was not.
What could break: which workspace tab shows after a full page load when the person's saved tabs join. Password and passkey sign-in and the refresh door are not changed (log lines only).

## What and why
Row QA-1078 (qa/BUGS.md, Major, from qa capability R1.5 on #6509), item R1.5. Lead 4 on #6509: one runtime lane takes the fix, a walk step "reloaded: still signed in" right after the passkey sign-in, and a run that fails when the passkey session stops. Lead 5 on #6520: find what drops the session on a page load, fix it evidence-first with a failing-then-passing check.

## Cause (evidence before code; founder 12 Dec via Founder desk 24)
**The session was not lost. The page showed the wrong workspace tab.** The chain, each link from its source:
1. Cognito did not refuse a refresh. CloudTrail (desk, https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644006439): 8 of 8 `REFRESH_TOKEN_AUTH` answered ok.
2. Our server did not refuse either. The app log (https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644255951): every `POST /api/platform/session/refresh` answered 200, with no 401 or 5xx on any session or passkey route.
3. The page had everything it needed (https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644522736):
   * 05-case-list.png is signed in.
   * At 19:12:39, the `/account` load made me/account and me/passkeys 200 (326 ms) calls, and also runtime/cases and runtime/at-risk. Those two are the case list's calls, on the Profile load.
   * Then no app call for about 29 s, until the clean-up's fresh page.
4. Why (web/src/components/workspace.tsx):
   * A full load builds its tabs in `load()` from the "local" list, before the refresh brings the session back.
   * The page saves the "local" list and the person's own list together, so the "local" list holds the person's tab ids.
   * `load()` moves the shown tab (id A, last at /cases) to the typed `/account`.
   * When the session comes back, the person's kept tabs join, filtered by address only. The kept copy of tab A (still /cases) joins too.
   * Result: two tabs share id A, and the old address (the case list) is drawn over Profile. The saved list then holds A twice.
   * Whether it shows depends on the order React keeps duplicate keys in. That is why the walk passed on a local copy and failed on staging.
5. Reproduced on an isolated copy (local stand-in, the remembered session): `/cases` typed, then `/account` typed, lands at `/cases` and the stored list is `["<A>","<A>"]` (below, "before").

The fix:
* A kept tab whose id the page already shows does not join again.
  * The shown tab keeps the typed address (Lead 13's rule).
  * Any other tab with a kept id is a copy from the last full load, so it takes the person's kept copy: a background tab moved since keeps its new address (review r1). Those tabs are not mounted yet, so nothing on screen changes.
* Every address is settled together (Copilot on #6520: one tab may move into another's old address while that one moves away): the shown tab's address first, then each kept copy's, then the rest keep theirs. A tab whose address another tab now shows is dropped (not mounted; drafts are kept by address). This is one pure function, `joinKept`, tested without a browser.
* A saved list is read with each id once, so a list an older page saved with one id twice cannot draw two tabs.

Separate (not this row): the 36 × `SetUserMFAPreference` InvalidParameterException "WebAuthn MFA requires enabling an additional MFA setting." come from passkey-door.ts settle, which asks at every list and at each passkey sign-in, then logs and swallows the refusal. The pool and user reads are with the tech lead (infra Question, https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644265761). Suggested as its own row; no pool setting changed here.

## Done when; stop after 2 tries on any refused step
* `tests/qa/check_qa1078_staging_passkey_session.sh` passes on the newest staging-walk run on main after the merge and a staging deploy (run link here).
* The walk's new reload step prints PASS.
* A local check fails on today's main and passes after, each on a fresh isolated copy: `tests/check_qa1078_typed_address_tabs_browser.ts` (below).

Mutation, each on a freshly built copy, the fix restored after each:
* r0, only the new id filter dropped (runtime_qa1078d): 5 of 8 passed, 3 failed (the typed /account shows the case list; one id twice; the fail-guard).
* r1, the person's newer copy no longer wins for a background tab (r0's rule; runtime_qa1078f): 8 of 9 passed. The new case failed: `"bAt":["/account/licence"]`, the old address.

## Checks
* `tests/check_qa1078_typed_address_tabs_browser.ts`, each run on a fresh isolated copy started with `PLATFORM_IDENTITY=local`:
  * **before** (the workspace.tsx change stashed, copy runtime_qa1078b): 4 of 8 passed, exit 1. "/cases, then /account typed" answered `{"at":"/cases","h1":"Cases","passkeys":false}`; the saved list was `["uclinpn2","uclinpn2"]`.
  * **after** (copy runtime_qa1078c): 8 of 8 passed, exit 0.
  * **after review r1** (copy runtime_qa1078e; adds the case "a background tab moved since the last load keeps its new address"): 9 of 9 passed, exit 0.
* `tests/check_qa1078_join_kept.ts` (joinKept in `web/src/components/workspace-tabs.ts`, no React, browser or database; `tsx tests/check_qa1078_join_kept.ts`): 10 of 10 after fresh review r4, which adds two cases: a mounted background tab keeps its page (Lead 22's sign-in in place), and an unmounted tab whose address another tab shows is dropped. Before r4: 8 of 8 on 43b2d427fe's successor. With main's rule in its place: 2 of 8. With review r1's rule (only the shown tab wins, the others judged against old addresses): 5 of 8 (two swapped tabs; a kept list with one address twice).
  * The browser check's new swapped-tabs case is written, but it has not run: the local database could not be restarted in this container (the switch to the postgres user was refused twice). CI's suites run it, or the next lane session with a database does.
* Other checks on copy runtime_qa1078c, then again on runtime_qa1078e after review r1 (same results):
  * `tests/check_pf31_multitab_browser.ts` (the workspace tabs): 76 of 76 passed, exit 0.
  * `tests/check_qa1075_case_session_restore_browser.ts` (a typed address after a full load): 11 of 11 passed, exit 0.
* `tsx --tsconfig api/tsconfig.json tests/check_pf4bp_passkey_manage.ts`: 42 passed (exit 0). Refusals now log, for example, "passkeys: Cognito refused a refresh (NotAuthorizedException)".
* `tsx --tsconfig api/tsconfig.json tests/check_pf4br_refresh.ts`: 76 passed (exit 0). Every "sign in again" reason is logged by a fixed phrase, never a value.
* `tsx --tsconfig api/tsconfig.json tests/check_qa1078_passkey_refresh.ts --cognito fake`: 2 passed (exit 0). This is an adapter-level check of a passkey session refresh. Its `--cognito username` mode (a pool username other than the sub) shows the AWS secret-hash rule for a pool without username sign-in. CloudTrail ruled that cause out on staging, so no change is made for it here.
* The local staging walk (`tests/check_r15_staging_walk.ts`, a scratch staff member with an authenticator key on an isolated copy): every step passed twice, including "reloaded: still signed in (refresh answered: 200)". On staging it runs after the merge and deploy (staging-walk.yml, unchanged).
* CI `fast` on 545e0ef449 failed `check_pf23m_log_calls.ts` (PF-23m: no log line may interpolate a `why` text). The refresh door's reasons are now keys of a fixed table, `ENDS`, and the line prints only those phrases, the guard's code cut to A-Z and _, and the session kind. After that: `check_pf23m_log_calls.ts` 15 passed, 0 failed; `check_qa1078_passkey_refresh.ts --cognito fake` 2 passed. `check_pf4br_refresh.ts` and `check_pf4bp_passkey_manage.ts` need the local database, which could not be restarted in this container (the switch to the postgres user was refused twice), so they run in CI's suites on this head.
* `npx eslint` on the touched files: exit 0. `run-suites.sh --changed` selects ALL (shared files), so per `/next` §4 only the touched files' suites ran here.

## Questions
* Question for the tech lead (answered: CloudTrail, app log, desk reads): https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7642845927
* Question for the tech lead (infra, open, not blocking): pool and user MFA settings for the SetUserMFAPreference refusals, https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644265761

Duplicate check: searched open PRs (26 at 12 Dec 08:2x IST: only #6509, qa's report that raised QA-1078), git log origin/main for "QA-1078", "cognito-passkey", "REFRESH_TOKEN_AUTH", "workspace.tsx" (last change on main: IR-12, 26781319f4), qa/BUGS.md (QA-1078 itself); none.
Docs read: AWS "Computing secret hash values" and "Logging Amazon Cognito API calls with AWS CloudTrail" (docs.aws.amazon.com, read 12 Dec 2026); no new library API.
Cost: US$0 (no model call; live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTbD9YCUqggStLznJ4
