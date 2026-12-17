Title: migration: runtime: CP1-PORTAL-SIGN (R1.62, R1.55) — a signed-in client's agreement to-do opens signing and comes back done

Migration: two nullable columns on `fo_signer` (front-office signing's own table), one check, one unique index; additive (`20261216020000_front-office-signing__cp1_portal_sign`, with `rollback.sql`). The Lead reads it (P-601). In flight beside it: #6780's migration, which adds a new table only (P-228: two additive migrations on different tables).

**What and why.** GJ10's signing door (R1.62, client portal; R1.55, signing: re-issue; CP-1-53; CP1-D4, AG05-D1; Lead 18 on #6716). A client with an agreement to sign could do it only from the emailed link. Signer tokens are minted only at a staff send, requests hang off a retainer or a prospect (not a case), and the sign page had no way back to the portal.

**Plan.**
1. Inside front-office signing, through its public interface (`api/src/front-office/signing/portal.ts`, `@PortalClient`):
   * `GET /api/portal/cases/:id/agreements`: the client's own open signature requests on one of their cases. The case must be their own, its portal on and the case open (`ClientIdentity.case`). The requests are those of the case's won prospect (`case_client.prospect_id`): a retainer agreement still at its current version, or an uploaded document (a consultation agreement keeps its own page and emailed link: review finding 1). The client's own `fo_person` must be a CLIENT signer who has not signed or declined, and the request still SENT or VIEWED and not expired.
   * `POST /api/portal/cases/:id/agreements/:requestId/link`: a fresh link for the **same** request and version. Only its sha256 is kept (`fo_signer.portal_link_sha256`; a new issue replaces the portal's earlier one). One audit line `signing.portal_link_issued` as the client. The emailed link is untouched. The answer is the sign page's path with `?back=/portal/<firm key>`.
   * Anything else (another recipient's or client's request, signed, declined, replaced, expired, a portal-off or closed case, a malformed id) is the portal's one 404.
2. The door (`door.ts`) opens a link by either hash, with every rule unchanged (code, consent, session, decline). A portal link offers no pay step (the portal's payment door is CP1-PORTAL-PAY), so it never binds an invoice.
3. The sign page (`public-sign/sign-page.tsx`) reads `?back=` and keeps it only when it is a portal path (`portalBack` in `contract.ts`). Once signed it goes back there by itself, and a signed link's page shows "Back to your portal".
4. `api/src/portal-todos.ts` lists the agreements as agreement to-dos (kind "agreement", status "To sign", door "sign", id `<case>~sign:<request>`; `PortalSigning.todosOf`, signing's public interface; none when the signing feature is not bound). They carry no due date: a request's expiry is not a day the firm set. Portal Home's Sign button asks signing's own link door for the page's path and goes there; once signed, the sign page comes back to Home and the to-do is gone. A Sign on an agreement that ended since Home loaded says so in the To do section, with focus on it. No second door in `portal-todos.ts`.
5. Ten issues of one agreement a minute for a client account, then 429 with nothing written (as the pay door's limit, break m2 on #7188; Sample number).

**Status.** The whole row is built (16 Dec). Main merged at 6efab17055: one conflict, `sign-page.tsx` (QA-1112's "What to do next" kept beside the portal's back link). The migration is re-dated to `20261216020000_front-office-signing__cp1_portal_sign`, after main's newest (`20261216010000`); its SQL is unchanged. The step 4 work the earlier lane kept local (13 Dec) was never pushed and is rebuilt here.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the open PRs (GitHub API, 13 Dec: #6805 is CP1-PORTAL-Q, #6780 AG17-OFFER, neither this), and main's code (`portal_link`, `/agreements`, `back=`); none.

Docs read: none (no new library API: NestJS decorators, Prisma `findMany`/`$transaction` and React Router `useSearchParams`/`useNavigate`/`Link` as already used in these modules).

Done when (the row), each condition and the test that proves it:
* `tests/check_cp1_portal_sign.ts` and `tests/check_cp1_portal_sign_browser.ts`, each with a pass and a fail:
  * a Sample client's agreement to-do opens the signing page for their own recipient, they sign, return to Home and the to-do is gone (pass): ✔ API S1t, S2, S3; browser B1, B2, B3
  * another recipient's or another client's request, a declined or replaced version, and a portal-off case → the one 404 (fail): ✔ S1, S1t, S5; browser B1 (Bea's is no to-do), B6
  * the emailed link still signs after the portal issue: ✔ S2, S4; browser B5
  * a return address outside the portal is ignored: ✔ S0; browser B4
  * one audit line per issue: ✔ S2, S5 (a refusal writes none), S6 (a 429 writes none)
* `tests/check_fo6*` signing checks pass unchanged: ✔ (below)
* breaker run (permissions): see the Reviewer line on the PR

Mutation: the `personId: c.personId` filter removed from `PortalSigning.open` (`signing/portal.ts`) -> `check_cp1_portal_sign.ts` S1 fail and S5 fail (Bea's request listed and linked) fail.

Stop after 3 tries on any failing test. Used: `check_cp1_portal_sign.ts` 3 runs on 13 Dec (the test's own setup, never the code); `check_cp1_portal_sign_browser.ts` 3 runs on 16 Dec (two failures were the check's own: the to-do list folds after five, and a wrong heading expectation; never the code).

## Review round 1 (head cd1bb884ed), each finding answered once
* Reviewer 1, Important (a consultation agreement could be signed through the general door after its booking was cancelled): fixed. `PortalSigning.open` lists retainers and uploaded documents only; S8 proves a consultation request is not listed, is no to-do and gives the one 404 (the kind set on a stored row, a stand-in, said).
* Reviewer 2 and breaker N2, Important (no retainer in the checks): fixed. S7 sends a retainer through FO-5's real routes, lists, issues, replaces it through the real Edit and resend (PATCH, then Send), and signs version 2 from its portal link. The real Edit cancels the old request itself, so the `currentVersion` comparison is a second guard that no real route can reach alone.
* Reviewer 3, Important (the portal link's hash in the personal-data export): fixed. `person-export/services.ts` drops `portalLinkSha256`; `check_pf26_services_money_export.ts` seeds one and fails without the fix (18 passed, 1 failed), passes with it (19/19).
* Breaker I1, Important (a long title made Home scroll sideways at 375 px): fixed. The door button wraps inside its row; browser B7 proves a 140-character title at 375 px and at 1024 px with 200 % zoom.
* Reviewer nit 5 (S6's wording): fixed. Reviewer nit 4 (`data-todo-pay-failed` reused by Sign): left, the pay checks read that attribute. Reviewer nit 6 (one read per signer): left, a client has a handful of open agreements.
* Breaker N1 (a second tab's Sign replaces the first tab's link; the first tab then reads "This link does not work." though its signature was recorded): left as a nit, for the Lead to row if wanted.
* Reviewer's question, work left out: a closed case is refused in code (`prospectOf`), with no check of its own (the breaker tried it by hand: the one 404).

## Review round 2 (head 739553f5cb, diff only)
* Reviewer: Block, one new Important (finding 7): round 1's four code fixes hold, but S8 as written would also pass on the unfixed code (its stand-in was an uploaded document, not a retainer record). Fixed in the commit after 739553f5cb, a test-only change: S8 now gives the sent retainer's own record and request the kind CONSULTATION and puts them back. Mutation run on an isolated copy: with `open()`'s kind filter removed, S8 fails (27/28: listed, a to-do, link 200); with the fix, 28/28.
* Breaker: Approve, nothing still breaks (long titles at 320 to 1024 px and 200 % zoom; a consultation request; the export).
* Two rounds are used (REVIEW.md §6). The commit after 739553f5cb has no review of its own: a third look needs the Lead's `Lead allows round 3:` line or a fresh reviewer.

## Fresh reviewer, round 1 (whole head dc2c47f10a, after a clean merge of main at beb6ba6537; REVIEW.md §6), each finding answered once
* Fresh reviewer: Changes. Important 1: nothing proved that a portal link never binds a sign-then-pay invoice (`door.ts` `f.viaPortal`); S3's 409 on `/pay` came back with or without the guard. Fixed in the next commit with a test: S9 issues a real invoice for Client A through FO-7b's staff routes before version 2 is signed from the portal; the portal link then answers SIGNED and binds nothing, and the emailed link of the same request still offers it (TO_PAY) and binds it. Mutation run on an isolated copy: with `f.viaPortal` removed, S9 fails twice (the portal link answers TO_PAY and binds; the emailed link reads REPLACED); with it, 31/31.
* Breaker: Changes. Important 1: the firm's full data download (firm export, signers section) held `portal_link_sha256`; `SECRET_FIELD` does not match its name and the signers entry held back only `code_sha256` and `session_sha256`. Fixed: `front-office/export/sections.ts` holds it back too. Test S10 builds the signers section with the real exporter on the copy: it failed before the fix (the column and a live hash present, 30/31) and passes after.
* Breaker Nit (Back after a portal signature showed the dead signing frame and an active "Decline to sign"): fixed, the return replaces the sign page in the history (`navigate(back, { replace: true })`). Browser check B3 fail line: fails without the fix (20/21, Back lands on `/sign/…`), passes with it (21/21).
* Reviewer Nit (Sign reuses `data-todo-pay-failed`): left, as answered in round 1. Questions the reviewer listed (a closed case's own check, two tabs, a portal turned off after issue): unchanged, in the hand-over's nits list.

## Checks and results
* `tests/check_cp1_portal_sign.ts` on an isolated copy (`zsh studio/tools/isolated.sh runtime_sign 4436 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local`): exit 0, **28/28**.
* `tests/check_cp1_portal_sign_browser.ts` on the same copy, 1440 px and 375 px, axe WCAG 2.2 AA on Home and on the sign page: exit 0, **20/20**.
* `check_pf26_services_money_export.ts`: 19 passed, 0 failed.
* Neighbours, unchanged: `check_cp1_portal_todo` 20/20, `check_cp1_portal_pay` 25/25, `check_cp1_portal_todo_browser` 14/14, `check_cp1_portal_pay_browser` 14/14 (the Pay button now shares its code with Sign).
* `tests/check_fo6*`, unchanged, after the merge of main:
  * standalone (`tsx --tsconfig studio/api/tsconfig.json`): `check_fo6_signing` 47, `_signing_api` 71, `_signing_port` 17, `_door_code` 24, `_fake_page` 18/18, `_4d_signed_downloads` 25, `check_fo6d_any_document` 42, `check_fo6j_sign_then_pay` 58, `check_fo6v_adapter` 54, `check_fo6v_bind` 30: each exit 0, 0 failed.
  * on fresh isolated copies: the row's two checks twice, each on its own fresh copy (4436, then 4437): at the round-1 head `check_cp1_portal_sign` 24/24 and `check_cp1_portal_sign_browser` 18/18 both times, exit 0; `check_fo6_door` 42/42 (4438); `check_fo6cs_signing_page_browser` 86/86 and `check_fo6j_pay_step_browser` 40/40 (4439). With the final test (after round 2), again twice on fresh copies (4436, then 4437): `check_cp1_portal_sign` 28/28 and `check_cp1_portal_sign_browser` 20/20 both times, exit 0; `check_cp1_portal_pay_browser` 14/14.
* After the fresh round's fixes, on a fresh isolated copy (4436) of the fixed head: `check_cp1_portal_sign` **31/31**, `check_cp1_portal_sign_browser` **21/21**, exit 0 both. `check_pf11_firm_export` (standalone, `--tsconfig studio/api/tsconfig.json`): 82 passed, 0 failed, exit 0.
* `product/tools/check-migration-additive.sh`: 59 passed, 0 failed. `graph.mjs --check`: exit 0. `count-any.mjs`: 413, the base's 413.
* `run-suites.sh --changed origin/main..HEAD`: selects ALL (a shared contract, `contracts/portal-todos.ts`), so only the suites of the touched files were run here, by their usage lines (above); the PR's check runs the rest.

**On the demo:** sign in to the client portal at `/portal/sample-firm` as a Sample client whose case has the portal on and an agreement sent to them. Under "To do", open the agreement: the signing page opens. Sign it: you are back on Home and the to-do has gone. The emailed link still works.

Cost: US$0 (no model call, no vendor call). Questions: none.
