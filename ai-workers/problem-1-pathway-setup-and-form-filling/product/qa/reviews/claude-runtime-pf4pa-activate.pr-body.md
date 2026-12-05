<!-- The draft PR's title and body for branch claude/runtime-pf4pa-activate (PF-4pa part 1, R1.62), kept here because opening the PR was refused on 2 Dec (auto mode classifier: [Undermining Oversight]). Open the draft from this file once AGENTS.md rule 1's clarification is on main. -->

Title: runtime: R1.62 — PF-4pa part 1: a client activates their portal account with a password (migration: platform_client_credential)

migration: `20261202120000_platform-client-identity__pf4pa_client_credential` (one new, empty table; additive).

**What and why.** Item R1.62 ("Client portal"), backlog row PF-4pa, part 1 of 2: a client opens the invitation link, sets a password and is signed in. Before this PR, nothing redeemed a portal invitation: PF-4p's local stand-in signed a client in by firm key and email only. Part 2 (sign-in again with email and password) is the next PR.

**What changes**
* `POST /api/portal/invitations/:firmKey/:token/activate` with `{password}` (`@PortalSignIn`; the token in the path). One transaction: PF-4pw's per-person advisory lock, the invitation row `FOR UPDATE`, the person row `FOR SHARE` (a merge waits), the account row `FOR UPDATE` with its status read again.
* Every dead link is the one 404 "This link no longer works. Ask your firm to send you a new one.": unknown or malformed token, another firm's key, used, voided, expired (7 days), resent-away, a merged-away person's, an account not `PENDING_ACTIVATION`. A closed firm answers PF-4p's 401 `FIRM_CLOSED`.
* On success: the account `ACTIVE`, the link used, every other live link of the account voided, one audit line `platform.client.activated` as the client (`person:<id>`, CLIENT; status before and after; no password, email or token), one `SIGN_IN` event through FO-14's `recordPortalActivity`, and a client session in the answer. No staff notification.
* Password rules (Doc 1 §3.7; the same 12–256 as `firms/signup.ts`): 12 to 256 characters, not only spaces or invisible characters, not the account's email (compared after NFC, lower case, spaces and invisible characters removed), no lone surrogates. Each a 422 naming `password`; the link stays live.
* New `ClientCredentialPort` (`setPassword`, `verify`): the local adapter keeps a scrypt hash (`node:crypto`; N=2^17, r=8, p=1, the OWASP Password Storage Cheat Sheet's scrypt line; Sample) in the new table `platform_client_credential` (PF-12's wall; a CHECK keeps it base64 only). The Cognito adapter refuses with "Client sign-in is not set up on this server yet." and the link stays live.

**Plan** (as built): schema + migration and rollback → credential port and adapters → activation service and route → wiring in `features/platform-client-identity.ts` → module-row pages → `tests/check_pf4pa_activation.ts`.

**Done when** (row PF-4pa, part 1; each line a pass and a fail in `tests/check_pf4pa_activation.ts`, 52/0, on a fake clock):
* a live link and a 12-character password → 200 with a session; `ACTIVE`, link used, one line, one `SIGN_IN`; the session reads `/api/portal/me`;
* the same link again → 404 in the words, nothing changes; 7 days + 1 s → 404, 6 days 23 h passes;
* after a Resend the first link → 404, the second activates; a revoke-voided link and a merged-away person's link → 404;
* firm B's key with firm A's token → 404; a malformed token → 404 and no line;
* 11 → 422 naming `password`, 12 pass; 257 refused, 256 pass; only spaces → 422; the email → 422; the link still live after each;
* two activations at once: one 200, one 404, one line;
* no password, email or token in any audit line, log line or answer; the credential table holds a hash;
* `PLATFORM_IDENTITY` not local → the Cognito adapter's refusal, the link still live;
* the migration applies on empty and demo-data copies and rolls back.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: the account status re-read under its row lock removed (`activation.ts`, `acct?.status !== "PENDING_ACTIVATION"` → `!acct`) -> check_pf4pa_activation fails "PF-4pa fail (breaker m1): a revoke committed while the activation waits on the account row → 404" (50/2, exit 1)
Mutation: the merged-away check under the person lock removed (`!person?.live` → `!person`) -> check_pf4pa_activation fails "PF-4pa fail (breaker m2): a merge committed while the activation waits on the person row → 404" (51/1, exit 1)
Mutation: the other live links not voided (the `updateMany` matches no row) -> check_pf4pa_activation fails "PF-4pa pass: activating one of two live links voids the other" (51/1, exit 1)
Mutation: the lone-surrogate rule removed -> check_pf4pa_activation fails "a password that is twelve lone surrogates → 422 naming password" and 4 more (47/5, exit 1)

