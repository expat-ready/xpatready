# PF-4pa part 1 (R1.62): opening the draft PR was refused in the runtime lane

* Branch: `claude/runtime-pf4pa-activate`, head `6b9db9be28fbddfe7a95069399dbdfb20a2fee25` (from origin/main e298580f5).
* What it is: a client activates their portal account with a password: `POST /api/portal/invitations/:firmKey/:token/activate`, `ClientCredentialPort` (local scrypt, Sample; refusing Cognito adapter), one new table `platform_client_credential` (migration with rollback).
* Refused: `gh api repos/expat-ready/xpatready/pulls -X POST` (draft PR) was denied by this cloud session's permission prompt, twice (once in a compound command, once alone). Not routed around (brief: commit the verdict here, ask the Lead).
* Checks at this head: check_pf4pa_activation 46/0, check_pf4p_client_identity 67/0, check_pf12_walls 110/0, check_pf0p_ports 127/0, typecheck.mjs PASS (no new errors), graph.mjs exit 0, count-any 415 = base, pr-body-check PASS (one expected warning: no Completes line, not R1.62's last part).
* For the tech lead (information, not a request to act for this lane): the refusal is this session's own permission decision, so it goes back to the founder in this session; this lane does not ask another session to open the PR. Reviewer and breaker verdicts (P-303: a sign-in change) go in this file as they come.

## Review round 1 (head 6b9db9be28fbddfe7a95069399dbdfb20a2fee25)
* Reviewer (Opus, fresh context, REVIEW.md): **Approve**, 0 Important, 1 Nit, 0 Pre-existing. Re-ran check_pf4pa_activation 46/0, check_pf4p_client_identity 67/0, check_pf12_walls 110/0; own mutation (re-check in the transaction removed) failed the race test [200,200].
* Nit: `credential.ts` `set_at` from the wall clock, not PlatformClock: to be fixed with the breaker's findings in one push (then a new round).
* Notes for later rows (not findings): firmAllows at activation once PF-27 lands; a merge does not take the portal-access lock (PF-4pm); align the dead-link words, `hashOf` and `TOKEN` with #4572 once both are on main; part 2 should bound concurrent scrypt derivations (128 MiB each).
* Breaker: **Approve**, 0 Blocker, 0 Major, 7 Minor (m1 a status change without a void wins over an activation waiting on the account row: latent; m2 activation can race FO-9b's merge; m3 invisible characters past the email and only-spaces rules; m4 lone surrogates become one password; m5 clock skew; m6 a burst runs one scrypt each; m7 firm-key timing).
* **Round verdict: Approve 6b9db9be28fbddfe7a95069399dbdfb20a2fee25** (the worse of the two).

## Fixes after round 1: head 9d35ee537592362427beb98fb28463d5b16c7c37
* Nit, m1, m2, m3, m4 fixed, each with a test; check_pf4pa_activation 52/0. Each fix's mutation fails its test. m5-m7 are left for part 2 (the password door and its limiter), as listed in the PR body.
* Round 2 (P-277: the diff since 6b9db9be2): reviewer **Approve 9d35ee537592362427beb98fb28463d5b16c7c37** (0 Important, 1 Nit: the BLANK comment vs the 12-character count, moved to part 2 with its reason in the PR body; no deadlock cycle). Breaker **Approve 9d35ee537592362427beb98fb28463d5b16c7c37** (0 Blocker, 0 Major; m1-m4 closed, round-1 harness 12/0; new Minor n1: other invisible or confusable characters (U+034F, variation selectors, Hangul fillers, U+2800, controls; NFKC forms of the email) still pass the rules; n2: the only-spaces refusal shows the generic "This is not in the expected format." instead of the rule's words (`http/input.ts:44`), the test checks only the 422; n3 latent: a lost deadlock answers a bare 500, though no writer on this head takes the conflicting order).
* **Round 2 verdict: Approve 9d35ee537592362427beb98fb28463d5b16c7c37** (the worse of the two). This is the line to post on the PR once it exists: `Reviewer: Approve 9d35ee537592362427beb98fb28463d5b16c7c37`.
* Decision (A574, within the row's rules): n1, n2 and the round-2 Nit go into part 2's PR, which shares the password rules with the sign-in door: one rule set (NFKC, a blank class wider than \s and \p{Cf}, the minimum counted after removing blanks) and the rule's own words in the 422, each with a test. n3 is noted for PF-4pm and any writer that locks person then account. Reason: none breaks the row's Done when (12 to 256, not only spaces, not the email as written), and a push now would need a round 3. Type check at 9d35ee537: PASS.

## Hand-over: 2 Dec 12:55 IST (account switch about 13:30)
* State: code on `claude/runtime-pf4pa-activate` at 9d35ee537 (pushed); check_pf4pa_activation 52/0; reviewer Approve 9d35ee537; breaker round 2 not yet in. **No PR:** `gh api .../pulls -X POST` was refused by this cloud session's permission check three times, the third after the founder's and Lead 18's go-ahead (12:5x IST). A permission, so escalated, not routed around.
* Next step: whoever holds the permission opens the draft PR from `claude/runtime-pf4pa-activate` with the title "runtime: R1.62 — PF-4pa part 1: a client activates their portal account with a password (migration)" and the body below. Then: the isolated-copy pack and 1440 px walk, post `Reviewer: Approve <head>` (the worse of reviewer and breaker), ready, label, subscribe. Then PF-4pa part 2 once #4572 merges.

## PR body (pr-body-check PASS)

Migration: one new table, `platform_client_credential` (`20261202120000_platform-client-identity__pf4pa_client_credential`, additive, with its rollback). For the tech lead's schema read (one migration in flight, P-228).

**What and why.** This is R1.62 ("Client login portal; progress stream with 'last update'"), backlog row **PF-4pa part 1**: client activation with a password. Before this PR, nothing could redeem a portal invitation; PF-4p's local stand-in signed a client in by firm key and email alone. Now a client opens the link their firm sent, chooses a password, and is signed in. Their account becomes `ACTIVE`.

**R1.62's parts (as of origin/main e298580f5)**
| Part | Row | State |
|---|---|---|
| The client pool, the guard, own cases | PF-4p part 1 | merged |
| The progress stream's data | FO-14 | merged |
| Staff invite, resend, suspend, revoke, access state | PF-4pw | #4572 open (pr-suites red, label off) |
| **Activation with a password** | **PF-4pa part 1** | **this PR** |
| Sign-in with email and password | PF-4pa part 2 | next (touches `service.ts`, #4572's file: waits for #4572 to merge) |
| A person merge revokes the merged-away account and frees its email | PF-4pm | waits on a founder question (only B has an account) |
| Client portal screens + staff Portal access panel | PF-4ps (2 PRs) | concept #3771 open, for the Lead's approval |

**What changes**
* **The door:** `POST /api/portal/invitations/:firmKey/:token/activate` with `{password}` (`@PortalSignIn`; the token in the path). It lives in its own `PortalActivationController` in `client-identity/routes.ts`, so PF-4p's controller and its test app are unchanged.
* **Every dead link gets one answer:** a 404 with "This link no longer works. Ask your firm to send you a new one." That covers an unknown or malformed token, another firm's key, a used, voided or expired link, a merged-away person's link, and an account that is not `PENDING_ACTIVATION`. A closed firm gets PF-4p's 401 `FIRM_CLOSED`.
* **Password rules:** 12 to 256 characters, not only spaces or invisible characters, no lone surrogate, and not the account's email (compared in any letter case with spaces and invisible characters removed). Each refusal is a 422 naming `password`, and the link stays live.
* **One transaction** under PF-4pw's per-person lock (`portal-access:<firm>:<person>`), with the invitation row locked `FOR UPDATE` and checked again, the person row share-locked (a merge waits) and the account's status read again under its row lock. It writes:
  * the password;
  * the account `ACTIVE`, with `last_sign_in_at` set;
  * the link used, and every other live link of the account voided;
  * one `platform.client.activated` audit line as the client (`person:<id>`, CLIENT), with status before and after and how many other links were voided (no password, email or token);
  * one `SIGN_IN` event through FO-14's `recordPortalActivity` (source `portal`).
* **The answer** is a client session, the same shape as PF-4p's sign-in door. No staff notification (AG-15 §6).
* **`ClientCredentialPort`** (`client-identity/credential.ts`) has two adapters:
  * **local:** scrypt through `node:crypto` (no new package) into the new table. It stores the hash, salt and settings, never the password. A database check refuses a hash that is not base64.
  * **cognito:** refuses with PF-4p's "Client sign-in is not set up on this server yet." until the client pool is wired. Nothing is written and the link stays live.
  * The slow key derivation runs before the transaction opens, so the lock is held only for the writes.
* **Settings (Sample):** N=2^17, r=8, p=1. Source: OWASP Password Storage Cheat Sheet, summary at the top (`cheatsheets/Password_Storage_Cheat_Sheet.md` line 12, read 2 Dec 2026): "If Argon2id is not available, use scrypt with a minimum CPU/memory cost parameter of (2^17), a minimum block size of 8 (1024 bytes), and a parallelization parameter of 1." (Argon2id is not in `node:crypto`.)
* **PF-4p's test** (`check_pf4p_client_identity.ts`) gets one change: its rollback check now rolls this newer migration back first, newest first, because the new table references `platform_client_account`.
* **Not touched:** #4572's files (`staff/*.ts`, `service.ts`).

**Judgement calls (for the reviewer and the Lead)**
1. The token hash is written again here as `invitationHashOf` (the same SHA-256 of the UTF-8 token as #4572's `hashOf`), so this PR touches none of #4572's files. Once both are merged, one of the two can go (a nit for the later part).
2. The account-status check alone would refuse a used link after a normal activation. The used check also matters after a revoke and re-invite (AG-15-8), when the account is `PENDING_ACTIVATION` again; it has its own test.
3. Activation sets `last_sign_in_at` (it is a sign-in) but writes only the `activated` line, not also `sign_in`: the row asks for one line.

**Done when** (the row's part 1 lines; each a pass and a fail in `tests/check_pf4pa_activation.ts`, **52/0**, on a fake clock):
* A live link and a 12-character password → 200 with a session; the account `ACTIVE`, the link used, one line, one event; the session reads `/api/portal/me`.
* The same link again → 404 in the words, nothing changes; and a used link of a re-invited account → 404.
* A link 7 days and 1 second old → 404; one 6 days 23 hours old activates.
* After a Resend, the first link → 404 and the second activates; activating one of two live links voids the other.
* A link voided by a revoke, and a merged-away person's link → 404.
* Firm B's token on firm A's key, an unknown firm, a malformed or an unknown token → 404, and no line for a malformed one.
* 11 characters → 422 naming `password`, 12 pass; 257 refused, 256 pass; only spaces, twelve U+200B, twelve lone surrogates → 422; the email, also with a U+200B after it → 422; the link is still live after each.
* Two activations at once: one 200, one 404, one line, one event. A revoke or a merge committed while the activation waits → 404, nothing written (breaker m1, m2).
* No password, email or token in any audit line, log line or answer; the credential table holds a hash.
* With sign-in not local → 401 `SIGN_IN_NOT_SET_UP`, and the link stays live and later activates.
* The migration applies on an empty database and rolls back, and applies again with PF-12's wall. The demo-data copy runs at the isolated-copy step before the label.

Mutation: the expiry check removed from `liveLink` -> check_pf4pa_activation fails "a link 7 days and 1 second old → 404" and "a link 6 days 23 hours old activates" (42/2, exit 1)
Mutation: the used check removed -> check_pf4pa_activation fails "a used link of a re-invited account (PENDING_ACTIVATION again) → 404" and 2 more (43/3, exit 1)
Mutation: the voided check removed -> check_pf4pa_activation fails "after a Resend the first link → 404" (42/2, exit 1)
Mutation: the merged-away filter removed -> check_pf4pa_activation fails "a merged-away person's link → 404 in the words" (43/1, exit 1)
Mutation: the PENDING_ACTIVATION check removed -> check_pf4pa_activation fails "a live link of an account that is not PENDING_ACTIVATION → 404" (43/1, exit 1)
Mutation: the not-the-email rule removed -> check_pf4pa_activation fails "a password that is the account's email → 422" and 5 more (38/6, exit 1)
Mutation: the in-transaction re-check removed -> check_pf4pa_activation fails "two activations of one link at once → one 200, one 404" ([200,200]; 43/1, exit 1)
Mutation: voiding the other live links disabled -> check_pf4pa_activation fails "activating one of two live links voids the other" (44/2, exit 1)
Mutation: the account status re-read under its row lock removed -> check_pf4pa_activation fails "a revoke committed while the activation waits on the account row → 404" (50/2, exit 1)
Mutation: the person row's `for share` removed -> check_pf4pa_activation fails "a merge committed while the activation waits on the person row → 404" (51/1, exit 1)
Mutation: the email comparison back to `trim()` -> check_pf4pa_activation fails "the email with an invisible space after it (U+200B) → 422" and 6 more (45/7, exit 1)
Mutation: "not only spaces" back to `/\S/` -> check_pf4pa_activation fails "twelve invisible spaces (U+200B) → 422" and 5 more (46/6, exit 1)
Mutation: the lone-surrogate rule removed -> check_pf4pa_activation fails "twelve lone surrogates → 422" and 4 more (47/5, exit 1)
Mutation: `set_at` from the wall clock again -> check_pf4pa_activation fails "the credential's set_at is the app's clock" (51/1, exit 1)
Mutation: the closed-firm check removed -> check_pf4pa_activation fails "a closed firm's link → 401 FIRM_CLOSED" (43/1, exit 1)

**Checks**
* `check_pf4pa_activation.ts` 52/0 (exit 0) · `check_pf4p_client_identity.ts` 67/0 (exit 0).
* eslint on the changed files: clean. The two `firm-allows.ts` errors are already on main; that file is unchanged here.
* `module-cards.py pr`: PASS.
* Type check (`typecheck.mjs`, 12 GB heap as CI): PASS, no new errors (api 15 known, web 0) · `graph.mjs --check`: exit 0 · `count-any.mjs`: 415 = base.
* `run-suites.sh --changed` chose all 821 suites (a migration is shared), so only the touched files' suites were run here: `check_pf12_walls.ts` 110/0 (the new table's wall) · `check_pf0p_ports.ts` 127/0 (migrate diff). The PR's own check runs the rest.
* **Round 1 on 6b9db9be28fbddfe7a95069399dbdfb20a2fee25:** Opus reviewer Approve (0 Important, 1 Nit); breaker Approve (0 Blocker/Major, 7 Minor). Fixed in the next commit: the Nit (`set_at` on PlatformClock), m1 (status read again under the account row lock), m2 (person row `for share`, so a merge waits), m3 (invisible characters in the email comparison and the "not only spaces" rule) and m4 (lone surrogates refused). Each has a test. Left for part 2 (the password door and its limit): m5 (a `sessions_ended_at` over 60 s in the future spends the link while the token is refused: clock skew only), m6 (a burst on one link runs one scrypt each, about 128 MiB: part 2's limiter should bound concurrent derivations), m7 (timing shows whether a firm key exists, not whether a link does). Round 2 reads the diff since 6b9db9be2.
* **Round 2 on 9d35ee537592362427beb98fb28463d5b16c7c37** (the diff since 6b9db9be2, P-277): Opus reviewer Approve (0 Important, 1 Nit; no deadlock cycle with FO-9b's merge, #4572 or PF-4p's sign-in). Breaker: running. The type check at this head: PASS (no new errors).

Rules settled:
* Activation sets a password and makes the account ACTIVE: AG-15-3@52d17b88
* A link lasts 7 days and works once: AG-15-1@d3824e2e
* A new link comes only through the firm's Resend, and the earlier link dies: AG-15-2@17a2e9b8
* Re-invite after revoke: an old used link stays dead: AG-15-8@886b46c0
* The client is the actor on the audit line: AG-15-38@dd5c3dc8
* Password rules (12 to 256, length first, no composition rules): domain/requirements-2026-11-02/01-techno-functional/03-Doc-1-Platform-Foundation.md (§3.7, line 892)
* Portal sign-in is the platform's client plane: P-584
* The scrypt settings are labelled Sample and cited (OWASP): P-170

Checks changed: `check_pf4p_client_identity.ts`'s rollback check now first rolls back PF-4pa's newer migration, because the new table references `platform_client_account` and a real rollback runs newest first. Its assertions are unchanged (67/0).

Stop after 3 tries on the same test, then ask the tech lead.

Docs read: node@22.23.5 crypto.scrypt options N, r, p, maxmem ("It is an error when (approximately) 128 * N * r > maxmem. Default: 32 * 1024 * 1024") (https://raw.githubusercontent.com/nodejs/node/v22.x/doc/api/crypto.md)

Card: `platform/MODULE.rows/PF-4pa.md` and `features/MODULE.rows/PF-4pa.md` add the table, the entry points and the test (P-712); no frozen line touched.

**Explainer**
What changed: a client can now open the invitation link their firm sent, choose a password and land signed in to the portal.
Why: R1.62 is a client login portal; until now invitations could be sent (#4572) but not redeemed.
What could break: the PF-4p rollback check now has to roll this migration back first, which this PR does. A server without `PLATFORM_IDENTITY=local` refuses activation in words, as PF-4p already refuses client sign-in there.

**On the demo:** there is nothing to click yet. Staff send links only through #4572 (not merged), and the Activate screen is PF-4ps. After both, a link from the demo inbox opens the Activate page. **Cost:** US$0; live AI off.

**Decisions (founder A574: decided within the written rules, with the reason)**
* Round 2's Nit (`activation.ts:43`'s comment says spaces and invisible characters do not count, while the 12-character minimum counts them) is not pushed now: the row's rule is "12 to 256 characters", which this meets, and one more push means round 3, which needs the Lead's leave. It goes into part 2's PR, where the password rules are shared with the sign-in door: reword the comment, or count the minimum after removing those characters.
* m5–m7 go to part 2 (the password door and its limiter): they concern sign-in pacing and clock skew, which part 2's Done when already covers (the limit and the floor). Part 2 also refuses lone surrogates (round 2's note), so a sign-in cannot match a stored U+FFFD password.

**Questions**
* **Question for the tech lead:** this is a migration while #4572 has none. Is another migration in flight that should go first (P-228)? My recommendation: this one can go in alongside, because it only adds a new table.
* Breached-password screening (requirements Doc 1 §3.7) is not built here, as the row says (Question 1 on the row, for the founder, covering all three sign-in groups).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-4pa only as this row), open PRs ("PF-4pa", "activation portal": only #4572 and #3771, neither builds this API), main's `client-identity/` (no `/activate`, no writer of `platform_client_invitation`, no client password) and qa/BUGS.md: none.

---
_Generated by [Claude Code](https://claude.ai/code)_
