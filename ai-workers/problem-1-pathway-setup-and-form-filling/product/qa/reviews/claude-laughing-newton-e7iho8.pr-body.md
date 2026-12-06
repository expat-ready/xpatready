**What and why.** R1.5 (staff sign-in with two-step), PF-4bs part 4, per its BACKLOG row and concept r3 §3 and §5 (#3214; the Lead's answers there). It unblocks R1.5's staging proof: the founder runs `tools/first-owner.ts` once, opens the email, sets a password, adds the authenticator app and types the code. It also unblocks R1.1 (b). This lane made no AWS call and created no user; the founder runs the tool later.
* **The set-password callback.** `POST /api/platform/session/callback` with `{code, password}` sets the person's first password and answers the set-up step (the key as text plus the `otpauth://` link, as the sign-in card already shows). On Cognito, `{code}` alone answers `{step: "set-password", email}` and uses nothing up. The stand-in keeps its old path for `{code}`.
* **One use, by the provider's state.** The code is read, then the staff row as its firm. Under `pg_advisory_xact_lock(hashtext(sub))` (lock wait 5 s), `AdminGetUser` must still say `FORCE_CHANGE_PASSWORD`, else 401 `SIGN_IN_CODE_REFUSED`. Then `AdminSetUserPassword` with `Permanent: true` runs. So a replayed code, or two posts of one code at once, set the password once. A password the rule refuses is 422 `PASSWORD_RULE` with the rule's words (ours, never Cognito's), and the code stays usable.
* **Cognito hand-off codes are sealed** by the secret box (purpose `set-password-code`, so a sign-in attempt never opens as one, and the reverse). They last 60 minutes and keep nothing in memory, so a link works by email and on either task.
* **A new set-password link.** `POST /api/platform/staff/:id/set-password-link` needs `agent/staff:manage` (an Owner's link only from an Owner). It is audited and goes through MailPort, inside the transaction. It goes only to the address Cognito holds for that `sub`, and only when that equals the staff row's email (else 409 `SIGN_IN_ADDRESS_DIFFERS`). A person who has already set a password gets 409 `PASSWORD_ALREADY_SET`.
* **Staging's first Owner.** `tools/first-owner.ts --firm <key> --email <address> [--name] [--resend]` writes one Owner invitation (`invited_by = system:first-owner`, 72 hours, audit reason "Staging first Owner (one-off task)") and mails an absolute link. It is refused in production, once any staff member of the firm has signed in, and by the seat check. The accept allows that inviter only under the same three rules, read under the firm's lock. `--resend` sends a new invitation while the old one is open (the old one is revoked), or else a new set-password link for the Owner who accepted and has not set a password. The tool runs no job worker: it writes the outbox row, and the running service's outbox sweep sends it within about 3 minutes. It prints no token, code, link or address.
* **Absolute links.** Staff invitation and set-password emails carry absolute links from `STUDIO_PUBLIC_URL`. Anywhere but a local copy (staging's `PLATFORM_ENVIRONMENT=test`, and production), an unset or http value refuses the link (503 `LINK_HOST_NOT_SET`, so nothing is written or sent), never relative and never localhost. The stack does not set it yet: see question 3.

**Plan.**
* `api/src/platform/identity/session/provider.ts`: `IdentityAdminPort` gains `setFirstPassword` and `passwordState`. Cognito's `handOff` and `redeem` use sealed 60-minute codes. The stand-in tracks who still has to set a password. `PASSWORD_RULE_WORDS` mirrors the staff pool's Sample policy (`deploy/cdk/lib/service.ts`).
* `api/src/platform/identity/session/service.ts`: `callback` (Cognito: set-password step), `setPassword` (the advisory lock, then the audit line, then the provider; a refusal rolls back), `setPasswordLink`. The accept allows `system:first-owner` under `firstOwnerRefusal`.
* `api/src/platform/identity/session/routes.ts`: `CallbackInput` takes an optional `password`. The callback then runs the sign-in door's password step. Also the new-link route.
* New `api/src/platform/identity/session/first-owner.ts` (the rules and `firstOwner`), `links.ts` (`publicLink`), and `tools/first-owner.ts` (the CLI).
* `api/src/platform/identity/session/sign-in.ts`: the stand-in also takes a password set at the callback. `features/platform-staff-read.ts` passes it, and gives the Cognito admin side the sealing box.
* `ports/contracts/identity-admin-port.contract.ts`: "a code says who signs in, once, for 5 minutes" becomes "says who it is for, for its life" plus "a first password is set once". Both adapters pass. The two recorded fakes answer `AdminSetUserPassword` and `UserStatus`.
* Touch beyond the row's list: `audit/firm-read/action-names.ts` (the two new actions' words), `MODULE.rows/PF-4bs.md`, the two fakes, `check_pf4bc_cognito_admin.ts` (the contract's harness), and `eslint-suppressions.json` (this test's `any`, as its sibling test has).

**Checks on the merge head 4c1b43e9f061b657758d8367f6648de59b361664** (5 Dec, after merging origin/main b325bc9a2b, no conflicts; main brings #5005, so pr-suites plans 24 parts. No migration in this PR. Run 47332117753's part 9 was the 50-minute step limit, 666 suites over 12 parts, not a failing suite; its log shows no FAIL line. `run-suites.sh --only` on isolated runtime_* copies): check_pf4bs_callback 34/34, check_pf4bs_sign_in 96/96, check_pf4bc_cognito_admin 58/58, check_pf19r_senders 27/27, check_pf19r_every_sender 21/21 (main's two new sender rows merged beside this PR's), check_pf6m2_invite_recheck 19/19, check_pf4c_batch_invite 24/24, check_pf4b_session_reads 57/57, check_pf4bs_signin_page_browser 32/32, each PASS. `typecheck.mjs` PASS (15 known, 0 new), `graph.mjs --check` exit 0, `count-any` 413 = base.

**Checks on the merge head c2fbb675ddbfd11a3698293a95d0314bc9a78ad2** (4 Dec, after merging origin/main, no conflicts; `run-suites.sh --only` on isolated runtime_* copies): check_pf4bs_callback 34/34, check_pf4bs_sign_in 96/96, check_pf4bc_cognito_admin 58/58, check_pf19r_senders 27/27, check_pf19r_every_sender 21/21, check_pf6m2_invite_recheck 19/19, check_pf4c_batch_invite 24/24, check_pf4b_session_reads 57/57, check_pf4bs_signin_page_browser 32/32, each PASS; check_pf4_identity 111 PASS then the lane-copy database-name stop (below). `typecheck.mjs` PASS (15 known), `graph.mjs --check` exit 0, `count-any` 413 = base. `--changed` chose 738 suites (eslint-suppressions.json is shared), so the PR's GitHub check runs the rest.

**Checks and results** (on bebc457b5, the reviewed head, unless named):
* `tsx studio/tests/check_pf4bs_callback.ts`: 34/34, exit 0. On main it cannot run: the routes, the port methods and the tool do not exist there.
* Neighbours on bebc457b5, each exit 0: `check_pf4bs_sign_in.ts` 96/96, `check_pf4bc_cognito_admin.ts` 58/58, `check_pf19r_senders.ts` 27/27, `check_pf6m2_invite_recheck.ts` 19/19, `check_pf4c_batch_invite.ts` 24/24, `check_pf19r_every_sender.ts` 21/21 (its sender table gains this PR's two `mailIn` files), `check_pf4b_session_reads.ts` 55/55.
* Neighbours on 0e293dc9a (before the round-1 fixes, which touch only `links.ts`, `first-owner.ts`, the password rule and the test), each exit 0: `check_pf4bs_signin_page_browser.ts` 32/32, aud4 33, pf28 51, pf12b doors 33, pf6m 12, forms_qa53 53, pf6 staff browser 93, features registry 27. `check_pf4_identity.ts`: 111 PASS, then it stops on this lane copy's database name (it looks for `xr_studio_pf4…`; the lane's copy is `xr_studio_runtime_pf4…`), a harness matter, not this change; CI runs it with its own names.
* `typecheck.mjs`: PASS, no new type errors (15 known). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = base.

**Before and after:** before, the callback with a code signed in through the local stand-in only. A Cognito invitee had no way to set a password, and staging had no first Owner. After: invite (tool) → accept → set password → set up the app → code → signed in, on Cognito, proven end to end on the recorded fake (DW1–DW3).

**On the demo:** nothing visible yet. The set-password page is 3b's web half, next. On :4400 (the stand-in) the invitation flow is unchanged.

**Cost:** US$0. No network, no AWS, no model call.

**Risk:** high (identity, a public door, REVIEW.md §5). Reviewer and breaker (per the row). The callback's `{code}` path on the stand-in is unchanged. On Cognito, `{code}` no longer signs in at all (concept §3).

**How to revert:** revert this PR. No migration, no data.

**Explainer**
What changed: an invited staff member on Cognito can set their first password from the emailed link and go straight to setting up their authenticator app. An Owner or Admin can send a new link. Staging gets its first Owner with one command.
Why: R1.5's staging proof needs the product's own invitation route end to end (concept §5: not a user made by hand in the console).
What could break: a flow that relied on Cognito's in-memory one-time code (none on main does), and the invitation email's link, which is now absolute.

**Questions** (each with my recommendation):
1. Question for the tech lead: the concept says `handOff` returns an absolute link. I kept the accept's hand-off relative, since the browser follows it on the same host. Only the emailed links are absolute (`publicLink`). **Recommendation:** keep it, because it is the smaller change and a lane copy on another port keeps working.
2. Question for the tech lead: the stand-in keeps "who still has to set a password" in memory, so after a restart a local invitee's set-password post is 401. They still sign in with the Sample password, as today. **Recommendation:** accept it for the local stand-in.

3. Question for the tech lead: the stack (`deploy/cdk/lib/service.ts`) does not set `STUDIO_PUBLIC_URL`, and staging runs `PLATFORM_ENVIRONMENT=test`. After this PR, staging refuses every staff email link (the tool and the existing staff invitation, 503 `LINK_HOST_NOT_SET`) until it is set to staging's https address. I did not edit the stack: deploy files are pipeline-adjacent and this lane does not know the staging host. **Recommendation:** a one-line stack row (staging's https host) before the R1.5 staging proof, named in STATE.md's next step.
4. Question for the tech lead: the one-use rule relies on Cognito reading its own `AdminSetUserPassword` at once (the next `AdminGetUser` no longer says `FORCE_CHANGE_PASSWORD`). **Recommendation:** add one step to the staging proof: post the same code twice against the live pool, and expect one set-up and one 401.

**Review.** Round 1 (reviewer, on 0e293dc9a): Changes, I1 (staging links fell back to localhost) and I2 (no test for the new-link door's Owner-only and permission refusals); both fixed in bebc457b5, each with a fail test and a mutation. Breaker (on 0e293dc9a): Approve, 7 Minors. m2, m3 and m7 were fixed in 47b47c01e, each with a fail test. Of m4, half (a) was fixed there, the "no account" words of `--resend`, without a check (round 2's Nit N4); half (b), a disabled account reported as "password already set" (`provider.ts` `passwordState`), is left for part 3b. m1 (a Cognito answer lost at the 3 s deadline leaves no audit line, and the retry says "used"), m5 (`{code}` alone still answers the set-password step after it is set) and m6 (no throttle on new links; the door needs `agent/staff:manage`) are known and left for part 3b, because they need the page or a rate rule. Round 2 (on bebc457b5, the diff since 0e293dc9a): **Approve**, 0 Important. Nit N4: `--resend`'s inactive-person half and `no_account` refusal have no check; deferred to part 3b, since a push would reopen review. Records: `product/screens/PF-4bs-4/review.md`, `break-report.md`, and `product/qa/reviews/claude-laughing-newton-e7iho8.reviews.md`.

**Done when** (each a pass and a fail; `tests/check_pf4bs_callback.ts`):
* A fresh code plus a password sets the password and leads to set-up; a replayed code is 401; two posts of one code at once give one set-up and one 401 (DW1).
* An expired code, then "Send a new set-password link", then sign-in works; the link is refused (409) when Cognito's address differs from the staff row's (DW2).
* `tools/first-owner.ts` writes one Owner invitation and mails an absolute link; it is refused in production, after any staff sign-in in the firm, by the seat check, and on staging without an https `STUDIO_PUBLIC_URL` (DW3).
* ci green.

Stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 AdminSetUserPassword (`AdminSetUserPasswordRequest.Permanent`), `UserStatusType`, `InvalidPasswordException` (the installed package's dist-types/models, read 4 Dec 2026)

Mutation: the FORCE_CHANGE_PASSWORD check in `CognitoIdentityAdmin.setFirstPassword` removed -> `check_pf4bs_callback` "DW1 fail: the same code again (a replay)" fails (exit 1)
Mutation: the advisory lock in `PlatformSession.setPassword` removed -> `check_pf4bs_callback` "two posts of one code at once" fails (exit 1; the fake slows AdminSetUserPassword by 400 ms so the race shows)
Mutation: both address checks removed (`setPasswordLink`'s and the adapter's `find` email match; either alone still refuses) -> `check_pf4bs_callback` "DW2 fail: Cognito's address differs" fails (exit 1)
Mutation: `links.ts` refusing only in production (the old rule) -> `check_pf4bs_callback` "on staging a link needs an https STUDIO_PUBLIC_URL" and "the tool on staging without STUDIO_PUBLIC_URL is refused" fail (exit 1)
Mutation: the Owner-only line in `PlatformSession.setPasswordLink` commented out -> `check_pf4bs_callback` "an Admin asking a new link for an Owner → 403 OWNER_ONLY" fails (exit 1)
Mutation: the signed-in rule in `firstOwnerRefusal` removed -> `check_pf4bs_callback` "DW3 fail: once a staff member of the firm has signed in" fails (exit 1)

Card unchanged: api-features (`features/platform-staff-read.ts` only passes the admin port and the box to factories it already had; no entry point, invariant, table or test of that card changes). api-platform's row file `MODULE.rows/PF-4bs.md` lists the new entry points and the test.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-4bs part 4 is open in the row), every PR open and closed ("PF-4bs" part 4: parts 1, 2a, 2b, 3a and 3b only; "first-owner": none), `main`'s code (no `first-owner`, no `set-password-link`, no `setFirstPassword`) and `qa/BUGS.md` (QA-832 and QA-840 are other parts' bugs); none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAZCGarsQZGhJ4SPE

Hand-over: branch claude/laughing-newton-e7iho8, PR expat-ready/xpatready#4895, PF-4bs part 4. 5 Dec: origin/main merged (no conflicts, 24-part pr-suites from #5005); part 9's red was the 50-minute limit, no code cause; the 9 touched suites PASS on the merge head. Diff-only review of the merge plus this records commit; the lane posts `Reviewer: Approve <head>`. Next step: the Lead or founder marks it ready and labels it (the lane never does); then #4961 merges main. Head: the commit that adds this line, one past 4c1b43e9f061b657758d8367f6648de59b361664.
