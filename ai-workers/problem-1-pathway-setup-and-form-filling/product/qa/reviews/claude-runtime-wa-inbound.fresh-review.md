# Fresh review (REVIEW.md §6, after the round limit): claude/runtime-wa-inbound at 190628932ff6e466694c7038a20b0230a7c70a83

PR expat-ready/xpatready#5715, FO-11 part (d) (L-11i). Whole change against the merge base with origin/main
(`git diff origin/main...190628932ff6e466694c7038a20b0230a7c70a83`). I formed this view before reading the earlier
rounds' reports; findings already raised there are referred to by their number, not raised again.

**0 Important, 2 Nit, 0 Pre-existing**

Risky PR (REVIEW.md §5: a schema change and a migration). There is no open Important.

## What I ran (local postgres 127.0.0.1:54329; never :4400; the branch checkout at 190628932f)
* `tests/check_fo11_whatsapp_inbound.ts`: 53 passed, 0 failed (exit 0).
* `tests/check_pf23m_log_calls.ts` (PF-23m: no error text in a log call, the last commit's CI failure): 15 passed, 0 failed (exit 0).
* `tests/check_pf21d_fo_eraser.ts` (PF-21d: front-office erasure): 85 passed, 0 failed (exit 0), including the matched WhatsApp row through the daily job.
* The inventory and wall suites the diff touches, each exit 0: `check_pf12_walls` 111/0 (PF-12: the firm wall), `check_pf26_services_money_export` 19/0 (PF-26: person export), `check_pf10t_targets` 38/0 (PF-10t: import undo targets), `check_pf24_secrets` 84/0 (PF-24: secret settings), `check_fo9b_merge` 88/0 (FO-9b: merging duplicate people).
* `check_pf28_inputs` (PF-28: input validation): the static part 19/19, including the new "PF-28 HOOK pass" tie to WA1's 422 case. Its HTTP part needs an isolated copy on :4487, which I did not start. The PR body reports it 52/0 on a54963247, and CI runs it.
* There is no screen in this part, so the screen-review and journey-test skills have nothing to walk. **Journey score: not applicable (no screen).**

## What holds (checked, no finding)
* **The signature comes first.** `webhook.ts:142-148` checks in this order: 503 when there is no app secret, 400 when there is no raw body, then the HMAC-SHA256 over the received bytes, compared in constant time with a length check. Only after that does it run `JSON.parse` and `parseInput(WaEnvelope)`. The raw-body mount at `main.ts:250` sits before the app's JSON parser, the same way as the Stripe and signing doors.
* **The last commit (PF-23m fix).** `skippedField` (`webhook.ts:119-120`) logs only schema-shaped keys and list positions, computed outside the log call. A Zod path for a non-strict object schema only ever holds the schema's own keys, so no sender data reaches the log.
* **Each message is stored once, on the right firm and person.** `ON CONFLICT (firm_id, wamid) DO NOTHING` (`webhook.ts:191-194`) means a concurrent redelivery waits on the unique index and is answered "repeated". `LIMIT 2` plus "exactly one" means no guess. The insert trigger (`migration.sql:50-64`) requires the firm's own person, not merged away. All of it runs under `withFirm`, so the wall applies.
* **STOP.** It acts only on a message's first delivery. `ConsentPort.suppress` is idempotent (`consent-store.ts:113-130`, `ON CONFLICT DO NOTHING`), so a second, distinct STOP cannot abort the change and leave Meta retrying. An unmatched STOP still suppresses the number. "Please stop sending…" is not STOP (WA4).
* **Delivery states.** Each status locks the row with `FOR UPDATE` and then looks up its event, so two copies of one status run one after the other and the second is "repeated". States only move forward. The surviving mutation (the firm filter, held by the wall) is stated in the PR body.
* **The erasure exception** (`migration.sql:68-85`):
  * For a matched row, its person's claim opens `body` and nothing else. For an unmatched row, the claim of a firm person with that number opens it, under `fo_compliance_erasure_names`, which also names the merged-away records, so the eraser's tree step (`eraser.ts:33-37`) never trips the trigger.
  * Only the `body` column is granted to the app role.
  * The step sits before "person" (`eraser.ts:33` < `:38`), so the phone is still there when it runs. This order is still not pinned by a test (round-2 N5, below).
* **Inventories.** The new column is in merge (STAYS; the read and the export follow the merge tree), erase (ERASE, plus the KEPT count), export (the `whatsapp-messages` section) and import targets. All four suites are green.
* **The migration.** It is additive and has a rollback. The trigger functions are SECURITY DEFINER as `xr_wall_reader` with a pinned search path. PF-12's forced policy and the firm-first gate are in place.

## Findings
**N1. Nit: a `read` on a SENT row moves it to DELIVERED but writes only an OPENED event.** Bug class: state change without its event.
* **Where:** `api/src/platform/messages/channels/whatsapp/statuses.ts:40-43`.
* **What is wrong:** The outbox row reads DELIVERED, but no DELIVERED event exists until Meta's own `delivered` arrives, which may never happen if Meta sends only `read`. The comment at `:6` says "SENT moves to DELIVERED first".
* **Fix:** When `row.state === "SENT"` and the status is `read`, also write the DELIVERED event before the OPENED one. Add a WA5 case: read on SENT gives two events.

**N2. Nit: an unknown status is dropped without being counted.** Bug class: silent drop / wrong count.
* **Where:** `api/src/front-office/whatsapp/webhook.ts:175`.
* **What is wrong:** A status outside sent/delivered/read/failed (Meta has others, for example `deleted`) passes `InStatus`, then hits `continue`. It shows up neither in `skipped` nor in `statuses`, so the answer under-reports what came in.
* **Fix:** Count it as `statuses.ignored`.

Earlier rounds' open nits, not raised again: **round-2 N4** (the KEPT count counts an unmatched row twice) and **round-2 N5** (the unmatched step's place before "person" is not pinned by the daily-job suite). I agree both are Nit: today's order is correct (see above), and the step's SQL and the trigger are proven by WA14. Breaker r2-m1, r2-m2 and m7 are answered in the PR body with reasons I accept, given that Meta's pages are Unconfirmed from a cloud lane.

## Done-when lines against their tests
Each line the PR claims has a pass and a fail case in `check_fo11_whatsapp_inbound.ts`:
* WA1: unverified → 400, nothing stored.
* WA2 and WA3: once, on the right firm and person.
* WA4: STOP reaches the gate.
* WA5: delivery states.
* WA6 and WA8: the handshake, the secret and the words never printed.
* WA7: the staff read.
* WA9: insert-only.
* WA10 to WA14: the breaker and review fixes.

I ran it: 53/0. The five mutations named in the PR body match the cases they claim to break.

## Questions (left-out work, REVIEW.md §1; for the Lead's X-row or register, not findings)
* The PR's Questions 1 to 4 stand: the L-11a binding, the timeline placement, the unmatched inbox, and exporting unmatched rows.
* `isStop` (`webhook.ts:95`) accepts the English word STOP only. Whether French (for example ARRÊT, for Quebec senders) or other unsubscribe words must also opt out under CASL (Canada's anti-spam law) is Unconfirmed: no counsel. That belongs to FO-11 part (e) or the Mac check, not this PR.

Fresh reviewer: Approve 190628932ff6e466694c7038a20b0230a7c70a83
