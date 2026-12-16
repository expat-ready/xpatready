# Review, round 1: claude/runtime-wa-inbound at d93f32f41918c68b2e271933d9c4d815422a9e83

FO-11 part (d) and the STOP of part (e): Meta's WhatsApp webhook (L-11i). This is an API and schema row with no screen, so I reviewed the code, the migration and the suite. Rules applied: root `REVIEW.md` and the module cards (`api/src/front-office/MODULE.md`, `api/src/platform/MODULE.md`). The PR is **risky** under REVIEW.md §5 because it adds a schema change and a migration.

**3 Important, 3 Nit, 0 Pre-existing**

## What I ran
* From studio/: `npx tsx --tsconfig api/tsconfig.json tests/check_fo11_whatsapp_inbound.ts` on d93f32f4. Result: **36 passed, 0 failed** (its own scratch database, `xr_studio_fo11i_scratch_<pid>`, dropped at the end).
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf28_inputs.ts 4999 xr_nonexistent`, static part only (no server: the HTTP part cannot run). Result: **FAIL** `PF-28 (a) pass: every PF/FO body and query reaches a zod parse, or is on the allow-list`, which names `front-office/whatsapp/routes.ts GET /api/hooks/whatsapp query` and `front-office/whatsapp/routes.ts POST /api/hooks/whatsapp body`. These are the only two unparsed inputs. See I1.
* A manual erasure check in my own scratch database (`xr_rev_fo11i_<pid>`: every migration applied, dropped afterwards; never :4400). I ran it as `xr_app` in firm A:
  * With no claim, the update is refused by `fo_wa_message_kept`.
  * With a claim but another column also changed (`kind`), the update is refused (permission denied, because of the grant on `body` only).
  * With the claim, `eraser.ts`'s own statement turns the person's text row and their media row (null body) into `Erased.`.
  * An unmatched row from the same phone keeps its words (`w3|-|unmatched words`). See I2 and I3.
* Journey test (`.claude/skills/journey-test/SKILL.md`): **not applicable, no score.** The skill is a browser walk of a screen, and this row ships no screen. The panel is FO-11's last part, and its journey score belongs to that PR.

## What holds (checked, no finding)
* **Signature first.** `webhook.ts:121-124` checks things in this order: 503 when no secret is set, 400 when there is no raw body, the HMAC-SHA256 comparison in constant time with a length check, and only then the JSON parse and the envelope schema. No lookup, read or store happens before the signature passes. WA1 proves this over HTTP with the raw-body mount, including "no audit line". The `main.ts` mount sits before the JSON parser, as Stripe's and BoldSign's do.
* **Firm isolation.**
  * The firm comes only from the connection lookup.
  * Each change runs in `withFirm` plus its own transaction.
  * `applyWhatsAppStatus` filters on `firm_id` as well as the wall.
  * The person trigger checks the session's firm and the firm's own unmerged person.
  * The table has PF-12's forced policy (the database firm wall) and the `0_pf12_firm_first` gate, which runs before `fo_wa_message_person` because triggers fire in name order.
  * WA3 runs as the walled app role, as the "reads 0 with no firm" case shows.
  * The surviving mutation (the outbox read without its firm filter, still held by the wall) is stated in the PR body, not hidden.
* **Idempotency.**
  * Messages: the unique index on `(firm_id, wamid)` plus `ON CONFLICT DO NOTHING`. A second concurrent delivery waits for the first and then inserts nothing, and STOP runs only on a row that was actually inserted.
  * Statuses: the outbox row is locked with `FOR UPDATE`, and there is one `msg_event` per `<wamid>:<status>`.
* **The consent gate after STOP.**
  * `ConsentStore.withdraw` always writes its withdrawal row and never throws when there is no live consent, so a STOP from a person who never opted in does not loop Meta's retries.
  * The suppression is `ON CONFLICT DO NOTHING`.
  * WA4 proves that service, marketing and transactional sends are all refused afterwards, and that a redelivered STOP writes nothing new.
  * `isStop` takes only the whole word.
* **Delivery states move forward only.** delivered and read only from SENT or DELIVERED. failed only from QUEUED or SENT. DELIVERED, FAILED, BOUNCED and SUPPRESSED are never moved back (WA5).
* **Secrets.**
  * The app secret is revealed only in the feature factory.
  * It is never in an answer, a problem body or an audit line.
  * Both settings are PF-24 secrets, generated in `check_pf24_secrets.ts`, with a RUNBOOK-secrets row.
  * The audit line holds ids only (WA8, audit half).
* **Migration.**
  * It is additive and has a rollback.
  * The trigger functions are SECURITY DEFINER as `xr_wall_reader`, with the search path pinned.
  * `xr_wall_reader` already has EXECUTE on `fo_compliance_erasure_names` (from the 20261126105200 migration).
  * Update, delete and truncate are revoked; `UPDATE(body)` is granted back for the erasure exception only.
  * The manual check above confirms the exception opens only with the claim and only for `body`.
* **Inventories.** The new column is in merge (STAYS, and the read follows `treeOf`), erase (ERASE plus the KEPT count), export (the `whatsapp-messages` section, with the PF-26 person-export suite seeded) and import-undo LINKS.

## Findings

**I1. Important: PF-28 (input validation) invariant broken; `check_pf28_inputs` fails on this head.** Bug class: unvalidated input / missing allow-list proof.
* **Where:**
  * `api/src/front-office/whatsapp/routes.ts:27` (`handshake(@Query() q: Record<string, unknown>)`)
  * `api/src/front-office/whatsapp/webhook.ts:111-116` (hand-written `typeof` checks)
  * `api/src/front-office/whatsapp/routes.ts:30` (POST raw body)
  * `tests/check_pf28_inputs.ts:71-73` (the `HOOK` set)
* **What is wrong:** The front-office card's invariant says every front-office body and query reaches a strict zod schema through `parseInput`, and a signed webhook's raw body is exempt only by a named `HOOK` entry tied to its signature-and-schema proof. The GET query reaches no schema at all, and the POST is not in `HOOK`. The static sweep fails with exactly these two lines. The PR's Checks list does not include this suite. The PR's full CI run may also catch it, but it is a broken card rule either way.
* **Fix:**
  * Give the handshake a strict schema for `hub.mode`, `hub.verify_token` and `hub.challenge` through `parseInput`, and keep the 403 for a wrong token.
  * Add `"front-office/whatsapp/routes.ts POST /api/hooks/whatsapp body"` to `HOOK`, and tie it to its proof as the SES line does: WA1's "a signed body that is not Meta's envelope is refused after the signature (422)".
  * Re-run `check_pf28_inputs` (static part: 0 unparsed).

**I2. Important: the erasure exception on the new insert-only table is not tested.** Bug class: untested database exception / test proves nothing.
* **Where:**
  * `prisma/migrations/20261207120000_shared__fo11_inbound/migration.sql:65-78` (`fo_wa_message_kept` and its `UPDATE(body)` grant)
  * `api/src/front-office/erase/eraser.ts:63` and `:102`
  * Neither `tests/check_fo11_whatsapp_inbound.ts` nor `tests/check_pf21d_fo_eraser.ts` seeds an `fo_wa_message` row.
* **What is wrong:** The migration opens a write path on an insert-only table: `body` can become `'Erased.'` under the person's claimed erasure. The PR claims this in Plan 1 and Plan 5, the migration header and the module row ("body 'Erased.' only under the claimed erasure"). In both suites the eraser's `UPDATE fo_wa_message …` touches 0 rows, so the opening is never exercised in either direction. WA9 only proves the refusal without a claim, run as the table owner. My manual run shows the code works today, but nothing would catch a regression: for example, a trigger that lets any `'Erased.'` update through, or one that refuses the claimed erasure and silently leaves the words behind. `fo_client_update` (FO-14), the precedent this copies, has both halves in `check_pf21d_fo_eraser.ts:346-384`. This PR is risky (§5).
* **Fix:** Add the same pairs for `fo_wa_message` to `check_pf21d_fo_eraser.ts`, or to this suite:
  * fail: no claim, a forged request, a wrong claim time, another person's claim, during a merge, another column (as the app and as the owner), other words, and a delete;
  * pass: with the claim, the body alone becomes `Erased.`;
  * through the daily job, the person's (and the merged-away record's) WhatsApp rows read `Erased.`, including a media row whose body was null.

**I3. Important: an unmatched message is personal data that no erasure or export can reach.** Bug class: erasure gap / unreachable personal data.
* **Where:**
  * `migration.sql:68` (`AND OLD."person_id" IS NOT NULL`)
  * `api/src/front-office/whatsapp/webhook.ts:154-155` (person null when zero or two people match)
  * `eraser.ts:63` and `:102` (by `person_id` only)
  * `front-office/person-export/services.ts` (by `person_id` only)
* **What is wrong:** A message from a number that no single person has is stored with `person_id` null. Its words are the sender's own personal data, and the design keeps them for good: the table is insert-only, and the only exception requires `person_id IS NOT NULL`. Erasing the person whose phone it is clears their matched rows, but leaves the unmatched rows from the same phone untouched. Two common ways this happens: the message arrived before the person's phone was recorded, or while a second record shared the number. My manual run shows the words stay. The KEPT count ignores those rows too, so the erasure report says nothing of them is left. The person's PF-26 export omits them as well. The PR body names unmatched messages only as a missing screen (Question 3), not as an erasure or export gap.
* **Fix:** Do one of these:
  * (a) Let the eraser also clear unmatched rows whose `from_e164` is the claimed person's `phone_e164` (or the phones in their merge tree). The trigger's exception would then accept `person_id IS NULL` when `from_e164` equals that person's phone under the claim. Count such rows in KEPT_SQL, and list them in the export. Test each with a pass and a fail.
  * (b) Resolve it with a one-line reason the reviewer can accept, and name an X-row or register row under Questions so the Lead can track it (risky PR, §5).

**N1. Nit: the handshake's length check counts characters, not bytes.** Bug class: unhandled exception. `webhook.ts:114` compares `given.length` with `expected.length` in UTF-16 units, then calls `timingSafeEqual` on the UTF-8 buffers. A token of the same length containing a non-ASCII character (`é`) makes `timingSafeEqual` throw a RangeError, so the answer is 500 instead of 403. Fix: compare `Buffer.byteLength`, or build both buffers first and compare their `.length`. I1's schema can also restrict the token to the setting's ASCII shape.

**N2. Nit: a sender number that is not E.164 is silently dropped and counted as "repeated".** Bug class: wrong count / silent drop. At `webhook.ts:153`, `store()` returns `"repeated"` for a `from` that fails the E.164 shape, so the answer and any later metric report a redelivery for a message that was never stored. Fix: return a distinct result such as `"skipped"` and count it on its own, or refuse it in the zod schema so it fails loudly.

**N3. Nit: the HMAC is computed over re-encoded text, not the raw bytes.** Bug class: lossy decode. `webhook.ts:122` decodes the raw buffer to UTF-8 text, and `verifyMetaSignature` hashes the text re-encoded. Any invalid byte sequence becomes U+FFFD, so a body Meta really signed would fail with a 400. This is not a security hole, because a forgery still fails. Fix: hash the Buffer itself, and decode only after the signature passes.

## Done-when lines against their tests
* "an unverified webhook → 400, nothing stored": proved (WA1, over HTTP).
* "lands once on the right firm's person": proved (WA2, WA3).
* "STOP sets opt-out in the gate": proved (WA4).
* Delivery states: proved (WA5). The cross-firm case is held by the wall, as stated.
* "the token never appears in a log, column or response": **only partly proved.** WA8's `printed` array (`tests/check_fo11_whatsapp_inbound.ts:37-38`) captures `console.*` calls only. `logPort` writes through `process.stdout.write` (`platform/observability/log.ts:24`), so the suite's own log lines (`whatsapp_event_unmatched_number`, `whatsapp_webhook_not_set_up`, visible in the run output) bypass the capture. Today's code logs `{}` only, so nothing leaks. But the "never printed" half would not catch a future `logPort` line that carries the words or the secret. I am folding this into I2's class rather than raising it separately. The fix comes with the I2 work: install a capturing logger with `useLog(new JsonLog(sink))` and search its lines too.
* WA9 insert-only: proved. The erasure exception is not proved: I2.

## Questions (left-out work, REVIEW.md §1)
* The connection lookup is the stand-in `fixedConnections()`, so production stores nothing until L-11a binds its store. This is stated in the PR's Assumes line. The Lead should confirm the relay of the Assumes line to L-11a (PR Question 1).
* The timeline display and the unmatched inbox are FO-11's panel part (PR Questions 2 and 3). The erasure and export side of unmatched rows is I3, not new scope.
* The webhook door has no rate limit (stated under Deviations).

Reviewer: Changes d93f32f41918c68b2e271933d9c4d815422a9e83

## Round 2 on 7acb7563c2a9c18afc969538b70690eec9b15c57

Diff only (REVIEW.md §6): `git diff d93f32f41918c68b2e271933d9c4d815422a9e83..7acb7563c2a9c18afc969538b70690eec9b15c57`. That is two commits: a54963247 (the code and tests) and 7acb7563c (the PR body). The PR is still **risky** (§5: schema and migration). Every round 1 Important must be fixed, or resolved with a reason I accept.

**0 Important, 2 Nit, 0 Pre-existing**

### What I ran (on 7acb7563, local postgres 127.0.0.1:54329, never :4400)
* `tests/check_fo11_whatsapp_inbound.ts`: **53 passed, 0 failed**. Round 1 had 36; the new checks are WA10-WA14, the WA6 422 case and the WA8 structured-log case.
* `tests/check_pf21d_fo_eraser.ts`: **85 passed, 0 failed**. This includes the new "FO-11 pass (PF-21d's exception): through the daily job, the person's WhatsApp message reads "Erased.", every other column kept".
* `tests/check_pf28_inputs.ts 4999 xr_nonexistent`, static part: **PF-28 (a) passes with `[]`** (no unparsed input), and the new "PF-28 HOOK pass" for WhatsApp passes. The only failure is "(b): a copy answers on :4999", which is expected because no isolated copy is running.
* Journey test: still not applicable, no score. This row has no screen; see round 1.

### Round 1 findings
* **I1 (PF-28 input validation): resolved, root cause.**
  * `routes.ts:28` now sends the GET query through `parseInput(WaHandshakeQuery, …)`. `WaHandshakeQuery` (`webhook.ts:111-113`) is strict, and each field is optional, so a missing field still gets the handshake's own 403.
  * WA6 proves the unknown-field 422 over HTTP.
  * The POST is in `HOOK` (`check_pf28_inputs.ts:74`). It is tied to its proof by a check that the source orders `verifyMetaSignature(bytes,` before `parseInput(WaEnvelope, json)`, and that WA1's named 422 case still exists.
  * The static sweep now prints `[]`.
* **I2 (erasure exception untested): resolved.**
  * WA14 has the full refusal set as the app role for a matched row: no claim, a forged request, a wrong claim time, another person's claim, during a merge, another column, other words, and a delete. It also has the two owner cases (another column, `person_id`) and the pass with the claim.
  * `check_pf21d_fo_eraser.ts:310,387` seeds a matched row and proves it reads `Erased.` through the daily job, with every other column kept.
  * The log half: WA8 now captures `logPort` with `useLog(new JsonLog(sink))` and searches those lines too.
  * Two cases I suggested are still not covered: a null-body media row and a merged-away record's rows. My round 1 manual run showed both work, so I do not raise them again. The integration gap that is left for the new unmatched step is N5.
* **I3 (unmatched messages unreachable by erasure or export): erasure resolved, root cause. Export declined, and I accept the reason.**
  * The new first step in `ERASE_SQL` (`eraser.ts:33-36`) clears unmatched rows whose `from_e164` is a phone of the person or of a record merged into them.
  * The step runs only when `pf21d.erasing` is set, and before the "person" step nulls the phone.
  * The widened trigger branch (`migration.sql:72-74`) opens an unmatched row only under `fo_compliance_erasure_names` for a firm person with that number. It still allows `body = 'Erased.'` only, with every other column unchanged. That function already covers the merged tree, so the eraser and the trigger agree.
  * `KEPT_SQL` counts unmatched rows outside a claim.
  * WA14 proves it: nothing changes without a claim, another person's claim is refused, the claimed person's erasure clears the row, and another column is refused.
  * The export: the builder declines to list unmatched rows in the person's export, because they may hold another person's words. Erasing more is safe and disclosing more is not, so I accept this for this PR. The stated premise covers only one case ("a number two people share"). The other case, where no one had the number when the message arrived, is not shared. Deciding whether those rows should be exported belongs with the unmatched-inbox work (PR Question 3), and I note it there for the Lead. It is not new scope here.
* **N1: fixed.** `webhook.ts:127-128` compares SHA-256 digests (always 32 bytes), so there is no RangeError. WA12 proves a multi-byte token of the same length gets a 403.
* **N2: fixed.** `store()` returns `"skipped"`, counted in `HookAnswer.skipped` and logged by field only. A WA13 case checks it.
* **N3: fixed.** `receive()` keeps the `Buffer`, and `verifyMetaSignature` hashes the bytes. The text is decoded only after the check passes (`webhook.ts:138-142`). WA11 proves it with two byte strings that decode to the same text.
* The breaker's M2, M3 and m4-m6, also in this diff, check out in the code and the suite. Each item is parsed on its own with `safeParse` and skipped with a log of path only. NULs are stripped. The wamid is at most 180, so `<wamid>:<status>` (at most 190, and `provider_event_id` is unbounded text) no longer needs the cut. The CHECK constraint is raised to 65536 to match `Words`. m7 is declined with a reason; it is the breaker's to judge.

### New findings in the diff
**N4. Nit: an unmatched row is counted twice in KEPT when the person and a merged-away record share the phone.** Bug class: wrong count.
* **Where:** `eraser.ts:111-112` runs once per record in `people` (`eraser.ts:235`), and each run matches on that record's own `phone_e164`.
* **What is wrong:** Records are often merged because they share a number. In that case the same unmatched rows are counted once per record in the "insert_only_records" KEPT note. This only happens outside a claimed erasure, so the outcome (KEPT) is right and only the number is inflated.
* **Fix:** Count it once over the tree's distinct phones, in one statement, as the ERASE step does.

**N5. Nit: the unmatched step's place before the "person" step is not proven end to end.** Bug class: ordering not tested.
* **Where:** `eraser.ts:29-36` (the step must stay first in `ERASE_SQL`) and WA14 (`check_fo11_whatsapp_inbound.ts:282-285`).
* **What is wrong:** WA14 runs the step's SQL on its own. If someone moves it after "person", the phone is already null, so the step clears nothing and no check fails. Under a claim, KEPT is 0, so the note would not show it either.
* **Fix:** In `check_pf21d_fo_eraser.ts`, seed an unmatched `fo_wa_message` row on X's `+14165550142` next to the matched one, and assert it reads `Erased.` after the daily job.

### Questions (for the Lead, not blocking)
* Should unmatched messages from a number that one person now holds alone appear in that person's PF-26 export? This came out of I3, and the natural place to decide it is the PR's Question 3 (the unmatched inbox).

Verdict: Approve 7acb7563c2a9c18afc969538b70690eec9b15c57
