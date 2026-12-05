**What and why.** Item R1.62 ("Client portal"), backlog row PF-4pa, part 2 of 2: a client whose account is active signs in again with email and password. Before this PR a client could only get a session by activating an invitation (part 1, #4656) or through the local stand-in, which takes no password.

**What changes**
* New `POST /api/portal/session/sign-in` with `{firmKey, email, password}` (`@PortalSignIn`), in its own file `client-identity/sign-in.ts` (`ClientPasswordSignIn`) and its own controller (`PortalSignInController`, as activation's), so it doesn't collide with #4572's edits to `service.ts` and no suite that mounts only `PortalController` needs the password port.
* A wrong password, an unknown email, an unknown firm, another firm's key and a try over the limit all get the same answer: 401 `SIGN_IN_REFUSED`, "That didn't work. If you're sure of your password, wait 15 minutes and try again." (Lead 6's ruling, QA-831 on #4738: never words that tell a person their right password is wrong; OWASP's generic responses). It never comes sooner than the staff door's `MIN_REFUSAL_MS` (250 ms, Sample, reused from `identity/session/sign-in.ts`). An unknown email or firm also derives one key, so it costs the same as a known account.
* PF-4p's words are said only after the right password: `SUSPENDED` → 401 `CLIENT_PAUSED`, `REVOKED` → 401 `CLIENT_REVOKED`, not yet active → `CLIENT_NOT_ACTIVE`, and a closed firm → `FIRM_CLOSED`. A merged-away record (FO-9b) gets 401 `CLIENT_MERGED` in #4572's words. Until #4572 merges, a copy of those words is in `sign-in.ts` (`MERGED`), and it becomes one copy once #4572 lands.
* A sign-in takes the account row lock and the person row share lock, then moves `last_sign_in_at`, writes one audit line `platform.client.sign_in` as the client (`person:<id>`, CLIENT) and records one `SIGN_IN` event through FO-14's `recordPortalActivity`, all in one transaction. A refused try on a known account writes `platform.client.sign_in_refused` with no email and no password. An unknown email, an unknown firm and a try over the limit write no line.
* Limit (Sample, the same as the staff door's per email and address): 5 tries per email and address in 15 minutes. The staff door's `Tries` counts each try before any await, and a success gives its try back. Over the limit the answer is the same 401, and the password port is not asked. The address is the staff door's `signInAddressOf`.
* When sign-in is not local (no client pool wired yet), the door answers 401 `SIGN_IN_NOT_SET_UP` before it reads the body.
* `service.ts` gains only a trailing re-export (`clientEmailOf`, `refuseClientStatus`), so the email rules and the status words stay in one place.
* Part 1's three deferred review Nits:
  1. the `BLANK` comment in `activation.ts` now says blanks count toward the length;
  2. the two race tests poll `pg_locks` for the waiting lock instead of sleeping 1000 ms;
  3. `claude-runtime-pf4pa-activate.reviews.md` now says #4656 merged.

**Plan** (as built): `sign-in.ts` → `PortalSignInController` in `routes.ts` → wiring in `features/platform-client-identity.ts` → Part 2 cases in `tests/check_pf4pa_activation.ts` → `PORTAL_DOORS` in `check_forms_qa53.ts` → `MODULE.rows/PF-4pa.md`.

**Done when** (every Part 2 line of BACKLOG PF-4pa has a pass and a fail case in `tests/check_pf4pa_activation.ts`, on a fake clock; `check_forms_qa53` lists the new door; ci is green):
* the right email and password → a session (pass); a wrong password and an unknown email → the same 401 body, each no sooner than the floor (fail);
* a refused try writes one `sign_in_refused` line on a known account (fail) and none on an unknown email (pass);
* a suspended account with the right password → 401 `CLIENT_PAUSED`, and a revoked one → `CLIENT_REVOKED` (fail). The same account active again signs in (pass);
* the 6th wrong password in 15 minutes from one address → 401 without asking the port, even with the right password (fail). Another address, and the same address after 15 minutes, pass;
* a sign-in moves `last_sign_in_at` and writes one `SIGN_IN` event (pass);
* another firm's key with this email → the same 401 (fail). Firm B's own key signs its client in (pass);
* Copilot on #4759: a firm closed during the sign-in → `FIRM_CLOSED`, nothing written (fail), and open again it signs in (pass); every sign-in and activation answer is `Cache-Control: no-store`;
* QA-831: every refusal, the limited try included, answers the one neutral message (pass), and none says "don't match" (fail);
* `check_forms_qa53`: `PORTAL_DOORS` has `POST /api/portal/session/sign-in` with its exact 401.

Stop after 3 tries on any one failing check, then ask the tech lead.

Mutation: the limit check removed (`if (limited || !body.password` → `if (!body.password`) -> check_pf4pa_activation fails "PF-4pa part 2 fail: the 6th try in 15 minutes from that address, with the right password → the same 401, the port not asked" (75/1, exit 1)
Mutation: the old refusal words put back (`"That email and password don't match."`) -> check_pf4pa_activation fails "PF-4pa part 2 fail (QA-831): no refusal says the email and password don't match" and 8 more (69/9, exit 1)
Mutation: the firm's DELETED check inside the transaction removed (Copilot #4759) -> check_pf4pa_activation fails "a firm closed while the sign-in waits on the firm row → 401 FIRM_CLOSED" (81/1, exit 1)
Mutation: no-store removed from the sign-in route (Copilot #4759) -> check_pf4pa_activation fails "a sign-in's answer with a session is Cache-Control: no-store" and 1 more (80/2, exit 1)
Mutation: the floor removed from the unknown email/firm path (`settle` dropped in `dummy`) -> check_pf4pa_activation fails "an unknown email → 401 … no sooner than the floor" and 2 more (73/3, exit 1)

**Checks** (each exit 0; `run-suites.sh --changed` picked every suite that names any `service.ts` or `routes.ts`, so only the touched files' suites ran here and the PR's check runs the rest): `check_pf4pa_activation.ts` 82/0 · `check_pf4p_client_identity.ts` 67/0 · `check_forms_qa53.ts` 52/0 on an isolated copy (`isolated.sh runtime_signin 4471`) · `graph.mjs --check` exit 0 · `count-any.mjs` 415 = base. Full-project `tsc --noEmit` runs out of memory in this cloud container (8 GB heap, exit 134), so ci's typecheck is the one that counts.

**On the demo:** there's no screen yet (the sign-in page is PF-4ps, #3771). At :4400 it's an API call only: `POST /api/portal/session/sign-in` with `{"firmKey":"<firm key>","email":"<client email>","password":"<their password>"}` after an activation.

**Cost:** US$0. **Context share:** this session ~35%.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (records PRs too), main c2ed00c1e's `api/src/platform/client-identity`, and qa/BUGS.md. None found: #4656 (part 1) merged, and no other PR is on PF-4pa. #4572 (PF-4pw, open) touches `client-identity/service.ts` and `check_forms_qa53.ts` too, not only `staff/*.ts`. This PR adds only a trailing export line to `service.ts` and one entry to `PORTAL_DOORS`, so whichever merges second resolves a one-line conflict in `check_forms_qa53.ts`.

Docs read: none (no new library API; `Tries`, `MIN_REFUSAL_MS`, `signInAddressOf`, `ClientCredentialPort` and `recordPortalActivity` are this repository's own)

Rules settled: a client signs in again with email and password (AG-15-3), the sign-in is audited as the client (AG-15-38) and recorded as portal activity (FO-14), and portal login is platform identity behind the firm wall (P-584 (4)).

No `Completes:` line: R1.62 still waits on PF-4pw (#4572), PF-4pm and the portal screens (PF-4ps). This PR finishes PF-4pa only.

Card: `platform/MODULE.rows/PF-4pa.md` adds the entry point. No frozen line is touched.

**Questions** (carried from the row unchanged, for the tech lead to take to the founder):
1. Breached-password screening (Doc 1 §3.7, FOUNDER-CONFIRM) isn't built here, nor on the staff and firm doors. Recommendation: one founder item for all three sign-in groups.
2. Re-asking a firm's portal consent at activation (AG-15-8): main has no firm portal-consent setting yet. Recommendation: a later row once that setting exists.

Unconfirmed: no counsel. The limit and the floor are Sample (as the staff door's).

**Explainer**
What changed: a client with an active portal account can sign in again with their email and password; a wrong try gets one plain refusal, and too many tries are refused for 15 minutes.
Why: R1.62 needs clients to come back to their portal; until now a password was only set at activation and never used again.
What could break: nothing changes for staff sign-in or for activation; only a new door is added. The local stand-in door stays local-only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo4fQyuiAVK7Z4xHDf
