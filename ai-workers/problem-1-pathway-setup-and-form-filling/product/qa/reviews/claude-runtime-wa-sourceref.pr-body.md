Title: runtime: ConsentPort withdrawal sourceRef — a WhatsApp STOP names its inbound message; WA15/WA16 nits

Migration: `20261208170000_shared__consent_withdrawal_source_ref` adds one nullable column, `msg_consent_withdrawal.source_ref` (TEXT, no default). Additive (P-823): one ADD COLUMN; existing rows keep NULL; the table's write-once trigger is unchanged. It ships a `rollback.sql`. Shared contract touched: `ports/consent.ts` (`WithdrawInput` gains an optional `sourceRef`, additive), so the Lead reads the diff before merge (P-423).

## Explainer
What changed: when a person replies STOP on WhatsApp, the consent withdrawal it writes now names the message that caused it (`fo_wa_message:<id>`). The withdrawal row and its audit line keep that reference, so an opt-out can be traced to the message that made it. Any other withdrawal (a staff opt-out, an unsubscribe link) is stored exactly as before, with no reference.
Why: Lead 58's ruling on Q2 of #5715: "add an optional sourceRef to ConsentPort's WithdrawInput … additive only … STOP's withdrawal passes the inbound message's id … an evidence trail for opt-outs". The same PR closes the two Nits of the fresh review of 166b0ac11.
What could break: nothing that runs today. The field is optional; every existing caller is unchanged; a withdrawal without it stores NULL.