**Reviews**
* Round 1 (reviewer + screen-breaker, on 6b9db9be2): breaker m1–m4 and one review nit, all fixed in 9d35ee537 with a test each (m1 status re-read under the account lock; m2 person row `FOR SHARE`; m3 invisible characters in the email check and a password of only them; m4 lone surrogates; nit `set_at` from `PlatformClock`).
* Round 2 (reviewer, diff-only 6b9db9be2..9d35ee537, head 0ebca4929 = that + a pure merge of main): **Approve**, 0 Important, 2 Nits:
  * Nit 1: the comment on `BLANK` (`activation.ts:43`) says blanks do not count as characters, but `.min(12)` counts them. Not changed in this PR (a new push would need a new round); the comment is corrected in part 2. Counting only non-blank characters toward the minimum is a standards question, not taken here.
  * Nit 2: the two race tests sleep 1000 ms instead of polling `pg_locks` for the waiting lock. Part 2 replaces the sleep with a poll.

**Checks** (each exit 0; `run-suites.sh --changed` chose all suites after the main merge, so only the touched files' suites ran here, the PR's check runs the rest): `check_pf4pa_activation.ts` 52/0 · `check_pf4p_client_identity.ts` 67/0 · `graph.mjs --check` exit 0 · `count-any.mjs`: 415 = base.

**On the demo:** no screen yet (the Activate page is PF-4ps, #3771). At :4400 an API call only: a client's invitation link from PF-4pw (#4572), then `POST /api/portal/invitations/<firm key>/<token>/activate` with `{"password":"<12+ characters>"}`.

**Cost:** US$0. **Context share:** this session ~15%.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (records PRs too), main's `api/src/platform/client-identity`, qa/BUGS.md; none (PF-4p's row names this as its second PR; #4572 PF-4pw only checks a link; #3771 is the screen concept).

Docs read: node@24 crypto.scrypt N, r, p, maxmem (https://nodejs.org/docs/latest-v24.x/api/crypto.html; build session 2 Dec, the maxmem rule cited at credential.ts:30)
Docs read: OWASP Password Storage Cheat Sheet, scrypt line (https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html; read 2 Dec, cited at credential.ts:3)

Rules settled: setting a password makes the account ACTIVE (AG-15-3), the link is single-use for 7 days and a Resend kills the earlier one (AG-15-1, AG-15-2), activation is audited as the client (AG-15-38), portal login is platform identity behind the firm wall (P-584).

The password rules follow requirements Doc 1 §3.7, and breached-password screening stays open (Question 1).

No `Completes:` line: this is part 1 of 2; part 2 (sign-in with a password) completes PF-4pa's share of R1.62.

Card: `platform/MODULE.rows/PF-4pa.md` and `features/MODULE.rows/PF-4pa.md` add the table, entry points and test (P-712); no frozen line touched.

**Questions** (from the row, unchanged; for the tech lead to carry to the founder):
1. Breached-password screening (Doc 1 §3.7, FOUNDER-CONFIRM): not built here, nor on the staff and firm doors on main. Recommendation: one founder item for all three sign-in groups.
2. Re-asking a firm's portal consent at activation (AG-15-8): main has no firm portal-consent setting. Recommendation: a later row once that setting exists.

Unconfirmed: no counsel.

**Explainer**
What changed: a client who got a portal invitation can open its link, choose a password and is signed in; the account becomes active and the link stops working.
Why: R1.62 needs clients to get into their portal on their own; the invitation alone did nothing until now.
What could break: an invitation link now works only once and only while the account waits for activation; a link that used to be checked with PF-4pw's GET still answers the same there.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnk3E1SJsjKK1Vfnm9
