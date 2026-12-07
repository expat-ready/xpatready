Title: runtime: FO-11 (d) — migration; WhatsApp inbound webhook: verified signature, lands once on the firm's person, delivery states, STOP opt-out

Migration: `20261207120000_shared__fo11_inbound` adds one table, `fo_wa_message` (insert-only, PF-12's wall, the person checked by a trigger), its indexes, one check and two `fo_wa_` trigger functions. Additive: no existing table, row or function changes. It ships a `rollback.sql`. Shared contract touched: none (`ports/` unchanged); two shared files get one line each (`api/src/main.ts`, the raw-body mount; `api/src/platform/config/settings.ts`, two optional settings).

## Explainer
What changed: WhatsApp messages people send to a firm now reach the app. Meta calls our webhook. The app checks Meta's signature first and refuses anything unsigned (400, nothing stored). Each message is kept once, on the firm that owns the WhatsApp number, against the one person whose phone matches. When no person or more than one person has that number, the message is kept unmatched and nobody is guessed. Delivery reports (delivered, read, failed) update the firm's own sent WhatsApp messages. A person who replies STOP is opted out in the consent gate, so nothing more goes to them by WhatsApp. Staff can read a person's WhatsApp messages at `GET /api/front-office/people/:id/whatsapp`.
Why: FO-11 part (d) and the STOP of part (e) (P-574 (4): WhatsApp beside email; L-11i, in parallel with L-11a's connect and send parts).
What could break: nothing that runs today. No firm can connect a WhatsApp number until L-11a merges, so every event is answered 200 and stored nowhere until then. Without `PLATFORM_WHATSAPP_APP_SECRET` the door answers 503.

## What and why
L-11i from Lead 47 via Founder desk 3: `api/src/front-office/whatsapp/webhook.ts`: a verified signature (an unverified webhook gets 400 and stores nothing), the inbound message lands once on the right firm's person timeline, delivery states, and the STOP word sets opt-out in the consent gate. Built against recorded Meta payloads (see Deviations: Meta's pages cannot be reached from a cloud lane).

Assumes: (agreed through the Lead with L-11a; no Lead was reachable from this cloud lane on the first day, so this line is the proposal) L-11a's connection store answers `WaConnectionLookup.firmOfPhoneNumber(phoneNumberId): Promise<string | null>` (the firm id only; `phone_number_id` unique across firms) and binds it in `api/src/features/front-office-whatsapp.ts` in place of `fixedConnections()`; the WhatsApp channel adapter returns provider id `whatsapp:<wamid>` on send (`WA_PROVIDER` in `platform/messages/channels/whatsapp/statuses.ts`), as SES returns `ses:<id>`; one platform Meta app secret `PLATFORM_WHATSAPP_APP_SECRET` (never per firm); type names `WaInboundMessage`, `WaStatusUpdate`, `WaSignatureError`, `verifyMetaSignature`. If L-11a's names differ, I rename on their merge.

## Plan
1. Schema `prisma/schema/front-office-whatsapp.prisma` (new area file) and migration: `fo_wa_message`, unique (firm_id, wamid), person null or the firm's own unmerged person (trigger), insert-only with the erasure exception every front-office message table has, PF-12's forced policy.
2. `front-office/whatsapp/webhook.ts`: raw body, `X-Hub-Signature-256` (HMAC-SHA256 hex under the app secret, constant-time compare) before anything is read; Meta's envelope through `parseInput` after it; per change, the firm from the connection lookup, then as that firm in one transaction: store each message once (`ON CONFLICT DO NOTHING`), one audit line of ids only, STOP → `ConsentPort.suppress` (WHATSAPP, STOP) and `withdraw` of both WhatsApp consents via STOP; statuses through the platform's handler. GET handshake answers `hub.challenge` for our verify token only.
3. `platform/messages/channels/whatsapp/statuses.ts`: delivered / read / failed on the firm's own `msg_outbox` row `whatsapp:<wamid>`, forward only (as SES's `bounces.ts`), one `msg_event` per wamid and status.
4. `front-office/whatsapp/routes.ts` + `features/front-office-whatsapp.ts`: the two hook routes (raw body mounted in `main.ts`) and the staff read; settings `PLATFORM_WHATSAPP_APP_SECRET`, `PLATFORM_WHATSAPP_VERIFY_TOKEN` (optional secrets, RUNBOOK-secrets row).
5. The new person column placed in the four inventories their checks keep complete: merge (STAYS), erasure (ERASE: body 'Erased.' in `eraser.ts`'s insert-only list), person export (SECTION `whatsapp-messages` in `front-office/person-export/services.ts`: PF-26's check allows no new named gap), import undo targets.

