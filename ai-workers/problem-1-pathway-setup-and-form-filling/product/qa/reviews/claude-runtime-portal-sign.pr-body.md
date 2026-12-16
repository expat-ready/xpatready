Title: migration: runtime: CP1-PORTAL-SIGN (R1.62, R1.55) — a signed-in client's agreement to-do opens signing and comes back done

Migration: two nullable columns on `fo_signer` (front-office signing's own table), one check, one unique index; additive (`20261216020000_front-office-signing__cp1_portal_sign`, with `rollback.sql`). The Lead reads it (P-601). In flight beside it: #6780's migration, which adds a new table only (P-228: two additive migrations on different tables).

**What and why.** GJ10's signing door (R1.62, client portal; R1.55, signing: re-issue; CP-1-53; CP1-D4, AG05-D1; Lead 18 on #6716). A client with an agreement to sign could do it only from the emailed link. Signer tokens are minted only at a staff send, requests hang off a retainer or a prospect (not a case), and the sign page had no way back to the portal.

**Plan.**
1. Inside front-office signing, through its public interface (`api/src/front-office/signing/portal.ts`, `@PortalClient`):
   * `GET /api/portal/cases/:id/agreements`: the client's own open signature requests on one of their cases. The case must be their own, its portal on and the case open (`ClientIdentity.case`). The requests are those of the case's won prospect (`case_client.prospect_id`): a retainer or consultation agreement still at its current version, or an uploaded document. The client's own `fo_person` must be a CLIENT signer who has not signed or declined, and the request still SENT or VIEWED and not expired.
   * `POST /api/portal/cases/:id/agreements/:requestId/link`: a fresh link for the **same** request and version. Only its sha256 is kept (`fo_signer.portal_link_sha256`; a new issue replaces the portal's earlier one). One audit line `signing.portal_link_issued` as the client. The emailed link is untouched. The answer is the sign page's path with `?back=/portal/<firm key>`.
   * Anything else (another recipient's or client's request, signed, declined, replaced, expired, a portal-off or closed case, a malformed id) is the portal's one 404.
2. The door (`door.ts`) opens a link by either hash, with every rule unchanged (code, consent, session, decline). A portal link offers no pay step (the portal's payment door is CP1-PORTAL-PAY), so it never binds an invoice.
3. The sign page (`public-sign/sign-page.tsx`) reads `?back=` and keeps it only when it is a portal path (`portalBack` in `contract.ts`). Once signed it goes back there by itself, and a signed link's page shows "Back to your portal".
4. **After #6805 merges** (the brief: `api/src/portal-todos.ts` is not touched before): `portal-todos.ts` lists the agreements as agreement to-dos (status "To sign"); portal Home opens one through the link and comes back to Home with the to-do gone. Then `tests/check_cp1_portal_sign_browser.ts`.

**Status.** Steps 1-3 built and tested (`check_cp1_portal_sign.ts` 18/18; every `fo6*` check unchanged and green). **Blocked:** step 4 waits on #6805 (open, not merged, 13 Dec); then this branch merges main and finishes it. Reviewer and breaker run once the whole row is built.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the open PRs (GitHub API, 13 Dec: #6805 is CP1-PORTAL-Q, #6780 AG17-OFFER, neither this), and main's code (`portal_link`, `/agreements`, `back=`); none.

Docs read: none (no new library API: NestJS decorators, Prisma `findMany`/`$transaction` and React Router `useSearchParams`/`useNavigate`/`Link` as already used in these modules).

Done when (the row), status of each condition:
* `tests/check_cp1_portal_sign.ts` and `tests/check_cp1_portal_sign_browser.ts`, each with a pass and a fail:
  * a Sample client's agreement to-do opens the signing page for their own recipient, they sign, return to Home and the to-do is gone or shown done (pass): API part ✔ (S2, S3); the to-do and Home: step 4
  * another recipient's or another client's request, a declined or replaced version, and a portal-off case → the one 404 (fail): ✔ (S1, S5)
  * the emailed link still signs after the portal issue: ✔ (S2, S4)
  * a return address outside the portal is ignored: ✔ (S0); in the browser: step 4
  * one audit line per issue: ✔ (S2, S5: a refusal writes none)
* `tests/check_fo6*` signing checks pass unchanged: ✔ (all 14, below)
* breaker run (permissions): to run

Stop after 3 tries on any failing test. Used: `check_cp1_portal_sign.ts` 3 runs, both failures the test's own setup (an Individual prospect takes one person; an expiry must stay after the send), never the code.

## Checks and results
* `tests/check_cp1_portal_sign.ts` on an isolated copy (`zsh studio/tools/isolated.sh runtime_sign 4436 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local`): exit 0, **18/18**.
* `tests/check_fo6*`, unchanged, at the step 1 head:
  * standalone (`tsx --tsconfig studio/api/tsconfig.json`): `check_fo6_signing` 47, `_signing_api` 71, `_signing_port` 17, `_door_code` 24, `_fake_page` 18/18, `_4d_signed_downloads` 25, `check_fo6d_any_document` 42, `check_fo6j_sign_then_pay` 58, `check_fo6v_adapter` 54, `check_fo6v_bind` 30: each exit 0, 0 failed.
  * on isolated copies: `check_fo6_door` 42/42 (4436); `check_fo6cs_signing_page_browser` 86/86 and `check_fo6j_pay_step_browser` 40/40 (fresh copy 4437). On 4436, run right after the door suite, fo6cs's three BR-7 lines read the door's per-address miss limit (429, by design) instead of the 404; on a fresh copy they pass.
* `tests/check_cp1_portal_todo.ts` unchanged: 20/20.
* `product/tools/check-migration-additive.sh`: 59 passed, 0 failed. `graph.mjs --check`: exit 0. `count-any.mjs`: 413, the base's 413.
* `npm run typecheck`: no new type errors (15 known on main, 0 new).

**On the demo:** (after step 4) sign in to the client portal at `/portal/sample-firm` as a Sample client whose case has the portal on and an agreement sent to them. Under "To do", open the agreement: the signing page opens. Sign it: you are back on Home and the to-do has gone. The emailed link still works.

Cost: US$0 (no model call, no vendor call). Questions: none.
