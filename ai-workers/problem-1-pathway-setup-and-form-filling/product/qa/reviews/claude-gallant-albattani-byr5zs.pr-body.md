Title: runtime: R1.5 PF-4bp-lim — a Cognito sign-in made around our sign-in page is refused on its first API call, with a sign_in_refused line

**PF-4bp-lim, runtime lane; Item R1.5 (staff sign-in).** Taken at the brief night/briefs/2026-12-12-2.md (day list row 2), started by Founder desk 25 on the founder's standing approval, 12 Dec ~10:0x IST, from origin/main 2e3f756857. Identity path: the Lead reads the diff first (P-823). Live AI off, US$0, no migration, no schema, no route added, no money code.

## Explainer
What changed: a staff sign-in made at Cognito directly, around our sign-in page, is now refused on its token's first API call. Since PF-4bp-stg (#6349) the staff pool's public **App** client allows `ALLOW_USER_AUTH` on stacks with a domain, so anyone holding the client id could call `InitiateAuth USER_AUTH` themselves and skip our doors' limits (25 per address, 10 wrong codes per person, 5 per attempt: `session/sign-in.ts` LIMITS), their refusal lines and their same-answer refusals. Option taken (the row's second): **our limits and audit applied on the token's first API call** (`identity/service.ts`).
How: our two doors (the password-then-code door, `sign-in.ts` `code`, and the passkey door, `passkey-door.ts` finish) already record every Cognito sign-in they let through before its token leaves them (`recordSignIn`: `last_sign_in_at` = the token's `auth_time`, the older session ended, one `platform.staff.sign_in` line). They now call `PlatformIdentity.signedInAtDoor(token)`; every other caller (the guard, refresh, case doors) calls `authenticate(token)`, which refuses a Cognito token whose sign-in time is later than the last recorded one: 401 `SIGN_IN_REFUSED` ("Sign in on the Expat Ready sign-in page, then try again."), one `platform.staff.sign_in_refused` line (why "outside our sign-in page", once per sign-in and task however many calls the token makes), nothing recorded. The check reads the database, so it holds across both tasks.
Why: #6349's follow-up (Lead 98 acceptance, 10 Dec 16:5x IST); production hold: no `cdk deploy xr-production` carries #6349 before this merges.
What could break: a Cognito sign-in that reaches the API by any path other than our two doors is refused. There is none in the app: the web app signs in only through the two doors, refresh keeps the sign-in time (`refresh.ts` checks it equals the cookie's), and the Hosted UI callback on Cognito only redeems a set-password code. The door-less sign-in also no longer ends the person's own session (before, it did: AG-1-55's newer-wins), so a stranger with the password and code cannot push the person out either.
Said plainly, what it does not do: Cognito's own failed tries (wrong password or code at `InitiateAuth`) never reach us, so they get no line of ours; Cognito's own lockout applies to those. A door-less sign-in in the very same second as a door sign-in of the same person (same `auth_time`) is taken as that session (Cognito's `auth_time` is in seconds). Two more, found by the breaker and the reviewer (from #6349, not this diff): a direct sign-in in the same second as a door sign-in also brings back a direct token refused earlier that second (needs the password, a second code step and the person signing in that very second); and a direct sign-in's token carries Cognito's self-service scope (`aws.cognito.signin.user.admin`), so its holder can act at Cognito without ever calling our API (sign the person out at Cognito, change password, register a passkey that our passkey door then accepts with no `passkey_added` line, replace the TOTP device): our refusal reaches only our API. Option (b) (no USER_AUTH on the App client) would close the Cognito side too, at the cost #6349's Step 2 names (rewriting the sign-in and refresh doors). Unconfirmed: no counsel.

## Plan
1. `api/src/platform/identity/service.ts`: `authenticate` and the new `signedInAtDoor` share one check; in `authenticateIn`, a Cognito sign-in newer than `last_sign_in_at` not from a door → `doorlessRefused` (the line, the 401).
2. `session/sign-in.ts` (code step) and `session/passkey-door.ts` (finish): `authenticate` → `signedInAtDoor`.
3. `tests/fixtures/pf4bs-cognito/fake-sign-in.ts`: `direct(email, password, code)`, the recorded fake's `InitiateAuth USER_AUTH` + `RespondToAuthChallenge SOFTWARE_TOKEN_MFA` on the App client (the pool still checks password and app code).
4. `tests/check_pf4bs_sign_in.ts`: three `R1.5 PF-4bp-lim` lines in DW8 (the doors on the recorded fake Cognito, our guard).
5. `tests/check_pf4_identity.ts`: its Cognito tokens that stand for door sign-ins now pass `signedInAtDoor` first; one new fail line (a door-less token → 401 at the guard).

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("PF-4bp-lim", "USER_AUTH"), git log origin/main (only #6349's and Lead 98's records commits name it), the titles, bodies and branches of all open PRs (12 Dec ~10:1x IST), main's code (`authenticate`, `ALLOW_USER_AUTH`) and qa/BUGS.md; none.

## Done when
* The row's Done when, word for word: "The chosen option built; a test signs in at Cognito directly (recorded fake) and our limit or audit line applies; mutation line; no `cdk deploy xr-production` carries #6349 before this merges (Lead 98 records hold)."
* `tests/check_pf4bs_sign_in.ts`: `R1.5 PF-4bp-lim fail: a sign-in made at Cognito directly (recorded fake: InitiateAuth USER_AUTH, password and app code right) → its token's first call is 401 SIGN_IN_REFUSED, one sign_in_refused line (outside our sign-in page), no sign_in line`, its second call refused with no second line and the person's own door session still 200, and a later door sign-in recorded as before: 104/104, exit 0 (with the review r2 line: 30 parallel calls of one direct token, one line).
* `tests/check_pf4_identity.ts` (isolated copy): `R1.5 PF-4bp-lim fail: Cognito path — a valid access token whose sign-in no door recorded → 401 SIGN_IN_REFUSED at the guard`, the rest unchanged.
Mutation: `if (!atDoor) return this.doorlessRefused(...)` disabled in service.ts (today's main's behaviour) -> tests/check_pf4bs_sign_in.ts fails (100 passed, 3 failed, exit 1: all three PF-4bp-lim lines; the door-less token got 200 and a sign_in line); restored: 103/0.
Stop after 3 tries (1 used).

## Checks
* `run-suites.sh --changed origin/main..HEAD` chose 609 suites (`identity/service.ts` is shared; effectively all); per `/next` §4 the suites of the touched files and every suite that presents Cognito tokens ran here by their usage lines; the PR's check runs the rest:
  * `check_pf4bs_sign_in.ts` 103/103 exit 0; `check_pf4_identity.ts` 121/121 exit 0 on a fresh isolated copy (`runtime_lim`, :4561, PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on, started and stopped);
  * `check_pf4bp_passkey_manage.ts` 42/42 exit 0 (its identity stubs now answer `signedInAtDoor`; before that fix 35/36: "signedInAtDoor is not a function"); `check_pf4bp_passkey_port.ts` 71/71, `check_pf4br_refresh.ts` 76/76, `check_pf4bc_cognito_admin.ts` 58/58, `check_pf4bs_callback.ts` 35/35, `check_pf4bs3b_set_password_page.ts` 26/26, `check_pf4bs_2s_account_two_step.ts` 7/7, `check_qa1060_passkey_decoy_shape.ts` 15/15, `check_pf4s_system_signin.ts` 104/104: each exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, unchanged, exit 0.
* Walk: no screen changes; the person's journey (password, code, signed in) is the sign-in suite's DW8 path on the recorded fake Cognito.
* Docs read: none (no new library API).

## Review (Opus, P-303)
* Round 1 on a2a49380dfeef46b2974a1bca35343beef07e5c7: reviewer **Approve**, 0 Important, 2 Nit, 1 Pre-existing (`qa/reviews/claude-gallant-albattani-byr5zs.review.md`; it ran the sign-in suite 103/103 and the mutation 100/3 itself). Breaker **Approve**, no Blocker or Major, 3 minor (`…break-report.md`; 92 checked lines, 0 failures: refused on every call, 30 parallel calls write 1 line, refresh of a direct refresh token still refused, the person's door session and its refresh survive, no state left by a door sign-in refused at authenticate).
  * Nit 1 / breaker m3 (the de-dup key set before the line is written): first fixed in ad66ad1c54 by adding the key after the write, which round 2 found brought back the parallel race (below); now the key is claimed before any await and given back in a catch if the write fails. The give-back path has no suite line (the harness cannot make one audit write fail on its own); it is one `catch`, read by the reviewers.
  * Nit 2 (a direct sign-in into a locked or closed firm gets FIRM_LOCKED / FIRM_CLOSED with no sign_in_refused line): left; it is refused all the same, and the firm checks keep their order (the breaker checked FIRM_LOCKED still answers first).
* Round 2 on ad66ad1c549471a41ed3613147beb45c50522631, diff-only: **Block**, 1 Important (`…review-r2.md`): Nit 1's fix moved the key after the write's await, so 30 parallel calls of one token wrote 6 lines (the breaker's B4). Fixed in the next commit: the key claimed before the await, given back on a failed write; new suite line `R1.5 PF-4bp-lim fail (review r2 I1): 30 parallel calls of one fresh direct token → all 401 SIGN_IN_REFUSED and exactly one sign_in_refused line`, which failed first on ad66ad1c54 (103 passed, 1 failed: 7 lines) and passes after (104/104).
  * Pre-existing 3 / breaker m2 (the token's Cognito self-service scope) and breaker m1 (same second): written into the Explainer's "what it does not do"; question below.

## Question for the tech lead
This row's option holds our API; it does not stop what a direct sign-in's token can do at Cognito itself (sign-out, password, passkey, TOTP device: the scope `aws.cognito.signin.user.admin`), and Cognito-side wrong guesses get only Cognito's lockout. Recommendation: keep the production hold for #6349 until a follow-up row takes option (b) (password sign-in on the Passkey client with its secret, no USER_AUTH on the public App client), or strips that scope from the App client; the same-second gap can close there too (record the token's `origin_jti`).

Card unchanged: no entry point, invariant, table or frozen test line changes (`signedInAtDoor` is a method the two doors call, no route).

Part of R1.5 (follow-up to #6349). R1.5 is not completed by this PR alone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSqdY7YZSJ8QBZZaJF