## What and why
Follow-up to #5715 (L-11i, FO-11 part (d)), from Lead 58:
* `ports/consent.ts`: `WithdrawInput.sourceRef` (optional, at most 200 characters, as `ConsentRecordInput.sourceRef`); the fake keeps it on its withdrawal rows.
* `platform/messages/consent/consent-store.ts`: stored on `msg_consent_withdrawal.source_ref` and in the `consent.withdrawn` audit detail and after-image.
* `front-office/duplicates/merge/service.ts`: a merge's copy of the loser's withdrawals keeps their `sourceRef` (review Nit A).
* `front-office/whatsapp/webhook.ts`: STOP's two withdrawals (SERVICE, MARKETING) pass `sourceRef: fo_wa_message:<the stored message's id>`, the `<table>:<id>` form `sales/arrival.ts` already uses for consent records.
* Nit 1 (WA15): the "no consent table of the webhook's own" guard reads the catalog after every migration (the consent-like tables are exactly the platform's four) instead of one migration's text.
* Nit 2 (WA16): a catalog test of `fo_whatsapp_number_firm`: owner `xr_wall_reader`, SECURITY DEFINER, `search_path=pg_catalog, public, pg_temp`, STABLE, EXECUTE for `xr_app` and `xr_staff_bypass`, none for PUBLIC, and the migration's temporary CREATE grant on `public` revoked again.

## Plan
1. Port field + fake; column (schema + migration + rollback); store writes it.
2. Webhook STOP passes the message's id.
3. Tests: the shared contract case (fake and real store), pf19a's real-store rows, fo11 inbound WA17; the two nits in WA15/WA16.

## Done when; stop after 3 tries on any failing step
Done when: a test proves a STOP withdrawal stores that message's id in sourceRef, a withdrawal without it still works, and fo11_inbound, fo11_whatsapp and fo11_contact stay green.
* "a STOP withdrawal stores that message's id in sourceRef": **WA17 pass** both STOP withdrawals' `source_ref` is `fo_wa_message:<id>` of the STOP message (joined by its wamid), and their audit lines carry it; **WA17 fail** no STOP withdrawal has a NULL `source_ref`.
* "a withdrawal without it still works": the contract case "a withdrawal may name what made it … one without it still withdraws" on both adapters (fakeConsent and ConsentStore: both withdrawals end their consent; 201 characters refused); **pf19a** a withdrawal given no sourceRef stores NULL; one given a sourceRef keeps it on its row and audit line; fo11_contact's staff opt-out (no sourceRef) unchanged, 34/0.
* fo11_inbound, fo11_whatsapp, fo11_contact green: see Checks.

Mutation: webhook.ts STOP's withdrawal without sourceRef -> WA17 pass "both STOP withdrawals store the STOP message's id" fails (exit 1)
Mutation: consent-store.ts sourceRef not written to the row -> pf19a "a withdrawal's sourceRef is kept on its row and in its audit line" and WA17 fail (exit 1)
Mutation: ports/consent.ts sourceRef unbounded (z.string()) -> the contract case "a withdrawal may name what made it (… at most 200 characters)" fails on fakeConsent (exit 1)

## Checks
* On 736edff7f, by `run-suites.sh --only` (`--changed` selects ALL: `ports/consent.ts` is a shared contract, so the suites of the touched files and of every reader of `msg_consent_withdrawal` or `consent.withdraw`; the PR's check runs the rest): `check_fo11_whatsapp_inbound` 65/0, `check_fo11_whatsapp` 95/0, `check_fo11_contact` 34/0, `check_fo11u_contract` 20/20, `check_pf19a_messages_schema` 98/0 (the contract on both adapters), `check_fo12b_recipes` 56/0, `check_fo12c_bulk` 47/0, `check_fo14_activity` 61/0, `check_fo9b_merge` 88/0, `check_pf10t_targets` 38/0, `check_pf12_walls` 111/0, `check_pf12b_doors` 33/0, `check_pf19b2_ses` 46/0, `check_pf19b_sending` 42/0, `check_pf20_engine` 62/0, `check_pf26_person_export` 64/0, `check_qa518_unsubscribe_address` 22/0; each exit 0.
* Each mutation above run and reverted (3 caught, exit 1).
* `typecheck.mjs`: no new type errors (15 known). `eslint` on every changed file: clean.
* `migration-slots.py check origin/main..HEAD`: PASS. `migration-additive.py` on the migration: yes. `check-migration-additive.sh`: 59 passed, 0 failed.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `module-cards.py pr`: exit 0.
* Not run here: the walk at 1440 px (no screen changes).

## Review findings, each answered once (round 1, fresh Opus reviewer, diff only, on f716c73dd1b639c5376cd08834e8ea54ca2c2e08: Approve, 0 Important, 2 Nit)
* Nit A (merge copy dropped the evidence): `merge/service.ts` `copyConsent` re-wrote the loser's withdrawals for the survivor without `sourceRef`. Fixed in the next commit: the copy passes it on; **FO-9b DW3 pass** "the survivor's copied withdrawal keeps what made it (sourceRef), as the loser's does". Mutation: merge/service.ts copy without sourceRef -> that line fails (exit 1). `check_fo9b_merge` 89/0, `check_fo9b_auto_merge` 39/0, `check_fo9b_review` 82/0, `check_fo9b_pairs_model` 24/0.
* Nit B (WA16's "not PUBLIC" read a NULL ACL as not PUBLIC): fixed in the next commit: a NULL ACL (Postgres's default, PUBLIC may execute) now counts as PUBLIC. `check_fo11_whatsapp_inbound` 65/0, `check_fo11_whatsapp` 95/0, `check_fo11_contact` 34/0.
* Reviewer's question (P-582), for the Lead: `source_ref` is free text with no foreign key, so after a person's erasure it can name a message that is gone while the withdrawal stays (KEEP). Recommendation: accept as evidence text; a row only if the Lead wants the reference to show "message erased".

Duplicate check: searched BACKLOG*.md (FO-11, PF-19a: no sourceRef on withdrawals), open PRs (none touching `ports/consent.ts` or `msg_consent_withdrawal`), main's code at b2c26c428 (`WithdrawInput` has no sourceRef; `msg_consent_withdrawal` has no source_ref) and qa/BUGS.md (none); none.
Docs read: none (no new library API: zod `optional()` and Prisma as across `ports/` and `api/src`).
Cost: US$0 (no model call; live AI off).
On the demo: nothing to see (no screen; a STOP's row gains a reference).
qa/built: none (FO-11 is not finished).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovBZmrorrC3Fdy6Ht5