## Done when (this part); stop after 3 tries on any one failing check
Done when: `tests/check_fo11_whatsapp_inbound.ts` passes with a pass and a fail for each of the row's Done-when lines this part owns, and ci is green.
* "an unverified webhook → 400, nothing stored": **WA1 pass** a signed webhook is stored; **WA1 fail** no header, a wrong secret, a changed body, a malformed header → 400, nothing stored, no audit line (over HTTP with the raw-body mount); a signed non-envelope → 422 after the signature.
* "an inbound message lands on the right firm's person once": **WA2 fail** the same event again → one row, one audit line, answered repeated; **WA2 pass** a new id lands; **WA3 pass** firm A's number → firm A's person, firm B's number → firm B's person; **WA3 fail** an unknown number stores nothing, two people with the number → unmatched, a number only firm B's person has sent to firm A → unmatched in A, the app role with no firm reads nothing.
* "after STOP, nothing goes by WhatsApp" (the gate's half; "the timeline says why" is the send part's, L-11a): **WA4 pass** opted in before; STOP suppresses the number and withdraws both consents; **WA4 fail** "Please stop sending…" is not STOP; after STOP the gate refuses service, marketing and transactional by WhatsApp; a redelivered STOP writes no second withdrawal; firm B untouched.
* Delivery states: **WA5 pass** delivered → DELIVERED with one event, read → OPENED, failed on SENT → FAILED with Meta's code; **WA5 fail** a repeat is repeated, failed never moves DELIVERED back, a status on firm A's number never moves firm B's row, an unknown wamid is ignored.
* "the token never appears in a log, column or response" (this part's secret, the app secret): **WA8 fail** the app secret and the person's words never printed and never in an audit line; **WA6** the handshake answers our verify token only (403 otherwise), no app secret → 503 and nothing stored.
* Round 1's findings: **WA10-WA14** (each named below), WA6's strict handshake (422), WA8's structured log.
* **WA7** the staff read (pass; another firm's person and a malformed id the same 404; no token 401). **WA9** insert-only and another firm's person refused at the database.

Mutation: webhook.ts the signature checked only when a header is sent -> WA1 fail "no header, a wrong secret …" fails (exit 1)
Mutation: webhook.ts the first of two people with the number taken -> WA3 fail "two of the firm's people with the number → stored unmatched" fails (exit 1)
Mutation: webhook.ts any message containing "stop" treated as STOP -> WA4 fail "a message that only contains the word stop is not STOP" fails (exit 1)
Mutation: statuses.ts failed allowed from any state -> WA5 fail "failed never moves a DELIVERED row back" fails (exit 1)
Mutation: webhook.ts an unknown number falls back to a firm -> WA3 fail "a WhatsApp number no firm connected" fails (exit 1)
Mutation: statuses.ts the outbox read without its firm filter -> survives (exit 0): PF-12's wall still hides firm B's row, since the suite runs as the app's walled role; WA5 fail "a status on firm A's number never moves firm B's message" holds by the wall. Said, not hidden.

## Checks
* `tsx --tsconfig api/tsconfig.json tests/check_fo11_whatsapp_inbound.ts`: 53 passed, 0 failed (exit 0), on a54963247.
* Each mutation above run and reverted (5 caught, exit 1; 1 held by the database wall, exit 0).
* `eslint` on every changed file: clean. `tsc --noEmit -p api`: no error in a changed file.
* `migration-slots.py check origin/main..HEAD`: PASS. `check-migration-additive.sh`: 59 passed, 0 failed.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `module-cards.py pr` (BASE=origin/main): exit 0.
* The touched files' suites (`run-suites.sh --changed` selects ALL: `main.ts` and `settings.ts` are shared, so only the suites of the touched files, by their usage lines; the PR's check runs the rest): `check_fo9b_merge` 88/0, `check_pf21d_fo_eraser` 85/0 (the WhatsApp message through the daily job), `check_pf28_inputs` static part 19/0 (301 inputs, 0 unparsed; its HTTP part runs on the isolated copy before the label), `check_pf26_services_money_export` 19/0 (the new section seeded; 11 services sections), `check_pf10t_targets` 38/0, `check_pf24_secrets` 84/0 (the two settings generated), `check_pf12_walls` 111/0, `check_bypass_uses` 52/0; each exit 0.
* Isolated copy built from the branch (a54963247), started and stopped in one command (`zsh tools/isolated.sh runtime_pf28 4487 start --ttl 60 PLATFORM_IDENTITY=local && trap '… stop' EXIT && …`): `check_pf28_inputs.ts 4487 xr_studio_runtime_pf28` 52 passed, 0 failed (exit 0); on the copy, the WhatsApp handshake with a wrong token 403 and a POST with no app secret set 503; `check_fo11_whatsapp_inbound.ts` 53/0 (exit 0).
* CI `fast` on 500dfcf4 failed one sweep, `check_pf23m_log_calls.ts` (PF-23m: no error text in a log call): the two "item skipped" lines read the field from the zod error inside the call. Fixed: `skippedField()` keeps only the schema's keys and list positions, computed on its own line; `check_pf23m_log_calls` 15/0 (was failing), `check_fo11_whatsapp_inbound` 53/0.
* CI on 500dfcf4 (ready) also failed: `types` (the suite's `useBodyParser` call: cast as `check_fo6v_bind.ts` does), `check_pf11_firm_export` (the new fo_ table placed: section `whatsapp-messages` in the firm export) and `check_forms_qa53` (its line scan read the handshake's one-line `@OpenRead … @Get()` as a class mark and marked the staff read open: the handshake now sits on one line with its handler, and `/api/hooks/whatsapp` is on QA-53's reviewed list). Locally: `check_pf11_firm_export` 82/0, `check_forms_qa53` on an isolated copy 53/0, `check_fo11_whatsapp_inbound` 53/0, `check_pf23m_log_calls` 15/0; eslint clean, tsc no error in a changed file.
* CI on 5a45eefb failed three suites, each fixed in the next commit: `check_fo9b_phone_doors` (no phone regex outside `duplicates/phone.ts`: the sender is read with `phoneE164Exact`, the one reader, and skipped unless it reads back as exactly that number), `check_fo1a_sales_schema` (fo_ functions carry their area's prefix: `fo_wa_message_ok`/`_kept` renamed `fo_whatsapp_message_ok`/`_kept`, and `fo_whatsapp_` added to FO-1a's list of other areas' prefixes, as FO-14's and FO-15a's were; the migration is unmerged, so it is edited in place), `check_b164_no_engine_keys` (Meta's query names `hub.mode`, `hub.verify_token`, `hub.challenge` read as combination keys: `hub` added to its `NOT_KEYS` heads, with the reason; the shrink-only allow-list is untouched). Locally: fo1a 124/0, b164 68/0, fo9b 26/0, fo11 53/0, pf21d 85/0, pf12_walls 111/0, additive 59/0.
* Fresh reviewer on 1906289 (`product/qa/reviews/claude-runtime-wa-inbound.fresh-review.md`): Approve, two nits, answered here: N1 a read on a SENT message writes OPENED only, no DELIVERED event, and N2 a status we do not know is counted nowhere. Not changed, reason: neither changes a stored state wrongly (the row moves forward only); both go with L-11a's send part, which owns the outbox's events. The STOP-in-French question: Question 5.
* Not run here: the walk at 1440 px (no screen in this part; the panel is FO-11's last part).

## Deviations (said, not silent)
* Meta's webhook pages (developers.facebook.com) do not resolve from a cloud lane (7 Dec): the recorded payloads follow the shape of Meta's Cloud API webhook (object `whatsapp_business_account`, `entry[].changes[].value` with `metadata.phone_number_id`, `messages[]`, `statuses[]`; header `X-Hub-Signature-256: sha256=<hex>`), Unconfirmed against Meta's own pages. The envelope schema is not strict (Meta adds fields). The row's Mac check on a Meta test number confirms them; a recorded real payload can replace the suite's then.
* The app secret's shape (32 hex characters) is a Sample rule, for the same reason.
* "lands on the person timeline": the message is stored on the person and read by `GET people/:id/whatsapp`; showing it inside the prospect and person timelines (FO-2's `sales/timeline.ts`, CS-NT1t's `person-timeline.ts`, other rows' files) is FO-11's panel part. Asked below.
* `statuses.ts` is a new file under `platform/messages/channels/` (the platform's messages folder): the outbox's states are the platform's, written as SES's `bounces.ts` writes them; the row's touch list names one registration line there, which stays L-11a's.
* No rate limit on the door (the signature is checked first and costs one HMAC); the signing door's per-address limit can be added if the breaker asks.

## Review findings, each answered once (round 1 on d93f32f41918c68b2e271933d9c4d815422a9e83)
Breaker (`product/qa/reviews/claude-runtime-wa-inbound.break-report.md`):
* M1 an unmatched message could never be erased: fixed in a54963247891aa06709b3795085ad571b6f09523 (the eraser's step "unmatched WhatsApp messages" under a claimed erasure of a person with that number; the trigger's exception widened to it, nothing else; WA14 pass and fails).
* M2 one bad item refused the whole delivery: fixed in a54963247891aa06709b3795085ad571b6f09523 (each item parsed alone, skipped and logged by field; text up to 65536; a numeric timestamp; any error code; WA10).
* M3 a NUL in a text answered 500: fixed in a54963247891aa06709b3795085ad571b6f09523 (dropped; WA10).
* m4 a multi-byte verify token answered 500: fixed in a54963247891aa06709b3795085ad571b6f09523 (SHA-256 digests compared; WA12).
* m5 the signature was checked over decoded text: fixed in a54963247891aa06709b3795085ad571b6f09523 (over the raw bytes; WA11).
* m6 `<wamid>:<status>` cut at a length could collide: fixed in a54963247891aa06709b3795085ad571b6f09523 (wamid at most 180, never cut; WA13).
* m7 `contacts[].wa_id` may differ from `messages[].from`: not changed, reason: Meta's pages are unreachable from a cloud lane, so which one is the sender's number is Unconfirmed; `from` is the message's own field and the one Meta's recorded examples carry; the row's Mac check on a Meta test number settles it.

Reviewer (`product/qa/reviews/claude-runtime-wa-inbound.review.md`):
* I1 PF-28: fixed in a54963247891aa06709b3795085ad571b6f09523 (the handshake's query has a strict schema, `WaHandshakeQuery`, through `parseInput` in the controller, WA6 fail 422; the POST is in `check_pf28_inputs.ts`'s `HOOK` set, with a "PF-28 HOOK pass" check that ties it to WA1's 422-after-signature case).
* I2 the erasure exception was untested for matched rows, and the log only partly captured: fixed in a54963247891aa06709b3795085ad571b6f09523 (WA14 fail and pass for matched rows: no claim, forged, wrong time, another person, during a merge, another column as the app and as the owner, other words, delete; `check_pf21d_fo_eraser.ts` through the daily job; the structured log captured with `useLog(new JsonLog(sink))` in WA8).
* I3 the unmatched rows' erasure (as M1): fixed in a54963247891aa06709b3795085ad571b6f09523. Their export: declined, reason: an unmatched message is on a number two people share, so exporting it to one of them could hand over another person's words; the matched rows are exported (`whatsapp-messages`).
* N1 fixed in a54963247891aa06709b3795085ad571b6f09523; N2 a non-E.164 sender is counted as skipped, not repeated: fixed in a54963247891aa06709b3795085ad571b6f09523 (WA13 fail); N3 fixed in a54963247891aa06709b3795085ad571b6f09523.

## Round 2 (on 7acb7563c2a9c18afc969538b70690eec9b15c57): reviewer Approve, breaker Approve; each new finding answered once
* Reviewer N4 (nit): the KEPT note counts an unmatched row twice when the person and a merged-away record share a phone (outside a claim only). Not changed, reason: the note's count is shown outside a claim only and erases nothing; FO-11's next part (the panel, which reads these rows) dedupes it, so it is not fixed beside a third review round.
* Reviewer N5 (nit): nothing pins the unmatched step before the "person" step in `ERASE_SQL`. Not changed here, reason as N4: the daily-job case with an unmatched row goes into `check_pf21d_fo_eraser.ts` in FO-11's next part; the order is said in the step's comment.
* Breaker r2-m1 (minor): a change-level field outside the schema (a 31-character `messaging_product`, over 100 messages) still refuses the whole delivery. Not changed, reason: Meta's documented envelope never carries these shapes; per-change parsing goes with the Mac check on a Meta test number, which replaces the recorded payloads.
* Breaker r2-m2 (minor) and the reviewer's I3 note: a message is also unmatched when no one had the number when it came in; a person who adds the number later has it cleared by their erasure but not shown in their export. Question 4 below.
* Breaker note: a STOP inside an item the schema refuses is skipped (200) and so not suppressed; Meta's documented shapes pass the schema. For the row's Mac check.

## Questions
4. Question for the tech lead: an unmatched message on a number exactly one person adds later: should their export show it? Recommendation: no until the panel part lets staff attach it to the person (then it is matched and exported); exporting by number alone could hand over a stranger's words.
5. Question for the tech lead: STOP is read in English only; should ARRÊT (Quebec senders) also opt a person out under Canada's anti-spam law? Unconfirmed: no counsel. Recommendation: decide with FO-11 part (e) and the Mac check on a Meta test number.
1. Question for the tech lead: please relay the Assumes line to L-11a (type names, `whatsapp:<wamid>`, one platform app secret). Recommendation: L-11a binds its store in `features/front-office-whatsapp.ts` in its own PR, one line.
2. Question for the tech lead: which timeline shows the WhatsApp lines, the prospect's (FO-2) and the person's (CS-NT1t)? Recommendation: both, in FO-11's panel part, as a read of `fo_wa_message` beside notes and calls.
3. Question for the tech lead: an unmatched message (no person, or two) is kept but no screen lists it yet. Recommendation: the panel part shows it in the PF-19mi Unmatched inbox pattern; until then it is only in the table.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-11 only; PF-19mi says "FO-11 handles WhatsApp inbound"), remote branches (no wa/whatsapp/fo11 branch), main's code at 7f07ae66f (`whatsapp`: only the consent port's WHATSAPP channel and the comment in `send/channels.ts`; no webhook, no table) and qa/BUGS.md (none); none.
Docs read: none reachable (Meta's WhatsApp Cloud API webhook pages: developers.facebook.com does not resolve from a cloud lane, 7 Dec); no new library API (Node's `crypto.createHmac`/`timingSafeEqual`, `express.raw` as `signing/hooks.ts`, Prisma as across `api/src`).
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
On the demo: nothing to see yet (no firm can connect a number until L-11a); the API at :4400 behaves as before.
Card unchanged: the row's items are in `api/src/front-office/MODULE.rows/FO-11i.md` and `api/src/platform/MODULE.rows/FO-11i.md`.
qa/built: none yet (FO-11 is not finished: this is part (d) of 4-5).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovBZmrorrC3Fdy6Ht5
